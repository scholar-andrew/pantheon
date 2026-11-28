#!/usr/bin/env python3
"""Makes Pantheon's standing table (app/data/wiki/standing.json) from the hand-kept config of the Syndicates &
Vendors tool (its data/syndicates.json). Developer tool, plan 24 step 1. Reads one file, writes one file, asks
nothing of any website.

Usage:  py -I tools/data/update_standing_table.py <path to the Syndicates & Vendors folder>

What is copied: the facts no feed gives (rank bands, the daily limit rule, medallion tiers, each faction's trade-ins
with their standing, fish values, flexible items, the "owned once" list, Nightwave's seasons, the rotations DE does
not publish, currencies named loosely on the wiki). Each keeps the source note the config carries. What is left out:
the builder-only lists (hand-linked wares, picture fixes, extra wares), which plan 24's step 5 moves separately.

After plan 24's step 5 Pantheon's file is the hand-kept one and this tool is only a way to compare the two.
"""
import io
import json
import os
import sys
import time

KEEP_TOP = ['dailyCap', 'rankMaxStanding', 'rankMinStanding', 'medallionTiers', 'flexible', 'fishFolders', 'fishValues',
            'currencyIds', 'rotations', 'ownedOnce', 'locations', 'ignoredTags', 'ignoredItems', 'nightwave']
KEEP_FACTION = ['group', 'location', 'name', 'wikiTitle', 'tag', 'daily', 'maxRank', 'maxStanding', 'rankMax', 'medallions', 'fish', 'items',
                'currencies', 'tradeInVendor', 'noStanding', 'shopOnly', 'noDailyLimit', 'event', 'eventMatch', 'shop', 'note']


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    source = os.path.join(sys.argv[1], 'data', 'syndicates.json')
    config = json.load(io.open(source, encoding='utf-8-sig'))
    out = {
        '_licence': 'Standing values, rank bands and trade-in values are facts from the WARFRAME Wiki (wiki.warframe.com, CC BY-NC-SA 3.0), '
                    'gathered and checked by the Syndicates & Vendors tool; see sources.json.',
        '_source': config.get('_source', ''),
        '_keys': 'dailyCap: base + perMasteryRank x Mastery Rank, reset at resetHourUtc. rankMaxStanding / rankMinStanding: the standing each rank holds. '
                 'factions[]: tag (the inventory\'s Affiliation tag, or a made-up one for a vendor-only shop), daily (the inventory field with today\'s standing left), '
                 'medallions (relay syndicates: the medallion id stem), items (trade-ins: type, name, standing each), fish (the key of fishFolders / fishValues), '
                 'currencies (what the shop is paid in: a type counted from the resources, or a field of the inventory itself). '
                 'flexible: trade-ins several factions take. ownedOnce: id patterns of things kept for good though the game files them as stacks.',
        'readAt': int(time.time() * 1000),
    }
    for key in KEEP_TOP:
        if key in config:
            out[key] = config[key]
    out['factions'] = [{k: f[k] for k in KEEP_FACTION if k in f} for f in config.get('factions', [])]
    here = os.path.dirname(os.path.abspath(__file__))
    target = os.path.normpath(os.path.join(here, '..', '..', 'app', 'data', 'wiki', 'standing.json'))
    text = json.dumps(out, ensure_ascii=True, separators=(',', ':'))
    # Nothing about a PC or a person may ride along (the config is hand-written).
    for bad in ('C:\\\\Users', 'C:/Users', '/home/', 'AppData'):
        if bad in text:
            print('Refused: the config holds a path (' + bad + ').')
            return 1
    with io.open(target, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text + '\n')
    print('Wrote', os.path.relpath(target), len(text) // 1024, 'KB:', len(out['factions']), 'factions,', sum(len(f.get('items', [])) for f in out['factions']), 'trade-in items,',
          len(out.get('flexible', [])), 'flexible,', len(out.get('nightwave', {}).get('seasons', [])), 'Nightwave seasons')
    return 0


if __name__ == '__main__':
    sys.exit(main())
