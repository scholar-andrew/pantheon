// Pantheon engine: what each ability of a Warframe build does for each playstyle, as numbers (plan 20 step 2e,
// session s42; the sub-playstyles of plan 20 section 4, the card words of 20b section 2). Pure functions, no file or
// network access. Uses PantheonAbilities (scaled rows, rules, tags) and, when given, PantheonUptime (how often the
// build can cast).
//
// What an ability does comes from the wiki: its tags (PantheonAbilities.tags: wiki type lists, page categories, row
// words), its description and its number rows. How much comes from its rows at rank 3 with the build's Strength,
// Duration and Range: the labelled row for the effect, else the ability's main (unlabelled) Strength, Duration or Range
// row. Every part is weighted by how often the build can keep the ability going (uptime: its own energy against what
// the wanted abilities need) and how much of the time it is up (duration x casts a minute).
// Enemies reached: BASELINE.enemiesPerSquareMetre x the area (pi r^2), at most BASELINE.crowdCap; an assumption said
// in layer 3, as the uptime engine's rates are.
'use strict';

(function (global) {
  const BASELINE = { enemiesPerSquareMetre: 0.02, crowdCap: 20, castsPerMinute: 6, restShare: 0.25 };
  // Abilities that bring extra loot (a hand list; each ability's wiki page, 2026-11-25).
  const LOOT = {
    Desecrate: 'rolls the drop table again on corpses (54% at rank 3), with a Health Orb chance',
    Prowl: 'steals loot from enemies while invisible (100% at rank 3)'
  };
  const HARD = /\b(stun|sleep|asleep|freez|frozen|knock(?:down|back|ed)|lift|ragdoll|suspend|immobili|petrif|charm|mind control|entangle|paraly|tether|hold)/i;

  const Ab = () => global.PantheonAbilities;
  const pickRow = (rows, field, re) => rows.find(r => r.field === field && r.value != null && (!re ? !r.label : re.test(r.label || ''))) || null;
  const valueOf = r => (r == null ? null : Array.isArray(r.values) && r.values.length ? Math.max(...r.values) : r.value);

  // One ability's parts. stats: the build's ability stats. opts: { rank (3), helminth, conditions, share (0-1, the
  // build's energy share), castsPerMinute (for this ability), squad (count support), rates (BASELINE overrides) }.
  function measure(ability, stats, opts) {
    const a = ability || {}, o = opts || {}, A = Ab();
    const res = A ? A.withRules(a, o.rank == null ? 3 : o.rank, stats, { helminth: !!o.helminth, conditions: o.conditions }) : { rows: [], extra: [] };
    const rows = res.rows || [], extra = res.extra || [];
    const tags = A ? A.tags(a).map(t => t.tag) : [];
    const cats = a.categories || [];
    const desc = String(a.description || '');
    const words = desc + ' ' + rows.map(r => r.label || '').join(' ');
    const share = o.share == null ? 1 : Math.max(0, Math.min(1, o.share));
    // Main numbers: the effect's radius, duration and strength.
    const radiusRow = rows.find(r => r.field === 'range' && r.unit === 'm' && /radius|area|aura|range$/i.test(r.label || '') && !/cast range|seek|travel|distance/i.test(r.label || '')) || pickRow(rows, 'range') || rows.find(r => r.field === 'range' && r.unit === 'm');
    const radius = valueOf(radiusRow) || 0;
    // The main duration: the unlabelled row, else the longest labelled one (Molecular Prime: the 30 s prime, not the wave).
    const durRows = rows.filter(r => r.field === 'duration' && r.unit === 's' && r.value != null && /duration|lasts/i.test(r.label || ''));
    const duration = valueOf(pickRow(rows, 'duration')) || (durRows.length ? Math.max(...durRows.map(valueOf)) : 0);
    const mainStrength = pickRow(rows, 'strength');
    const B = Object.assign({}, BASELINE, o.rates || {});
    const enemies = Math.min(B.crowdCap, Math.max(1, B.enemiesPerSquareMetre * Math.PI * radius * radius));
    const perMinute = o.castsPerMinute != null ? o.castsPerMinute : duration ? 60 / duration : B.castsPerMinute;
    const upShare = duration ? Math.min(1, duration * perMinute / 60) : 0;   // share of the time its effect is on
    const parts = [];
    // A part the build can't afford (energy share 0) is kept at 0 so the card still says what the ability does.
    const add = (spoke, part, value, unit, line, extraFields) => { if (value != null && Number.isFinite(value) && (value > 0 || (share === 0 && value === 0))) parts.push(Object.assign({ spoke, part, value, unit, line }, extraFields || {})); };

    // ---- Ability damage ----
    let perCast = 0;
    const types = new Set();
    for (const r of rows) {
      if (!(r.damageTypes || []).length || r.scalesWith !== 'strength' || /vulnerab|bonus|reduction|status chance|multiplier/i.test(r.label || '') || r.value == null) continue;
      const v = valueOf(r), dot = /per second|\/s\b/i.test((r.label || '') + ' ' + (r.unit || ''));
      perCast += dot ? v * (duration || 1) : v;
      r.damageTypes.forEach(t => types.add(t));
    }
    if (perCast) {
      const holds = cats.some(c => /Percentage Based Damage|Enemy Level Based Damage|High Scalability|Exalted Weapon/.test(c));
      add('Ability damage', 'Direct and area damage', perCast * enemies * perMinute / 60 * share, 'damage a second to the crowd',
        'About ' + Math.round(perCast).toLocaleString('en-US') + ' damage a cast' + (radius ? ', to enemies within ' + Math.round(radius) + ' m' : ''), { perCast, enemies, types: [...types] });
      if (holds) add('Ability damage', 'Holding up at high level', 1, 'yes', 'Keeps up on Steel Path');
    }
    // Enemy debuffs (counted for weapons too).
    const strip = rows.filter(r => /armou?r (reduction|strip|remov)|armou?r.*drain|defense reduction/i.test(r.label || '') && r.unit === '%').map(valueOf);
    const vuln = rows.filter(r => /vulnerab|damage taken/i.test(r.label || '') && r.unit === '%').map(valueOf);
    if (strip.length) add('Ability damage', 'Weakening enemies', Math.min(100, Math.max(...strip)) / 100 * share, 'armour removed', Math.max(...strip) >= 100 ? 'Removes all armour' : 'Removes ' + Math.round(Math.max(...strip)) + '% of armour', { debuff: 'armour' });
    if (vuln.length) add('Ability damage', 'Weakening enemies', Math.max(...vuln) / 100 * share * (upShare || 1), 'more damage taken', 'Enemies take ' + Math.round(Math.max(...vuln)) + '% more damage', { debuff: 'vulnerability' });
    else if (cats.includes('Damage Vulnerability')) parts.push({ spoke: 'Ability damage', part: 'Weakening enemies', value: null, unit: 'more damage taken', line: 'Makes enemies take more damage', debuff: 'vulnerability' });

    // ---- Weapon power: the frame's buffs to weapons ----
    // A buff to weapons: Roar's rule row, a row that names weapons ("weapon and melee damage bonus", "Void damage bonus"
    // on Xata's Whisper, "Viral damage buff"), or the unlabelled Strength row of an ability whose text gives increased
    // damage or speaks of weapons.
    const ruleMult = extra.find(x => /faction damage multiplier|weapon damage multiplier/i.test(x.label || '') && x.unit === 'x');
    const weaponText = /weapon|increased damage|increases? (the )?damage of/i.test(desc) && !/reduc/i.test(desc.split(/\n/).find(l => /damage/i.test(l)) || '');
    // Not a buff to your weapons: a row about another ability ("... from Redline"), the controlled enemy's bonus (Mind
    // Control's "initial damage bonus"), what damage is converted into, caps, and critical rows (listed apart below).
    const notBuff = /abilit|overguard|cap|reduction|from |initial|convert|crit/i;
    // (s52) Not the buff either: a row about armour that only names a weapon ("Scorn armor bonus per melee weapon kill"
    // was read as Vex Armor's weapon buff, +15%), and a row that is a rate of gain (per health or shield point lost,
    // per kill) and not the bonus itself. When several rows are left, the one that gives the most the buff reaches
    // ("Fury max damage bonus", 275%) is the buff.
    const notTheBonus = /armou?r|\/[HS]P\b|per (health|shield) point|per [a-z ]*kill/i;
    const buffRows = rows.filter(r => r.unit === '%' && (/weapon|melee damage bonus|damage buff/i.test(r.label || '') || (/damage bonus/i.test(r.label || '') && weaponText)) && !notBuff.test(r.label || '') && !notTheBonus.test(r.label || ''));
    const buffRow = buffRows.find(r => /\bmax\b/i.test(r.label || '')) || buffRows[0]
      || (mainStrength && mainStrength.unit === '%' && weaponText ? mainStrength : null);
    const mult = ruleMult ? ruleMult.value : buffRow ? 1 + valueOf(buffRow) / 100 : null;
    if (mult && mult > 1) add('Weapon power', 'Weapon buffs', 1 + (mult - 1) * (upShare || 1) * share, 'x weapon damage', 'Your weapons deal ×' + (Math.round(mult * 100) / 100) + ' damage (' + (a.name || '') + ')', { multiplier: mult });
    const speed = rows.find(r => /fire rate|attack speed/i.test(r.label || '') && r.unit === '%');
    if (speed) add('Weapon power', 'Weapon buffs', 1 + valueOf(speed) / 100 * (upShare || 1) * share, 'x fire rate', 'Fires and swings ' + Math.round(valueOf(speed)) + '% faster');
    // Critical buffs to weapons (Cathode Grace, Grave Spirit): said, and counted as a share of crit added.
    const crit = rows.find(r => /crit/i.test(r.label || '') && r.unit === '%' && !/doom|on kill|enem/i.test(r.label || ''));
    if (crit) add('Weapon power', 'Weapon buffs', valueOf(crit) / 100 * (upShare || 1) * share, /damage/i.test(crit.label) ? 'critical damage added' : 'critical chance added',
      'Raises weapon critical ' + (/damage/i.test(crit.label) ? 'damage' : 'chance') + ' by ' + Math.round(valueOf(crit)) + '%');

    // ---- Crowd control ----
    const isCC = tags.includes('Crowd Control') || HARD.test(words) || /\bslow|blind|disarm|pull/i.test(words);
    if (isCC) {
      const secOf = re => { const r = rows.find(x => re.test(x.label || '') && x.unit === 's'); return r ? valueOf(r) : duration; };
      const held = s => enemies * Math.min(1, (s || 0) * perMinute / 60) * share;
      if (HARD.test(words)) { const s = secOf(HARD); add('Crowd control', 'Holding enemies still', held(s || 2), 'enemies held at once', 'Holds up to ' + Math.round(enemies) + ' enemies still' + (s ? ' for ' + Math.round(s) + ' s' : '')); }
      const slowRow = rows.find(r => /slow/i.test(r.label || '') && r.unit === '%');
      if (slowRow || cats.includes('Slow')) { const pct = slowRow ? valueOf(slowRow) : null; add('Crowd control', 'Slows', (pct || 30) / 100 * enemies * (upShare || 1) * share, 'enemies slowed (weighted)', 'Slows enemies' + (pct ? ' by ' + Math.round(pct) + '%' : '') + (radius ? ' within ' + Math.round(radius) + ' m' : '')); }
      if (cats.includes('Grouping') || /\bpull|vortex|draws? enemies|gather/i.test(desc)) add('Crowd control', 'Grouping', enemies * share, 'enemies grouped a cast', 'Pulls enemies into one spot every ' + Math.round(60 / perMinute) + ' s');
      if (/\bblind/i.test(words)) add('Crowd control', 'Blind and disarm', held(secOf(/blind/i)), 'enemies blinded at once', 'Blinds enemies' + (radius ? ' within ' + Math.round(radius) + ' m' : '') + (duration ? ' for ' + Math.round(secOf(/blind/i)) + ' s' : ''));
      if (/\bdisarm/i.test(words)) add('Crowd control', 'Blind and disarm', enemies * share, 'enemies disarmed a cast', 'Disarms enemies' + (radius ? ' within ' + Math.round(radius) + ' m' : ''));
    }

    // ---- Support (squad play) ----
    const forAllies = /\ball(y|ies)\b|squad|teammate/i.test(desc) || rows.some(r => /all(y|ies)|squad|affinity/i.test(r.label || ''));
    if (forAllies) {
      if (mult && mult > 1) add('Support', 'Buffs for the squad', mult, 'x ally weapon damage', 'Gives allies ' + Math.round((mult - 1) * 100) + '% more damage' + (radius ? ' within ' + Math.round(radius) + ' m' : ''));
      else if (tags.includes('Support') && !tags.includes('Survival')) parts.push({ spoke: 'Support', part: 'Buffs for the squad', value: null, unit: '', line: 'Buffs allies' + (radius ? ' within ' + Math.round(radius) + ' m' : '') });
    }
    for (const e of o.entries || []) {
      if (e.scope === 'self' || e.name !== a.name) continue;
      for (const g of e.gives || []) {
        if (g.unit !== 'per-second' && g.unit !== 'flat') continue;
        const ps = g.unit === 'per-second' ? g.amount * (upShare || 1) : g.amount * perMinute / 60;
        if (g.resource === 'health' || g.resource === 'shield') add('Support', 'Healing and shields for others', ps * share, (g.resource === 'health' ? 'health' : 'shields') + ' a second to allies', 'Heals allies ' + Math.round(ps) + ' a second');
        if (g.resource === 'energy') add('Support', 'Energy for the squad', ps * share, 'energy a second to allies', 'Gives allies ' + (Math.round(ps * 10) / 10) + ' energy a second');
      }
    }

    // ---- Utility ----
    if (LOOT[a.name]) add('Utility', 'Farming and loot', 1, 'yes', 'Extra loot: ' + LOOT[a.name]);
    if (tags.includes('Stealth') && /invisib/i.test(words)) add('Utility', 'Stealth', (upShare || 1) * share, 'share of the time invisible', 'Invisible ' + Math.round((upShare || 1) * share * 100) + '% of the time');
    if (tags.includes('Mobility')) add('Utility', 'Moving fast', 1, 'yes', 'Fast movement ability');
    if (tags.includes('Perception')) add('Utility', 'Seeing enemies and loot', radius || 1, 'm seen', 'Shows enemies' + (radius ? ' within ' + Math.round(radius) + ' m' : ''));

    return { name: a.name || '', tags, parts, radius, duration, enemies, perMinute, upShare, share };
  }

  // A whole kit. b: { table, frame, abilityStats, helminth: { ability, slot }, uptime (PantheonUptime.evaluate result,
  // optional), entries (the sustain sweep's, for heals and energy to allies), squad (count Support; default true) }.
  // Returns { abilities: [measure()], spokes: { name: { parts: { part: { value, unit, lines, from } }, best } } }.
  function forKit(b) {
    const o = b || {}, table = o.table || {}, A = table.abilities || {}, F = (table.frames || {})[o.frame] || {};
    const names = (F.abilities || []).slice();
    if (o.helminth && o.helminth.ability) names[Math.max(1, Math.min(4, Number(o.helminth.slot) || 1)) - 1] = o.helminth.ability;
    const u = o.uptime || null, B = Object.assign({}, BASELINE, o.rates || {});
    const share = u ? (u.runsOn === 'cooldown' ? 1 : Math.min(1, u.ratio)) : 1;
    const list = [];
    for (const n of names) {
      const a = A[n];
      if (!a) continue;
      const need = u ? u.needs.find(x => x.name === n) : null;
      const cpm = need ? (need.how === 'duration' && need.duration ? 60 / need.duration : need.how === 'cast' ? B.castsPerMinute : need.how === 'cooldown' ? 60 / Math.max(1, need.cost) : null) : null;
      list.push(Object.assign(measure(Object.assign({ name: n }, a), o.abilityStats, { helminth: !!(o.helminth && o.helminth.ability === n && a.frame !== o.frame), share, castsPerMinute: cpm, entries: o.entries, rates: o.rates }), { helminth: !!(o.helminth && o.helminth.ability === n) }));
    }
    // Per spoke and part: the best ability with a smaller share of the rest (plan 20 section 7: one strong way is
    // enough; a second way still helps).
    const spokes = {};
    for (const m of list) for (const p of m.parts) {
      if (o.squad === false && p.spoke === 'Support') continue;
      const s = (spokes[p.spoke] = spokes[p.spoke] || { parts: {} });
      // One total per part and unit: weapon damage, fire rate and crits are not added together.
      const key = p.part + ' · ' + p.unit;
      const q = (s.parts[key] = s.parts[key] || { part: p.part, unit: p.unit, items: [] });
      q.items.push({ ability: m.name, value: p.value, line: p.line, helminth: m.helminth });
    }
    for (const s of Object.values(spokes)) {
      for (const q of Object.values(s.parts)) {
        const vals = q.items.map(x => x.value).filter(v => v != null).sort((x, y) => y - x);
        q.value = vals.length ? vals[0] + B.restShare * vals.slice(1).reduce((t, v) => t + v, 0) : null;
        q.lines = q.items.map(x => x.line + (x.helminth ? ' (Helminth)' : ''));
      }
    }
    return { abilities: list, spokes, share, rates: B };
  }

  // Headline words and card lines per spoke (20b section 2).
  const WORDS = {
    'Direct and area damage': 'Strong ability damage', 'Holding up at high level': 'Keeps up on Steel Path', 'Weakening enemies': 'Strips armour',
    'Weapon buffs': 'Buffs your weapons', 'Holding enemies still': 'Locks down crowds', Slows: 'Slows enemies', Grouping: 'Pulls enemies together',
    'Blind and disarm': 'Blinds enemies', 'Buffs for the squad': 'Buffs the squad', 'Healing and shields for others': 'Heals the squad',
    'Energy for the squad': 'Gives energy', 'Farming and loot': 'Extra loot', Stealth: 'Stealth', 'Moving fast': 'Moves fast', 'Seeing enemies and loot': 'Sees enemies and loot'
  };
  function card(kit) {
    const out = {};
    for (const [spoke, s] of Object.entries(kit.spokes || {})) {
      const parts = Object.entries(s.parts);
      out[spoke] = { words: [...new Set(parts.map(([, q]) => WORDS[q.part] || q.part))], lines: [].concat(...parts.map(([, q]) => q.lines)) };
    }
    const B = Object.assign({}, BASELINE, kit.rates || {});
    out.how = ['Each ability counts as often as the build can keep it going on its own energy (' + Math.round((kit.share == null ? 1 : kit.share) * 100) + '% here) and for the share of the time it is up.',
      'Enemies reached assume ' + B.enemiesPerSquareMetre + ' enemies a square metre, at most ' + B.crowdCap + '; damage is before the target\'s armour and resistances.',
      'Several abilities in one part: the best counts fully, the rest at ' + Math.round(B.restShare * 100) + '%.'];
    return out;
  }

  const api = { BASELINE, LOOT, measure, forKit, card };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonAbilityMeasures = api;
})(typeof window !== 'undefined' ? window : globalThis);
