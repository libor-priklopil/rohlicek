"""One-time setup: turn a Google sign-in cookie into a Keep master token and save it to server/.env.

Run this yourself in a terminal (it asks for secrets, hidden as you type):

  python keep/get_master_token.py

Use the THROWAWAY account here, not your main one. The token is written straight
into server/.env (git-ignored) and is never printed.

Getting the cookie value it asks for:
  1. In a private/incognito browser window open https://accounts.google.com/EmbeddedSetup
  2. Sign in as the throwaway account and click "I agree". The page then stalls or goes blank - that is normal.
  3. Open DevTools (F12) > Application > Cookies > accounts.google.com and copy the value of "oauth_token"
     (it starts with oauth2_4/). It expires within minutes, so run this script right away.
"""
import getpass
import os
import secrets
import sys

import gpsoauth

ENV_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".env")


def existing_keys(path):
    if not os.path.exists(path):
        return set()
    with open(path, encoding="utf-8") as f:
        return {line.split("=", 1)[0].strip() for line in f if "=" in line and not line.lstrip().startswith("#")}


def main():
    email = input("Throwaway Google account email: ").strip()
    oauth_token = getpass.getpass("oauth_token cookie value (hidden): ").strip()
    if not email or not oauth_token:
        sys.exit("Both values are required.")

    response = gpsoauth.exchange_token(email, oauth_token, secrets.token_hex(8))
    master_token = response.get("Token")
    if not master_token:
        sys.exit("Google refused the token (%s). The cookie probably expired - get a fresh one and retry." % response.get("Error", "unknown error"))

    wanted = {
        "KEEP_EMAIL": email,
        "KEEP_MASTER_TOKEN": master_token,
        "KEEP_LIST_TITLE": "Shopping list",
    }
    have = existing_keys(ENV_PATH)
    clash = sorted(k for k in wanted if k in have)
    if clash:
        sys.exit("server/.env already defines %s - remove those lines first, then rerun." % ", ".join(clash))

    needs_newline = os.path.exists(ENV_PATH) and os.path.getsize(ENV_PATH) > 0
    if needs_newline:
        with open(ENV_PATH, "rb") as f:
            f.seek(-1, os.SEEK_END)
            needs_newline = f.read(1) != b"\n"
    with open(ENV_PATH, "a", encoding="utf-8") as f:
        if needs_newline:
            f.write("\n")
        for key, value in wanted.items():
            f.write("%s=%s\n" % (key, value))
    print("Saved KEEP_EMAIL, KEEP_MASTER_TOKEN and KEEP_LIST_TITLE to server/.env. Restart the server to use them.")


main()
