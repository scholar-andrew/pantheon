// Tests for the Dark Refractory's engine (app/js/engine/refractory.js), with made-up weeks and missions.
'use strict';

(function (T) {
  const R = window.PantheonRefractory;
  const world = { descendia: { from: 1000, to: 1000 + 7 * 86400000, floors: [
    { floor: 1, type: 'DT_COLLECTION', challenge: 'NC_Darkness', level: 'ArenaMadeUp' }, { floor: 2, type: 'DT_EXTERMINATE', challenge: 'GrenadesOnly' },
    { floor: 7, type: 'DT_PROTOFRAME', challenge: 'Wisp' }, { floor: 21, type: 'DT_PROTOFRAME', challenge: 'Devil' }, { floor: 5, type: 'DT_HELL_SCRUB', challenge: 'X' }] } };
  const descent = [{ category: 'DM_COH_HARD', expiry: 1000 + 7 * 86400000, floorClaimed: 8, boons: ['WispEnergyHealthRegen'],
    rewards: [{ floor: 2, items: [{ id: '/Lotus/StoreItems/Types/Items/MiscItems/SteelEssence', count: 25 }] }] },
  { category: 'DM_COH_NORMAL', expiry: 5, floorClaimed: 21, rewards: [] }];
  T('Descendia: 21 Infernums with their mode (a guessed name marked), penance or boss, this week\'s rewards and the reward floors', () => {
    const t = R.tower(world, descent, 2000, true), f = n => t.floors[n - 1];
    return t.floors.length === 21 && t.claimed === 8 && t.known === true && t.levels === '165-185' && t.boons[0] === 'WispEnergyHealthRegen'
      && f(1).mode.name === 'Gather' && f(1).mode.guessed === true && f(1).penance === 'Darkness' && f(1).start === 'The Precipice'
      && f(2).mode.name === 'Extermination' && f(2).mode.guessed === false && f(2).penance === 'Grenades Only' && f(2).reward.kind === 'items' && f(2).reward.items[0].count === 25
      && f(4).reward.kind === 'unknown' && f(3).reward.kind === null && f(20).reward.kind === 'unknown'
      && f(7).boss === 'Wisp' && f(7).penance === null && f(21).boss === 'Roathe' && f(5).mode.name === 'Hell Scrub' && f(3).mode === null
      && f(8).done === true && f(9).done === false;
  });
  T('Descendia: starting points open once reached; another week\'s record (or none) counts as nothing claimed', () => {
    const hard = R.tower(world, descent, 2000, true), normal = R.tower(world, descent, 2000, false), none = R.tower(null, [], 2000, false);
    return hard.starts.map(s => s.open).join() === 'true,true,false,false' && hard.starts[1].name === 'Marie' && hard.starts[1].place === 'Marie\'s Sanctuary'
      && normal.claimed === 0 && normal.known === false && normal.levels === '65-85' && none.floors.length === 21 && none.floors.every(f => !f.mode) && none.to === 0;
  });
  T('Descendia: as the game shows it after a run stopped at the first checkpoint (6 claimed): Marie open, 9 the next reward', () => {
    const six = [Object.assign({}, descent[0], { floorClaimed: 6 })], t = R.tower(world, six, 2000, true);
    const none = R.tower(world, [], 2000, true), all = R.tower(world, [Object.assign({}, descent[0], { floorClaimed: 21 })], 2000, true);
    return t.starts.map(s => s.open).join() === 'true,true,false,false' && t.next === 9 && none.next === 2
      && none.starts.map(s => s.open).join() === 'true,false,false,false' && all.next === 0 && all.starts.every(s => s.open);
  });
  T('Descendia layout: each start\'s pictures, scroll ends and rows as measured in the game (plan 42)', () => {
    const L = n => R.descendiaLayout(n), D = R.DESCENDIA;
    const l21 = L(21), l1 = L(1), l7 = L(7), l14 = L(14);
    const plates = l => l.pieces.filter(p => p.pic === 'plate');
    return D.badge.length === 21 && D.badge.every((y, i) => i === 0 || y > D.badge[i - 1])
      // 21: every tier lit, the base open, no shift; the view shows the bottom.
      && l21.shift === 0 && plates(l21).length === 1 && !plates(l21)[0].dark && l21.focus === l21.bottom && l21.height === 3568
      && l21.badgeY(21) === 3037 && l21.lineY(7) === 1256 && l21.lit(20) === true
      // 1: the crown open over dark tiers and the closed base; the view at the top.
      && l1.pieces.some(p => p.pic === 'crown') && plates(l1).every(p => p.dark) && l1.pieces.some(p => p.pic === 'base-closed') && l1.focus === 57 && l1.lit(2) === false
      // 7 and 14: lit above the open ring, dark under it, pushed down 121 rows; the ring at the screen's row 462.
      && l7.shift === 121 && l7.badgeY(8) === 1457 + 121 && l7.badgeY(6) === 1165 && l7.lineY(7) === 1377 && l7.focus === 1377 - 462
      && plates(l7).length === 2 && plates(l7).filter(p => p.dark).length === 1 && l7.fire.length === 2 && l7.fire[1].y === 1745 + 121
      && l14.lineY(21) === 2936 + 121 && l14.focus === 2193 - 462 && l14.medalY(9) === 1551 - 6
      // an unknown start falls back to 21
      && L(5).start === 21;
  });
  T('Perita Rebellion: the memory from the mission name, else the node (Steel Path too); runs, Steel Path runs and successes counted', () => {
    const ms = [{ name: 'Recall: Dactolyst', node: 'SolNode251', steelPath: true, outcome: 'succeeded', startedAt: 50 },
      { node: 'SolNode250_Hard', outcome: 'failed', startedAt: 40 }, { name: 'Recall: Dactolyst', outcome: 'aborted', startedAt: 60 }, { name: 'Survival', node: 'SolNode1' }];
    const r = R.recalls(ms), by = id => r.find(x => x.id === id);
    return R.recallOf({ name: 'Recall: Vanguard' }) === 'Vanguard' && R.recallOf({ node: 'SolNode9' }) === null
      && by('Dactolyst').runs === 2 && by('Dactolyst').steelPath === 1 && by('Dactolyst').done === 1 && by('Dactolyst').last === 60
      && by('Hunhullus').runs === 1 && by('Vanguard').runs === 0 && R.INITIATIVES.length === 5 && R.INITIATIVES[0].school === 'Naramon' && R.INITIATIVES.every(x => / Tauron Strike$/.test(x.ability));
  });
})(window.PantheonTest);
