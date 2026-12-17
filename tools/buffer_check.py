"""Read-only: print the status of Buffer posts (no posting). Usage: python tools/buffer_check.py ID [ID...]"""
import json, os, sys
import requests
API = "https://api.buffer.com"
key = os.environ["BUFFER_API_KEY"]
def gql(q, v=None):
    r = requests.post(API, json={"query": q, "variables": v or {}}, headers={"Authorization": f"Bearer {key}"}, timeout=60)
    return r.status_code, r.json() if r.headers.get("content-type", "").startswith("application/json") else r.text[:500]
fields = gql('{ __type(name: "Post") { fields { name type { name kind ofType { name } } } } }')
print("Post fields:", json.dumps(fields, ensure_ascii=False)[:1500])
names = [f["name"] for f in (((fields[1] or {}).get("data") or {}).get("__type") or {}).get("fields", [])] if isinstance(fields[1], dict) else []
want = [n for n in ("id", "status", "error", "sentAt", "dueAt", "externalLink", "text") if n in names]
sub = {"error": "error { message }"}
sel = " ".join(sub.get(n, n) for n in want) or "id"
for pid in sys.argv[1:]:
    code, body = gql("query P($id: PostId!) { post(input: {id: $id}) { %s } }" % sel, {"id": pid})
    if isinstance(body, dict) and body.get("errors") and "error {" in sel:
        code, body = gql("query P($id: PostId!) { post(input: {id: $id}) { %s } }" % sel.replace("error { message }", "error"), {"id": pid})
    print(pid, code, json.dumps(body, ensure_ascii=False)[:800])
