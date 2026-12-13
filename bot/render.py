"""Render the reel with Remotion (remotion/ folder): the whole video, including the app clip,
the brand card and the music, is one Remotion composition fed with today's script as props.
Style: thumbnail-like cartoon (round white heads, bold outlines); every line carries a scene
(set + up to 3 cast members with an action) drawn by remotion/src/cartoon.

Timeline (seconds): every story scene lasts SCENE (2 s) so the reel moves fast.
0-2 hook · 2-6 beats 1-2 · 6-12 app moment (feature clip, then "FitnessTracker – Now on Google Play
Store", unchanged) · 12-16 beats 3-4: the video ends on the story.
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
SCENE = 2.0  # seconds per story scene (hook and each beat); keep in sync with lib.ts
TOTAL = 5 * SCENE + 6.0  # 16 s with the standard 6 s app moment
# Keep in sync with remotion/src/cartoon (sets.tsx, character.tsx)
SETS = ["stadium", "court", "gym", "track", "living_room", "press", "podium", "street"]
ACTIONS = ["idle", "talk", "point", "wave", "cheer", "celebrate", "clap", "shocked", "sad", "run", "kick",
           "dribble", "shoot", "lift", "trophy", "phone", "mic"]
HAIRS = ["none", "short", "curly", "long", "bun", "cap", "headband"]
OUTFITS = ["jersey", "tank", "suit", "hoodie"]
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


def video_length(clip_seconds=None):
    """Total length: 16 s, longer when the feature clip needs more than 3.3 s (mirrors lib.ts timeline)."""
    return TOTAL + max(0.0, 0.6 + (clip_seconds or 3.2) - 3.9)


def music_offset(length, video_length=None, start=None):
    """Seconds to skip into the track: MUSIC_START, pulled back so the music lasts the whole video."""
    start = config.MUSIC_START if start is None else start
    video_length = video_length or TOTAL
    if length <= 0:
        return 0.0
    return max(0.0, min(start, length - video_length))


def _color(value, default):
    value = str(value or "")
    return value if len(value) == 7 and value.startswith("#") and all(c in "0123456789abcdefABCDEF" for c in value[1:]) else default


def clean_scene(scene):
    """Keep only known sets/actions/styles; at most 3 cast members. Unknown -> safe defaults."""
    if not isinstance(scene, dict):
        scene = {}
    cast = []
    for member in (scene.get("cast") or [])[:3]:
        if not isinstance(member, dict):
            continue
        cast.append({
            "action": member.get("action") if member.get("action") in ACTIONS else "talk",
            "kit": _color(member.get("kit"), "#2563eb"),
            "kit2": _color(member.get("kit2"), "#111827"),
            "number": str(member.get("number") or "")[:2],
            "hair": member.get("hair") if member.get("hair") in HAIRS else "short",
            "outfit": member.get("outfit") if member.get("outfit") in OUTFITS else "jersey",
        })
    if not cast:
        cast = [{"action": "talk", "kit": "#2563eb", "kit2": "#111827", "number": "", "hair": "short", "outfit": "jersey"}]
    return {
        "set": scene.get("set") if scene.get("set") in SETS else "stadium",
        "cast": cast,
        "badge": str(scene.get("badge") or "")[:12],
        "score": str(scene.get("score") or "")[:12],
    }


def _asset_path(path):
    """Path relative to the assets folder (Remotion's public dir)."""
    return Path(path).resolve().relative_to(config.ASSETS.resolve()).as_posix() if path else None


def build_spec(script, has_app_clip=None, today=None, clip=None, music=None, offset=0.0, clip_seconds=None):
    today = today or dt.date.today()
    palette = script.get("palette")
    if palette not in PALETTES:
        palette = PALETTES[today.toordinal() % len(PALETTES)]
    line = lambda item: {"en": item["en"], "tr": item["tr"], "scene": clean_scene(item.get("scene"))}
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
        "app_clip_seconds": round(float(clip_seconds or 3.2), 2),
    }


def render(script, workdir, out_path, music=None):
    workdir, out_path = Path(workdir), Path(out_path).resolve()
    workdir.mkdir(parents=True, exist_ok=True)
    clip = app_clip_for(script["feature"])
    clip_seconds = (track_length(clip) or 3.2) if clip else 3.2
    offset = music_offset(track_length(music), video_length(clip_seconds)) if music else 0.0
    spec = build_spec(script, clip=clip, music=music, offset=offset, clip_seconds=clip_seconds)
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
