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
  function part(amps, name, brace) {
    const p = amps && name ? amps[name] : null;
    if (!p || !Array.isArray(p.attacks)) return null;
    const b = (p.part === 'prism' || p.part === 'scaffold') && brace ? braceOf(brace) : null, plus = (v, k) => (v == null ? null : Math.max(0, Number(v) + ((b && b[k]) || 0)));
    const raised = a => (b && (b.critChance || b.statusChance) && a && a.shotType !== 'AoE' ? Object.assign({}, a, { critChance: (Number(a.critChance) || 0) + (b.critChance || 0), statusChance: (Number(a.statusChance) || 0) + (b.statusChance || 0) }) : a);
    return { name, part: p.part || 'whole', id: p.id || '', attacks: p.attacks.map(a => attack(raised(a))), energy: plus(p.energy, 'energy'), rechargeDelay: plus(p.rechargeDelay, 'rechargeDelay'),
      rechargeRate: plus(p.rechargeRate, 'rechargeRate'), trigger: p.trigger || '' };
  }
  // An Amp from a prism and a scaffold (either may be left out), or a whole Amp by name.
  // Returns { main (the prism's part or the whole Amp), alt (the scaffold's part), best: the attack with the most damage a second }.
  function build(amps, pick) {
    const o = pick || {}, whole = o.whole ? part(amps, o.whole) : null;
    const main = whole || part(amps, o.prism, o.brace), alt = whole ? null : part(amps, o.scaffold, o.brace);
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

  const api = { attack, parts, part, build, fromOwned, arcanes, braces };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonAmp = api;
})(typeof window !== 'undefined' ? window : globalThis);
