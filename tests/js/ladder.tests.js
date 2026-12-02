// Tests for the Build page's three main figures and what each slot adds (app/js/engine/ladder.js). Made-up weapons.
'use strict';

(function (T) {
  const L = window.PantheonLadder, W = window.PantheonWeapon, A = window.PantheonAttacks, S = window.PantheonStatus;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps || 1e-6) * Math.max(1, Math.abs(b));
  const plain = { Types: {} };
  const gun = extra => Object.assign({ name: 'Test Rifle', damagePerShot: [100, 0, 0], totalDamage: 100, criticalChance: 0, criticalMultiplier: 2, procChance: 0, fireRate: 2, productCategory: 'LongGuns', multishot: 1 }, extra || {});
  const mod = (name, lines) => ({ mod: { name, compatName: 'Rifle', levelStats: [{ stats: lines }] }, rank: 0 });
  const enemy = { name: 'Test Dummy', faction: 'Grineer', health: 2000, shield: 0, armor: 0 };
  const run = (build, target) => L.primary({ W, A, S, build, mode: null, target, damage: plain, strip: 0 });

  T('ladder: Arsenal damage is the Arsenal build\'s damage a second; without a target there is no second or third figure', () => {
    const b = { weapon: gun(), mods: [mod('Serration', ['+100% Damage'])] };
    const p = run(b, null);
    // 100 x 2 (Serration) x 2 shots a second = 400.
    return near(p.arsenal.value, 400, 1e-9) && near(p.arsenal.perShot, 200, 1e-9) && p.target === null && p.ramp === null;
  });

  T('ladder: on a target with no armour and no status, the target figure is health / time to kill and the ramp matches it', () => {
    const p = run({ weapon: gun(), mods: [] }, enemy);
    return near(p.target.value, 200, 1e-9) && near(p.target.ttk, 10, 1e-9) && Math.abs(p.ramp.value - 200) / 200 < 0.02 && p.ramp.statusShare === 0;
  });

  T('ladder: status damage over time is in the ramp only, and makes it higher than the target figure', () => {
    const p = run({ weapon: gun({ damagePerShot: [0, 0, 100], procChance: 1 }), mods: [] }, enemy);
    return p.ramp.value > p.target.value * 1.2 && p.ramp.statusShare > 0.1 && p.ramp.includes.status === 'yes' && p.target.includes.status === 'no' && p.arsenal.includes.status === 'no';
  });

  T('ladder: every figure says yes, no or a few words for every thing a figure can count', () => {
    const p = run({ weapon: gun(), mods: [] }, enemy);
    return [p.arsenal, p.target, p.ramp].every(f => L.INCLUDES.every(i => typeof f.includes[i.key] === 'string' && f.includes[i.key].length > 0))
      && p.arsenal.includes.conditionals === 'no' && p.target.includes.conditionals === 'as set' && p.ramp.includes.conditionals === 'all on';
  });

  T('ladder: the ramp curve has a rate a second and says when it reached 90% of the final rate', () => {
    const p = run({ weapon: gun({ damagePerShot: [0, 0, 100], procChance: 1 }), mods: [] }, enemy);
    const c = p.ramp.curve;
    return c.length >= L.RAMP_SECONDS - 1 && c.every(x => x.rate >= 0) && p.ramp.rampTime > 1 && p.ramp.rampTime <= L.RAMP_SECONDS && c[c.length - 1].rate > c[0].rate;
  });

  T('ladder: a damage mod adds half of the Arsenal figure when it doubles the damage; an empty build lists no slots', () => {
    const b = { weapon: gun(), mods: [mod('Serration', ['+100% Damage']), null] };
    const s = L.slotShares({ W, A, S, build: b, mode: null, target: enemy, damage: plain, strip: 0 });
    return s.length === 1 && s[0].key === 'mod0' && near(s[0].arsenal, 0.5, 1e-9) && near(s[0].target, 0.5, 1e-9) && Math.abs(s[0].ramp - 0.5) < 0.02
      && L.slotShares({ W, A, S, build: { weapon: gun(), mods: [] }, mode: null, target: null, damage: plain, strip: 0 }).length === 0;
  });

  T('ladder: the ramp fight runs as long as asked (one of the choices, else 30 s), and a status build ramps higher over a longer fight', () => {
    const b = { weapon: gun({ damagePerShot: [0, 0, 100], procChance: 1 }), mods: [] };
    const at = s => L.primary({ W, A, S, build: b, mode: null, target: enemy, damage: plain, strip: 0, rampSeconds: s }).ramp;
    const r10 = at(10), r60 = at(60), def = at(undefined), odd = at(17);
    return L.rampLength(undefined) === 30 && L.rampLength('60') === 60 && L.rampLength(17) === 30 && L.RAMP_CHOICES.includes(30)
      && r10.seconds === 10 && r10.curve.length === 10 && r60.seconds === 60 && def.seconds === 30 && odd.seconds === 30
      && r60.value >= r10.value && r10.window === 5;
  });

  T('ladder: shares are written as the tiles write them', () => L.shareText(0.123) === '+12%' && L.shareText(-0.03) === '−3%' && L.shareText(0) === '0%' && L.shareText(null) === '—');
})(window.PantheonTest);
