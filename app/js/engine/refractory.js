// Pantheon engine: the Dark Refractory (s58, plan 39 D): The Descendia's tower of Infernums and The Perita Rebellion's
// Recall missions, for Muninn's Dark Refractory screen (app/js/refractory.js). Pure functions.
// Sources: the world state's Descents (the helper's world view: descendia { from, to, floors: [{ floor, type,
// challenge, level }] }), the inventory's DescentRewards (PantheonAccount.kairosFacts: descent), the WARFRAME Wiki's
// "The Descendia" and "The Perita Rebellion" pages (read 2026-12-08), and the game's own screens (seen 2026-12-08).
'use strict';

(function (global) {
  // DE's codes for an Infernum's kind of mission and the wiki's names for them. The wiki lists the names but not the
  // codes: the ones marked guessed are matched by meaning only [?].
  const MODES = {
    DT_EXTERMINATE: ['Extermination', false], DT_DEFENSE: ['Defense', false], DT_ALCHEMY: ['Alchemy', false], DT_EXCAVATION: ['Excavation', false],
    DT_COLLECTION: ['Gather', true], DT_PRESURE_GAUGE: ['Pressure Cooker', true], DT_INFESTED_SALVAGE: ['Purify', true], DT_BREAK_TARGETS: ['Destroy Hologlobes', true],
    DT_CAPTURE: ['Legacyte Capture', true], DT_INTERCEPTION: ['Mobile Interception', true], DT_SABOTAGE_DEFENSE: ['Shrine Defense', true],
    DT_LOOT_CREATURES: ['Plunder', true], DT_MIMICS: ['Plunder (mimics)', true], DT_NETRACELLS: ['Targeted Elimination', true], DT_UNIQUE: ['Time Tribulation', true],
    DT_BOSS: ['Assassination', true], DT_PROTOFRAME: ['Assassination', true] };
  const words = s => String(s || '').replace(/^NC_/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/_/g, ' ').trim();
  // An Infernum's mode: { name, guessed }. A code not listed reads as written ("DT_HELL_SCRUB" -> "Hell Scrub").
  function modeName(code) {
    const m = MODES[String(code || '')];
    if (m) return { name: m[0], guessed: m[1] };
    const plain = String(code || '').replace(/^DT_/, '').toLowerCase().replace(/(^|_)([a-z])/g, (x, s, c) => (s ? ' ' : '') + c.toUpperCase());
    return { name: plain || 'Unknown', guessed: true };
  }
  // The challenge's own code as words: the game calls these Penances; their shown names are not in the world state [?].
  function penanceName(code) { return words(code) || null; }
  // The protoframes fought at the top of a floor (the challenge names the one: Wisp, Harrow; Devil is Roathe).
  const BOSSES = { Devil: 'Roathe', Wisp: 'Wisp', Harrow: 'Harrow' };
  // The starting points the game offers, as its cards name them (seen 2026-12-08: THE PRECIPICE at 1, MARIE at 7, LYON
  // at 14, ROATHE at 21, each locked until that Infernum is reached), and the wiki's names for those places.
  const STARTS = [{ floor: 1, name: 'The Precipice', place: 'The Precipice' }, { floor: 7, name: 'Marie', place: 'Marie\'s Sanctuary' },
    { floor: 14, name: 'Lyon', place: 'Lyon\'s Sanctuary' }, { floor: 21, name: 'Roathe', place: 'Roathe\'s Oblivion' }];
  // The Infernums that pay a reward each week (seen in the game, 2026-12-08, and in the account's DescentRewards:
  // FloorCheckpoint is the Infernum the reward is on). Which item it is the game picks for the week; the account file
  // lists them once the week's tower has been opened.
  const REWARD_FLOORS = [2, 4, 6, 9, 11, 13, 16, 18, 20, 21];
  const WEEK = 7 * 86400000;

  // The tower for one mode (steel false: Normal, DM_COH_NORMAL; true: Steel Path, DM_COH_HARD):
  // { from, to, levels: '65-85' | '165-185', claimed (the highest Infernum claimed this week, 0 if none),
  //   floors: [{ floor, mode: { name, guessed }, penance, boss, start (a starting point's name or null), done,
  //     reward: { kind: 'items' (this week's, from the account) | 'unknown' (a reward floor, the item not known yet) |
  //     null, items: [{ id, count }] } }], starts: [{ floor, name, open }], boons (the protoframe boons picked this
  //     week: the game's short names, e.g. "WispEnergyHealthRegen") }.
  // world: the helper's world view (or null); descent: PantheonAccount's kairos.descent (or []).
  function tower(world, descent, now, steel) {
    const d = world && world.descendia, list = (d && Array.isArray(d.floors) ? d.floors : []).slice().sort((a, b) => a.floor - b.floor);
    const to = d && d.to ? Number(d.to) : 0, from = d && d.from ? Number(d.from) : (to ? to - WEEK : 0);
    const cat = steel ? 'DM_COH_HARD' : 'DM_COH_NORMAL';
    // This week's record only: its expiry is the tower's (or, with no world state, later than now and within a week).
    const mine = (descent || []).find(x => x && x.category === cat && (to ? Math.abs(Number(x.expiry) - to) < 86400000 : Number(x.expiry) > now && Number(x.expiry) <= now + WEEK)) || null;
    const claimed = mine ? Number(mine.floorClaimed) || 0 : 0;
    const paid = new Map();
    for (const r of (mine && mine.rewards) || []) paid.set(r.floor, r.items);
    const top = list.length ? list[list.length - 1].floor : 21;
    const floors = [];
    for (let n = 1; n <= Math.max(top, 21); n++) {
      const f = list.find(x => x.floor === n) || null;
      const start = STARTS.find(s => s.floor === n);
      const items = paid.get(n);
      const kind = items && items.length ? 'items' : REWARD_FLOORS.indexOf(n) >= 0 ? 'unknown' : null;
      floors.push({ floor: n, mode: f ? modeName(f.type) : null, penance: f && f.type !== 'DT_PROTOFRAME' && f.type !== 'DT_BOSS' ? penanceName(f.challenge) : null,
        boss: f && (f.type === 'DT_PROTOFRAME' || f.type === 'DT_BOSS') ? (BOSSES[f.challenge] || penanceName(f.challenge)) : null,
        start: start ? start.name : null, done: n <= claimed, reward: { kind, items: items || [] } });
    }
    return { from, to, levels: steel ? '165-185' : '65-85', claimed, known: !!mine, floors,
      starts: STARTS.map(s => ({ floor: s.floor, name: s.name, place: s.place, open: s.floor === 1 || claimed >= s.floor })), boons: (mine && mine.boons) || [] };
  }

  // The Perita Rebellion's three Recall missions (MT_TAU_WAR; SolNode250-252, the log names each "Recall: <memory>").
  const RECALLS = [{ id: 'Hunhullus', node: 'SolNode250' }, { id: 'Dactolyst', node: 'SolNode251' }, { id: 'Vanguard', node: 'SolNode252' }];
  // Which memory a mission was: from its name, else its node; null when it is not a Recall.
  function recallOf(m) {
    if (!m) return null;
    const byName = /Recall:\s*([A-Za-z]+)/i.exec(String(m.name || ''));
    if (byName) { const r = RECALLS.find(x => x.id.toLowerCase() === byName[1].toLowerCase()); if (r) return r.id; }
    const node = String(m.node || '').replace(/_Hard$/, '');
    const r = RECALLS.find(x => x.node === node);
    return r ? r.id : null;
  }
  // Each memory's runs from the mission history: [{ id, runs, steelPath, done (succeeded), last (unix ms) }].
  function recalls(missions) {
    const out = RECALLS.map(r => ({ id: r.id, node: r.node, runs: 0, steelPath: 0, done: 0, last: 0 }));
    for (const m of missions || []) {
      const id = recallOf(m);
      if (!id) continue;
      const r = out.find(x => x.id === id);
      r.runs++;
      if (m.steelPath) r.steelPath++;
      if (/^(success|succeeded|complete|completed)$/i.test(String(m.outcome || ''))) r.done++;
      r.last = Math.max(r.last, Number(m.startedAt) || 0);
    }
    return out;
  }
  // The Focus schools' Initiatives in The Perita Rebellion (seen in the game's tooltips, 2026-12-08): the school, the
  // ability it lends and the bonus it gives the squad.
  // The Focus bar on the Perita screen, in the game's order (seen 2026-12): each school lends its Tauron Strike
  // weapon and an Initiative bonus. The bonuses are the game's numbers; the one-line summaries are Pantheon's own.
  const INITIATIVES = [
    { school: 'Naramon', ability: 'Vexoric Tauron Strike', what: 'A colossal sword sends out a wave of energy.', bonus: '+25% Melee Damage and +25% Critical Chance' },
    { school: 'Zenurik', ability: 'Lorak Tauron Strike', what: 'A grimoire fires a piercing beam.', bonus: '+25% Ability Strength and +25% Energy Max' },
    { school: 'Vazarin', ability: 'Nidri Tauron Strike', what: 'A staff planted in the ground raises a lingering water vortex.', bonus: '+25% Max Health and +25% Status Chance' },
    { school: 'Unairu', ability: 'Cogron Tauron Strike', what: 'A hammer blow sends out a shockwave.', bonus: '+25% Armor and +25% Bonus Impact Damage' },
    { school: 'Madurai', ability: 'Thara Tauron Strike', what: 'A bow fires into the sky and rains explosive arrows.', bonus: '+25% Primary and Secondary Damage and +25% Fire Rate' }];

  const api = { REWARD_FLOORS, MODES, modeName, penanceName, tower, STARTS, RECALLS, recallOf, recalls, INITIATIVES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonRefractory = api;
})(typeof window !== 'undefined' ? window : globalThis);
