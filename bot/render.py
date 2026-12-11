"""Render the reel with Remotion (remotion/ folder): the whole video, including the app clip,
the brand card and the music, is one Remotion composition fed with today's script as props.

Timeline (seconds): 0-4 hook · 4-11 beats 1-2 · 11-16 app moment (feature clip, then
"FitnessTracker – Now on Google Play Store") · 16-25 beats 3-4: the video ends on the story.
"""
import datetime as dt
import json
import logging
import os
import random
import subprocess
from pathlib import Path

from . import config

log = logging.getLogger(__name__)
REMOTION_DIR = config.ROOT / "remotion"
TOTAL = 25.0
VISUAL_TYPES = {"counter", "scoreboard", "bars", "timer", "pulse", "versus", "checklist", "progress",
                "runner", "football", "basketball", "lifter", "trophy"}
PALETTES = ["volt", "ocean", "sunset", "neon", "gold"]


def app_clip_for(feature):
    preferred = config.APP_CLIPS / f"{feature}.mp4"
    if preferred.exists():
        return preferred
    others = sorted(p for p in config.APP_CLIPS.glob("*.mp4") if p.stem != "cta")
    return others[0] if others else None


def pick_music(recent, rng=random):
    if not config.MUSIC_DIR.exists():
        return None
    tracks = sorted(p for p in config.MUSIC_DIR.iterdir()
                    if p.suffix.lower() in (".mp3", ".m4a", ".wav", ".aac", ".ogg"))
    if not tracks:
        return None
    fresh = [t for t in tracks if t.name not in recent] or tracks
    return rng.choice(fresh)


def track_length(path):
    result = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                             "-of", "default=nw=1:nk=1", str(path)], capture_output=True, text=True)
    try:
        return float(result.stdout.strip())
    except ValueError:
        return 0.0


def music_offset(length, video_length=None, start=None):
    """Seconds to skip into the track: MUSIC_START, pulled back so the music lasts the whole video."""
    start = config.MUSIC_START if start is None else start
    video_length = video_length or TOTAL
    if length <= 0:
        return 0.0
    return max(0.0, min(start, length - video_length))


def clean_visual(visual):
    if isinstance(visual, dict) and visual.get("type") in VISUAL_TYPES:
        return visual
    return None


def _asset_path(path):
    """Path relative to the assets folder (Remotion's public dir)."""
    return Path(path).resolve().relative_to(config.ASSETS.resolve()).as_posix() if path else None


def build_spec(script, has_app_clip=None, today=None, clip=None, music=None, offset=0.0):
    today = today or dt.date.today()
    palette = script.get("palette")
    if palette not in PALETTES:
        palette = PALETTES[today.toordinal() % len(PALETTES)]
    line = lambda item: {"en": item["en"], "tr": item["tr"], "visual": clean_visual(item.get("visual"))}
    logo = config.APP_CLIPS / "logo.png"
    return {
        "palette": palette,
        "topic": script["topic"],
        "hook": line(script["hook"]),
        "beats": [line(b) for b in script["beats"]],
        "bridge": {"en": script["bridge"]["en"], "tr": script["bridge"]["tr"]},
        "feature_title": config.FEATURES[script["feature"]],
        "app_name": config.APP_NAME,
        "store": {"en": config.STORE_LINE, "tr": config.STORE_LINE_TR},
        "app_clip": _asset_path(clip),
        "logo": _asset_path(logo) if logo.exists() else None,
        "music": _asset_path(music),
        "music_offset": round(float(offset), 2),
    }


def render(script, workdir, out_path, music=None):
    workdir, out_path = Path(workdir), Path(out_path).resolve()
    workdir.mkdir(parents=True, exist_ok=True)
    clip = app_clip_for(script["feature"])
    offset = music_offset(track_length(music)) if music else 0.0
    spec = build_spec(script, clip=clip, music=music, offset=offset)
    props = (workdir / "props.json").resolve()
    props.write_text(json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")
    if music:
        log.info("Music %s from %.0f s", Path(music).name, offset)

    cmd = ["npx", "remotion", "render", "src/index.ts", "Reel", str(out_path),
           f"--props={props}", f"--public-dir={config.ASSETS.resolve()}",
           "--codec=h264", "--crf=19", "--audio-codec=aac", "--log=error"]
    browser = os.environ.get("REMOTION_BROWSER")
    if browser:
        cmd.append(f"--browser-executable={browser}")
    result = subprocess.run(cmd, cwd=REMOTION_DIR, capture_output=True, text=True)
    if result.returncode != 0 or not out_path.exists():
        raise RuntimeError(f"Remotion render failed:\n{(result.stderr or result.stdout)[-3000:]}")
    return out_path
