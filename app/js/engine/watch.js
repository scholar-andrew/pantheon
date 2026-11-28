// Pantheon engine: the background watch (R143). Pure functions shared by the Kairos page and the helper.
// The helper runs this file, with gamedata.js, drops.js, account.js, goals.js and kairos.js, in Windows' own
// JavaScript engine (chakra.dll, helper/PantheonJs.cs), so phone alerts go out by the same rules while the page is
// closed. Those six files must keep to the syntax that engine reads: no `??`, no `?.`, no `{ ...object }`, and no
// bare `globalThis` (the helper defines it first). The helper's checks load them there to catch a slip.
'use strict';

(function (global) {
  function plainId(id) { return String(id || '').replace('/Lotus/StoreItems/', '/Lotus/'); }
  // A catalogue row by game id, with or without the /StoreItems/ part.
  function rowOf(byId, id) {
    if (!byId) return null;
    const plain = plainId(id);
    return byId.get(id) || byId.get(plain) || byId.get(plain.replace('/Lotus/', '/Lotus/StoreItems/')) || null;
  }
  function itemName(byId, id) {
    const row = rowOf(byId, id);
    return row ? row.name : String(id).split('/').pop().replace(/([a-z])([A-Z])/g, '$1 $2');
  }
  // What a relic can hold (game ids), from the game data: Varzia's relics are matched by what is inside them.
  function relicRewards(byId, id) {
    const row = rowOf(byId, id);
    return row && row.entry && Array.isArray(row.entry.relicRewards) ? row.entry.relicRewards.map(r => r.rewardName).filter(Boolean) : [];
  }
  // Node code -> "Name (Planet)" from ExportRegions.
  function nodeNames(regions) {
    const out = {};
    for (const r of regions || []) if (r && r.uniqueName && r.name) out[r.uniqueName] = r.name + (r.systemName ? ' (' + r.systemName + ')' : '');
    return out;
  }

  // The things the active goals still need, and the goals' own things: what Kairos looks for in the world.
  // ctx: { recipes (ExportRecipes' list), byId (catalogue row by id), account (PantheonAccount.buildAccount or
  // null: then nothing counts as owned), dropIndex (PantheonDrops.buildDropIndex or null) }.
  // Returns [{ id, name, goal, count? }].
  function wanted(goals, ctx) {
    const c = ctx || {};
    if (!goals || !c.recipes || !c.byId) return [];
    const index = global.PantheonGoals.recipeIndex(c.recipes);
    const active = goals.filter(g => !g.done);
    const gathered = id => {
      const row = c.byId.get(id);
      return !!(row && row.category === 'Resource' && c.dropIndex && global.PantheonDrops.sourcesFor(c.dropIndex, row.name).length);
    };
    const plan = global.PantheonGoals.plan(active, index, c.account || null, { gathered });
    const out = plan.missing.map(m => ({ id: m.id, name: itemName(c.byId, m.id), goal: false, count: m.count }));
    for (const g of plan.goals) if (!g.done && !g.coming && g.goal && g.goal.item) out.push({ id: g.goal.item, name: itemName(c.byId, g.goal.item), goal: true });
    return out;
  }

  // The helper's side: everything the watch needs, worked out from the stored files in one go.
  // input: { files (export key -> parsed export file, as the page loads them), drops (WFCD drops or null),
  // inventory (the current account's stored inventory or null), goals (the saved goals) }.
  // Returns { wanted, relics: { relic id -> { name, rewards } } (only relics that can hold a wanted thing), nodes }.
  function watchList(input) {
    const i = input || {};
    const files = i.files || {};
    const catalogue = global.PantheonGameData.buildCatalogue(files);
    const byId = new Map(catalogue.map(r => [r.id, r]));
    const dropIndex = i.drops ? global.PantheonDrops.buildDropIndex(i.drops) : null;
    const account = i.inventory ? global.PantheonAccount.buildAccount(i.inventory, catalogue) : null;
    const recipes = files.ExportRecipes && files.ExportRecipes.ExportRecipes;
    const list = wanted(i.goals || [], { recipes, byId, account, dropIndex });
    const keys = new Set(list.map(x => plainId(x.id)));
    const relics = {};
    if (keys.size) {
      for (const r of catalogue) {
        if (!r.entry || !Array.isArray(r.entry.relicRewards)) continue;
        const inside = r.entry.relicRewards.map(x => x.rewardName).filter(Boolean);
        if (inside.some(x => keys.has(plainId(x)))) relics[plainId(r.id)] = { name: r.name, rewards: inside };
      }
    }
    const regions = files.ExportRegions && files.ExportRegions.ExportRegions;
    return { wanted: list, relics, nodes: nodeNames(regions), account: account ? true : false };
  }

  // The world matched against a watch list (watchList's shape): PantheonKairos.alerts with the list's lookups.
  function found(world, list, now) {
    const l = list || {};
    if (!world) return [];
    const relic = id => (l.relics || {})[plainId(id)] || null;
    return global.PantheonKairos.alerts(world, l.wanted || [], now, {
      nodeName: code => (l.nodes || {})[code] || '',
      itemName: id => { const r = relic(id); return r ? r.name : ''; },
      relicRewards: id => { const r = relic(id); return r ? r.rewards : []; }
    });
  }

  function when(ms) { return new Date(ms).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  // Kairos's matches as phone lines: { key, text }. The key names the thing and its end, so each goes out once.
  function phoneLines(foundList, whenText) {
    const w = whenText || when;
    return (foundList || []).map(a => ({
      key: (a.kind + ':' + (a.id || 'all') + ':' + (a.to || 0)).replace(/[^A-Za-z0-9:_/.-]/g, '_').slice(0, 300),
      text: (a.text + (a.to ? '. Ends ' + w(a.to) + '.' : '.')).slice(0, 300)
    }));
  }

  const api = { plainId, rowOf, itemName, relicRewards, nodeNames, wanted, watchList, found, when, phoneLines };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonWatch = api;
})(typeof window !== 'undefined' ? window : globalThis);
