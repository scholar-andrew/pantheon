// Pantheon engine: a Warframe's health, shields, armour, energy and sprint speed (plan 20 step 2a, session s41).
// Pure functions, no file or network access.
//
// Base stats come from DE's ExportWarframes (health, shield, armor, power, sprintSpeed), which gives each frame at
// rank 0; Primes and variants are their own entries. Rank 30 adds the WARFRAME Wiki's rank-up gains ("Warframes"
// page, CC BY-NC-SA, read 2026-11-25): +100 health, +100 shields and +50 energy for most frames, armour and sprint
// speed never grow, and the page's "Rank-Up Exceptions" table (RANK_UP_EXCEPTIONS below) for the rest.
//
// How a build changes them (wiki pages Vitality, Armor, Shield, Energy Capacity, Archon Shard, Helminth):
//   stat = rank-30 base x (1 + every percentage bonus, added together) + flat bonuses
// "Mods apply to the stats of Warframes at their current rank" (Update 34.0). Archon shards and the flat
// invigorations (+1000 health, +1000 armour) are "Flat value increase after all bonuses are applied"; the percentage
// invigorations (+200% Energy Max, +75% Sprint Speed) add to the mods' percentages. Wiki examples: Frost 370 health with
// Vitality = 740; Hildryn 1780 shields x (1 + 1 + 0.75 + 0.3) = 5429; Volt Prime 300 energy x (1 + 1.85 + 0.25) + 75 =
// 1005. Tauforged shards give 1.5x.
'use strict';

(function (global) {
  const STATS = ['health', 'shield', 'armor', 'energy', 'sprint'];
  const STANDARD_GAIN = { health: 100, shield: 100, armor: 0, energy: 50 };
  // Gains at rank 30 [health, shields, armour, energy], the wiki's "Rank-Up Exceptions" table, every row.
  const RANK_UP_EXCEPTIONS = {
    'Baruuk': [100, 100, 0, 100], 'Baruuk Prime': [100, 100, 0, 100], 'Chroma Prime': [100, 100, 0, 100],
    'Dante': [90, 90, 0, 70], 'Garuda': [100, 100, 0, 100], 'Garuda Prime': [100, 100, 0, 100],
    'Grendel': [200, 0, 0, 50], 'Grendel Prime': [200, 0, 0, 50], 'Hildryn': [100, 500, 0, 0], 'Hildryn Prime': [100, 500, 0, 0],
    'Inaros': [200, 0, 0, 50], 'Inaros Prime': [200, 0, 0, 50], 'Koumei': [100, 100, 0, 100], 'Kullervo': [200, 0, 100, 50],
    'Lavos': [200, 100, 100, 0], 'Lavos Prime': [200, 100, 100, 0], 'Narin': [100, 100, 0, 100], 'Nezha': [100, 50, 0, 50],
    'Nezha Prime': [100, 50, 0, 50], 'Nidus': [100, 0, 100, 50], 'Nidus Prime': [100, 0, 100, 50], 'Saryn Prime': [100, 100, 0, 100],
    'Valkyr': [100, 50, 0, 50], 'Valkyr Prime': [100, 50, 0, 50], 'Volt Prime': [100, 100, 0, 100], 'Wisp': [100, 100, 0, 100],
    'Wisp Prime': [100, 100, 0, 100], 'Xaku': [90, 90, 0, 70], 'Xaku Prime': [90, 90, 0, 70], 'Yareli': [100, 100, 0, 100],
    'Yareli Prime': [100, 100, 0, 100]
  };

  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

  // One ExportWarframes entry -> { id, name, rank0, rank30, gains, exception } (stats: health, shield, armor, energy,
  // sprint). A stat a frame has none of at rank 0 (Inaros' shields, Hildryn's energy) gains nothing, whatever the
  // table says.
  function baseStats(entry) {
    const e = entry || {};
    const rank0 = { health: num(e.health), shield: num(e.shield), armor: num(e.armor), energy: num(e.power), sprint: e.sprintSpeed == null ? 1 : num(e.sprintSpeed) };
    const row = RANK_UP_EXCEPTIONS[e.name];
    const gains = row ? { health: row[0], shield: row[1], armor: row[2], energy: row[3] } : Object.assign({}, STANDARD_GAIN);
    for (const k of Object.keys(gains)) if (!rank0[k]) gains[k] = 0;
    const rank30 = { sprint: Math.round(rank0.sprint * 1000) / 1000 };
    for (const k of ['health', 'shield', 'armor', 'energy']) rank30[k] = rank0[k] + gains[k];
    rank0.sprint = rank30.sprint;
    return { id: e.uniqueName || null, name: e.name || '', rank0, rank30, gains, exception: !!row };
  }

  // Every Warframe in ExportWarframes (productCategory Suits), by name.
  function fromExport(json) {
    const list = (json && Array.isArray(json.ExportWarframes)) ? json.ExportWarframes : Array.isArray(json) ? json : [];
    return list.filter(e => e && e.productCategory === 'Suits' && e.name).map(baseStats).sort((a, b) => a.name.localeCompare(b.name));
  }
  // One frame's base stats from a catalogue row (PantheonGameData.buildCatalogue) or an ExportWarframes entry.
  function forRow(row) {
    const e = row && row.entry ? row.entry : row;
    if (!e || (e.productCategory && e.productCategory !== 'Suits') || e.health == null) return null;
    return baseStats(e);
  }

  // ---- DE's mod and arcane text on these stats ----
  const STAT_WORDS = [
    ['shield', /(?:Max )?Shield Capacity/],
    ['energy', /Energy Max|Max(?:imum)? Energy(?! is filled)/],
    ['sprint', /Sprint Speed/],
    ['armor', /Armou?r(?: Rating)?/],
    ['health', /(?:Max )?Health(?! (?:Regen|Orbs?|pickups?|per|is|Conversion|restor|when|damage))/]
  ];
  const STAT_OF = word => { for (const [k, re] of STAT_WORDS) if (new RegExp('^(?:' + re.source + ')$').test(word)) return k; return null; };
  const ANY_STAT = '(Max Shield Capacity|Shield Capacity|Energy Max|Maximum Energy|Max Energy|Sprint Speed|Armou?r Rating|Armou?r|Max Health|Health)';
  // One upgrade's text (a mod's or arcane's levelStats line(s) at its rank) -> [{ stat, kind: 'percent' | 'flat' |
  // 'times', value, conditional, text }]. "+100% Health" is a percentage of the rank-30 base, "+30 Shield Capacity" a
  // flat amount, "x0.20 Max Shield Capacity" (Catalyzing Shields) multiplies. Text with a trigger ("On Damaged:", "for
  // 20s", "stacking up to 3x", "per enemy", "Health Orbs grant") is conditional, given at its full value (stacks
  // multiplied out). Ability augments, regeneration, recharge, pickups and "filled on spawn" are left out: they belong
  // to sustain (plan 20 step 2c), not to these five numbers.
  function statLines(lines) {
    const out = [];
    for (const raw of Array.isArray(lines) ? lines : [lines]) {
      // (s57) DE writes thousands with a comma ("+1,200 Armor", Arcane Tanker and Ultimatum at rank 5): read as one number.
      const sentence = String(raw || '').replace(/<[^>]+>/g, '').replace(/\r/g, '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').split(/\bSquadmates\b|\ballies\b/i)[0];
      // Ability augments, and auras that work on enemies ("Enemies lose -18% Armor"), say nothing of the frame's own stats.
      if (/Augment:/.test(sentence) || /^\s*Enem/i.test(sentence) || /Companions? receives?/i.test(sentence)) continue;
      if (!new RegExp(ANY_STAT).test(sentence)) continue;
      const conditional = /^\s*On |:\s*\n|While|\bwhen\b|\bfor \d+(\.\d+)?\s*s\b|[Ss]tack|per |\beach\b|Orbs? grant|killed|Killing|\bkill|consumed|Converts?/i.test(sentence) || /:/.test(sentence);
      const stackN = /[Ss]tack(?:s|ing)? up to (\d+(?:\.\d+)?)x/.exec(sentence);
      const re = new RegExp('(?:([+-]?\\d+(?:\\.\\d+)?)(%?)\\s+(?:more\\s+)?' + ANY_STAT + '|x(\\d+(?:\\.\\d+)?)\\s+' + ANY_STAT + '|' + ANY_STAT + '(?: Rating)? by (\\d+(?:\\.\\d+)?)(%?))', 'g');
      let m;
      while ((m = re.exec(sentence))) {
        let stat, kind, value;
        if (m[1] != null) { stat = STAT_OF(m[3]); kind = m[2] ? 'percent' : 'flat'; value = Number(m[1]); }
        else if (m[4] != null) { stat = STAT_OF(m[5]); kind = 'times'; value = Number(m[4]); }
        else { stat = STAT_OF(m[6]); kind = m[8] ? 'percent' : 'flat'; value = Number(m[7]); }
        // Text right after the number that makes it another stat: "+5 Health Regen", "+90% Shield Recharge".
        const after = sentence.slice(m.index + m[0].length, m.index + m[0].length + 12);
        if (!stat || /^\s*(Regen|Recharge|Orbs?|pickups?|Conversion|is filled|\/s)/i.test(after)) continue;
        // A number that is healing, a cost or a threshold, not capacity: "restore 500 Health", "give +110% Health",
        // "lose 10 Health on kill", "Less than 50 Health", "for every 250 Max Health".
        const before = sentence.slice(Math.max(0, m.index - 16), m.index);
        if (/(restores?|heals?|recovers?|lose|gives?|than|every|drains?|consumes?|regenerates?|deals?)\s*$/i.test(before)) continue;
        if (kind === 'percent') value /= 100;
        if (stackN && kind !== 'times') value *= Number(stackN[1]);
        out.push({ stat, kind, value, conditional, text: sentence.trim() });
      }
    }
    return out;
  }

  // ---- Archon shards and invigorations ----
  // Azure shards (wiki "Archon Shard"): +150 health, +150 shields, +50 energy, +150 armour, +5 health regen a second;
  // Tauforged x1.5. Flat, added after every other bonus. Shields can't go on a frame with no shields, energy not on
  // one with no energy (Hildryn, Lavos).
  const SHARD_FLAT = { health: 150, shield: 150, energy: 50, armor: 150, healthRegen: 5 };
  // A shard's stat as PantheonAccount.shards names it ("Health Max", "Armor Max", "Health Regen", ...) -> our key.
  function shardStat(text) {
    const t = String(text || '');
    if (/start|spawn|fill/i.test(t)) return null;
    if (/health/i.test(t) && /regen/i.test(t)) return 'healthRegen';
    if (/shield/i.test(t) && !/recharge|regen/i.test(t)) return 'shield';
    if (/armou?r/i.test(t)) return 'armor';
    if (/energy/i.test(t) && /max/i.test(t)) return 'energy';
    if (/health/i.test(t) && !/orb|pickup|kill|blast|toxin/i.test(t)) return 'health';
    return null;
  }
  // Utility invigorations on these stats (wiki "Helminth", Invigoration): +1000 armour and +1000 health are flat,
  // after all bonuses; +200% Energy Max and +75% Sprint Speed add to the mods' percentages. +25 health and +2 energy
  // regen a second are kept for sustain. Keys match PantheonAccount.invigorationOf's names below.
  const INVIGORATIONS = {
    health: { stat: 'health', kind: 'flat', value: 1000, text: '+1000 Health' },
    armor: { stat: 'armor', kind: 'flat', value: 1000, text: '+1000 Armor' },
    energy: { stat: 'energy', kind: 'percent', value: 2.0, text: '+200% Energy Max' },
    sprint: { stat: 'sprint', kind: 'percent', value: 0.75, text: '+75% Sprint Speed' },
    healthRegen: { stat: 'healthRegen', kind: 'flat', value: 25, text: '+25 Health Regen/s' },
    energyRegen: { stat: 'energyRegen', kind: 'flat', value: 2, text: '+2 Energy Regen/s' }
  };
  // An invigoration as the account names it ("+1000 Health", "+200% Energy Max", ...) -> a key above, or null.
  function invigorationKey(name) {
    const t = String(name || '');
    for (const [k, v] of Object.entries(INVIGORATIONS)) if (t === v.text || t === k) return k;
    if (/Health Regen/i.test(t)) return 'healthRegen';
    if (/Energy Regen/i.test(t)) return 'energyRegen';
    if (/Sprint/i.test(t)) return 'sprint';
    if (/Energy Max/i.test(t)) return 'energy';
    if (/Armou?r/i.test(t)) return 'armor';
    if (/^\+?\d+ Health$/i.test(t)) return 'health';
    return null;
  }

  // A frame's five numbers with a build. frame: baseStats() output. parts: { mods: [{ mod (ExportUpgrades entry), rank
  // }], arcanes: [{ arcane, rank }], shards: [{ colour, tauforged, stat }] (PantheonAccount.shards), invigorations:
  // ['health' | 'armor' | 'energy' | 'sprint' | ... or the account's names], use: { <source id>: true } (conditional
  // sources to count) }. Returns { base (rank 30), stats, regen: { health, energy } (a second, from shards and
  // invigorations), sources: [{ id, name, kind, stat, how ('percent' | 'flat' | 'times'), value, conditional, counted,
  // text, note }], percent / flat / times (the sums per stat), unread: [{ name, text }] }.
  function build(frame, parts) {
    const f = frame || baseStats({});
    const p = parts || {}, use = p.use || {};
    const base = Object.assign({}, f.rank30);
    const percent = {}, flat = {}, times = {};
    for (const k of STATS) { percent[k] = 0; flat[k] = 0; times[k] = 1; }
    const regen = { health: 0, energy: 0 };
    const sources = [], unread = [];
    const add = s => {
      // A frame with none of a stat gets nothing from it (Azure shields on Inaros, Flow on Hildryn).
      if (STATS.includes(s.stat) && !base[s.stat]) { s.counted = false; s.note = (f.name || 'This Warframe') + ' has no ' + LABEL[s.stat].toLowerCase() + '.'; }
      sources.push(s);
      if (!s.counted) return;
      if (s.stat === 'healthRegen') { regen.health += s.value; return; }
      if (s.stat === 'energyRegen') { regen.energy += s.value; return; }
      if (s.how === 'percent') percent[s.stat] += s.value;
      else if (s.how === 'flat') flat[s.stat] += s.value;
      else times[s.stat] *= s.value;
    };
    // (s54) A number that grows with another of the Warframe's numbers, worked out once those are known. Arcane
    // Battery: "Gain 0.30 maximum Energy per Armor point, up to 1000 Energy". An Oberon in the game,
    // 2026-11-29: armour 385, energy shown 341 = 225 + 385 x 0.3 (it was left out: 225).
    const derived = [];
    const DERIVED = /Gain (\d+(?:\.\d+)?) maximum Energy per Armou?r point(?:, up to (\d+) Energy)?/i;
    const setCount = {};
    for (const x of p.mods || []) if (x && x.mod && x.mod.modSet) setCount[x.mod.modSet] = (setCount[x.mod.modSet] || 0) + 1;
    const upgrade = (entry, rank, kind) => {
      const levels = (entry && entry.levelStats) || [];
      if (!levels.length) return;
      const r = Math.max(0, Math.min(levels.length - 1, Math.round(Number(rank) || 0)));
      // Umbral mods grow with how many of the set are fitted (modSetValues), as in PantheonAbilities.buildStats.
      let boost = 1, boostNote = '';
      if (entry.modSet && Array.isArray(entry.modSetValues)) {
        const n = setCount[entry.modSet] || 1, v = n >= 2 ? entry.modSetValues[Math.min(n, entry.modSetValues.length + 1) - 2] : 0;
        if (v) { boost = 1 + Number(v); boostNote = ' (set of ' + n + ': ×' + Math.round(boost * 100) / 100 + ')'; }
      }
      for (const raw of levels[r].stats || []) { const d = DERIVED.exec(String(raw || '').replace(/<[^>]+>/g, '')); if (d) derived.push({ entry, kind, per: Number(d[1]), most: d[2] ? Number(d[2]) : Infinity, text: d[0] }); }
      statLines(levels[r].stats || []).forEach((l, j) => {
        // ':stat' keeps these ids apart from PantheonAbilities.buildStats' ids for the same upgrade (one `use` map).
        const id = kind + ':' + (entry.uniqueName || entry.name) + ':stat' + j;
        const value = l.kind === 'times' ? l.value : l.value * boost;
        add({ id, name: entry.name + boostNote, kind, stat: l.stat, how: l.kind, value, conditional: l.conditional, counted: !l.conditional || !!use[id], text: l.text });
      });
    };
    (p.mods || []).forEach(x => x && upgrade(x.mod, x.rank, 'mod'));
    (p.arcanes || []).forEach(x => x && upgrade(x.arcane, x.rank, 'arcane'));
    (p.shards || []).forEach((s, i) => {
      if (!s || s.colour !== 'Azure') return;
      const stat = shardStat(s.stat);
      if (!stat) return;
      const value = SHARD_FLAT[stat] * (s.tauforged ? 1.5 : 1);
      add({ id: 'shard:' + i, name: (s.tauforged ? 'Tauforged ' : '') + 'Azure Archon Shard', kind: 'shard', stat, how: 'flat', value, conditional: false, counted: true, text: s.stat });
    });
    // (s57) p.extra: sources from outside the build (the Focus school's ways: PantheonAmp.focusForWarframe, target
    // 'frame'), each { id, name, stat, how, value, conditional, text }; a conditional one counts when `use` has it.
    for (const x of p.extra || []) {
      if (!x || x.target && x.target !== 'frame' || !(STATS.includes(x.stat) || x.stat === 'energyRegen' || x.stat === 'healthRegen')) continue;
      add({ id: x.id, name: x.name, kind: x.kind || 'focus', stat: x.stat, how: x.how === 'percent' ? 'percent' : 'flat', value: Number(x.value) || 0, conditional: !!x.conditional, counted: !x.conditional || !!use[x.id], text: x.text || '', note: x.note || '' });
    }
    const invs = [].concat(p.invigorations || []).map(invigorationKey).filter((k, i, all) => k && all.indexOf(k) === i);
    for (const k of invs) {
      const v = INVIGORATIONS[k];
      add({ id: 'invigoration:' + k, name: 'Helminth invigoration', kind: 'invigoration', stat: v.stat, how: v.kind, value: v.value, conditional: false, counted: true, text: v.text });
    }
    const stats = {};
    for (const k of STATS) stats[k] = Math.max(0, base[k] * (1 + percent[k]) * times[k] + flat[k]);
    derived.forEach((d, j) => {
      const value = Math.min(d.most, d.per * stats.armor), s = { id: d.kind + ':' + (d.entry.uniqueName || d.entry.name) + ':derived' + j, name: d.entry.name, kind: d.kind, stat: 'energy', how: 'flat', value, conditional: false, counted: value > 0, text: d.text, note: d.per + ' x ' + Math.round(stats.armor) + ' armour' };
      if (!base.energy) { s.counted = false; s.note = (f.name || 'This Warframe') + ' has no energy.'; }
      sources.push(s);
      if (s.counted) { flat.energy += value; stats.energy += value; }
    });
    stats.sprint = Math.round(stats.sprint * 1000) / 1000;
    return { base, stats, regen, sources, percent, flat, times, unread };
  }

  const LABEL = { health: 'Health', shield: 'Shields', armor: 'Armour', energy: 'Energy', sprint: 'Sprint speed', healthRegen: 'Health a second', energyRegen: 'Energy a second' };

  const api = { STATS, LABEL, STANDARD_GAIN, RANK_UP_EXCEPTIONS, SHARD_FLAT, INVIGORATIONS, baseStats, fromExport, forRow, statLines, shardStat, invigorationKey, build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonFrameStats = api;
})(typeof window !== 'undefined' ? window : globalThis);
