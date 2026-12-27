"""Install Quizavond without taking ownership of user edits."""

from dataclasses import replace
import hashlib
import logging
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from .packs import load_packs, parse_pack

DEMO = Path(__file__).with_name("demo")
MARKER = ".slimste_mens_demo"
# Unmarked copies shipped before automatic updates. Include the media bytes.
LEGACY = {
    "752ae5ff13792b1b3fa711209745b2a2f1e1ca3dd5ab0f50c55453d65f8754d9",  # 1.2.0–9
    "721e3fe6c4da641d4a504c0c997f85c93b3e7ba7bf225330ba0c1c88b279cf1c",  # 1.2.10
}


def _fingerprint(folder):
    """Return no match for links, special files, or extra empty directories."""
    digest = hashlib.sha256()
    files = []
    for parent, directories, names in folder.walk(on_error=_raise):
        if not directories and not names:
            return None
        for name in directories + names:
            item = parent / name
            if item.is_symlink() or item.is_junction():
                return None
        for name in names:
            item = parent / name
            if not item.is_file():
                return None
            if item != folder / MARKER:
                files.append(item.relative_to(folder).as_posix())
    for name in sorted(files):
        digest.update(name.encode() + b"\0")
        with (folder / name).open("rb") as stream:
            digest.update(hashlib.file_digest(stream, "sha256").digest())
    return digest.hexdigest()


def _raise(error):
    raise error


def _install(root, initial):
    target = root / "quizavond"
    if target.is_symlink() or target.is_junction():
        return False
    current = _fingerprint(DEMO)
    if not current:
        raise ValueError("Ongeldige ingebouwde demo")
    if target.exists():
        if not target.is_dir():
            return False
        installed = _fingerprint(target)
        if installed == current:
            return True
        marker = target / MARKER
        if not installed or not initial:
            return False
        if marker.exists():
            if marker.read_bytes() != installed.encode():
                return False
        elif installed not in LEGACY:
            return False
    elif not initial:
        return False
    else:
        installed = None

    # Validate a complete replacement on the same filesystem before switching.
    with TemporaryDirectory(dir=root, prefix=".quizavond-") as tmp:
        staged = Path(tmp) / "new"
        shutil.copytree(DEMO, staged)
        parse_pack(staged.resolve())
        if _fingerprint(staged) != current:
            raise OSError("Onvolledige kopie van de demo")
        (staged / MARKER).write_bytes(current.encode())
        if installed is None:
            staged.rename(target)
        else:
            # Keep the backup outside temporary cleanup if rollback itself fails.
            previous = root / (Path(tmp).name + "-previous")
            target.rename(previous)
            try:
                if _fingerprint(previous) != installed:
                    previous.rename(target)
                    return False
                staged.rename(target)
            except OSError:
                previous.rename(target)
                raise
            shutil.rmtree(previous)
    return True


def initial_packs(root, initial=True):
    """Expose the current demo even when the editable name is in use."""
    try:
        root.mkdir(exist_ok=True, parents=True)
        installed = _install(root, initial)
    except (OSError, ValueError, KeyError, TypeError, RuntimeError) as err:
        logging.getLogger(__name__).warning("Cannot install Quizavond: %s", err)
        installed = False
    packs, errors = load_packs(root)
    if not installed:
        # Hidden names are never scanned as game folders, so this key is reserved.
        try:
            demo = parse_pack(DEMO.resolve())
        except (OSError, ValueError, KeyError, TypeError, RuntimeError) as err:
            errors.append(f"Quizavond (demo) · {err}")
        else:
            packs[".demo"] = replace(demo, key=".demo", title=f"{demo.title} (demo)")
    return packs, errors
