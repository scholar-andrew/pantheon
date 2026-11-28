#!/usr/bin/env python3
"""Makes Pantheon's Nightwave reward table (app/data/wiki/nightwave.json) from the Syndicates & Vendors tool's
data/nightwave-rewards.json (which it reads from the wiki's Nightwave season pages). Developer tool, plan 24 step 4.
Reads one file, writes one, asks nothing of any website.

Usage:  py -I tools/data/update_nightwave_table.py <path to the Syndicates & Vendors folder>

Kept per season: its name, how many prestige ranks the wiki lists, and each rank's reward (rank, standing, the
reward's words, and the plain item name when the tool worked one out). The tool's picture paths are left out.
"""
import io
import json
import os
import sys
import time


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    source = json.load(io.open(os.path.join(sys.argv[1], 'data', 'nightwave-rewards.json'), encoding='utf-8-sig'))
    seasons, rewards = {}, 0
    for tag, season in source.items():
        if not isinstance(season, dict):
            continue
        rows = []
        for r in season.get('rewards') or []:
            row = {'rank': r.get('rank'), 'standing': r.get('standing'), 'reward': r.get('reward')}
            if r.get('target'):
                row['target'] = r.get('target')
            rows.append(row)
        rewards += len(rows)
        seasons[tag] = {'name': season.get('name'), 'prestigeRanks': season.get('prestigeRanks'), 'rewards': rows}
    out = {
        '_licence': 'WARFRAME Wiki (wiki.warframe.com), CC BY-NC-SA 3.0. Nightwave season pages, as read by the Syndicates & Vendors tool; see sources.json.',
        '_source': str(source.get('_source', '')),
        '_keys': 'seasons[tag] (the inventory\'s Affiliation tag of the season): name, prestigeRanks, rewards: rank, standing (the total it takes), reward (as the wiki writes it), target (the item, when one was worked out).',
        'readAt': int(time.time() * 1000),
        'seasons': seasons,
    }
    text = json.dumps(out, ensure_ascii=True, separators=(',', ':'))
    for bad in ('C:\\\\Users', 'C:/Users', '/home/', 'AppData'):
        if bad in text:
            print('Refused: the data holds a path (' + bad + ').')
            return 1
    here = os.path.dirname(os.path.abspath(__file__))
    target = os.path.normpath(os.path.join(here, '..', '..', 'app', 'data', 'wiki', 'nightwave.json'))
    with io.open(target, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text + '\n')
    print('Wrote', os.path.relpath(target), len(text) // 1024, 'KB:', len(seasons), 'seasons,', rewards, 'rank rewards')
    return 0


if __name__ == '__main__':
    sys.exit(main())
