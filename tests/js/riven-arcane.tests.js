// Golden-value tests for rivens (app/js/engine/riven.js) and arcanes / Exilus in weapon.js.
// Riven expectations are the wiki's own ranges (Riven Mods, Overview table for rifles, read 2026-11-21);
// riven base values and arcane text are copied from DE's ExportUpgrades / ExportRelicArcane (build 2026.10.28).
'use strict';

(function (T) {
  const W = window.PantheonWeapon, R = window.PantheonRiven;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps || 1e-6) * Math.max(1, Math.abs(b));
  const mod = (name, compatName, stats) => ({ name, compatName, levelStats: [{ stats }] });
  const entry = (tag, value, locTag) => ({ tag, upgradeValues: [{ value, locTag }] });
  const rifle = [
    entry('WeaponDamageAmountMod', 0.018333299, '|val|% Damage'),
    entry('WeaponCritChanceMod', 0.016666001, '|val|% Critical Chance'),
    entry('WeaponFireIterationsMod', 0.0099999998, '|val|% Multishot'),
    entry('WeaponFactionDamageGrineer', 0.0049999999, '|val| Damage to Grineer'),
    entry('WeaponFireDamageMod', 0.0099999998, '|val|% <DT_FIRE_COLOR>Heat'),
    entry('WeaponFreezeDamageMod', 0.0099999998, '|val|% <DT_FREEZE_COLOR>Cold'),
    entry('WeaponToxinDamageMod', 0.0099999998, '|val|% <DT_POISON_COLOR>Toxin'),
    entry('WeaponClipMaxMod', 0.0055550002, '|val|% Magazine Capacity'),
    entry('WeaponPunctureDepthMod', 0.029999999, '|val| Punch Through')
  ];
  const base = tag => rifle.find(e => e.tag === tag).upgradeValues[0].value;
  const braton = { name: 'Braton', uniqueName: '/Lotus/Weapons/Tenno/Rifle/Rifle', damagePerShot: [7.9200001, 7.9200001, 8.1599998, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], totalDamage: 24, criticalChance: 0.12, criticalMultiplier: 1.6, procChance: 0.060000002, fireRate: 8.75, productCategory: 'LongGuns', magazineSize: 45, reloadTime: 2, multishot: 1 };
  const lex = { name: 'Lex', uniqueName: '/Lotus/Weapons/Tenno/Pistol/HeavyPistol', productCategory: 'Pistols', damagePerShot: [13, 104, 13], totalDamage: 130 };
  const hek = { name: 'Hek', uniqueName: '/Lotus/Weapons/Tenno/Shotgun/QuadShotgun', productCategory: 'LongGuns', damagePerShot: [1, 1, 1], totalDamage: 3 };
  const serration = mod('Serration', 'Rifle', ['+165% Damage']);
  const bane = mod('Bane of Grineer', 'Rifle', ['x1.3 Damage to Grineer']);
  const vile = mod('Vile Precision', 'Rifle', ['-90% Weapon Recoil', '-36% Fire Rate (x2 for Bows)']);
  const merciless = { name: 'Primary Merciless', levelStats: [{ stats: ['On Kill:\r\n+5% Damage for 4s. Stacks up to 12x.'] }, { stats: [] }, { stats: [] }, { stats: [] }, { stats: [] },
    { stats: ['On Kill:\r\n+30% Damage for 4s. Stacks up to 12x.\r\n+30% Reload Speed', '+30% Reload Speed'] }] };
  const fury = { name: 'Arcane Fury', levelStats: [{ stats: ['On Critical Hit:\r\n60% chance for +180% Melee Damage to Melee Weapons for 18s\r\n+1 Arcane Revive', '+1 Arcane Revive'] }] };
  const frostbite = { name: 'Primary Frostbite', levelStats: [{ stats: ['On <DT_FREEZE_COLOR>Cold Status Effect:\r\n+3% Critical Damage and +2.25% Multishot for 12s. Stacks up to 40x.'] }] };
  const crux = { name: 'Primary Crux', levelStats: [{ stats: ['On Weak Point Hit: Gain +30% Status Chance and +6% Ammo Efficiency for 10s. Stacks up to 10x.'] }] };
  const run = build => W.computeWeapon(Object.assign({ weapon: braton, mods: [] }, build));

  // --- riven values against the wiki's rank-8 ranges (rifle) ---
  // The wiki rounds the rifle Damage base to 165%; DE's value is 164.99997%, so the ends land on 133.6497% and
  // 163.3497% (the wiki prints 133.7 / 163.4). Compared within 0.05 percentage points.
  T('riven: +3/-0 Damage spans 133.7% to 163.4% (within rounding)', () => {
    const r = R.statRange(base('WeaponDamageAmountMod'), 8, 3, 0, false);
    return Math.abs(r[0] * 100 - 133.7) < 0.06 && Math.abs(r[1] * 100 - 163.4) < 0.06;
  });
  T('riven: +2/-0 Damage tops out at 215.6%', () => R.display('|val|% Damage', R.statRange(base('WeaponDamageAmountMod'), 8, 2, 0, false)[1]) === '+215.6%');
  T('riven: +3/-1 Damage spans 167.1% to 204.2%', () => {
    const r = R.statRange(base('WeaponDamageAmountMod'), 8, 3, 1, false);
    return R.display('|val|% Damage', r[0]) === '+167.1%' && R.display('|val|% Damage', r[1]) === '+204.2%';
  });
  T('riven: +3/-1 negative Critical Chance spans -121.5% to -148.5%', () => {
    const r = R.statRange(base('WeaponCritChanceMod'), 8, 3, 1, true);
    return R.display('|val|% Critical Chance', r[0]) === '-148.5%' && R.display('|val|% Critical Chance', r[1]) === '-121.5%';
  });
  T('riven: +2/-1 faction damage tops out at x1.74, +3/-0 at x1.45', () =>
    R.display('|val| Damage to Grineer', R.statRange(base('WeaponFactionDamageGrineer'), 8, 2, 1, false)[1]) === 'x1.74' &&
    R.display('|val| Damage to Grineer', R.statRange(base('WeaponFactionDamageGrineer'), 8, 3, 0, false)[1]) === 'x1.45');
  T('riven: Punch Through +3/-1 spans 2.7 to 3.3 metres', () => {
    const r = R.statRange(base('WeaponPunctureDepthMod'), 8, 3, 1, false);
    return R.display('|val| Punch Through', r[0]) === '+2.7' && R.display('|val| Punch Through', r[1]) === '+3.3';
  });
  T('riven: rank 0 is one ninth of rank 8', () => near(R.statValue(0.02, 0, 3, 0, false, 0.5) * 9, R.statValue(0.02, 8, 3, 0, false, 0.5)));
  T('riven: 1 or 4 positive stats is not a riven', () => R.statValue(0.02, 8, 1, 0, false, 0.5) === null && R.statValue(0.02, 8, 4, 0, false, 0.5) === null);
  T('riven: card numbers convert both ways', () =>
    near(R.fromShown('|val|% Damage', 150), 1.5) && near(R.fromShown('|val| Damage to Grineer', 1.45), 0.45) && near(R.fromShown('|val| Punch Through', 2.7), 2.7) &&
    near(R.toShown('|val| Damage to Grineer', 0.45), 1.45) && near(R.toShown('|val|% Damage', 1.5), 150));
  T('riven: decoding your riven uses its rolls', () => {
    const s = R.decode({ buffs: [{ tag: 'WeaponDamageAmountMod', u: 0 }, { tag: 'WeaponCritChanceMod', u: 1 }, { tag: 'WeaponFireIterationsMod', u: 0.5 }], curses: [{ tag: 'WeaponClipMaxMod', u: 0 }] }, rifle, 8);
    return s.length === 4 && R.display('|val|% Damage', s[0].value) === '+167.1%' && s[3].curse && s[3].value < 0 && s[1].roll === 1;
  });

  // --- riven in the weapon engine ---
  T('riven mod: crit chance adds like a mod', () => near(run({ mods: [{ mod: R.toMod([{ tag: 'WeaponCritChanceMod', value: 1.5 }], rifle), rank: 0 }] }).critChance, 0.3));
  T('riven mod: faction damage adds to Bane (x1.3 + 0.45 = x1.75)', () => {
    const r = run({ mods: [{ mod: bane, rank: 0 }, { mod: R.toMod([{ tag: 'WeaponFactionDamageGrineer', value: 0.45 }], rifle), rank: 0 }] });
    return near(r.factions.Grineer, 1.75) && near(W.baneFor(r.factions, 'Kuva Grineer'), 1.75);
  });
  T('riven mod: a negative faction stat lowers it (x0.71)', () => near(run({ mods: [{ mod: R.toMod([{ tag: 'WeaponFactionDamageGrineer', value: -0.29, curse: true }], rifle), rank: 0 }] }).factions.Grineer, 0.71));
  T('riven mod: several elements apply bottom-up (Heat, Cold, Toxin listed -> Viral + Heat)', () => {
    const r = run({ mods: [{ mod: R.toMod([{ tag: 'WeaponFireDamageMod', value: 0.9 }, { tag: 'WeaponFreezeDamageMod', value: 0.9 }, { tag: 'WeaponToxinDamageMod', value: 0.9 }], rifle), rank: 0 }] });
    return r.perType.Viral > 0 && r.perType.Heat > 0 && !r.perType.Blast && !r.perType.Gas;
  });
  T('riven mod: Punch Through is read and left out of damage', () => {
    const r = run({ mods: [{ mod: R.toMod([{ tag: 'WeaponPunctureDepthMod', value: 2.7 }], rifle), rank: 0 }] });
    return r.unknown.length === 0 && near(r.perShot, 24.75);
  });

  // --- arcanes ---
  T('arcane: Merciless reload is permanent and counted once', () => {
    const fx = W.modEffects(merciless, 5);
    return fx.always.length === 1 && fx.always[0].stat === 'reloadSpeed' && near(fx.always[0].value, 0.3) &&
      fx.conditional.length === 1 && fx.conditional[0].stacks === 12 && fx.conditional[0].effects.length === 1 && near(fx.conditional[0].effects[0].value, 0.3) && fx.unknown.length === 0;
  });
  T('arcane: Merciless 12 stacks adds +360% to Serration (24.75 x 6.25 = 154.6875)', () => {
    const r = run({ mods: [{ mod: serration, rank: 0 }], arcane: { mod: merciless, rank: 5 }, conditions: { arcaneStacks: 12 } });
    return near(r.perShot, 154.6875) && near(r.reload, 2 / 1.3);
  });
  T('arcane: with 0 stacks only the permanent reload counts', () => {
    const r = run({ mods: [{ mod: serration, rank: 0 }], arcane: { mod: merciless, rank: 5 }, conditions: { arcaneStacks: 0 } });
    return near(r.perShot, 65.5875) && near(r.reload, 2 / 1.3);
  });
  T('arcane: chance wording read ("60% chance for +180% Melee Damage to Melee Weapons")', () => {
    const fx = W.modEffects(fury, 0);
    return fx.conditional[0].effects.length === 1 && fx.conditional[0].effects[0].stat === 'damage' && near(fx.conditional[0].effects[0].value, 1.8) &&
      fx.always.length === 1 && fx.always[0].stat === 'arcaneRevive' && fx.unknown.length === 0;
  });
  T('arcane: "A and B" split into two effects, 40 stacks', () => {
    const c = W.modEffects(frostbite, 0).conditional[0];
    return c.stacks === 40 && c.effects.length === 2 && c.effects[0].stat === 'critDamage' && near(c.effects[1].value, 0.0225);
  });
  T('arcane: trigger and effect on one line', () => {
    const c = W.modEffects(crux, 0).conditional[0];
    return c.trigger === 'On Weak Point Hit' && c.stacks === 10 && c.effects[0].stat === 'statusChance' && near(c.effects[0].value, 0.3);
  });
  T('arcane: which weapons take which arcanes', () =>
    W.arcaneFits(merciless, braton) && !W.arcaneFits(merciless, lex) && W.arcaneFits({ name: 'Secondary Merciless', levelStats: [] }, lex) &&
    W.arcaneFits({ name: 'Shotgun Vendetta', levelStats: [] }, hek) && !W.arcaneFits({ name: 'Shotgun Vendetta', levelStats: [] }, braton) &&
    !W.arcaneFits(fury, braton));
  T('arcane: an Arch-gun has a Primary and a Secondary arcane slot; an Arch-melee none (s57, the game\'s Arsenal)', () => {
    const archgun = { name: 'Velocitus', productCategory: 'SpaceGuns' }, archmelee = { name: 'Prisma Veritux', productCategory: 'SpaceMelee' };
    const secondary = { name: 'Secondary Enervate', levelStats: [] };
    return W.arcaneSlotCount(archgun) === 2 && W.arcaneSlotCount(archmelee) === 0 && W.arcaneSlotCount(braton) === 1 &&
      W.arcaneSlotFits(merciless, archgun, 0) && !W.arcaneSlotFits(merciless, archgun, 1) && W.arcaneSlotFits(secondary, archgun, 1) && !W.arcaneSlotFits(secondary, archgun, 0) &&
      !W.arcaneFits(merciless, archmelee) && W.arcaneSlotFits(merciless, braton, 0) && !W.arcaneSlotFits(merciless, braton, 1) &&
      !W.arcaneSlotFits({ name: 'Akimbo Slip Shot', levelStats: [] }, archgun, 1) && !W.arcaneSlotFits({ name: 'Primary Plated Round', levelStats: [] }, archgun, 0) &&
      W.arcaneSlotFits({ name: 'Cascadia Flare', levelStats: [] }, archgun, 1) && W.arcaneSlotFits({ name: 'Fractalized Reset', levelStats: [] }, archgun, 0);
  });
  // The arcane audit (2026-11-26): what gear an arcane goes on is its type, not its path or only its first word.
  T('arcane: the type by name, whatever folder DE keeps it in; never-released ones have none', () => {
    const P = '/Lotus/Upgrades/CosmeticEnhancers/', t = (name, path) => W.arcaneType({ name, uniqueName: P + path, levelStats: [] });
    return t('Primary Merciless', 'Offensive/PrimaryDamageOnKill') === 'Primary' && t('Fractalized Reset', 'Zariman/PrimaryOnAbilityReloadSpeed') === 'Primary' &&
      t('Longbow Sharpshot', 'Offensive/LongbowDamageOnHeadshot') === 'Bow' && t('Shotgun Vendetta', 'Offensive/X') === 'Shotgun' &&
      t('Cascadia Flare', 'Offensive/SecondaryDamageOnHeatProc') === 'Secondary' && t('Conjunction Voltage', 'Offensive/X') === 'Secondary' && t('Akimbo Slip Shot', 'Offensive/AmmoEfficiencyOnSliding') === 'Secondary' &&
      t('Exodia Brave', 'Offensive/ChannelKillEnergyRate') === 'Zaw' && t('Pax Bolt', 'Utility/EnergyEfficiencyOnHeadshot') === 'Kitgun' && t('Residual Boils', 'Utility/BurningCystOnKill') === 'Kitgun' &&
      t('Magus Aggress', 'Offensive/OperatorHeavyMeleeDamageOnTransference') === 'Operator' && t('Emergence Savior', 'Zariman/X') === 'Operator' && t('Eternal Onslaught', 'Zariman/X') === 'Amp' && t('Virtuos Fury', 'OperatorAmps/X') === 'Amp' &&
      t('Arcane Reaper', 'OperatorArmour/HealthRegenAndArmorOnMeleeKill') === 'Warframe' && t('Molt Vigor', 'Zariman/WarframeOnOperatorAbilityPowerStrength') === 'Warframe' && t('Theorem Demulcent', 'Offensive/X') === 'Warframe' &&
      t('Arcane Temperance', 'Utility/DamageReductionDuringRevive') === null && t('Arcane Survival', 'Utility/X') === null &&
      t('Some New Thing', 'Defensive/X') === 'Warframe' && t('Some New Thing', 'Elsewhere/X') === null;
  });
  T('arcane: a weapon\'s slot takes its own type only (a bow the bow arcane, no Zaw, Kitgun, Operator or Warframe arcane)', () => {
    const a = name => ({ name, uniqueName: '/Lotus/Upgrades/CosmeticEnhancers/Offensive/' + name.replace(/ /g, ''), levelStats: [] });
    const paris = { name: 'Paris', uniqueName: '/Lotus/Weapons/Tenno/Bows/HuntingBow', productCategory: 'LongGuns' }, skana = { name: 'Skana', uniqueName: '/Lotus/Weapons/Tenno/Melee/LongSword', productCategory: 'Melee' };
    return W.arcaneFits(a('Longbow Sharpshot'), paris) && !W.arcaneFits(a('Longbow Sharpshot'), braton) && !W.arcaneFits(a('Longbow Sharpshot'), hek) && W.arcaneFits(a('Primary Blight'), paris) &&
      W.arcaneFits(a('Fractalized Reset'), braton) && W.arcaneFits(a('Fractalized Reset'), hek) && !W.arcaneFits(a('Fractalized Reset'), lex) &&
      W.arcaneFits(a('Cascadia Flare'), lex) && W.arcaneFits(a('Conjunction Voltage'), lex) && W.arcaneFits(a('Akimbo Slip Shot'), lex) && !W.arcaneFits(a('Cascadia Flare'), braton) &&
      W.arcaneFits(a('Melee Influence'), skana) && !W.arcaneFits(a('Exodia Brave'), skana) && !W.arcaneFits(a('Pax Bolt'), lex) && !W.arcaneFits(a('Magus Aggress'), skana) && !W.arcaneFits(a('Arcane Fury'), skana) &&
      !W.arcaneFits(a('Arcane Temperance'), braton) && W.frameArcaneFits({ name: 'Arcane Fury', uniqueName: 'x', levelStats: fury.levelStats }, skana) &&
      !W.frameArcaneFits({ name: 'Exodia Fury', uniqueName: '/Lotus/Upgrades/CosmeticEnhancers/Offensive/X', levelStats: fury.levelStats }, skana);
  });
  T('arcane: the wiki\'s table decides before the name (by game id, then by name); without it the name does', () => {
    const odd = { name: 'Brand New Arcane', uniqueName: '/Lotus/Upgrades/CosmeticEnhancers/Offensive/BrandNew', levelStats: [] };
    const before = W.arcaneType(odd);
    const ok = W.useArcaneTypes({ data: { ids: { '/Lotus/Upgrades/CosmeticEnhancers/Offensive/BrandNew': 'Melee' }, names: { 'Other New Arcane': 'Tektolyst Artifacts', 'Bad Row': 'Nonsense' } } });
    const byId = W.arcaneType(odd), byName = W.arcaneType({ name: 'Other New Arcane', uniqueName: 'y' }), bad = W.arcaneType({ name: 'Bad Row', uniqueName: 'z' }), held = W.arcaneType({ name: 'Arcane Temperance', uniqueName: 'q' });
    const off = W.useArcaneTypes(null);
    return before === 'Warframe' && ok && byId === 'Melee' && byName === 'Tektolyst' && bad === null && held === null && !off && W.arcaneType(odd) === 'Warframe';
  });

  // --- Exilus ---
  T('Exilus slot counts like a mod (Vile Precision: fire rate x0.64)', () => near(run({ exilus: { mod: vile, rank: 0 } }).fireRate, 8.75 * 0.64));
  // The owner's most fitted arcanes the reader called "unknown" (his file, 2026-11-26): understood, not modelled.
  T('arcane: an effect Pantheon understands but has no model for is "not worked out", not "unknown"', () => {
    const a = (name, text) => W.auditMod({ name, levelStats: [{ stats: [text] }] }, 'arcane');
    const how = x => x.lines.map(l => l.how).join();
    const influence = a('Melee Influence', 'On Melee <DT_ELECTRICITY_COLOR>Electricity Status:\r\n20% chance for elemental Melee Status Effects to apply to enemies within 20m for 18s. Cannot refresh while active.');
    const debilitate = a('Primary Debilitate', 'If an enemy has 10 stacks of a combined Status Effect, inflicting the same Status Effect again has a 100% chance to inflict one of the base Status Effects it is composed of.');
    const irradiate = a('Secondary Irradiate', 'On hitting enemies afflicted by 10 stacks of <DT_RADIATION_COLOR>Radiation:\r\nDeal 180% of the hit damage to enemies within 7m.');
    const odd = a('Made Up', 'Sings a song when the moon is full.');
    // (s57) Primary Debilitate acts on the target itself and is now counted in the status fight (weakpoint.tests.js).
    return how(influence) === 'not worked out' && how(debilitate) !== 'not worked out' && !/unknown/.test(how(debilitate)) && how(irradiate) === 'not worked out' && influence.verdict === 'not counted' && /unknown/.test(how(odd));
  });
  // Weapon augments from the owner's fitted list (his file, 2026-11-27): counted with their trigger, or said plainly not to be.
  T('weapon augments with a rule of their own: counted when their trigger is set, and in the numbers', () => {
    const mk = (name, ...stats) => ({ name, compatName: 'Rifle', levelStats: [{ stats }] });
    const flux = mk('Flux Overdrive', 'Status Chance fluctuates between +150% and +250% over 5s while the beam is fired.');
    const harpoon = mk('Exposing Harpoon', 'Pulling an enemy will give +300% Critical Chance for 15s.');
    const precision = mk('Critical Precision', 'Burst Fire Only: Headshots increase Critical Chance by 10% up to 500%. Missing with all shots in a burst removes up to 100% of this bonus Critical Chance.');
    const mutation = mk('Critical Mutation', 'Each kill increases Critical Chance and Critical Damage by 30% up to 300%. Reduce by 30% when fewer than 3 enemies are struck by the grenade explosion.');
    const surge = mk('Sentient Surge', 'Each target eliminated refills 20% of Ocucor\'s magazine. Status Chance and Critical Chance are increased by 60% for each Tendril active.');
    const snap = mk('Proton Snap', 'Hold Wall Latch for 2s to gain +100% <DT_POISON_COLOR>Toxin Damage', 'and +50% Status Chance for 20s.');
    const dread = mk('Unseen Dread', 'Become invisible for 5 seconds when you strike 3 or more enemies with a single projectile. Deal 175% more Critical Damage with Dread while invisible.');
    const ace = mk('Archgun Ace', 'On Headshot Kill:\r\n+50% Fire/Charge Rate\r\n+100% Reload Speed for 9s');
    const amalgam = mk('Amalgam', '+75% to Headshot Multiplier', '<LINE_SEPARATOR>', '+3% Life Steal on Nikanas');
    const quick = mk('Volatile Quick Return', '+100% Chance to explode on Bounce (Disables Punch Through)'), napalm = mk('Nightwatch Napalm', 'Rockets disperse napalm, inflicting 30% damage over 6s across 90% of the explosion area.');
    const v = m => W.auditMod(m, 'mod').verdict, hows = m => W.auditMod(m, 'mod').lines.map(l => l.how).join();
    const on = { galvanizedStacks: 99, triggered: true, weakPoint: true }, off = {};
    const r = (m, conditions) => run({ mods: [{ mod: m, rank: 0 }], conditions });
    const base = run({});
    return [flux, harpoon, precision, mutation, surge, snap, dread].every(m => ['set', 'counted'].includes(v(m))) && v(ace) === 'set' && !/unknown/.test(hows(amalgam)) && v(quick) === 'handling' && hows(napalm) === 'not worked out' &&
      near(r(harpoon, on).critChance, base.critChance * 4) && near(r(harpoon, off).critChance, base.critChance) && near(r(precision, on).critChance, base.critChance * 6) &&
      near(r(mutation, on).critChance, base.critChance * 4) && near(r(mutation, on).critMultiplier, base.critMultiplier * 4) && near(r(mutation, off).critChance, base.critChance) &&
      near(r(surge, on).critChance, base.critChance * 3.4) && near(r(surge, on).statusChance, base.statusChance * 3.4) &&
      near(r(flux, off).statusChance, base.statusChance * 2.5) && near(r(flux, on).statusChance, base.statusChance * 2.5 * 1.5) &&
      near(r(dread, on).critMultiplier, base.critMultiplier * 2.75) && r(snap, on).perType.Toxin > 0 && !r(snap, off).perType.Toxin && near(r(snap, on).statusChance, base.statusChance * 1.5) &&
      near(r(ace, on).fireRate, base.fireRate * 1.5);
  });
  // (s57) A Riven's name: buffs by how good each roll is, the best one's prefix, then the second's for three, then the
  // last one's suffix (checked against named Rivens on the game's Mods screen). Made-up syllables.
  // (s57) A spliced Riven: one of its buffs is a stat only a Riven Splicer gives (a combined element, Weak Point
  // damage, Status Damage, ...); a curse never is. Made-up Rivens.
  T('riven splicing: a buff only splicing gives marks a spliced Riven; ordinary buffs and curses do not', () =>
    R.splicedTag({ buffs: [{ tag: 'WeaponCritDamageMod' }, { tag: 'WeaponBlastDamageMod' }, { tag: 'WeaponElectricityDamageMod' }] }) === 'WeaponBlastDamageMod' &&
    R.splicedTag({ buffs: [{ tag: 'WeaponFireRateMod' }, { tag: 'WeaponToxinDamageMod' }], curses: [{ tag: 'WeaponViralDamageMod' }] }) === null &&
    R.splicedTag({ buffs: [{ tag: 'WeaponStatusDamage' }] }) === 'WeaponStatusDamage' && R.splicedTag(null) === null && R.SPLICED_TAGS.length === 18);
  T('riven name: two buffs give the best prefix and the other suffix; three give best prefix, second prefix, last suffix; missing parts give none', () => {
    const E = [{ tag: 'WeaponFireRateMod', prefixTag: 'vexi', suffixTag: 'nok' }, { tag: 'WeaponZoomFovMod', prefixTag: 'hera', suffixTag: 'tis' },
      { tag: 'WeaponProcTimeMod', prefixTag: 'deci', suffixTag: 'tox' }, { tag: 'WeaponFireIterationsMod', prefixTag: 'sati', suffixTag: 'can' }];
    const two = { buffs: [{ tag: 'WeaponZoomFovMod', u: 0.06 }, { tag: 'WeaponFireRateMod', u: 0.18 }] };
    const three = { buffs: [{ tag: 'WeaponProcTimeMod', u: 0.12 }, { tag: 'WeaponFireRateMod', u: 0.25 }, { tag: 'WeaponFireIterationsMod', u: 0.95 }] };
    return R.name(two, E) === 'Vexitis' && R.name(three, E) === 'Sati-vexitox' && R.name({ buffs: [{ tag: 'WeaponZoomFovMod', u: 1 }] }, E) === ''
      && R.name({ buffs: [{ tag: 'X', u: 1 }, { tag: 'WeaponZoomFovMod', u: 0 }] }, E) === '';
  });
})(window.PantheonTest);
