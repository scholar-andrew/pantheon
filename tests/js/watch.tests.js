// Tests for the background watch (app/js/engine/watch.js, R143) over made-up export files, goals and a world.
'use strict';

(function (T) {
  const W = window.PantheonWatch;
  const HOUR = 3600000, NOW = 20822 * 86400000 + 12 * HOUR;
  const ing = (id, n) => ({ ItemType: '/Lotus/Test/' + id, ItemCount: n });
  const files = {
    ExportRecipes: { ExportRecipes: [
      { uniqueName: '/Lotus/Test/FrameBlueprint', resultType: '/Lotus/Test/Frame', buildPrice: 25000, buildTime: 259200, consumeOnUse: true, num: 1, ingredients: [ing('HelmetComponent', 1), ing('Ferrite', 500)] },
      { uniqueName: '/Lotus/Test/HelmetBlueprint', resultType: '/Lotus/Test/HelmetComponent', buildPrice: 15000, buildTime: 43200, consumeOnUse: true, num: 1, ingredients: [ing('Ferrite', 1000)] }
    ] },
    ExportWarframes: { ExportWarframes: [{ uniqueName: '/Lotus/Test/Frame', name: 'Testframe' }] },
    ExportResources: { ExportResources: [{ uniqueName: '/Lotus/Test/Ferrite', name: 'Ferrite' }, { uniqueName: '/Lotus/Test/HelmetComponent', name: 'Testframe Neuroptics' }] },
    ExportRelicArcane: { ExportRelicArcane: [
      { uniqueName: '/Lotus/Test/Relics/HoldsHelmet', name: 'Lith T1 Relic', relicRewards: [{ rewardName: '/Lotus/StoreItems/Test/HelmetBlueprint', rarity: 'RARE' }, { rewardName: '/Lotus/StoreItems/Test/Junk', rarity: 'COMMON' }] },
      { uniqueName: '/Lotus/Test/Relics/Nothing', name: 'Lith T2 Relic', relicRewards: [{ rewardName: '/Lotus/StoreItems/Test/Junk', rarity: 'COMMON' }] }
    ] },
    ExportRegions: { ExportRegions: [{ uniqueName: 'SolNode1', name: 'Galatea', systemName: 'Neptune' }] }
  };
  const goals = [{ id: 'g1', item: '/Lotus/Test/Frame', count: 1 }, { id: 'g2', item: '/Lotus/Test/Other', count: 1, done: true }];

  T('watch: the watch list holds what the active goals still need, the goals\' own things, the relics that can hold them and node names', () => {
    const l = W.watchList({ files, goals });
    const ferrite = l.wanted.find(x => x.id === '/Lotus/Test/Ferrite'), frame = l.wanted.find(x => x.goal);
    return ferrite && ferrite.count === 1500 && ferrite.name === 'Ferrite' && ferrite.goal === false && frame && frame.id === '/Lotus/Test/Frame' && frame.name === 'Testframe' &&
      !l.wanted.some(x => x.id === '/Lotus/Test/Other') && l.wanted.some(x => x.id === '/Lotus/Test/HelmetBlueprint') &&
      Object.keys(l.relics).join() === '/Lotus/Test/Relics/HoldsHelmet' && l.relics['/Lotus/Test/Relics/HoldsHelmet'].name === 'Lith T1 Relic' &&
      l.nodes.SolNode1 === 'Galatea (Neptune)' && l.account === false;
  });
  T('watch: an account that holds the resources leaves them out of the list', () => {
    const inventory = { MiscItems: [{ ItemType: '/Lotus/Test/Ferrite', ItemCount: 2000 }] };
    const l = W.watchList({ files, goals, inventory });
    return l.account === true && !l.wanted.some(x => x.id === '/Lotus/Test/Ferrite') && l.wanted.some(x => x.goal);
  });
  T('watch: without goals nothing is watched and no relic is kept', () => {
    const l = W.watchList({ files, goals: [] });
    return l.wanted.length === 0 && Object.keys(l.relics).length === 0;
  });
  T('watch: the world is matched by Kairos\'s rules with the list\'s own lookups (node names, Varzia\'s relics by what they hold)', () => {
    const l = W.watchList({ files, goals });
    const world = { invasions: [{ node: 'SolNode1', rewards: [{ item: '/Lotus/Test/Ferrite', count: 300 }] }], vault: { from: NOW - HOUR, to: NOW + 10 * HOUR, items: ['/Lotus/StoreItems/Test/Relics/HoldsHelmet', '/Lotus/StoreItems/Test/Relics/Nothing'] } };
    const f = W.found(world, l, NOW), texts = f.map(a => a.text);
    return f.length === 2 && texts.includes('An invasion at Galatea (Neptune) rewards 300 Ferrite (300 of the 1,500 you still need)') &&
      texts.includes('Varzia sells Lith T1 Relic, which can hold Testframe Neuroptics Blueprint (Prime Resurgence)') && W.found(null, l, NOW).length === 0;
  });
  T('watch: phone lines carry a key per thing and end, and the end in the text', () => {
    const lines = W.phoneLines([{ kind: 'alert', id: '/Lotus/Test/Ferrite', to: NOW, text: 'An alert rewards Ferrite' }, { kind: 'booster', id: '', to: 0, text: 'Double resources' }], () => 'Mon 12:00');
    return lines.length === 2 && lines[0].key === 'alert:/Lotus/Test/Ferrite:' + NOW && lines[0].text === 'An alert rewards Ferrite. Ends Mon 12:00.' &&
      lines[1].key === 'booster:all:0' && lines[1].text === 'Double resources.';
  });
  // (s57) Rotating shops for opt-in phone alerts: the heavy part marks what you have, the round counts what is on sale.
  T('Watch: rotating shops say how many wares are on sale and how many you lack (Baro by the world\'s list, the Steel Path by the week, Varzia by her live list); a line goes out only when you lack one, once per rotation', () => {
    const S = window.PantheonShops, DAY = 86400000, now = Date.UTC(2026, 10, 27, 15, 0, 0), wk = S.steelIndex(now);
    const table = { shops: {
      BaroKiTeer: { name: "Baro Ki'Teer", wares: [{ name: 'Prisma Thing', rotation: 'baro', types: ['/Lotus/Test/PrismaThing'] }, { name: 'Baro Glyph', rotation: 'baro', types: ['/Lotus/Test/BaroGlyph'] }, { name: 'Always There', types: ['/Lotus/Test/Always'] }] },
      SteelPath: { name: 'The Steel Path', wares: [{ name: 'Weekly A', rotation: 'steelpath', rotIndex: wk, types: ['/Lotus/Test/WeeklyA'] }, { name: 'Weekly B', rotation: 'steelpath', rotIndex: (wk + 1) % 8 }] },
      Varzia: { name: 'Varzia', wares: [] } }, bundles: { storeIds: {}, bundles: {} } };
    const inv = { Suits: [{ ItemType: '/Lotus/Test/BaroGlyph' }], LongGuns: [{ ItemType: '/Lotus/Test/VaultA' }] };
    const cat = [{ id: '/Lotus/Test/PrismaThing', name: 'Prisma Thing', category: 'Melee' }, { id: '/Lotus/Test/BaroGlyph', name: 'Baro Glyph', category: 'Glyph' }];
    const sw = W.shopWatch({ table, config: {}, inventory: inv, now }, {}, cat);
    const world = { trader: { from: now - 3600000, to: now + DAY, items: ['/Lotus/StoreItems/Test/PrismaThing', '/Lotus/Test/BaroGlyph'], node: '' },
      vault: { to: now + 3 * DAY, wares: [{ item: '/Lotus/Test/VaultA', price: 5, regal: false, always: false }, { item: '/Lotus/Test/VaultB', price: 1, regal: false, always: true }] } };
    const st = W.shopState(world, sw, null, now), by = tag => st.find(x => x.tag === tag), lines = W.shopLines(st, ms => 'at ' + ms);
    const away = W.shopState({ trader: { from: now + DAY, to: now + 3 * DAY, items: [] } }, sw, null, now);
    return sw.shops.length === 2 && sw.baroIds['/Lotus/Test/PrismaThing'] === 'Prisma Thing' && sw.held.indexOf('/Lotus/Test/VaultA') >= 0 &&
      by('BaroKiTeer').now === 2 && by('BaroKiTeer').lack === 1 && by('BaroKiTeer').until === now + DAY &&
      by('SteelPath').now === 1 && by('SteelPath').lack === 1 && by('SteelPath').until === S.rotationNext('week', now) &&
      by('Varzia').now === 1 && by('Varzia').lack === 0 && by('Varzia').until === now + 3 * DAY &&
      lines.length === 2 && lines[0].key === 'shop:BaroKiTeer:' + (now + DAY) && lines[0].text === "Baro Ki'Teer: 2 wares on sale now, 1 you do not have. The stock changes at " + (now + DAY) + '.' &&
      !away.some(x => x.tag === 'BaroKiTeer') && W.shopWatch({}, {}, []) === null && W.shopState(null, sw, null, now).length === 0;
  });
})(window.PantheonTest);
