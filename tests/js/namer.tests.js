// Tests for guessing names of things the game's lists do not name yet (app/js/engine/namer.js), on a made-up catalogue
// shaped like DE's Public Export.
'use strict';

(function (T) {
  const N = window.PantheonNamer;
  const row = (id, name, category) => ({ id: '/Lotus/' + id, name, category });
  const cat = [
    row('Powersuits/Mummy/Mummy', 'Inaros', 'Warframe'), row('Powersuits/Mummy/MummyPrime', 'Inaros Prime', 'Warframe'),
    row('Powersuits/Trapper/Trapper', 'Vauban', 'Warframe'), row('Powersuits/Volt/Volt', 'Volt', 'Warframe'),
    row('Weapons/Tenno/Melee/Swords/PrimeGram', 'Gram Prime', 'Melee'), row('Weapons/Tenno/Melee/Swords/TnGram', 'Gram', 'Melee'),
    row('Types/Recipes/WarframeRecipes/VoltHelmetBlueprint', 'Volt Neuroptics Blueprint', 'Blueprint'),
    row('Types/Recipes/WarframeRecipes/VoltChassisBlueprint', 'Volt Chassis Blueprint', 'Blueprint'),
    row('Types/Recipes/WarframeRecipes/MummyHelmetBlueprint', 'Inaros Neuroptics Blueprint', 'Blueprint'),
    row('Types/Recipes/WarframeRecipes/TrapperHelmetBlueprint', 'Vauban Neuroptics Blueprint', 'Blueprint'),
    row('Types/Recipes/WarframeRecipes/MummyChassisBlueprint', 'Inaros Chassis Blueprint', 'Blueprint'),
    row('Types/Game/Projections/T4VoidProjectionVoltPrimeABronze', 'Axi V1 Relic', 'Relic'), row('Types/Game/Projections/T1VoidProjectionMagPrimeABronze', 'Lith M1 Relic', 'Relic'),
    row('Types/Game/Projections/T4VoidProjectionMagPrimeBBronze', 'Axi M2 Relic', 'Relic'), row('Types/Game/Projections/T1VoidProjectionVoltPrimeBBronze', 'Lith V2 Relic', 'Relic'),
    row('Upgrades/Mods/Rifle/WeaponDamageAmountMod', 'Serration', 'Mod'), row('Upgrades/Mods/Rifle/WeaponFireRateMod', 'Speed Trigger', 'Mod'), row('Upgrades/Mods/Rifle/WeaponReloadMod', 'Fast Hands', 'Mod')
  ];

  T('names: a new thing is read from DE\'s naming: a Warframe\'s code ("Mummy" is Inaros), the folder\'s word swaps ("Helmet" is Neuroptics in the Warframe blueprints), a leading Prime after the thing; its kind from its folder', () => {
    const m = N.learn(cat);
    const helmet = N.guess(m, '/Lotus/Types/Recipes/WarframeRecipes/MummyPrimeHelmetBlueprint');
    const trapper = N.guess(m, '/Lotus/Types/Recipes/WarframeRecipes/TrapperChassisBlueprint');
    const prime = N.guess(m, '/Lotus/Powersuits/Trapper/TrapperPrime');
    const mod = N.guess(m, '/Lotus/Upgrades/Mods/Rifle/WeaponCritChanceMod');
    return helmet.name === 'Inaros Prime Neuroptics Blueprint' && helmet.kind === 'Blueprint' && helmet.sure === 'likely' && helmet.from.includes('Helmet = Neuroptics')
      && trapper.name === 'Vauban Chassis Blueprint' && prime.name === 'Vauban Prime' && prime.kind === 'Warframe'
      && mod.kind === 'Mod' && mod.sure === 'rough' && mod.name === 'Crit Chance'
      && N.guess(m, '/Lotus/Powersuits/Volt/Volt') === null;
  });

  T('names: a relic gives its era (learned from the relics named: T4 is Axi) and its refinement, not its letter and number; a blueprint of a known thing is that thing\'s blueprint', () => {
    const m = N.learn(cat.concat([row('Weapons/Tenno/Melee/Swords/TnSkana', 'Skana', 'Melee')]));
    const r = N.guess(m, '/Lotus/Types/Game/Projections/T4VoidProjectionGaussPrimeCPlatinum'), lith = N.guess(m, '/Lotus/Types/Game/Projections/T1VoidProjectionGaussPrimeCBronze');
    const bp = N.guess(m, '/Lotus/Types/Recipes/Weapons/TnSkanaBlueprint');
    return r.name === 'Axi relic (Gauss Prime C), Radiant' && r.kind === 'Relic' && lith.name === 'Lith relic (Gauss Prime C)' && bp.name === 'Skana Blueprint' && bp.sure === 'likely';
  });

  T('names: an account\'s things nothing names are listed with their guesses, the most held first; the self-test hides a fifth of what is known and counts the guesses', () => {
    const m = N.learn(cat);
    const inv = { MiscItems: [{ ItemType: '/Lotus/Types/Recipes/WarframeRecipes/TrapperChassisBlueprint', ItemCount: 2 }, { ItemType: '/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod', ItemCount: 9 }],
      Recipes: [{ ItemType: '/Lotus/Types/Recipes/WarframeRecipes/TrapperChassisBlueprint', ItemCount: 1 }, { ItemType: '/Lotus/Things/NewThing', ItemCount: 5 }], Credits: 5 };
    const known = new Set(cat.map(r => r.id));
    const u = N.unnamed(m, inv, id => known.has(id)), st = N.selfTest(cat);
    return u.length === 2 && u[0].id === '/Lotus/Things/NewThing' && u[0].count === 5 && u[1].count === 3 && u[1].guess.name === 'Vauban Chassis Blueprint'
      && st.tried > 0 && st.exact <= st.tried && st.byCategory.Blueprint && N.unnamed(m, null).length === 0;
  });
})(window.PantheonTest);
