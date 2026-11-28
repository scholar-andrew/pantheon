// Pantheon engine: the Operator's Amp (session s52, the large gaps). Pure functions.
// An Amp is a prism (its main fire), a scaffold (its alt fire) and a brace. The numbers are each part's own attacks
// as the WARFRAME Wiki lists them (app/data/wiki/abilities.json "amps", from Module:Weapons/data/modular: damage by
// type, critical chance and multiplier, status chance, fire rate, multishot). A whole Amp (the Mote Amp, the
// Sirocco) is one entry with its attacks.
// What is NOT here, and so not counted: braces (the table has none), Amp arcanes (Virtuos, Eternal), Operator
// arcanes (Magus, Emergence), Focus (Void Strike and the rest) and the enemy. An Amp takes no mods.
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
  function part(amps, name) {
    const p = amps && name ? amps[name] : null;
    if (!p || !Array.isArray(p.attacks)) return null;
    return { name, part: p.part || 'whole', id: p.id || '', attacks: p.attacks.map(attack), energy: p.energy == null ? null : Number(p.energy), rechargeDelay: p.rechargeDelay == null ? null : Number(p.rechargeDelay),
      rechargeRate: p.rechargeRate == null ? null : Number(p.rechargeRate), trigger: p.trigger || '' };
  }
  // An Amp from a prism and a scaffold (either may be left out), or a whole Amp by name.
  // Returns { main (the prism's part or the whole Amp), alt (the scaffold's part), best: the attack with the most damage a second }.
  function build(amps, pick) {
    const o = pick || {}, whole = o.whole ? part(amps, o.whole) : null;
    const main = whole || part(amps, o.prism), alt = whole ? null : part(amps, o.scaffold);
    const all = [].concat(main ? main.attacks : [], alt ? alt.attacks : []);
    const best = all.slice().sort((a, b) => b.dps - a.dps)[0] || null;
    return { main, alt, best, whole: !!whole };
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

  const api = { attack, parts, part, build, fromOwned, arcanes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonAmp = api;
})(typeof window !== 'undefined' ? window : globalThis);
