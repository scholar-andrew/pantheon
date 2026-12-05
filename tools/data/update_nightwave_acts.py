"""Developer tool: the Nightwave acts' icons for Pantheon's Nightwave screen (s57, the owner: "Fix the icons for the
acts. Check the wiki for them.").

Writes app/data/wiki/nightwave-acts.json and its entry in app/data/wiki/sources.json:
  acts: { "Accelerator": { file: "KillEnemiesWhileSliding.png", task: "Kill 10 Enemies while Sliding",
          kind: "daily" | "weekly" | "elite" } }   (by the act's name, as the game and the wiki write it)
and downloads each icon (150 px wide) to app/img/nightwave/acts/<file>, with app/img/nightwave/acts/sources.json.

Reads the WARFRAME Wiki's Nightwave/Acts page (wikitext: each row is the icon's file, the act's name in bold and its
task in italics, under the Daily, Weekly and Elite Weekly tabs) and each icon through Special:FilePath. The icons are
the acts' emblems as the game draws them, white; the page tints them as the game does (red-orange, gold when done).
Run by hand (Python 3, standard library only) and commit the result:

    py -3 -I tools/data/update_nightwave_acts.py
"""
import hashlib
import json
import os
import re
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "app", "data", "wiki")
IMG = os.path.join(ROOT, "app", "img", "nightwave", "acts")
AGENT = "PantheonDataTool/1.0"
PAGE = "https://wiki.warframe.com/w/Nightwave/Acts?action=raw"
FILE_URL = "https://wiki.warframe.com/w/Special:FilePath/%s?width=150"
TABS = {"daily": "daily", "weekly": "weekly", "elite weekly": "elite"}


def get(url, binary=False):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=60) as answer:
        data = answer.read()
    return data if binary else data.decode("utf-8")


def rows(raw):
    """Yield (kind, file, name, task) for each act row, in the page's order."""
    kind = None
    for part in re.split(r"\n\|-\|", "\n" + raw):
        head = re.match(r"\s*[^=\n]*?([A-Za-z ]+)=", part)
        if head and head.group(1).strip().lower() in TABS:
            kind = TABS[head.group(1).strip().lower()]
        for m in re.finditer(r"\[\[File:([^|\]]+)\|[^\]]*\]\]\s*\n\|\s*'''(.+?)'''\s*(?:<br\s*/?>)?\s*(?:''(.+?)'')?\s*\n", part):
            yield kind, m.group(1).strip(), re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", m.group(2)).strip(), (m.group(3) or "").strip()


def main():
    raw = get(PAGE)
    now_ms = int(time.time() * 1000)
    acts, files = {}, {}
    for kind, file, name, task in rows(raw):
        if not file.lower().endswith(".png") or name in acts:
            continue
        acts[name] = {"file": file, "task": task, "kind": kind}
        files[file] = True
    os.makedirs(IMG, exist_ok=True)
    got, missing = {}, []
    for file in sorted(files):
        try:
            data = get(FILE_URL % urllib.parse.quote(file.replace(" ", "_")), binary=True)
        except Exception as e:   # a file the page names that the wiki does not have ("Missing File")
            missing.append(file)
            continue
        if not data.startswith(b"\x89PNG"):
            missing.append(file)
            continue
        with open(os.path.join(IMG, file), "wb") as f:
            f.write(data)
        got[file] = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        time.sleep(0.15)
    for a in acts.values():
        if a["file"] not in got:
            a["file"] = None
    note = ("WARFRAME Wiki (wiki.warframe.com), CC BY-NC-SA 3.0: the Nightwave/Acts page's table; the icons are game art "
            "(c) Digital Extremes, as the wiki shows them. See sources.json.")
    with open(os.path.join(OUT, "nightwave-acts.json"), "w", encoding="utf-8") as f:
        json.dump({"_licence": note, "readAt": now_ms, "acts": dict(sorted(acts.items()))}, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(IMG, "sources.json"), "w", encoding="utf-8") as f:
        json.dump({"_licence": "Game art (c) Digital Extremes, as the WARFRAME Wiki shows it (Nightwave/Acts page, read %s); "
                   "Pantheon is free and non-commercial." % time.strftime("%Y-%m-%d"), "source": PAGE, "files": got}, f, ensure_ascii=False, indent=1)
    path = os.path.join(OUT, "sources.json")
    with open(path, encoding="utf-8") as f:
        old = json.load(f)
    new = [{"table": "nightwave-acts", "page": "Nightwave/Acts", "url": PAGE, "readAt": now_ms,
            "sha256": hashlib.sha256(raw.encode("utf-8")).hexdigest(), "entries": len(acts)}]
    sources = [s for s in old.get("sources", []) if s.get("table") != "nightwave-acts"] + new
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"_licence": old.get("_licence", note), "readAt": old.get("readAt", now_ms), "sources": sources,
                   "warnings": old.get("warnings", [])}, f, ensure_ascii=False, indent=1)
    print("nightwave acts: %d acts (%d daily, %d weekly, %d elite), %d icons, %d missing: %s" % (
        len(acts), sum(a["kind"] == "daily" for a in acts.values()), sum(a["kind"] == "weekly" for a in acts.values()),
        sum(a["kind"] == "elite" for a in acts.values()), len(got), len(missing), ", ".join(missing[:10])))


if __name__ == "__main__":
    main()
