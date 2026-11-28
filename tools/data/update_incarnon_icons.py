"""Developer tool: reads which icon file each Incarnon evolution uses on the WARFRAME Wiki, into
app/data/wiki/incarnon-icons.json (owner's decision 2026-11-26: the icons themselves are not shipped; the helper
fetches one from the wiki, where it is hosted, when the page shows a weapon whose Incarnon adapter is installed).

    py -3 -I tools/data/update_incarnon_icons.py

Reads:  https://wiki.warframe.com/api.php : the wikitext of each Incarnon page Pantheon's evolution table names (the
        `source` of every family and melee form in app/js/engine/incarnon-perks.js), and the address and size of
        each icon file those pages name (imageinfo, 40 a call). No picture is fetched.
Writes: app/data/wiki/incarnon-icons.json
        { _licence, readAt, data: { pages: { "<page>": { "<evolution name>": "<file>" } }, files: { "<file>": "<url>" },
          variants: { "<page>": ["<weapon>", ...] }, text: { "<page>": { "<evolution name>": { d: ["<line>", ...],
          v: ["X = 8", "X = 6"] } } },
          costs: { "<page>": { install: [[20, "Pathos Clamp"], ...], platinum: 120, challenges: ["<text>", ...] } } } }
        costs (plan 20 step 5, s50): what installing a Genesis takes, Cavalero's one-time platinum price, and the
        evolution challenges in order; a page gives only what it says (an Incarnon weapon has no install).
        "Incarnon Form" is the first evolution (the form itself). text: what the page says each evolution does, every
        line of it (also what Pantheon does not count); v: the value column of each weapon of the page, in `variants`
        order (one entry when the page gives one value for all; none when it gives none).
Refuses: nothing is written when fewer than 40 pages or 150 files are found (the wiki answered with something else).
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "app", "data", "wiki", "incarnon-icons.json")
PERKS = os.path.join(ROOT, "app", "js", "engine", "incarnon-perks.js")
API = "https://wiki.warframe.com/api.php"
AGENT = "PantheonDataTool/1.0"
FILE_OK = re.compile(r"^[A-Za-z0-9_\-.()' ]{1,120}\.png$")
URL_OK = re.compile(r"^https://wiki\.warframe\.com/images/[A-Za-z0-9_\-.()'%/]{1,200}\.png(\?[A-Za-z0-9]{1,20})?$")
# A row of a page's evolution table: the name in bold (or "Incarnon Form"), then its icon file.
ROW = re.compile(r"\|\s*(?:'''(.+?)'''|(Incarnon Form))\s*(?:<br\s*/?>)?\s*\[\[File:([^|\]\n]+)")


def get(params):
    url = API + "?" + urllib.parse.urlencode(dict(params, format="json"))
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=30) as answer:
        return json.loads(answer.read().decode("utf-8"))


def clean(text):
    """Wikitext -> plain text: files gone, links and templates as their words, no bold or tags."""
    t = re.sub(r"\[\[File:[^\]]*\]\]", "", text)
    for _ in range(3):
        t = re.sub(r"\{\{[A-Za-z]+\|([^{}|]+)(?:\|[^{}]*)?\}\}", r"\1", t)
    t = re.sub(r"\[\[[^\]|]*\|([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"\[\[([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"'{2,}", "", t)
    t = re.sub(r"<[^>]+>", "", t)
    return t


def texts_of(wikitext):
    """The evolutions table of a page: (weapon names of its value columns, { evolution name: { d, v } })."""
    start = wikitext.find("===Evolutions===")
    if start < 0:
        start = wikitext.find("Evolutions")
    end = wikitext.find("\n|}", start)
    table = clean(wikitext[start:end if end > 0 else len(wikitext)])
    variants, out = [], {}
    for chunk in re.split(r"\n\|-", table):
        lines = chunk.split("\n")
        if not variants:
            for ln in lines:
                if ln.startswith("!") and "Notes" not in ln and "Evolution" not in ln and "EVO" not in ln:
                    name = ln.split("|")[-1].strip()
                    if 0 < len(name) <= 40 and re.match(r"^[A-Za-z0-9 '&.\-]+$", name):
                        variants.append(name)
        cells, cur = [], None
        for ln in lines:
            if ln.startswith("|") and not ln.startswith("|+") and not ln.startswith("|}"):
                body = ln[1:]
                attrs, content = (body.split("|", 1) + [""])[:2] if "|" in body else ("", body)
                cur = {"attrs": attrs, "lines": [content.strip()] if content.strip() else []}
                cells.append(cur)
            elif ln.startswith("!"):
                cur = None
            elif cur is not None and ln.strip():
                cur["lines"].append(ln.strip())
        if len(cells) < 2 or not cells[0]["lines"]:
            continue
        name = cells[0]["lines"][0].strip()
        if not (0 < len(name) <= 60):
            continue
        desc = [re.sub(r"^\*+\s*", "", x).strip() for x in cells[1]["lines"]]
        desc = [x for x in desc if x and len(x) <= 300][:8]
        values = []
        rest = cells[2:-1] if len(cells) > 3 else cells[2:3]
        for c in rest:
            v = " ".join(c["lines"]).strip()
            if v and v != "-" and len(v) <= 60 and re.match(r"^[A-Za-z0-9 =.,%+x\-]+$", v):
                values.append(v)
        if desc:
            out[name] = {"d": desc, "v": values}
    return variants[:6], out


def costs_of(wikitext):
    """What the page says installing takes, Cavalero's platinum price, and the evolution challenges in order."""
    out = {}
    m = re.search(r"Installing the [^\n]*? requires ([^\n]*?)\.\s", wikitext)
    if m:
        items = []
        for c, name in re.findall(r"(\d[\d,]*)\s*\{\{Resource\|([^|}]+)", m.group(1)):
            name = name.strip()
            if re.match(r"^[A-Za-z0-9 '\-]{1,40}$", name):
                items.append([int(c.replace(",", "")), name])
        if items:
            out["install"] = items[:6]
    m = re.search(r"Purchased from \[*Cavalero\]* for \{\{pc\|(\d{1,4})\}\}", wikitext)
    if m:
        out["platinum"] = int(m.group(1))
    found = []
    for m in re.finditer(r"Evolution Challenge\s*!!\s*(?:[^|\n]*\|)?\s*([^\n]+)", wikitext):
        t = re.sub(r"\s+", " ", clean(m.group(1))).strip()
        if 0 < len(t) <= 240:
            found.append(t)
    if found:
        out["challenges"] = found[:6]
    return out


def pages_named():
    js = open(PERKS, encoding="utf-8").read()
    names = []
    for m in re.finditer(r"\bM?F\(\[[^\]]*\],\s*'((?:[^'\\]|\\.)*)'", js):
        names.append(m.group(1).replace("\\'", "'"))
    for m in re.finditer(r"source:\s*'((?:[^'\\]|\\.)*)'", js):
        names.append(m.group(1).replace("\\'", "'"))
    return sorted(set(names))


def main():
    pages, missing, variants, texts, costs = {}, [], {}, {}, {}
    for page in pages_named():
        try:
            text = get({"action": "parse", "page": page, "prop": "wikitext", "redirects": 1}).get("parse", {}).get("wikitext", {}).get("*", "")
        except Exception as e:  # noqa: BLE001 (a page the wiki lacks is reported, not fatal)
            missing.append(page + " (" + str(e)[:60] + ")")
            continue
        rows = {}
        for m in ROW.finditer(text):
            name, file = (m.group(1) or m.group(2)).strip(), m.group(3).strip().replace("_", " ")
            if FILE_OK.match(file) and ".." not in file and 0 < len(name) <= 60:
                rows[name] = file
        if rows:
            pages[page] = rows
            names, said = texts_of(text)
            variants[page] = names
            texts[page] = {n: v for n, v in said.items() if n in rows}
            cost = costs_of(text)
            if cost:
                costs[page] = cost
        else:
            missing.append(page)
        time.sleep(0.3)
    wanted = sorted({f for rows in pages.values() for f in rows.values()})
    files = {}
    for i in range(0, len(wanted), 40):
        answer = get({"action": "query", "titles": "|".join("File:" + f for f in wanted[i:i + 40]), "prop": "imageinfo", "iiprop": "url|size"})
        for pg in answer.get("query", {}).get("pages", {}).values():
            info = (pg.get("imageinfo") or [{}])[0]
            name, url = pg.get("title", "")[5:], info.get("url") or ""
            if name in wanted and URL_OK.match(url) and (info.get("size") or 0) <= 2 * 1024 * 1024:
                files[name] = url
        time.sleep(0.3)
    # An evolution whose file has no usable address is left out.
    for rows in pages.values():
        for name in [n for n, f in rows.items() if f not in files]:
            del rows[name]
    print(len(pages), "pages,", len(files), "files,", sum(len(v) for v in texts.values()), "descriptions,", len(costs), "with costs or challenges; nothing found on:", missing or "none")
    if len(pages) < 40 or len(files) < 150:
        print("Too few: nothing written.")
        return 1
    doc = {"_licence": "WARFRAME Wiki (wiki.warframe.com), CC BY-NC-SA 3.0: which icon file each Incarnon evolution uses. The icons are Digital Extremes' art; Pantheon ships none of them.",
           "readAt": int(time.time() * 1000), "data": {"pages": pages, "files": files, "variants": variants, "text": texts, "costs": costs}}
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    print("Wrote", OUT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
