// Pantheon engine: the game's VOID RELICS / REFINEMENT screen, worked out from the account and the catalogue
// (PantheonRelics, s57; Plan 36, seen in the running game on 2026-12-05: pantheon-notes/design/relics-in-game.md).
// Pure: no page.
//
// The game lists the relics the player owns as tiles ("x12", the relic's picture, "Meso V13 Relic"), one tile per
// relic and refinement. Era icons filter (ALL, Lith, Meso, Neo, Axi, Requiem), a menu sorts (NAME, REFINEMENT, OWNED),
// a search filters, and "COLLECTED 40/800  RADIANT 5/800" counts the relics owned at all and owned Radiant. A
// selected relic shows its six rewards (common, uncommon, rare), each with how many the player owns, and the four
// refinements with what each costs in Void Traces.
'use strict';

(function (global) {
  const ERAS = ['Lith', 'Meso', 'Neo', 'Axi', 'Requiem'];
  const REFINEMENTS = ['Intact', 'Exceptional', 'Flawless', 'Radiant'];
  // What refining to each costs in Void Traces (the game's REFINE button, and the wiki).
  const TRACES = { Intact: 0, Exceptional: 25, Flawless: 50, Radiant: 100 };
  // The chance of one reward of each rarity at each refinement, in percent (the wiki's Void Relic page; three commons,
  // two uncommons and one rare share 100%).
  const CHANCE = { Intact: { COMMON: 25.33, UNCOMMON: 11, RARE: 2 }, Exceptional: { COMMON: 23.33, UNCOMMON: 13, RARE: 4 },
    Flawless: { COMMON: 20, UNCOMMON: 17, RARE: 6 }, Radiant: { COMMON: 16.67, UNCOMMON: 20, RARE: 10 } };
  const SUFFIX = { Bronze: 'Intact', Silver: 'Exceptional', Gold: 'Flawless', Platinum: 'Radiant' };

  function refinementOf(id) { const m = /(Bronze|Silver|Gold|Platinum)$/.exec(String(id || '')); return m ? SUFFIX[m[1]] : 'Intact'; }
  function eraOf(name) { const m = /^(Lith|Meso|Neo|Axi|Requiem)\b/.exec(String(name || '')); return m ? m[1] : null; }
  // The relic itself, whatever its refinement: its id without the refinement's suffix.
  function baseOf(id) { return String(id || '').replace(/(Bronze|Silver|Gold|Platinum)$/, ''); }

  // tiles(account, opts) -> { tiles, collected, radiant, total, byEra }.
  //   account: PantheonAccount.buildAccount (resources: [{ type, name, count }]).
  //   opts: { row(id) -> catalogue row or null, relicIds: every relic id the game has (for the totals) }.
  function tiles(account, opts) {
    const o = opts || {}, row = o.row || (() => null);
    const list = [];
    for (const r of (account && account.resources) || []) {
      if (!(r.count > 0)) continue;
      const rr = row(r.type);
      if (!rr || rr.category !== 'Relic') continue;
      const name = String(rr.name || r.name || '').replace(/\s+(Intact|Exceptional|Flawless|Radiant)$/, '');
      list.push({ id: r.type, base: baseOf(r.type), name, era: eraOf(name), refinement: refinementOf(r.type), count: r.count,
        vaulted: !!(rr.entry && rr.entry.vaulted) });
    }
    const bases = new Set((o.relicIds || []).map(baseOf));
    // (s57) The game's COLLECTED and RADIANT counts follow the era filter (seen 2026-12-06): byEra[era] = { collected,
    // radiant, total }, the era of a relic the game has from its name.
    const byEra = {};
    for (const e of ERAS) byEra[e] = { collected: 0, radiant: 0, total: 0 };
    const eraOfBase = new Map();
    for (const id of o.relicIds || []) {
      const b = baseOf(id);
      if (eraOfBase.has(b)) continue;
      const rr = row(id), e = eraOf(String((rr && rr.name) || ''));
      eraOfBase.set(b, e);
      if (byEra[e]) byEra[e].total++;
    }
    for (const b of new Set(list.map(t => t.base))) { const e = eraOfBase.get(b) || (list.find(t => t.base === b) || {}).era; if (byEra[e]) byEra[e].collected++; }
    for (const b of new Set(list.filter(t => t.refinement === 'Radiant').map(t => t.base))) { const e = eraOfBase.get(b) || (list.find(t => t.base === b) || {}).era; if (byEra[e]) byEra[e].radiant++; }
    return { tiles: list, collected: new Set(list.map(t => t.base)).size, radiant: new Set(list.filter(t => t.refinement === 'Radiant').map(t => t.base)).size, total: bases.size, byEra };
  }

  // The tiles an era, a search and a sort show. v: { era: 'All' | one of ERAS, words, sort: 'owned' | 'name' |
  // 'refinement' }.
  function view(list, v) {
    const s = v || {}, words = String(s.words || '').toLowerCase().trim(), era = s.era || 'All';
    const shown = (list || []).filter(t => (era === 'All' || t.era === era) && (!words || t.name.toLowerCase().includes(words)));
    const byName = (a, b) => a.name.localeCompare(b.name) || REFINEMENTS.indexOf(a.refinement) - REFINEMENTS.indexOf(b.refinement);
    const sort = s.sort || 'owned';
    if (sort === 'name') shown.sort(byName);
    else if (sort === 'refinement') shown.sort((a, b) => REFINEMENTS.indexOf(b.refinement) - REFINEMENTS.indexOf(a.refinement) || byName(a, b));
    else shown.sort((a, b) => b.count - a.count || byName(a, b));
    return shown;
  }

  // A relic's six rewards with their rarity, their chance at a refinement, and how many the player owns.
  // opts: { row(id), owned(id) -> count }.
  function rewards(relicRow, refinement, opts) {
    const o = opts || {}, row = o.row || (() => null), owned = o.owned || (() => 0);
    const order = { COMMON: 0, UNCOMMON: 1, RARE: 2 };
    const list = (relicRow && relicRow.entry && Array.isArray(relicRow.entry.relicRewards) ? relicRow.entry.relicRewards : []).filter(r => r && r.rewardName);
    const chance = CHANCE[refinement] || CHANCE.Intact;
    return list.map(r => {
      const rarity = String(r.rarity || 'COMMON').toUpperCase(), rr = row(r.rewardName) || {};
      const id = rr.id || r.rewardName;
      return { id, name: String(rr.name || r.rewardName.split('/').pop()), rarity, chance: chance[rarity] || 0, count: Number(r.itemCount) || 1,
        owned: owned(id) || owned(r.rewardName) || 0, ducats: rr.entry && Number(rr.entry.primeSellingPrice) || 0 };
    }).sort((a, b) => order[a.rarity] - order[b.rarity] || a.name.localeCompare(b.name));
  }

  // The most Void Traces the player can hold: 100 + 50 per Mastery Rank (the wiki's Void Traces page).
  function traceCap(mr) { return 100 + 50 * Math.max(0, Number(mr) || 0); }

  const api = { ERAS, REFINEMENTS, TRACES, CHANCE, refinementOf, eraOf, baseOf, tiles, view, rewards, traceCap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonRelics = api;
})(typeof window !== 'undefined' ? window : globalThis);
