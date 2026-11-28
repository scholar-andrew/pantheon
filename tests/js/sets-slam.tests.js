// Golden-value tests for mod set bonuses and slam attacks (app/js/engine/weapon.js).
// Set text from DE's ExportModSet, weapons from ExportWeapons (build 2026.10.28). Rules: wiki Gladiator Set,
// Vigilante Set, Sacrificial Set, Nira's Set, Critical Hit, Melee (read 2026-11-21); worked by hand below.
'use strict';

(function (T) {
  const W = window.PantheonWeapon;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps || 1e-6) * Math.max(1, Math.abs(b));
  const SETS = '/Lotus/Upgrades/Mods/Sets/';
  const set = (name, n, stats) => ({ uniqueName: SETS + name + '/' + name + 'SetMod', numUpgradesInSet: n, stats });
  const gladiator = set('Gladiator', 6, [10, 20, 30, 40, 50, 60].map(v => v + '% Melee Critical Chance per Combo Multiplier'));
  const vigilante = set('Vigilante', 6, [5, 10, 15, 20, 25, 30].map(v => v + '% chance to enhance Critical Hits from Primary Weapons.'));
  const nira = set('Nira', 3, [150, 300, 450].map(v => 'Increase damage from Slam Attacks by +' + v + '%.'));
  const sacrifice = { uniqueName: SETS + 'Sacrifice/SacrificeSetMod', numUpgradesInSet: 2, stats: ['Enhance mods in this set.', 'Enhance mods in this set.'], buffSet: true };
  const allSets = [gladiator, vigilante, nira, sacrifice];
  const mod = (name, stats, s) => ({ name, compatName: 'Melee', levelStats: [{ stats }], modSet: s ? s.uniqueName : undefined });

  const fragor = { name: 'Fragor', uniqueName: '/Lotus/Weapons/Tenno/Melee/Hammer/HammerWeapon', damagePerShot: [140, 30.000002, 29.999996, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], totalDamage: 200, criticalChance: 0.2, criticalMultiplier: 2, procChance: 0.10000002, fireRate: 0.83333337, productCategory: 'Melee', heavyAttackDamage: 1200, windUp: 1.2, slamRadialDamage: 400, slamRadius: 9, heavySlamRadialDamage: 600, heavySlamRadius: 10 };
  const braton = { name: 'Braton', uniqueName: '/Lotus/Weapons/Tenno/Rifle/Rifle', damagePerShot: [7.9200001, 7.9200001, 8.1599998, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], totalDamage: 24, criticalChance: 0.12, criticalMultiplier: 1.6, procChance: 0.060000002, fireRate: 8.75, productCategory: 'LongGuns', magazineSize: 45, reloadTime: 2, multishot: 1 };

  const pressurePoint = mod('Pressure Point', ['+120% Melee Damage']);
  const trueSteel = mod('True Steel', ['+120% Critical Chance (x2 for Heavy Attacks)']);
  const bloodRush = mod('Blood Rush', ['+40% Critical Chance stacks with Combo Multiplier']);
  const gladMight = mod('Gladiator Might', ['+60% Critical Damage'], gladiator);
  const gladVice = mod('Gladiator Vice', ['+30% Attack Speed'], gladiator);
  const vigArmaments = mod('Vigilante Armaments', ['+60% Multishot'], vigilante);
  const sacSteel = mod('Sacrificial Steel', ['+220% Critical Chance (x2 for Heavy Attacks)', 'x1.33 Damage to Sentients'], sacrifice);
  const sacPressure = mod('Sacrificial Pressure', ['+110% Melee Damage', 'x1.33 Damage to Sentients'], sacrifice);
  const seismic = mod('Seismic Wave', ['+200% Slam Attack Damage']);

  const run = (weapon, mods, conditions) => W.computeWeapon({ weapon, mods: mods.map(m => ({ mod: m, rank: 0 })), modSets: allSets, conditions: conditions || {} });

  // --- Gladiator ---
  T('Gladiator: 2 here + 1 elsewhere = 30% per combo, with Blood Rush: 0.2 x (1 + 1.2 + 0.7 x 3) = 86%', () => {
    const r = run(fragor, [trueSteel, bloodRush, gladMight, gladVice], { comboMultiplier: 4, setPieces: { [gladiator.uniqueName]: 1 } });
    const s = r.sets.find(x => x.id === gladiator.uniqueName);
    return near(r.critChance, 0.86) && s.here === 2 && s.total === 3 && s.counted;
  });
  T('Gladiator: pieces only on other gear still count (6 -> 60% per combo)', () => near(run(fragor, [], { comboMultiplier: 2, setPieces: { [gladiator.uniqueName]: 6 } }).critChance, 0.2 * 1.6));
  T('Gladiator: more pieces than the set has are capped at 6', () => run(fragor, [gladMight], { setPieces: { [gladiator.uniqueName]: 9 } }).sets[0].total === 6);
  T('Gladiator set does nothing for guns', () => near(run(braton, [], { comboMultiplier: 12, setPieces: { [gladiator.uniqueName]: 6 } }).critChance, 0.12));

  // --- Vigilante ---
  T('Vigilante 6 pieces on Braton: average crit 1 + (0.12 + 0.3 x 0.12) x 0.6 = 1.0936', () => {
    const r = run(braton, [vigArmaments], { setPieces: { [vigilante.uniqueName]: 5 } });
    return near(r.vigilante, 0.3) && near(r.avgCrit, 1.0936) && near(r.multishot, 1.6);
  });
  T('Vigilante above 100% crit adds a full p (CC 150%: 1 + (1.5 + 0.3) x 0.6)', () => {
    const r = run(braton, [mod('crit', ['+1150% Critical Chance'])], { setPieces: { [vigilante.uniqueName]: 6 } });
    return near(r.critChance, 1.5) && near(r.avgCrit, 1 + 1.8 * 0.6);
  });
  T('Vigilante does nothing for melee', () => near(run(fragor, [], { setPieces: { [vigilante.uniqueName]: 6 } }).avgCrit, 1.2));

  // --- Sacrificial ---
  T('Sacrificial: both equipped are 25% stronger (Steel 275%, Pressure 137.5%)', () => {
    const r = run(fragor, [sacSteel, sacPressure]);
    return near(r.critChance, 0.2 * 3.75) && near(r.perShot, 200 * 2.375) && near(r.factions.Sentients, 1 + 2 * (1.33 * 1.25 - 1));
  });
  T('Sacrificial: one alone is not boosted', () => { const r = run(fragor, [sacPressure]); return near(r.perShot, 200 * 2.1) && near(r.factions.Sentients, 1.33); });

  // --- slams ---
  T('slam: 2x weapon damage x (1 + Seismic 2.0 + Nira 4.5) = 200 x 2 x 7.5 = 3,000; average crit 1.2', () => {
    const r = run(fragor, [seismic], { setPieces: { [nira.uniqueName]: 3 } });
    return near(r.slam.multiplier, 2) && near(r.slam.hit, 3000) && near(r.slam.avgHit, 3600) && near(r.slam.slamDamage, 6.5);
  });
  T('heavy slam: 3x with damage mods and combo (200 x 2.2 x 3 x 5 = 6,600)', () => near(run(fragor, [pressurePoint], { comboMultiplier: 5 }).slam.heavyHit, 6600));
  T('slam damage multiplies separately from Pressure Point (200 x 2.2 x 2 x 3 = 2,640)', () => near(run(fragor, [pressurePoint, seismic]).slam.hit, 2640));
  T('guns have no slam', () => run(braton, []).slam === null);
})(window.PantheonTest);
