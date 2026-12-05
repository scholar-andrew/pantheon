// Pantheon engine: what the game's Nightwave, Helminth and Archon Shard screens show, worked out from the account
// and Pantheon's tables (PantheonScreens, s57; Plan 36, seen in the running game on 2026-12-05: pantheon-notes/design/
// nightwave-in-game.md, helminth-in-game.md, shards-in-game.md). Pure: no page.
'use strict';

(function (global) {
  const PER_RANK = 10000;   // Nightwave: every rank (and every prestige rank) takes 10,000 standing

  // The Nightwave season the account is in: the world state's tag when it has one, else the account's season with the
  // most standing among those Pantheon's season table knows. nw: PantheonAccount's nightwave ({ standing: [{ tag,
  // season, rank, standing }] }); table: app/data/wiki/nightwave.json's `seasons`.
  function nightwaveSeason(nw, table, worldTag) {
    const list = ((nw && nw.standing) || []).filter(s => s && s.tag);
    const known = list.filter(s => table && table[s.tag]);
    const pick = (worldTag && list.find(s => s.tag === worldTag)) || known.sort((a, b) => (b.standing || 0) - (a.standing || 0))[0] || list[0] || null;
    return pick ? { tag: pick.tag, name: (table && table[pick.tag] && table[pick.tag].name) || pick.season || pick.tag, rank: Number(pick.rank) || 0, standing: Number(pick.standing) || 0 } : null;
  }

  // The rank ladder as the game's PRESTIGE TIERS row: each rank's reward, claimed (reached), the next one, and the
  // standing into the next rank ("1,000 / 10,000").
  function nightwaveLadder(season, table) {
    if (!season) return null;
    const t = (table && table[season.tag]) || {}, rewards = Array.isArray(t.rewards) ? t.rewards : [];
    const top = rewards.reduce((m, r) => Math.max(m, Number(r.rank) || 0), 0);
    const tiers = rewards.map(r => ({ rank: Number(r.rank) || 0, reward: String(r.reward || ''), target: r.target || null,
      claimed: (Number(r.rank) || 0) <= season.rank, next: (Number(r.rank) || 0) === season.rank + 1 }));
    // Past the last rank the game counts prestige ranks (1, 2, 3... up to the table's prestigeRanks), each with the
    // same 10,000 standing and 15 of the season's Cred (the game's tooltip: "AMIR'S SHOCKWAVE CRED X 15").
    const prestige = Math.max(0, season.rank - top), most = Number(t.prestigeRanks) || 0;
    if (top && most) for (let i = 1; i <= Math.min(most, prestige + 3); i++) tiers.push({ rank: i, prestige: true, reward: (t.name || 'Nightwave') + ' Cred x 15', target: null, claimed: i <= prestige, next: i === prestige + 1 });
    const into = Math.max(0, Math.min(PER_RANK, season.standing - season.rank * PER_RANK));
    return { tiers, into, perRank: PER_RANK, top };
  }

  // The Archon shards held, per colour, plain and Tauforged, in the game's order (the counts at the top right).
  // ids: { colour: DE id tail } (PantheonBlocks.SHARD_ID); resources: the account's [{ type, count }].
  const SHARD_ORDER = ['Crimson', 'Amber', 'Azure', 'Emerald', 'Topaz', 'Violet'];
  function shardCounts(resources, ids) {
    const have = new Map(((resources) || []).map(r => [r.type, Number(r.count) || 0]));
    return SHARD_ORDER.map(colour => {
      const id = ids && ids[colour] ? '/Lotus/Types/Gameplay/NarmerSorties/ArchonCrystal' + ids[colour] : null;
      return { colour, id, plain: id ? have.get(id) || 0 : 0, tauforged: id ? have.get(id + 'Mythic') || 0 : 0 };
    });
  }

  // The Helminth's ability grid: every ability it can infuse, unlocked when it is the Helminth's own or its Warframe
  // has been subsumed, and the Warframes it is infused in now ("INFUSED IN ..."). abilities: PantheonAbilities.helminth
  // ([{ name, frame }]); subsumed: Warframe names; arsenal: the account's ([{ name, group, helminth: { ability } }]).
  function helminthGrid(abilities, subsumed, arsenal) {
    const fed = new Set((subsumed || []).map(n => String(n).replace(/ Prime$/, '')));
    const infused = new Map();
    for (const a of arsenal || []) if (a && a.group === 'Warframes' && a.helminth && a.helminth.ability) {
      const k = String(a.helminth.ability); infused.set(k, (infused.get(k) || []).concat(a.name));
    }
    const list = (abilities || []).map(a => ({ name: a.name, frame: a.frame || '', id: a.id || null, description: a.description || '', cost: a.cost != null ? Number(a.cost) : null,
      augments: Array.isArray(a.augments) ? a.augments : [], unlocked: a.frame === 'Helminth' || fed.has(a.frame), infusedIn: infused.get(a.name) || [] }))
      .sort((x, y) => x.name.localeCompare(y.name));
    return { list, unlocked: list.filter(a => a.unlocked).length, total: list.length };
  }

  const api = { PER_RANK, SHARD_ORDER, nightwaveSeason, nightwaveLadder, shardCounts, helminthGrid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonScreens = api;
})(typeof window !== 'undefined' ? window : globalThis);
