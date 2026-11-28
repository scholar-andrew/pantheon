// Tests for the Warframe build synergy finder (app/js/engine/kit-synergy.js) over a made-up kit and made-up mods with
// DE's wording. Golden values worked by hand in the comments.
'use strict';

(function (T) {
  const B = window.PantheonAbilities, K = window.PantheonKitSynergy;
  const close = (a, b) => Math.abs(a - b) < 1e-9;
  const energy = v => ({ field: 'energy', scalesWith: 'efficiency', values: [v], unit: '' });
  // Testframe: no ability follows Range. Test Slow's slow is capped at 75% (a rule added for the test only), reached at
  // 150% Strength (50% at rank 3); Test Drain is channelled; Test Ultimate has an augment.
  const table = {
    frames: { Testframe: { type: 'Warframe', abilities: ['Test Blast', 'Test Slow', 'Test Drain', 'Test Ultimate'] } },
    abilities: {
      'Test Blast': { frame: 'Testframe', key: 1, cost: 25, stats: [energy(25), { field: 'strength', scalesWith: 'strength', values: [100, 200, 300, 400], unit: '', label: 'damage' }] },
      'Test Slow': { frame: 'Testframe', key: 2, cost: 50, augments: ['Slow Augment'], stats: [energy(50), { field: 'strength', scalesWith: 'strength', values: [20, 30, 40, 50], unit: '%', label: 'slow' }, { field: 'duration', scalesWith: 'duration', values: [10], unit: 's' }] },
      'Test Drain': { frame: 'Testframe', key: 3, cost: 25, channelled: true, stats: [energy(5), { field: 'duration', scalesWith: 'duration', values: [4], unit: 's', label: 'tick' }] },
      'Test Ultimate': { frame: 'Testframe', key: 4, cost: 100, augments: ['Ultimate Augment'], stats: [energy(100), { field: 'strength', scalesWith: 'strength', values: [1000], unit: '', label: 'damage' }, { field: 'duration', scalesWith: 'duration', values: [10], unit: 's' }] },
      Roarish: { frame: 'Other', key: 3, cost: 75, subsumable: true, augments: ['Roarish Augment'], stats: [energy(75), { field: 'strength', scalesWith: 'strength', values: [10, 15, 25, 50], unit: '%', label: 'damage bonus' }],
        helminth: { text: 'reduced', numbers: [{ scalesWith: 'strength', values: [2, 9, 15, 30], unit: '%', label: 'damage bonus' }] } },
      Elsewhere: { frame: 'Other', key: 1, cost: 25, augments: ['Lost Augment'], stats: [energy(25)] }
    }
  };
  const modOf = (name, lines) => ({ name, uniqueName: '/Test/' + name.replace(/\W/g, ''), levelStats: [{ stats: lines }] });
  const mod = (name, lines) => ({ mod: modOf(name, lines || []), rank: 0 });
  const withRule = fn => {
    B.RULES['Test Slow'] = { caps: [{ row: /slow/, max: 75 }] };
    try { return fn(); } finally { delete B.RULES['Test Slow']; }
  };
  const has = (r, level, re) => r.findings.some(f => f.level === level && re.test(f.title));

  T('kit synergy: Intensify + Blind Rage (229% Strength) move Test Blast and Test Ultimate (+15.1% for Intensify) and push Test Slow past its 75% cap (reached at 150%); Stretch is wasted (no Range here), Narrow Minded\'s Range drawback costs nothing; Blind Rage\'s Efficiency made back by Streamline + Fleeting Expertise (135%), Fleeting Expertise\'s Duration by Narrow Minded (139%), which lowers Test Drain\'s drain', () => withRule(() => {
    const mods = [
      mod('Intensify', ['+30% Ability Strength']), mod('Blind Rage', ['+99% Ability Strength', '-55% Ability Efficiency']),
      mod('Stretch', ['+45% Ability Range']), mod('Narrow Minded', ['+99% Ability Duration', '-66% Ability Range']),
      mod('Streamline', ['+30% Ability Efficiency']), mod('Fleeting Expertise', ['+60% Ability Efficiency', '-60% Ability Duration']),
      mod('Ultimate Augment'), mod('Lost Augment')];
    const built = B.buildStats({ mods });
    const r = K.kitInterplay({ table, frame: 'Testframe', built, mods });
    const intensify = r.sources.find(s => s.name === 'Intensify');
    // Strength 1 + 0.3 + 0.99 = 2.29; without Intensify 1.99: 400 x 2.29 / (400 x 1.99) - 1 = 0.1508 (the same for
    // Test Ultimate); Test Slow 50% x 1.99 = 99.5% is past 75% either way.
    return close(built.stats.strength, 2.29) && close(built.stats.efficiency, 1.35) && close(built.stats.duration, 1.39) &&
      intensify.moved === 2 && close(intensify.change, 2.29 / 1.99 - 1) && intensify.capped === 1 &&
      has(r, 'bad', /^Stretch: Range that no ability here follows/) && has(r, 'good', /^Narrow Minded: its Range drawback costs nothing/) &&
      has(r, 'info', /^Blind Rage: Efficiency drawback made back/) && has(r, 'info', /Fleeting Expertise: Duration drawback made back/) &&
      has(r, 'good', /^Duration 139% with Test Drain/) && !r.findings.some(f => /past 175%/.test(f.title)) &&
      has(r, 'info', /^Test Slow \(slow\) held at the cap \(reached at about 150% Strength\)/) &&
      has(r, 'good', /^Ultimate Augment augments Test Ultimate/) && has(r, 'bad', /^Lost Augment augments Elsewhere, which this kit does not have/) &&
      r.findings[0].level === 'bad' && r.usage.range.rows === 0 && r.usage.strength.rows === 3;
  }));

  T('kit synergy: Helminth Roarish in slot 2 replaces Test Slow (its augment now does nothing), follows the build\'s 130% Strength, is the weaker Helminth version; Precision Intensify on Test Ultimate counts, on a 4th ability that follows no Strength it is a conflict; Efficiency past 175% with nothing channelled is wasted; Duration under 100% with a channelled ability; with one channelled, past 175% still counts', () => withRule(() => {
    const mods = [mod('Intensify', ['+30% Ability Strength']), mod('Precision Intensify', ['+90% Ability Strength for your 4th Ability']), mod('Slow Augment'), mod('Roarish Augment')];
    const built = B.buildStats({ mods });
    const r = K.kitInterplay({ table, frame: 'Testframe', built, mods, helminth: { ability: 'Roarish', slot: 2 } });
    const roar = r.kit[1];
    // A second kit: the 4th ability is Test Drain's twin with no Strength; Efficiency 205%, Duration 40%.
    const t2 = JSON.parse(JSON.stringify(table));
    t2.frames.Testframe.abilities = ['Test Blast', 'Test Slow', 'Test Ultimate', 'Test Drain'];
    t2.abilities['Test Drain'].channelled = false;
    const mods2 = [mod('Precision Intensify', ['+90% Ability Strength for your 4th Ability']), mod('Streamline', ['+30% Ability Efficiency']), mod('Fleeting Expertise', ['+60% Ability Efficiency', '-60% Ability Duration']), mod('Efficient', ['+15% Ability Efficiency'])];
    const r2 = K.kitInterplay({ table: t2, frame: 'Testframe', built: B.buildStats({ mods: mods2 }), mods: mods2 });
    const t3 = JSON.parse(JSON.stringify(table));
    const r3 = K.kitInterplay({ table: t3, frame: 'Testframe', built: B.buildStats({ mods: [mods2[2]] }), mods: [] });
    return roar.helminth && roar.name === 'Roarish' && roar.replaced === 'Test Slow' &&
      has(r, 'bad', /^Slow Augment augments Test Slow, which Helminth replaced/) && has(r, 'good', /^Roarish Augment augments Roarish \(the Helminth ability\)/) &&
      has(r, 'good', /^Helminth Roarish follows your Strength \(130%\)/) && has(r, 'info', /^Helminth Roarish is weaker/) && has(r, 'info', /^Helminth replaces Test Slow \(ability 2\)/) &&
      has(r, 'good', /^Precision Intensify with Test Ultimate/) &&
      has(r2, 'bad', /^Precision Intensify: Test Drain does not follow Strength/) && has(r2, 'warn', /^30% Efficiency past 175% is wasted/) &&
      has(r3, 'warn', /^Duration 40% with Test Drain/) && has(r3, 'warn', /^Fleeting Expertise lowers Duration to 40%/) &&
      has(K.kitInterplay({ table, frame: 'Testframe', built: B.buildStats({ mods: mods2 }), mods: mods2 }), 'good', /^Efficiency past 175% with Test Drain/);
  }));

  T('kit synergy: a conditional source is listed as not counted until ticked; with no build nothing is flagged; a missing Helminth ability is noted', () => {
    const arcanes = [{ arcane: modOf('Molt Augmented', ['On Kill:\n+0.24% Ability Strength. Stacks up to 250x.']), rank: 0 }];
    const built = B.buildStats({ arcanes });
    const r = K.kitInterplay({ table, frame: 'Testframe', built, mods: [] });
    const empty = K.kitInterplay({ table, frame: 'Testframe' });
    const miss = K.kitInterplay({ table, frame: 'Testframe', helminth: { ability: 'Nope', slot: 1 } });
    return has(r, 'info', /^Molt Augmented: not counted/) && r.sources[0].moved === 0 && empty.findings.length === 0 &&
      has(miss, 'info', /^Helminth: Nope is not in the ability table/) && miss.kit[0].missing;
  });
})(window.PantheonTest);
