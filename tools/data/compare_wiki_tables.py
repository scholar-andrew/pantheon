#!/usr/bin/env python3
"""Compare Pantheon's wiki tables with an earlier copy of themselves (developer tool).

What it is for: after app/data/wiki/ has been read again from the wiki (update_wiki_tables.py and the other
update_*.py tools), say which abilities have other numbers than before, and how much each other table changed.
The answer is written to app/data/wiki/changes.json, which the app reads: an ability listed there whose maths
Pantheon wrote by hand (app/js/engine/ability-rules.js and the like) is shown with a warning until a person has
gone over that maths and cleared the entry with --reviewed.

What it reads: the tables in the working folder, and the earlier copy either from git (default: HEAD, through
"git show", so run it before committing the new tables) or from a folder (--base-dir).
What it sends: nothing. It never goes online.
What it refuses: to overwrite changes.json when the earlier copy cannot be read, and to clear an entry that is
not there.

  py -3 -I tools/data/compare_wiki_tables.py                 compare with the last commit, update changes.json
  py -3 -I tools/data/compare_wiki_tables.py --dry-run       the same, printed only
  py -3 -I tools/data/compare_wiki_tables.py --base-dir DIR  compare with the tables kept in DIR
  py -3 -I tools/data/compare_wiki_tables.py --reviewed "Roar" "Vex Armor"   clear entries that were gone over
  py -3 -I tools/data/compare_wiki_tables.py --reviewed-all  clear every entry
  py -3 -I tools/data/compare_wiki_tables.py --self-test     check the tool itself on made-up tables
"""
import argparse
import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
WIKI = os.path.join(ROOT, 'app', 'data', 'wiki')
REL = 'app/data/wiki'
OUT_NAME = 'changes.json'
SKIP = {OUT_NAME, 'sources.json'}
MAX_LINES = 12
ABOUT = ('What the wiki changed since Pantheon\'s hand-written maths was last gone over. Written by '
         'tools/data/compare_wiki_tables.py; an ability stays listed until a person has gone over its maths '
         '(--reviewed). Times are unix milliseconds.')


def read_json(path):
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


def base_from_git(ref, name):
    """One table as it is in a git commit, or None when that commit has no such file."""
    try:
        done = subprocess.run(['git', '-C', ROOT, 'show', ref + ':' + REL + '/' + name],
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    except OSError as e:
        raise SystemExit('git could not be run: ' + str(e))
    if done.returncode != 0:
        return None
    return json.loads(done.stdout.decode('utf-8'))


def base_from_dir(folder, name):
    path = os.path.join(folder, name)
    return read_json(path) if os.path.isfile(path) else None


def num(v):
    """A number as a person writes it: 75 not 75.0, at most four decimals."""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return str(v)
    if float(v).is_integer():
        return str(int(v))
    return ('%.4f' % v).rstrip('0').rstrip('.')


def row_key(s):
    """What names a row of an ability's numbers: its tab, its field and its label."""
    return ' / '.join(x for x in (s.get('tab') or '', s.get('field') or '', s.get('label') or '') if x) or '(row)'


def row_value(s):
    parts = [' / '.join(num(v) for v in (s.get('values') or []))]
    if s.get('maxValues'):
        parts.append('to ' + ' / '.join(num(v) for v in s['maxValues']))
    text = ' '.join(p for p in parts if p)
    unit = s.get('unit') or ''
    follows = s.get('scalesWith') or ''
    return (text + (' ' + unit if unit else '') + (' (follows ' + follows + ')' if follows else '')).strip() or (s.get('text') or '')


def ability_rows(a):
    rows = {}
    for s in a.get('stats') or []:
        key = row_key(s)
        n = 2
        while key in rows:                 # two rows of one name: keep both
            key = row_key(s) + ' #' + str(n)
            n += 1
        rows[key] = row_value(s)
    for s in ((a.get('helminth') or {}).get('numbers') or []):
        rows['Helminth: ' + (s.get('label') or '(number)')] = row_value(s)
    if a.get('cost') is not None:
        rows['cost'] = num(a.get('cost'))
    return rows


def ability_changes(old, new):
    """Plain lines saying how one ability's numbers differ, [] when they do not."""
    a, b = ability_rows(old), ability_rows(new)
    lines = []
    for key in b:
        if key not in a:
            lines.append('row added: ' + key + ' = ' + b[key])
        elif a[key] != b[key]:
            lines.append(key + ': ' + a[key] + ' -> ' + b[key])
    for key in a:
        if key not in b:
            lines.append('row removed: ' + key + ' (was ' + a[key] + ')')
    return lines


def compare_abilities(old_table, new_table):
    """{ ability name: [lines] } for abilities whose numbers differ or that left the table."""
    old = (old_table or {}).get('abilities') or {}
    new = (new_table or {}).get('abilities') or {}
    out = {}
    for name, b in new.items():
        if name in old:
            lines = ability_changes(old[name], b)
            if lines:
                out[name] = lines
    for name in old:
        if name not in new:
            out[name] = ['no longer in the wiki\'s table']
    return out


def entries_of(table):
    """The named entries of a table, whatever its shape: { name: value }."""
    if not isinstance(table, dict):
        return {}
    data = table.get('data', table)
    if not isinstance(data, dict):
        return {}
    out = {}
    for key, value in data.items():
        if key.startswith('_') or key in ('readAt', 'report'):
            continue
        # A table of a few big groups (damage types: Health, Types; the ability table: frames, abilities...)
        # is compared one level down.
        if isinstance(value, dict) and len(data) <= 12 and all(isinstance(v, (dict, list)) for v in value.values()) and len(value) > 3:
            for k2, v2 in value.items():
                out[key + ': ' + k2] = v2
        else:
            out[key] = value
    return out


def compare_table(old, new):
    a, b = entries_of(old), entries_of(new)
    added = [k for k in b if k not in a]
    removed = [k for k in a if k not in b]
    changed = [k for k in b if k in a and json.dumps(a[k], sort_keys=True) != json.dumps(b[k], sort_keys=True)]
    return {'added': len(added), 'removed': len(removed), 'changed': len(changed),
            'names': (changed + added + removed)[:30]}


def merge(existing, found, now_ms, base_label, tables):
    """The new changes.json: found abilities join the ones still waiting to be gone over."""
    out = {'_about': ABOUT, 'comparedAt': now_ms, 'base': base_label, 'abilities': {}, 'tables': tables}
    kept = (existing or {}).get('abilities') or {}
    for name, entry in kept.items():
        out['abilities'][name] = {'at': entry.get('at') or now_ms, 'changes': list(entry.get('changes') or [])}
    for name, lines in found.items():
        entry = out['abilities'].setdefault(name, {'at': now_ms, 'changes': []})
        for line in lines:
            if line not in entry['changes']:
                entry['changes'].append(line)
        if len(entry['changes']) > MAX_LINES:
            more = len(entry['changes']) - MAX_LINES + 1
            entry['changes'] = entry['changes'][:MAX_LINES - 1] + ['and ' + str(more) + ' more']
    out['abilities'] = dict(sorted(out['abilities'].items()))
    return out


def write_out(path, data):
    text = json.dumps(data, ensure_ascii=True, indent=1) + '\n'
    part = path + '.part'
    with open(part, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    os.replace(part, path)


def self_test():
    old = {'abilities': {
        'Roar': {'cost': 75, 'stats': [{'field': 'strength', 'values': [10.0, 15.0, 25.0, 50.0], 'unit': '%', 'scalesWith': 'strength'},
                                       {'field': 'duration', 'values': [30.0], 'unit': 's'}],
                 'helminth': {'numbers': [{'label': 'damage bonus', 'values': [30.0], 'unit': '%'}]}},
        'Same': {'cost': 25, 'stats': [{'field': 'range', 'values': [5.5], 'unit': 'm'}]},
        'Gone': {'cost': 50, 'stats': []}}}
    new = {'abilities': {
        'Roar': {'cost': 50, 'stats': [{'field': 'strength', 'values': [10.0, 15.0, 25.0, 60.0], 'unit': '%', 'scalesWith': 'strength'},
                                       {'field': 'range', 'label': 'cap', 'values': [40.0], 'unit': 'm'}],
                 'helminth': {'numbers': [{'label': 'damage bonus', 'values': [30.0], 'unit': '%'}]}},
        'Same': {'cost': 25, 'stats': [{'field': 'range', 'values': [5.5], 'unit': 'm'}], 'description': 'words only changed'},
        'Fresh': {'cost': 10, 'stats': []}}}
    found = compare_abilities(old, new)
    checks = []
    checks.append(('only abilities whose numbers differ, and ones that left', sorted(found) == ['Gone', 'Roar']))
    roar = found.get('Roar', [])
    checks.append(('a changed row says both values', 'strength: 10 / 15 / 25 / 50 % (follows strength) -> 10 / 15 / 25 / 60 % (follows strength)' in roar))
    checks.append(('a new row and a removed row are named', 'row added: range / cap = 40 m' in roar and 'row removed: duration (was 30 s)' in roar))
    checks.append(('the cost is a row', 'cost: 75 -> 50' in roar and len(roar) == 4))
    checks.append(('numbers are written as a person writes them', num(75.0) == '75' and num(5.5) == '5.5' and num(0.123456) == '0.1235'))
    t = compare_table({'data': {'A': {'x': 1}, 'B': {'x': 2}, 'C': 3}}, {'data': {'A': {'x': 1}, 'B': {'x': 9}, 'D': 4}})
    checks.append(('a plain table: added, removed, changed', (t['added'], t['removed'], t['changed']) == (1, 1, 1) and t['names'][0] == 'B'))
    big = {'data': {'Types': {k: {'v': 1} for k in 'abcde'}, 'Health': {k: {'v': 1} for k in 'fghij'}}}
    big2 = json.loads(json.dumps(big)); big2['data']['Types']['a']['v'] = 2
    t2 = compare_table(big, big2)
    checks.append(('a table of a few big groups is compared one level down', t2['changed'] == 1 and t2['names'] == ['Types: a']))
    m1 = merge(None, found, 1000, 'test', {})
    m2 = merge(m1, {'Roar': ['cost: 50 -> 25'], 'Same': ['range: 5.5 m -> 6 m']}, 2000, 'test', {})
    checks.append(('an entry waits until it is cleared, and keeps the time it was first found',
                   m2['abilities']['Roar']['at'] == 1000 and 'cost: 50 -> 25' in m2['abilities']['Roar']['changes'] and len(m2['abilities']['Roar']['changes']) == 5
                   and m2['abilities']['Same']['at'] == 2000 and list(m2['abilities']) == ['Gone', 'Roar', 'Same']))
    many = merge(None, {'X': ['line ' + str(i) for i in range(30)]}, 1, 't', {})
    checks.append(('a long list is cut with a count', len(many['abilities']['X']['changes']) == MAX_LINES and many['abilities']['X']['changes'][-1] == 'and 19 more'))
    failed = [name for name, ok in checks if not ok]
    for name, ok in checks:
        print(('ok   ' if ok else 'FAIL ') + name)
    print('PASS ' + str(len(checks)) if not failed else 'FAIL ' + str(len(failed)) + ' of ' + str(len(checks)))
    return 1 if failed else 0


def main():
    p = argparse.ArgumentParser(description='Compare Pantheon\'s wiki tables with an earlier copy.')
    p.add_argument('--base', default='HEAD', help='git commit to compare with (default HEAD)')
    p.add_argument('--base-dir', help='folder holding the earlier tables, in place of git')
    p.add_argument('--dry-run', action='store_true', help='print only; do not write changes.json')
    p.add_argument('--reviewed', nargs='+', metavar='ABILITY', help='clear these abilities: their maths was gone over')
    p.add_argument('--reviewed-all', action='store_true', help='clear every ability')
    p.add_argument('--self-test', action='store_true', help='check this tool on made-up tables')
    args = p.parse_args()
    if args.self_test:
        return self_test()

    out_path = os.path.join(WIKI, OUT_NAME)
    existing = read_json(out_path) if os.path.isfile(out_path) else None

    if args.reviewed or args.reviewed_all:
        data = existing or {'_about': ABOUT, 'comparedAt': 0, 'base': '', 'abilities': {}, 'tables': {}}
        if args.reviewed_all:
            cleared = sorted(data['abilities'])
            data['abilities'] = {}
        else:
            missing = [n for n in args.reviewed if n not in data['abilities']]
            if missing:
                raise SystemExit('Not listed in changes.json: ' + ', '.join(missing))
            cleared = list(args.reviewed)
            for n in cleared:
                del data['abilities'][n]
        print('Cleared ' + str(len(cleared)) + ': ' + (', '.join(cleared) or 'nothing'))
        if not args.dry_run:
            write_out(out_path, data)
        return 0

    base_label = ('folder ' + os.path.basename(os.path.normpath(args.base_dir))) if args.base_dir else ('git ' + args.base)
    get = (lambda name: base_from_dir(args.base_dir, name)) if args.base_dir else (lambda name: base_from_git(args.base, name))
    names = sorted(n for n in os.listdir(WIKI) if n.endswith('.json') and n not in SKIP)
    old_abilities = get('abilities.json')
    if old_abilities is None:
        raise SystemExit('The earlier ability table could not be read from ' + base_label + '; nothing was changed.')
    found = compare_abilities(old_abilities, read_json(os.path.join(WIKI, 'abilities.json')))
    tables = {}
    for name in names:
        old = old_abilities if name == 'abilities.json' else get(name)
        if old is None:
            tables[name[:-5]] = {'added': 0, 'removed': 0, 'changed': 0, 'names': [], 'note': 'new table'}
            continue
        t = compare_table(old, read_json(os.path.join(WIKI, name)))
        if t['added'] or t['removed'] or t['changed']:
            tables[name[:-5]] = t

    now_ms = int(time.time() * 1000)
    data = merge(existing, found, now_ms, base_label, tables)
    print('Compared with ' + base_label + '.')
    print('Abilities with other numbers: ' + str(len(found)) + ('' if not found else ' (' + ', '.join(sorted(found)[:20]) + (', ...' if len(found) > 20 else '') + ')'))
    for name in sorted(found):
        for line in found[name][:4]:
            print('  ' + name + ': ' + line)
    print('Waiting to be gone over in all: ' + str(len(data['abilities'])))
    for name, t in sorted(tables.items()):
        print('Table ' + name + ': ' + str(t['added']) + ' added, ' + str(t['removed']) + ' removed, ' + str(t['changed']) + ' changed' + (' (' + t['note'] + ')' if t.get('note') else ''))
    if not tables:
        print('No table differs from ' + base_label + '.')
    if args.dry_run:
        print('Dry run: changes.json was not written.')
    else:
        write_out(out_path, data)
        print('Wrote ' + REL + '/' + OUT_NAME)
    return 0


if __name__ == '__main__':
    sys.exit(main())
