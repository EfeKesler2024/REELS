"""One-off: post a ready video from the repo through Buffer.
Reads data/manual/post.json: {"video": "...mp4", "caption": "...", "services": ["instagram"]}."""
import json
import logging
from pathlib import Path

from . import buffer

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")


def main():
    job = json.loads(Path("data/manual/post.json").read_text(encoding="utf-8"))
    org = buffer.organization_id()
    targets = [c for c in buffer.channels(org) if c["service"] in job["services"]]
    if not targets:
        raise SystemExit(f"No connected Buffer channel for {job['services']}")
    asset = buffer.upload(job["video"], org)
    for channel in targets:
        buffer.publish(channel, job["caption"], asset)


if __name__ == "__main__":
    main()
