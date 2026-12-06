"""Developer tool: what each resource feeds the Helminth, for Pantheon's FEED page and its feed planner (s57, the
owner: "build it. Also include a calculator that recommends a specific resource for each excretion").

Writes app/data/wiki/helminth-feed.json and its entry in app/data/wiki/sources.json:
  secretions: { "Bile": [ { name: "Aggristone", amount: 350, double: false } ], ... }   (the game's six secretions)
  sentient: [ { name: "Anomaly Shard", amount: 2 } ]   (Sentient Appetite: restores the most disliked resource)
  appetite: { liked: 30, neutral: 15, disliked: 3, double: 2, cap: 100 }   (percent of the tank one feed gives)

Reads the WARFRAME Wiki's Helminth page (wikitext, its Secretions table: a row per secretion, each resource as
"*<amount> {{Resource|<name>}}", the doubles in bold with "(2x)") and the appetite rules under it. Run by hand
(Python 3, standard library only) and commit the result:

    py -3 -I tools/data/update_helminth_feed.py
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
PAGE = "https://wiki.warframe.com/w/Helminth?action=raw"
SECRETIONS = ["Oxides", "Calx", "Biotics", "Synthetics", "Pheromones", "Bile"]   # the game's order


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=60) as answer:
        return answer.read().decode("utf-8")


def table(raw):
    start = raw.find("==Secretions==")
    end = raw.find("|}", start)
    if start < 0 or end < 0:
        raise SystemExit("The Helminth page has no Secretions table: the page changed; look at it by hand.")
    rows, current = {}, None
    for line in raw[start:end].split("\n"):
        head = re.match(r"!\s*\{\{Anchor\|([^}]+)\}\}", line)
        if head:
            current = head.group(1).strip()
            rows[current] = []
            continue
        item = re.match(r"\*\s*(?:''')?\s*([\d,]+)\s*\{\{Resource\|([^}|]+)(?:\|[^}]*)?\}\}\s*(\(2x\))?", line)
        if item and current:
            rows[current].append({"name": item.group(2).strip(), "amount": int(item.group(1).replace(",", "")), "double": bool(item.group(3))})
    return rows, raw[start:end]


def appetite(text):
    """The percents the page gives: liked up to 30%, neutral 15%, disliked down to 3% (checked, not assumed)."""
    def pct(pattern, fallback):
        m = re.search(pattern, text, re.S)
        return int(m.group(1)) if m else fallback
    return {"liked": pct(r"prefers that resource.*?maximum of '''(\d+)%'''", 30),
            "neutral": pct(r"median amount of '''(\d+)%'''", 15),
            "disliked": pct(r"minimum of '''(\d+)%'''", 3),
            "double": 2, "cap": pct(r"maximum amount of any Secretion is '''(\d+)%'''", 100)}


def plain(text):
    """Wiki markup to plain words: templates {{A|X}} / {{D|X|}} -> X, links [[a|b]] -> b, tags and bold dropped."""
    t = re.sub(r"\{\{[A-Za-z]+\|([^|}]+)(?:\|[^}]*)?\}\}", r"\1", text)
    t = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"<[^>]+>", " ", t).replace("'''", "")
    return re.sub(r"\s+", " ", t).strip()


def ranks(raw):
    """The Metamorphosis table: [{ rank, xp (from rank 0), unlocks: [{ name, text }] }] (the game's VIEW UNLOCKS list)."""
    start = raw.find("===Metamorphosis===")
    end = raw.find(chr(10) + "|}", start)   # the table's own end ("|}}" closes templates inside it)
    out = []
    for m in re.finditer(r"\n\|\s*(\d+)\s*\|\|\s*(\d+)\s*\|\|\s*(\d+)\s*\|\|(.*?)(?=\n\|-|\Z)", raw[start:end], re.S):
        unlocks = []
        for u in re.finditer(r"'''(.+?)'''\s*(?:<br\s*/?>)?(.*?)(?=(?:<br\s*/?>)?\s*'''|\Z)", m.group(4), re.S):
            unlocks.append({"name": plain(u.group(1)), "text": plain(u.group(2))})
        out.append({"rank": int(m.group(1)), "xp": int(m.group(3)), "unlocks": unlocks})
    return out


# The secretions' own descriptions, as the game's FEED screen shows them (read in the game, s57).
SECRETION_TEXT = {
    "Oxides": "Metallic substances, steadily corroded by the Helminth's digestive juices and exuded as a coarse powder.",
    "Calx": "On consuming minerals, Helminth converts those it does not fully absorb into a smooth, rich paste with a faint vanilla odor.",
    "Biotics": "Plant-based materials of all kinds are processed and liquidized within the Helminth's digestive tract; the surplus is excreted as an inoffensive, inert clump.",
    "Synthetics": "Helminth eagerly consumes artificial materials and exudes these rope-like strands of filament as a useful byproduct.",
    "Pheromones": "When Helminth consumes Infested matter it creates greasy intestine-like casings, bloats them with a dark, musky gas and ejects them. The reason for this is unknown and probably best left that way.",
    "Bile": "Helminth is able to digest all manner of miscellaneous substances, but generates a large surplus of bile in order to do so. Fortunately, this bile can be repurposed.",
}


def main():
    raw = get(PAGE)
    rows, part = table(raw)
    missing = [s for s in SECRETIONS if not rows.get(s)]
    if missing:
        raise SystemExit("No resources read for: " + ", ".join(missing))
    out = {"secretions": {s: sorted(rows[s], key=lambda r: r["name"]) for s in SECRETIONS},
           "sentient": [{"name": r["name"], "amount": r["amount"]} for r in rows.get("Sentient Appetite", [])],
           "appetite": appetite(raw[raw.find("==Secretions=="):raw.find("==Ability Replacement==")]),
           "ranks": ranks(raw), "texts": SECRETION_TEXT}
    if len(out["ranks"]) != 16:
        raise SystemExit("The Metamorphosis table did not read as ranks 0-15: the page changed; look at it by hand.")
    now_ms = int(time.time() * 1000)
    note = "WARFRAME Wiki (wiki.warframe.com), CC BY-NC-SA 3.0: the Helminth page's Secretions table. See sources.json."
    with open(os.path.join(OUT, "helminth-feed.json"), "w", encoding="utf-8") as f:
        json.dump(dict({"_licence": note, "readAt": now_ms}, **out), f, ensure_ascii=False, separators=(",", ":"))
    path = os.path.join(OUT, "sources.json")
    with open(path, encoding="utf-8") as f:
        old = json.load(f)
    count = sum(len(v) for v in out["secretions"].values())
    new = [{"table": "helminth-feed", "page": "Helminth", "url": PAGE, "readAt": now_ms,
            "sha256": hashlib.sha256(part.encode("utf-8")).hexdigest(), "entries": count}]
    sources = [s for s in old.get("sources", []) if s.get("table") != "helminth-feed"] + new
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"_licence": old.get("_licence", note), "readAt": old.get("readAt", now_ms), "sources": sources,
                   "warnings": old.get("warnings", [])}, f, ensure_ascii=False, indent=1)
    print("helminth feed: %d resources (%s), %d sentient, appetite %s" % (
        count, ", ".join("%s %d" % (s, len(out["secretions"][s])) for s in SECRETIONS), len(out["sentient"]), out["appetite"]))


if __name__ == "__main__":
    main()
