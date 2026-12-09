// Tests for Recall runs as the game's log describes them (a mission's `tau`, s59): their steps and words
// (app/js/engine/play.js) and the newest run per Recall (app/js/engine/refractory.js), over made-up runs.
'use strict';

(function (T) {
  const P = window.PantheonPlay, R = window.PantheonRefractory;
  const tau = {
    at: 1000, timerStartAt: 1000, timerEndAt: 721000, focusUpgrades: 3, upgrade: '/Lotus/Upgrades/Tau/TauBattleZenurikUpgrade', primeFights: [300000],
    objectives: [{ kind: 'SupplyBeacon', startedAt: 1000, doneAt: 98000, primes: ['CalibanPrime'] }, { kind: 'Exterminate', startedAt: 100000, doneAt: 170000, primes: ['MesaPrime'] },
      { kind: 'Defense', startedAt: 700000, doneAt: null, primes: [] }],
    finale: { tag: 'PrimeWarframeArenaLogic', startedAt: 722000, completeAt: 900000, rounds: [{ name: 'ROUND 1', bosses: ['AshPrime'] }, { name: 'FINAL ROUND', bosses: ['AshPrime', 'VoltPrime'] }] }
  };
  T('recall runs: steps with names, times and the Primes met in each', () => {
    const s = P.tauSteps(tau);
    return s.length === 3 && s[0].name === 'Supply Beacon' && s[0].seconds === 97 && s[0].primes[0] === 'Caliban Prime' && s[2].done === false && s[2].seconds === null;
  });
  T('recall runs: in words, short and in full', () =>
    P.tauText(tau, false) === '2 of 3 objectives, 1 Prime fought, finale won in 2 rounds' &&
    P.tauText(tau, true) === '2 of 3 objectives, Primes met: Caliban Prime, Mesa Prime, finale won in 2 rounds, 3 Focus upgrades (Zenurik)');
  T('recall runs: a mission record\'s objective text uses the run', () => P.objectiveText(null, false, 'succeeded', { tau }) === '2 of 3 objectives, 1 Prime fought, finale won in 2 rounds');
  T('recall runs: each Recall keeps its newest described run', () => {
    const ms = [{ name: 'Recall: Vanguard', node: 'SolNode252', startedAt: 10, steelPath: true, outcome: 'succeeded', tau },
      { name: 'Recall: Vanguard', node: 'SolNode252', startedAt: 20, outcome: 'succeeded' },
      { name: 'Recall: Vanguard', node: 'SolNode252', startedAt: 5, tau: Object.assign({}, tau, { focusUpgrades: 1 }) }];
    const v = R.recalls(ms).find(r => r.id === 'Vanguard'), h = R.recalls(ms).find(r => r.id === 'Hunhullus');
    return v.runs === 3 && v.lastRun && v.lastRun.at === 10 && v.lastRun.steelPath && v.lastRun.tau.focusUpgrades === 3 && h.lastRun === null;
  });
  T('recall runs: the Mission Records list, newest first, one Recall or all, runs without a log description kept', () => {
    const ms = [{ name: 'Recall: Vanguard', node: 'SolNode252', startedAt: 10, steelPath: true, outcome: 'succeeded', inMissionMs: 966000, creditsReward: 45000, squadMax: 1, tau },
      { name: 'Recall: Dactolyst', node: 'SolNode251', startedAt: 30, outcome: 'failed' }, { name: 'Zariman', node: 'SolNode230', startedAt: 40 }];
    const all = R.recallRuns(ms), one = R.recallRuns(ms, 'Vanguard');
    return all.length === 2 && all[0].id === 'Dactolyst' && !all[0].done && all[0].tau === null && all[1].done && all[1].durationMs === 966000 && all[1].credits === 45000 &&
      one.length === 1 && one[0].tau === tau && R.recallRuns(ms, 'Hunhullus').length === 0;
  });
  // (s59) The Mission Records tabs: run facts, grouping, bests, objective, Prime and loadout tables, sorts.
  const mk = (at, id, o) => Object.assign({ name: 'Recall: ' + id, node: { Hunhullus: 'SolNode250', Dactolyst: 'SolNode251', Vanguard: 'SolNode252' }[id], startedAt: at, outcome: 'succeeded', squadMax: 1 }, o || {});
  const tauB = Object.assign({}, tau, { upgrade: '/Lotus/Upgrades/Tau/TauBattleMaduraiUpgrade', finale: Object.assign({}, tau.finale, { startedAt: 0, completeAt: 150000 }),
    objectives: [{ kind: 'SupplyBeacon', startedAt: 0, doneAt: 60000, primes: ['AshPrime'] }, { kind: 'Exterminate', startedAt: 0, doneAt: 50000, primes: ['AshPrime'] }, { kind: 'Defense', startedAt: 0, doneAt: 40000, primes: [] }] });
  const gear = [{ slot: 'SUIT_SLOT', itemId: 'f1' }, { slot: 'MELEE_SLOT', itemId: 'm1' }];
  const runsMs = [mk(10, 'Vanguard', { inMissionMs: 900000, tau, used: gear, loadout: { preset: { name: 'Loadout A' } } }),
    mk(20, 'Vanguard', { inMissionMs: 800000, tau: tauB, used: gear }),
    mk(30, 'Vanguard', { inMissionMs: 700000, squadMax: 3, outcome: 'failed', used: [{ slot: 'SUIT_SLOT', itemId: 'f2' }] })];
  const names = { f1: 'Frame One', m1: 'Blade', f2: 'Frame Two' };
  const RR = R.recallRuns(runsMs, null, { nameOf: id => names[id] });
  T('mission records: each run\'s loadout, Focus school, objectives done and Commandeered Primes', () => {
    const a = RR.find(r => r.at === 10), b = RR.find(r => r.at === 20), c = RR.find(r => r.at === 30);
    return a.loadout.preset === 'Loadout A' && a.loadout.frame === 'Frame One' && a.loadout.gear.join() === 'Frame One,Blade' && a.focus === 'Zenurik' && a.objectivesDone === 2 && a.objectivesTotal === 3 &&
      a.commandeered === 2 && a.finaleSeconds === 178 && b.focus === 'Madurai' && b.commandeered === 2 && b.primes.join() === 'AshPrime' && b.loadout.preset === null &&
      c.tau === null && c.objectivesDone === null && c.focus === null && c.loadout.frame === 'Frame Two';
  });
  T('mission records: grouping keeps squad sizes apart, solo first', () => {
    const g = R.groupRuns(RR, 'focus'), q = R.groupRuns(RR, 'squad');
    return g.length === 3 && g[0].label === 'Solo · Madurai' && g[1].label === 'Solo · Zenurik' && g[2].label === 'Squad of 3 · Focus school not recorded' &&
      q.length === 2 && q[0].label === 'Solo' && q[0].runs.length === 2;
  });
  T('mission records: bests with the run that set each, and the record keys', () => {
    const solo = RR.filter(r => r.squad === 1), b = R.recallBests(solo);
    return b.fastest.at === 20 && b.mostObjectives.at === 20 && b.fastestFinale.at === 20 && b.mostCommandeered.at === 20 &&
      b.objectives.SupplyBeacon.seconds === 60 && b.objectives.SupplyBeacon.run.at === 20 && b.objectives.Exterminate.seconds === 50 && R.recordKeys(b).size === 1 &&
      R.recallBests([RR.find(r => r.at === 30)]).fastest === null;
  });
  T('mission records: objective and Prime tables', () => {
    const o = R.objectiveStats(RR), sb = o.find(x => x.kind === 'SupplyBeacon'), d = o.find(x => x.kind === 'Defense');
    const p = R.primeStats(RR), ash = p.find(x => x.prime === 'AshPrime');
    return sb.seen === 2 && sb.done === 2 && sb.best === 60 && sb.avg === 79 && sb.primes === 2 && d.seen === 2 && d.done === 1 && d.best === 40 &&
      ash.commandeered === 2 && ash.during['Supply Beacon'] === 1 && ash.during.Exterminate === 1 && ash.finaleRounds === 4 && p[0].prime === 'AshPrime';
  });
  T('mission records: loadout table and sorts', () => {
    const l = R.loadoutStats(RR, 'loadout'), f = R.loadoutStats(RR, 'frame');
    const a = l.find(x => x.label === 'Loadout A'), one = f.find(x => x.label === 'Frame One');
    return l.length === 3 && a.runs === 1 && a.best === 900 && a.focus.Zenurik === 1 && one.runs === 2 && one.best === 800 && one.avg === 850 && one.avgObjectives === 2.5 &&
      f[f.length - 1].squad === 3 && R.sortRuns(RR, 'fastest')[0].at === 20 && R.sortRuns(RR, 'fastest')[2].at === 30 &&
      R.sortRuns(RR, 'objectives')[0].at === 20 && R.sortRuns(RR, 'primes')[2].at === 30 && R.sortRuns(RR, 'newest')[0].at === 30;
  });
})(window.PantheonTest);
