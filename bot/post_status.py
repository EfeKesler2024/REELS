"""Print the Buffer status of the posts listed in data/manual/status.json."""
import json
from pathlib import Path

from . import buffer

for pid in json.loads(Path("data/manual/status.json").read_text())["ids"]:
    for q in ("query P($id: PostId!) { post(input: {id: $id}) { id status sentAt externalLink error { message } } }",
              "query P($id: PostId!) { post(input: {id: $id}) { id status sentAt externalLink } }",
              "query P($id: PostId!) { post(input: {id: $id}) { id status } }"):
        try:
            print("POST", json.dumps(buffer.gql(q, {"id": pid})))
            break
        except Exception as e:
            print("TRY", e)
