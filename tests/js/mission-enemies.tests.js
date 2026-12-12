// Tests for the mission's enemies and their drops (app/js/engine/enemies.js), over made-up wiki records and drop tables.
'use strict';

(function (T) {
  const P = window.PantheonEnemies;
  const wikiEnemies = {
    'Test Arcus': { General: { Name: 'Test Arcus', InternalName: '/Lotus/Types/Enemies/Test/Dax/TestDaxArcher/AnarchTestDaxArcherAgent' } },
    'Test Gladius': { General: { Name: 'Test Gladius', InternalName: '/Lotus/Types/Enemies/Test/Dax/TestDaxSwordsman/AnarchTestDaxSwordsmanAgent' } },
    'Test Lancer': { General: { Name: 'Test Lancer', InternalName: '/Lotus/Types/Enemies/Grineer/TestRifleLancer' } },
    'No Type': { General: { Name: 'No Type' } }
  };
  const drops = {
    modLocations: [
      { modName: 'Rare Mod', enemies: [{ enemyName: 'Test Arcus', enemyModDropChance: '0.10', chance: 10 }, { enemyName: 'Test Arcus Elite', enemyModDropChance: '0.10', chance: 20 }] },
      { modName: 'Common Mod', enemies: [{ enemyName: 'Test Lancer', enemyModDropChance: '5', chance: 50 }] },
      { modName: 'Twin Mod', enemies: [{ enemyName: 'Grey Testolyst', enemyModDropChance: '1', chance: 10 }, { enemyName: 'Pale Testolyst', enemyModDropChance: '1', chance: 10 }] },
      { modName: 'Odd Mod', enemies: [{ enemyName: 'Grey Otherlyst', enemyModDropChance: '1', chance: 10 }, { enemyName: 'Pale Otherlyst', enemyModDropChance: '2', chance: 10 }] }],
    resourceByAvatar: [{ source: 'Test Boss (Level 0 - 100)', items: [{ item: 'Boss Essence', chance: 100 }] }, { source: 'Test Boss', items: [{ item: 'Boss Essence', chance: 100 }] }]
  };
  const id = P.matcher(wikiEnemies, drops);
  T('enemies (2026-12-12): a log type matches the wiki\'s own type, or the same family under another leading word', () => {
    const a = id('TestRifleLancer'), b = id('HMTestDaxArcher');
    return a.name === 'Test Lancer' && a.how === 'type' && b.name === 'Test Arcus' && b.how === 'family' && b.variant === 'HM';
  });
  T('enemies (2026-12-12): an extra last word takes the drop tables\' name with it, or else the base with a note', () => {
    const a = id('HMTestDaxArcherElite'), b = id('HMTestDaxSwordsmanFemale');
    return a.name === 'Test Arcus Elite' && a.how === 'base' && b.name === 'Test Gladius' && b.variant === 'HM, Female';
  });
  T('enemies (2026-12-12): the last word alone matches only when every name it fits drops the same things; a boss is found by name', () =>
    id('TscTestolyst').name === 'Grey Testolyst or Pale Testolyst' && id('TscTestolyst').how === 'word' && id('TscOtherlyst') === null && id('Nothing') === null &&
    id('name:Test Boss').name === 'Test Boss' && id('name:Test Boss').drops.length === 1);
  T('enemies (2026-12-12): drops for the mission, rarest first, with how many to expect and the chance of at least one; companions and mounts apart', () => {
    const r = P.expectDrops([{ kind: 'HMTestDaxArcher', count: 1000 }, { kind: 'TestRifleLancer', count: 10 }, { kind: 'DaxHorse', count: 5 }, { kind: 'Unknown', count: 3 }, { kind: 'name:Test Boss', count: 1 }], id);
    const rare = r.items[0], common = r.items.find(i => i.item === 'Common Mod');
    return r.items.map(i => i.item).join() === 'Rare Mod,Common Mod,Boss Essence' && Math.abs(rare.chance - 0.01) < 1e-9 && Math.abs(rare.expected - 0.1) < 1e-9 &&
      Math.abs(rare.atLeastOne - (1 - Math.pow(0.9999, 1000))) < 1e-9 && Math.abs(common.expected - 0.25) < 1e-9 &&
      r.others.length === 1 && r.others[0].kind === 'DaxHorse' && r.enemies.length === 4 && r.enemies.find(e => e.kind === 'Unknown').name === null;
  });
})(window.PantheonTest);
