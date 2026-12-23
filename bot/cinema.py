"""Cinematic 2.5D reel (remotion/src/cinema): illustrated NPC scenes split into a background plate and
a character layer (assets/npc/layers) that move at different speeds, fast cuts (every scene <= 2 s),
and the app answering the day's question inside a phone in the Sunset theme.

data/today.json for this format has "style": "cinema" and:
  format: coach | meal | program | meal_log | workout_log | stats  (follows the feature rotation)
  hook / beats (3) / payoff: {"en", "tr", "npc"}   (npc = file stem from assets/npc/npc.json)
  cta: {"en", "tr"}             a question that invites comments
  app (English, as the app shows it in English; the Turkish subtitles are the on-screen lines):
       coach   -> {"npc", "question", "answer"}
       meal    -> {"npc", "meal", "kcal", "protein", "carbs", "fat"}
       program -> {"npc", "plan_title", "plan_meta", "days": [{"title", "detail"}] x 3-5}
       meal_log -> {"npc", "meals": [{"name", "items", "kcal"}] x 2-4, "target_kcal", "protein", "carbs", "fat"}
       workout_log -> {"npc", "workout_title", "exercises": [{"name", "sets"}] x 3-5}
       stats   -> {"npc"} (+ optional "week_kcal" / "week_water" / "week_steps": 7 numbers each)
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
# format -> app feature (bot/config.py FEATURES). The day's feature follows config.FEATURE_CYCLE
# (AI features twice as often), see format_for(history).
FORMATS = {"coach": "ai_coach", "meal": "calorie_photo", "program": "program",
           "meal_log": "meal_log", "workout_log": "workout_log", "stats": "stats"}
TITLES = {
    "coach": {"en": "Ask the *AI Coach*", "tr": "AI Koç'a sor"},
    "meal": {"en": "*AI* reads your plate", "tr": "AI tabağını analiz ediyor"},
    "program": {"en": "*AI* builds your program", "tr": "AI antrenman programını hazırlıyor"},
    "meal_log": {"en": "Log meals in *seconds*", "tr": "Öğünlerini saniyeler içinde kaydet"},
    "workout_log": {"en": "Log *every set*", "tr": "Her seti kaydet"},
    "stats": {"en": "Your week in *one chart*", "tr": "Haftan tek grafikte"},
}


def format_for(history, avoid=None):
    """Today's format from the feature rotation (same order as the older cartoon bot).
    avoid: a format already used today by the other channel set; the next one in the cycle is taken."""
    n = len(history)
    for step in range(len(config.FEATURE_CYCLE)):
        feature = config.FEATURE_CYCLE[(n + step) % len(config.FEATURE_CYCLE)]
        fmt = next(f for f, feat in FORMATS.items() if feat == feature)
        if fmt != avoid:
            return fmt
    return fmt
FPS = 30
FRAMES = {"hook": 54, "beat": 48, "app": 156, "payoff": 54, "end": 66}  # keep in sync with CinemaReel.tsx


def _npcs():
    try:
        return json.loads((NPC_DIR / "npc.json").read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def _in_season(e, day):
    return str(e.get("from", "")) <= day <= str(e.get("until", "9999"))


def npc_ids(day=None):
    """NPCs usable on `day` (YYYY-MM-DD). Seasonal ones ("from"/"until") are used only inside their window,
    and while a seasonal set is active, only that set is used."""
    entries = _npcs()
    if day:
        seasonal = [e for e in entries if e.get("season") and _in_season(e, day)]
        if seasonal:
            entries = seasonal
        else:
            entries = [e for e in entries if not e.get("season")]
    return [Path(e["file"]).stem for e in entries]


def poster_ids():
    """NPC images that already carry an English headline / cards (framed in the upper part)."""
    return {Path(e["file"]).stem for e in _npcs() if e.get("poster")}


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
    known = npc_ids(str(data.get("date") or ""))
    posters = poster_ids()
    used = []

    def pick(want, allow_poster=True):
        pool = [n for n in known if allow_poster or n not in posters]
        if want in pool and want not in used:
            used.append(want)
            return want
        free = [n for n in pool if n not in used] or pool
        choice = free[len(used) % len(free)] if free else want
        used.append(choice)
        return choice

    out = dict(data)
    shot = lambda item, name: (lambda n: {**_line(item, name), "npc": n, "poster": n in posters})(pick(item.get("npc")))
    out["hook"] = shot(data["hook"], "hook")
    out["beats"] = [shot(b, "beat") for b in data["beats"]]
    out["payoff"] = shot(data["payoff"], "payoff")
    out["cta"] = _line(data["cta"], "cta")
    app = data["app"] if isinstance(data["app"], dict) else {}
    clean = {"npc": pick(app.get("npc"), allow_poster=False)}  # the phone shows the picture as the app's header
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
    elif fmt == "meal_log":
        meals = [m for m in app.get("meals") or [] if isinstance(m, dict) and m.get("name")][:4]
        if len(meals) < 2:
            raise ValueError("meal_log app needs 2-4 meals")
        clean.update(meals=[{"name": str(m["name"]).strip()[:16], "items": str(m.get("items", "")).strip()[:40],
                             "kcal": _num(m.get("kcal"), "meals.kcal", 20, 1500)} for m in meals],
                     target_kcal=_num(app.get("target_kcal", 2200), "target_kcal", 1200, 4000),
                     protein=_num(app.get("protein", 0), "protein", 0, 300), carbs=_num(app.get("carbs", 0), "carbs", 0, 500),
                     fat=_num(app.get("fat", 0), "fat", 0, 250))
    elif fmt == "workout_log":
        ex = [e for e in app.get("exercises") or [] if isinstance(e, dict) and e.get("name")][:5]
        if len(ex) < 3:
            raise ValueError("workout_log app needs 3-5 exercises")
        clean.update(workout_title=str(app.get("workout_title", "Antrenman")).strip()[:24],
                     exercises=[{"name": str(e["name"]).strip()[:28], "sets": str(e.get("sets", "")).strip()[:36]} for e in ex])
    elif fmt == "stats":
        for key, lo, hi in (("week_kcal", 800, 5000), ("week_water", 0, 6000), ("week_steps", 0, 40000)):
            vals = app.get(key)
            if isinstance(vals, list) and len(vals) == 7:
                clean[key] = [_num(v, key, lo, hi) for v in vals]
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
