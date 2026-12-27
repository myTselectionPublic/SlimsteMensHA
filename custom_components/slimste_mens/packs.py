"""Portable quiz sets. All file access runs in an executor."""

from dataclasses import dataclass
import hashlib
import json
from pathlib import Path
import re

IMAGES = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".avif", ".apng"}
VIDEO_TYPES = {
    ".mp4": "video/mp4", ".m4v": "video/mp4", ".webm": "video/webm",
    ".flv": "video/x-flv", ".avi": "video/x-msvideo", ".mov": "video/quicktime",
    ".mkv": "video/x-matroska", ".wmv": "video/x-ms-wmv", ".3gp": "video/3gpp",
    ".mpg": "video/mpeg", ".mpeg": "video/mpeg", ".ts": "video/mp2t", ".m2ts": "video/mp2t",
}
VIDEOS = VIDEO_TYPES.keys()


@dataclass(frozen=True)
class Question:
    round_number: int
    category: str
    prompt: str
    answers: list[str]
    seconds: int
    points: int
    media: Path | None
    clues: list[str]
    groups: list[int]

    @property
    def kind(self):
        if self.media:
            return "video" if self.media.suffix.lower() in VIDEOS else "image"
        return None


@dataclass(frozen=True)
class Pack:
    key: str
    title: str
    fingerprint: str
    questions: list[Question]
    start_seconds: int
    language: str | None = None
    source_key: str | None = None

    @property
    def quiz_key(self):
        """One picker entry per source, independent of the saved translation key."""
        return self.source_key or self.key


def quiz_groups(packs, default_language):
    """Only offer variants that passed validation, in original-first order."""
    groups = {}
    for pack in packs.values():
        variants = groups.setdefault(pack.quiz_key, {})
        variants.setdefault(pack.language or default_language, pack)
    return groups


def label(value, limit):
    if not isinstance(value, str) or not 1 <= len(value.strip()) <= limit:
        raise ValueError(f"Verwacht tekst van 1 tot {limit} tekens")
    return value.strip()


def number(value, lower, upper):
    if type(value) is not int or not lower <= value <= upper:
        raise ValueError(f"Verwacht een geheel getal van {lower} tot {upper}")
    return value


def items(value, limit):
    if not isinstance(value, list) or not 1 <= len(value) <= limit:
        raise ValueError(f"Verwacht een lijst van 1 tot {limit} items")
    return value


def local_file(folder, name, extensions):
    parts = label(name, 240).split("/")
    if any(p in {"", ".", ".."} or not re.fullmatch(r"[\w. -]+", p) for p in parts):
        raise ValueError(f"Ongeldig pad {name}")
    path = folder.joinpath(*parts).resolve()
    if not path.is_relative_to(folder) or path.suffix.lower() not in extensions:
        raise ValueError(f"Ongeldig bestand {name}")
    if not path.is_file():
        raise ValueError(f"Bestand ontbreekt {name}")
    return path


def parse_pack(folder, language=None):
    filename = f"game.{language}.json" if language else "game.json"
    raw = local_file(folder, filename, {".json"}).read_bytes()
    data = json.loads(raw.decode("utf-8-sig"))
    title = label(data["title"], 60)
    start_seconds = number(data.get("start_seconds", 0), 0, 599)
    questions = []
    for index, group in enumerate(items(data["rounds"], 50), 1):
        category = label(group["name"], 40)
        for q in items(group["questions"], 100):
            try:
                media = local_file(folder, q["media"], IMAGES | VIDEOS) if "media" in q else None
                clues, groups = [], []
                answers = [label(a, 65) for a in items(q["answers"], 6)]
                if "clues" in q:
                    clues = [label(c, 36) for c in items(q["clues"], 12)]
                    if media:
                        raise ValueError("Kies aanwijzingen of media per vraag")
                if "groups" in q:
                    groups = [number(i, 1, len(answers)) - 1 for i in items(q["groups"], 12)]
                    if len(groups) != len(clues):
                        raise ValueError("Geef per aanwijzing één antwoordnummer")
                questions.append(Question(
                    index, category, label(q["prompt"], 220),
                    answers,
                    number(q.get("seconds", 30), 1, 599),
                    number(q.get("points", 10), 1, 999), media, clues, groups,
                ))
            except (KeyError, ValueError, TypeError) as err:
                raise ValueError(f"Vraag {len(questions)+1} · {err}") from err
    # Hidden folder names are reserved, so translations cannot collide with user sets.
    key = f".{language}.{folder.name}" if language else folder.name
    # Keep the original Dutch files and their saved-game fingerprints unchanged.
    locale = language or data.get("language")
    if not locale and (re.fullmatch(r"quiz[1-7]", folder.name)
                       or any((folder / f"game.{code}.json").is_file() for code in ("en", "fr"))):
        locale = "nl"
    return Pack(key, title, hashlib.sha256(raw).hexdigest(), questions, start_seconds,
                locale if locale in ("nl", "en", "fr") else None,
                folder.name if language else None)


def load_packs(root):
    packs, errors = {}, []
    try:
        root.mkdir(parents=True, exist_ok=True)
        folders = sorted(root.resolve().iterdir())
    except OSError as err:
        return {}, [str(err)]
    for folder in folders:
        try:
            if folder.name.startswith(".") or not folder.is_dir():
                continue
            if folder.resolve() != folder:
                raise ValueError("Gebruik een gewone map")
        except (ValueError, KeyError, TypeError, OSError, RuntimeError) as err:
            errors.append(f"{folder.name} · {err}")
            continue
        # A broken translation must not prevent the original or its siblings loading.
        for language in (None, "en", "fr"):
            try:
                if language and not (folder / f"game.{language}.json").exists():
                    continue
                pack = parse_pack(folder, language)
                packs[pack.key] = pack
            except (ValueError, KeyError, TypeError, OSError, RuntimeError) as err:
                source = f"{folder.name}/game.{language}.json" if language else folder.name
                errors.append(f"{source} · {err}")
    if not packs:
        errors.append("Geen spelsets gevonden in slimste_mens/games")
    return packs, errors
