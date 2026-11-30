// Audit findings N1, N3 and N5 (session s53): a melee weapon's heavy, slide and slam numbers from the wiki's weapon
// table where it has the weapon, and finisher damage by the wiki's Finisher page. Stand-in weapons and tables.
(function (T0) {
  const T = (name, fn) => T0('melee facts: ' + name, fn);
  const W = window.PantheonWeapon, types = W.TYPES;
  const dmg = o => types.map(t => o[t] || 0);
  const near = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
  const melee = (name, id, more) => Object.assign({ name, uniqueName: id, productCategory: 'Melee', damagePerShot: dmg({ Slash: 100 }), totalDamage: 100, criticalChance: 0.2, criticalMultiplier: 2, procChance: 0.1, fireRate: 1,
    heavyAttackDamage: 400, slideAttack: 200, slamRadialDamage: 300, heavySlamRadialDamage: 450, slamRadius: 6, heavySlamRadius: 7, windUp: 0.9, range: 2 }, more || {});
  const sword = melee('Sword', '/T/Sword'), glaive = melee('Glaive', '/T/Glaive'), war = melee('War', '/T/War'), other = melee('Unlisted', '/T/Other');
  const table = { data: {
    '/T/Sword': { name: 'Sword', base: 120, heavy: 600, slide: 75, slam: 240, slamRadius: 7, heavySlam: 360, heavySlamRadius: 8, reach: 2.5, windUp: 0.6, class: 'Sword' },
    '/T/Glaive': { name: 'Glaive', base: 164, heavy: 0, slide: 328, slam: 328, reach: 1.25, windUp: 1.2, class: 'Glaive' },
    '/T/War': { name: 'War', base: 250, heavy: 1500, slam: 500, reach: 3.2, windUp: 1.1, class: 'Heavy Blade' } } };
  const run = (w, mods) => W.computeWeapon({ weapon: w, mods: mods || [], conditions: {} });
  const withTables = fn => { W.useMeleeFacts(table); W.useFinishers({ data: { stealthBonusAtTopRank: 7, classes: { Sword: { ground: 10, stealth: 16, back: 8, front: 8 }, 'Heavy Blade': { ground: 12, stealth: 12, back: 8, front: 2 } }, weapons: {} } });
    try { return fn(); } finally { W.useMeleeFacts({}); W.useFinishers(null); } };

  T('N1 and N3: the wiki\'s heavy, slide, slam, reach and wind-up are used as multiples of its own normal attack; a thrown weapon has no heavy attack number; the slide attack is the game data\'s where it has one (the game\'s Arsenal lists that), the wiki\'s otherwise', () => withTables(() => {
    const s = run(sword), g = run(glaive), w = run(war), o = run(other), bare = run(Object.assign({}, sword, { slideAttack: 0 }));
    return near(s.heavy.multiplier, 5) && near(s.slide.multiplier, 2) && near(bare.slide.multiplier, 0.625) && near(s.slam.multiplier, 2) && near(s.slam.heavyMultiplier, 3) && s.slam.radius === 7 && s.slam.heavyRadius === 8 && near(s.heavy.windUp, 0.6) &&
      near(s.meleeExtra.range, 2.5) && s.meleeExtra.meleeFrom === 'wiki' &&
      g.heavy === null && near(g.slide.multiplier, 2) && near(g.slam.multiplier, 2) && near(g.slam.heavyMultiplier, 4.5) && g.slam.radius === 6 &&
      near(w.heavy.multiplier, 6) && near(w.slide.multiplier, 2) &&
      // Not in the wiki's table: the game data's own numbers, as before.
      near(o.heavy.multiplier, 4) && near(o.slide.multiplier, 2) && near(o.slam.multiplier, 3) && o.meleeExtra.meleeFrom === 'game data';
  }));

  T('N1: with no wiki table loaded every weapon keeps the game data\'s numbers', () => {
    const s = run(sword), g = run(glaive);
    return near(s.heavy.multiplier, 4) && near(g.heavy.multiplier, 4) && near(s.slide.multiplier, 2) && s.meleeExtra.finisher === null;
  });

  T('N5: a finisher is the hit times the multiple for its kind of weapon, times 8 for stealth on a fully ranked weapon; damage mods count whole, elemental mods for half', () => withTables(() => {
    const pressure = { name: 'Pressure Point', uniqueName: '/M/PP', compatName: 'Melee', levelStats: [{ stats: ['+100% Melee Damage'] }] };
    const heat = { name: 'Molten Impact', uniqueName: '/M/MI', compatName: 'Melee', levelStats: [{ stats: ['+100% <DT_FIRE_COLOR>Heat'] }] };
    const touch = { name: 'Finishing Touch', uniqueName: '/M/FT', compatName: 'Melee', levelStats: [{ stats: ['+60% Finisher Damage'] }] };
    const f0 = run(sword).meleeExtra.finisher, f1 = run(sword, [{ mod: pressure, rank: 0 }]).meleeExtra.finisher, f2 = run(sword, [{ mod: heat, rank: 0 }]).meleeExtra.finisher, f3 = run(sword, [{ mod: touch, rank: 0 }]).meleeExtra.finisher;
    const hb = run(war).meleeExtra.finisher;
    return f0.of === 'Sword' && near(f0.ground, 1000) && near(f0.stealth, 100 * 16 * 8) && near(f0.back, 100 * 8 * 8) && near(f0.front, 6400) && near(f0.stealthCritical, 100 * 16 * (8 + 2)) &&
      near(f1.ground, 2000) && near(f1.stealth, 25600) && near(f2.ground, 1500) && near(f2.stealth, 150 * 16 * 8) &&
      // Finishing Touch: one more multiplier (an assumption said on the page).
      (f3.bonus > 1 ? near(f3.ground, 1000 * f3.bonus) : true) &&
      near(hb.ground, 1200) && near(hb.back, 6400) && near(hb.front, 1600) &&
      // A kind of weapon the page does not list has no finisher numbers.
      run(glaive).meleeExtra.finisher === null && run(other).meleeExtra.finisher === null;
  }));

  // The check of the hit formula against the wiki's Damage/Calculation page (s53).
  T('a charged shot leaves at 1 / (charge time + 1 / fire rate), fire rate mods shortening both; the Arsenal\'s fire rate is kept beside it', () => {
    const bow = { name: 'Bow', uniqueName: '/T/Bow', productCategory: 'LongGuns', trigger: 'CHARGE', damagePerShot: dmg({ Puncture: 100 }), totalDamage: 100, criticalChance: 0.2, criticalMultiplier: 2, procChance: 0.1, fireRate: 1, magazineSize: 1, reloadTime: 0.6, multishot: 1 };
    const semi = Object.assign({}, bow, { uniqueName: '/T/Semi', trigger: 'SEMI' }), beam = Object.assign({}, bow, { uniqueName: '/T/Beam', trigger: 'HELD', magazineSize: 100, fireRate: 12 });
    const speed = { name: 'Speed Trigger', uniqueName: '/M/ST', compatName: 'Rifle', levelStats: [{ stats: ['+60% Fire Rate'] }] };
    W.useRateFacts({ data: { '/T/Bow': { chargeTime: 0.5 }, '/T/Semi': { chargeTime: 0.5 }, '/T/Beam': { ammoCost: 0.5 } } });
    try {
      const b = run(bow), bs = run(bow, [{ mod: speed, rank: 0 }]), s = run(semi), be = run(beam);
      const bonus = bs.arsenalFireRate - 1;
      return near(b.arsenalFireRate, 1) && near(b.fireRate, 1 / 1.5) && near(b.chargeTime, 0.5) && near(b.burstDps, b.perShot * b.avgCrit / 1.5) &&
        bonus > 0 && near(bs.fireRate, 1 / (0.5 / (1 + bonus) + 1 / (1 + bonus))) && near(bs.chargeTime, 0.5 / (1 + bonus)) &&
        // Only a weapon the game data marks as charged; a beam that uses half a round a tick has twice the shots in its magazine.
        near(s.fireRate, 1) && s.chargeTime === 0 && near(be.magazineShots, 200) && be.ammoCost === 0.5 && near(run(Object.assign({}, beam, { uniqueName: '/T/Other' })).magazineShots, 100);
    } finally { W.useRateFacts({}); }
  });

  T('damage over time: a tick is (the hit + 1) x 0.5 or 0.35 x the rest, as in the wiki\'s own examples', () => {
    const S = window.PantheonStatus;
    const ctx = more => Object.assign({ baseTotal: 40, damageBonus: 0, faction: 1, elementBonus: {}, statusDamage: 0, critMult: 1 }, more || {});
    return near(S.dotTick('Heat', ctx({ elementBonus: { Heat: 0.6 } })), 32.8) && near(S.dotTick('Electricity', ctx({ elementBonus: { Electricity: 1.5 } })), 51.25) &&
      near(S.dotTick('Toxin', ctx({ elementBonus: { Toxin: 2.25 }, faction: 1.55 })), (40 * 1.55 + 1) * 0.5 * 3.25 * 1.55) && near(S.dotTick('Gas', ctx()), 20.5) &&
      near(S.dotTick('Slash', ctx({ faction: 1.55 })), (40 * 1.55 + 1) * 0.35 * 1.55) &&
      // A critical hit's multiplier is in the seed, so the fixed 1 is not multiplied by it.
      near(S.dotTick('Slash', ctx({ critMult: 2 })), (80 + 1) * 0.35) && near(S.dotTick('Slash', ctx({ noOne: true })), 14);
  });
})(window.PantheonTest);
