"""Import one administrator-created quiz without exposing partial uploads."""

import json
from pathlib import Path
import re
import secrets
import shutil
import tempfile

from aiohttp import web
from homeassistant.components.http import HomeAssistantView, KEY_HASS_USER

from .packs import IMAGES, VIDEOS, items, label, parse_pack


def prepare(root):
    root.mkdir(exist_ok=True, parents=True)
    folder = Path(tempfile.mkdtemp(prefix=".upload-", dir=root)).resolve()
    return folder


def install(folder, data):
    title = label(data["title"], 60)
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-") or "quiz"
    destination = folder.parent / f"{slug}-{secrets.token_hex(5)}"
    (folder / "game.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    parse_pack(folder)
    folder.rename(destination)
    return parse_pack(destination)


async def receive(reader, folder, run):
    part = await reader.next()
    if not part or part.name != "game":
        raise ValueError("game")
    raw = bytearray()
    while chunk := await part.read_chunk(65536):
        raw.extend(chunk)
        if len(raw) > 8 * 1024**2:
            raise web.HTTPRequestEntityTooLarge(max_size=8 * 1024**2, actual_size=len(raw))
    data = json.loads(raw)
    total = 0
    limit = 512 * 1024**2
    index = 0
    for group in items(data["rounds"], 50):
        for question in items(group["questions"], 100):
            index += 1
            if "media" not in question:
                continue
            part = await reader.next()
            if not part or part.name != str(index):
                raise ValueError("media")
            suffix = Path(part.filename or "").suffix.lower()
            if suffix not in IMAGES | VIDEOS:
                raise ValueError("media")
            # Never use a client-supplied path or filename on disk.
            question["media"] = f"media/{index}{suffix}"
            path = folder / question["media"]
            if not total:
                await run(path.parent.mkdir)
            stream = await run(path.open, "xb")
            try:
                size = 0
                while chunk := await part.read_chunk(256 * 1024):
                    size += len(chunk)
                    total += len(chunk)
                    if total > limit:
                        raise web.HTTPRequestEntityTooLarge(max_size=limit, actual_size=total)
                    await run(stream.write, chunk)
                if not size:
                    raise ValueError("media")
            finally:
                await run(stream.close)
    if await reader.next() is not None:
        raise ValueError("media")
    return data


class CreateView(HomeAssistantView):
    url = "/api/slimste_mens/games"
    name = "api:slimste_mens:games"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request):
        if not request[KEY_HASS_USER].is_admin:
            raise web.HTTPForbidden
        studio = self.hass.data.get("slimste_mens")
        if not studio:
            raise web.HTTPServiceUnavailable
        run = self.hass.async_add_executor_job
        folder = await run(prepare, Path(self.hass.config.path("slimste_mens", "games")))
        try:
            data = await receive(await request.multipart(), folder, run)
            async with studio.lock:
                if self.hass.data.get("slimste_mens") is not studio:
                    raise web.HTTPServiceUnavailable
                pack = await run(install, folder, data)
                studio.packs[pack.key] = pack
                studio._publish()
            return web.json_response({"key": pack.key, "title": pack.title}, status=201)
        except (ValueError, KeyError, TypeError, RecursionError):
            raise web.HTTPBadRequest from None
        finally:
            await run(shutil.rmtree, folder, True)
