// Tests for a loadout's Overguard, Warframe by Warframe (app/js/engine/overguard.js, s57). The ability rows are the wiki
// table's own (labels, values, scaling) for Iron Skin, Light Verse, Final Verse and Naraemagi; event rates are made up:
// 6 enemies hit a cast, 6 near, 30 kills a minute, 6 casts a minute of each ability.
'use strict';

(function (T) {
  const O = window.PantheonOverguard;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps == null ? 1e-6 : eps) * Math.max(1, Math.abs(b));
  const row = (label, values, scalesWith, extra) => Object.assign({ field: scalesWith || 'misc', label, values, unit: '', scalesWith: scalesWith || null }, extra || {});
  const table = {
    frames: { Rhino: { abilities: ['Rhino Charge', 'Iron Skin', 'Roar', 'Rhino Stomp'] }, Frost: { abilities: ['Freeze', 'Ice Wave', 'Snow Globe', 'Avalanche'] },
      Dante: { abilities: ['Noctua', 'Light Verse', 'Dark Verse', 'Final Verse'] }, Narin: { abilities: ['Neote', 'Naraemagi', 'Hakchum', 'Nurinarim'] },
      Temple: { abilities: ['Pyrotechnics', 'Overdrive', 'Ripper\'s Wail', 'Exalted Solo'] } },
    abilities: {
      'Iron Skin': { stats: [row('base Overguard', [400, 600, 800, 1200], 'strength')] },
      'Light Verse': { stats: [row('Overguard gain', [200, 250, 300, 350], 'strength'), row('Overguard cap', [7500, 10000, 12500, 15000], 'strength')] },
      'Final Verse': { stats: [row('Overguard gain', [2250, 2500, 2750, 3000], 'strength', { tab: 'Triumph' }), row('Overguard cap', [7500, 10000, 12500, 15000], 'strength', { tab: 'Triumph' }),
        row('Overguard regen on kills and assists', [85, 90, 95, 100], 'strength', { tab: 'Triumph', unit: '/s' }), row('Overguard regen timer', [2], null, { tab: 'Triumph', unit: 's' })] },
      Naraemagi: { stats: [row('Shields Restored or Overguard granted', [40, 50, 60, 75], 'strength'), row('Overguard Cap', [9000, 11000, 13000, 15000], 'strength')] }
    }
  };
  const rates = { killsPerMinute: 30, enemiesHitPerCast: 6, enemiesNear: 6, castsPerMinute: 6 };
  const plan = o => O.plan(Object.assign({ table, rates, castsOf: () => 6, casts: 24 }, o));
  const src = (p, name) => p.sources.find(s => s.name === name);

  T('Overguard: Iron Skin is a pool of (1,200 + 2.5 x armour) x Strength, recast once it breaks: 600 armour at 130% is 3,510, nothing a second', () => {
    const p = plan({ frame: 'Rhino', strength: 1.3, armor: 600 }), s = src(p, 'Iron Skin');
    return near(s.pool, (1200 + 2.5 * 600) * 1.3) && s.kind === 'pool' && /breaks/.test(s.refill) && near(p.held, s.pool) && near(p.perSecond, 0) && p.cap === null;
  });
  T('Overguard: Ironclad Charge multiplies Rhino\'s armour by 1 + 50% x Strength for each enemy the Charge hit (6 at 100%: x4; at 150%: x5.5) before Iron Skin reads it', () => {
    const s = src(plan({ frame: 'Rhino', strength: 1, armor: 600, mods: ['Ironclad Charge'] }), 'Iron Skin');
    const s15 = src(plan({ frame: 'Rhino', strength: 1.5, armor: 600, mods: ['Ironclad Charge'] }), 'Iron Skin');
    return near(s.pool, 1200 + 2.5 * 600 * 4) && near(s15.pool, (1200 + 2.5 * 600 * 5.5) * 1.5) && s.multipliers.some(m => /Ironclad/.test(m));
  });
  T('Overguard: Reinforcing Stomp tops Iron Skin up by 4% an enemy (6: 24%) each Stomp, 6 Stomps a minute', () => {
    const s = src(plan({ frame: 'Rhino', strength: 1, armor: 0, mods: ['Reinforcing Stomp'] }), 'Iron Skin');
    return near(s.perSecond, 0.24 * 1200 * 6 / 60) && /tops it up/.test(s.refill);
  });
  T('Overguard: Light Verse adds 350 x Strength a cast without breaking, up to 15,000 x Strength', () => {
    const s = src(plan({ frame: 'Dante', strength: 1.5 }), 'Light Verse');
    return near(s.perCast, 525) && near(s.perSecond, 525 * 6 / 60) && near(s.cap, 22500) && s.kind === 'adds';
  });
  T('Overguard: Final Verse regenerates 100 x Strength a second for 2 s after each kill: 30 kills a minute keep it going all the time; 6 a minute a fifth of it', () => {
    const all = src(plan({ frame: 'Dante', strength: 1 }), 'Final Verse (Triumph)');
    const few = src(O.plan({ table, frame: 'Dante', strength: 1, rates: Object.assign({}, rates, { killsPerMinute: 6 }), castsOf: () => 0 }), 'Final Verse (Triumph)');
    return near(all.perSecond, 100 + 3000 * 6 / 60) && all.kind === 'regen' && near(few.perSecond, 100 * 0.2) && near(all.cap, 15000);
  });
  T('Overguard: Naraemagi takes all 10 Cold stacks from each enemy and fills shields first: 75 x 10 x 6 enemies x 6 casts a minute is 450 a second, less what fire takes off the shields', () => {
    const s = src(plan({ frame: 'Narin', strength: 1, shieldLoss: 200 }), 'Naraemagi'), none = src(plan({ frame: 'Narin', strength: 1, shieldLoss: 1000 }), 'Naraemagi');
    // A quarter of the time out of fire: then the shields are full and all 450 a second is Overguard.
    const calm = src(plan({ frame: 'Narin', strength: 1, shieldLoss: 1000, outOfFire: 0.25 }), 'Naraemagi');
    return near(s.perSecond, 450 - 200) && near(none.perSecond, 0) && near(calm.perSecond, 0.25 * 450) && near(s.perCast, 4500) && near(s.cap, 15000) && /shields first/.test(s.refill);
  });
  T('Overguard: Icy Avalanche gives (60 + 20% of Frost\'s armour) x Strength for each enemy hit, his passive adding 50 armour for each of 6 enemies with Cold; nothing without the augment', () => {
    const s = src(plan({ frame: 'Frost', strength: 2, armor: 300, mods: ['Icy Avalanche'] }), 'Icy Avalanche'), bare = src(plan({ frame: 'Frost', armor: 300 }), 'Icy Avalanche');
    return near(s.perCast, 6 * (60 + 0.2 * (300 + 300)) * 2) && near(s.perSecond, s.perCast * 6 / 60) && !bare;
  });
  T('Overguard: Rhythm Guard on the beat reaches 1,600 a cast; 24 casts a minute are 640 a second', () => {
    const s = src(plan({ frame: 'Temple', mods: ['Rhythm Guard'] }), 'Rhythm Guard');
    return near(s.perSecond, 1600 * 24 / 60) && !src(plan({ frame: 'Temple' }), 'Rhythm Guard');
  });
  T('Overguard: a Helminth Iron Skin on another Warframe counts the same way', () => {
    const p = plan({ frame: 'Frost', strength: 1, armor: 300, helminth: { ability: 'Iron Skin' } });
    return near(src(p, 'Iron Skin').pool, 1200 + 2.5 * 300);
  });
})(window.PantheonTest);
