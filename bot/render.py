"""Build the 28-second 1080x1920 reel with ffmpeg.

Timeline
  0-4    clip1   hook
  4-11   clip2   beat 1, beat 2
  11-16  app     bridge line + today's feature headline (the "native ad" moment)
  16-23  clip3   beat 3, beat 4
  23-28  cta     "FitnessTracker" + "Now on Google Play Store" (EN + TR)
English text sits in the upper half, Turkish subtitles below it, clear of the
platforms' own buttons and captions at the bottom and right.
"""
import logging
import random
import subprocess
import textwrap
from pathlib import Path

from . import config

log = logging.getLogger(__name__)
W, H, FPS = config.WIDTH, config.HEIGHT, config.FPS
TOTAL = 28.0
SEGMENTS = [("clip1", 4.0), ("clip2", 7.0), ("app", 5.0), ("clip3", 7.0), ("cta", 5.0)]
ENCODE = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", str(FPS)]


def run(cmd):
    log.debug("ffmpeg: %s", " ".join(map(str, cmd)))
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"ffmpeg failed:\n{result.stderr[-2000:]}")


def fill_clip(src, dst, duration):
    """Crop footage to fill the frame, loop if too short."""
    run(["ffmpeg", "-y", "-stream_loop", "-1", "-i", src, "-t", f"{duration}", "-an",
         "-vf", f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},setsar=1",
         *ENCODE, dst])


def framed_clip(src, dst, duration):
    """App screen recording: shown whole, centred on a blurred copy of itself."""
    fg_w, fg_h = int(W * 0.84), int(H * 0.80)
    graph = (f"[0:v]split[a][b];"
             f"[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=24:2,eq=brightness=-0.12[bg];"
             f"[b]scale={fg_w}:{fg_h}:force_original_aspect_ratio=decrease[fg];"
             f"[bg][fg]overlay=(W-w)/2:(H-h)/2+60,fps={FPS},setsar=1[v]")
    run(["ffmpeg", "-y", "-stream_loop", "-1", "-i", src, "-t", f"{duration}", "-an",
         "-filter_complex", graph, "-map", "[v]", *ENCODE, dst])


def card_clip(dst, duration, logo=None):
    """Plain end card when no CTA recording exists."""
    cmd = ["ffmpeg", "-y", "-f", "lavfi", "-i", f"color=c=0x0f172a:s={W}x{H}:r={FPS}:d={duration}"]
    if logo and Path(logo).exists():
        cmd += ["-i", str(logo), "-filter_complex",
                "[1:v]scale=360:-1[l];[0:v][l]overlay=(W-w)/2:560,setsar=1[v]", "-map", "[v]"]
    run(cmd + ["-t", f"{duration}", *ENCODE, dst])


def app_clip_for(feature):
    preferred = config.APP_CLIPS / f"{feature}.mp4"
    if preferred.exists():
        return preferred
    others = sorted(p for p in config.APP_CLIPS.glob("*.mp4") if p.stem != "cta")
    return others[0] if others else None


def pick_music(recent, rng=random):
    tracks = sorted(p for p in config.MUSIC_DIR.iterdir()
                    if p.suffix.lower() in (".mp3", ".m4a", ".wav", ".aac", ".ogg")) if config.MUSIC_DIR.exists() else []
    if not tracks:
        return None
    fresh = [t for t in tracks if t.name not in recent] or tracks
    return rng.choice(fresh)


def wrap(text, width):
    return textwrap.wrap(" ".join(text.split()), width=width, break_long_words=True) or [""]


class Captions:
    """Collects drawtext filters; each text line is written to its own file (no escaping issues)."""

    def __init__(self, workdir):
        self.dir = Path(workdir) / "text"
        self.dir.mkdir(parents=True, exist_ok=True)
        self.filters, self.count = [], 0

    def add(self, text, start, end, y, size, font, color="white", width=22, box=0.55):
        for i, line in enumerate(wrap(text, width)):
            self.count += 1
            path = self.dir / f"t{self.count}.txt"
            path.write_text(line, encoding="utf-8")
            self.filters.append(
                f"drawtext=fontfile='{font}':textfile='{path}':expansion=none:fontsize={size}:"
                f"fontcolor={color}:box=1:boxcolor=black@{box}:boxborderw=16:"
                f"x=(w-text_w)/2:y={int(y + i * size * 1.45)}:enable='between(t,{start},{end})'")
        return y + len(wrap(text, width)) * size * 1.45

    def pair(self, line, start, end, y=330):
        """English line, Turkish subtitle under it."""
        next_y = self.add(line["en"], start, end, y, 70, config.FONT_BOLD, width=21)
        return self.add(line["tr"], start, end, next_y + 36, 44, config.FONT_REGULAR,
                        color="0xFFE14D", width=34, box=0.6)


def build_text(captions, script):
    captions.pair(script["hook"], 0.2, 4.0, y=420)
    captions.pair(script["beats"][0], 4.0, 7.5)
    captions.pair(script["beats"][1], 7.5, 11.0)
    captions.pair(script["bridge"], 11.0, 16.0, y=140)
    feature = config.FEATURES[script["feature"]]
    y = captions.add(feature["en"], 11.4, 16.0, 1430, 56, config.FONT_BOLD, color="0x22D3EE", width=26, box=0.75)
    captions.add(feature["tr"], 11.4, 16.0, y + 20, 40, config.FONT_REGULAR, color="0xFFE14D", width=36, box=0.75)
    captions.pair(script["beats"][2], 16.0, 19.5)
    captions.pair(script["beats"][3], 19.5, 23.0)
    y = captions.add(config.APP_NAME, 23.0, 28.0, 1000, 100, config.FONT_BOLD, width=18, box=0)
    captions.pair({"en": config.STORE_LINE, "tr": config.STORE_LINE_TR}, 23.4, 28.0, y=y + 50)


def render(script, footage, workdir, out_path, music=None):
    workdir, out_path = Path(workdir), Path(out_path)
    workdir.mkdir(parents=True, exist_ok=True)
    parts = []
    for name, duration in SEGMENTS:
        dst = workdir / f"seg_{name}.mp4"
        if name.startswith("clip"):
            fill_clip(footage[int(name[-1]) - 1], dst, duration)
        elif name == "app":
            src = app_clip_for(script["feature"])
            if src:
                framed_clip(src, dst, duration)
            else:
                log.warning("No app recording in assets/app: using footage for the app moment")
                fill_clip(footage[0], dst, duration)
        else:
            cta = config.APP_CLIPS / "cta.mp4"
            if cta.exists():
                framed_clip(cta, dst, duration)
            else:
                card_clip(dst, duration, config.APP_CLIPS / "logo.png")
        parts.append(dst)

    concat_list = workdir / "parts.txt"
    concat_list.write_text("".join(f"file '{p}'\n" for p in parts))
    joined = workdir / "joined.mp4"
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", concat_list, "-c", "copy", joined])

    captions = Captions(workdir)
    build_text(captions, script)
    filter_script = workdir / "text.filter"
    filter_script.write_text(",".join(captions.filters), encoding="utf-8")

    cmd = ["ffmpeg", "-y", "-i", joined]
    if music:
        cmd += ["-stream_loop", "-1", "-i", music]
        audio = f"[1:a]atrim=0:{TOTAL},afade=t=in:d=0.4,afade=t=out:st={TOTAL - 1.8}:d=1.8,volume=0.9[a]"
    else:
        cmd += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
        audio = f"[1:a]atrim=0:{TOTAL}[a]"
    graph_file = workdir / "final.filter"
    graph_file.write_text(f"[0:v]{filter_script.read_text(encoding='utf-8')}[v];{audio}", encoding="utf-8")
    run(cmd + ["-filter_complex_script", graph_file, "-map", "[v]", "-map", "[a]",
               "-t", f"{TOTAL}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
               "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", str(FPS),
               "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", out_path])
    return out_path
