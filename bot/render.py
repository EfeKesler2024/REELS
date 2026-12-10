"""Render the reel: the Claude-designed animation (bot/anim) is captured frame by frame
in headless Chromium, the app recording is placed on the phone screen, music is added.

Timeline (seconds): 0-4 hook · 4-11 beats 1-2 · 11-16 app moment (feature, then
"FitnessTracker – Now on Google Play Store") · 16-25 beats 3-4: the video ends on the story
"""
import datetime as dt
import json
import logging
import random
import subprocess
from pathlib import Path

from . import config

log = logging.getLogger(__name__)
ANIM_PAGE = Path(__file__).resolve().parent / "anim" / "index.html"
FPS = config.FPS
TOTAL = 25.0
# The recording shows once the phone has settled and hides when the brand card comes in (anim.js BRAND_AT).
APP_SHOW = (11.8, 14.2)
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


def build_spec(script, has_app_clip, today=None):
    today = today or dt.date.today()
    palette = script.get("palette")
    if palette not in PALETTES:
        palette = PALETTES[today.toordinal() % len(PALETTES)]
    line = lambda item: {"en": item["en"], "tr": item["tr"], "visual": clean_visual(item.get("visual"))}
    return {
        "palette": palette,
        "topic": script["topic"],
        "hook": line(script["hook"]),
        "beats": [line(b) for b in script["beats"]],
        "bridge": {"en": script["bridge"]["en"], "tr": script["bridge"]["tr"]},
        "feature_title": config.FEATURES[script["feature"]],
        "app_name": config.APP_NAME,
        "store": {"en": config.STORE_LINE, "tr": config.STORE_LINE_TR},
        "has_app_clip": has_app_clip,
    }


def capture_frames(spec, sink, frames=None):
    """Draws every frame and writes it as JPEG to sink (ffmpeg's stdin). Returns the page layout."""
    from playwright.sync_api import sync_playwright

    frames = frames or int(TOTAL * FPS)
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--allow-file-access-from-files", "--disable-gpu"])
        page = browser.new_page(viewport={"width": config.WIDTH, "height": config.HEIGHT}, device_scale_factor=1)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(ANIM_PAGE.as_uri())
        layout = page.evaluate("spec => window.setup(spec)", spec)
        for i in range(frames):
            page.evaluate("t => window.renderAt(t)", i / FPS)
            sink.write(page.screenshot(type="jpeg", quality=92))
        browser.close()
    if errors:
        raise RuntimeError(f"Animation error: {errors[0]}")
    return layout


def render(script, workdir, out_path, music=None, frames=None):
    workdir, out_path = Path(workdir), Path(out_path)
    workdir.mkdir(parents=True, exist_ok=True)
    clip = app_clip_for(script["feature"])
    spec = build_spec(script, bool(clip))
    (workdir / "spec.json").write_text(json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")
    duration = (frames / FPS) if frames else TOTAL

    # Layout of the phone screen comes from anim.js (SCREEN).
    screen = {"x": 360, "y": 560, "w": 360, "h": 780}
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-"]
    graph = "[0:v]format=yuv420p,setsar=1[base]"
    inputs = 1
    if clip:
        cmd += ["-stream_loop", "-1", "-i", str(clip)]
        start, end = APP_SHOW
        graph += (f";[1:v]trim=duration={end - start},setpts=PTS-STARTPTS+{start}/TB,fps={FPS},"
                  f"scale={screen['w']}:{screen['h']}:force_original_aspect_ratio=decrease,"
                  f"pad={screen['w']}:{screen['h']}:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p[app];"
                  f"[base][app]overlay={screen['x']}:{screen['y']}:enable='between(t,{start},{end})':eof_action=pass[v]")
        inputs += 1
    else:
        graph += ";[base]null[v]"
    if music:
        offset = music_offset(track_length(music), duration)
        log.info("Music %s from %.0f s", Path(music).name, offset)
        cmd += ["-ss", f"{offset}", "-stream_loop", "-1", "-i", str(music)]
        graph += (f";[{inputs}:a]atrim=0:{duration},asetpts=PTS-STARTPTS,afade=t=in:d=0.4,"
                  f"afade=t=out:st={max(0, duration - 1.8)}:d=1.8,aresample=48000[a]")
    else:
        cmd += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
        graph += f";[{inputs}:a]atrim=0:{duration}[a]"
    cmd += ["-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-t", f"{duration}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-profile:v", "high", "-pix_fmt", "yuv420p",
            "-r", str(FPS), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(out_path)]

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        layout = capture_frames(spec, proc.stdin, frames)
    finally:
        proc.stdin.close()
        stderr = proc.stderr.read().decode(errors="replace")
        code = proc.wait()
    if code != 0:
        raise RuntimeError(f"ffmpeg failed: {stderr[-2000:]}")
    if layout and layout.get("screen") != screen:
        log.warning("Phone screen layout changed in anim.js: %s", layout.get("screen"))
    return out_path
