// Tests for matching traded items to game ids (app/js/engine/trades.js), over a made-up catalogue.
'use strict';

(function (T) {
  const P = window.PantheonTrades;
  const cat = [
    { id: '/Lotus/Upgrades/Mods/Test/StrikeMod', name: 'Test Strike', category: 'Mod', file: 'ExportUpgrades' },
    { id: '/Lotus/Types/Recipes/TestPrimeSystemsBlueprint', name: 'Test Prime Systems Blueprint', category: 'Blueprint', file: 'ExportRecipes' },
    { id: '/Lotus/Types/Recipes/TestPrimeSystemsComponent', name: 'Test Prime Systems', category: 'Component', file: 'ExportResources' },
    { id: '/Lotus/Types/Game/Projections/T1VoidProjectionZBronze', name: 'Lith Z1 Relic', category: 'Relic', file: 'ExportRelicArcane' },
    { id: '/Lotus/Types/Game/Projections/T1VoidProjectionZSilver', name: 'Lith Z1 Relic', category: 'Relic', file: 'ExportRelicArcane' },
    { id: '/Lotus/Types/Game/Projections/T1VoidProjectionZGold', name: 'Lith Z1 Relic', category: 'Relic', file: 'ExportRelicArcane' },
    { id: '/Lotus/Types/Game/Projections/T1VoidProjectionZPlatinum', name: 'Lith Z1 Relic', category: 'Relic', file: 'ExportRelicArcane' },
    { id: '/Lotus/Types/Items/MiscItems/TestKuva', name: 'Testkuva', category: 'Resource', file: 'ExportResources' },
    { id: 'wiki:Testkuva', name: 'Testkuva', category: 'Enemy (Grineer)', file: 'wiki' },
    { id: '/Lotus/Types/A/Twin', name: 'Twin Thing', category: 'Cosmetic', file: 'ExportFlavour' },
    { id: '/Lotus/Types/B/Twin', name: 'Twin Thing', category: 'Cosmetic', file: 'ExportFlavour' }];
  const by = P.index(cat);
  T('trades (2026-12-12): an item is matched to its game id by name, case ignored; a blueprint and its part are told apart', () =>
    P.identify('Test Strike', by) === '/Lotus/Upgrades/Mods/Test/StrikeMod' && P.identify('test prime systems blueprint', by) === '/Lotus/Types/Recipes/TestPrimeSystemsBlueprint' && P.identify('Test Prime Systems', by) === '/Lotus/Types/Recipes/TestPrimeSystemsComponent');
  T('trades (2026-12-12): a relic\'s plain name is the intact one; a refinement in brackets names the refined one', () =>
    P.identify('Lith Z1 Relic', by).endsWith('ZBronze') && P.identify('Lith Z1 Relic (Radiant)', by).endsWith('ZPlatinum') && P.identify('Lith Z1 Relic (Flawless)', by).endsWith('ZGold'));
  T('trades (2026-12-12): an enemy sharing a resource\'s name is no item; two items of one name, or an unknown name, stay unmatched', () =>
    P.identify('Testkuva', by) === '/Lotus/Types/Items/MiscItems/TestKuva' && P.identify('Twin Thing', by) === null && P.identify('Soma Acri-visican', by) === null);
  T('trades (2026-12-12): withTypes sets each side\'s item types on a copy', () => {
    const tr = [{ with: 'Someone', gave: [], got: [{ name: 'Test Strike', count: 1, rank: 0 }], platinumGave: 10 }];
    const out = P.withTypes(tr, cat);
    return out[0].got[0].type === '/Lotus/Upgrades/Mods/Test/StrikeMod' && out[0].got[0].rank === 0 && !('type' in tr[0].got[0]) && out[0].platinumGave === 10;
  });
})(window.PantheonTest);
