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
})(window.PantheonTest);
