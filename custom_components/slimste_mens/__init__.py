"""De slimste mens ter wereld quiz dashboards for Home Assistant."""

import asyncio
from datetime import timedelta
import logging
from pathlib import Path
import secrets
from time import time

from aiohttp import web
from homeassistant.components import websocket_api
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.components.http.auth import async_sign_path
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store

from .creator import CreateView
from .demo_install import initial_packs
from .game import Game
from .language import TITLES, system_language
from .lighting import GameLights, GREEN, PLAYERS, RED
from .packs import VIDEO_TYPES, number, quiz_groups
from .video import convert_video

DOMAIN = "slimste_mens"
CONFIG_SCHEMA = cv.empty_config_schema(DOMAIN)
MEDIA = "/api/slimste_mens/media"
TV_VIEW = {"dashboard_path": "slimste-mens-tv", "view_path": "spel"}
CAST_VIEW_RETRY_SECONDS = 8


class Studio:
    """Hold the live session separately from the reloadable set library."""

    def __init__(self, hass):
        self.hass = hass
        self.store = Store(hass, 1, DOMAIN)
        self.lock = asyncio.Lock()
        self.video_lock = asyncio.Lock()
        self.lights = GameLights(hass)
        self.listeners = set()
        self.player_screens = set()
        self.cast_check = None
        self.game = None
        self.revision = 0
        self.media_key = secrets.token_urlsafe()
        self.video_progress = None

    async def scan(self, *, initial=False):
        root = Path(self.hass.config.path(DOMAIN, "games"))
        self.packs, self.errors = await self.hass.async_add_executor_job(
            initial_packs, root, initial, system_language(self.hass)
        )

    def selected_pack(self, args):
        """Resolve the same quiz and translation for preview and play."""
        key = args.get("pack")
        if not isinstance(key, str):
            raise ValueError("Kies een spelset")
        # Older clients may still submit the concrete translation key.
        requested = self.packs.get(key)
        groups = quiz_groups(self.packs, system_language(self.hass))
        variants = groups.get(requested.quiz_key if requested else key)
        if not variants:
            raise ValueError("Kies een spelset")
        default = requested.language if requested else None
        language = args.get("player_language", default or next(iter(variants)))
        if not isinstance(language, str) or language not in variants:
            raise ValueError("Kies een geldige speltaal")
        return variants[language], language

    def view(self, host):
        data = self.game.snapshot(host, time()) if self.game else {"screen": "empty"}
        default_language = system_language(self.hass)
        # Keep the existing session and WebSocket key for games saved before 2.0.3.
        if self.game:
            data["player_language"] = (
                self.game.state.player_language or self.game.pack.language or default_language
            )
        elif not host:
            data["player_language"] = default_language
        if host:
            groups = quiz_groups(self.packs, default_language)
            if self.game:
                data["pack"] = self.game.pack.quiz_key
            data.update(sets={key: next(iter(group.values())).title for key, group in groups.items()},
                        set_languages={key: next(iter(group)) for key, group in groups.items()},
                        set_variants={key: {code: p.title for code, p in group.items()}
                                      for key, group in groups.items()},
                        errors=self.errors, revision=self.revision, lights=list(self.lights.selected),
                        player_colors=PLAYERS)
            if data.get("video_live") and self.video_progress:
                data["playback"] = self.video_progress
        elif data.get("video_live") and self.video_progress:
            data["video_position_ms"] = self.video_progress["position_ms"]
        if data.get("kind"):
            data["media"] = async_sign_path(
                self.hass, f"{MEDIA}/{self.media_key}", timedelta(hours=4)
            )
            if data["kind"] == "video":
                data["media_fallback"] = async_sign_path(
                    self.hass, f"{MEDIA}/{self.media_key}.mp4", timedelta(hours=4)
                )
        return data

    @callback
    def report_video(self, token, remaining, duration, position_ms, playing, muted, duration_ms):
        """Forward TV playback without saving the session or invalidating controls."""
        if (not self.game or not token or token != self.game.state.video_token
                or not 0 <= remaining <= duration or duration <= 0
                or not 0 <= position_ms <= duration_ms <= duration * 1000
                or duration_ms <= 0):
            return
        progress = {"remaining": remaining, "duration": duration,
                    "position_ms": position_ms, "playing": playing, "muted": muted,
                    "duration_ms": duration_ms}
        if progress == self.video_progress:
            return
        self.video_progress = progress
        for listener in tuple(self.listeners):
            listener(progress)

    async def video_ended(self, token):
        async with self.lock:
            if (self.hass.data.get(DOMAIN) is self and self.game
                    and self.game.video_ended(token, time())):
                self.video_progress = None
                self._publish()

    def _publish(self, answer=None):
        self.lights.update(self.game, {"correct": GREEN, "wrong": RED}.get(answer))
        if self.game:
            self.store.async_delay_save(self.game.save, 1)
        self.revision += 1
        for listener in tuple(self.listeners):
            listener(answer=answer)

    async def change(self, action, args, revision):
        async with self.lock:
            if self.hass.data.get(DOMAIN) is not self:
                raise ValueError("De quiz is niet actief")
            if revision != self.revision:
                raise ValueError("Het spel is intussen gewijzigd. Probeer opnieuw.")
            previous = self.game.media_question if self.game else None
            reviewing = self.game and self.game.state.screen == "review"
            previous_token = self.game.state.video_token if self.game else None
            answer = None
            if action == "lights":
                self.lights.select(args.get("entities"))
            elif action == "reload":
                await self.scan()
                if not self.game:
                    self.game = Game.restore(self.packs, await self.store.async_load())
            elif action == "start":
                pack, language = self.selected_pack(args)
                self.game = Game(pack, args.get("names"))
                self.game.state.player_language = language
            elif action == "video_seek":
                if not previous_token or not self.video_progress:
                    raise ValueError("Wacht tot de video op de tv geladen is")
                duration = self.video_progress["duration_ms"]
                target = number(args.get("value"), 0, duration)
                # Ignore delayed position and end events from before the seek.
                self.game.state.video_token = secrets.token_urlsafe()
                self.video_progress = dict(
                    self.video_progress, position_ms=target,
                    remaining=(duration - target + 999) // 1000,
                    playing=not self.game.state.video_paused,
                )
            elif self.game:
                answer = self.game.apply(action, args, time())
            else:
                raise ValueError("Geen spelset geladen")
            if self.game:
                if action != "video_seek" and self.game.state.video_token != previous_token:
                    self.video_progress = None
                if (self.game.media_question is not previous or action == "start"
                        or reviewing != (self.game.state.screen == "review")):
                    self.media_key = secrets.token_urlsafe()
            self._publish(answer)
            # Only the controlling quizmaster plays the cue when no TV is connected.
            if answer and not self.player_screens:
                return {"answer_cue": answer}


class MediaView(HomeAssistantView):
    """Serve only the current asset, with byte ranges for video seeking."""

    url = MEDIA + "/{key}"
    name = "api:slimste_mens:media"

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, key):
        studio = self.hass.data.get(DOMAIN)
        game = studio.game if studio else None
        fallback = key.endswith(".mp4")
        key = key.removesuffix(".mp4")
        if (not game or key != studio.media_key or not game.media_question.media
                or (game.memory and game.state.screen != "review")):
            raise web.HTTPNotFound
        path = game.media_question.media
        headers = {"Cache-Control": "private, no-store"}
        if fallback:
            if path.suffix.lower() not in VIDEO_TYPES:
                raise web.HTTPNotFound
            cache = Path(self.hass.config.path(DOMAIN, "video_cache"))
            async with studio.video_lock:
                if key != studio.media_key:
                    raise web.HTTPNotFound
                try:
                    path = await self.hass.async_add_executor_job(convert_video, path, cache)
                except (OSError, ValueError) as err:
                    logging.getLogger(__name__).error("Cannot convert %s with FFmpeg: %s", path, err)
                    raise web.HTTPServiceUnavailable from err
                if self.hass.data.get(DOMAIN) is not studio or key != studio.media_key:
                    raise web.HTTPNotFound
        if content_type := VIDEO_TYPES.get(path.suffix.lower()):
            headers["Content-Type"] = content_type
        return web.FileResponse(path, headers=headers)


@websocket_api.websocket_command({
    "type": "slimste_mens/overview", "pack": str, "player_language": str,
})
@websocket_api.require_admin
@callback
def overview(hass, connection, msg):
    """Return prompts on demand without publishing or changing the game."""
    studio = hass.data.get(DOMAIN)
    if not studio:
        connection.send_error(msg["id"], "unavailable", "De quiz is niet actief")
        return
    try:
        pack, _ = studio.selected_pack(msg)
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_pack", str(err))
        return
    rounds = []
    for q in pack.questions:
        if not rounds or rounds[-1]["number"] != q.round_number:
            rounds.append({"number": q.round_number, "name": q.category, "questions": []})
        rounds[-1]["questions"].append({"prompt": q.prompt, "kind": q.kind})
    connection.send_result(msg["id"], rounds)


@websocket_api.websocket_command({"type": "slimste_mens/subscribe", "host": bool})
@callback
def subscribe(hass, connection, msg):
    host = msg.get("host", False)
    if host and not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Alleen voor beheerders")
        return
    studio = hass.data.get(DOMAIN)
    if not studio:
        connection.send_error(msg["id"], "unavailable", "De quiz is niet actief")
        return

    @callback
    def push(progress=None, *, answer=None):
        if progress is None:
            data = studio.view(host)
            if answer and not host:
                data["answer_cue"] = answer
            connection.send_event(msg["id"], data)
        elif host:
            connection.send_event(msg["id"], {"video_progress": progress, "revision": studio.revision})

    @callback
    def unsubscribe():
        studio.listeners.discard(push)
        studio.player_screens.discard(push)

    studio.listeners.add(push)
    if not host:
        studio.player_screens.add(push)
    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])
    initial = studio.view(host)
    if not host and studio.cast_check:
        initial["cast_check"] = studio.cast_check[0]
    connection.send_event(msg["id"], initial)


@websocket_api.websocket_command({
    "type": "slimste_mens/video_progress", "token": str, "remaining": int, "duration": int,
    "position_ms": int, "playing": bool, "muted": bool, "duration_ms": int,
})
@callback
def video_progress(hass, connection, msg):
    studio = hass.data.get(DOMAIN)
    if studio:
        studio.report_video(msg["token"], msg["remaining"], msg["duration"],
                            msg["position_ms"], msg["playing"], msg["muted"], msg["duration_ms"])
    connection.send_result(msg["id"])


@websocket_api.websocket_command({"type": "slimste_mens/video_ended", "token": str})
@websocket_api.async_response
async def video_ended(hass, connection, msg):
    studio = hass.data.get(DOMAIN)
    if studio:
        await studio.video_ended(msg["token"])
    connection.send_result(msg["id"])


@websocket_api.websocket_command({"type": "slimste_mens/cast_ready", "token": str})
@callback
def cast_ready(hass, connection, msg):
    """Only acknowledge a new TV subscription from this attempt."""
    studio = hass.data.get(DOMAIN)
    if studio and studio.cast_check and msg["token"] == studio.cast_check[0]:
        studio.cast_check[1].set()
    connection.send_result(msg["id"])


@websocket_api.websocket_command({"type": "slimste_mens/cast", "entity_id": str})
@websocket_api.require_admin
@websocket_api.async_response
async def cast(hass, connection, msg):
    """Wait for the receiver to render, even if the service returns immediately."""
    studio = hass.data.get(DOMAIN)
    if not studio or studio.cast_check:
        connection.send_error(msg["id"], "unavailable", "De quiz is niet actief of er loopt al een Cast-controle.")
        return
    player = msg["entity_id"]
    if not player.startswith("media_player.") or not hass.states.get(player):
        connection.send_error(msg["id"], "invalid_player", "Kies een mediaspeler.")
        return
    ready = asyncio.Event()
    studio.cast_check = (secrets.token_urlsafe(), ready)

    async def show_view():
        await hass.services.async_call(
            "cast", "show_lovelace_view",
            {"entity_id": player, **TV_VIEW},
            blocking=True, context=connection.context(msg),
        )

    try:
        async with asyncio.timeout(30):
            await show_view()
            try:
                await asyncio.wait_for(ready.wait(), CAST_VIEW_RETRY_SECONDS)
            except TimeoutError:
                # The receiver may have launched before it could accept a view.
                # Only resend to the still-running HA app, never wake a stopped TV.
                state = hass.states.get(player)
                if (not ready.is_set() and hass.data.get(DOMAIN) is studio and state
                        and state.state in ("on", "idle", "playing", "paused", "buffering")
                        and state.attributes.get("app_id") == "A078F6B0"):
                    await show_view()
                await ready.wait()
    except TimeoutError:
        connection.send_error(
            msg["id"], "cast_timeout",
            "Geen bevestiging van de TV na 30 seconden. Controleer of de TV het externe "
            "HTTPS-adres van Home Assistant kan bereiken en het certificaat vertrouwt. "
            "Controleer ook de Cast-toegang tot /slimste_mens/cards.js (CORS).",
        )
    else:
        connection.send_result(msg["id"])
    finally:
        studio.cast_check = None


@websocket_api.websocket_command({
    "type": "slimste_mens/control", "action": str, "args": dict, "revision": int,
})
@websocket_api.require_admin
@websocket_api.async_response
async def control(hass, connection, msg):
    try:
        result = await hass.data[DOMAIN].change(msg["action"], msg["args"], msg["revision"])
    except (ValueError, KeyError) as err:
        connection.send_error(msg["id"], "invalid_action", str(err))
        return
    connection.send_result(msg["id"], result)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register routes once, independently of entry reloads."""
    await hass.http.async_register_static_paths([
        StaticPathConfig(f"/slimste_mens/{file}", str(Path(__file__).with_name(file)), False)
        for file in ("cards.js", "title.png")
    ])
    hass.http.register_view(MediaView(hass))
    hass.http.register_view(CreateView(hass))
    websocket_api.async_register_command(hass, subscribe)
    websocket_api.async_register_command(hass, overview)
    websocket_api.async_register_command(hass, cast)
    websocket_api.async_register_command(hass, cast_ready)
    websocket_api.async_register_command(hass, video_ended)
    websocket_api.async_register_command(hass, video_progress)
    websocket_api.async_register_command(hass, control)
    if DOMAIN in config and not hass.config_entries.async_entries(DOMAIN):
        hass.async_create_task(hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "import"}, data={}
        ))
    return True


async def async_setup_entry(hass: HomeAssistant, entry) -> bool:
    """Activate the shared quiz and add its sidebar views."""
    from .dashboards import Dashboards

    if entry.title in TITLES.values():
        hass.config_entries.async_update_entry(entry, title=TITLES[system_language(hass)])
    studio = Studio(hass)
    await studio.scan(initial=True)
    studio.game = Game.restore(studio.packs, await studio.store.async_load())
    studio.dashboards = Dashboards(hass)
    try:
        await studio.dashboards.register()
    except Exception:
        await studio.dashboards.unregister()
        raise
    hass.data[DOMAIN] = studio

    async def restore_lights(event):
        await studio.lights.stop()

    entry.async_on_unload(hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, restore_lights))
    return True


async def async_unload_entry(hass: HomeAssistant, entry) -> bool:
    """Release our panels and flush pending changes before reload."""
    studio = hass.data[DOMAIN]
    async with studio.lock:
        await studio.lights.stop()
        if studio.game:
            await studio.store.async_save(studio.game.save())
        await studio.dashboards.unregister()
        studio.listeners.clear()
        studio.player_screens.clear()
        hass.data.pop(DOMAIN)
    return True
