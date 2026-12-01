// Pantheon engine: Thoth's ledger, the learning set behind build grades (pure functions).
// The owner asked for grades (S+ ... F) with a reference behind them. No source defines such a scale, so Pantheon
// learns it from the owner's own ratings: every build in the ledger is measured the same way (benchmark enemies,
// how much the mods multiply the bare weapon, the audit's findings), the owner rates some of them, and a grade is
// suggested only from rated builds that resemble the new one. Plain statistics, no AI (rule C7).
'use strict';

(function (global) {
  const GRADES = ['S+', 'S', 'S-', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F'];
  // One enemy per main faction from the wiki table, at level 50 and at level 200 on the Steel Path.
  const BENCHMARKS = [
    { key: 'grineer', name: 'Heavy Gunner' }, { key: 'corpus', name: 'Corpus Tech' },
    { key: 'infested', name: 'Ancient Healer' }, { key: 'orokin', name: 'Corrupted Heavy Gunner' }
  ];
  // (The key 'sp100' is kept: samples already rated carry it. It was "level 100 plus Steel Path's 100"; it is level 200.)
  const LEVELS = [{ key: '50', level: 50, steelPath: false }, { key: 'sp100', level: 200, steelPath: true }];
  // The metrics a sample keeps (all numbers). bench_<faction>_<level> = effective DPS against that enemy.
  const METRIC_KEYS = ['burstDps', 'sustainedDps', 'modGain', 'critChance', 'critMultiplier', 'statusChance', 'avgCrit', 'filledSlots', 'findingsBad', 'findingsWarn', 'benchMean']
    .concat(...BENCHMARKS.map(b => LEVELS.map(l => 'bench_' + b.key + '_' + l.key)));

  // measure(build, tools) -> metrics. tools: { evaluate(build, benchmark|null) -> { dps, result }, bare(build) -> build
  // without mods, arcanes or conditions, audit(build) -> { findings } (optional) }.
  function measure(build, tools) {
    const own = tools.evaluate(build, null);
    const bare = tools.evaluate(tools.bare(build), null);
    const r = own.result || {};
    const m = {
      burstDps: own.dps, sustainedDps: r.sustainedDps == null ? own.dps : r.sustainedDps,
      modGain: bare.dps > 0 ? own.dps / bare.dps : 0,
      critChance: r.critChance || 0, critMultiplier: r.critMultiplier || 0, statusChance: r.statusChance || 0, avgCrit: r.avgCrit || 0,
      filledSlots: (build.mods || []).filter(s => s && s.mod).length, findingsBad: 0, findingsWarn: 0
    };
    const logs = [];
    for (const b of BENCHMARKS) for (const l of LEVELS) {
      const v = tools.evaluate(build, { name: b.name, level: l.level, steelPath: l.steelPath });
      m['bench_' + b.key + '_' + l.key] = v ? v.dps : 0;
      if (v && v.dps > 0) logs.push(Math.log10(v.dps));
    }
    m.benchMean = logs.length ? Math.pow(10, logs.reduce((a, x) => a + x, 0) / logs.length) : 0; // geometric mean
    if (tools.audit) {
      const a = tools.audit(build);
      m.findingsBad = a.findings.filter(f => f.level === 'bad').length;
      m.findingsWarn = a.findings.filter(f => f.level === 'warn').length;
    }
    return m;
  }

  const median = xs => { const s = xs.slice().sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

  // The reference: for each grade, how many builds and what their numbers look like (medians).
  function reference(samples) {
    const out = [];
    for (const g of GRADES) {
      const rated = samples.filter(s => s.grade === g && s.metrics);
      if (!rated.length) continue;
      out.push({ grade: g, count: rated.length, modGain: median(rated.map(s => s.metrics.modGain)), benchMean: median(rated.map(s => s.metrics.benchMean)),
        sp: median(rated.map(s => s.metrics.bench_grineer_sp100)), findingsBad: median(rated.map(s => s.metrics.findingsBad)) });
    }
    return out;
  }

  // A suggested grade from the rated builds most like this one: same weapon class first, distance on the log of
  // the benchmark mean and of the mod gain. Returns null until there are enough rated builds to say anything.
  const MIN_RATED = 12, K = 7;
  function suggest(metrics, samples, weaponClass) {
    const rated = samples.filter(s => s.grade && GRADES.includes(s.grade) && s.metrics && s.metrics.benchMean > 0 && s.metrics.modGain > 0);
    if (rated.length < MIN_RATED || !(metrics.benchMean > 0) || !(metrics.modGain > 0)) return { grade: null, rated: rated.length, needed: MIN_RATED };
    const pool = rated.filter(s => s.weaponClass === weaponClass).length >= K ? rated.filter(s => s.weaponClass === weaponClass) : rated;
    const d = s => Math.hypot(Math.log10(s.metrics.benchMean) - Math.log10(metrics.benchMean), Math.log10(s.metrics.modGain) - Math.log10(metrics.modGain));
    const near = pool.map(s => ({ s, d: d(s) })).sort((a, b) => a.d - b.d).slice(0, K);
    // Weighted average of grade positions (closer builds count more), rounded to a grade.
    let wsum = 0, gsum = 0;
    for (const n of near) { const w = 1 / (n.d + 0.05); wsum += w; gsum += w * GRADES.indexOf(n.s.grade); }
    const pos = Math.round(gsum / wsum);
    const spread = Math.max(...near.map(n => GRADES.indexOf(n.s.grade))) - Math.min(...near.map(n => GRADES.indexOf(n.s.grade)));
    return { grade: GRADES[Math.min(GRADES.length - 1, Math.max(0, pos))], rated: rated.length, from: near.length, sameClass: pool !== rated, spread,
      sure: spread <= 2 ? 'fairly sure' : spread <= 5 ? 'unsure' : 'very unsure' };
  }

  const api = { GRADES, BENCHMARKS, LEVELS, METRIC_KEYS, measure, reference, suggest, MIN_RATED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonLedger = api;
})(typeof window !== 'undefined' ? window : globalThis);
