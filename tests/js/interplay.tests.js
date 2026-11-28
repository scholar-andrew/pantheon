// Tests for Omoikane's synergy and conflict finder (PantheonOmoikane.interplay) over the real weapon maths.
// Braton from DE's ExportWeapons (build 2026.10.28); mod text as DE writes it. Worked by hand below.
'use strict';

(function (T) {
  const O = window.PantheonOmoikane, W = window.PantheonWeapon;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps || 1e-6) * Math.max(1, Math.abs(b));
  const braton = { name: 'Braton', uniqueName: '/Lotus/Weapons/Tenno/Rifle/Rifle', damagePerShot: [7.9200001, 7.9200001, 8.1599998, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], totalDamage: 24, criticalChance: 0.12, criticalMultiplier: 1.6, procChance: 0.060000002, fireRate: 8.75, productCategory: 'LongGuns', magazineSize: 45, reloadTime: 2, multishot: 1 };
  const mod = (name, stats, extra) => Object.assign({ name, compatName: 'Rifle', levelStats: [{ stats }] }, extra || {});
  const serration = mod('Serration', ['+165% Damage']), heavyCal = mod('Heavy Caliber', ['+165% Damage']);
  const pointStrike = mod('Point Strike', ['+150% Critical Chance']), vitalSense = mod('Vital Sense', ['+120% Critical Damage']);
  const split = mod('Split Chamber', ['+90% Multishot']), galvChamber = mod('Galvanized Chamber', ['+80% Multishot']);
  const acuity = mod('Primary Acuity', ['+350% Weak Point Critical Chance. Multishot cannot be modified']);
  const bane = mod('Bane of Grineer', ['x1.3 Damage to Grineer']);
  const heat = mod('Hellfire', ['+90% <DT_FIRE_COLOR>Heat']), cold = mod('Cryo Rounds', ['+90% <DT_FREEZE_COLOR>Cold']), toxin = mod('Infected Clip', ['+90% <DT_POISON_COLOR>Toxin']);
  const overload = mod('Galvanized Aptitude', ['+80% Status Chance', '+40% Direct Damage per Status Type affecting the target']);
  const hunter = mod('Hunter Munitions', ['+30% chance to apply <DT_SLASH_COLOR> on Critical']);
  const SETS = '/Lotus/Upgrades/Mods/Sets/';
  const sacrifice = { uniqueName: SETS + 'Sacrifice/SacrificeSetMod', numUpgradesInSet: 2, stats: ['Enhance mods in this set.', 'Enhance mods in this set.'], buffSet: true };
  const vigilante = { uniqueName: SETS + 'Vigilante/VigilanteSetMod', numUpgradesInSet: 6, stats: [5, 10, 15, 20, 25, 30].map(v => v + '% chance to enhance Critical Hits from Primary Weapons.') };
  const vigArm = mod('Vigilante Armaments', ['+60% Multishot'], { modSet: vigilante.uniqueName });
  const bloodRush = mod('Blood Rush', ['+40% Critical Chance stacks with Combo Multiplier'], { compatName: 'Melee' });
  // A made-up damage-type table in the wiki's shape: Grineer resists Blast and is weak to Viral.
  const damageTypes = { Types: { Blast: { Negatives: ['Grineer'] }, Viral: { Positives: ['Grineer'] } } };

  const build = (mods, extra) => Object.assign({ weapon: braton, mods: mods.map(m => (m ? { mod: m, rank: 0 } : null)), exilus: null, arcane: null, frameArcanes: [], modSets: [sacrifice, vigilante], conditions: {} }, extra || {});
  const evaluate = b => { const r = W.computeWeapon(b); return { dps: r.burstDps, result: r }; };
  const info = target => ({ effectsOf: s => W.modEffects(s.mod, s.rank), target: target ? { name: target + ' target', faction: target } : null, damageTypes, typeMultiplier: W.typeMultiplier, baneFor: W.baneFor });
  const run = (mods, target, extra) => O.interplay(build(mods, extra), evaluate, info(target));
  const titles = r => r.findings.map(f => f.level + ': ' + f.title);

  // Crit chance 0.12 x 2.5 = 0.3. Average crit (1 + CC x (CM - 1)): both 1 + 0.3 x (1.6 x 2.2 - 1) = 1.756; without Vital
  // Sense 1 + 0.3 x 0.6 = 1.18; without Point Strike 1 + 0.12 x 2.52 = 1.3024; neither 1.072.
  // Factor 1.756 x 1.072 / (1.18 x 1.3024) = 1.2249. Vital Sense is worth 1.756 / 1.18 - 1 = 48.8% with Point Strike, 1.3024 / 1.072 - 1 = 21.5% without.
  T('interplay: critical chance and critical damage lift each other, measured (x1.225), and say why', () => {
    const r = run([pointStrike, vitalSense, serration]);
    const p = r.pairs.find(x => /Point Strike/.test(x.a) && /Vital Sense/.test(x.b));
    const back = O.interplay(build([vitalSense, pointStrike]), evaluate, info(null)).pairs[0];
    return r.pairs.length === 1 && p.kind === 'lift' && near(p.factor, 1.756 * 1.072 / (1.18 * 1.3024), 1e-4) && /critical hits/.test(p.why) &&
      near(back.withOther, 1.756 / 1.18 - 1, 1e-4) && near(back.withoutOther, 1.3024 / 1.072 - 1, 1e-4) && r.findings.length === 0;
  });
  T('interplay: two mods of one stat add together and are not called a conflict; independent multipliers are not a pair', () => {
    // Two elements of different types add to one pool as well (here ×0.82 measured), and merge: not a pair either.
    const r = run([serration, heavyCal, split]), els = run([heat, cold, toxin], 'Corpus');
    return r.pairs.length === 0 && els.pairs.length === 0;
  });
  T('interplay: two mods adding separate damage are not called a conflict; two that do the same job are', () => {
    // A made-up measure: Point Strike adds 100 and Hunter Munitions 300, apart (factor 500 x 100 / (400 x 200) = 0.625,
    // yet each adds as much beside the other). Then each alone doubles the damage and both together do no more.
    const has = (b, name) => b.mods.some(s => s && s.mod.name === name);
    const sum = b => ({ dps: 100 + (has(b, 'Point Strike') ? 100 : 0) + (has(b, 'Hunter Munitions') ? 300 : 0) });
    const same = b => ({ dps: has(b, 'Point Strike') || has(b, 'Hunter Munitions') ? 200 : 100 });
    const a = O.interplay(build([pointStrike, hunter]), sum, info(null)), s = O.interplay(build([pointStrike, hunter]), same, info(null));
    return a.pairs.length === 0 && s.pairs.length === 1 && s.pairs[0].kind === 'overlap' && near(s.pairs[0].factor, 0.5);
  });
  T('interplay: mods the game forbids together, and an Acuity mod beside multishot, are conflicts', () => {
    const r = run([galvChamber, split, acuity, serration]);
    const t = titles(r);
    return t.some(x => /^bad: Galvanized Chamber and Split Chamber cannot be fitted together/.test(x)) && t.some(x => /^bad: Primary Acuity locks multishot, so Galvanized Chamber, Split Chamber does nothing/.test(x)) && r.findings[0].level === 'bad';
  });
  T('interplay: a faction mod fits a target of its faction and does nothing against another', () => {
    const g = titles(run([bane, serration], 'Grineer')), c = titles(run([bane, serration], 'Corpus')), none = titles(run([bane, serration]));
    return g.some(x => /^good: Bane of Grineer fits Grineer target/.test(x)) && c.some(x => /^bad: Bane of Grineer does nothing against Corpus target/.test(x)) && none.length === 0;
  });
  T('interplay: a bonus per status type is weighed by the types the build applies and its status chance', () => {
    const impactOnly = Object.assign({}, braton, { damagePerShot: [24].concat(new Array(19).fill(0)), procChance: 0.3 });
    const statusy = Object.assign({}, braton, { procChance: 0.3 });
    const few = titles(O.interplay(Object.assign(build([overload]), { weapon: impactOnly }), evaluate, info(null)));
    const slow = titles(run([overload]));                                                  // 0.06 x 1.8 = 10.8% status chance
    const good = O.interplay(Object.assign(build([overload, heat]), { weapon: statusy }), evaluate, info(null));
    return few.some(x => /^warn: Galvanized Aptitude with only 1 status type/.test(x)) && slow.some(x => /^warn: Galvanized Aptitude with 10\.8% status chance/.test(x)) &&
      titles(good).some(x => /^good: Galvanized Aptitude with 4 status types/.test(x)) && /Heat, Impact, Puncture, Slash/.test(good.findings[0].why);
  });
  T('interplay: elements merged from mods are checked against the target: Blast resisted, Viral favoured, Viral with Slash', () => {
    // Braton's Slash is 12% of the damage once Viral is added, under the 15% line, so Viral with Slash needs Hunter Munitions' bleeds.
    const blast = titles(run([heat, cold], 'Grineer')), viral = titles(run([cold, toxin, hunter], 'Grineer')), plain = titles(run([cold, toxin], 'Grineer'));
    return blast.some(x => /^warn: Cold and Heat merge into Blast, which Grineer resists/.test(x)) && viral.some(x => /^good: Cold and Toxin merge into Viral, which Grineer is weak to/.test(x)) &&
      viral.some(x => /^good: Viral with Slash/.test(x)) && /not in the numbers/.test(run([cold, toxin, hunter], 'Grineer').findings.find(f => f.title === 'Viral with Slash').why) &&
      /is in the numbers/.test(O.interplay(build([cold, toxin, hunter]), evaluate, Object.assign(info('Grineer'), { statusCounted: true })).findings.find(f => f.title === 'Viral with Slash').why) && !plain.some(x => /Viral with Slash/.test(x)) && !blast.some(x => /Viral with Slash/.test(x));
  });
  T('interplay: crit damage and statuses on crits at low critical chance are warned about', () => {
    const t = titles(run([vitalSense, hunter]));
    return t.some(x => /^warn: Vital Sense at 12% critical chance/.test(x)) && t.some(x => /^warn: Hunter Munitions at 12% critical chance/.test(x));
  });
  T('interplay: an incomplete set, a lone Sacrificial piece and combo mods at combo 1 are noted', () => {
    const sacSteel = mod('Sacrificial Steel', ['+220% Critical Chance'], { modSet: sacrifice.uniqueName });
    const t = titles(run([vigArm, sacSteel, bloodRush]));
    const withCombo = titles(run([bloodRush], null, { conditions: { comboMultiplier: 3 } }));
    return t.some(x => /^warn: Sacrificial set: 1 of 2 pieces/.test(x)) && t.some(x => /^info: Vigilante set: 1 of 6 pieces/.test(x)) && t.some(x => /^info: Blood Rush grows with the combo multiplier/.test(x)) &&
      !withCombo.some(x => /combo multiplier/.test(x));
  });
  T('interplay: the build given is never changed, and an empty build has nothing to say', () => {
    const b = build([pointStrike, vitalSense]);
    const keep = JSON.stringify(b.mods.map(s => s && s.mod.name));
    O.interplay(b, evaluate, info('Grineer'));
    const empty = O.interplay(build([]), evaluate, info(null)), zero = O.interplay(build([pointStrike, vitalSense]), () => ({ dps: 0 }), info(null));
    return JSON.stringify(b.mods.map(s => s && s.mod.name)) === keep && empty.pairs.length === 0 && empty.findings.length === 0 && zero.pairs.length === 0;
  });
})(window.PantheonTest);
