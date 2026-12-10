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

SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "topic": {"type": "string"},
        "hook": LINE,
        "beats": {"type": "array", "items": LINE, "minItems": 4, "maxItems": 4},
        "bridge": LINE,
        "footage_queries": {"type": "array", "items": {"type": "string"}, "minItems": 3, "maxItems": 3},
        "caption_en": {"type": "string"},
        "caption_tr": {"type": "string"},
        "hashtags": {"type": "array", "items": {"type": "string"}, "minItems": 5, "maxItems": 12},
    },
    "required": ["topic", "hook", "beats", "bridge", "footage_queries",
                 "caption_en", "caption_tr", "hashtags"],
}

INSTRUCTIONS = """You write a 28-second vertical sports short for Instagram Reels and TikTok.
It must feel like a normal, watchable sports/fitness video, not an ad.

1. From the trending list, choose the ONE sports topic trending in the most countries
   (same match, athlete, record or event across regions). Avoid these recent topics: {recent}.
   If the list is empty, pick a timeless fitness topic that performs well on social media.
2. hook: a scroll-stopping first line (max 7 words) about that topic.
3. beats: 4 short lines (max 9 words each) with real, widely reported facts or a fitness
   angle viewers can try themselves. Never invent statistics; if unsure, stay general.
4. bridge: one natural line that links the topic to today's app feature, shown while the
   app is on screen (max 10 words). Today's feature: "{feature}".
   Example: "Pros track everything. I use {app} for that."
5. footage_queries: 3 English stock-video searches (2-3 words each) for generic sports
   footage that fits (no team names, logos or real people's names).
6. caption_en: 1-2 engaging sentences + a question to drive comments.
   caption_tr: the same caption in natural Turkish.
7. hashtags: 5-12 lowercase hashtags without '#', trending + fitness mix.
Every "tr" field is a natural Turkish translation of its "en" field (used as subtitles).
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
    """Rotate: the feature shown longest ago (or never) comes next."""
    options = [f for f in config.FEATURES if f in available] or list(config.FEATURES)
    last_used = {}
    for index, entry in enumerate(history):
        last_used[entry.get("feature")] = index
    return min(options, key=lambda f: (last_used.get(f, -1), options.index(f)))


def validate(data):
    missing = [key for key in SCHEMA["required"] if key not in data]
    if missing:
        raise ValueError(f"Script is missing: {', '.join(missing)}")
    if len(data["beats"]) != 4:
        raise ValueError("Script must have exactly 4 beats")
    if len(data["footage_queries"]) < 3:
        raise ValueError("Script needs 3 footage queries")
    for line in [data["hook"], data["bridge"], *data["beats"]]:
        if not line.get("en") or not line.get("tr"):
            raise ValueError("Every line needs 'en' and 'tr'")
    if data.get("feature") not in config.FEATURES:
        data["feature"] = "calorie_photo"
    return data


def footage_credit():
    return "Pixabay" if config.PIXABAY_API_KEY else "Pexels"


def caption(data):
    tags = " ".join("#" + t.strip().lstrip("#").replace(" ", "") for t in data["hashtags"] if t.strip())
    text = (f'{data["caption_en"]}\n\n🇹🇷 {data["caption_tr"]}\n\n'
            f"📲 {config.APP_NAME}: {config.FEATURES[data['feature']]['en']}. "
            f"{config.STORE_LINE} (link in bio)\n🎬 Footage: {footage_credit()}\n\n{tags}")
    return text[:2200]
