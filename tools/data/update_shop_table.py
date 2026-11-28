#!/usr/bin/env python3
"""SUPERSEDED (plan 24 step 5, 2026-11-27): Pantheon now builds its shop table itself (tools/Build-ShopTable.ps1,
helper/Pantheon.ShopBuilder.ps1). This converter is kept only to compare with a table made from S&V's own data.

Makes Pantheon's shop table (app/data/wiki/shops.json) from the Syndicates & Vendors tool's built shop data
(its data/syndicate-details.json and data/purchase-limits.json). Developer tool, plan 24 step 2. Reads two files,
writes one, asks nothing of any website.

Usage:  py -I tools/data/update_shop_table.py <path to the Syndicates & Vendors folder>

Every shop keeps its rank ladder, its vendors and every ware with what the shop screens need: name, price, second
price or price note, rank, vendor, group, the game ids that count as "you have this", what a blueprint builds, how
its stock is decided, and the wiki picture's file name. S&V's own picture folder is not copied (Pantheon shows the
game's pictures, and the wiki's where the game has none). Until plan 24's step 5 moves the builder into Pantheon,
this is how the table is refreshed.
"""
import io
import json
import os
import sys
import time

WARE_KEYS = ['name', 'cost', 'currency', 'extra', 'rank', 'rankTitle', 'mr', 'vendor', 'group', 'blueprint', 'types', 'allTypes', 'product',
             'rotation', 'rotIndex', 'rotMatch', 'lastSeen', 'alsoAt', 'file']


def tidy(value):
    """Drops what says nothing: null, false, '', [] (a cost of 0 and a rank of 0 are kept)."""
    return {k: v for k, v in value.items() if v is not None and v is not False and v != '' and v != []}


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    folder = sys.argv[1]
    details = json.load(io.open(os.path.join(folder, 'data', 'syndicate-details.json'), encoding='utf-8-sig'))
    limits = json.load(io.open(os.path.join(folder, 'data', 'purchase-limits.json'), encoding='utf-8-sig'))
    bundles = json.load(io.open(os.path.join(folder, 'data', 'bundle-contents.json'), encoding='utf-8-sig'))
    shops, wares_total, linked = {}, 0, 0
    for tag, shop in details.items():
        if not isinstance(shop, dict):
            continue
        wares = []
        for w in shop.get('wares') or []:
            ware = tidy({k: w.get(k) for k in WARE_KEYS})
            if w.get('rotation') in (None, ''):
                ware.pop('rotation', None)
            elif w.get('rotation') == 'permanent':
                ware.pop('rotation', None)          # permanent is the rule; only the exceptions are written
            wares.append(ware)
            wares_total += 1
            linked += 1 if ware.get('types') else 0
        shops[tag] = tidy({
            'name': shop.get('name'), 'wikiTitle': shop.get('wikiTitle'),
            'ranks': [tidy({'rank': r.get('rank'), 'title': r.get('title'), 'file': r.get('file')}) for r in shop.get('ranks') or []],
            'vendors': [tidy({'name': v.get('name'), 'activity': v.get('activity')}) for v in shop.get('vendors') or []],
            'wares': wares,
        })
        if 'wares' not in shops[tag]:
            shops[tag]['wares'] = []
    out = {
        '_licence': 'WARFRAME Wiki (wiki.warframe.com), CC BY-NC-SA 3.0. Shop and vendor pages, as read and linked to game ids by the Syndicates & Vendors tool; see sources.json.',
        '_source': str(details.get('_source', '')) + '. Purchase limits: ' + str(limits.get('_source', '')),
        '_keys': 'shops[tag]: name, ranks (rank, title, file = the wiki picture of the insignia), vendors (name, activity), wares. A ware: name, cost + currency (the first price), '
                 'extra ("+ N Currency" = also paid, "or N Currency" = either, "Random price..." / "Price not published..." / "Price varies..."), rank + rankTitle (syndicate rank needed), '
                 'mr (Mastery Rank needed), vendor, group (a heading used in place of ranks), blueprint, types (game ids that count as having it), allTypes (owned only with every id), '
                 'product (what a blueprint builds), rotation (absent = always sold; steelpath, acrithis, baro, event, unknown), rotIndex, rotMatch, lastSeen (Baro), alsoAt, file (wiki picture). '
                 'limits[tag]: the first rule whose match (a pattern on the ware name) and vendor fit: limit per week, day, 8h, visit or once. loops[tag]: wares that take turns from an anchor date.',
        'readAt': int(time.time() * 1000),
        'limits': limits.get('limits', {}),
        'loops': limits.get('loops', {}),
        # Varzia's bundles and sets: the game's store id of a bundle -> its name, and its name -> the parts it holds.
        'bundles': {'storeIds': bundles.get('storeIds', {}), 'bundles': bundles.get('bundles', {})},
        'shops': shops,
    }
    text = json.dumps(out, ensure_ascii=True, separators=(',', ':'))
    for bad in ('C:\\\\Users', 'C:/Users', '/home/', 'AppData'):
        if bad in text:
            print('Refused: the data holds a path (' + bad + ').')
            return 1
    here = os.path.dirname(os.path.abspath(__file__))
    target = os.path.normpath(os.path.join(here, '..', '..', 'app', 'data', 'wiki', 'shops.json'))
    with io.open(target, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text + '\n')
    print('Wrote', os.path.relpath(target), len(text) // 1024, 'KB:', len(shops), 'shops,', wares_total, 'wares,', linked, 'linked to a game item,',
          sum(len(v) for v in out['limits'].values()), 'limit rules,', len(out['loops']), 'loops')
    return 0


if __name__ == '__main__':
    sys.exit(main())
