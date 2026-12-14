"""Cinematic 2.5D reel (remotion/src/cinema): illustrated NPC scenes split into a background plate and
a character layer (assets/npc/layers) that move at different speeds, fast cuts (every scene <= 2 s),
and the app answering the day's question inside a phone in the Sunset theme.

data/today.json for this format has "style": "cinema" and:
  format: coach | meal | program
  hook / beats (3) / payoff: {"en", "tr", "npc"}   (npc = file stem from assets/npc/npc.json)
  cta: {"en", "tr"}             a question that invites comments
  app: coach   -> {"npc", "question", "answer"}            (Turkish, as the app shows it)
       meal    -> {"npc", "meal", "kcal", "protein", "carbs", "fat"}
       program -> {"npc", "plan_title", "plan_meta", "days": [{"title", "detail"}] x 3-5}
  cover, caption_en, caption_tr, hashtags, topic, date
No NPC image is used twice in one video.
"""
import json
import logging
import os
import subprocess
from pathlib import Path

from . import config

log = logging.getLogger(__name__)
REMOTION_DIR = config.ROOT / "remotion"
NPC_DIR = config.ASSETS / "npc"
FORMATS = {"coach": "ai_coach", "meal": "calorie_photo", "program": "program"}
TITLES = {
    "coach": {"en": "Ask the *AI Coach*", "tr": "AI Koç'a sor"},
    "meal": {"en": "*AI* reads your plate", "tr": "AI tabağını analiz ediyor"},
    "program": {"en": "*AI* builds your program", "tr": "AI antrenman programını hazırlıyor"},
}
FPS = 30
FRAMES = {"hook": 54, "beat": 48, "app": 156, "payoff": 54, "end": 66}  # keep in sync with CinemaReel.tsx


def npc_ids():
    try:
        return [Path(e["file"]).stem for e in json.loads((NPC_DIR / "npc.json").read_text(encoding="utf-8"))]
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def video_length(beats=3):
    return (FRAMES["hook"] + beats * FRAMES["beat"] + FRAMES["app"] + FRAMES["payoff"] + FRAMES["end"]) / FPS


def _line(item, name):
    if not isinstance(item, dict) or not str(item.get("en", "")).strip() or not str(item.get("tr", "")).strip():
        raise ValueError(f"'{name}' needs 'en' and 'tr'")
    return {"en": str(item["en"]).strip(), "tr": str(item["tr"]).strip()}


def _num(value, name, lo, hi):
    try:
        v = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"app.{name} must be a number")
    if not lo <= v <= hi:
        raise ValueError(f"app.{name} out of range")
    return round(v)


def validate(data):
    """Check a cinema script; unknown or repeated NPCs are replaced so every shot is a different image."""
    fmt = data.get("format")
    if fmt not in FORMATS:
        raise ValueError(f"format must be one of {', '.join(FORMATS)}")
    for key in ("topic", "hook", "beats", "payoff", "cta", "app", "caption_en", "caption_tr", "hashtags"):
        if key not in data:
            raise ValueError(f"Script is missing: {key}")
    if not 2 <= len(data["beats"]) <= 4:
        raise ValueError("Script needs 2-4 beats")
    known = npc_ids()
    used = []

    def pick(want):
        if want in known and want not in used:
            used.append(want)
            return want
        free = [n for n in known if n not in used] or known
        choice = free[len(used) % len(free)] if free else want
        used.append(choice)
        return choice

    out = dict(data)
    out["hook"] = {**_line(data["hook"], "hook"), "npc": pick(data["hook"].get("npc"))}
    out["beats"] = [{**_line(b, "beat"), "npc": pick(b.get("npc"))} for b in data["beats"]]
    out["payoff"] = {**_line(data["payoff"], "payoff"), "npc": pick(data["payoff"].get("npc"))}
    out["cta"] = _line(data["cta"], "cta")
    app = data["app"] if isinstance(data["app"], dict) else {}
    clean = {"npc": pick(app.get("npc"))}
    if fmt == "coach":
        if not str(app.get("question", "")).strip() or not str(app.get("answer", "")).strip():
            raise ValueError("coach app needs question and answer")
        clean.update(question=str(app["question"]).strip()[:140], answer=str(app["answer"]).strip()[:420])
    elif fmt == "meal":
        if not str(app.get("meal", "")).strip():
            raise ValueError("meal app needs meal")
        clean.update(meal=str(app["meal"]).strip()[:48], kcal=_num(app.get("kcal"), "kcal", 50, 2500),
                     protein=_num(app.get("protein"), "protein", 0, 250), carbs=_num(app.get("carbs"), "carbs", 0, 400),
                     fat=_num(app.get("fat"), "fat", 0, 200))
    else:
        days = [d for d in app.get("days") or [] if isinstance(d, dict) and d.get("title")][:5]
        if len(days) < 3 or not str(app.get("plan_title", "")).strip():
            raise ValueError("program app needs plan_title and 3-5 days")
        clean.update(plan_title=str(app["plan_title"]).strip()[:40], plan_meta=str(app.get("plan_meta", "")).strip()[:60],
                     days=[{"title": str(d["title"]).strip()[:32], "detail": str(d.get("detail", "")).strip()[:44]} for d in days])
    out["app"] = clean
    out["feature"] = FORMATS[fmt]
    out["style"] = "cinema"
    return out


def _asset_path(path):
    return Path(path).resolve().relative_to(config.ASSETS.resolve()).as_posix() if path else None


def build_spec(script, music=None, offset=0.0):
    logo = config.APP_CLIPS / "logo.png"
    return {
        "format": script["format"],
        "hook": script["hook"],
        "beats": script["beats"],
        "app": {**script["app"], "title": TITLES[script["format"]]},
        "payoff": script["payoff"],
        "cta": script["cta"],
        "store": {"en": config.STORE_LINE, "tr": config.STORE_LINE_TR},
        "app_name": config.APP_NAME,
        "logo": _asset_path(logo) if logo.exists() else None,
        "music": _asset_path(music),
        "music_offset": round(float(offset), 2),
    }


def render(script, workdir, out_path, music=None):
    from .render import music_offset, track_length
    workdir, out_path = Path(workdir), Path(out_path).resolve()
    workdir.mkdir(parents=True, exist_ok=True)
    offset = music_offset(track_length(music), video_length(len(script["beats"]))) if music else 0.0
    props = (workdir / "props.json").resolve()
    props.write_text(json.dumps(build_spec(script, music, offset), ensure_ascii=False, indent=2), encoding="utf-8")
    cmd = ["npx", "remotion", "render", "src/index.ts", "Cinema", str(out_path),
           f"--props={props}", f"--public-dir={config.ASSETS.resolve()}",
           "--codec=h264", "--crf=16", "--jpeg-quality=95", "--audio-codec=aac", "--log=error"]
    browser = os.environ.get("REMOTION_BROWSER")
    if browser:
        cmd.append(f"--browser-executable={browser}")
    result = subprocess.run(cmd, cwd=REMOTION_DIR, capture_output=True, text=True)
    if result.returncode != 0 or not out_path.exists():
        raise RuntimeError(f"Remotion render failed:\n{(result.stderr or result.stdout)[-3000:]}")
    return out_path
