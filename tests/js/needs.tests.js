// What an equipped item needs, against what the config can do (PantheonNeeds, session s46). Stand-in items carry
// DE's own wording; the stand-in kits are in the shape of the wiki's ability table.
(function (T0) {
  const T = (name, fn) => T0('needs: ' + name, fn);
  const N = window.PantheonNeeds;
  const item = (name, text) => ({ name, levelStats: [{ stats: [text] }] });
  const crep = item('Arcane Crepuscular', 'While invisible, gain +30% Ability Strength and +3x Final Critical Damage.\r\n+1 Arcane Revive');
  const hot = item('Arcane Hot Shot', 'Gain 6% weapon Critical Chance for 10s, when using abilities to inflict <DT_FIRE_COLOR>Heat Status effect on enemies. Maximum 50x stacks.');
  const trickery = item('Arcane Trickery', 'On Finisher Kill: 15% chance to become invisible for 30s');
  const frostbite = item('Primary Frostbite', 'On <DT_FREEZE_COLOR>Cold Status Effect: +3% Critical Damage and +2.25% Multishot for 12s. Stacks up to 40x.');
  const exhilarate = item('Primary Exhilarate', 'On Weapon <DT_IMPACT_COLOR>Impact Status Effect: +1.2 Energy Regen/s for 10s. Stacks up to 3x.');
  const overcharge = item('Cascadia Overcharge', 'While Overshields Active: +300% Critical Chance');
  const truculence = item('Arcane Truculence', 'When gaining 3,000 or more Overguard threshold, release a 30m Radial Attack that applies max Viral Status stacks.');
  const moltEff = item('Molt Efficiency', 'While Shields are Active: Gain 6% Ability Duration per second, up to a maximum of 36%');
  const persistence = item('Arcane Persistence', 'Remove all Shields. If Armor is above 700: Cannot be hit for more than 500 Damage/s.');
  const demulcent = item('Theorem Demulcent', 'Standing in a zone created by a Residual Arcane increases weapon damage by 12%/s stacking up to 15x.');
  const tanker = item('Arcane Tanker', 'On Archgun Equipped: +1,200 Armor for 60s');
  const intention = item('Arcane Intention', 'Gain +250 Max Health per active channeled ability.');
  const spectral = item('Spectral Serration', '+330% Damage while Invisible');
  const smokeShadow = item('Smoke Shadow', 'Smoke Screen Augment: Conceals allies within 15m and grants 150% Critical Chance while invisible.');
  const unseen = item('Unseen Dread', 'Become invisible for 5 seconds when you strike 3 or more enemies with a single projectile. Deal 175% more Critical Damage with Dread while invisible.');
  const fury = item('Arcane Fury', 'On Critical Hit: 60% chance for +180% Melee Damage to Melee Weapons for 18s');
  const neutron = item('Neutron Star', 'Null Star Augment: Particles deal 240 Heat Damage with guaranteed Status effect in 8m.');
  const augur = item('Augur Message', '+24% Ability Duration');

  const ab = (name, description, extra) => Object.assign({ name, description, stats: [], categories: [] }, extra || {});
  const rhino = { frame: { name: 'Rhino Prime', shield: 450, passive: 'Heavy landings create shockwaves.' },
    abilities: [ab('Rhino Charge', 'Rhino charges towards a target.', { stats: [{ label: 'damage', damageTypes: ['Impact'] }], categories: ['Impact Damage'] }), ab('Iron Skin', 'Rhino hardens his skin.'), ab('Roar', 'Grants all nearby Warframes increased damage.'), ab('Rhino Stomp', 'Rhino stomps.', { stats: [{ label: 'damage', damageTypes: ['Blast'] }] })] };
  const loki = { frame: { name: 'Loki', shield: 225, passive: '' }, abilities: [ab('Decoy', 'A decoy.'), ab('Invisibility', 'Loki camouflages himself, becoming invisible to enemies.', { categories: ['Stealth Abilities'] })] };
  const ember = { frame: { name: 'Ember', shield: 300, passive: '' }, abilities: [ab('Fireball', 'Release a fiery projectile.', { stats: [{ label: 'Heat damage on impact', damageTypes: ['Heat'] }], categories: ['Heat Damage'] }), ab('Immolation', 'Protect.', { channelled: true })] };
  const wisp = { frame: { name: 'Wisp', shield: 225, passive: 'Flowing between dimensions Wisp becomes invisible to enemies while in the air.' }, abilities: [ab('Reservoirs', 'Motes.')] };
  const inaros = { frame: { name: 'Inaros', shield: 0, passive: '' }, abilities: [ab('Desiccation', 'Sand.')] };
  const mesa = { frame: { name: 'Mesa', shield: 225, passive: '' }, abilities: [ab('Peacemaker', 'Regulators.', { categories: ['Exalted Weapon'] })] };
  const lavos = { frame: { name: 'Lavos Prime', shield: 300, passive: '' }, abilities: [ab('Ophidian Bite', 'Bite.')] };
  const with_ = (ctx, more) => Object.assign({}, ctx, more);
  const keys = x => N.needsOf(x).map(n => n.key + (n.element ? ':' + n.element : '') + (n.own ? ':own' : '')).join();
  const warn = (x, ctx) => N.audit([{ key: 'k', item: x }], ctx).k || '';

  T('a Warframe\'s own statuses: the damage types its abilities\' rows carry, a page\'s damage category, and the ones the wiki names it for; a Prime reads as its base; an any-status Warframe is marked; an unknown one is not known', () => {
    const table = { frames: { Ember: { abilities: ['Fireball', 'Immolation'] }, Frost: { abilities: [{ name: 'Freeze' }] }, Citrine: { abilities: ['Fractured Blast'] }, Rhino: { abilities: ['Roar'] } },
      abilities: { Fireball: { stats: [{ damageTypes: ['Heat'] }] }, Immolation: { stats: [] }, Freeze: { stats: [], categories: ['Cold Damage'] }, 'Fractured Blast': { stats: [{ damageTypes: ['Slash'] }] }, Roar: { stats: [{ label: 'damage bonus' }] } } };
    const e = N.frameStatuses(table, 'Ember Prime'), f = N.frameStatuses(table, 'Frost'), c = N.frameStatuses(table, 'Citrine'), r = N.frameStatuses(table, 'Rhino'), x = N.frameStatuses(table, 'Nobody');
    return e.types.join() === 'Heat' && e.by.Heat === 'Fireball' && e.known && !e.any && f.types.join() === 'Cold' && f.by.Cold === 'Freeze' && c.any && c.types.join() === 'Slash' &&
      r.known && r.types.length === 0 && !x.known && x.types.length === 0 && /wiki names/.test(N.frameStatuses({ frames: { Wisp: { abilities: [] } }, abilities: {} }, 'Wisp').by.Heat);
  });
  T('an item\'s need is read from its own text; one with no trigger to check, or that gives itself what it needs, has none', () =>
    keys(crep) === 'invisible' && keys(spectral) === 'invisible' && keys(hot) === 'abilityStatus:Heat' && keys(frostbite) === 'weaponStatus:Cold' && keys(exhilarate) === 'weaponStatus:Impact:own' &&
    keys(overcharge) === 'overshields' && keys(truculence) === 'overguard' && keys(moltEff) === 'shields' && keys(demulcent) === 'residual' && keys(tanker) === 'archgun' && keys(intention) === 'channelled' &&
    keys(fury) === '' && keys(smokeShadow) === '' && keys(unseen) === '' && keys(persistence) === '' && keys(trickery) === '' && keys({ name: 'Empty' }) === '');

  T('Arcane Crepuscular: warned on a Warframe with no way to go invisible; not with an ability, a passive, Arcane Trickery, or when the Warframe is not known', () => {
    const w = warn(crep, with_(rhino, { frameItems: [crep, fury] }));
    return /nothing on this config makes Rhino Prime invisible/.test(w) && /Rhino Charge, Iron Skin, Roar and Rhino Stomp/.test(w) && /Shade/.test(w) &&
      !warn(crep, loki) && !warn(crep, wisp) && !warn(crep, with_(rhino, { frameItems: [crep, trickery] })) && !warn(crep, { frame: null }) &&
      !warn(crep, with_(rhino, { abilities: rhino.abilities.slice(0, 3).concat([loki.abilities[1]]) }));   // Invisibility in the Helminth slot
  });

  T('Arcane Hot Shot: needs Heat from abilities; an ability that deals it, an exalted weapon, a many-element Warframe or a Heat augment gives it', () =>
    /needs Heat status from your abilities/.test(warn(hot, rhino)) && /weapons with Heat do not count/.test(warn(hot, rhino)) && !warn(hot, wisp) && !warn(crep, { frame: { name: 'Octavia', shield: 180, passive: '' }, abilities: [ab('Metronome', 'Grants buffs.')] }) &&
    !warn(hot, ember) && !warn(hot, mesa) && !warn(hot, lavos) && !warn(hot, with_(rhino, { frameItems: [hot, neutron] })) && !warn(hot, { frame: null }) &&
    N.check(N.needsOf(hot)[0], ember, hot).by === 'Fireball' && /when modded for it/.test(N.check(N.needsOf(hot)[0], mesa, hot).by));

  T('a weapon arcane that needs a status: this build\'s own damage, else the Warframe\'s abilities; "On Weapon ..." takes the weapon only', () => {
    const cold = { name: 'Braton', types: { Impact: 8, Cold: 20 }, statusChance: 0.3 }, viral = { name: 'Braton', types: { Impact: 8, Viral: 40 }, statusChance: 0.3 }, noImpact = { name: 'Ignis', types: { Heat: 30 }, statusChance: 0.3 };
    const frost = { frame: { name: 'Frost', shield: 450, passive: '' }, abilities: [ab('Freeze', 'Ice.', { stats: [{ label: 'damage', damageTypes: ['Cold'] }] })] };
    return !warn(frostbite, { weapon: cold }) && /deals no Cold damage/.test(warn(frostbite, { weapon: viral })) && /combined into another/.test(warn(frostbite, { weapon: viral })) &&
      /or from your Warframe's abilities/.test(warn(frostbite, { weapon: viral })) && !warn(frostbite, with_(frost, { weapon: viral })) && /nor does any of Rhino Prime's abilities/.test(warn(frostbite, with_(rhino, { weapon: viral }))) &&
      !warn(exhilarate, { weapon: cold }) && /needs Impact status from this weapon/.test(warn(exhilarate, with_(rhino, { weapon: noImpact }))) && !warn(frostbite, {}) &&
      /deals no Cold/.test(warn(frostbite, { weapon: { name: 'X', types: { Cold: 20 }, statusChance: 0 } }));
  });

  T('a mod that is only about your own shields needs shields; one with another part does not', () => {
    const redirection = item('Redirection', '+100% Shield Capacity'), deflection = item('Fast Deflection', '+90% Shield Recharge\r\n-45% Shield Recharge Delay');
    const catalyzing = { name: 'Catalyzing Shields', levelStats: [{ stats: ['x0.20 Max Shield Capacity', '1.33s Full Shield Gate immunity duration'] }] };
    const respite = item('Brief Respite', 'Squad converts 150% of Energy spent to Shields while Overshields are inactive');
    const vigor = item('Vigor', '+50% Shield Capacity\r\n+50% Health'), disruption = item('Shield Disruption', 'Enemies lose -18% Shield Capacity'), vitality = item('Vitality', '+100% Health');
    return keys(redirection) === 'shields' && keys(deflection) === 'shields' && keys(catalyzing) === 'shields' && keys(respite) === 'shields' && keys(vigor) === '' && keys(disruption) === '' && keys(vitality) === '' &&
      /Redirection needs shields, and Inaros has none/.test(warn(redirection, inaros)) && !warn(redirection, loki) && !warn(vigor, inaros);
  });
  T('overshields, Overguard, shields: looked for on the Warframe; a Warframe with no shields, or Arcane Persistence, is said plainly', () =>
    /nothing on Loki's config gives them/.test(warn(overcharge, loki)) && /Inaros has no shields at all/.test(warn(overcharge, inaros)) && !warn(overcharge, with_(loki, { frameItems: [augur] })) &&
    !warn(overcharge, with_(loki, { abilities: [ab('Pillage', 'Strips shields and armor to replenish her own shields and overshields.')] })) && !warn(overcharge, { frame: null }) &&
    /nothing on this config gives Loki any/.test(warn(truculence, loki)) && !warn(truculence, with_(loki, { abilities: [ab('Iron Skin', 'Gain Overguard.')] })) &&
    /Inaros has none/.test(warn(moltEff, inaros)) && /Arcane Persistence on this config removes them all/.test(warn(moltEff, with_(rhino, { frameItems: [moltEff, persistence] }))) && !warn(moltEff, rhino));

  T('a Residual zone, an Archgun and a channelled ability: by the loadout and the kit; not warned when the loadout is not known', () =>
    /no weapon in the loadout/.test(warn(demulcent, { loadout: { known: true, residual: [], what: 'no weapon in the loadout "A"' } })) && !warn(demulcent, { loadout: { known: true, residual: ['Residual Boils'] } }) &&
    !warn(demulcent, { loadout: { known: false } }) && !warn(demulcent, {}) && /this loadout has none/.test(warn(tanker, { loadout: { known: true, archgun: false } })) && !warn(tanker, { loadout: { known: true, archgun: true } }) &&
    /none of Rhino Prime's abilities here is channelled/.test(warn(intention, rhino)) && !warn(intention, ember));

  T('audit: only the slots that fail are returned; an item\'s own weapon can be given per slot', () => {
    const out = N.audit([{ key: 'arcane0', item: crep }, { key: 'arcane1', item: fury }, { key: 'mod0', item: null }, { key: 'x', item: frostbite, weapon: { name: 'W', types: { Cold: 5 }, statusChance: 0.2 } }], rhino);
    return Object.keys(out).join() === 'arcane0' && /invisible/.test(out.arcane0);
  });

  // ---- Plan 29 (s53): conditions met across the whole loadout ----
  const reaper = item('Arcane Reaper', 'On Melee Kill: +24 Health Regen/s and +660 Armor for 10s.\r\n+1 Arcane Revive');
  const brave = item('Exodia Brave', 'On Heavy Attack Kill: +5 Energy Rate for 4s. Stacks up to 3x.');
  const hunt = item('Exodia Hunt', 'On Ground Slam: 50% chance to pull enemies within 12m into melee range.');
  const pistoleer = item('Arcane Pistoleer', 'On Pistol Weak Point Kill: 60% chance for Infinite Ammo for 12s');
  const tempo = item('Arcane Tempo', 'On Critical Hit: 15% chance for +90% Fire Rate to Shotguns for 12s');
  const accel = item('Arcane Acceleration', 'On Critical Hit: 30% chance for +90% Fire Rate to Primary Weapons (Excludes Shotguns) for 9s');
  const charger = item('Arcane Blade Charger', 'On Primary Weapon Kill: 30% chance for +300% Melee Damage for 12s');
  const munitions = item('Hunter Munitions', 'On Critical: 30% chance to apply a Slash Status Effect');
  const dexterity = item('Primary Dexterity', 'On Melee Kill: +60% Damage for 20s. Stacks up to 6x.\r\n+7.5s Combo Duration');
  const bodyguard = item('Arcane Bodyguard', 'On 6 Melee Kills within 30s: Heal Companion for 900');
  const fortifier = item('Secondary Fortifier', 'Gain 1 Overguard for every 100 Damage dealt to an enemy\'s Overguard. Deals x8 Extra Damage to Overguard.');
  const encumber = item('Secondary Encumber', 'On Status Effect: +24% chance to trigger a second random Status Effect.');
  const guardian = item('Arcane Guardian', 'On Damaged: 15% chance for +900 Armor for 20s');
  const vitality = item('Vitality', '+100% Health');
  const odd = item('Odd One', 'Whenever the moon is full: +5% Damage');
  const wSkana = { name: 'Skana', uniqueName: '/Lotus/Weapons/Tenno/Melee/LongSword/LongSword', productCategory: 'Melee', criticalChance: 0.05, procChance: 0.16, heavyAttackDamage: 480, slamRadialDamage: 240 };
  const wGlaive = { name: 'Glaive', uniqueName: '/Lotus/Weapons/Tenno/Melee/Glaives/Glaive/GlaiveWeapon', productCategory: 'Melee', criticalChance: 0.1, procChance: 0.1, heavyAttackDamage: 300, slamRadialDamage: 200 };
  const wBraton = { name: 'Braton', uniqueName: '/Lotus/Weapons/Tenno/Rifle/Rifle', productCategory: 'LongGuns', criticalChance: 0.12, procChance: 0.06, trigger: 'AUTO', magazineSize: 45, reloadTime: 2 };
  const wHek = { name: 'Hek', uniqueName: '/Lotus/Weapons/Tenno/Shotgun/Shotgun', productCategory: 'LongGuns', criticalChance: 0.1, procChance: 0.25, trigger: 'SEMI', magazineSize: 4, reloadTime: 2 };
  const wLato = { name: 'Lato', uniqueName: '/Lotus/Weapons/Tenno/Pistol/Pistol', productCategory: 'Pistols', criticalChance: 0.1, procChance: 0.06, trigger: 'SEMI', magazineSize: 15, reloadTime: 1 };
  const wBlade = { name: 'Exalted Blade', uniqueName: '/Lotus/Powersuits/Excalibur/DoomSword', productCategory: 'SpecialItems', criticalChance: 0.15, procChance: 0.1, heavyAttackDamage: 175, slamRadialDamage: 70 };
  const wNoctua = { name: 'Noctua', uniqueName: '/Lotus/Powersuits/PaxDuviricus/ExaltedBook', productCategory: 'SpecialItems', criticalChance: 0.2, procChance: 0.2, trigger: 'AUTO', reloadTime: 0.01 };
  const wSweeper = { name: 'Sweeper', uniqueName: '/Lotus/Types/Sentinels/SentinelWeapons/SentShotgun', productCategory: 'SentinelWeapons', criticalChance: 0.05, procChance: 0.1, trigger: 'AUTO', magazineSize: 10, reloadTime: 2 };
  const gear = (whole, items, more) => N.describe(Object.assign({ whole, items }, more || {}));
  const gi = (slot, weapon, more) => Object.assign({ slot, name: weapon.name, weapon }, more || {});
  const v1 = (it, ctx) => N.verdicts(it, ctx);
  const one = (it, ctx, key) => (v1(it, ctx).find(v => v.key === key) || {}).verdict;

  T('plan 29 step 1: the loadout is described piece by piece, and the nine older checks answer as before when it is given', () => {
    const g = gear(true, [gi('primary', wBraton), gi('melee', wSkana), gi('exalted', wBlade), gi('exalted2', wNoctua), gi('companionWeapon', wSweeper), gi('melee2', wGlaive, { noHeavy: true })]);
    const by = s => g.list.find(x => x.slot === s);
    // (The verdict is the same; a warning's last words may say more once the loadout is known.)
    const same = [crep, hot, overcharge, truculence, moltEff, intention, persistence].every(it => !!warn(it, rhino) === !!warn(it, with_(rhino, { gear: g }))) && [crep, hot, overcharge].every(it => !!warn(it, loki) === !!warn(it, with_(loki, { gear: g })));
    return g.known && by('primary').gun && by('primary').primary && by('primary').reload && !by('primary').melee && by('melee').melee && by('melee').heavy && by('melee').slam && by('melee').combo &&
      by('exalted').melee && by('exalted').exalted && by('exalted').heavy && !by('exalted').combo && by('exalted2').gun && by('exalted2').exalted && by('companionWeapon').companion &&
      by('melee2').thrown && !by('melee2').heavy && same && !gear(false, []).known;
  });

  T('s57 review: Melee Exposure needs a melee weapon, Fractalized Reset and Eject Magazine a weapon that reloads, Eximus Advantage a gun for its headshots', () => {
    const exposure = item('Melee Exposure', 'On Ability Cast: Gain 60% Corrosive Damage on Melee strikes for 25s. Stacks up to 240%.');
    const reset = item('Fractalized Reset', 'On Ability Cast:\r\n+240% Reload Speed for 5s');
    const eject = item('Eject Magazine', '+20% Magazine Reloaded/s when Holstered');
    const eximus = item('Eximus Advantage', 'Headshots on Eximus enemies increase Secondary Damage by +600% for 10 secs.');
    const guns = with_(rhino, { gear: gear(true, [gi('primary', wBraton), gi('secondary', wLato)]) });
    const bladeOnly = with_(rhino, { gear: gear(true, [gi('melee', wSkana)]) });
    return one(exposure, guns, 'forMelee') === 'notMet' && one(exposure, bladeOnly, 'forMelee') === 'met' &&
      one(reset, bladeOnly, 'forReload') === 'notMet' && one(reset, guns, 'forReload') === 'met' && one(eject, guns, 'forReload') === 'met' &&
      one(eximus, bladeOnly, 'headshot') === 'notMet' && one(eximus, guns, 'headshot') === 'met' && N.review(reset).kinds.some(k => k.key === 'forReload' && k.kind === 'gear');
  });
  T('plan 29 step 2: Arcane Reaper is marked with no melee weapon, and not with a melee weapon or an exalted melee (the owner\'s example)', () => {
    const none = with_(rhino, { gear: gear(true, [gi('primary', wBraton), gi('secondary', wLato)]) });
    const melee = with_(rhino, { gear: gear(true, [gi('primary', wBraton), gi('melee', wSkana)]) });
    const exalted = with_(rhino, { gear: gear(true, [gi('primary', wBraton), gi('exalted', wBlade)]) });
    const w = N.audit([{ key: 'a', item: reaper }], none);
    return /works on a melee kill, and this loadout carries no melee weapon/.test(w.a || '') && !N.audit([{ key: 'a', item: reaper }], melee).a && !N.audit([{ key: 'a', item: reaper }], exalted).a &&
      one(reaper, exalted, 'meleeKill') === 'met' && v1(reaper, exalted)[0].by === 'Exalted Blade' &&
      // No loadout described, or a bench that knows only its own gun: cannot tell, never a warning.
      one(reaper, rhino, 'meleeKill') === 'cannotTell' && one(reaper, with_(rhino, { gear: gear(false, [gi('primary', wBraton)]) }), 'meleeKill') === 'cannotTell' && !N.audit([{ key: 'a', item: reaper }], rhino).a;
  });

  T('plan 29 step 2: heavy attacks, slams, weak points, classes and receivers are looked for in the right gear', () => {
    const thrown = with_(rhino, { gear: gear(true, [gi('melee', wGlaive, { noHeavy: true })]) });
    const sword = with_(rhino, { gear: gear(true, [gi('melee', wSkana), gi('primary', wHek)]) });
    const rifle = with_(rhino, { gear: gear(true, [gi('primary', wBraton), gi('companionWeapon', wSweeper)]) });
    const book = with_(rhino, { gear: gear(true, [gi('exalted', wNoctua)]) });
    return one(brave, thrown, 'heavyAttack') === 'notMet' && /Glaive has none/.test(v1(brave, thrown)[0].why) && one(brave, sword, 'heavyAttack') === 'met' && one(hunt, sword, 'slam') === 'met' && one(hunt, rifle, 'slam') === 'notMet' &&
      // Arcane Pistoleer wants a secondary; Arcane Tempo's bonus goes to shotguns; Arcane Acceleration's to primaries that are not shotguns.
      one(pistoleer, rifle, 'pistolHeadshot') === 'notMet' && !v1(pistoleer, rifle).some(v => v.key === 'headshot') && one(tempo, sword, 'forShotgun') === 'met' && one(tempo, rifle, 'forShotgun') === 'notMet' &&
      one(accel, rifle, 'forPrimary') === 'met' && one(accel, sword, 'forPrimary') === 'notMet' && one(charger, rifle, 'forMelee') === 'notMet' && one(charger, sword, 'primaryKill') === 'met' && one(charger, sword, 'forMelee') === 'met' &&
      // A companion's weapon does not make your kills; an exalted gun's class is not known, so a missing class is "cannot tell".
      one(tempo, with_(rhino, { gear: gear(true, [gi('companionWeapon', wSweeper)]) }), 'forShotgun') === 'notMet' && one(tempo, book, 'forShotgun') === 'cannotTell' && one(bodyguard, sword, 'companion') === 'notMet' &&
      one(bodyguard, with_(rhino, { gear: gear(true, [gi('melee', wSkana)], { companion: { name: 'Carrier', kind: 'sentinel' } }) }), 'companion') === 'met';
  });

  T('plan 29 step 2: on a weapon\'s own mod the words mean that weapon; a melee trigger on a gun looks at the rest of the loadout', () => {
    const noCrit = Object.assign({}, wBraton, { name: 'Nocrit', criticalChance: 0 });
    const g = gear(true, [gi('primary', noCrit), gi('secondary', wLato)]), g2 = gear(true, [gi('primary', noCrit), gi('melee', wSkana)]);
    const alone = gear(false, [gi('primary', wBraton)]);
    return one(munitions, { gear: g, self: 'primary' }, 'crit') === 'notMet' && /Nocrit has no critical chance on this build/.test(v1(munitions, { gear: g, self: 'primary' })[0].why) &&
      one(munitions, { gear: g, self: 'secondary' }, 'crit') === 'met' && one(munitions, { gear: alone, self: 'primary' }, 'crit') === 'met' &&
      // The build's own answer wins over the weapon's base numbers.
      one(munitions, { gear: gear(true, [gi('primary', wBraton, { result: { critChance: 0, statusChance: 0.1, perType: { Impact: 5 } } })]), self: 'primary' }, 'crit') === 'notMet' &&
      one(dexterity, { gear: g, self: 'primary' }, 'meleeKill') === 'notMet' && one(dexterity, { gear: g2, self: 'primary' }, 'meleeKill') === 'met' && one(dexterity, { gear: alone, self: 'primary' }, 'meleeKill') === 'cannotTell' &&
      // No receiver is read for something on a weapon.
      !N.conditionsOf(tempo, false).some(c => c.receiver) && N.conditionsOf(tempo, true).some(c => c.key === 'forShotgun');
  });

  T('plan 29 step 3: a named status is met by any weapon of the loadout as it is modded, and an exalted weapon only when it is modded for it', () => {
    const cold = { perType: { Cold: 40, Impact: 10 }, statusChance: 0.3, critChance: 0.1 }, plainHit = { perType: { Impact: 10 }, statusChance: 0.3, critChance: 0.1 };
    const mine = { name: 'Braton', types: { Impact: 5 }, statusChance: 0.2 };
    const other = { gear: gear(true, [gi('primary', wBraton, { result: plainHit }), gi('secondary', wLato, { result: cold })]), weapon: mine, self: 'primary' };
    const nobody = { gear: gear(true, [gi('primary', wBraton, { result: plainHit }), gi('secondary', wLato, { result: plainHit })]), weapon: mine, self: 'primary' };
    const notWorked = { gear: gear(true, [gi('primary', wBraton, { result: plainHit }), gi('secondary', wLato)]), weapon: mine, self: 'primary' };
    const exHeat = with_(rhino, { gear: gear(true, [gi('exalted', wBlade, { result: { perType: { Heat: 50 }, statusChance: 0.2 } })]) });
    const exNone = with_(rhino, { gear: gear(true, [gi('exalted', wBlade, { result: { perType: { Slash: 50 }, statusChance: 0.2 } })]) });
    const exEncumber = with_(rhino, { gear: gear(true, [gi('exalted', wNoctua, { result: { perType: { Slash: 50 }, statusChance: 0.2 }, fitted: [encumber] })]) });
    const kitEx = { frame: rhino.frame, abilities: rhino.abilities.concat([ab('Exalted Blade', 'A sword.', { categories: ['Exalted Weapon'] })]), frameItems: [] };
    return one(frostbite, other, 'weaponStatus') === 'met' && v1(frostbite, other)[0].by === 'Lato' && one(frostbite, nobody, 'weaponStatus') === 'notMet' && /every weapon of this loadout/.test(v1(frostbite, nobody)[0].why) &&
      one(frostbite, notWorked, 'weaponStatus') === 'cannotTell' &&
      // Arcane Hot Shot (Heat status from abilities): the exalted weapon as modded decides, where its build is known.
      one(hot, with_(kitEx, { gear: exHeat.gear }), 'abilityStatus') === 'met' && one(hot, with_(kitEx, { gear: exNone.gear }), 'abilityStatus') === 'notMet' && one(hot, kitEx, 'abilityStatus') === 'met' &&
      // Secondary Encumber on an exalted weapon reaches every kind (the owner's correction).
      one(hot, with_(kitEx, { gear: exEncumber.gear }), 'abilityStatus') === 'met';
  });

  T('the owner\'s Dante (s53): Archon Stretch waits for Electricity damage from abilities, which an exalted weapon modded for it on the bench gives, status chance or not', () => {
    const stretch = item('Archon Stretch', '+45% Ability Range\r\nAbilities that deal <DT_ELECTRICITY_COLOR>Electricity Damage restore +2 Energy/s over 5s.');
    const kitEx = { frame: rhino.frame, abilities: rhino.abilities.concat([ab('Noctua', 'A book.', { categories: ['Exalted Weapon'] })]), frameItems: [] };
    const bench = types => ({ gear: N.describe({ whole: false, items: [gi('exalted:x', wNoctua, { result: { perType: types, statusChance: 0, critChance: 0.3 } })] }) });
    const need = N.needsOf(stretch)[0];
    return need.key === 'abilityStatus' && need.element === 'Electricity' && need.damage === true && /Electricity damage/.test(need.words) &&
      one(stretch, with_(kitEx, bench({ Slash: 300, Electricity: 600 })), 'abilityStatus') === 'met' && /Noctua as it is modded/.test(v1(stretch, with_(kitEx, bench({ Slash: 300, Electricity: 600 })))[0].by) &&
      one(stretch, with_(kitEx, bench({ Slash: 300, Viral: 400 })), 'abilityStatus') === 'notMet' && /nor is Noctua modded for it here/.test(v1(stretch, with_(kitEx, bench({ Slash: 300, Viral: 400 })))[0].why) &&
      // With no build of the exalted weapon to look at, it is given the benefit of the doubt, as before.
      one(stretch, kitEx, 'abilityStatus') === 'met';
  });

  T('plan 29: Overguard from a weapon arcane, invisibility from the companion, an Archgun and a Residual arcane are read from the described loadout', () => {
    const g = gear(true, [gi('secondary', wLato, { fitted: [fortifier] })], { companion: { name: 'Shade Prime', kind: 'sentinel' } });
    const bare = gear(true, [gi('secondary', wLato)], { companion: { name: 'Carrier', kind: 'sentinel' } });
    return one(truculence, with_(rhino, { gear: g }), 'overguard') === 'met' && /Secondary Fortifier on Lato/.test(v1(truculence, with_(rhino, { gear: g }))[0].by) && one(truculence, with_(rhino, { gear: bare }), 'overguard') === 'notMet' &&
      one(crep, with_(rhino, { gear: g }), 'invisible') === 'met' && one(crep, with_(rhino, { gear: bare }), 'invisible') === 'notMet' && /companion \(Carrier\) is neither/.test(v1(crep, with_(rhino, { gear: bare }))[0].why) &&
      one(tanker, with_(rhino, { gear: bare }), 'archgun') === 'notMet' && one(demulcent, with_(rhino, { gear: bare }), 'residual') === 'notMet' &&
      one(tanker, with_(rhino, { gear: gear(true, [gi('archgun', { name: 'Imperator', uniqueName: '/Lotus/Weapons/Tenno/Archwing/Primary/FoldingMachineGun/ArchMachineGun', productCategory: 'SpaceGuns', trigger: 'AUTO', reloadTime: 2 })]) }), 'archgun') === 'met';
  });

  T('plan 29 step 5: the one list groups every fitted item by verdict, and counts the ones with nothing to check', () => {
    const ctx = with_(rhino, { gear: gear(true, [gi('primary', wBraton)]) });
    const L = N.loadoutList([{ where: 'Rhino Prime', item: reaper, ctx }, { where: 'Rhino Prime', item: guardian, ctx }, { where: 'Rhino Prime', item: vitality, ctx }, { where: 'Braton', item: munitions, ctx: Object.assign({}, ctx, { self: 'primary' }) },
      { where: 'Rhino Prime', item: reaper, ctx: rhino }]);
    return L.notMet.length === 1 && L.notMet[0].name === 'Arcane Reaper' && L.notMet[0].where === 'Rhino Prime' && L.met.length === 1 && L.met[0].name === 'Hunter Munitions' && L.met[0].by === 'Braton' &&
      L.cannotTell.length === 1 && L.plain === 2;
  });

  T('plan 29 step 7: every item\'s words are sorted: checked, always possible, about squadmates, plain, or not understood', () => {
    const squadOnly = item('Team Up', 'Allies within 20m gain +10% Damage');
    const R = N.reviewAll([reaper, guardian, vitality, odd, squadOnly, smokeShadow, crep, reaper]);
    const r = n => N.review(n);
    return R.total === 7 && R.checked === 2 && R.always === 2 && R.plain === 1 && R.squad === 1 && R.notUnderstood.join() === 'Odd One' &&
      r(guardian).kinds[0].kind === 'always' && r(reaper).kinds[0].kind === 'gear' && r(crep).kinds[0].kind === 'need' && !r(vitality).conditional && r(odd).conditional && !r(odd).understood && r(smokeShadow).kinds[0].key === 'augment';
  });

  T('plan 29 step 4: a fitted mod or arcane whose condition is unmet has its triggered part left out of the weapon\'s numbers, and its always-on part kept', () => {
    const W = window.PantheonWeapon;
    const w = { name: 'Gun', uniqueName: '/Lotus/Weapons/Tenno/Rifle/X', productCategory: 'LongGuns', damagePerShot: [0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], totalDamage: 100, criticalChance: 0.2, criticalMultiplier: 2, procChance: 0.1, fireRate: 5, magazineSize: 30, reloadTime: 2, multishot: 1, trigger: 'AUTO' };
    const arc = { name: 'Primary Dexterity', uniqueName: '/A/PrimaryDexterity', levelStats: [{ stats: ['On Melee Kill: +60% Damage for 20s. Stacks up to 6x.\r\n+7.5s Combo Duration'] }] };
    const mod = { name: 'Serration', uniqueName: '/M/Serration', compatName: 'Rifle', levelStats: [{ stats: ['+100% Damage'] }] };
    const build = unmet => ({ weapon: w, mods: [{ mod, rank: 0 }], arcane: { mod: arc, rank: 0 }, conditions: { arcaneStacks: 6 }, unmet });
    const on = W.computeWeapon(build(null)), off = W.computeWeapon(build(['/A/PrimaryDexterity'])), other = W.computeWeapon(build(['/M/Serration']));
    return on.perShot > off.perShot * 1.5 && off.leftOut.join() === 'Primary Dexterity' && on.leftOut.length === 0 && Math.abs(other.perShot - on.perShot) < 1e-9 && other.leftOut.length === 0;
  });

  T('plan 29 step 8: what a weapon\'s arcane gives the Warframe is listed with its verdict, and an arcane that reads the Warframe is counted from its own armour and energy', () => {
    const fort = item('Melee Fortification', 'On Melee Kill: +210 Armor for 10s'), exh = item('Primary Exhilarate', 'On Weapon <DT_IMPACT_COLOR>Impact Status Effect: +1.2 Energy Regen/s for 10s. Stacks up to 3x.');
    const ctx = with_(rhino, { gear: gear(true, [gi('melee', wSkana, { fitted: [fort] }), gi('primary', wBraton, { fitted: [exh, vitality], result: { perType: { Puncture: 20 }, statusChance: 0.2, critChance: 0.1 } }), gi('secondary', wLato, { fitted: [fortifier] })]) });
    const G = N.weaponGifts(ctx), by = n => G.find(x => x.name === n);
    const W = window.PantheonWeapon;
    const w = { name: 'Gun', uniqueName: '/Lotus/Weapons/Tenno/Rifle/X', productCategory: 'LongGuns', damagePerShot: [0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], totalDamage: 100, criticalChance: 0.2, criticalMultiplier: 2, procChance: 0.1, fireRate: 5, magazineSize: 30, reloadTime: 2, multishot: 1, trigger: 'AUTO' };
    const bulwark = { name: 'Primary Bulwark', uniqueName: '/A/Bulwark', levelStats: [{ stats: ['Gain +1% damage for each unit of armor past 1,000, up to a max of +500%.'] }] };
    const overcharge2 = { name: 'Primary Overcharge', uniqueName: '/A/Overcharge', levelStats: [{ stats: ['While at or above 90% Energy: Gain 35% of Max Energy as Multishot, capped at 350%.'] }] };
    const run = (arc, fs) => W.computeWeapon({ weapon: w, mods: [], arcane: { mod: arc, rank: 0 }, conditions: { arcaneStacks: 1 }, frameStats: fs });
    const most = run(bulwark, null), at1200 = run(bulwark, { armor: 1200, energy: 300 }), at900 = run(bulwark, { armor: 900, energy: 300 }), plainHit = W.computeWeapon({ weapon: w, mods: [], conditions: {} });
    const oMost = run(overcharge2, null), o300 = run(overcharge2, { armor: 0, energy: 300 }), o2000 = run(overcharge2, { armor: 0, energy: 2000 });
    return G.length === 3 && by('Melee Fortification').most === 210 && by('Melee Fortification').verdict === 'met' && by('Melee Fortification').from === 'Skana' &&
      // Primary Exhilarate waits for Impact status from its own weapon, which this Braton build does not deal.
      by('Primary Exhilarate').most === 3.6 && by('Primary Exhilarate').verdict === 'notMet' && by('Secondary Fortifier').what === 'Overguard' && by('Secondary Fortifier').most === null &&
      // Bulwark: +500% at its most, +200% at 1,200 armour, nothing below 1,000. Overcharge: 35% of 300 energy is +105% multishot, capped at +350%.
      Math.abs(most.perShot / plainHit.perShot - 6) < 1e-6 && Math.abs(at1200.perShot / plainHit.perShot - 3) < 1e-6 && Math.abs(at900.perShot / plainHit.perShot - 1) < 1e-6 && at1200.fromFrame.join() === 'Primary Bulwark' && most.fromFrame.length === 0 &&
      Math.abs(oMost.multishot - 4.5) < 1e-6 && Math.abs(o300.multishot - 2.05) < 1e-6 && Math.abs(o2000.multishot - 4.5) < 1e-6;
  });
})(window.PantheonTest);
