// Pantheon engine: the Operator's Amp (session s52, the large gaps). Pure functions.
// An Amp is a prism (its main fire), a scaffold (its alt fire) and a brace. The numbers are each part's own attacks
// as the WARFRAME Wiki lists them (app/data/wiki/abilities.json "amps", from Module:Weapons/data/modular: damage by
// type, critical chance and multiplier, status chance, fire rate, multishot). A whole Amp (the Mote Amp, the
// Sirocco) is one entry with its attacks.
// (s54) The brace is counted: what each of the seven gives is in BRACES below (the wiki's Amp page), checked on five
// Amps in the game, 2026-11-30.
// What is NOT here, and so not counted: Amp arcanes (Virtuos, Eternal), Operator arcanes (Magus, Emergence), Focus
// (Void Strike and the rest) and the enemy. An Amp takes no mods.
'use strict';

(function (global) {
  // One attack worked out: the hit (every type added, times multishot), the average hit with critical hits counted
  // (hit x (1 + chance x (multiplier - 1))), and that times the fire rate as damage a second while it fires.
  function attack(a) {
    const types = Object.entries((a && a.damage) || {}).map(([type, value]) => ({ type, value: Number(value) || 0 })).filter(t => t.value > 0);
    const per = types.reduce((n, t) => n + t.value, 0), multishot = Number(a && a.multishot) > 0 ? Number(a.multishot) : 1;
    const cc = Number(a && a.critChance) || 0, cm = Number(a && a.critMultiplier) || 1, rate = Number(a && a.fireRate) || 0;
    const hit = per * multishot, average = hit * (1 + cc * (cm - 1));
    return { name: (a && a.name) || 'Attack', types, perShot: per, multishot, hit, critChance: cc, critMultiplier: cm, statusChance: Number(a && a.statusChance) || 0, fireRate: rate, average, dps: average * rate,
      area: (a && a.shotType) === 'AoE', shotType: (a && a.shotType) || '' };
  }
  // (s54) What a brace gives the Amp (the wiki's Amp page). Energy and recharge go to the whole Amp. Critical and
  // status chance are added, as points, to the attacks that are not an explosion: in the game a Klamora Prism with a
  // Certus Brace lists 58% critical chance (its own 38%) and a Klebrik Scaffold with a Lohrin Brace 28% and 26% (16%
  // and 14%), while a Propa Scaffold's explosion keeps its 30% under a Certus Brace and a Granmu Prism's its 26% and
  // 12% under a Lohrin Brace. A Clapkra Brace: 140 energy; an Anspatha Brace: 120 energy and 45 a second.
  const BRACES = {
    'Clapkra Brace': { energy: 40 }, 'Juttni Brace': { rechargeDelay: -1 }, 'Lohrin Brace': { critChance: 0.12, statusChance: 0.12 },
    'Anspatha Brace': { energy: 20, rechargeRate: 15 }, 'Suo Brace': { energy: 100, rechargeDelay: 2 }, 'Plaga Brace': { energy: -20, rechargeDelay: -1.5 },
    'Certus Brace': { critChance: 0.2 }
  };
  const braceOf = name => BRACES[name] || BRACES[String(name || '').replace(/ Brace$/, '') + ' Brace'] || null;
  // The braces by name with what each gives in words: [{ name, words }].
  function braces() {
    const sign = (v, unit) => (v > 0 ? '+' : '\u2212') + Math.abs(v) + unit;
    return Object.keys(BRACES).sort().map(name => { const b = BRACES[name], w = [];
      if (b.energy) w.push(sign(b.energy, ' energy')); if (b.rechargeRate) w.push(sign(b.rechargeRate, ' energy a second')); if (b.rechargeDelay) w.push(sign(b.rechargeDelay, ' s before it recharges'));
      if (b.critChance) w.push(sign(Math.round(b.critChance * 100), '% critical chance')); if (b.statusChance) w.push(sign(Math.round(b.statusChance * 100), '% status chance'));
      return { name, words: w.join(', ') }; });
  }
  // The parts by kind, names in order: { prisms, scaffolds, whole }.
  function parts(amps) {
    const out = { prisms: [], scaffolds: [], whole: [] };
    for (const [name, p] of Object.entries(amps || {})) {
      if (!p || !Array.isArray(p.attacks)) continue;
      (p.part === 'prism' ? out.prisms : p.part === 'scaffold' ? out.scaffolds : out.whole).push(name);
    }
    for (const k of Object.keys(out)) out[k].sort((a, b) => a.localeCompare(b));
    return out;
  }
  // One part's numbers: { name, part, attacks: [attack()], energy, rechargeDelay, rechargeRate, trigger } or null.
  // brace (optional): a brace's name; what it gives is added (a whole Amp has no brace).
  // sum (optional, s54): what the Tektolyst Artifact's mods and the Focus ways add up to (operatorSum): shares of one.
  // Read on the artifact's upgrade screen in the game, 2026-11-30: Amp damage is its own times one plus the percents
  // added together (600 with +60% and five schools' +50%: 1,410 beside 750 with none); critical chance is multiplied
  // after the brace (58% x 1.6 = 92.8%; an explosion's 30% x 1.6 = 48%); critical damage is multiplied (2.4 x 1.1).
  // Status chance, multishot, fire rate, energy and recharge are taken the same way and were not read in the game.
  function part(amps, name, brace, sum) {
    const p = amps && name ? amps[name] : null;
    if (!p || !Array.isArray(p.attacks)) return null;
    const b = (p.part === 'prism' || p.part === 'scaffold') && brace ? braceOf(brace) : null, s = sum || {}, of = k => Number(s[k]) || 0;
    const plus = (v, k, pct) => (v == null ? null : Math.max(0, (Number(v) + ((b && b[k]) || 0)) * (1 + (pct ? of(pct) : 0))));
    const raised = a => (b && (b.critChance || b.statusChance) && a && a.shotType !== 'AoE' ? Object.assign({}, a, { critChance: (Number(a.critChance) || 0) + (b.critChance || 0), statusChance: (Number(a.statusChance) || 0) + (b.statusChance || 0) }) : a);
    const tuned = a => { if (!sum || !a) return a; const dmg = {}; for (const [t, v] of Object.entries(a.damage || {})) dmg[t] = (Number(v) || 0) * (1 + of('ampDamage'));
      return Object.assign({}, a, { damage: dmg, critChance: (Number(a.critChance) || 0) * (1 + of('ampCrit')), critMultiplier: (Number(a.critMultiplier) || 1) * (1 + of('ampCritDamage')),
        statusChance: (Number(a.statusChance) || 0) * (1 + of('ampStatus')), multishot: (Number(a.multishot) > 0 ? Number(a.multishot) : 1) * (1 + of('ampMultishot')), fireRate: (Number(a.fireRate) || 0) * (1 + of('ampFireRate')) }); };
    return { name, part: p.part || 'whole', id: p.id || '', attacks: p.attacks.map(a => attack(tuned(raised(a)))), energy: plus(p.energy, 'energy', 'ampEnergy'), rechargeDelay: plus(p.rechargeDelay, 'rechargeDelay'),
      rechargeRate: plus(p.rechargeRate, 'rechargeRate', 'ampRegen'), trigger: p.trigger || '' };
  }

  // ---- (s54) The Tektolyst Artifact's mods and the Focus ways ----
  // An artifact (one a Focus school: the Thara is Madurai's) takes five mods and one arcane. Its mods take no
  // capacity and act on the Amp and the Operator. Each mod belongs to a school, which the game shows on its card and
  // the game data does not have: SCHOOL_OF is the wiki's Antique Mods page. A mod may say "for each Mod from a unique
  // School" (how many different schools the five mods come from, its own counted: five schools gave +50% on a +10%
  // line in the game) or "for each <school> School Mod" (how many of the fitted mods are of that school).
  const SCHOOLS = ['Madurai', 'Vazarin', 'Naramon', 'Unairu', 'Zenurik'];
  const SCHOOL_OF = {
    'Ubri-Kaneph': 'Madurai', 'Sil-Tabol': 'Madurai', 'Hayan-Dabor': 'Madurai', 'Vikla-Safor': 'Madurai',
    'Metem-Erun': 'Naramon', 'Omn-Evi': 'Naramon', 'Evir-Ti': 'Naramon', 'Hok-Kaal': 'Naramon',
    'Empazu-Shol': 'Zenurik', 'Vik-Anam': 'Zenurik', 'Esti Vel-Ikha': 'Zenurik', 'Sey-Taph': 'Zenurik',
    'Metem-Hakh': 'Vazarin', 'Da-Ren': 'Vazarin', 'Lorun-Tash': 'Vazarin', 'Yar Dal': 'Vazarin',
    'Lashta-Vak': 'Unairu', 'Kaal-zidi': 'Unairu', 'Talsek-An': 'Unairu', 'Ulashta-Shol': 'Unairu'
  };
  // The artifact's five arcanes at their top rank (the wiki's arcane table; the game data does not list them). Each
  // waits on something in a mission, so none is in the numbers.
  const ARTIFACT_ARCANES = {
    'Zid-An Asheir': '6% status chance for all Warframe weapons for each enemy hit with Tauron Strike, up to 300%, for 30s. +18% Tauron Strike Initial Charge.',
    'Zid-An Haras': '48% Warframe ammo efficiency for 30s after a Tauron Strike. +18% Amp ammo efficiency.',
    'Zid-An Osbok': 'Void Sling strips 30% of enemy Overguard. When Overguard is stripped: +3.0x Amp critical damage for 15s.',
    'Zid-An Sek-Eel': 'Invisible for 30s after a Tauron Strike. +9% Tauron Strike charge rate.',
    'Zid-An Uskos': 'On an Operator or Tauron Strike kill: 2.4% Heat damage on the secondary weapon for the mission, up to 250%.'
  };
  // Which arcane a game id is (the wiki's arcane table gives each one's id; the tail is enough).
  const ARTIFACT_ARCANE_ID = { StatusChanceOnUltimateHit: 'Zid-An Asheir', AmmoEfficencyDuringUltimate: 'Zid-An Haras', VoidSlingsOverguardStrip: 'Zid-An Osbok', UltimateInvisibilty: 'Zid-An Sek-Eel', HeatStatusProcOnUltimateKill: 'Zid-An Uskos' };
  // One of the account's artifact configs as the Operator tab holds it. gear: the account's summary.operator;
  // list: artifactMods(); school: whose artifact; config (optional): which config, else the one that school's
  // loadout uses, else its first. Returns { school, config, artifactMods: [five names], artifactArcane, ranks:
  // { name: rank } }, or null when the account has no fitted config for that school.
  function artifactFromAccount(gear, list, school, config) {
    const a = ((gear && gear.artifacts) || []).find(x => x && x.school === school);
    if (!a || !(a.configs || []).length) return null;
    const want = config != null ? config : (gear.artifactConfig || {})[school];
    const c = a.configs.find(x => x.config === want) || (config != null ? null : a.configs[0]);
    if (!c) return null;
    const byId = new Map((list || []).map(x => [x.id, x])), ranks = {}, names = [];
    for (const s of c.mods || []) { const m = s && byId.get(s.type); if (m && !names.includes(m.name)) { names.push(m.name); ranks[m.name] = Math.max(0, Math.min(m.maxRank, Number(s.rank) || 0)); } }
    while (names.length < 5) names.push('');
    return { school, config: c.config, artifactMods: names.slice(0, 5), artifactArcane: (c.arcane && ARTIFACT_ARCANE_ID[String(c.arcane.type).split('/').pop()]) || '', ranks };
  }
  // The rank you hold a mod at: the highest among the account's artifact configs, else its top rank.
  function artifactRank(gear, mod) {
    let best = -1;
    for (const a of (gear && gear.artifacts) || []) for (const c of a.configs || []) for (const s of c.mods || []) if (s && s.type === mod.id) best = Math.max(best, Number(s.rank) || 0);
    return best < 0 ? mod.maxRank : Math.min(mod.maxRank, best);
  }
  // The Operator's own numbers with nothing fitted (the artifact's upgrade screen with an empty config, 2026-11-30).
  const OPERATOR_BASE = { health: 350, shields: 350, armor: 75, sprint: 1 };
  const plainLine = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const N = '(\\d+(?:\\.\\d+)?)';
  // A mod's or a way's line that Pantheon can count: [pattern, the sums it feeds, 'pct' (a share) or 'flat'].
  const LINES = [
    [new RegExp('^\\+' + N + '% Damage to Amps'), ['ampDamage'], 'pct'], [new RegExp('^\\+' + N + '% Amp Status Chance'), ['ampStatus'], 'pct'],
    [new RegExp('^\\+' + N + '% Amp Multishot'), ['ampMultishot'], 'pct'], [new RegExp('^\\+' + N + '% Amp Fire Rate'), ['ampFireRate'], 'pct'],
    [new RegExp('^\\+' + N + '% Amp Critical Chance'), ['ampCrit'], 'pct'], [new RegExp('^\\+' + N + '% Maximum Amp Energy'), ['ampEnergy'], 'pct'],
    [new RegExp('^\\+' + N + '% Operator Health & Shields'), ['opHealth', 'opShields'], 'pct'], [new RegExp('^\\+' + N + ' Operator Health$'), ['opHealthFlat'], 'flat'],
    [new RegExp('^\\+' + N + ' Operator Shields'), ['opShieldsFlat'], 'flat'], [new RegExp('^\\+' + N + ' Operator Armor'), ['opArmorFlat'], 'flat'],
    [new RegExp('^\\+' + N + '% Tauron Strike Initial Charge'), ['initialCharge'], 'pct'], [new RegExp('^Increase Operator Sprint Speed by \\+' + N + '%'), ['opSprint'], 'pct'],
    // Focus ways, in the game data's words.
    [new RegExp('^Physical Damage and Operator Damage increased by ' + N + '%'), ['ampDamage'], 'pct'], [new RegExp('^Increase Energy for Amps and Void Beam by ' + N + '%'), ['ampEnergy'], 'pct'],
    [new RegExp('^Increase Energy Regeneration Rate for Amps and Void Beam by ' + N + '%'), ['ampRegen'], 'pct'], [new RegExp('^Increases Operator Health and Armor by ' + N + '%'), ['opHealth', 'opArmor'], 'pct'],
    [new RegExp('^Increases Operator Armor by ' + N + '%'), ['opArmor'], 'pct'], [new RegExp('^Increases Armor for Warframe and Operator by ' + N), ['opArmorFlat'], 'flat'],
    [new RegExp('^Increases Operator Movement Speed by ' + N + '%'), ['opSprint'], 'pct']
  ];
  const EACH_UNIQUE = new RegExp('^\\+' + N + '(%|m)? bonus for each Mod from a unique School'), EACH_SCHOOL = new RegExp('^\\+' + N + ' bonus for each (\\w+) School Mod');
  const EACH_NAMED = [[new RegExp('^\\+' + N + '% Amp Critical Damage for each (\\w+) School Mod'), 'ampCritDamage'], [new RegExp('^\\+' + N + '% Amp Energy Regen Rate for each (\\w+) School Mod'), 'ampRegen']];
  const levelLines = (rec, rank) => { const ls = (rec && rec.levelStats) || []; if (!ls.length) return []; const i = Math.max(0, Math.min(ls.length - 1, Math.round(Number(rank) || 0))); return ((ls[i] && ls[i].stats) || []).map(plainLine).filter(Boolean); };
  // The artifact's mods and the Focus ways added up.
  // mods: [{ mod (its game data record: name, levelStats), rank }] (the fitted ones; empty slots left out).
  // ways: [{ name, school, lines: [its words at the unlocked rank] }] (the Focus ways that are on: focusWays()).
  // Returns { sum (shares of one, and the flat amounts), unique (how many schools the mods are from),
  //   counted: [{ from, words, what }] (each line that is in the numbers, with what it came to),
  //   words: [{ from, words }] (the lines that are not: they wait on something, or act on what has no number here) }.
  function operatorSum(mods, ways) {
    const sum = {}, counted = [], words = [], fitted = (mods || []).filter(s => s && s.mod && s.mod.name);
    const schools = fitted.map(s => SCHOOL_OF[s.mod.name] || ''), unique = new Set(schools.filter(Boolean)).size, count = sc => schools.filter(x => x === sc).length;
    const add = (keys, amount, kind) => { for (const k of keys) sum[k] = (sum[k] || 0) + (kind === 'pct' ? amount / 100 : amount); };
    const said = (v, kind) => '+' + (Math.round(v * 100) / 100) + (kind === 'pct' ? '%' : '');
    const read = (from, lines, isMod) => {
      let last = null;
      for (const line of lines) {
        const hit = LINES.find(l => l[0].test(line));
        if (hit) { const v = Number(hit[0].exec(line)[1]); add(hit[1], v, hit[2]); last = hit; counted.push({ from, words: line, what: said(v, hit[2]) }); continue; }
        let m = isMod && last ? EACH_UNIQUE.exec(line) : null;
        if (m) { const v = Number(m[1]) * unique; add(last[1], v, last[2]); counted.push({ from, words: line, what: said(v, last[2]) + ' (' + unique + (unique === 1 ? ' school' : ' schools') + ')' }); continue; }
        m = isMod && last ? EACH_SCHOOL.exec(line) : null;
        if (m) { const n = count(m[2]), v = Number(m[1]) * n; add(last[1], v, last[2]); counted.push({ from, words: line, what: said(v, last[2]) + ' (' + n + ' ' + m[2] + ')' }); continue; }
        const named = isMod ? EACH_NAMED.find(e => e[0].test(line)) : null;
        if (named) { m = named[0].exec(line); const n = count(m[2]), v = Number(m[1]) * n; add([named[1]], v, 'pct'); counted.push({ from, words: line, what: said(v, 'pct') + ' (' + n + ' ' + m[2] + ')' }); continue; }
        words.push({ from, words: line });
      }
    };
    for (const s of fitted) read(s.mod.name, levelLines(s.mod, s.rank), true);
    for (const w of ways || []) if (w && w.name) read(w.name, (w.lines || []).map(plainLine).filter(Boolean), false);
    return { sum, unique, counted, words };
  }
  // The Operator's own numbers under a sum: each is its own figure times one plus the percents, plus the flat amounts
  // (350 health with +30% and five schools' +75%: 717 in the game; the flat amounts' place was not read in the game).
  function operatorStats(sum) {
    const s = sum || {}, of = k => Number(s[k]) || 0;
    return { health: OPERATOR_BASE.health * (1 + of('opHealth')) + of('opHealthFlat'), shields: OPERATOR_BASE.shields * (1 + of('opShields')) + of('opShieldsFlat'),
      armor: OPERATOR_BASE.armor * (1 + of('opArmor')) + of('opArmorFlat'), sprint: OPERATOR_BASE.sprint * (1 + of('opSprint')), initialCharge: of('initialCharge') };
  }
  // The Focus ways that are on. table: the game data's Focus list (ExportFocusUpgrades: uniqueName, name, polarity,
  // levelStats); unlocked: the account's [{ id, level, universal }]; school: the school that is active.
  // A way is on when it is unlocked and either its school is the active one or it is a waybound made universal.
  // Returns [{ id, name, school, universal, level, lines }], the active school's first.
  const POLARITY_SCHOOL = { AP_ATTACK: 'Madurai', AP_DEFENSE: 'Vazarin', AP_TACTIC: 'Naramon', AP_POWER: 'Zenurik', AP_WARD: 'Unairu' };
  function focusWays(table, unlocked, school) {
    const byId = new Map((table || []).filter(r => r && r.uniqueName).map(r => [r.uniqueName, r])), out = [];
    for (const u of unlocked || []) {
      const rec = u && byId.get(u.id);
      if (!rec || !rec.name) continue;
      const sc = POLARITY_SCHOOL[rec.polarity] || '';
      if (!u.universal && sc !== school) continue;
      out.push({ id: rec.uniqueName, name: rec.name, school: sc, universal: !!u.universal, level: Number(u.level) || 0, lines: levelLines(rec, u.level) });
    }
    return out.sort((a, b) => (a.school === school ? 0 : 1) - (b.school === school ? 0 : 1) || a.school.localeCompare(b.school) || a.name.localeCompare(b.name));
  }
  // The artifact's mods as the game data lists them, by name with their school: [{ id, name, school, maxRank, record }].
  function artifactMods(upgrades) {
    return (upgrades || []).filter(m => m && m.name && SCHOOL_OF[m.name] && String(m.uniqueName || '').indexOf('/Mods/Antiques/') >= 0)
      .map(m => ({ id: m.uniqueName, name: m.name, school: SCHOOL_OF[m.name], maxRank: Math.max(0, ((m.levelStats || []).length || 1) - 1), record: m })).sort((a, b) => a.school.localeCompare(b.school) || a.name.localeCompare(b.name));
  }
  // An Amp from a prism and a scaffold (either may be left out), or a whole Amp by name.
  // Returns { main (the prism's part or the whole Amp), alt (the scaffold's part), best: the attack with the most damage a second }.
  function build(amps, pick) {
    const o = pick || {}, whole = o.whole ? part(amps, o.whole) : null;
    // o.sum (s54): the artifact's mods and Focus ways added up (operatorSum().sum); it acts on a whole Amp too.
    const whole2 = whole && o.sum ? part(amps, o.whole, '', o.sum) : whole;
    const main = whole2 || part(amps, o.prism, o.brace, o.sum), alt = whole ? null : part(amps, o.scaffold, o.brace, o.sum);
    const all = [].concat(main ? main.attacks : [], alt ? alt.attacks : []);
    const best = all.slice().sort((a, b) => b.dps - a.dps)[0] || null;
    return { main, alt, best, whole: !!whole, brace: !whole && braceOf(o.brace) ? String(o.brace) : '' };
  }
  // The parts of one of the account's Amps (its part names as the game data has them) matched to the table:
  // { prism, scaffold, brace (the name, shown only), whole }.
  function fromOwned(amps, names, itemName) {
    const out = { prism: '', scaffold: '', brace: '', whole: '' };
    const table = Object.keys(amps || {});
    for (const n of names || []) {
      const s = String(n || '');
      const hit = table.find(t => t === s || t === s + ' Prism' || t === s + ' Scaffold' || s === t.replace(/ (Prism|Scaffold)$/, ''));
      if (hit && amps[hit].part === 'prism') out.prism = hit; else if (hit && amps[hit].part === 'scaffold') out.scaffold = hit;
      else if (/Brace/i.test(s)) out.brace = s;
    }
    if (!out.prism && !out.scaffold && itemName && amps && amps[itemName] && amps[itemName].part !== 'prism' && amps[itemName].part !== 'scaffold') out.whole = itemName;
    return out;
  }
  // The arcanes of one kind ('Amp' or 'Operator'), by name: [{ name, maxRank, rarity, description, id }].
  function arcanes(table, type) {
    return Object.entries(table || {}).filter(([, a]) => a && a.type === type).map(([name, a]) => ({ name, maxRank: a.maxRank == null ? null : Number(a.maxRank), rarity: a.rarity || '', description: a.description || '', id: a.id || '' }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  const api = { attack, parts, part, build, fromOwned, arcanes, braces, operatorSum, operatorStats, focusWays, artifactMods, artifactFromAccount, artifactRank, SCHOOLS, SCHOOL_OF, ARTIFACT_ARCANES, ARTIFACT_ARCANE_ID, OPERATOR_BASE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonAmp = api;
})(typeof window !== 'undefined' ? window : globalThis);
