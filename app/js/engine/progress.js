// Pantheon engine: account progress (Lugh). Pure functions, no file or network access.
// How far the account is against everything the game data lists: mastery by kind of gear, quests, the star chart.
// Input: the catalogue (PantheonGameData.buildCatalogue), the raw export lists it needs, and the account
// (PantheonAccount.buildAccount, whose `progress` part carries mastery XP, quests and star chart nodes).
'use strict';

(function (global) {
  // Kinds of gear that give mastery, and the XP one rank squared is worth (Warframes and companions 1,000,
  // weapons 500: rank = floor(sqrt(XP / that))).
  const KINDS = { 'Warframe': 1000, 'Archwing': 1000, 'Necramech': 1000, 'Companion': 1000,
    'Primary': 500, 'Secondary': 500, 'Melee': 500, 'Arch-gun': 500, 'Arch-melee': 500, 'Companion weapon': 500, 'Amp': 500 };
  const ORDER = ['Warframe', 'Primary', 'Secondary', 'Melee', 'Companion', 'Companion weapon', 'Archwing', 'Arch-gun', 'Arch-melee', 'Necramech', 'Amp'];
  // Rank 40 gear: Necramechs, Kuva / Tenet / Coda weapons, Paracesis.
  function maxRank(row) { return row.category === 'Necramech' || /^(Kuva|Tenet|Coda) /.test(row.name) || row.name === 'Paracesis' ? 40 : 30; }
  function rankOf(xp, per, max) { return Math.max(0, Math.min(max, Math.floor(Math.sqrt((Number(xp) || 0) / per)))); }

  // Is this catalogue row something a player can level for mastery? Left out: Conclave copies, things the game hides
  // from the codex, and anything with no name.
  function masterable(row) {
    if (!row || !KINDS[row.category] || !row.entry || !row.name) return false;
    if (row.entry.excludeFromCodex) return false;
    if (/\/PvP|PvPVariant|\/Conclave\//i.test(row.id)) return false;
    // The weapon list also holds the parts of modular gear (Zaw, Kitgun, amp, K-Drive and pet parts), filed with the
    // secondaries and carrying no weapon slot. Those are left out: modular gear is mastered by what is built from
    // its parts, which the game data does not list as things of their own.
    if (row.file === 'ExportWeapons' && ['Primary', 'Secondary', 'Melee'].includes(row.category) && row.entry.slot == null) return false;
    return true;
  }

  // Mastery by kind. Returns { kinds: [{ name, total, mastered, levelling: [{ id, name, rank, max }] (owned, not at
  // its top rank), unowned: [{ id, name, masteryReq }] (never levelled to the top and not owned) }], total, mastered }.
  // "Mastered" = its mastery XP has reached the top rank's, owned or not (a mastered thing you sold stays mastered).
  function mastery(catalogue, account) {
    const xp = new Map(((account && account.progress && account.progress.xp) || []).map(x => [x.type, x.xp]));
    const owned = new Set(((account && account.arsenal) || []).map(a => a.type));
    const byKind = new Map(ORDER.map(k => [k, { name: k, total: 0, mastered: 0, levelling: [], unowned: [] }]));
    const seen = new Set();
    for (const row of catalogue || []) {
      if (!masterable(row) || seen.has(row.id)) continue;
      seen.add(row.id);
      const kind = byKind.get(row.category), per = KINDS[row.category], max = maxRank(row);
      const rank = rankOf(xp.get(row.id), per, max);
      kind.total++;
      if (rank >= max) { kind.mastered++; continue; }
      if (owned.has(row.id)) kind.levelling.push({ id: row.id, name: row.name, rank, max });
      else kind.unowned.push({ id: row.id, name: row.name, masteryReq: Number(row.entry.masteryReq) || 0, rank });
    }
    const kinds = [...byKind.values()].filter(k => k.total);
    for (const k of kinds) { k.levelling.sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name)); k.unowned.sort((a, b) => a.masteryReq - b.masteryReq || a.name.localeCompare(b.name)); }
    return { kinds, total: kinds.reduce((s, k) => s + k.total, 0), mastered: kinds.reduce((s, k) => s + k.mastered, 0) };
  }

  // Quests: the game's quest list (ExportKeys entries that are quest chains) against the account's.
  // Returns { total, done, list: [{ id, name, state: 'done' | 'started' | 'not started' }] }.
  function quests(keys, account) {
    const mine = new Map(((account && account.progress && account.progress.quests) || []).map(q => [q.type, q.done]));
    const list = [];
    for (const k of keys || []) {
      if (!k || !k.uniqueName || !k.name || !/KeyChain$/.test(k.uniqueName)) continue;
      list.push({ id: k.uniqueName, name: k.name, state: mine.get(k.uniqueName) === true ? 'done' : mine.has(k.uniqueName) ? 'started' : 'not started' });
    }
    list.sort((a, b) => a.name.localeCompare(b.name));
    return { total: list.length, done: list.filter(q => q.state === 'done').length, list };
  }

  // The star chart: the game's nodes (ExportRegions) against the account's completed ones. A node counts once it has
  // been completed; Steel Path once it carries the Steel Path tier.
  // Returns { total, done, steel, planets: [{ name, total, done, steel, left: [node names] }] }.
  function starChart(regions, account) {
    const mine = new Map(((account && account.progress && account.progress.nodes) || []).map(n => [n.tag, n]));
    const planets = new Map();
    for (const r of regions || []) {
      if (!r || !r.uniqueName || !r.systemName || !r.name) continue;
      if (!planets.has(r.systemName)) planets.set(r.systemName, { name: r.systemName, total: 0, done: 0, steel: 0, left: [] });
      const p = planets.get(r.systemName), n = mine.get(r.uniqueName);
      p.total++;
      if (n && n.completes > 0) p.done++; else p.left.push(r.name);
      if (n && n.tier >= 1) p.steel++;
    }
    const list = [...planets.values()].sort((a, b) => a.name.localeCompare(b.name));
    const sum = k => list.reduce((s, p) => s + p[k], 0);
    return { total: sum('total'), done: sum('done'), steel: sum('steel'), planets: list };
  }

  const api = { mastery, quests, starChart, masterable, maxRank, rankOf, KINDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonProgress = api;
})(typeof window !== 'undefined' ? window : globalThis);
