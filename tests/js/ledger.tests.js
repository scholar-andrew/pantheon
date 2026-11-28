// Tests for Thoth's ledger (app/js/engine/ledger.js): the learning set behind build grades.
'use strict';

(function (T) {
  const L = window.PantheonLedger, W = window.PantheonWeapon;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps || 1e-6) * Math.max(1, Math.abs(b));
  const braton = { name: 'Braton', damagePerShot: [7.92, 7.92, 8.16], totalDamage: 24, criticalChance: 0.12, criticalMultiplier: 1.6, procChance: 0.06, fireRate: 8.75, productCategory: 'LongGuns', magazineSize: 45, reloadTime: 2, multishot: 1 };
  const serration = { name: 'Serration', levelStats: [{ stats: ['+165% Damage'] }] };
  const build = { weapon: braton, mods: [{ mod: serration, rank: 0 }, null, null, null, null, null, null, null], conditions: {} };
  // Benchmarks: every enemy the same plain target, DPS = burst; the real page uses the wiki's enemies.
  const tools = {
    evaluate: (b, bench) => { const r = W.computeWeapon(b); return { dps: r.burstDps * (bench && bench.steelPath ? 0.5 : 1), result: r }; },
    bare: b => Object.assign({}, b, { mods: new Array(8).fill(null) }),
    audit: () => ({ findings: [{ level: 'bad' }, { level: 'warn' }, { level: 'warn' }] })
  };
  const sample = (grade, benchMean, modGain, cls) => ({ grade, weaponClass: cls || 'Rifle', metrics: { benchMean, modGain, bench_grineer_sp100: benchMean / 2, findingsBad: 0 } });

  T('ledger: a build is measured the same way every time (mod gain, benchmarks, findings)', () => {
    const m = L.measure(build, tools);
    // Serration alone: 2.65x the bare Braton; 8 benchmarks, half of them at half DPS -> geometric mean x sqrt(0.5).
    return near(m.modGain, 2.65) && m.filledSlots === 1 && m.findingsBad === 1 && m.findingsWarn === 2 &&
      near(m.bench_grineer_50, m.burstDps) && near(m.bench_grineer_sp100, m.burstDps / 2) && near(m.benchMean, m.burstDps * Math.sqrt(0.5)) &&
      Object.keys(m).every(k => L.METRIC_KEYS.includes(k));
  });
  T('ledger: grades run S+ to F with + and -', () => L.GRADES.length === 16 && L.GRADES[0] === 'S+' && L.GRADES[15] === 'F' && L.GRADES.includes('B-'));
  T('ledger: the reference gives each rated grade its count and medians', () => {
    const ref = L.reference([sample('A', 1000, 3), sample('A', 3000, 5), sample('A', 2000, 4), sample('C', 100, 1.5), sample('', 99999, 99)]);
    const a = ref.find(r => r.grade === 'A');
    return ref.length === 2 && a.count === 3 && a.benchMean === 2000 && a.modGain === 4 && ref[0].grade === 'A';
  });
  T('ledger: no suggestion until 12 builds are rated', () => {
    const s = L.suggest({ benchMean: 1000, modGain: 3 }, [sample('A', 1000, 3), sample('B', 500, 2)], 'Rifle');
    return s.grade === null && s.rated === 2 && s.needed === 12;
  });
  T('ledger: the suggestion follows the most similar rated builds', () => {
    const set = [];
    for (let i = 0; i < 8; i++) set.push(sample('S', 20000 * (1 + i / 50), 12));
    for (let i = 0; i < 8; i++) set.push(sample('C', 300 * (1 + i / 50), 2));
    const high = L.suggest({ benchMean: 21000, modGain: 12 }, set, 'Rifle'), low = L.suggest({ benchMean: 310, modGain: 2 }, set, 'Rifle');
    return high.grade === 'S' && low.grade === 'C' && high.sure === 'fairly sure' && high.from === 7;
  });
  T('ledger: same weapon type is preferred when there are enough rated', () => {
    const set = [];
    for (let i = 0; i < 8; i++) set.push(sample('A', 1000, 3, 'Melee'));
    for (let i = 0; i < 8; i++) set.push(sample('D', 1000, 3, 'Rifle'));
    return L.suggest({ benchMean: 1000, modGain: 3 }, set, 'Melee').grade === 'A' && L.suggest({ benchMean: 1000, modGain: 3 }, set, 'Rifle').grade === 'D';
  });
})(window.PantheonTest);
