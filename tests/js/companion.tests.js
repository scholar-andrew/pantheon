// Tests for the companion maths (app/js/engine/companion.js), over made-up companions and mods written as DE's
// export writes them. Numbers worked by hand in the comments.
'use strict';

(function (T0) {
  const T = (name, fn) => T0('companion: ' + name, fn);
  const C = window.PantheonCompanion;
  const carrier = { name: 'Carrier Prime', uniqueName: '/S/CarrierPrime', productCategory: 'Sentinels', health: 650, shield: 300, armor: 150 };
  const kavat = { name: 'Smeeta Kavat', uniqueName: '/K/Smeeta', productCategory: 'KubrowPets', health: 390, shield: 230, armor: 300 };
  const kubrow = { name: 'Huras Kubrow', uniqueName: '/K/Huras', productCategory: 'KubrowPets', health: 560, shield: 490, armor: 300 };
  const charger = { name: 'Helminth Charger', uniqueName: '/K/Charger', productCategory: 'KubrowPets', health: 710, shield: 330, armor: 300 };
  const venari = { name: 'Venari', uniqueName: '/V', productCategory: 'SpecialItems', health: 900, shield: 0, armor: 350 };
  const mod = (name, compat, ranks, drain) => ({ name, compatName: compat, uniqueName: '/M/' + name, baseDrain: drain == null ? 2 : drain, levelStats: ranks.map(s => ({ stats: [].concat(s) })) });
  const vitality = mod('Enhanced Vitality', 'COMPANION', ['+23% Health', '+250% Health']);
  const redirection = mod('Calculated Redirection', 'COMPANION', ['+23% Shield Capacity', '+250% Shield Capacity'], 4);
  const fiber = mod('Metal Fiber', 'COMPANION', ['+23% Armor', '+250% Armor'], 4);
  const linkV = mod('Link Vitality', 'COMPANION', ['Increase Health by +11% of Warframe\'s Max Health', 'Increase Health by +125% of Warframe\'s Max Health']);
  const linkR = mod('Link Redirection', 'COMPANION', ['Increase Shield by +125% of Warframe\'s Max Shield']);
  const linkF = mod('Link Fiber', 'COMPANION', ['Increase Max Armor by +125% of Warframe\'s Armor']);
  const medi = mod('Medi-Pet Kit', 'COMPANION', ['<DT_X>+12 Companion Health Regen/s / -15s Companion Recovery Time']);
  const pack = mod('Primed Pack Leader', 'COMPANION', ['+183 Health per hit / +2,200 Overguard Max']);
  const vacuum = mod('Vacuum', 'ROBOTIC', ['Detects and collects items within 11.5m for its owner, including mods.'], 0);
  const regen = mod('Regen', 'Sentinel', ['Revive'], 0), fetch = mod('Fetch', 'BEAST', ['Pulls items'], 0), claws = mod('Maul', 'Claws', ['+330% Melee Damage']);
  const tek = mod('Tek Enhance', 'Kavat', ['+30% Kavat Ability Duration']), mecha = mod('Mecha Recharge', 'Kubrow', ['+90% Shield Recharge']);
  const own = mod('Looter', 'Carrier', ['Breaks crates']), rifle = mod('Serration', 'Rifle', ['+165% Damage']), broken = { name: 'X', compatName: 'COMPANION' };

  T('a mod goes on a companion by what its own line names: every companion, robotic or beast, Kubrow or Kavat, or the companion itself (a Prime takes its plain cousin\'s)', () => {
    const fits = c => [vitality, vacuum, regen, fetch, claws, tek, mecha, own, rifle, broken].filter(m => C.modFits(m, c)).map(m => m.name).join();
    return fits(carrier) === 'Enhanced Vitality,Vacuum,Regen,Looter' && fits(kavat) === 'Enhanced Vitality,Fetch,Tek Enhance' && fits(kubrow) === 'Enhanced Vitality,Fetch,Mecha Recharge' &&
      fits(charger) === 'Enhanced Vitality,Fetch,Mecha Recharge' && fits(venari) === '' && C.kindOf(carrier) === 'sentinel' && C.kindOf(kavat) === 'beast' && C.kindOf(venari) === '' && C.kindOf(null) === '' &&
      !C.modFits(null, carrier) && C.SLOTS === 10;
  });

  T('health, shields and armour: its own figure times one plus the percent mods, plus a Link mod\'s share of the Warframe\'s; the drain is added up', () => {
    const frame = { health: 1000, shields: 400, armor: 200 };
    const r = C.evaluate(carrier, [{ mod: vitality, rank: 1 }, { mod: redirection, rank: 0 }, null, { mod: linkV, rank: 1 }, { mod: linkF, rank: 0 }, { mod: medi, rank: 0 }, { mod: pack, rank: 0 }, { mod: vacuum, rank: 0 }], frame);
    // Health 650 x (1 + 2.5) + 1.25 x 1000 = 2275 + 1250 = 3525; shields 300 x 1.23 = 369; armour 150 + 1.25 x 200 = 400.
    // Drain: (2+1) + (4+0) + (2+1) + (2+0) + (2+0) + (2+0) + (0+0) = 16.
    const bare = C.evaluate(carrier, [], null), noFrame = C.evaluate(carrier, [{ mod: linkV, rank: 1 }, { mod: linkR, rank: 0 }], null);
    return Math.abs(r.stats.health.value - 3525) < 1e-6 && r.stats.health.base === 650 && Math.abs(r.stats.health.percent - 2.5) < 1e-9 && r.stats.health.link === 1250 &&
      Math.abs(r.stats.shields.value - 369) < 1e-6 && Math.abs(r.stats.armor.value - 400) < 1e-6 && r.stats.health.lines.join('; ') === 'Enhanced Vitality +250%; Link Vitality +125% of your Warframe\'s' &&
      r.regen === 12 && r.overguard === 2200 && r.drain === 16 && r.needsFrame === false &&
      r.other.map(o => o.mod + '=' + o.lines.join('|')).join(';') === 'Medi-Pet Kit=-15s Companion Recovery Time;Primed Pack Leader=+183 Health per hit;Vacuum=Detects and collects items within 11.5m for its owner, including mods.' &&
      bare.stats.health.value === 650 && bare.stats.shields.value === 300 && bare.stats.armor.value === 150 && bare.drain === 0 && bare.other.length === 0 &&
      noFrame.needsFrame === true && noFrame.stats.health.value === 650 && noFrame.stats.health.linkShare === 1.25 && noFrame.stats.shields.value === 300;
  });

  T('a mod\'s lines are read at its rank, with DE\'s marks taken off; a line that is not a number here is kept in its own words', () => {
    const g0 = C.modGives(vitality, 0), g9 = C.modGives(vitality, 9), gm = C.modGives(medi, 0), none = C.modGives(null, 0);
    return Math.abs(g0.percent.health - 0.23) < 1e-9 && Math.abs(g9.percent.health - 2.5) < 1e-9 && gm.regen === 12 && gm.other.join() === '-15s Companion Recovery Time' &&
      Math.abs(C.modGives(linkR, 0).link.shields - 1.25) < 1e-9 && Math.abs(C.modGives(linkF, 0).link.armor - 1.25) < 1e-9 && none.regen === 0 && none.other.length === 0;
  });

  T('an Archwing and a Necramech use the same maths: their own mods only, eight and twelve slots, energy and the four ability stats beside health, shields and armour', () => {
    const wing = { name: '<ARCHWING> Odonata Prime', uniqueName: '/A/OdonataPrime', productCategory: 'SpaceSuits', health: 650, shield: 640, armor: 100, power: 85 };
    const mech = { name: 'Voidrig', uniqueName: '/N/Voidrig', productCategory: 'MechSuits', health: 1400, shield: 850, armor: 385, power: 175 };
    const dur = mod('Enhanced Durability', 'Archwing', ['+100% Health'], 4), aux = mod('Auxiliary Power', 'Archwing', ['+100% Energy Max'], 6), morph = mod('Primed Morphic Transformer', 'Archwing', ['+5% Ability Strength', '+55% Ability Strength'], 6),
      reroute = mod('System Reroute', 'Archwing', ['+55% Ability Efficiency'], 6), thrust = mod('Hyperion Thrusters', 'Archwing', ['+27.5% Flight Speed'], 10);
    const nVit = mod('Necramech Vitality', 'Necramech', ['+100% Health'], 6), nInt = mod('Necramech Intensify', 'Necramech', ['+30% Ability Strength'], 6), nSteel = mod('Necramech Steel Fiber', 'Necramech', ['+100% Armor'], 6), ownMod = mod('Wing Thing', 'Odonata Prime', ['x']);
    const fits = c => [vitality, vacuum, dur, aux, nVit, nInt, ownMod, rifle].filter(m => C.modFits(m, c)).map(m => m.name).join();
    // (s54) At full rank: Odonata Prime health 650 + 250, shields 640 + 200, energy 85 + 50; Voidrig health 1400 + 1000.
    // Odonata Prime: health 900 x 2 = 1800; energy 135 x 2 = 270; Strength 100% + 55% = 155%; Efficiency 155%. Drain (4+0)+(6+0)+(6+1)+(6+0)+(10+0) = 33.
    const w = C.evaluate(wing, [{ mod: dur, rank: 0 }, { mod: aux, rank: 0 }, { mod: morph, rank: 1 }, { mod: reroute, rank: 0 }, { mod: thrust, rank: 0 }], null);
    // Voidrig: health 2400 x 2 = 4800 (the game's Arsenal, 2026-11-30); armour 385 x 2 = 770; Strength 130%.
    const m = C.evaluate(mech, [{ mod: nVit, rank: 0 }, { mod: nSteel, rank: 0 }, { mod: nInt, rank: 0 }], null);
    // A companion keeps energy and ability lines in the mod's own words (it has no such numbers of its own here).
    const pet = C.evaluate(carrier, [{ mod: mod('Odd', 'COMPANION', ['+50% Energy Max / +20% Ability Strength']), rank: 0 }], null);
    return C.kindOf(wing) === 'archwing' && C.kindOf(mech) === 'necramech' && C.slotsOf(wing) === 8 && C.slotsOf(mech) === 12 && C.slotsOf(carrier) === 10 && C.vehicle(wing) && !C.vehicle(carrier) &&
      fits(wing) === 'Enhanced Durability,Auxiliary Power,Wing Thing' && fits(mech) === 'Necramech Vitality,Necramech Intensify' &&
      Object.keys(w.stats).join() === 'health,shields,armor,energy' && w.stats.health.value === 1800 && w.stats.energy.value === 270 && w.stats.shields.value === 840 && w.stats.armor.value === 100 &&
      C.evaluate({ name: '<ARCHWING> Odonata', productCategory: 'SpaceSuits', health: 425, shield: 430, armor: 100, power: 85 }, [], null).stats.health.value === 525 && C.evaluate(carrier, [], null).stats.health.value === carrier.health &&
      Math.abs(w.ability.values.strength - 1.55) < 1e-9 && Math.abs(w.ability.values.efficiency - 1.55) < 1e-9 && w.ability.values.range === 1 && w.ability.lines.strength.join() === 'Primed Morphic Transformer +55%' &&
      w.drain === 33 && w.other.map(o => o.mod + '=' + o.lines.join()).join() === 'Hyperion Thrusters=+27.5% Flight Speed' && w.needsFrame === false &&
      m.stats.health.value === 4800 && m.stats.shields.value === 1050 && m.stats.armor.value === 770 && Math.abs(m.ability.values.strength - 1.3) < 1e-9 && m.stats.energy.value === 225 &&
      pet.ability === null && Object.keys(pet.stats).join() === 'health,shields,armor' && pet.other[0].lines.join('|') === '+50% Energy Max|+20% Ability Strength';
  });

  T('a companion or vehicle build becomes a share code of its own kind and comes back with its mods and the Warframe numbers', () => {
    const S = window.PantheonShare, build = { id: 'gearbuild0000001', savedAt: 5, name: 'Carrier tank', kind: 'companion', item: '/Lotus/Types/Sentinels/SentinelPowersuits/CarrierPowerSuit',
      mods: [{ id: '/Lotus/Upgrades/Mods/Sentinel/SentinelHealthMod', rank: 10 }, null], frame: { health: 740, shields: 555, armor: 480 } };
    const code = S.encode('G', build), back = S.decode(code, 1800000000000, 0.5);
    return /^PAN1\.G\.[A-Za-z0-9_-]+\.[0-9a-f]{8}$/.test(code) && back.ok && back.kind === 'G' && back.words === 'companion or vehicle build' && back.build.name === 'Carrier tank (shared)' &&
      back.build.id !== build.id && !('savedAt' in back.build) && back.build.kind === 'companion' && back.build.item === build.item && back.build.mods[0].rank === 10 && back.build.mods[1] === null && back.build.frame.armor === 480 &&
      S.encode('G', { name: 'x', kind: 'companion', item: 'not a path' }) === '' && /names no weapon/.test(S.decode(code.replace('.G.', '.W.').replace(/\.[0-9a-f]{8}$/, '.' + S.sum('W' + code.split('.')[2])), 1, 0).error);
  });
  window.PantheonTest('companion weapons and Arch-melee (s52): a blade swings but neither builds combo (audit N2) or has heavy attacks or slams; a companion weapon takes the riven of its kind and an Arch-melee none', () => {
    const W = window.PantheonWeapon, R = window.PantheonRiven;
    const base = { damagePerShot: [0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], totalDamage: 100, criticalChance: 0.2, criticalMultiplier: 2, procChance: 0.1, fireRate: 1, heavyAttackDamage: 400, slideAttack: 200, slamRadialDamage: 300, comboDuration: 5 };
    const sword = Object.assign({ name: 'Sword', uniqueName: '/Lotus/Weapons/Tenno/Melee/LongSword/X', productCategory: 'Melee' }, base);
    const arch = Object.assign({ name: 'Veritux', uniqueName: '/Lotus/Weapons/Tenno/Archwing/Melee/ArchSwordWeapon', productCategory: 'SpaceMelee' }, base);
    const glaive = Object.assign({ name: 'Deconstructor', uniqueName: '/Lotus/Types/Sentinels/SentinelWeapons/SentGlaiveWeapon', productCategory: 'SentinelWeapons' }, base);
    const gun = Object.assign({ name: 'Laser Rifle', uniqueName: '/Lotus/Types/Sentinels/SentinelWeapons/LaserRifle', productCategory: 'SentinelWeapons' }, base);
    const run = w => W.computeWeapon({ weapon: w, mods: [], conditions: { comboMultiplier: 5 } });
    const s = run(sword), a = run(arch), g = run(glaive);
    return W.isMelee(sword) && W.isMelee(arch) && W.isMelee(glaive) && !W.isMelee(gun) && W.hasCombo(sword) && !W.hasCombo(arch) && a.combo === 1 && !W.hasCombo(glaive) && !W.hasCombo(gun)
      && !!s.heavy && s.heavy.combo === 5 && !!s.slide && !a.heavy && !a.slide && !a.slam && !g.heavy && !g.slam
      && R.typeFor(W.weaponClass(glaive)) === 'PlayerMeleeWeaponRandomModRare' && R.typeFor(W.weaponClass(gun)) === 'LotusRifleRandomModRare' && R.typeFor(W.weaponClass(arch)) === null;
  });
  window.PantheonTest('a weapon whose form follows its stance (s52): the Dark Split-Sword takes the Heavy Blade numbers with a Heavy Blade stance, and stays as it is with another stance, none, or no table', () => {
    const A = window.PantheonAttacks, types = window.PantheonWeapon.TYPES, id = Object.keys(A.STANCE_FORMS)[0], single = A.STANCE_FORMS[id]['Heavy Blade'];
    const w = { uniqueName: id, name: 'Dark Split-Sword', productCategory: 'Melee', damagePerShot: types.map(() => 0), totalDamage: 116, criticalChance: 0.25, criticalMultiplier: 2.5, procChance: 0.15, fireRate: 1.17 };
    const table = { [single]: { attacks: [{ name: 'Slam Attack', damage: { Impact: 460 } }, { name: 'Normal Attack', damage: { Puncture: 78, Radiation: 100, Slash: 52 }, critChance: 0.15, critMultiplier: 2, statusChance: 0.25, fireRate: 0.917 }] } };
    const heavy = A.stanceForm(w, { compatName: 'Heavy Blade' }, table, types);
    return heavy !== w && heavy._form === 'Heavy Blade' && heavy.totalDamage === 230 && heavy.damagePerShot[types.indexOf('Radiation')] === 100 && heavy.criticalChance === 0.15 && heavy.criticalMultiplier === 2 && heavy.procChance === 0.25 && heavy.fireRate === 0.917
      && A.stanceForm(w, { compatName: 'Heavy Blade' }, table, types) === heavy && w.totalDamage === 116
      && A.stanceForm(w, { compatName: 'Dual Swords' }, table, types) === w && A.stanceForm(w, null, table, types) === w && A.stanceForm(w, { compatName: 'Heavy Blade' }, {}, types) === w
      && A.stanceForm({ uniqueName: '/Lotus/Other' }, { compatName: 'Heavy Blade' }, table, types).uniqueName === '/Lotus/Other';
  });
  window.PantheonTest('Incarnon install costs against what is held (s52): each line with what is there and what is short; a name the game data does not know is counted as unknown, never as held', () => {
    const I = window.PantheonIncarnon, c = { install: [{ count: 20, name: 'Pathos Clamp' }, { count: 60, name: 'Rune Marrow' }, { count: 5, name: 'Mystery' }] };
    const have = { 'Pathos Clamp': { id: '/p/clamp', have: 25 }, 'Rune Marrow': { id: '/p/marrow', have: 10 } };
    const h = I.costsHeld(c, n => have[n] || null), all = I.costsHeld({ install: c.install.slice(0, 1) }, n => have[n] || null), none = I.costsHeld(null, null);
    return h.rows.length === 3 && h.rows[0].short === 0 && h.rows[1].short === 50 && h.rows[1].id === '/p/marrow' && h.rows[2].id === null && h.rows[2].have === null && h.rows[2].short === null
      && h.short.length === 1 && h.unknown === 1 && !h.ready && all.ready && none.rows.length === 0 && !none.ready;
  });
})(window.PantheonTest);
