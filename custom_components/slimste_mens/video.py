"""Prepare browser-compatible clips in the Home Assistant executor."""

import hashlib
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory


def convert_video(source: Path, cache: Path) -> Path:
    """Reuse completed conversions across previews, range requests and restarts."""
    stat = source.stat()
    identity = f"{source}:{stat.st_size}:{stat.st_mtime_ns}"
    target = cache / (hashlib.sha256(identity.encode()).hexdigest() + ".mp4")
    if target.is_file():
        return target

    cache.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=cache) as tmp:
        output = Path(tmp) / "clip.mp4"
        try:
            subprocess.run([
                "ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file",
                "-format_whitelist", "flv,avi,mov,matroska,asf,mpeg,mpegts",
                "-i", str(source), "-map", "0:v:0", "-map", "0:a:0?",
                "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-pix_fmt", "yuv420p",
                "-c:v", "libx264", "-preset", "veryfast", "-threads", "2",
                "-c:a", "aac", "-ac", "2", "-movflags", "+faststart", str(output),
            ], check=True, timeout=180, stderr=subprocess.PIPE)
        except subprocess.TimeoutExpired as err:
            raise ValueError("FFmpeg timed out after 180 seconds") from err
        except subprocess.CalledProcessError as err:
            raise ValueError(err.stderr[-500:].decode(errors="replace")) from err
        output.replace(target)
    return target
