// Tests for bounties as the game's log describes them (a mission's `jobs`, s59): their stages and words
// (app/js/engine/play.js) and the bounty records (app/js/engine/bounties.js), over made-up bounties.
'use strict';

(function (T) {
  const P = window.PantheonPlay, B = window.PantheonBounties;
  const job = (at, name, secs, opts) => {
    const o = opts || {}, stages = [];
    let t = at, standing = 0;
    ['DroneDefense', 'Exterminate', 'BaseSpy'].forEach((kind, i) => {
      const s = secs[i];
      if (s === undefined) return;
      const primedAt = t, startedAt = t + 10000, doneAt = s == null ? null : startedAt + s * 1000;
      if (doneAt != null && !(o.fail === i)) standing += 100 * (i + 1);
      stages.push({ kind, path: '/Lotus/Types/Gameplay/Venus/Encounters/Narmer/NarmerDynamic' + kind, primedAt, startedAt, doneAt,
        status: doneAt == null ? null : o.fail === i ? 'failed' : 'succeeded', bonus: doneAt == null ? null : (o.noBonus === i || o.fail === i) ? false : true,
        standing: doneAt == null ? null : standing });
      t = (doneAt || startedAt) + 5000;
    });
    return { at, name, job: '/Lotus/Types/Gameplay/Venus/Jobs/Narmer/NarmerVenusCullJobAssassinate', syndicate: 'Narmer', tier: 6, hub: 'SolarisUnitedHub1', stages, standing };
  };
  const a = job(1000, "MASTER'S VOICE (NARMER)", [120, 21, 30]);
  T('bounty runs: steps with names, fight times, travel, bonus and standing gained', () => {
    const s = P.jobSteps(a);
    return s.length === 3 && s[0].name === 'Drone Defense' && s[0].seconds === 120 && s[0].travel === 10 && s[2].name === 'Spy' &&
      s[1].bonus === true && s[1].standing === 300 && s[1].gained === 200 && s.every(x => x.done);
  });
  T('bounty runs: the name made readable and the hub named', () => P.jobTitle("MASTER'S VOICE (NARMER)") === "Master's Voice (Narmer)" && P.jobHub('SolarisUnitedHub1') === 'Fortuna' && P.jobHub('CetusHub4') === 'Cetus');
  T('bounty runs: in words, short and in full', () =>
    P.jobText(a, false) === "Master's Voice (Narmer): 3 of 3 stages, 3 bonuses" &&
    P.jobText(a, true) === "Master's Voice (Narmer): 3 of 3 stages, 3 bonuses; Drone Defense 2:00, Exterminate 0:21, Spy 0:30; 600 standing");
  T('bounty runs: a mission record\'s objective text uses its bounties', () => P.objectiveText(null, false, 'succeeded', { jobs: [a] }) === "Master's Voice (Narmer): 3 of 3 stages, 3 bonuses");
  const ms = [
    { startedAt: 900, missionType: 'MT_LANDSCAPE', squadMax: 1, jobs: [a] },
    { startedAt: 50000, missionType: 'MT_LANDSCAPE', squadMax: 1, steelPath: true, jobs: [job(50000, "MASTER'S VOICE (NARMER)", [100, 25, 40], { noBonus: 1 }), job(900000, 'GHOUL PURGE', [90, null])] },
    { startedAt: 2000000, missionType: 'MT_LANDSCAPE', squadMax: 3, jobs: [job(2000000, "MASTER'S VOICE (NARMER)", [60, 20, 20])] },
    { startedAt: 3000000, missionType: 'MT_LANDSCAPE', squadMax: 1, jobs: [job(3000000, "MASTER'S VOICE (NARMER)", [80, 30], { fail: 1 })] },
    { startedAt: 10, missionType: 'MT_EXTERMINATION' }];
  const runs = B.bountyRuns(ms);
  T('bounty runs: one row per bounty, newest first, missions without bounties left out', () =>
    runs.length === 5 && runs[0].at === 3000000 && runs[4].at === 1000 && runs[1].squad === 3 && runs.find(r => r.title === 'Ghoul Purge').complete === false);
  T('bounty runs: totals per bounty (stages, failed, bonuses, whole time, standing)', () => {
    const r = runs.find(x => x.at === 1000), f = runs[0];
    return r.complete && r.stagesDone === 3 && r.bonuses === 3 && r.seconds === (10 + 120 + 5 + 10 + 21 + 5 + 10 + 30) && r.fightSeconds === 171 && r.standing === 600 &&
      f.failed === 1 && !f.complete && f.stagesTotal === 2;
  });
  T('bounty runs: grouped by bounty, squad sizes apart, solo first', () => {
    const g = B.groupBounties(runs, 'bounty');
    return g.length === 3 && g[0].squad === 1 && g[g.length - 1].squad === 3 && g.find(x => x.part === "Master's Voice (Narmer) (tier 6)" && x.squad === 1).runs.length === 3;
  });
  T('bounty runs: bests (fastest full bounty, most standing, stage bests; a tie goes to the newer)', () => {
    const solo = runs.filter(r => r.squad === 1 && r.title !== 'Ghoul Purge'), b = B.bountyBests(solo);
    return b.fastest.at === 50000 && b.standing.at === 50000 && b.bonuses.at === 1000 && b.stages.Exterminate.seconds === 21 && b.stages.DroneDefense.seconds === 80 &&
      b.stages.DroneDefense.run.at === 3000000 && B.bountyRecordKeys(b).size === 3;
  });
  T('bounty runs: each stage kind, squad sizes apart, with bonus count and times', () => {
    const s = B.stageStats(runs), solo = s[0], ext = solo.kinds.find(k => k.kind === 'Exterminate');
    return s.length === 2 && solo.label === 'Solo' && ext.count === 4 && ext.done === 2 && ext.failed === 1 && ext.bonuses === 1 && ext.bestSeconds === 21 && ext.avgSeconds === 23;
  });
  T('bounty runs: sorted by fastest puts full bounties first', () => {
    const f = B.sortBounties(runs, 'fastest');
    return f[0].complete && f[0].at === 2000000 && !f[f.length - 1].complete && B.sortBounties(runs, 'standing')[0].standing === 600;
  });
})(window.PantheonTest);
