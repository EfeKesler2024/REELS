"""All settings come from environment variables (GitHub Actions secrets)."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
APP_CLIPS = ASSETS / "app"
MUSIC_DIR = ASSETS / "music"
# Which channel set this run is for: "data" (main accounts) or e.g. "data/b" (second Buffer account,
# its own daily video). Each set has its own today.json and history.json.
DATA_DIR = ROOT / os.environ.get("REELS_DATA", "data")
HISTORY_FILE = DATA_DIR / "history.json"
OUT_DIR = Path(os.environ.get("OUT_DIR", ROOT / "out"))


def env(name, default=None):
    value = os.environ.get(name, "").strip()
    return value if value else default


def flag(name, default=False):
    value = os.environ.get(name, "").strip().lower()
    if not value:
        return default
    return value in ("1", "true", "yes", "on")


# Sources
YOUTUBE_API_KEY = env("YOUTUBE_API_KEY")
# Countries scanned for the "worldwide" sports trend.
TREND_REGIONS = env("TREND_REGIONS", "US,GB,BR,IN,ES,DE,FR,IT,MX,TR,AR,NG,ID,JP").split(",")
OPENAI_API_KEY = env("OPENAI_API_KEY")
OPENAI_MODEL = env("OPENAI_MODEL", "gpt-6-luna")

# App promotion
APP_NAME = env("APP_NAME", "FitnessTracker")
APP_TAGLINE = env("APP_TAGLINE", "AI fitness coach in your pocket")
APP_TAGLINE_TR = env("APP_TAGLINE_TR", "Cebindeki yapay zekâ fitness koçu")
STORE_LINE = env("STORE_LINE", "Now on Google Play Store")
STORE_LINE_TR = env("STORE_LINE_TR", "Şimdi Google Play Store'da")

# One feature is shown per day, in rotation. Each maps to assets/app/<key>.mp4
# and has a punchy headline shown under the app screen (English + Turkish).
FEATURES = {
    "calorie_photo": {"en": "Snap your meal, AI counts the calories",
                      "tr": "Yemeğinin fotoğrafını çek, kalorisini AI hesaplasın"},
    "ai_coach": {"en": "Your AI coach answers in seconds",
                 "tr": "AI koçun saniyeler içinde cevaplıyor"},
    "program": {"en": "AI builds your weekly workout plan",
                "tr": "AI haftalık antrenman programını hazırlıyor"},
    "meal_log": {"en": "Log meals and macros in seconds",
                 "tr": "Öğünlerini ve makrolarını saniyeler içinde kaydet"},
    "stats": {"en": "Weight, water, calories: all in one chart",
              "tr": "Kilo, su, kalori: hepsi tek grafikte"},
    "workout_log": {"en": "Log every set in seconds",
                    "tr": "Her seti saniyeler içinde kaydet"},
}

# Daily order of the promoted feature. AI features (AI coach, photo analysis,
# AI program) appear twice per cycle, the others once; the cycle then repeats.
FEATURE_CYCLE = ["ai_coach", "calorie_photo", "meal_log", "program", "ai_coach",
                 "calorie_photo", "workout_log", "program", "stats"]

# Publishing
IG_USER_ID = env("IG_USER_ID")
IG_ACCESS_TOKEN = env("IG_ACCESS_TOKEN")
# "Instagram API with Instagram Login" (no Facebook page needed)
IG_GRAPH_HOST = env("IG_GRAPH_HOST", "graph.instagram.com")
IG_GRAPH_VERSION = env("IG_GRAPH_VERSION", "v23.0")

BUFFER_API_KEY = env("BUFFER_API_KEY")
# Manual runs: post today's reel to platforms that did not get it yet (e.g. one connected later).
POST_MISSING = (env("POST_MISSING", "false") or "").lower() == "true"

TIKTOK_CLIENT_KEY = env("TIKTOK_CLIENT_KEY")
TIKTOK_CLIENT_SECRET = env("TIKTOK_CLIENT_SECRET")
TIKTOK_REFRESH_TOKEN = env("TIKTOK_REFRESH_TOKEN")
# PUBLIC_TO_EVERYONE needs an audited TikTok app; the bot falls back to SELF_ONLY.
TIKTOK_PRIVACY = env("TIKTOK_PRIVACY", "PUBLIC_TO_EVERYONE")

DRY_RUN = flag("DRY_RUN")
# Local time to publish at; the run starts earlier and waits. Empty = publish immediately.
PUBLISH_AT = env("PUBLISH_AT", "18:00")
TIMEZONE = env("TIMEZONE", "Europe/Istanbul")

# Music starts this many seconds into each track (skips slow intros). If a track is
# too short, the bot starts as late as possible while still filling the whole video.
MUSIC_START = float(env("MUSIC_START", "40"))

# Rendering
WIDTH, HEIGHT, FPS = 1080, 1920, 30
