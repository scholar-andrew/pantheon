// Tests for a Warframe build's uptime (app/js/engine/uptime.js, plan 20 step 2d, s42). Costs, durations and drains
// are the abilities' wiki numbers at rank 3; the sustain texts are DE's own; the event rates are uptime.js's BASELINE.
// Worked by hand in each test's comment.
'use strict';

(function (T) {
  const U = window.PantheonUptime, S = window.PantheonSustain;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps == null ? 1e-6 : eps);
  const dur = values => ({ field: 'duration', scalesWith: 'duration', values, unit: 's' });
  const table = {
    frames: {
      Mirage: { type: 'Warframe', abilities: ['Eclipse'] },
      Testframe: { type: 'Warframe', abilities: ['Glow', 'Blessing'] },
      Lavos: { type: 'Warframe', abilities: ['Ophidian Bite'] },
      Radframe: { type: 'Warframe', abilities: ['Rad Burst'] }
    },
    abilities: {
      Eclipse: { frame: 'Mirage', key: 3, cost: 25, stats: [{ field: 'energy', values: [25], scalesWith: 'efficiency' }, Object.assign(dur([10, 15, 20, 25]), { label: null })] },
      'Exalted Blade': { frame: 'Excalibur', key: 4, cost: 25, channelled: true, stats: [] },
      Gloom: { frame: 'Sevagoth', key: 3, cost: 50, channelled: true, stats: [] },
      Fireball: { frame: 'Ember', key: 1, cost: 25, stats: [{ field: 'strength', scalesWith: 'strength', values: [100, 200, 300, 400], damageTypes: ['Heat'], label: 'damage' }] },
      'Ophidian Bite': { frame: 'Lavos', key: 1, cost: 8, costType: 'time', stats: [] },
      Glow: { frame: 'Testframe', key: 1, cost: 25, stats: [Object.assign(dur([10, 15, 20, 25]), { label: 'buff duration' })] },
      Blessing: { frame: 'Testframe', key: 4, cost: 100, stats: [Object.assign(dur([4, 6, 8, 10]), { label: 'buff duration' })] },
      'Rad Burst': { frame: 'Radframe', key: 1, cost: 25, stats: [{ field: 'strength', scalesWith: 'strength', values: [100, 200, 300, 400], damageTypes: ['Radiation'], label: 'damage' }] }
    }
  };
  const need = (n, stats, want) => U.abilityNeed(Object.assign({ name: n }, table.abilities[n]), stats || {}, { want });

  T('uptime: a kept-up ability needs cost / duration: Eclipse 25 energy every 25 s = 1 a second; 130% Efficiency 0.7; 200% Duration 0.5', () => {
    return near(need('Eclipse').perSecond, 1) && need('Eclipse').how === 'duration' && near(need('Eclipse', { efficiency: 1.3 }).perSecond, 0.7) && near(need('Eclipse', { duration: 2 }).perSecond, 0.5);
  });
  T('uptime: channelled drain x max((200% - Efficiency) / Duration, 25%): Exalted Blade 2.5 a second, 0.625 at 175% Efficiency; Gloom 0.75 per enemy x 6 near = 4.5', () => {
    return near(need('Exalted Blade').perSecond, 2.5) && near(need('Exalted Blade', { efficiency: 1.75 }).perSecond, 0.625) && near(need('Gloom').perSecond, 4.5) && need('Gloom').how === 'channelled';
  });
  T('uptime: an ability with no duration is cast every 10 s: Fireball 25 x 6 a minute = 2.5 a second; Lavos runs on cooldowns, no energy, and scores 10', () => {
    const lav = U.evaluate({ table, frame: 'Lavos', abilityStats: {} });
    return near(need('Fireball').perSecond, 2.5) && need('Fireball').how === 'cast' && lav.runsOn === 'cooldown' && lav.score === 10 && U.card(lav).headline === 'Runs on cooldowns';
  });

  // DE's own texts for the mods and the aura.
  const entries = [].concat(
    S.read(['Health pickups give +110% Energy. Energy pickups give +110% Health.'], { name: 'Equilibrium', kind: 'mod' }),
    S.read(['Squad receives +0.6 Energy Regen/s'], { name: 'Energy Siphon', kind: 'aura' }),
    S.read(['Each Radiation Status Effect inflicted on enemies by Abilities gives a 6% chance to drop a Universal Orb on enemy death.'], { name: 'Arcane Universal Fallout', kind: 'arcane' }),
    S.read(['Squad receives +0.6 Energy Regen/s'], { name: 'Wellspring', kind: 'focus' }).map(e => Object.assign(e, { trigger: { key: 'always', detail: null, general: true } })));
  const run = (frame, build, extra) => U.evaluate(Object.assign({ table, frame, abilityStats: {}, frameStats: { stats: { energy: 300 }, regen: { energy: 0 } }, entries, build }, extra || {}));

  T('uptime: 2 Energy Orbs a minute from enemies (0.83), Energy Siphon 0.6 and Equilibrium 110% of 3 Health Orbs (50 health each) a minute (2.75) make 4.18 a second: Glow (1) kept, Blessing (10) not: 1 of 2 up, 3.8 / 10, needs energy help', () => {
    const u = run('Testframe', { mods: ['Equilibrium', 'Energy Siphon'] });
    const c = U.card(u);
    return near(u.needed, 11) && near(u.made, 0.6 + 2.75 + 50 / 60) && u.kept === 1 && u.wanted === 2 && u.score === 3.8 && c.headline === 'Needs energy help' &&
      c.lines[0] === 'Keeps 1 of its 2 abilities up on its own · 3.8 / 10' && c.lines[1] === 'Runs on energy · needs 11 a second, makes 4.2' && /Equilibrium \+2\.8/.test(c.lines[2]) && /Energy Orbs from enemies \+0\.8/.test(c.lines[2]);
  });
  T('uptime: Universal Fallout counts on a kit that deals Radiation: half of 30 kills a minute x 6% = 0.9 Universal Orbs a minute, 25 energy each = 0.375 a second; none on a kit without it', () => {
    const rad = run('Radframe', { arcanes: ['Arcane Universal Fallout'] }), plain = run('Testframe', { arcanes: ['Arcane Universal Fallout'] });
    const uf = rad.sources.find(s => s.name === 'Arcane Universal Fallout');
    return uf && near(uf.perSecond, 0.375) && near(rad.orbs.energy, 2 + 0.9) && !plain.sources.some(s => s.name === 'Arcane Universal Fallout');
  });
  T('uptime: a kit that runs on shields is budgeted in shields: Pillage 150 every 10 s = 15 a second, against recharge between fights (15 + 5% of 1,780) x 25% = 26 and 2 Energy Orbs a minute at 25 shields each (her passive) = 0.83', () => {
    const t = { frames: { Hildryn: { type: 'Warframe', abilities: ['Pillage'] } }, abilities: { Pillage: { frame: 'Hildryn', key: 2, cost: 150, costType: 'shield', stats: [] } } };
    const passive = S.applyKit([{ id: 'p', name: 'Hildryn passive', kind: 'passive', frame: 'Hildryn', gives: [{ resource: 'shield', amount: null, unit: null }], trigger: { key: 'shield-break' }, settled: false }], window.PantheonSustainKit).entries;
    const u = U.evaluate({ table: t, frame: 'Hildryn', abilityStats: {}, frameStats: { stats: { energy: 0, shield: 1780 }, regen: { energy: 0 } }, entries: passive, build: {} });
    return u.runsOn === 'shield' && near(u.needed, 15) && near(u.made, 26 + 25 * 2 / 60) && u.score === 10 && /^Runs on shields · needs 15 a second, makes 27$/.test(U.card(u).lines[1]);
  });
  T('uptime: a Focus way is outside help: Wellspring\'s energy is shown but left out of the score (Eclipse 1 a second against 0.83 from dropped orbs: 8.3 / 10)', () => {
    const u = run('Mirage', { focus: ['Wellspring'] });
    return near(u.outside, 0.6) && near(u.made, 50 / 60) && u.score === 8.3 && /Wellspring \+0\.6 \(outside help\)/.test(U.card(u).lines[2]);
  });
})(window.PantheonTest);
