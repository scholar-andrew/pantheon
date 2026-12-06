"""Developer tool: how Condition Overload-style bonuses apply to each attack, for Pantheon's weapon calculation (s57,
the owner: "Study up on how condition overload mechanics work", then "Yes, all six").

Writes app/data/wiki/condition-overload.json and its entry in app/data/wiki/sources.json:
  attacks: [ { weapons: ["Cernos"], attack: "Charged Attack", kind: "Projectile", damage: 380, coAt100: 190,
               share: 0.5, mode: "add" | "multiply" | "none", fixed: null | 75, section: "Primaries", note } ]
      Only the attacks the page lists as behaving otherwise; every other attack is "add" at a share of 1 (the page).
      share: the bonus as a share of the attack's base damage (Cernos' charged shot: 50%, from its uncharged base).
      fixed: a bonus that scales off a fixed number, not the attack's (Artemis Bow 75 a projectile, Noctua 200 /
      2,500), and not with Ability Strength.
  stances: { "Butcher's Revelry": { "Neutral": 1, "Forward": 1, ..., "Heavy Attack": 1 } }   (blank cells left out)

Reads the WARFRAME Wiki's "Condition Overload (Mechanic)" page (wikitext: its Attack Catalog tables, one per
weapon kind, and the Stances table). Run by hand (Python 3, standard library only) and commit the result:

    py -3 -I tools/data/update_condition_overload.py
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
TITLE = "Condition Overload (Mechanic)"
PAGE = "https://wiki.warframe.com/w/Condition_Overload_(Mechanic)?action=raw"
CATALOG = ["Primaries", "Secondaries", "Melees", "Archguns", "Exalted / Pseudo-Exalted Weapons", "Robotic", "Amps"]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=60) as answer:
        return answer.read().decode("utf-8")


def plain(text):
    """Wiki markup to plain words: {{Weapon|X|label}} -> X, [[a|b]] -> b, '''bold''' -> bold."""
    t = re.sub(r"<ref[^>]*>.*?</ref>|<ref[^>]*/>", "", text or "", flags=re.S)
    t = re.sub(r"\{\{(?:Weapon|M|A|Mod|WF|Ability|Arcane)\|([^}|]+)(?:\|[^}]*)?\}\}", r"\1", t)
    t = re.sub(r"\{\{[^}|]+\|([^}|]+)(?:\|[^}]*)?\}\}", r"\1", t)
    t = re.sub(r"\[\[(?:[^]|]*\|)?([^]]+)\]\]", r"\1", t)
    t = t.replace("'''", "").replace("''", "")
    return re.sub(r"\s+", " ", t).strip()


def weapons(cell):
    """The weapons a cell names: each {{Weapon|Page|label}} by its page name; plain text otherwise."""
    names = re.findall(r"\{\{Weapon\|([^}|]+)(?:\|[^}]*)?\}\}", cell or "")
    if not names:
        names = [plain(cell)]
    return [n.strip() for n in names if n.strip()]


def sections(raw):
    """{ heading: text } for every === heading === section."""
    out, parts = {}, re.split(r"^===\s*(.+?)\s*===\s*$", raw, flags=re.M)
    for i in range(1, len(parts) - 1, 2):
        out[parts[i].strip()] = parts[i + 1]
    return out


def table(text):
    """(header cells, [row cells]) of the first wikitable in the text."""
    start = text.find("{|")
    end = text.find("\n|}", start)
    if start < 0 or end < 0:
        return [], []
    head, rows, row = [], [], None
    for line in text[start:end].split("\n")[1:]:
        s = line.strip()
        if s.startswith("|-"):
            if row:
                rows.append(row)
            row = []
        elif s.startswith("!"):
            head += [plain(c) for c in re.split(r"!!|\|\|", s[1:])]
        elif s.startswith("|") and row is not None:
            row += [c.strip() for c in s[1:].split("||")]
    if row:
        rows.append(row)
    return head, rows


def number(text):
    m = re.search(r"-?\d[\d,]*(?:\.\d+)?", plain(text).replace(",", ""))
    return float(m.group(0)) if m else None


def attacks(raw):
    secs, out = sections(raw), []
    for name in CATALOG:
        text = secs.get(name)
        if text is None:
            raise SystemExit("The page has no '" + name + "' section: it changed; look at it by hand.")
        head, rows = table(text)
        if not head:
            raise SystemExit("The '" + name + "' section has no table: look at it by hand.")
        col = {h.lower(): i for i, h in enumerate(head)}
        def cell(row, *keys):
            for k in keys:
                for h, i in col.items():
                    if k in h and i < len(row):
                        return row[i]
            return ""
        for row in rows:
            if len(row) < 3:
                continue
            behaviour = plain(cell(row, "math/behavior", "behavior type")).lower()
            share = number(cell(row, "relative to base"))
            mode = "multiply" if behaviour.startswith("multiply") else "add" if behaviour.startswith("add") else "none"
            if share is not None and share == 0:
                mode = "none"
            note = plain(cell(row, "notes"))
            fixed = re.search(r"scaling value of ([\d,]+)|off ([\d,]+) base damage per projectile", note)
            out.append({
                "weapons": weapons(cell(row, "weapon")),
                "attack": plain(cell(row, "attack name")),
                "kind": plain(cell(row, "projectile type", "attack type")),
                "damage": number(cell(row, "unmodded damage", "attack damage")),
                "coAt100": number(cell(row, "co damage bonus at")),
                "share": round(share / 100, 4) if share is not None else 1,
                "mode": mode,
                "fixed": float((fixed.group(1) or fixed.group(2)).replace(",", "")) if fixed else None,
                "section": name,
                "note": note,
            })
    return out


def stances(raw):
    head, rows = table(sections(raw).get("Stances", ""))
    if not head:
        raise SystemExit("The page has no Stances table: look at it by hand.")
    out = {}
    for row in rows:
        if len(row) < 3:
            continue
        name = plain(row[1])
        cells = {}
        for i, h in enumerate(head[2:], start=2):
            v = number(row[i]) if i < len(row) else None
            if v is not None:
                cells[h] = round(v / 100, 4)
        out[name] = cells
    return out


def main():
    raw = get(PAGE)
    data = {
        "_licence": "WARFRAME Wiki (wiki.warframe.com), CC BY-NC-SA 3.0: the " + TITLE + " page's Attack Catalog and Stances tables. See sources.json.",
        "readAt": int(time.time() * 1000),
        "attacks": attacks(raw),
        "stances": stances(raw),
    }
    path = os.path.join(OUT, "condition-overload.json")
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    src_path = os.path.join(OUT, "sources.json")
    with open(src_path, encoding="utf-8") as f:
        sources = json.load(f)
    entry = {"table": "condition-overload", "page": TITLE, "url": PAGE, "readAt": data["readAt"],
             "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(), "entries": len(data["attacks"])}
    files = sources.get("sources") if isinstance(sources, dict) else None
    if not isinstance(files, list):
        raise SystemExit("sources.json has an unexpected shape: add the entry by hand.")
    files[:] = [x for x in files if x.get("table") != "condition-overload"] + [entry]
    # (Kept as the file is: one-space indents, its own line endings.)
    with open(src_path, "rb") as f:
        crlf = b"\r\n" in f.read(200)
    with open(src_path, "w", encoding="utf-8", newline="\r\n" if crlf else "\n") as f:
        json.dump(sources, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("attacks:", len(data["attacks"]), "stances:", len(data["stances"]), "->", path)


if __name__ == "__main__":
    main()
