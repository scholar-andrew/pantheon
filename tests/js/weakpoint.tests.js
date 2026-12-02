// Tests for the damage gaps closed in s57 (redesign): weak points on status ticks, Primary Debilitate in the status
// fight, the headshot and weak point mods, and the triggered effects each figure names. Made-up weapons.
'use strict';

(function (T) {
  const S = window.PantheonStatus, W = window.PantheonWeapon, L = window.PantheonLadder, A = window.PantheonAttacks;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps || 1e-6) * Math.max(1, Math.abs(b));
  const plain = { Types: {} };
  const tm = (dt, type, cls) => W.typeMultiplier(dt, type, cls);
  const big = { faction: 'Grineer', health: 1e9, shield: 0, armor: 0 };
  const gun = extra => Object.assign({ name: 'Test Rifle', damagePerShot: [0, 0, 100], totalDamage: 100, criticalChance: 0, criticalMultiplier: 2, procChance: 1, fireRate: 1, productCategory: 'LongGuns', multishot: 1 }, extra || {});

  T('weak points: a bleed from a headshot ticks with the weak point multiplier (wiki Slash: body part and critical multipliers multiply): every hit on a x3 head, no crits: a tick is 0.35 x (100 x 3 + 1) against 0.35 x (100 + 1) (the fixed 1 of a tick is not multiplied), and the hits 3 times', () => {
    const body = W.computeWeapon({ weapon: gun(), mods: [], conditions: { weakPointShare: 0 } });
    const head = W.computeWeapon({ weapon: gun(), mods: [], conditions: { weakPointShare: 100, weakPointMultiplier: 3, weakPointHead: true } });
    const a = S.simulate([body], big, plain, tm, { seconds: 20 }), b = S.simulate([head], big, plain, tm, { seconds: 20 });
    return near(b.dealt.Slash / a.dealt.Slash, 301 / 101, 1e-6) && near(b.dealt.direct / a.dealt.direct, 3, 1e-6);
  });

  T('weak points: half the hits on the head gives the ticks the mix (0.5 x 1 + 0.5 x 3 = 2: (200 + 1) / 101); Meticulous Aim\'s -45% bodyshot damage lowers the body half\'s ticks too', () => {
    const half = W.computeWeapon({ weapon: gun(), mods: [], conditions: { weakPointShare: 50, weakPointMultiplier: 3, weakPointHead: true } });
    const none = W.computeWeapon({ weapon: gun(), mods: [], conditions: { weakPointShare: 0 } });
    const aim = { mod: { name: 'Meticulous Aim', compatName: 'Rifle', levelStats: [{ stats: ['+105% Headshot Damage', '-45% Bodyshot Damage'] }] }, rank: 0 };
    const meticulous = W.computeWeapon({ weapon: gun(), mods: [aim], conditions: { weakPointShare: 50, weakPointMultiplier: 3, weakPointHead: true } });
    const run = r => S.simulate([r], big, plain, tm, { seconds: 20 }).dealt.Slash;
    // Meticulous Aim: head 3 x (1 + 1.05) = 6.15, body 0.55: 0.5 x 0.55 + 0.5 x 6.15 = 3.35, so (335 + 1) / 101.
    return near(run(half) / run(none), 201 / 101, 1e-6) && near(run(meticulous) / run(none), 336 / 101, 1e-6);
  });

  T('Primary Debilitate: once Gas holds its 10 stacks, each more Gas status also lands Heat or Toxin (half each at 100%); without the arcane, or before 10 stacks, nothing more', () => {
    const rule = W.arcaneRule('If an enemy has 10 stacks of a combined Status Effect, inflicting the same Status Effect again has a 100% chance to inflict one of the base Elements', 1);
    const eff = rule && rule.effects[0];
    const gas = W.computeWeapon({ weapon: gun({ damagePerShot: [0, 0, 0], totalDamage: 100 }), mods: [] });
    // A Gas-only result: its status weights all Gas.
    const base = Object.assign({}, gas, { perType: { Gas: 100 }, statusWeights: { Gas: 1 }, statusChance: 1, fireRate: 4, magazine: 0, magazineShots: 0, reload: 0 });
    const withIt = Object.assign({}, base, { ruleProcs: [eff] });
    const a = S.simulate([base], big, plain, tm, { seconds: 10 }), b = S.simulate([withIt], big, plain, tm, { seconds: 10 });
    const short = S.simulate([withIt], big, plain, tm, { seconds: 2 });   // 8 Gas statuses in 2 s: never 10 stacks
    return eff && eff.stat === 'procCombined' && eff.stacks === 10 && near(eff.value, 1)
      && !a.procsPerSecond.Heat && b.procsPerSecond.Heat > 0 && near(b.procsPerSecond.Heat, b.procsPerSecond.Toxin, 1e-9) && b.dealt.Heat > 0 && b.dealt.Toxin > 0
      && !short.procsPerSecond.Heat;
  });

  T('headshot mods: Combat Reload\'s reload speed counts with weak point hits; Eximus Advantage, Deadly Maneuvers and Tenacious Bond are understood but not counted (not "unknown")', () => {
    const fx = text => W.modEffects({ name: 'X', compatName: 'Shotgun', levelStats: [{ stats: [text] }] }, 0);
    const cr = fx('If 5 pellets are headshots, increase reload speed by +120% for 3s.');
    const ex = fx('Headshots on Eximus enemies increase Secondary Damage by +600% for 10 secs.');
    const dm = fx('On Dodge, gain 400% Headshot Critical Chance for your next 2 shots.');
    const c = cr.conditional[0];
    return c && /Headshot/.test(c.trigger) && c.effects[0].stat === 'reloadSpeed' && near(c.effects[0].value, 1.2) && !cr.unknown.length
      && !ex.unknown.length && !dm.unknown.length;
  });

  T('figures name their triggered effects: Galvanized Chamber\'s kill stacks are listed under the target figure when set, under the ramp always, never under the Arsenal figure', () => {
    const gc = { mod: { name: 'Galvanized Chamber', compatName: 'Rifle', levelStats: [{ stats: ['+80% Multishot', 'On Kill:\r\n+30% Multishot for 20s. Stacks up to 5x.'] }] }, rank: 0 };
    const enemy = { name: 'Test Dummy', faction: 'Grineer', health: 2000, shield: 0, armor: 0 };
    const at = stacks => L.primary({ W, A, S, build: { weapon: gun({ procChance: 0 }), mods: [gc], conditions: { galvanizedStacks: stacks } }, mode: null, target: enemy, damage: plain, strip: 0, rampSeconds: 10 });
    const none = at(0), two = at(2);
    const g = two.target.triggered[0];
    return none.arsenal.triggered.length === 0 && none.target.triggered.length === 0 && none.ramp.triggered.length === 1
      && g && g.name === 'Galvanized Chamber' && g.stacks === 2 && g.of === 5 && none.ramp.triggered[0].stacks === 5;
  });
})(window.PantheonTest);
