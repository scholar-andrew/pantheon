// Tests for a Kitgun or Zaw worked out from its parts (app/js/engine/modular.js, s57), over the shipped
// wiki table (app/data/wiki/modular.json, Module:Modular/data read 2026-12-03).
'use strict';

(function (T) {
  const M = window.PantheonModular, W = window.PantheonWeapon;
  let cache = null;
  const table = () => { if (!cache) { const x = new XMLHttpRequest(); x.open('GET', '../../app/data/wiki/modular.json', false); x.send(); cache = JSON.parse(x.responseText).data; } return cache; };
  const near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);

  T('Modular: the parts tell a Kitgun (primary or secondary by its grip) and a Zaw apart, in any order', () => {
    const t = table();
    const a = M.identify(t, ['Catchmoon', 'Gibber', 'Splat']), b = M.identify(t, ['Catchmoon', 'Splat', 'Brash']);
    const z = M.identify(t, ['Balla', 'Vargeet Jai', 'Jayap']);
    return a.kind === 'kitgunSecondary' && b.kind === 'kitgunPrimary' && b.loader === 'Splat' && z.kind === 'zaw' && z.link === 'Vargeet Jai' && M.identify(t, ['Bhaira', 'Garmr', 'Cela', 'Frak']) === null &&
      M.identify(t, ['Catchmoon', 'Gibber']) === null && M.identify(t, []) === null && M.identify(null, ['Balla']) === null;
  });

  T('Modular: a Kitgun takes its damage and fire rate from the chamber for its grip, critical and status from chamber plus loader, the magazine by the loader\'s size', () => {
    const t = table(), c = t.kitgunSecondary.chamber.Catchmoon, l = t.kitgunSecondary.loader.Splat;
    const w = M.weapon(t, ['Catchmoon', 'Gibber', 'Splat']);
    const dmg = Object.values(c.Damage.Gibber).reduce((n, v) => n + v, 0);
    return w.productCategory === 'Pistols' && near(w.totalDamage, dmg) && w.fireRate === c.FireRate.Gibber && near(w.criticalChance, c.CritChance + l.CritChance) &&
      near(w.procChance, c.StatusChance + l.StatusChance) && w.magazineSize === c.Magazine[l.Magazine] && w.reloadTime === l.Reload && w.trigger === 'SEMI' &&
      w.damagePerShot[3] === c.Damage.Gibber.Heat && w.damagePerShot[0] === c.Damage.Gibber.Impact;
  });

  T('Modular: a primary Catchmoon is a shotgun, a primary Tombfinger a charged launcher (rifle mods), and the weapon maths take both', () => {
    const t = table(), cm = M.weapon(t, ['Catchmoon', 'Brash', 'Splat']), tf = M.weapon(t, ['Tombfinger', 'Tremor', 'Splat']);
    const r = W.computeWeapon({ weapon: cm, mods: [], conditions: {} });
    return cm.productCategory === 'LongGuns' && W.weaponClass(cm) === 'Shotgun' && W.weaponClass(tf) === 'Rifle' && tf.trigger === 'CHARGE' && tf.chargeTime === t.kitgunPrimary.chamber.Tombfinger.ChargeTime.Tremor &&
      r && near(r.critChance, cm.criticalChance) && r.perShot > 0 && W.computeWeapon({ weapon: tf, mods: [], conditions: {} }).perShot > 0;
  });

  T('Modular: a Zaw adds the grip\'s and link\'s damage to the strike\'s, times its hand multiplier, split as the strike splits it; speed and chances add up', () => {
    const t = table(), z = t.zaw, s = z.strike.Cyath;
    // Cyath (230) + Shtung (two-handed, +28) + Vargeet Ruhang II (+28): (230 + 28 + 28) x 1.08 = 308.88.
    const w = M.weapon(t, ['Cyath', 'Shtung', 'Vargeet Ruhang II']);
    const all = (230 + 28 + 28) * s.Multi.TwoHanded.Base;
    return w.productCategory === 'Melee' && near(w.totalDamage, all, 1e-3) && near(w.damagePerShot[2], s.Damage.Slash * all / 230, 1e-6) &&
      near(w.fireRate, z.grip.Shtung.Speed + s.Speed + z.link['Vargeet Ruhang II'].Speed, 1e-3) && near(w.criticalChance, 0.18 + 0.07) && near(w.procChance, 0.18 - 0.04) &&
      w.modular.hand === 'two-handed' && w.modular.type === 'Polearm';
  });

  T('Modular: a Plague strike shares the added damage equally among its four types, as the wiki works it', () => {
    const t = table(), s = t.zaw.strike['Plague Keewar'], w = M.weapon(t, ['Plague Keewar', 'Korb', 'Ruhang']);
    const base = Object.values(s.Damage).reduce((n, v) => n + v, 0), all = (base + 28 + 14) * s.Multi.OneHanded.Base;
    return near(w.totalDamage, all, 1e-3) && near(w.damagePerShot[11], s.Damage.Viral + (all - base) / 4, 1e-6);
  });

  T('Modular: a Kitgun takes Kitgun arcanes and those of its kind; a Zaw Zaw arcanes and melee ones; other weapons neither', () => {
    const t = table(), kit = M.weapon(t, ['Catchmoon', 'Gibber', 'Splat']), zw = M.weapon(t, ['Balla', 'Peye', 'Ruhang']);
    const arc = name => ({ name, levelStats: [{ stats: ['x'] }] }), pistol = { name: 'P', uniqueName: '/Lotus/Weapons/P', productCategory: 'Pistols' };
    return W.arcaneFits(arc('Pax Bolt'), kit) && W.arcaneFits(arc('Secondary Deadhead'), kit) && !W.arcaneFits(arc('Exodia Force'), kit) &&
      W.arcaneFits(arc('Exodia Force'), zw) && W.arcaneFits(arc('Melee Influence'), zw) && !W.arcaneFits(arc('Pax Bolt'), zw) && !W.arcaneFits(arc('Pax Bolt'), pistol);
  });
})(window.PantheonTest);
