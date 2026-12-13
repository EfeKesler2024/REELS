"""Ask the language model for today's topic, on-screen lines (EN + TR) and captions."""
import json

import requests

from . import config

LINE = {
    "type": "object",
    "additionalProperties": False,
    "properties": {"en": {"type": "string"}, "tr": {"type": "string"}},
    "required": ["en", "tr"],
}

MEMBER = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ["idle", "talk", "point", "wave", "cheer", "celebrate", "clap", "shocked", "sad",
                                              "run", "kick", "dribble", "shoot", "lift", "trophy", "phone", "mic"]},
        "kit": {"type": "string"}, "kit2": {"type": "string"}, "number": {"type": "string"},
        "hair": {"type": "string", "enum": ["none", "short", "curly", "long", "bun", "cap", "headband"]},
        "outfit": {"type": "string", "enum": ["jersey", "tank", "suit", "hoodie"]},
    },
    "required": ["action", "kit", "kit2", "number", "hair", "outfit"],
}

SCENE = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "set": {"type": "string", "enum": ["stadium", "court", "gym", "track", "living_room", "press", "podium", "street"]},
        "cast": {"type": "array", "items": MEMBER, "minItems": 1, "maxItems": 3},
        "badge": {"type": "string"},
        "score": {"type": "string"},
    },
    "required": ["set", "cast", "badge", "score"],
}

SCENE_LINE = {
    "type": "object",
    "additionalProperties": False,
    "properties": {"en": {"type": "string"}, "tr": {"type": "string"}, "scene": SCENE},
    "required": ["en", "tr", "scene"],
}

SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "topic": {"type": "string"},
        "hook": SCENE_LINE,
        "cover": LINE,
        "beats": {"type": "array", "items": SCENE_LINE, "minItems": 4, "maxItems": 4},
        "bridge": LINE,
        "caption_en": {"type": "string"},
        "caption_tr": {"type": "string"},
        "hashtags": {"type": "array", "items": {"type": "string"}, "minItems": 5, "maxItems": 12},
    },
    "required": ["topic", "hook", "cover", "beats", "bridge",
                 "caption_en", "caption_tr", "hashtags"],
}

INSTRUCTIONS = """You write a fast 16-second vertical sports short (every scene is on screen for only 2 seconds) for Instagram Reels and TikTok, drawn as a
thumbnail-style cartoon (round white-headed characters, bold outlines).
It must feel like a normal, watchable sports/fitness video, not an ad.

1. From the trending list, choose the ONE sports topic trending in the most countries
   (same match, athlete, record or event across regions). Avoid these recent topics: {recent}.
   If the list is empty, pick a timeless fitness topic that performs well on social media.
2. hook: a scroll-stopping first line (max 6 words) about that topic.
3. beats: 4 punchy lines (max 7 words each, readable in 2 seconds) with real, widely reported facts or a fitness
   angle viewers can try themselves. Never invent statistics; if unsure, stay general.
4. bridge: one natural line that links the topic to today's app feature, shown while the
   app is on screen (max 10 words). Today's feature: "{feature}".
   Example: "Pros track everything. I use {app} for that."
5. caption_en: 1-2 engaging sentences + a question to drive comments.
   caption_tr: the same caption in natural Turkish.
6. cover: the thumbnail text (max 5 words) that makes people tap: a curiosity question or a bold
   claim that the video answers, e.g. "Could *you* run this fast?", "Why nobody *stops* him". It must
   be true to the video (no clickbait the video doesn't pay off). cover.tr: natural Turkish.
7. hashtags: 5-12 lowercase hashtags without '#', trending + fitness mix.
Every "tr" field is a natural Turkish translation of its "en" field (used as subtitles).
Wrap 1-3 key words of each "en" line in *asterisks* to highlight them.
scene (hook and every beat): what the cartoon shows while that line is on screen.
  set: stadium | court | gym | track | living_room (fans watching TV) | press (press conference) | podium | street
  cast: 1-3 characters. action: idle, talk, point, wave, cheer, celebrate, clap, shocked, sad, run, kick,
  dribble, shoot, lift, trophy, phone, mic. kit/kit2: shirt/shorts colours as #rrggbb (team colours are fine,
  but never logos or real names on shirts). number: shirt number or "". hair: none, short, curly, long, bun,
  cap, headband. outfit: jersey, tank, suit (coaches, officials), hoodie (fans).
  badge: a very short pop-up like "89'", "+3 KG", "RECORD" or "". score: scoreboard text like "2 - 1" or "".
  Vary the sets and actions across the 5 scenes; make each one show what its line says.
No medical or weight-loss promises. Do not mention prices."""


def build_prompt(trend_digest, recent_topics, feature):
    head = INSTRUCTIONS.format(recent=", ".join(recent_topics) or "none",
                               feature=config.FEATURES[feature]["en"], app=config.APP_NAME)
    return f"{head}\n\nTrending sports videos today (country, title, views):\n{trend_digest or '(empty)'}"


def output_text(payload):
    for item in payload.get("output", []):
        for part in item.get("content", []) or []:
            if part.get("type") == "output_text":
                return part.get("text", "")
    raise ValueError("No text in model response")


def generate(trend_digest, recent_topics, feature, session=requests):
    if not config.OPENAI_API_KEY:
        raise RuntimeError("OPENAI_API_KEY is required")
    response = session.post(
        "https://api.openai.com/v1/responses",
        headers={"Authorization": f"Bearer {config.OPENAI_API_KEY}"},
        json={
            "model": config.OPENAI_MODEL,
            "input": build_prompt(trend_digest, recent_topics, feature),
            "text": {"format": {"type": "json_schema", "name": "reel", "schema": SCHEMA, "strict": True}},
        },
        timeout=120,
    )
    if response.status_code != 200:
        raise RuntimeError(f"OpenAI HTTP {response.status_code}: {response.text[:300]}")
    data = json.loads(output_text(response.json()))
    data["feature"] = feature
    return validate(data)


def pick_feature(history, available):
    """Next feature in FEATURE_CYCLE (AI features twice per cycle), skipping ones without a clip."""
    cycle = [f for f in config.FEATURE_CYCLE if f in available] or list(config.FEATURE_CYCLE)
    return cycle[len(history) % len(cycle)]


def validate(data):
    missing = [key for key in SCHEMA["required"] if key not in data and key != "cover"]  # cover is optional
    if missing:
        raise ValueError(f"Script is missing: {', '.join(missing)}")
    if len(data["beats"]) != 4:
        raise ValueError("Script must have exactly 4 beats")
    for line in [data["hook"], data["bridge"], *data["beats"]]:
        if not line.get("en") or not line.get("tr"):
            raise ValueError("Every line needs 'en' and 'tr'")
    if data.get("feature") not in config.FEATURES:
        data["feature"] = "calorie_photo"
    return data


def caption(data):
    tags = " ".join("#" + t.strip().lstrip("#").replace(" ", "") for t in data["hashtags"] if t.strip())
    text = (f'{data["caption_en"]}\n\n🇹🇷 {data["caption_tr"]}\n\n'
            f"📲 {config.APP_NAME}: {config.FEATURES[data['feature']]['en']}. "
            f"{config.STORE_LINE} (link in bio)\n\n{tags}")
    return text[:2200]
