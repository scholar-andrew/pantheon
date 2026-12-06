// Tests for a Warframe build's survival (app/js/engine/survival.js, plan 20 step 2b, s42). The numbers are the WARFRAME
// Wiki's own examples (Armor, Health, Shield, Mesmer Skin, Blessing pages, read 2026-11-25); the ability table is
// made up, shaped like app/data/wiki/abilities.json, with the real abilities' rows.
'use strict';

(function (T) {
  const V = window.PantheonSurvival;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps == null ? 1e-6 : eps);

  T('survival: armour 300 blocks half, 600 two thirds, 900 three quarters; 1000 health with 100 armour is 1,333 effective, with 600 armour 3,000 (wiki Armor)', () => {
    const e100 = V.evaluate({ health: 1000, shield: 0, armor: 100 }), e600 = V.evaluate({ health: 1000, shield: 0, armor: 600 });
    return near(V.armorReduction(300), 0.5) && near(V.armorReduction(600), 2 / 3) && near(V.armorReduction(900), 0.75) &&
      near(e100.effectiveHealth, 1333.33, 0.01) && near(e600.effectiveHealth, 3000) && e600.main === 'armour';
  });
  T('survival: shields count twice, and other damage reduction divides the whole: 1000 health, 600 armour, 500 shields = 4,000; with 50% reduction 8,000 (wiki Health, Effective Health)', () => {
    const a = V.evaluate({ health: 1000, shield: 500, armor: 600 });
    const b = V.evaluate({ health: 1000, shield: 500, armor: 600 }, { reduction: [{ name: 'Blessing', value: 0.5 }] });
    return near(a.effectiveHealth, 4000) && near(b.effectiveHealth, 8000) && near(b.lessDamage, 1 - (1 / 3) * 0.5);
  });
  T('survival: reductions multiply (50% and 50% make 75%); Overguard is untouched by armour and reduction but redirection covers it (1,000 Overguard behind Link 75% counts 4,000)', () => {
    const og = V.evaluate({ health: 0, shield: 0, armor: 0 }, { overguard: [{ name: 'Iron Skin', amount: 1000 }], reduction: [{ name: 'Eclipse', value: 0.5 }] });
    const linked = V.evaluate({ health: 0, shield: 0, armor: 0 }, { overguard: [{ name: 'Iron Skin', amount: 1000 }], redirection: [{ name: 'Link', value: 0.75 }] });
    return near(V.combine([0.5, 0.5]), 0.75) && near(og.effectiveHealth, 1000) && near(linked.effectiveHealth, 4000) && og.gate.overguardSeconds === 0.5;
  });
  T('survival: shield gate from max shields: 40 gives 0.56 s, 1,150 and more 2.5 s, none with no shields; Hildryn 3.5 s, Catalyzing Shields 1.33 s, Grenade Fan doubles (wiki Shield)', () => {
    return near(V.shieldGate(40), 40 / 180 + 1 / 3) && near(V.shieldGate(1150), 2.5, 0.001) && V.shieldGate(3000) === 2.5 && V.shieldGate(0) === 0 &&
      V.shieldGate(500, { hildryn: true }) === 3.5 && V.shieldGate(80, { catalyzing: true }) === 1.33 && near(V.shieldGate(40, { grenadeFan: true }), 2 * (40 / 180 + 1 / 3));
  });
  T('survival: shields recharge at 15 + 5% of max a second, so 900 shields refill in 15 s; the 4 s delay from empty can be cut by 80% at most (wiki Shield)', () => {
    const r = V.shieldRecharge(900), cut = V.shieldRecharge(900, 0, 0.95), fast = V.shieldRecharge(900, 1.2);
    return r.perSecond === 60 && near(r.fullSeconds, 15) && r.delay === 4 && near(cut.delay, 0.8) && near(fast.perSecond, 132);
  });
  T('survival: a gating build (Catalyzing Shields, 30 refills a minute, 2 hits a second) is safe 1.33 s each break and shrugs off about 110 hits a minute; its card says so in game words', () => {
    const r = V.evaluate({ health: 740, shield: 80, armor: 65 }, {}, { catalyzing: true, shieldRefillsPerMinute: 30, hitsPerSecond: 2 });
    const c = V.card(r);
    return near(r.gate.perMinute, 30) && near(r.gate.hitsShrugged, 30 * (1.33 * 2 + 1)) && r.main === 'gating' && c.headline === 'Shield gating' &&
      c.lines.includes('Safe for 1.3 s each time shields break · shrugs off about 110 hits a minute') && /not predicted/.test(c.how.join(' ')) &&
      /^740 health · 80 shields · 65 armour → Effective health \d/.test(c.lines[0]);
  });

  // A made-up kit with the real abilities' rows (wiki table shape).
  const table = {
    frames: {
      Trinity: { type: 'Warframe', abilities: ['Blessing'] }, Revenant: { type: 'Warframe', abilities: ['Mesmer Skin'] },
      Dante: { type: 'Warframe', abilities: ['Light Verse'] }, Baruuk: { type: 'Warframe', abilities: ['Desolate Hands'] }, Oberon: { type: 'Warframe', abilities: [] }
    },
    abilities: {
      Blessing: { frame: 'Trinity', key: 4, cost: 100, stats: [{ field: 'strength', scalesWith: 'strength', values: [25, 30, 40, 50], unit: '%', label: 'damage reduction' }, { field: 'misc', values: [75], unit: '%', label: 'damage reduction cap' }] },
      'Mesmer Skin': { frame: 'Revenant', key: 2, cost: 75, stats: [{ field: 'strength', scalesWith: 'strength', values: [3, 4, 5, 6], unit: '', label: 'number of charges' }] },
      'Light Verse': { frame: 'Dante', key: 2, cost: 25, stats: [{ field: 'strength', scalesWith: 'strength', values: [200, 250, 300, 350], unit: '', label: 'Overguard gain' }, { field: 'strength', scalesWith: 'strength', values: [7500, 10000, 12500, 15000], unit: '', label: 'Overguard cap' }, { field: 'misc', values: [1], unit: 's', label: 'Invulnerability duration on cast' }] },
      'Desolate Hands': { frame: 'Baruuk', key: 2, cost: 75, stats: [{ field: 'strength', scalesWith: 'strength', values: [3, 4, 6, 8], unit: '', label: 'number of charges' }, { field: 'misc', values: [10], unit: '%', label: 'damage reduction per dagger' }, { field: 'misc', values: [90], unit: '%', label: 'damage reduction cap' }] }
    }
  };
  T('survival kit: Blessing 50% at 100% Strength, held to its 75% cap at 200%; Mesmer Skin 6 x 2.55 = 15.3 charges rounds up to 16 (wiki Mesmer Skin); Light Verse 350 Overguard and 1 s invulnerable; Oberon\'s passive blocks 3 hits', () => {
    const bl1 = V.kitParts(table, 'Trinity', { strength: 1 }).reduction[0], bl2 = V.kitParts(table, 'Trinity', { strength: 2 }).reduction[0];
    const ms = V.kitParts(table, 'Revenant', { strength: 2.55 }).blocks[0];
    const lv = V.kitParts(table, 'Dante', { strength: 1 }), ob = V.kitParts(table, 'Oberon', {});
    return near(bl1.value, 0.5) && near(bl2.value, 0.75) && near(bl2.uncapped, 1) && ms.hits === 16 && ms.invulnerable === 1 &&
      lv.overguard[0].amount === 350 && lv.invulnerable[0].seconds === 1 && ob.blocks[0].hits === 3;
  });
  T('survival kit: a bonus for one ability slot only (Precision Intensify: byKey) counts for that slot\'s ability and no other', () => {
    const t = { frames: { Pair: { type: 'Warframe', abilities: ['Mesmer Skin', 'Blessing'] } }, abilities: table.abilities };
    const plain = V.kitParts(t, 'Pair', { strength: 1 }), two = V.kitParts(t, 'Pair', { strength: 1 }, { byKey: { 2: { strength: 0.5 } } }), one = V.kitParts(t, 'Pair', { strength: 1 }, { byKey: { 1: { strength: 1.55 } } });
    return near(plain.reduction[0].value, 0.5) && near(two.reduction[0].value, 0.75) && two.blocks[0].hits === 6 && one.blocks[0].hits === 16 && near(one.reduction[0].value, 0.5);
  });
  T('survival kit (s57): Night Form adds 250 armour and 150 shields, Warcry +50% armour, Elemental Ward\'s first element +55% health; Elude dodges gunfire (60% of enemy damage), Decoy draws half the fire', () => {
    const t = { frames: { F: { type: 'Warframe', abilities: ['Metamorphosis', 'Warcry', 'Elemental Ward', 'Elude', 'Decoy'] } }, abilities: {
      Metamorphosis: { stats: [{ field: 'strength', scalesWith: 'strength', values: [250], unit: '', label: 'armor bonus', tab: 'Night' }, { field: 'strength', scalesWith: 'strength', values: [150], unit: '', label: 'shield bonus', tab: 'Night' }, { field: 'strength', scalesWith: 'strength', values: [25], unit: '%', label: 'damage bonus', tab: 'Day' }] },
      Warcry: { stats: [{ field: 'strength', scalesWith: 'strength', values: [50], unit: '%', label: 'armor buff' }] },
      'Elemental Ward': { stats: [{ field: 'strength', scalesWith: 'strength', values: [55], unit: '%', label: 'Health bonus', tab: 'Heat' }, { field: 'strength', scalesWith: 'strength', values: [30], unit: '%', label: 'Shield bonus', tab: 'Electricity' }] },
      Elude: { stats: [] }, Decoy: { stats: [] } } };
    const k = V.kitParts(t, 'F', { strength: 1 }), b = n => k.bonus.find(x => x.name === n), r = n => k.reduction.find(x => x.name === n);
    return b('Metamorphosis').armor === 250 && b('Metamorphosis').shield === 150 && near(b('Warcry').armorPct, 0.5) && near(b('Elemental Ward').healthPct, 0.55) && b('Elemental Ward').shieldPct === 0
      && near(r('Elude').value, 0.6) && /gunfire only/.test(r('Elude').note) && near(r('Decoy').value, 0.5);
  });
  T('survival kit: Desolate Hands 10% per dagger, 8 daggers at 100% Strength = 80%, 12 at 150% held to the 90% cap; a build with it takes 90% less damage on top of its armour', () => {
    const a = V.kitParts(table, 'Baruuk', { strength: 1 }).reduction[0], b = V.kitParts(table, 'Baruuk', { strength: 1.5 });
    const r = V.evaluate({ health: 1000, shield: 0, armor: 300 }, b);
    return near(a.value, 0.8) && near(b.reduction[0].value, 0.9) && near(r.effectiveHealth, 20000) && near(r.lessDamage, 0.95) && r.main === 'reduction';
  });
  T('survival kit: a row with a low and a high case (Kinetic Plating 20% on an empty battery, 100% full) counts the low one and says the high one, so no build reads as unkillable', () => {
    const t = { frames: { Gauss: { type: 'Warframe', abilities: ['Kinetic Plating'] } }, abilities: { 'Kinetic Plating': { frame: 'Gauss', key: 2, cost: 25, stats: [
      { field: 'strength', scalesWith: 'strength', values: [14, 16, 18, 20], maxValues: [70, 80, 90, 100], unit: '%', label: 'damage reduction' },
      { field: 'misc', values: [50], unit: '%', label: 'damage reduction cap at empty battery' }, { field: 'misc', values: [100], unit: '%', label: 'damage reduction cap at full battery' }] } } };
    const kp = V.kitParts(t, 'Gauss', { strength: 1 }).reduction[0];
    return near(kp.value, 0.2) && /up to 100%/.test(kp.note) && Number.isFinite(V.evaluate({ health: 370, shield: 370, armor: 65 }, { reduction: [kp] }).effectiveHealth);
  });
})(window.PantheonTest);
