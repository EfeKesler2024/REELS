"""Generate scene images for free with Pollinations' keyless Classic API (best effort, rate-limited).
Reads tools/image_prompts.json: [{"name": "...", "prompt": "...", "seed": 1}], writes assets/gen/<name>.jpg.
Existing files are kept, so re-runs only fill the gaps."""
import json
import sys
import time
import urllib.parse
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "gen"
STYLE = ("cinematic semi-realistic digital painting, dramatic lighting, rich saturated colors, shallow depth of field, "
         "high detail, vertical composition, no text, no letters, no logos, no watermark")


def fetch(prompt, seed, width=1080, height=1920, tries=5):
    url = ("https://image.pollinations.ai/prompt/" + urllib.parse.quote(f"{prompt}, {STYLE}") +
           f"?width={width}&height={height}&seed={seed}&model=flux&nologo=true")
    for attempt in range(tries):
        try:
            r = requests.get(url, timeout=180)
            if r.status_code == 200 and r.headers.get("content-type", "").startswith("image"):
                return r.content
            print(f"  HTTP {r.status_code}: {r.text[:120]!r}", flush=True)
        except requests.RequestException as exc:
            print(f"  {exc}", flush=True)
        time.sleep(20 * (attempt + 1))
    return None


def main(path=ROOT / "tools" / "image_prompts.json"):
    OUT.mkdir(parents=True, exist_ok=True)
    items = json.loads(Path(path).read_text())
    made = 0
    for item in items:
        dst = OUT / f"{item['name']}.jpg"
        if dst.exists():
            continue
        print(f"{item['name']}: generating", flush=True)
        data = fetch(item["prompt"], item.get("seed", 7))
        if data:
            dst.write_bytes(data)
            made += 1
            print(f"  saved {dst.name} ({len(data) // 1024} KB)", flush=True)
        time.sleep(8)
    print(f"done: {made} new image(s)")
    return made


if __name__ == "__main__":
    main(*sys.argv[1:])
