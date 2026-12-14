"""Click-worthy cover for each reel.

Instagram and TikTok take the cover from a frame of the video (Buffer: metadata.thumbnailOffset),
so we design a cover image and put it as the first few frames of the video, then point the
thumbnail offset at it. On screen it lasts 0.1 s, the hook starts right after it.

Cover = the most eventful frame of the hook scene (zoomed a little) + darkened top and bottom +
a short curiosity line in huge letters (keywords yellow) + Turkish line below. All text sits in the
central 3:4 area so the profile grid (which crops reels to 3:4) shows it whole.
"""
import logging
import re
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

from . import config

log = logging.getLogger(__name__)
W, H = 1080, 1920
FPS = 30
COVER_FRAMES = 3          # 0.1 s at 30 fps
THUMBNAIL_OFFSET_MS = 50  # middle of the cover frames
YELLOW, WHITE = (255, 214, 0), (255, 255, 255)
FONTS = config.ASSETS / "fonts"


def cover_text(script):
    """(en, tr) for the cover: the script's own 'cover' teaser if it has one, else the hook."""
    item = script.get("cover") or script["hook"]
    if isinstance(item, str):
        return item, ""
    return item.get("en", ""), item.get("tr", "")


def _words(text):
    """[(word, highlighted)] — *stars* mark the highlighted words, as in the on-screen lines."""
    out, hot = [], False
    for token in re.split(r"(\*)", text.strip()):
        if token == "*":
            hot = not hot
            continue
        out += [(w.upper(), hot) for w in token.split()]
    if out and not any(h for _, h in out):  # no highlight given: light up the last word
        out[-1] = (out[-1][0], True)
    return out


def _wrap(words, font, draw, width):
    lines, line = [], []
    for word in words:
        trial = " ".join(w for w, _ in line + [word])
        if line and draw.textlength(trial, font=font) > width:
            lines.append(line)
            line = [word]
        else:
            line.append(word)
    return lines + ([line] if line else [])


def _fit(words, draw, width, max_lines=4):
    for size in range(150, 70, -6):
        font = ImageFont.truetype(str(FONTS / "InterDisplay-Black.otf"), size)
        lines = _wrap(words, font, draw, width)
        if len(lines) <= max_lines and all(draw.textlength(" ".join(w for w, _ in l), font=font) <= width for l in lines):
            return font, lines
    return font, lines


BAND = (470, 1530)  # the action part of a frame: below the video's own headline, above its subtitles
PANEL = (10, 12, 22)


def _compose(frame, panel_bottom):
    """Dark text panel on top, the frame's action band below it (fading in under the panel)."""
    band = frame.crop((0, BAND[0], W, BAND[1]))
    img = Image.new("RGB", (W, H), PANEL)
    y0 = max(0, panel_bottom - 140)
    img.paste(band, (0, y0))
    if y0 + band.height < H:  # short panel: stretch the band to reach the bottom
        band = band.resize((W, H - y0))
        img.paste(band, (0, y0))
    mask = Image.new("L", (1, H))
    for y in range(H):
        top = 1.0 if y < y0 else max(0.0, 1 - (y - y0) / 200)
        low = max(0.0, (y - (H - 170)) / 170) * 0.85
        mask.putpixel((0, y), int(255 * max(top, low)))
    return Image.composite(Image.new("RGB", (W, H), PANEL), img, mask.resize((W, H)))


def make_cover(frame_path, script, out_path):
    base = Image.open(frame_path).convert("RGB").resize((W, H))
    # slight punch-in + more contrast/colour: thumbnails are seen small
    z = 1.08
    base = base.resize((int(W * z), int(H * z))).crop((int(W * (z - 1) / 2), int(H * (z - 1) / 2),
                                                        int(W * (z - 1) / 2) + W, int(H * (z - 1) / 2) + H))
    base = ImageEnhance.Contrast(ImageEnhance.Color(base).enhance(1.25)).enhance(1.12)
    draw = ImageDraw.Draw(base)
    en, tr = cover_text(script)
    font, lines = _fit(_words(en), draw, W - 140)
    size = font.size
    top = 300  # inside the 3:4 grid crop (240..1680)
    text_bottom = top + int(size * 1.05) * len(lines) + (20 + 62 * 2 if tr else 0)
    img = _compose(base, text_bottom + 30)
    draw = ImageDraw.Draw(img)
    y = top
    for line in lines:
        text = " ".join(w for w, _ in line)
        x = (W - draw.textlength(text, font=font)) / 2
        for word, hot in line:
            # thick black outline + soft drop shadow so it reads on any frame
            shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(shadow).text((x + 8, y + 12), word, font=font, fill=(0, 0, 0, 170))
            img.paste(shadow.filter(ImageFilter.GaussianBlur(10)), (0, 0), shadow.filter(ImageFilter.GaussianBlur(10)))
            draw = ImageDraw.Draw(img)
            draw.text((x, y), word, font=font, fill=YELLOW if hot else WHITE,
                      stroke_width=max(6, size // 14), stroke_fill=(0, 0, 0))
            x += draw.textlength(word + " ", font=font)
        y += int(size * 1.05)

    if tr:
        small = ImageFont.truetype(str(FONTS / "InterDisplay-Bold.otf"), 50)
        tr_lines = _wrap([(w, False) for w in tr.upper().split()], small, draw, W - 200)
        y += 20
        for line in tr_lines[:2]:
            text = " ".join(w for w, _ in line)
            draw.text(((W - draw.textlength(text, font=small)) / 2, y), text, font=small, fill=WHITE,
                      stroke_width=5, stroke_fill=(0, 0, 0))
            y += 62
    img.save(out_path, quality=95)
    return Path(out_path)


def _frame(video, seconds, out_path):
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{seconds:.2f}", "-i", str(video),
                    "-frames:v", "1", str(out_path)], check=True)
    return out_path


def pick_frame(video, workdir, start=0.6, end=4.2, samples=7):
    """The busiest frame of the hook scene (most edges = most going on), so the cover isn't empty."""
    workdir = Path(workdir)
    best, best_score = None, -1.0
    for i in range(samples):
        t = start + (end - start) * i / max(1, samples - 1)
        path = _frame(video, t, workdir / f"cand_{i}.png")
        small = Image.open(path).convert("L").resize((270, 480))
        score = sum(small.filter(ImageFilter.FIND_EDGES).getdata()) / (270 * 480)
        if score > best_score:
            best, best_score = path, score
    return best


def npc_frame(script, workdir):
    """Cinematic format: the hook's NPC illustration, clean (no on-screen text), filling 1080x1920."""
    src = config.ASSETS / "npc" / f"{script['hook']['npc']}.jpg"
    im = Image.open(src).convert("RGB")
    scale = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    left, top = (im.width - W) // 2, (im.height - H) // 2
    im = im.crop((left, top, left + W, top + H))
    # the cover text sits in the upper half: move the character down so the face stays visible,
    # and fill the top with a blurred copy of the same picture
    canvas = im.filter(ImageFilter.GaussianBlur(28))
    shift = int(H * 0.3)
    canvas.paste(im.crop((0, 0, W, H - shift)), (0, shift))
    edge = Image.linear_gradient("L").resize((W, 160))
    canvas.paste(im.crop((0, 0, W, 160)).filter(ImageFilter.GaussianBlur(28)), (0, shift), Image.eval(edge, lambda v: 255 - v))
    out = Path(workdir) / "npc_frame.png"
    canvas.save(out)
    return out


def prepend(video, cover_img, out_path):
    """Put the cover as the first 0.1 s; the audio is delayed by the same amount."""
    tmp = Path(out_path).with_suffix(".tmp.mp4")
    ms = int(COVER_FRAMES * 1000 / FPS)
    cmd = ["ffmpeg", "-y", "-v", "error",
           "-loop", "1", "-framerate", str(FPS), "-t", f"{COVER_FRAMES / FPS:.4f}", "-i", str(cover_img),
           "-i", str(video),
           "-filter_complex",
           f"[0:v]scale={W}:{H},setsar=1,fps={FPS},format=yuv420p[c];"
           f"[1:v]scale={W}:{H},setsar=1,fps={FPS},format=yuv420p[v];"
           f"[c][v]concat=n=2:v=1:a=0[outv];[1:a]adelay={ms}|{ms}[outa]",
           "-map", "[outv]", "-map", "[outa]",
           "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-profile:v", "high", "-level", "4.1",
           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
           "-movflags", "+faststart", "-shortest", str(tmp)]
    subprocess.run(cmd, check=True)
    tmp.replace(out_path)
    return Path(out_path)


def add_cover(video, script, workdir):
    """Design the cover from the video and bake it in as the first frames. Returns the cover image path.
    Never breaks the run: on any error the video is left as it was."""
    workdir = Path(workdir)
    workdir.mkdir(parents=True, exist_ok=True)
    try:
        frame = npc_frame(script, workdir) if script.get("style") == "cinema" else pick_frame(video, workdir)
        cover = make_cover(frame, script, workdir.parent / "cover.jpg")
        prepend(video, cover, video)
        log.info("Cover added (%s)", cover_text(script)[0])
        return cover
    except Exception as error:  # a missing cover must not stop the daily post
        log.warning("Cover skipped: %s", error)
        return None
