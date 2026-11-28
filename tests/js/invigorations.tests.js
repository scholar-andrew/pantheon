// Tests for the judgement of predicted invigoration offers (app/js/engine/invigorations.js), over made-up answers
// of the helper.
'use strict';

(function (T0) {
  const T = (name, fn) => T0('invigorations: ' + name, fn);
  const I = window.PantheonInvigorations;
  const P = '/Lotus/Powersuits/';
  const A = [P + 'Wraith/WraithBaseSuit', P + 'Revenant/RevenantBaseSuit', P + 'Necro/NecroBaseSuit'];
  const B = [P + 'Volt/VoltBaseSuit', P + 'Harlequin/HarlequinBaseSuit', P + 'Hoplite/HopliteBaseSuit'];
  const C = [P + 'Rhino/RhinoBaseSuit', P + 'Mag/MagBaseSuit', P + 'Frost/FrostBaseSuit'];
  const OFF = ['/Lotus/Upgrades/Invigorations/Offensive/OffensiveInvigorationPowerStrength', '/Lotus/Upgrades/Invigorations/Offensive/OffensiveInvigorationMeleeDamage', '/Lotus/Upgrades/Invigorations/Offensive/OffensiveInvigorationPowerDuration'];
  const UTI = ['/Lotus/Upgrades/Invigorations/Utility/UtilityInvigorationPowerEfficiency', '/Lotus/Upgrades/Invigorations/Utility/UtilityInvigorationMovementSpeed', '/Lotus/Upgrades/Invigorations/Utility/UtilityInvigorationEnergyRegen'];
  const names = { [A[0]]: 'Sevagoth', [A[1]]: 'Revenant', [A[2]]: 'Nekros', [B[0]]: 'Volt', [B[1]]: 'Mirage', [B[2]]: 'Styanax', [C[0]]: 'Rhino', [C[1]]: 'Mag', [C[2]]: 'Frost' };
  const opts = { suitName: id => names[id] || '', buffName: id => ({ [OFF[0]]: '+200% Ability Strength' })[id] || '' };
  const pred = (suits, from, peek) => ({ suits, offensive: OFF, utility: UTI, askedAt: 5, from, peek: !!peek });
  const state = (week, accWeek, offers, weeks, more) => Object.assign({ week, setting: 'on', hasName: true, account: { week: accWeek, offers }, weeks }, more || {});

  T('this week\'s offers are in the account: the target is next week; nothing asked yet, nothing to trust or warn about', () => {
    const j = I.judge(state(600, 600, A, { 600: { actual: A, predicted: null } }), opts);
    const off = I.judge(state(600, 600, A, {}, { setting: 'off' }), opts), noName = I.judge(state(600, 600, A, {}, { hasName: false }), opts);
    return j.target.week === 601 && j.target.when === 'next week' && j.prediction === null && j.canAsk === true && j.trust === 'none' && j.warnings.length === 0 &&
      j.now.offers.map(x => x.name).join() === 'Sevagoth,Revenant,Nekros' && j.now.weeksOld === 0 && /Not checked yet/.test(j.trustText) &&
      off.canAsk === false && /off/.test(off.whyNot) && noName.canAsk === false && /name/.test(noName.whyNot);
  });

  T('a prediction is shown with its buffs and called unproven until an earlier one has been held against the game', () => {
    const j = I.judge(state(600, 600, A, { 600: { actual: A, predicted: null }, 601: { actual: null, predicted: pred(B, A, true) } }), opts);
    return j.prediction.suits.map(x => x.name).join() === 'Volt,Mirage,Styanax' && j.prediction.suits[0].offensive === '+200% Ability Strength' && j.prediction.suits[1].offensive === 'Melee Damage' &&
      j.prediction.suits[2].utility === 'Energy Regen' && j.trust === 'unproven' && j.warnings.length === 0 && j.record.checked === 0;
  });

  T('earlier predictions that came true make it proven; one that did not is a warning, and the latest failing means do not rely on it', () => {
    const good = I.judge(state(601, 601, B, { 600: { actual: A, predicted: null }, 601: { actual: [B[2], B[0], B[1]], predicted: pred(B, A, true) }, 602: { actual: null, predicted: pred(C, B, true) } }), opts);
    const bad = I.judge(state(601, 601, C, { 600: { actual: A, predicted: null }, 601: { actual: C, predicted: pred(B, A, true) } }), opts);
    const mixed = I.judge(state(602, 602, C, { 600: { actual: A, predicted: pred(C, C, true) }, 601: { actual: B, predicted: pred(B, A, true) }, 602: { actual: C, predicted: pred(C, B, true) } }), opts);
    return good.trust === 'proven' && /Checked once/.test(good.trustText) && good.warnings.length === 0 && good.record.right === 1 && good.prediction.suits[0].name === 'Rhino' &&
      bad.trust === 'broken' && bad.warnings.length === 1 && /did not come true: it said Volt, Mirage, Styanax, the game offered Rhino, Mag, Frost/.test(bad.warnings[0]) && bad.record.wrong === 1 &&
      mixed.trust === 'mixed' && mixed.record.checked === 3 && mixed.record.wrong === 1 && mixed.warnings.some(w => /1 of 3 earlier predictions did not match/.test(w));
  });

  T('data that does not fit is said: old offers, a prediction made from other offers, an unknown or repeated Warframe, no offers at all', () => {
    const old = I.judge(state(603, 600, A, { 600: { actual: A, predicted: null } }), opts);
    const lastWeek = I.judge(state(601, 600, A, {}), opts);
    const other = I.judge(state(600, 600, A, { 601: { actual: null, predicted: pred(B, C, true) } }), opts);
    const unknown = I.judge(state(600, 600, A, { 601: { actual: null, predicted: pred([B[0], P + 'New/NewBaseSuit', B[0]], A, true) } }), opts);
    const none = I.judge(state(600, null, [], {}), opts);
    return old.target.week === 603 && old.target.when === 'this week' && old.now.weeksOld === 3 && /3 weeks old/.test(old.warnings[0]) &&
      lastWeek.target.week === 601 && lastWeek.target.when === 'this week' && lastWeek.warnings.length === 0 &&
      other.warnings.length === 1 && /made from other offers \(Rhino, Mag, Frost\) than your account shows now \(Sevagoth, Revenant, Nekros\)/.test(other.warnings[0]) &&
      unknown.warnings.length === 2 && /does not know \(New\)/.test(unknown.warnings[0]) && /same Warframe twice/.test(unknown.warnings[1]) &&
      none.target === null && none.canAsk === false && /no three invigoration offers/.test(none.whyNot) && I.judge(null, opts).target === null && I.same([1, 2], [2, 1]) && !I.same([1], [1, 2]);
  });
})(window.PantheonTest);
