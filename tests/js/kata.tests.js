// Tests for Kata calibration (feature D3): the arsenal-screen numbers Pantheon expects, and the comparison.
'use strict';

(function (T) {
  const W = window.PantheonWeapon;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps || 1e-6) * Math.max(1, Math.abs(b));
  const mod = (name, stats) => ({ name, compatName: 'Rifle', levelStats: [{ stats }] });
  const braton = { name: 'Braton', uniqueName: '/Lotus/Weapons/Tenno/Rifle/Rifle', damagePerShot: [7.9200001, 7.9200001, 8.1599998, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], totalDamage: 24, criticalChance: 0.12, criticalMultiplier: 1.6, procChance: 0.060000002, fireRate: 8.75, productCategory: 'LongGuns', magazineSize: 45, reloadTime: 2, multishot: 1 };
  const fragor = { name: 'Fragor', damagePerShot: [140, 30.000002, 29.999996], totalDamage: 200, criticalChance: 0.2, criticalMultiplier: 2, procChance: 0.1, fireRate: 0.83333337, productCategory: 'Melee', heavyAttackDamage: 1200 };
  const serration = mod('Serration', ['+165% Damage']);
  const galvChamber = mod('Galvanized Chamber', ['+80% Multishot', 'On Kill:\r\n+30% Multishot for 20s. Stacks up to 5x.']);
  const merciless = { name: 'Primary Merciless', levelStats: [{ stats: ['On Kill:\r\n+30% Damage for 4s. Stacks up to 12x.\r\n+30% Reload Speed', '+30% Reload Speed'] }] };
  const avenger = { name: 'Arcane Avenger', uniqueName: '/Lotus/Upgrades/CosmeticEnhancers/Defensive/CritChanceOnDamage', levelStats: [{ stats: ['On Damaged:\r\n21% chance for +45% Critical Chance for 12s'] }] };
  const get = (rows, key) => (rows.find(r => r.key === key) || {}).value;

  T('Kata: arsenal numbers leave out everything triggered (stacks, arcane stacks, Warframe arcanes)', () => {
    const rows = W.kataExpected({ weapon: braton, mods: [{ mod: serration, rank: 0 }, { mod: galvChamber, rank: 0 }], arcane: { mod: merciless, rank: 0 },
      frameArcanes: [{ mod: avenger, rank: 0, active: true }], conditions: { galvanizedStacks: 5, arcaneStacks: 12 } });
    // Arsenal total: 24 (no 1/32 rounding) x 2.65 x 1.8 multishot = 114.48.
    return near(get(rows, 'damage'), 114.48) && near(get(rows, 'multishot'), 1.8) && near(get(rows, 'critChance'), 12) && near(get(rows, 'reload'), 2 / 1.3) && get(rows, 'magazine') === 45;
  });
  T('Upgrade screen: each damage type is listed for one projectile, with nothing triggered; their sum times multishot is the total', () => {
    const cold = mod('Cryo Rounds', ['+90% <DT_FREEZE_COLOR>Cold']);
    const build = { weapon: braton, mods: [{ mod: serration, rank: 0 }, { mod: galvChamber, rank: 0 }, { mod: cold, rank: 0 }], arcane: { mod: merciless, rank: 0 }, conditions: { galvanizedStacks: 5, arcaneStacks: 12 } };
    const d = W.arsenalDamage(build), by = t => (d.find(x => x.type === t) || {}).value, sum = d.reduce((a, x) => a + x.value, 0);
    // Impact 7.92 x 2.65; Cold 24 x 0.9 x 2.65; the order is the game's (physical first).
    return d.map(x => x.type).join() === 'Impact,Puncture,Slash,Cold' && near(by('Impact'), 7.92 * 2.65, 1e-5) && near(by('Cold'), 24 * 0.9 * 2.65, 1e-5) &&
      near(sum * 1.8, get(W.kataExpected(build), 'damage'), 1e-6) && W.arsenalDamage({ weapon: braton, mods: [] }).length === 3;
  });
  T('Upgrade screen: beside the arsenal number, the same with every conditional of the build on (kill and arcane stacks, Warframe arcanes)', () => {
    const build = { weapon: braton, mods: [{ mod: serration, rank: 0 }, { mod: galvChamber, rank: 0 }], arcane: { mod: merciless, rank: 0 }, frameArcanes: [{ mod: avenger, rank: 0, active: false }], conditions: {} };
    const calm = W.kataExpected(build), full = W.kataExpected(build, true), fb = W.fullBuild(build);
    // Arsenal: multishot 1.8, total 24 x 2.65 x 1.8. All on: Galvanized Chamber's five stacks (+150%: multishot 3.3),
    // Primary Merciless's twelve (+360% damage: x6.25), Arcane Avenger's +45% critical chance (flat).
    const modes = PantheonAttacks.arsenalModes(W, build, {}), a = modes[0].attacks[0], ms = modes[0].stats.find(r => r.key === 'multishot');
    return near(get(calm, 'multishot'), 1.8) && near(get(full, 'multishot'), 3.3) && near(get(full, 'damage'), 24 * 6.25 * 3.3, 1e-5) && near(get(full, 'critChance'), 12 + 45, 1e-5) &&
      fb.conditions.galvanizedStacks === 99 && fb.conditions.triggered === true && fb.frameArcanes[0].active === true && fb.conditions.statusTypes === 3 && build.frameArcanes[0].active === false &&
      near(ms.value, 1.8) && near(ms.full, 3.3) && near(a.total, 114.48) && near(a.totalFull, 24 * 6.25 * 3.3, 1e-5) && near(a.types[0].full, 7.92 * 6.25, 1e-5) &&
      near(get(W.kataExpected({ weapon: braton, mods: [] }, true), 'damage'), 24);
  });
  T('What adds to a number: each fitted thing taken out in turn, for the arsenal value and the all-on one; a thing that does nothing for it is not listed', () => {
    const A = PantheonAttacks, vital = mod('Vital Sense', ['+120% Critical Damage']);
    const build = { weapon: braton, mods: [{ mod: serration, rank: 0 }, { mod: galvChamber, rank: 0 }, { mod: vital, rank: 0 }], arcane: { mod: merciless, rank: 0 }, frameArcanes: [{ mod: avenger, rank: 0, active: true }], conditions: {} };
    const by = (list, n) => list.find(x => x.name.indexOf(n) === 0) || null;
    const ms = A.contributions(W, build, 'normal', 'multishot'), dmg = A.contributions(W, build, 'normal', 'damage'), cc = A.contributions(W, build, 'normal', 'critChance'), imp = A.contributions(W, build, 'normal', 'type:Impact');
    // Multishot: only Galvanized Chamber (+0.8 in the arsenal, +2.3 with its stacks). Total: Serration, the Chamber and,
    // all on only, Primary Merciless. Critical chance: Arcane Avenger, all on only (+45 points).
    return ms.length === 1 && near(by(ms, 'Galvanized').arsenal, 0.8) && near(by(ms, 'Galvanized').full, 2.3) &&
      dmg.map(x => x.name).join() === 'Serration,Galvanized Chamber,Primary Merciless' && near(by(dmg, 'Serration').arsenal, 114.48 - 24 * 1.8) && near(by(dmg, 'Primary Merciless').arsenal, 0) && by(dmg, 'Primary Merciless').full > 0 &&
      cc.length === 1 && near(cc[0].arsenal, 0) && near(cc[0].full, 45, 1e-5) && cc[0].name === 'Arcane Avenger (Warframe arcane)' && near(by(imp, 'Serration').arsenal, 7.92 * 1.65, 1e-5) && !by(imp, 'Vital') &&
      near(A.statValue(W, build, 'normal', 'damage', false), 114.48) && A.contributions(W, { weapon: braton, mods: [] }, 'normal', 'damage').length === 0;
  });
  T('Kata: percent stats are in percent, crit multiplier as a multiplier', () => {
    const rows = W.kataExpected({ weapon: braton, mods: [] });
    return near(get(rows, 'statusChance'), 6.0000002) && near(get(rows, 'critMultiplier'), 1.6) && near(get(rows, 'fireRate'), 8.75);
  });
  T('Kata: melee shows attack speed and heavy attack, no magazine', () => {
    const rows = W.kataExpected({ weapon: fragor, mods: [], conditions: { comboMultiplier: 12 } });
    return get(rows, 'magazine') === undefined && near(get(rows, 'heavyDamage'), 1200) && rows.find(r => r.key === 'fireRate').label === 'Attack speed';
  });
  T('Kata: Excalibur\'s passive adds a tenth to a sword\'s damage and attack speed, and nothing to other weapons', () => {
    const sword = { name: 'Test Sword', uniqueName: '/Lotus/Weapons/Tenno/Melee/LongSword/LongSword', damagePerShot: [18, 18, 84], totalDamage: 120, criticalChance: 0.05, criticalMultiplier: 1.5, procChance: 0.16, fireRate: 0.83333337, productCategory: 'Melee', heavyAttackDamage: 600 };
    const plain = W.kataExpected({ weapon: sword, mods: [] }), ex = W.kataExpected({ weapon: sword, mods: [], framePassive: 'excalibur', weaponClassName: 'Sword' });
    const hammer = W.kataExpected({ weapon: fragor, mods: [], framePassive: 'excalibur', weaponClassName: 'Hammer' }), gun = W.kataExpected({ weapon: braton, mods: [], framePassive: 'excalibur' });
    const byId = W.kataExpected({ weapon: sword, mods: [], framePassive: 'excalibur' }), unknown = W.kataExpected({ weapon: sword, mods: [], framePassive: 'someone', weaponClassName: 'Sword' });
    return near(get(plain, 'damage'), 120) && near(get(ex, 'damage'), 132) && near(get(ex, 'fireRate'), 0.83333337 * 1.1) && near(get(ex, 'critChance'), 5) &&
      near(get(hammer, 'damage'), 200) && near(get(gun, 'damage'), 24) && near(get(byId, 'damage'), 132) && near(get(unknown, 'damage'), 120);
  });
  T('Passives: a Warframe\'s name gives its passive, Prime and Umbra included', () =>
    W.passiveForFrame('Excalibur Umbra') === 'excalibur' && W.passiveForFrame('MESA PRIME') === 'mesa' && W.passiveForFrame('Saryn') === 'saryn' && W.passiveForFrame('Nyx Prime') === 'nyx' &&
    W.passiveForFrame('Rhino') === '' && W.passiveForFrame('') === '' && W.passiveForFrame('Mesarine') === '' && W.passiveForFrame('Ash Prime') === 'ash' && W.passiveForFrame('Cyte-09') === 'cyte09' && W.passiveForFrame('Garuda Prime') === 'garuda' && W.passiveForFrame('Koumei') === '' && Object.keys(W.FRAME_PASSIVES).length === 17);
  T('Passives: Mesa speeds up dual sidearms and reloads single-handed ones faster; nothing for a rifle or an unknown kind', () => {
    const pistol = { name: 'Test Pistol', damagePerShot: [10, 10, 10], totalDamage: 30, criticalChance: 0.1, criticalMultiplier: 2, procChance: 0.1, fireRate: 5, productCategory: 'Pistols', magazineSize: 10, reloadTime: 2, multishot: 1 };
    const dual = W.kataExpected({ weapon: pistol, mods: [], framePassive: 'mesa', weaponClassName: 'Dual Pistols' }), single = W.kataExpected({ weapon: pistol, mods: [], framePassive: 'mesa', weaponClassName: 'Pistol' });
    const unknown = W.kataExpected({ weapon: pistol, mods: [], framePassive: 'mesa' }), rifle = W.kataExpected({ weapon: braton, mods: [], framePassive: 'mesa', weaponClassName: 'Rifle' });
    return near(get(dual, 'fireRate'), 5.75) && near(get(dual, 'reload'), 2) && near(get(single, 'fireRate'), 5) && near(get(single, 'reload'), 1.6) &&
      near(get(unknown, 'fireRate'), 5) && near(get(unknown, 'reload'), 2) && near(get(rifle, 'fireRate'), 8.75) && near(get(rifle, 'reload'), 2);
  });
  T('Passives: Kullervo changes a melee weapon\'s heavy attack wind-up and efficiency; Saryn makes status last longer', () => {
    const sword = { name: 'Test Sword', uniqueName: '/Lotus/Weapons/Tenno/Melee/LongSword/LongSword', damagePerShot: [18, 18, 84], totalDamage: 120, criticalChance: 0.05, criticalMultiplier: 1.5, procChance: 0.16, fireRate: 1, productCategory: 'Melee', heavyAttackDamage: 600, windUp: 0.6 };
    const plain = W.computeWeapon({ weapon: sword, mods: [] }), kul = W.computeWeapon({ weapon: sword, mods: [], framePassive: 'kullervo' });
    const sar = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'saryn' }), none = W.computeWeapon({ weapon: braton, mods: [] });
    return near(plain.heavy.windUp, 0.6) && near(kul.heavy.windUp, 0.3) && near(kul.heavy.efficiency, 0.75) && near(plain.heavy.efficiency, 0) && near(sar.statusDuration, 0.25) && near(none.statusDuration, 0);
  });
  T('Passives: one that needs a condition counts only when said so, by how much, and never in the arsenal\'s numbers', () => {
    const pistol = { name: 'Test Pistol', damagePerShot: [10, 10, 10], totalDamage: 30, criticalChance: 0.1, criticalMultiplier: 2, procChance: 0.1, fireRate: 5, productCategory: 'Pistols', magazineSize: 10, reloadTime: 2, multishot: 1 };
    const off = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'zephyr' }), on = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'zephyr', framePassiveActive: 1 });
    const nyx3 = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'nyx', framePassiveActive: 3 }), nyx9 = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'nyx', framePassiveActive: 9 });
    const yRifle = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'yareli', framePassiveActive: 1 }), yPistol = W.computeWeapon({ weapon: pistol, mods: [], framePassive: 'yareli', framePassiveActive: 1 });
    const kata = W.kataExpected({ weapon: braton, mods: [], framePassive: 'zephyr', framePassiveActive: 1 });
    return near(off.critChance, 0.12) && near(on.critChance, 0.30) && near(nyx3.critChance, 0.12 * 2.2) && near(nyx9.critChance, 0.12 * 3) && near(yRifle.critChance, 0.12) && near(yPistol.critChance, 0.30) && near(get(kata, 'critChance'), 12);
  });
  T('Passives: Qorvex adds punch through; Styanax adds critical chance from shields, twice on a speargun', () => {
    const q = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'qorvex' }), none = W.computeWeapon({ weapon: braton, mods: [] });
    const s = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'styanax', framePassiveActive: 1380 }), sp = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'styanax', framePassiveActive: 1380, weaponClassName: 'Speargun' });
    const off = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'styanax' });
    return q.punchThroughAdded === 3 && !none.punchThroughAdded && near(q.perShot, none.perShot) && near(s.critChance, 0.12 * 1.34) && near(sp.critChance, 0.12 * 1.68) && near(off.critChance, 0.12);
  });
  T('Passives: Garuda and Vauban multiply the whole hit, Valkyr adds to melee damage mods, Dante multiplies the final status chance', () => {
    const none = W.computeWeapon({ weapon: braton, mods: [{ mod: serration, rank: 0 }] });
    const g = W.computeWeapon({ weapon: braton, mods: [{ mod: serration, rank: 0 }], framePassive: 'garuda', framePassiveActive: 20 }), g99 = W.computeWeapon({ weapon: braton, mods: [{ mod: serration, rank: 0 }], framePassive: 'garuda', framePassiveActive: 99 });
    const v = W.computeWeapon({ weapon: braton, mods: [{ mod: serration, rank: 0 }], framePassive: 'vauban', framePassiveActive: 1 }), d = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'dante', framePassiveActive: 1 });
    const val = W.computeWeapon({ weapon: fragor, mods: [], framePassive: 'valkyr', framePassiveActive: 300 }), valGun = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'valkyr', framePassiveActive: 300 }), fr = W.computeWeapon({ weapon: fragor, mods: [] });
    return near(g.perShot, none.perShot * 2, 1e-9) && near(g99.perShot, none.perShot * 2, 1e-9) && near(g.finalMultiplier, 2) && near(v.perShot, none.perShot * 1.25, 1e-9) && near(v.dotExtra, 0.25) &&
      near(d.statusChance, 0.060000002 * 1.5) && near(val.perShot, fr.perShot * 4, 1e-9) && near(valGun.perShot, W.computeWeapon({ weapon: braton, mods: [] }).perShot);
  });
  T('Passives: Narin adds a hit of Cold worth half the hit, Volt\'s charge is kept apart, Cyte-09 adds critical chance on weak points only; none of them reaches the arsenal\'s numbers', () => {
    const none = W.computeWeapon({ weapon: braton, mods: [] });
    const n = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'narin', framePassiveActive: 1 }), nMelee = W.computeWeapon({ weapon: fragor, mods: [], framePassive: 'narin', framePassiveActive: 1 });
    const vo = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'volt', framePassiveActive: 100 }), c = W.computeWeapon({ weapon: braton, mods: [], framePassive: 'cyte09', framePassiveActive: 300 });
    const kata = W.kataExpected({ weapon: braton, mods: [], framePassive: 'narin', framePassiveActive: 1 }), kataG = W.kataExpected({ weapon: braton, mods: [], framePassive: 'garuda', framePassiveActive: 20 });
    return near(n.perShot, none.perShot * 1.5, 1e-9) && near(n.perType.Cold, none.perShot * 0.5, 1e-9) && near(nMelee.perShot, W.computeWeapon({ weapon: fragor, mods: [] }).perShot) &&
      vo.nextHitElectricity === 1000 && near(vo.perShot, none.perShot) && near(c.critChance, 0.12) && near(c.weak.critChance, 0.12 * 4) && near(get(kata, 'damage'), 24) && near(get(kataG, 'damage'), 24);
  });
  T('Kata: a gun with punch through gets a Punch Through row (its own from the wiki, plus mods and Qorvex); melee and unknown weapons get none', () => {
    const shred = mod('Test Shred', ['+2.2 Punch Through']);
    const own = W.kataExpected({ weapon: braton, mods: [], weaponPunchThrough: 3 }), none = W.kataExpected({ weapon: braton, mods: [], weaponPunchThrough: 0 });
    const modded = W.kataExpected({ weapon: braton, mods: [{ mod: shred, rank: 0 }], weaponPunchThrough: 0 }), q = W.kataExpected({ weapon: braton, mods: [{ mod: shred, rank: 0 }], weaponPunchThrough: 3, framePassive: 'qorvex' });
    const unknown = W.kataExpected({ weapon: braton, mods: [{ mod: shred, rank: 0 }] }), melee = W.kataExpected({ weapon: fragor, mods: [], weaponPunchThrough: 0, framePassive: 'qorvex' });
    return near(get(own, 'punchThrough'), 3) && get(none, 'punchThrough') === undefined && near(get(modded, 'punchThrough'), 2.2) && near(get(q, 'punchThrough'), 8.2) &&
      get(unknown, 'punchThrough') === undefined && get(melee, 'punchThrough') === undefined && near(W.computeWeapon({ weapon: braton, mods: [{ mod: shred, rank: 0 }] }).punchThroughAdded, 2.2);
  });
  T('Kata: within the arsenal rounding is a match (65.6 vs 65.5875)', () => W.kataCompare(65.5875, 65.6).match);
  T('Kata: 0.5% or more off is reported with its size', () => { const c = W.kataCompare(100, 103); return !c.match && near(c.offPercent, 3); });
  T('Kata: an empty box gives no verdict', () => W.kataCompare(12, '') === null && W.kataCompare(12, undefined) === null);

  // Filling the boxes from a labelled Arsenal picture (made-up numbers).
  const gun = { item: 'BRATON', sections: [
    { heading: 'AUTO', stats: [{ key: 'fireRate', value: 8.8 }, { key: 'multishot', value: 1.8 }, { key: 'magazine', value: 45 }, { key: 'reload', value: 1.5 }] },
    { heading: 'DAMAGE', stats: [{ key: 'critChance', value: 12 }, { key: 'critMultiplier', value: 1.6 }, { key: 'statusChance', value: 6 }, { key: 'total', value: 114.5 }] }] };
  const gunKeys = ['damage', 'critChance', 'critMultiplier', 'statusChance', 'fireRate', 'multishot', 'magazine', 'reload'];
  T('Kata from a picture: one attack fills the total and the numbers from every section', () => {
    const f = W.kataFromArsenal(gun, gunKeys);
    return f.damage === 114.5 && f.critChance === 12 && f.critMultiplier === 1.6 && f.statusChance === 6 && f.fireRate === 8.8 && f.multishot === 1.8 && f.magazine === 45 && f.reload === 1.5;
  });
  const bow = { item: 'TESTBOW', sections: [
    { heading: 'CHARGE', stats: [{ key: 'multishot', value: 1.8 }] },
    { heading: 'QUICK SHOT', stats: [{ key: 'critChance', value: 25 }, { key: 'total', value: 1392.3 }] },
    { heading: 'CHARGED SHOT', stats: [{ key: 'critChance', value: 40 }, { key: 'total', value: 2784.6 }] }] };
  const bowKeys = ['damage', 'damage2', 'critChance', 'multishot'];
  T('Kata from a picture: several attacks are matched to the sections by name, whatever their order', () => {
    const f = W.kataFromArsenal(bow, bowKeys, ['Charged Shot', 'Quick Shot']);
    return f.damage === 2784.6 && f.damage2 === 1392.3 && f.critChance === 40 && f.multishot === 1.8;
  });
  T('Kata from a picture: attacks whose names the picture does not show are taken in order', () => {
    const f = W.kataFromArsenal(bow, bowKeys, ['Normal Attack', 'Radial Attack']);
    return f.damage === 1392.3 && f.damage2 === 2784.6 && f.critChance === 25;
  });
  T('Kata from a picture: a number the picture does not show is left out, and nothing is made up', () => {
    const f = W.kataFromArsenal({ sections: [{ heading: 'DAMAGE', stats: [{ key: 'critChance', value: 12 }, { key: 'reload', value: 'soon' }] }] }, gunKeys);
    return Object.keys(f).join() === 'critChance' && Object.keys(W.kataFromArsenal(null, gunKeys)).length === 0 && !('heavyDamage' in W.kataFromArsenal(gun, gunKeys));
  });
  T('Kata from a picture: an upgrade-screen picture says whether its mods are the build\'s', () => {
    const pic = { mods: [{ slot: '1', name: 'Serration' }, { slot: '2', name: 'Split Chamber' }, { slot: 'exilus', name: 'Tactical Reload' }] };
    const same = W.kataModsDiffer(pic, ['Split Chamber', 'SERRATION', 'Tactical Reload']);
    const off = W.kataModsDiffer(pic, ['Serration', 'Heavy Caliber', 'Tactical Reload']);
    return same.same && same.complete && !off.same && off.onlyPicture.join() === 'Split Chamber' && off.onlyBuild.join() === 'Heavy Caliber';
  });
  T('Kata from a picture: a mod fitted twice counts twice, a covered grid reports no missing mods, an Arsenal picture has no mods', () => {
    const twice = W.kataModsDiffer({ mods: [{ name: 'Metal Auger' }, { name: 'Metal Auger' }] }, ['Metal Auger']);
    const covered = W.kataModsDiffer({ mods: [{ name: 'Serration' }], modsComplete: false }, ['Serration', 'Split Chamber']);
    return !twice.same && twice.onlyPicture.join() === 'Metal Auger' && covered.same && !covered.complete && W.kataModsDiffer({ sections: [] }, ['Serration']) === null;
  });
  // What a saved check keeps, and working it out again later.
  T('Kata record: tags are worked out from what was checked', () => {
    const tags = W.kataTags({ screen: 'upgrade', item: 'Skana', category: 'Melee', className: 'Sword', attacks: 1, frame: 'Excalibur Umbra',
      build: { mods: [{ id: 'a' }, null, { id: 'b' }], stance: { id: 's' }, exilus: { id: 'e' }, arcane: null, riven: null, valence: { element: '' }, frameArcanes: [null, null], framePassive: 'excalibur' } });
    const typed = W.kataTags({ screen: '', item: 'Kuva Chakkhurr', category: 'LongGuns', attacks: 2, build: { mods: [], riven: { rank: 8 }, valence: { element: 'Heat' }, frameArcanes: [{ id: 'x' }, null] } });
    return tags.join('|') === 'screen:upgrade|item:skana|kind:melee|class:sword|mods:2|stance|exilus|warframe passive|frame:excalibur umbra' &&
      typed.join('|') === 'screen:typed|item:kuva chakkhurr|kind:primary|mods:0|riven|bonus element|warframe arcane|several attacks' &&
      W.kataTags({ item: 'A<b>"c', build: {} }).every(t => /^[a-z0-9][a-z0-9 :+._'-]{0,39}$/.test(t)) && W.kataTags(null).join() === 'screen:typed,mods:0';
  });
  T('Kata record: the Warframe\'s aura, arcanes and shards join the tags and the recipe', () => {
    const info = { screen: 'upgrade', item: 'Skana', category: 'Melee', frame: 'Excalibur Umbra', frameConfig: 'A (RESILIENT)', frameAura: 'Steel Charge', frameArcanes: ['Arcane Aegis', 'Molt Augmented'], frameShards: ['Crimson: Ability Strength', 'Azure: Armor'], config: 'A', build: { mods: [] } };
    const tags = W.kataTags(info);
    return tags.includes('aura:steel charge') && tags.includes('frame arcane:arcane aegis') && tags.includes('frame arcane:molt augmented') && tags.includes('shards:2') &&
      W.kataRecipe(info) === 'Arsenal, Skana, Upgrade, config A, Excalibur Umbra equipped (config A (RESILIENT), aura Steel Charge), nothing hovered, collection at top.';
  });
  T('Kata record: the retake recipe says how to take the picture again', () =>
    W.kataRecipe({ screen: 'upgrade', item: 'Skana', config: 'A', frame: 'Excalibur Umbra' }) === 'Arsenal, Skana, Upgrade, config A, Excalibur Umbra equipped, nothing hovered, collection at top.' &&
    W.kataRecipe({ screen: 'arsenal', item: 'Daikyu', config: 'B (BOWS)' }) === 'Arsenal, Daikyu highlighted with its stats panel open, config B (BOWS).' &&
    W.kataRecipe({ screen: '', item: 'Braton' }) === 'Arsenal or upgrade screen of Braton.' && !/[<>]/.test(W.kataRecipe({ item: '<b>x' })) && W.kataRecipe(null).length > 0);
  T('Kata record: a check worked out again says what broke, what was fixed and what is still off', () => {
    const rows = [{ key: 'damage', expected: 444, typed: 488.4 }, { key: 'critChance', expected: 5, typed: 5 }, { key: 'fireRate', expected: 0.8333, typed: 0.917 }];
    const fixed = W.kataRerun(rows, { damage: 488.4, critChance: 5, fireRate: 0.91667 });
    const broken = W.kataRerun(rows, { damage: 488.4, critChance: 6, fireRate: 0.91667 });
    const same = W.kataRerun(rows, { damage: 444, critChance: 5, fireRate: 0.8333 });
    const gone = W.kataRerun(rows, { damage: 444, fireRate: 0.8333 });
    const ok = W.kataRerun([{ key: 'critChance', expected: 5, typed: 5 }], { critChance: 5 });
    return fixed.verdict === 'fixed' && fixed.fixed.map(r => r.key).join() === 'damage,fireRate' && fixed.moved.length === 2 && !fixed.broken.length &&
      broken.verdict === 'broken' && broken.broken[0].key === 'critChance' && same.verdict === 'off' && same.off.length === 2 && !same.moved.length &&
      gone.verdict === 'broken' && gone.broken[0].now === null && ok.verdict === 'ok' && W.kataRerun(null, {}).verdict === 'ok';
  });
  T('Kata from a picture: item names match however they are written', () => W.kataName('DEX FURIS') === W.kataName('Dex Furis') && W.kataName('Braton') !== W.kataName('Braton Prime'));
})(window.PantheonTest);
