// Tests for Lachesis's play analytics (app/js/engine/play.js) over made-up ledger records.
'use strict';

(function (T) {
  const P = window.PantheonPlay;
  const rec = (o) => Object.assign({ outcome: 'succeeded', squadMax: 1, steelPath: false, used: [], usage: {} }, o);
  // Shaped like the owner's real normal run (plan 18 §2.2): pool 2052, melee kills 2214, ability 1782.
  const real = rec({ id: 'a', startedAt: 3000, durationMs: 300000, missionType: 'MT_EXTERMINATION', creditsReward: 1000,
    used: [{ slot: 'SUIT_SLOT', itemId: 'frame', xp: 6048 }, { slot: 'LONG_GUN_SLOT', itemId: 'bow', xp: 2052 }, { slot: 'PISTOL_SLOT', itemId: 'pistol', xp: 2052 },
      { slot: 'MELEE_SLOT', itemId: 'sword', xp: 4266 }, { slot: 'SPECIAL_A_SLOT', itemId: 'exalted', xp: 6048 }],
    usage: { weapons: 3, pool: 2052, weaponKills: { bow: 0, pistol: 0, sword: 2214 }, abilityOnly: 1782 } });
  const sp = rec({ id: 'b', startedAt: 5000, durationMs: 600000, missionType: 'MT_EXTERMINATION', steelPath: true, squadMax: 3, creditsReward: 2000,
    used: [{ slot: 'SUIT_SLOT', itemId: 'frame', xp: 9000 }, { slot: 'LONG_GUN_SLOT', itemId: 'bow', xp: 5000 }, { slot: 'PISTOL_SLOT', itemId: 'pistol', xp: 3659 },
      { slot: 'MELEE_SLOT', itemId: 'sword', xp: 3659 }],
    usage: { weapons: 3, pool: 3659, weaponKills: { bow: 1341, pistol: 0, sword: 0 }, abilityOnly: 153 } });
  const def = rec({ id: 'c', startedAt: 1000, durationMs: 900000, missionType: 'MT_DEFENSE', outcome: 'failed',
    used: [{ slot: 'SUIT_SLOT', itemId: 'frame2', xp: 4000 }, { slot: 'LONG_GUN_SLOT', itemId: 'bow', xp: 1500 }],
    usage: { weapons: 1, pool: 1500, weaponKills: { bow: 0 }, abilityOnly: 2000 } });
  const all = [def, real, sp];

  T('play: the newest mission is the last one played', () => P.newest(all).id === 'b' && P.newest([]) === null);
  T('play: filters by Steel Path, solo/squad, type, time and outcome', () =>
    P.filter(all, { steelPath: true }).length === 1 && P.filter(all, { steelPath: false }).length === 2 &&
    P.filter(all, { squad: 'solo' }).length === 2 && P.filter(all, { squad: 'squad' })[0].id === 'b' &&
    P.filter(all, { type: 'MT_DEFENSE' })[0].id === 'c' && P.filter(all, { sinceMs: 2000 }).length === 2 &&
    P.filter(all, { outcome: 'failed' }).length === 1 && P.filter(all).length === 3);
  T('play: by type counts, Steel Path split, solo split, success and average time; most played first', () => {
    const t = P.byType(all);
    return t[0].type === 'MT_EXTERMINATION' && t[0].count === 2 && t[0].steelPath === 1 && t[0].normal === 1 && t[0].solo === 1 && t[0].squad === 1 &&
      t[0].succeeded === 2 && t[0].avgMs === 450000 && t[1].type === 'MT_DEFENSE' && t[1].succeeded === 0 && P.preferredType(all) === 'MT_EXTERMINATION' &&
      P.preferredType(P.filter(all, { steelPath: true })) === 'MT_EXTERMINATION' && P.preferredType([]) === null;
  });
  T('play: solo versus squad counts and average time', () => {
    const s = P.soloSquad(all);
    return s.solo.count === 2 && s.squad.count === 1 && s.solo.avgMs === 600000 && s.squad.avgMs === 600000 && s.solo.succeeded === 1;
  });
  T('play: usage ranks own-kill XP, not shared XP; the Warframe counts ability XP; exalted weapons are left out', () => {
    const u = P.usage(all), by = id => u.find(r => r.itemId === id);
    return by('sword').ownXp === 2214 && by('bow').ownXp === 1341 && by('bow').missions === 3 && by('pistol').ownXp === 0 &&
      by('frame').ownXp === 1935 && by('frame2').ownXp === 2000 && !by('exalted') && u[0].itemId === 'sword' && by('bow').totalXp === 8552;
  });
  T('play: a loadout is the Warframe and weapons in slot order; loadouts are grouped per mission type', () => {
    const lo = P.loadoutOf(real), g = P.loadoutsByType(all);
    return lo.key === 'frame|bow|pistol|sword' && lo.parts.length === 4 && g[0].type === 'MT_EXTERMINATION' && g[0].loadouts.length === 1 &&
      g[0].loadouts[0].count === 2 && g[0].loadouts[0].steelPath === 1 && g[1].loadouts[0].key === 'frame2|bow' && P.loadoutOf(rec({})) === null;
  });
  T('play: totals: time, credits, successes, Steel Path', () => {
    const t = P.totals(all);
    return t.count === 3 && t.timeMs === 1800000 && t.credits === 3000 && t.succeeded === 2 && t.steelPath === 1 && t.alerts === 0;
  });
  T('play: rewards add up only missions with their own snapshots; a shared window counts once, apart', () => {
    const kuva = 'MiscItems|/Lotus/Types/Items/MiscItems/Kuva', cr = 'cur:RegularCredits';
    const a = rec({ id: 'f1', confidence: 'full', changes: { [kuva]: [100, 500], [cr]: [1000, 4600] } });
    const b = rec({ id: 'f2', confidence: 'full', changes: { [kuva]: [500, 600], 'MiscItems|/New': [null, 3] } });
    const w = { before: 1, after: 2 };
    const s1 = rec({ id: 's1', confidence: 'shared-window', snapshots: w, windowMissions: 2, changes: { [kuva]: [0, 200000] } });
    const s2 = rec({ id: 's2', confidence: 'shared-window', snapshots: w, windowMissions: 2, changes: { [kuva]: [0, 200000] } });
    const n = rec({ id: 'n1', confidence: 'no-snapshot', changes: {} });
    const r = P.rewards([a, b, s1, s2, n, real]);
    return r.fullCount === 2 && r.full[kuva] === 500 && r.full[cr] === 3600 && r.full['MiscItems|/New'] === 3 &&
      r.windows.length === 1 && r.windows[0].missions === 2 && r.windows[0].changes[kuva][1] === 200000 && r.noSnapshot === 2;
  });
  T('play: a preset names a mission only when its Warframe matches what was used; presets are counted', () => {
    const nova = rec({ id: 'p1', missionType: 'MT_CAPTURE', durationMs: 60000, used: real.used, loadout: { preset: { id: 'x', name: '14. NOVA' }, matchesUsed: true } });
    const other = rec({ id: 'p2', missionType: 'MT_CAPTURE', loadout: { preset: { id: 'y', name: '03. EXCALIBUR' }, matchesUsed: false } });
    const unknown = rec({ id: 'p3', missionType: 'MT_DEFENSE', loadout: { preset: { id: 'x', name: '14. NOVA' }, matchesUsed: null } });
    const bp = P.byPreset([nova, other, unknown]);
    return P.presetOf(nova) === '14. NOVA' && P.presetOf(other) === null && P.presetOf(unknown) === '14. NOVA' && P.presetOf(real) === null &&
      bp.length === 1 && bp[0].count === 2 && bp[0].types.MT_CAPTURE === 1 && bp[0].types.MT_DEFENSE === 1 &&
      P.loadoutsByType([nova])[0].loadouts[0].preset === '14. NOVA';
  });
  // R145: missions with no recorded preset are named from the saved presets by the gear they used.
  const presets = [
    { id: 'p-nova', name: '14. NOVA', items: { frame: 'frame', primary: 'bow', secondary: 'pistol', melee: 'sword' } },
    { id: 'p-nova2', name: '15. NOVA SP', items: { frame: 'frame', primary: 'bow', secondary: 'other', melee: 'other' } },
    { id: 'p-exc', name: '03. EXCALIBUR', items: { frame: 'frame2', primary: 'bow', melee: 'blade' } }
  ];
  T('play: with no preset recorded, the saved preset with the same Warframe and weapons names the mission (R145)', () => {
    const m = P.presetMatch(real, presets);
    return m.name === '14. NOVA' && m.how === 'gear' && m.also.length === 0 && P.presetOf(real, presets) === '14. NOVA' && P.presetOf(real) === null;
  });
  T('play: a recorded preset wins; a recorded one for another Warframe falls back to the gear (R145)', () => {
    const rec1 = rec({ id: 'r1', used: real.used, loadout: { preset: { id: 'p-nova2', name: '15. NOVA SP' }, matchesUsed: true } });
    const wrong = rec({ id: 'r2', used: real.used, loadout: { preset: { id: 'p-exc', name: '03. EXCALIBUR' }, matchesUsed: false } });
    return P.presetMatch(rec1, presets).how === 'recorded' && P.presetOf(rec1, presets) === '15. NOVA SP' &&
      P.presetMatch(wrong, presets).name === '14. NOVA' && P.presetMatch(wrong, presets).how === 'gear';
  });
  T('play: some weapons different gives the closest preset; another Warframe gives none; equal fits are listed (R145)', () => {
    const swapped = rec({ id: 'x1', used: [{ slot: 'SUIT_SLOT', itemId: 'frame2' }, { slot: 'LONG_GUN_SLOT', itemId: 'bow' }, { slot: 'MELEE_SLOT', itemId: 'sword' }] });
    const stranger = rec({ id: 'x2', used: [{ slot: 'SUIT_SLOT', itemId: 'nobody' }] });
    const twins = presets.concat([{ id: 'p-copy', name: '16. NOVA COPY', items: Object.assign({}, presets[0].items) }]);
    const c = P.presetMatch(swapped, presets), t = P.presetMatch(real, twins);
    return c.name === '03. EXCALIBUR' && c.how === 'closest' && P.presetMatch(stranger, presets) === null && P.presetMatch(real, []) === null &&
      t.name === '14. NOVA' && t.also.length === 1 && t.also[0] === '16. NOVA COPY';
  });
  T('play: loadouts per type and presets played use the gear match; a recorded name wins over a matched one (R145)', () => {
    const recorded = rec({ id: 'r3', missionType: 'MT_EXTERMINATION', used: real.used, loadout: { preset: { id: 'p-nova', name: '14. NOVA' }, matchesUsed: true } });
    const g = P.loadoutsByType([real, recorded], presets)[0].loadouts[0], bp = P.byPreset([real, def, sp], presets);
    return g.preset === '14. NOVA' && g.match.how === 'recorded' && g.count === 2 &&
      P.loadoutsByType([real], presets)[0].loadouts[0].match.how === 'gear' &&
      bp.find(r => r.preset === '14. NOVA').count === 2 && bp.find(r => r.preset === '03. EXCALIBUR').count === 1;
  });

  T('play: an alert\'s fixed reward is added up only when the mission succeeded', () => {
    const kuva = '/Lotus/Types/Items/MiscItems/Kuva';
    const won = rec({ id: 'd', missionType: 'MT_ARTIFACT', alert: { id: 'x', tag: 'LotusGift' }, fixedReward: { credits: 10000, items: [{ itemType: kuva, count: 200000 }] } });
    const lost = Object.assign({}, won, { id: 'e', outcome: 'failed' });
    const t = P.totals([won, lost, real]);
    return t.alerts === 2 && t.fixedItems[kuva] === 200000 && Object.keys(t.fixedItems).length === 1;
  });
})(window.PantheonTest);
