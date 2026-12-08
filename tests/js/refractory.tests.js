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
  T('Perita Rebellion: the memory from the mission name, else the node (Steel Path too); runs, Steel Path runs and successes counted', () => {
    const ms = [{ name: 'Recall: Dactolyst', node: 'SolNode251', steelPath: true, outcome: 'succeeded', startedAt: 50 },
      { node: 'SolNode250_Hard', outcome: 'failed', startedAt: 40 }, { name: 'Recall: Dactolyst', outcome: 'aborted', startedAt: 60 }, { name: 'Survival', node: 'SolNode1' }];
    const r = R.recalls(ms), by = id => r.find(x => x.id === id);
    return R.recallOf({ name: 'Recall: Vanguard' }) === 'Vanguard' && R.recallOf({ node: 'SolNode9' }) === null
      && by('Dactolyst').runs === 2 && by('Dactolyst').steelPath === 1 && by('Dactolyst').done === 1 && by('Dactolyst').last === 60
      && by('Hunhullus').runs === 1 && by('Vanguard').runs === 0 && R.INITIATIVES.length === 5 && R.INITIATIVES[0].school === 'Naramon' && R.INITIATIVES.every(x => / Tauron Strike$/.test(x.ability));
  });
})(window.PantheonTest);
