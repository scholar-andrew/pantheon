// Pantheon: trades with players, item by item matched to the game's own ids (2026-12-12, owner: "add item ids to
// trades like AlecaFrame"). The game's log names traded items in words ("Ash Prime Systems Blueprint", "Lith A1 Relic",
// "Sensate Strike" with its rank read off); AlecaFrame matches those words to the game's unique names. Here they are
// matched against Pantheon's catalogue (rows { id, name, category, file }) by name, case ignored:
//  - rows from the wiki's enemy lists (an enemy "Kuva" beside the resource) are not items;
//  - a relic's plain name is its intact copy; "(Exceptional)", "(Flawless)" or "(Radiant)" after it names the refined one;
//  - when several items still share the name, the one from the game's tradeable kinds (mods, arcanes, relics,
//    blueprints, parts and resources) is taken if it is alone; otherwise the item stays unmatched (type null), as does a
//    riven (its name is the weapon and a rolled word) or anything the catalogue does not have.
'use strict';
(function (root) {
  const TRADEABLE_FILES = ['ExportUpgrades', 'ExportRelicArcane', 'ExportRecipes', 'ExportResources'];
  const REFINED = { exceptional: 'Silver', flawless: 'Gold', radiant: 'Platinum' };

  // name (lower case) -> rows; built once for a catalogue.
  function index(catalogue) {
    const by = new Map();
    for (const r of catalogue || []) {
      if (!r || !r.id || !r.name || r.file === 'wiki' || /^Enemy\b/.test(String(r.category || ''))) continue;
      const k = String(r.name).toLowerCase();
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(r);
    }
    return by;
  }

  // The game id for a traded item's name, or null.
  function identify(name, by) {
    if (!name || !by) return null;
    let n = String(name).trim(), refined = null;
    const rm = /^(.*\bRelic)\s*\((exceptional|flawless|radiant|intact)\)$/i.exec(n);
    if (rm) { n = rm[1]; refined = REFINED[rm[2].toLowerCase()] || null; }
    let rows = by.get(n.toLowerCase()) || [];
    if (rows.length > 1 && rows.every(r => r.category === 'Relic')) {
      const want = refined || 'Bronze';
      rows = rows.filter(r => new RegExp(want + '$').test(r.id));
    }
    if (rows.length > 1) {
      const kinds = rows.filter(r => TRADEABLE_FILES.includes(r.file));
      if (kinds.length === 1) rows = kinds;
    }
    return rows.length === 1 ? rows[0].id : null;
  }

  // The trades with each item's `type` set (a copy; the trades given are not changed).
  function withTypes(trades, catalogue) {
    const by = index(catalogue);
    const side = items => (items || []).map(i => Object.assign({}, i, { type: identify(i.name, by) }));
    return (trades || []).map(t => Object.assign({}, t, { gave: side(t.gave), got: side(t.got) }));
  }

  const api = { index, identify, withTypes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PantheonTrades = api;
})(typeof window !== 'undefined' ? window : globalThis);
