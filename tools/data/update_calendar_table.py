"""Developer tool: the 1999 calendar's names for Pantheon (s57, the owner: "track 1999 calendar progress ... in the
style the game has it").

Writes app/data/wiki/calendar.json and its entries in app/data/wiki/sources.json:
  challenges: { "CalendarKillTechrotEnemiesWithAbilitiesEasy": { name: "Null and Void",
                task: "Kill 100 Techrot with Abilities" } }  (the To Do tasks, by the last part of their path)
  overrides:  { "CompanionDamage": { name: "Got Your Back", effect: "...", member: "Eleanor", kind: "boost" } }
              (the Hex Overrides, by the last part of their path under /Lotus/Upgrades/Calendar/)
  birthdays:  { "191": "Aoi" }  (the day of the year 1999 -> whose birthday it is)

Reads: WFCD warframe-worldstate-data's data/languages.json (the game's own text for the challenges and the overrides,
       by their paths) and the WARFRAME Wiki's 1999 Calendar page (wikitext: each override's Hex member and whether it
       is a Boost or a Factor, the overrides WFCD lacks, and the birthdays).
Run by hand (Python 3, standard library only) and commit the result:

    py -3 -I tools/data/update_calendar_table.py
"""
import datetime
import hashlib
import json
import os
import re
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "app", "data", "wiki")
AGENT = "PantheonDataTool/1.0"
WFCD = "https://raw.githubusercontent.com/WFCD/warframe-worldstate-data/master/data/languages.json"
PAGE = "https://wiki.warframe.com/w/1999_Calendar?action=raw"
# Overrides whose path WFCD's list lacks, matched to the wiki's name by what they do (checked by hand, s57).
# (s58) Three more, matched by the names the game shows on Autumn 1999's override day (November 20) in the order of
# the world state's list, as the other override days are.
EXTRA_CODES = {"MeleeSlideFowardMomentumOnEnemyHit": "Slice & Dice", "EnergyOrbsGrantShield": "Powered Shields",
               "CloneActiveCompanionForEnergySpent": "Copy & Paste", "ElectricalDamageOnBulletJump": "Dynamo Jump"}
# The name the game uses where the wiki's birthday list gives the full one (its override tables say "Lettie").
SHORT_NAMES = {"Leticia": "Lettie"}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=60) as answer:
        return answer.read().decode("utf-8")


def key(name):
    """A name compared loosely: letters only, lower case, doubled letters as one ("Targetted" = "Targeted")."""
    return re.sub(r"(.)\1+", r"\1", re.sub(r"[^a-z]", "", name.lower()))


def one_apart(a, b):
    """True when one letter changed, added or dropped turns a into b."""
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        return sum(x != y for x, y in zip(a, b)) <= 1
    short, long_ = (a, b) if len(a) < len(b) else (b, a)
    return any(long_[:i] + long_[i + 1:] == short for i in range(len(long_)))


def plain(text):
    """Wikitext to plain words: {{D|Electricity}} -> Electricity, [[Punch Through]] -> Punch Through."""
    text = re.sub(r"\{\{[A-Za-z]+\|([^}|]+)(\|[^}]*)?\}\}", r"\1", text)
    text = re.sub(r"\[\[(?:[^]|]*\|)?([^]]+)\]\]", r"\1", text)
    return re.sub(r"\s+", " ", text.replace("'''", "").replace("''", "")).strip()


def wiki_overrides(raw):
    """The wiki's Hex Boost and Hex Factor tables: [{ name, effect, member, kind }]."""
    out = []
    for title, kind in (("Title=Hex Boost List", "boost"), ("Title=Hex Factor List", "factor")):
        start = raw.find(title)
        if start < 0:
            raise SystemExit("the wiki page has no %r table any more; nothing changed" % title)
        body = raw[start:raw.find("|}", start)]
        for row in re.split(r"\n\|-\s*\n", body)[1:]:
            cells = [c.strip() for c in row.lstrip("| ").split("||")]
            if len(cells) >= 4 and cells[0]:
                out.append({"name": plain(cells[0]), "effect": plain(cells[1]), "member": plain(cells[3]), "kind": kind})
    return out


def wiki_birthdays(raw):
    """The Hex Birthday section's "Name: Month Nth" lines -> { day of the year 1999: name }."""
    start = raw.find("Hex Birthday")
    end = raw.find("==", raw.find("\n", start + 20)) if start >= 0 else -1
    out = {}
    for name, month, day in re.findall(r"\[?\[?([A-Z][a-z]+)\]?\]?:\s*(%s)\s+(\d{1,2})" % "|".join(MONTHS), raw[start:end if end > 0 else None]):
        doy = datetime.date(1999, MONTHS.index(month) + 1, int(day)).timetuple().tm_yday
        out[str(doy)] = SHORT_NAMES.get(name, name)
    return out


def main():
    lang_text = get(WFCD)
    lang = json.loads(lang_text)
    raw = get(PAGE)
    now_ms = int(time.time() * 1000)
    challenges, overrides = {}, {}
    for path, v in lang.items():
        tail = path.split("/")[-1]
        if not isinstance(v, dict) or not v.get("value"):
            continue
        if re.search(r"/types/challenges/calendar1999/", path, re.I) and tail not in challenges:
            challenges[tail] = {"name": v["value"].strip(), "task": str(v.get("desc", "")).strip()}
        elif re.search(r"/upgrades/calendar/", path, re.I) and tail not in overrides:
            overrides[tail] = {"name": v["value"].strip(), "effect": str(v.get("desc", "")).split("\n")[0].strip()}
    wiki = wiki_overrides(raw)
    by_key = {key(w["name"]): w for w in wiki}
    for tail, name in EXTRA_CODES.items():
        w = by_key.get(key(name))
        if tail not in overrides and w:
            overrides[tail] = {"name": w["name"], "effect": w["effect"]}
    unmatched = []
    for tail, o in overrides.items():
        w = by_key.get(key(o["name"]))
        if not w:  # one letter apart ("Tickshots" in the game's text, "Trickshots" on the wiki)
            w = next((x for k, x in by_key.items() if one_apart(k, key(o["name"]))), None)
        if w:
            o["member"], o["kind"] = w["member"], w["kind"]
            if not o["effect"]:
                o["effect"] = w["effect"]
        else:
            unmatched.append(o["name"])
    birthdays = wiki_birthdays(raw)
    if len(challenges) < 20 or len(overrides) < 20 or len(birthdays) < 6:
        raise SystemExit("too few entries (%d challenges, %d overrides, %d birthdays); nothing changed" % (len(challenges), len(overrides), len(birthdays)))
    note = ("The game's own text by way of WFCD warframe-worldstate-data (MIT) and the WARFRAME Wiki "
            "(wiki.warframe.com, CC BY-NC-SA 3.0); see sources.json.")
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "calendar.json"), "w", encoding="utf-8") as f:
        json.dump({"_licence": note, "readAt": now_ms, "data": {"challenges": dict(sorted(challenges.items())),
                   "overrides": dict(sorted(overrides.items())), "birthdays": birthdays}}, f, ensure_ascii=False, separators=(",", ":"))
    path = os.path.join(OUT, "sources.json")
    with open(path, encoding="utf-8") as f:
        old = json.load(f)
    new = [{"table": "calendar", "file": "WFCD warframe-worldstate-data data/languages.json", "url": WFCD, "readAt": now_ms,
            "sha256": hashlib.sha256(lang_text.encode("utf-8")).hexdigest(), "entries": len(challenges) + len(overrides)},
           {"table": "calendar", "page": "1999 Calendar", "url": PAGE, "readAt": now_ms,
            "sha256": hashlib.sha256(raw.encode("utf-8")).hexdigest(), "entries": len(wiki) + len(birthdays)}]
    sources = [s for s in old.get("sources", []) if s.get("table") != "calendar"] + new
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"_licence": old.get("_licence", note), "readAt": old.get("readAt", now_ms), "sources": sources,
                   "warnings": old.get("warnings", [])}, f, ensure_ascii=False, indent=1)
    print("calendar: %d challenges, %d overrides (%d with a Hex member), %d birthdays" %
          (len(challenges), len(overrides), sum(1 for o in overrides.values() if o.get("member")), len(birthdays)))
    if unmatched:
        print("  no Hex member found for: " + ", ".join(sorted(unmatched)))


if __name__ == "__main__":
    sys.exit(main())
