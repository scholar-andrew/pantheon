"""Developer tool: fetches Pantheon's core UI symbols into app/img/core/ (plan 22, owner's decision 2026-11-26).

The core set ships with Pantheon: polarity symbols, damage-type icons, mod rank stars, the mod card frame parts per
rarity (from the WARFRAME Wiki's files), the crests of Umbral and set mods (from the community's WFCD asset set) and the pictures of Forma, the Orokin Catalyst and Reactor and the Exilus and
arcane adapters (from Digital Extremes' Public Export). Every other picture is downloaded to the player's PC as needed
(helper, /picture). Run by hand (Python 3, standard library only) and commit the result:

    py -3 -I tools/data/update_core_symbols.py

Reads:  https://wiki.warframe.com/api.php (File: pages' imageinfo, 50 a call) and each file's URL;
        https://raw.githubusercontent.com/WFCD/genesis-assets (the Umbra and set-mod crests, which the wiki lacks);
        https://origin.warframe.com/PublicExport/index_en.txt.lzma, the image list it names, and the pictures.
Writes: app/img/core/<name> and app/img/core/sources.json (each file's source, size and sha256).
Art:    (c) Digital Extremes; wiki copies under the WARFRAME Wiki's terms (CC BY-NC-SA 3.0 for its own work).
        Pantheon is free and non-commercial and credits both.
Makes:  the Archon mod frame (mod-archon-frame / frametop / framebottom / background), which no source has as parts:
        cut from two of the wiki's finished Archon cards, keeping what the two share (archon_frame below).
Refuses: an answer that is not the picture it asked for (a challenge page), a file over 2 MB. A file the wiki does
        not have is listed as missing and skipped; nothing already fetched is removed.
"""
import hashlib
import json
import lzma
import os
import struct
import sys
import time
import urllib.parse
import urllib.request
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "app", "img", "core")
API = "https://wiki.warframe.com/api.php"
INDEX = "https://origin.warframe.com/PublicExport/index_en.txt.lzma"
EXPORT = "https://content.warframe.com/PublicExport"
AGENT = "PantheonDataTool/1.0"
MAX_BYTES = 2 * 1024 * 1024

POLARITIES = ["Madurai", "Vazarin", "Naramon", "Zenurik", "Unairu", "Penjaga", "Umbra", "Any", "Koneksi", "Exilus"]
DAMAGE = ["Impact", "Puncture", "Slash", "Heat", "Cold", "Electricity", "Toxin", "Blast", "Corrosive", "Gas",
          "Magnetic", "Radiation", "Viral", "Void", "Tau", "True"]
ARCANE_RARITIES = ["Common", "Uncommon", "Rare", "Legendary"]
LOOKS = ["Bronze", "Silver", "Gold", "Legendary", "Riven", "Galvanized", "Amalgam", "Peculiar"]
PARTS = ["Background", "FrameTop", "FrameBottom", "CornerLights", "SideLight", "LowerTab", "TopRightBacker",
         "TopLight", "BottomLight"]
# The crest on top of an Umbral mod's card and of each set mod's card: the wiki has no such files; the community's
# asset set has (WFCD/genesis-assets, img/mod_assets/<Name>Header.png; the art is Digital Extremes').
HEADERS = ["Umbra", "Ashen", "Augur", "Boneblade", "Femur", "Gladiator", "Hawk", "Hunter", "Mecha", "Raptor", "Spider",
           "Strain", "Synth", "Tek", "Vigilante"]
WORLD_TABS = {"quests": "IconQuest(xWhite).png", "incursions": "IconLotus(xWhite).png", "invasions": "InvasionIcon(xWhite).png",
              "fissures": "VoidTearIcon(xWhite).png", "sortie": "Sortie(xWhite).png", "archon": "IconNarmer(xWhite).png"}
# (s57) The game's own symbols for a running booster and a running Relay blessing (the owner: "use the correct icons
# for blessings and boosters"). Boosters: the wiki's booster pages' icons, (xLight). Blessings: the wiki's
# MasteryRankBlessing files, named as the game names the blessings' icons; Iceblade of Narin's is the cold one.
BOOSTER_ICONS = {"affinity": "AffinityBooster(xLight).png", "credit": "CreditBooster(xLight).png",
                 "resource": "ResourceBooster(xLight).png", "resourceChance": "ResourceDropChanceBooster(xLight).png",
                 "modChance": "ModDropChanceBooster(xLight).png"}
BLESSING_ICONS = {"affinity": "MasteryRankBlessingAffinityBooster.png", "credit": "MasteryRankBlessingCreditBooster.png",
                  "resourceChance": "MasteryRankBlessingResourceBooster(xWhite).png", "damage": "MasteryRankBlessingBuffDamage.png",
                  "health": "MasteryRankBlessingBuffHealth.png", "shield": "MasteryRankBlessingBuffShield.png",
                  "narin": "MasteryRankBlessingColdBooster(xWhite).png"}
WFCD = "https://raw.githubusercontent.com/WFCD/genesis-assets/HEAD/img/mod_assets/"
# DE's pictures: shipped name -> game id.
DE_ITEMS = {
    "item-forma.png": "/Lotus/Types/Items/MiscItems/Forma",
    "item-forma-aura.png": "/Lotus/Types/Items/MiscItems/FormaAura",
    "item-forma-stance.png": "/Lotus/Types/Items/MiscItems/FormaStance",
    "item-forma-umbra.png": "/Lotus/Types/Items/MiscItems/FormaUmbra",
    "item-catalyst.png": "/Lotus/Types/Items/MiscItems/OrokinCatalyst",
    "item-reactor.png": "/Lotus/Types/Items/MiscItems/OrokinReactor",
    "item-exilus-warframe.png": "/Lotus/Types/Items/MiscItems/UtilityUnlocker",
    "item-exilus-weapon.png": "/Lotus/Types/Items/MiscItems/WeaponUtilityUnlocker",
    "item-arcane-adapter-primary.png": "/Lotus/Types/Items/MiscItems/WeaponPrimaryArcaneUnlocker",
    "item-arcane-adapter-secondary.png": "/Lotus/Types/Items/MiscItems/WeaponSecondaryArcaneUnlocker",
    "item-arcane-adapter-melee.png": "/Lotus/Types/Items/MiscItems/WeaponMeleeArcaneUnlocker",
}


def wiki_files():
    """Shipped name -> wiki file name."""
    out = {}
    for p in POLARITIES:
        out["polarity-%s.svg" % p.lower()] = "%s_Pol(xBlack).svg" % p
    for d in DAMAGE:
        out["damage-%s.png" % d.lower()] = "Dmg%sSmall64.png" % d
    out["rank-star-on.png"] = "Mod_Rank_Star_Active.png"
    out["rank-star-off.png"] = "Mod_Rank_Star_Inactive.png"
    for look in LOOKS:
        for part in PARTS:
            out["mod-%s-%s.png" % (look.lower(), part.lower())] = look + part + ".png"
    # The device an arcane's symbol sits on, one per rarity, and the arcane rank marks.
    for rarity in ARCANE_RARITIES:
        out["arcane-%s.png" % rarity.lower()] = "ArcaneBackground%s.png" % rarity
    out["arcane-rank-on.png"] = "IconArcaneRank(xWhite).png"
    out["arcane-rank-off.png"] = "IconArcaneRankOutline(xWhite).png"
    # (s59) The Focus schools' own symbols, bare (no frame), as the game's FOCUS SCHOOL bar draws them (not the polarities).
    for school in ["Madurai", "Vazarin", "Naramon", "Unairu", "Zenurik"]:
        out["focus-school-%s.png" % school.lower()] = "IconFocusClean%s(xWhite).png" % school
    # A body DE's picture list has no picture for: Sevagoth's Shadow and Sevagoth Prime's (the wiki's thumbnails).
    out["frame-sevagoth-shadow.png"] = "Sevagoth-Shadow_Thumb.png"
    out["frame-sevagoth-prime-shadow.png"] = "SevagothPrime-Shadow_Thumb.png"
    # The game's own symbols for six of the header's world state tabs (s47; compared by eye with the owner's picture
    # of the game's row). The wiki has none that matches the Alerts and the Syndicate tab, and the Events tab's is
    # each running event's own picture: those three keep Pantheon's drawings (app/img/world).
    for tab, wname in WORLD_TABS.items():
        out["world-%s.png" % tab] = wname
    for kind, wname in BOOSTER_ICONS.items():
        out["booster-%s.png" % kind.lower()] = wname
    for kind, wname in BLESSING_ICONS.items():
        out["blessing-%s.png" % kind.lower()] = wname
    return out


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=30) as answer:
        data = answer.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("over %d bytes" % MAX_BYTES)
    return data


def is_picture(name, data):
    if name.endswith(".png"):
        return data[:8] == b"\x89PNG\r\n\x1a\n"
    if name.endswith(".svg"):
        head = data[:600].lstrip().lower()
        return (head.startswith(b"<?xml") or head.startswith(b"<svg")) and b"<svg" in data[:2000].lower() \
            and b"<script" not in data.lower() and b"javascript:" not in data.lower()
    return False


def wiki_urls(names):
    """Wiki file name -> its URL, for the files the wiki has."""
    out = {}
    names = sorted(set(names))
    for i in range(0, len(names), 50):
        titles = "|".join("File:" + n for n in names[i:i + 50])
        url = API + "?" + urllib.parse.urlencode({"action": "query", "titles": titles, "prop": "imageinfo",
                                                   "iiprop": "url", "format": "json"})
        answer = json.loads(get(url).decode("utf-8"))
        norm = {n["to"]: n["from"] for n in answer.get("query", {}).get("normalized", [])}
        for page in answer.get("query", {}).get("pages", {}).values():
            info = page.get("imageinfo")
            if info:
                asked = norm.get(page["title"], page["title"])
                out[asked[len("File:"):]] = info[0]["url"]
        time.sleep(1)  # be gentle with the wiki
    return out


def de_pictures():
    """Game id -> picture URL, from DE's image list."""
    raw = get(INDEX)
    # An "alone" LZMA stream whose header carries no usable size: decode it raw from its properties byte.
    p = raw[0]
    lc, p = p % 9, p // 9
    lp, pb = p % 5, p // 5
    dec = lzma.LZMADecompressor(lzma.FORMAT_RAW, filters=[{"id": lzma.FILTER_LZMA1, "lc": lc, "lp": lp, "pb": pb,
                                                           "dict_size": int.from_bytes(raw[1:5], "little")}])
    index = dec.decompress(raw[13:]).decode("utf-8", "replace")
    name = next((ln.strip() for ln in index.splitlines() if ln.startswith("ExportManifest.json!")), None)
    if not name:
        raise SystemExit("DE's export index lists no image list; nothing changed")
    req = urllib.request.Request(EXPORT + "/Manifest/" + name, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=60) as answer:
        manifest = json.loads(answer.read().decode("utf-8"))
    return {e["uniqueName"]: EXPORT + e["textureLocation"] for e in manifest.get("Manifest", [])
            if isinstance(e, dict) and e.get("uniqueName") and str(e.get("textureLocation", "")).startswith("/Lotus/")}


# The Archon frame cut-out (measured on the wiki's 254 x 373 cards): the picture window, where the body has faded in,
# the inside of the side rails, the top band's height and where the bottom band starts.
ART_TOP, ART_END, FADE_END = 52, 150, 182
IN_L, IN_R = 15, 238
TOP_H, BOTTOM_Y = 56, 330
ARCHON_CARDS = ["ArchonStretchMod.png", "ArchonContinuityMod.png"]


def read_png(data):
    """A PNG file's bytes (8-bit, not interlaced) -> width, height, rows of (r, g, b, a)."""
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    pos, idat, pal, trns = 8, b"", None, None
    while pos < len(data):
        n, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + n]
        pos += 12 + n
        if kind == b"IHDR":
            w, h, depth, ctype, _, _, lace = struct.unpack(">IIBBBBB", body)
            assert depth == 8 and lace == 0, (depth, lace)
        elif kind == b"PLTE":
            pal = body
        elif kind == b"tRNS":
            trns = body
        elif kind == b"IDAT":
            idat += body
    bpp = {2: 3, 6: 4, 3: 1, 0: 1, 4: 2}[ctype]
    raw = zlib.decompress(idat)
    stride = w * bpp
    rows, prev = [], bytearray(stride)
    for y in range(h):
        f = raw[y * (stride + 1)]
        line = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b = prev[i]
            c = prev[i - bpp] if i >= bpp else 0
            if f == 1:
                line[i] = (line[i] + a) & 255
            elif f == 2:
                line[i] = (line[i] + b) & 255
            elif f == 3:
                line[i] = (line[i] + ((a + b) >> 1)) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line
    px = []
    for line in rows:
        row = []
        for x in range(w):
            if ctype == 6:
                row.append(tuple(line[x * 4:x * 4 + 4]))
            elif ctype == 2:
                row.append(tuple(line[x * 3:x * 3 + 3]) + (255,))
            elif ctype == 3:
                i = line[x]
                row.append(tuple(pal[i * 3:i * 3 + 3]) + ((trns[i] if trns and i < len(trns) else 255),))
            else:
                raise ValueError(ctype)
        px.append(row)
    return w, h, px


def png_bytes(px):
    """Rows of (r, g, b, a) -> a PNG file's bytes."""
    h, w = len(px), len(px[0])
    raw = b"".join(b"\x00" + bytes(v for p in row for v in p) for row in px)

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def shared_pixels(a_data, b_data, tol):
    """What two pictures of the same size share: the pixels alike within tol (averaged), and which they are."""
    w, h, a = read_png(a_data)
    w2, h2, b = read_png(b_data)
    if (w, h) != (w2, h2):
        raise ValueError("the two pictures differ in size")
    out = [[(0, 0, 0, 0)] * w for _ in range(h)]
    same = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            p, q = a[y][x], b[y][x]
            if p[3] < 8 and q[3] < 8:
                continue
            d = abs(p[0] - q[0]) + abs(p[1] - q[1]) + abs(p[2] - q[2]) + abs(p[3] - q[3])
            if d <= tol:
                same[y][x] = True
                out[y][x] = tuple((p[i] + q[i]) // 2 for i in range(4))
    return w, h, out, same


def archon_frame(a_data, b_data):
    """The Archon mod frame cut from two of the wiki's finished Archon cards (254 x 373, cropped from the game by its
    editors; no source has this frame as parts). What the two cards share is the frame and the card's body; where they
    differ is each mod's own picture and text. Returns the rows of the whole frame."""
    w, h, px, same = shared_pixels(a_data, b_data, 36)
    if (w, h) != (254, 373):
        raise ValueError("the wiki's Archon cards are no longer 254 x 373: the cut-out's measures need another look")
    # 1. Only what hangs together with the outer frame is frame: stray matches inside the picture are dropped.
    keep = [[False] * w for _ in range(h)]
    stack = [(x, y) for y in range(h) for x in range(w) if same[y][x] and (x < 10 or x >= w - 10 or y < 10 or y >= h - 10)]
    for x, y in stack:
        keep[y][x] = True
    while stack:
        x, y = stack.pop()
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and same[ny][nx] and not keep[ny][nx]:
                    keep[ny][nx] = True
                    stack.append((nx, ny))
    out = [[px[y][x] if keep[y][x] else (0, 0, 0, 0) for x in range(w)] for y in range(h)]
    # 2. The picture window is see-through.
    for y in range(ART_TOP, ART_END):
        for x in range(IN_L + 2, IN_R - 1):
            out[y][x] = (0, 0, 0, 0)
    # 3. The card's body: where the two cards' texts differed, the row's own body colour; fading in over the picture's foot.
    for y in range(ART_END, BOTTOM_Y):
        solid = sorted(out[y][x][:3] for x in range(IN_L + 2, IN_R - 1) if out[y][x][3] > 200 and sum(out[y][x][:3]) < 150)
        if y >= 300 or not solid:
            ref = sorted(px[yy][x][:3] for yy in range(286, 300) for x in range(IN_L + 2, IN_R - 1) if keep[yy][x])
            colour = ref[len(ref) // 2]
        else:
            colour = solid[len(solid) // 2]
        alpha = 255 if y >= FADE_END else int(255 * (y - ART_END) / (FADE_END - ART_END))
        for x in range(IN_L + 2, IN_R - 1):
            if y < 300:
                out[y][x] = colour + (alpha,)      # the whole row: faint edges of the old text go too
            elif out[y][x][3] < 200:
                out[y][x] = colour + (255,)
    # 4. The compatibility tab's baked word ("WARFRAME") and the drain tab's baked number are blanked.
    tab = out[318][60]
    for y in range(311, 328):
        for x in range(76, 178):
            out[y][x] = tab
    for y in range(30, 50):
        left = 191 + max(0, abs(y - 40) - 3) * 0.75 + 3
        for x in range(int(left), 242):
            out[y][x] = (14, 11, 9, 235)
    return out


def only(prefix):
    """--only <prefix>: fetch just the wiki files whose shipped name starts with the prefix (say "world-") and add
    them to sources.json, leaving every other file and its entry as they are."""
    os.makedirs(OUT, exist_ok=True)
    wanted = {name: wname for name, wname in wiki_files().items() if name.startswith(prefix)}
    urls = wiki_urls(wanted.values())
    path = os.path.join(OUT, "sources.json")
    with open(path, encoding="utf-8") as f:
        doc = json.load(f)
    missing = set(doc.get("missing", []))
    for name, wname in sorted(wanted.items()):
        url = urls.get(wname)
        if not url:
            missing.add(name)
            continue
        data = get(url)
        if not is_picture(name, data):
            raise SystemExit("%s: the answer is not a picture (%s). Nothing more was fetched." % (name, url))
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(data)
        doc["files"][name] = {"source": "WARFRAME Wiki, File:" + wname, "url": url, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        missing.discard(name)
        time.sleep(0.3)
    doc["missing"] = sorted(missing)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    print("core symbols, only %s*: %d asked, not on the wiki: %s" % (prefix, len(wanted), ", ".join(sorted(n for n in wanted if n in missing)) or "none"))


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--only":
        return only(sys.argv[2])
    os.makedirs(OUT, exist_ok=True)
    wanted = wiki_files()
    urls = wiki_urls(wanted.values())
    de = de_pictures()
    jobs = [(name, urls.get(wname), "WARFRAME Wiki, File:" + wname) for name, wname in wanted.items()]
    jobs += [(name, de.get(uid), "Digital Extremes Public Export, " + uid) for name, uid in DE_ITEMS.items()]
    jobs += [("mod-header-%s.png" % h.lower(), WFCD + h + "Header.png", "WFCD genesis-assets, img/mod_assets/%sHeader.png" % h)
             for h in HEADERS]
    files, missing = {}, []
    for name, url, source in sorted(jobs):
        if not url:
            missing.append(name)
            continue
        data = get(url)
        if not is_picture(name, data):
            raise SystemExit("%s: the answer is not a picture (%s). Nothing more was fetched." % (name, url))
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(data)
        files[name] = {"source": source, "url": url, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        time.sleep(0.3)
    # The Archon frame: cut from two of the wiki's finished cards (not kept themselves).
    cards = wiki_urls(ARCHON_CARDS)
    if len(cards) == len(ARCHON_CARDS):
        rows = archon_frame(get(cards[ARCHON_CARDS[0]]), get(cards[ARCHON_CARDS[1]]))
        source = "cut from the WARFRAME Wiki's File:%s and File:%s (what the two cards share)" % tuple(ARCHON_CARDS)
        for name, part in (("mod-archon-frame.png", rows), ("mod-archon-frametop.png", rows[:TOP_H]),
                           ("mod-archon-framebottom.png", rows[BOTTOM_Y:]), ("mod-archon-background.png", rows[250:258])):
            data = png_bytes(part)
            with open(os.path.join(OUT, name), "wb") as f:
                f.write(data)
            files[name] = {"source": source, "url": cards[ARCHON_CARDS[0]], "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
    else:
        missing += ["mod-archon-frame.png", "mod-archon-frametop.png", "mod-archon-framebottom.png", "mod-archon-background.png"]
    note = ("Game art (c) Digital Extremes. Wiki copies from the WARFRAME Wiki (wiki.warframe.com); crests by way of "
            "WFCD genesis-assets (github.com/WFCD/genesis-assets). Shipped as "
            "Pantheon's core UI symbols; Pantheon is free and non-commercial.")
    with open(os.path.join(OUT, "sources.json"), "w", encoding="utf-8") as f:
        json.dump({"_licence": note, "readAt": int(time.time() * 1000), "files": files, "missing": sorted(missing)},
                  f, ensure_ascii=False, indent=1)
    print("core symbols: %d files, %d bytes; not on the wiki: %d" % (len(files), sum(v["bytes"] for v in files.values()), len(missing)))
    if missing:
        print("  missing: " + ", ".join(sorted(missing)))


if __name__ == "__main__":
    sys.exit(main())
