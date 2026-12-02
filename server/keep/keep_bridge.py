"""Read, or clear items from, one Google Keep list.

  keep_bridge.py                  print {"items": [{"id", "text", "checked"}]}
  keep_bridge.py delete ID [ID..] delete those items from the list, print {"deleted": N}

Only items inside the configured list can be deleted; any other id is ignored.
Called by the Node server (src/keepImporter.js) with credentials from the
environment (server/.env):

  KEEP_EMAIL         the throwaway Google account that the list is shared with
  KEEP_MASTER_TOKEN  that account's master token (see get_master_token.py)
  KEEP_LIST_TITLE    title of the list to read (default: "Shopping list")

Errors go to stderr as one readable line with a non-zero exit code.
"""
import json
import os
import sys


def fail(message):
    print(message, file=sys.stderr)
    sys.exit(1)


def main():
    email = os.environ.get("KEEP_EMAIL")
    master_token = os.environ.get("KEEP_MASTER_TOKEN")
    title = os.environ.get("KEEP_LIST_TITLE", "Shopping list").strip()
    if not email or not master_token:
        fail("KEEP_EMAIL and KEEP_MASTER_TOKEN must be set in server/.env")

    # Trust the OS certificate store (antivirus HTTPS scanning installs its own
    # root there); Python's bundled list would reject it. Optional on clean networks.
    try:
        import truststore
        truststore.inject_into_ssl()
    except ImportError:
        pass

    try:
        import gkeepapi
    except ImportError:
        fail("gkeepapi is not installed - run: pip install -r keep/requirements.txt")

    keep = gkeepapi.Keep()
    try:
        keep.authenticate(email, master_token)
    except Exception as err:
        fail("Keep login or sync failed: %s" % err)

    lists = [n for n in keep.all() if isinstance(n, gkeepapi.node.List) and not n.trashed]
    matches = [n for n in lists if (n.title or "").strip().lower() == title.lower()]
    if not matches:
        seen = ", ".join('"%s"' % (n.title or "untitled") for n in lists) or "none"
        fail('No Keep list titled "%s" is visible to %s. Lists it can see: %s' % (title, email, seen))

    all_items = [item for note in matches for item in note.items]

    if sys.argv[1:2] == ["delete"]:
        wanted = set(sys.argv[2:])
        doomed = [item for item in all_items if item.id in wanted]
        for item in doomed:
            item.delete()
        if doomed:
            try:
                keep.sync()
            except Exception as err:
                fail("Keep could not save the deletion: %s" % err)
        print(json.dumps({"deleted": len(doomed)}))
        return

    items = [{"id": item.id, "text": item.text, "checked": bool(item.checked)} for item in all_items]
    print(json.dumps({"items": items}))


main()
