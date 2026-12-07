"""Mastery Rank insignia for Pantheon's home page (s57): the picture of each rank, 0 to the highest the wiki shows.

Reads the WARFRAME Wiki's file list for the Mastery Rank page (wiki.warframe.com, CC BY-NC-SA 3.0): Unranked.png for
rank 0 and IconRank<N>.png for ranks 1 and up. Each is fetched as the wiki's own 64 px wide copy and written to
app/img/mastery/rank-<N>.png, with app/img/mastery/sources.json (bytes and SHA-256 of each file). Sends nothing but
the public file names. Run again when the game adds Legendary ranks:

    py -I tools/data/update_mastery_insignia.py
"""
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

API = "https://wiki.warframe.com/api.php"
AGENT = "Pantheon-data-tools/1.0 (a Warframe planner; mastery insignia)"
WIDTH = 64
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "app", "img", "mastery")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=60) as answer:
        return answer.read()


def api(**params):
    params["format"] = "json"
    return json.loads(get(API + "?" + urllib.parse.urlencode(params)).decode("utf-8"))


def main():
    images = api(action="parse", page="Mastery Rank", prop="images")["parse"]["images"]
    ranks = {0: "Unranked.png"} if "Unranked.png" in images else {}
    for name in images:
        m = re.fullmatch(r"IconRank(\d{1,2})\.png", name)
        if m:
            ranks[int(m.group(1))] = name
    if len(ranks) < 31:
        raise SystemExit("The wiki's Mastery Rank page lists only %d insignia; nothing changed" % len(ranks))
    os.makedirs(OUT, exist_ok=True)
    files = {}
    for rank in sorted(ranks):
        info = api(action="query", titles="File:" + ranks[rank], prop="imageinfo", iiprop="url", iiurlwidth=WIDTH)
        page = next(iter(info["query"]["pages"].values()))
        url = page["imageinfo"][0].get("thumburl") or page["imageinfo"][0]["url"]
        data = get(url)
        if not data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise SystemExit("%s did not come as a PNG; nothing more written" % ranks[rank])
        name = "rank-%d.png" % rank
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(data)
        files[name] = {"rank": rank, "wikiFile": ranks[rank], "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        time.sleep(0.2)
    record = {
        "_licence": "Game art (c) Digital Extremes. Copies of the Mastery Rank insignia on the WARFRAME Wiki's Mastery Rank page "
                    "(wiki.warframe.com, CC BY-NC-SA 3.0), %d px wide. Pantheon is free and non-commercial." % WIDTH,
        "_source": "tools/data/update_mastery_insignia.py, %s" % time.strftime("%Y-%m-%d"),
        "highest": max(ranks),
        "files": files,
    }
    with open(os.path.join(OUT, "sources.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(record, f, indent=1)
        f.write("\n")
    print("Wrote %d insignia (ranks 0 to %d) to %s" % (len(files), max(ranks), OUT))


if __name__ == "__main__":
    sys.exit(main())
