"""One-time TikTok login to get the refresh token for the TIKTOK_REFRESH_TOKEN secret.

Usage (on your computer):
  python tools/tiktok_auth.py CLIENT_KEY CLIENT_SECRET REDIRECT_URI
1. Open the printed link, log in with the TikTok account that will post, allow access.
2. TikTok sends you to REDIRECT_URI?code=...  Copy the whole address from the browser bar
   and paste it here.
3. The script prints the refresh token (valid ~1 year; the bot renews it).
"""
import secrets
import sys
import urllib.parse

import requests


def main():
    if len(sys.argv) != 4:
        print(__doc__)
        sys.exit(1)
    client_key, client_secret, redirect_uri = sys.argv[1:]
    state = secrets.token_urlsafe(16)
    query = urllib.parse.urlencode({
        "client_key": client_key, "scope": "user.info.basic,video.publish",
        "response_type": "code", "redirect_uri": redirect_uri, "state": state})
    print("\n1) Open this link and allow access:\n")
    print(f"https://www.tiktok.com/v2/auth/authorize/?{query}\n")
    pasted = input("2) Paste the full address you were sent to: ").strip()
    params = urllib.parse.parse_qs(urllib.parse.urlparse(pasted).query)
    if params.get("state", [None])[0] != state:
        sys.exit("State does not match: start again.")
    code = params.get("code", [None])[0]
    if not code:
        sys.exit("No code in that address.")
    response = requests.post("https://open.tiktokapis.com/v2/oauth/token/", data={
        "client_key": client_key, "client_secret": client_secret, "code": code,
        "grant_type": "authorization_code", "redirect_uri": redirect_uri}, timeout=30)
    body = response.json()
    if "refresh_token" not in body:
        sys.exit(f"TikTok refused: {body}")
    print("\n3) Save this as the GitHub secret TIKTOK_REFRESH_TOKEN:\n")
    print(body["refresh_token"])


if __name__ == "__main__":
    main()
