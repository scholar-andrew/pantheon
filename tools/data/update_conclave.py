"""Developer tool: which mods Conclave (the game's PvP mode) takes, for the Mods screen's GAME MODE filter and the
game's two marks before a mod's name (s57, the owner: "All the different tabs across the copied menus need to match
the tab's icon and functionality").

Writes app/data/wiki/conclave.json and its entry in app/data/wiki/sources.json:
  both: [ game paths ]   usable in Conclave and in the co-operative game: the game's diamond mark (Agile Aim, Afterburn)
  only: [ game paths ]   Conclave only: the game's crossed-swords mark (Blind Shot, Deft Tempo)

Reads the WARFRAME Wiki's Module:Mods/data (Lua): every mod with `Conclave = true` is usable in Conclave. The wiki has
no field for "Conclave only"; the rule here, checked against the game's own counts on 2026-12-06 (ONLY CONCLAVE and
ONLY COOPERATIVE, each within one copy of the game's TOTAL): a Conclave mod from DE's /PvPMods/ folder that is neither
an Exilus mod nor a weapon augment is Conclave only. Run by hand (Python 3, standard library only) and commit the
result:

    py -3 -I tools/data/update_conclave.py
"""
import hashlib
import json
import os
import re
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "app", "data", "wiki")
AGENT = "PantheonDataTool/1.0"
TITLE = "Module:Mods/data"
PAGE = "https://wiki.warframe.com/w/Module:Mods/data?action=raw"


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=90) as answer:
        return answer.read().decode("utf-8")


def entries(lua):
    """Each mod table under Mods = { ... }: { name, path, conclave, exilus, weaponAugment }."""
    start = lua.find("\tMods = {")
    if start < 0:
        raise SystemExit("Module:Mods/data has no Mods table: the page changed.")
    out = []
    for m in re.finditer(r'\n\t\t(?:\["[^"]+"\]|[A-Za-z_][A-Za-z0-9_]*) = \{(.*?)\n\t\t\},?', lua[start:], re.S):
        body = m.group(1)

        def field(key):
            f = re.search(r'\n\t\t\t' + key + r' = ("?)([^",\n]*)\1', body)
            return f.group(2).strip() if f else None
        out.append({"name": field("Name"), "path": field("InternalName"), "conclave": field("Conclave") == "true",
                    "exilus": field("IsExilus") == "true", "weaponAugment": field("IsWeaponAugment") == "true"})
    return out


def main():
    mods = [e for e in entries(get(PAGE)) if e["path"] and e["conclave"]]
    only = sorted(e["path"] for e in mods if "/PvPMods/" in e["path"] and not e["exilus"] and not e["weaponAugment"])
    both = sorted(e["path"] for e in mods if e["path"] not in set(only))
    data = {
        "_licence": "WARFRAME Wiki (wiki.warframe.com), CC BY-NC-SA 3.0: " + TITLE + " (its Conclave, IsExilus and IsWeaponAugment fields). See sources.json.",
        "readAt": int(time.time() * 1000),
        "both": both,
        "only": only,
    }
    path = os.path.join(OUT, "conclave.json")
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    src_path = os.path.join(OUT, "sources.json")
    with open(src_path, encoding="utf-8") as f:
        sources = json.load(f)
    entry = {"table": "conclave", "page": TITLE, "url": PAGE, "readAt": data["readAt"],
             "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(), "entries": len(both) + len(only)}
    files = sources.get("sources") if isinstance(sources, dict) else None
    if not isinstance(files, list):
        raise SystemExit("sources.json has an unexpected shape: add the entry by hand.")
    files[:] = [x for x in files if x.get("table") != "conclave"] + [entry]
    # (Kept as the file is: one-space indents, its own line endings.)
    with open(src_path, "rb") as f:
        crlf = b"\r\n" in f.read(200)
    with open(src_path, "w", encoding="utf-8", newline="\r\n" if crlf else "\n") as f:
        json.dump(sources, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("both:", len(both), "only:", len(only), "->", path)


if __name__ == "__main__":
    main()
