// Tests for the Foundry and Void Relics screens' engines (app/js/engine/foundry.js, relics.js), over made-up recipes,
// catalogue rows and an account in PantheonAccount.buildAccount's shape (Plan 36, s57).
'use strict';

(function (T0) {
  const T = (name, fn) => T0('Foundry and relics: ' + name, fn);
  const F = window.PantheonFoundry, R = window.PantheonRelics;
  const rows = {
    '/W/Gun': { name: 'Testgun', category: 'Primary', entry: { description: 'A <b>made-up</b> rifle.' } },
    '/W/GunBarrel': { name: 'Testgun Barrel', category: 'Component' },
    '/R/Ferrite': { name: 'Ferrite', category: 'Resource' },
    '/R/Alloy': { name: 'Test Alloy', category: 'Resource' },
    '/R/Cell': { name: 'Orokin Cell', category: 'Resource' },
    '/Fish/Bait': { name: 'Test Bait', category: 'Resource' },
    '/P/T1VoidProjectionV13Bronze': { name: 'Meso V13 Relic', category: 'Relic', entry: { relicRewards: [
      { rewardName: '/S/BarrelPart', rarity: 'COMMON', itemCount: 1 }, { rewardName: '/S/Forma', rarity: 'COMMON', itemCount: 1 },
      { rewardName: '/S/Blade', rarity: 'RARE', itemCount: 1 }, { rewardName: '/S/Systems', rarity: 'UNCOMMON', itemCount: 1 }] } },
    '/P/T1VoidProjectionV13Platinum': { name: 'Meso V13 Relic', category: 'Relic' },
    '/P/T0VoidProjectionW4Bronze': { name: 'Lith W4 Relic', category: 'Relic' },
    '/P/T4VoidProjectionI1Bronze': { name: 'Requiem I Relic', category: 'Relic' },
    '/S/Blade': { id: '/S/Blade', name: 'Test Prime Blade', category: 'Component', entry: { primeSellingPrice: 100 } }
  };
  const row = id => rows[id] || null;
  const recipes = [
    { uniqueName: '/BP/Gun', resultType: '/W/Gun', buildPrice: 25000, buildTime: 86400, consumeOnBuild: true, ingredients: [{ ItemType: '/W/GunBarrel', ItemCount: 1 }, { ItemType: '/R/Ferrite', ItemCount: 500 }] },
    { uniqueName: '/BP/GunBarrel', resultType: '/W/GunBarrel', buildPrice: 15000, buildTime: 43200, consumeOnBuild: true, ingredients: [{ ItemType: '/R/Cell', ItemCount: 10 }] },
    { uniqueName: '/BP/Alloy', resultType: '/R/Alloy', num: 20, buildPrice: 1000, buildTime: 60, consumeOnBuild: false, ingredients: [{ ItemType: '/R/Ferrite', ItemCount: 600 }] },
    { uniqueName: '/BP/Bait', resultType: '/Fish/Bait', buildPrice: 0, buildTime: 30, consumeOnBuild: true, ingredients: [] }
  ];
  const account = (o) => Object.assign({
    summary: { credits: 100000, mr: 10 },
    resources: [{ type: '/R/Ferrite', count: 700 }, { type: '/R/Cell', count: 3 }, { type: '/R/Alloy', count: 75 },
      { type: '/P/T1VoidProjectionV13Bronze', count: 12 }, { type: '/P/T1VoidProjectionV13Platinum', count: 2 }, { type: '/P/T0VoidProjectionW4Bronze', count: 40 },
      { type: '/P/T4VoidProjectionI1Bronze', count: 0 }, { type: '/S/Blade', count: 1 }],
    blueprints: [{ type: '/BP/Gun', count: 2 }, { type: '/BP/GunBarrel', count: 1 }, { type: '/BP/Alloy', count: 1 }, { type: '/BP/Bait', count: 1 }],
    arsenal: [{ type: '/W/Gun', mastered: true }],
    progress: { building: [] }
  }, o || {});

  T('a card per blueprint owned: its name ("20 X" when it makes more), owned and mastered marks, needs with have/need, credits, time, blueprints left or reusable', () => {
    const c = F.cards(recipes, account(), { row, now: 0 }), by = n => c.find(x => x.plainName === n);
    const gun = by('Testgun'), alloy = by('Test Alloy');
    return c.length === 4 && gun.owned === 1 && gun.mastered && gun.blueprints === 2 && !gun.reusable && gun.time === '1 DAY' && gun.credits === 25000 &&
      gun.needs.length === 2 && gun.needs[0].name === 'Testgun Barrel' && gun.needs[0].have === 0 && !gun.needs[0].ok && gun.needs[1].ok && gun.state === 'short' &&
      gun.description === 'A made-up rifle.' && alloy.name === '20 X Test Alloy' && alloy.reusable && alloy.owned === 75 && alloy.time === '1 MINUTE' && alloy.state === 'ready';
  });

  T('tabs as the game\'s: a component goes with the item it is part of, fishing by its path; Ready to Build; building and ready to claim', () => {
    const c = F.cards(recipes, account({ progress: { building: [{ type: '/BP/GunBarrel', doneAt: 50 }] } }), { row, now: 100 });
    const barrel = c.find(x => x.plainName === 'Testgun Barrel'), bait = c.find(x => x.plainName === 'Test Bait');
    const ready = F.view(c, { tab: 'Ready to Build' }).map(x => x.plainName);
    return barrel.tab === 'Primary' && barrel.state === 'claim' && bait.tab === 'Fishing' && ready.join() === 'Test Alloy,Test Bait,Testgun Barrel' &&
      F.cards(recipes, account({ progress: { building: [{ type: '/BP/GunBarrel', doneAt: 500 }] } }), { row, now: 100 }).find(x => x.plainName === 'Testgun Barrel').state === 'building';
  });

  T('a search and the four sorts (name, state, type, unowned); the game\'s build times', () => {
    const c = F.cards(recipes, account(), { row, now: 0 });
    return F.view(c, { words: 'gun' }).length === 2 && F.view(c, {}).map(x => x.plainName).join() === 'Test Alloy,Test Bait,Testgun,Testgun Barrel' &&
      F.view(c, { sort: 'state' })[3].state === 'short' && F.view(c, { sort: 'type' })[0].tab === 'Primary' && F.view(c, { sort: 'unowned' })[0].owned === 0 &&
      F.timeText(43200) === '12 HOURS' && F.timeText(30) === '30 SECONDS' && F.timeText(259200) === '3 DAYS' && F.timeText(60) === '1 MINUTE';
  });

  // (seen in the game while 100 X CIPHER was built, s57)
  T('a build\'s progress from its finish time and build time; the Building tab while one runs; the rush price; a key already owned', () => {
    const rec = recipes.concat([{ uniqueName: '/BP/Key', resultType: '/K/Key', buildPrice: 5000, buildTime: 21600, skipBuildTimePrice: 25, consumeOnBuild: true, ingredients: [{ ItemType: '/R/Cell', ItemCount: 50 }] }]);
    const rowsK = id => (id === '/K/Key' ? { name: 'Test Key', category: 'Quest or key' } : row(id));
    const acc = account({ blueprints: account().blueprints.concat([{ type: '/BP/Key', count: 1 }]), resources: account().resources.concat([{ type: '/K/Key', count: 1 }]),
      progress: { building: [{ type: '/BP/GunBarrel', doneAt: 1000 + 43200 * 1000 * 0.75 }] } });
    const c = F.cards(rec, acc, { row: rowsK, now: 1000 }), barrel = c.find(x => x.plainName === 'Testgun Barrel'), key = c.find(x => x.plainName === 'Test Key');
    const p = F.progress(barrel, 1000);
    return barrel.state === 'building' && Math.abs(p - 0.25) < 1e-9 && F.progress(barrel, barrel.doneAt + 5) === 1 && key.state === 'owned' && key.tab === 'Keys' &&
      F.view(c, { tab: 'Building' }).map(x => x.plainName).join() === 'Testgun Barrel' && c.find(x => x.plainName === 'Testgun').rushPlat === 0 &&
      F.cards(rec, acc, { row: rowsK, now: 1000 }).find(x => x.plainName === 'Test Key').rushPlat === 25;
  });

  T('relics: a tile per relic and refinement owned, eras, the collected and Radiant counts, sorts by owned, name and refinement', () => {
    const r = R.tiles(account(), { row, relicIds: ['/P/T1VoidProjectionV13Bronze', '/P/T1VoidProjectionV13Platinum', '/P/T0VoidProjectionW4Bronze', '/P/T4VoidProjectionI1Bronze'] });
    const owned = R.view(r.tiles, {}), meso = R.view(r.tiles, { era: 'Meso', sort: 'refinement' });
    return r.tiles.length === 3 && r.collected === 2 && r.radiant === 1 && r.total === 3 && owned[0].name === 'Lith W4 Relic' && owned[0].count === 40 &&
      meso.length === 2 && meso[0].refinement === 'Radiant' && R.view(r.tiles, { words: 'w4' }).length === 1 && R.eraOf('Requiem I Relic') === 'Requiem';
  });

  T('a relic\'s rewards by rarity with each refinement\'s chance, how many are owned and their Ducats; trace costs and the Void Trace cap', () => {
    const owned = id => (id === '/S/Blade' ? 1 : 0);
    const intact = R.rewards(row('/P/T1VoidProjectionV13Bronze'), 'Intact', { row, owned }), rad = R.rewards(row('/P/T1VoidProjectionV13Bronze'), 'Radiant', { row, owned });
    const rare = intact[intact.length - 1];
    return intact.map(x => x.rarity).join() === 'COMMON,COMMON,UNCOMMON,RARE' && rare.name === 'Test Prime Blade' && rare.chance === 2 && rare.owned === 1 && rare.ducats === 100 &&
      rad[rad.length - 1].chance === 10 && intact[0].chance === 25.33 && R.TRACES.Radiant === 100 && R.traceCap(10) === 600;
  });
  const S = window.PantheonScreens;
  T('Nightwave: the season (the world\'s tag first), its rank ladder with reached and next ranks, prestige ranks with 15 Cred each, the standing into the next rank', () => {
    const table = { TagA: { name: 'Test Mix', prestigeRanks: 150, rewards: [1, 2, 3].map(r => ({ rank: r, standing: r * 10000, reward: 'Reward ' + r })) }, TagB: { name: 'Old', rewards: [] } };
    const nw = { standing: [{ tag: 'TagB', season: 'Old', rank: 30, standing: 300000 }, { tag: 'TagA', season: 'Test Mix', rank: 4, standing: 41500 }] };
    const s = S.nightwaveSeason(nw, table, 'TagA'), l = S.nightwaveLadder(s, table);
    const p = l.tiers.filter(t => t.prestige);
    return s.name === 'Test Mix' && s.rank === 4 && l.tiers[0].claimed && l.tiers[2].claimed && p.length === 4 && p[0].claimed && !p[1].claimed && p[1].next && p[0].reward === 'Test Mix Cred x 15' &&
      l.into === 1500 && l.perRank === 10000 && S.nightwaveSeason(nw, table, null).tag === 'TagB' && S.nightwaveLadder(null, table) === null;
  });

  T('Helminth: abilities unlocked by subsuming (a Prime counts as its base), the Helminth\'s own always, and where each is infused; shard counts per colour, plain and Tauforged', () => {
    const g = S.helminthGrid([{ name: 'Roar', frame: 'Rhino' }, { name: 'Empower', frame: 'Helminth' }, { name: 'Eclipse', frame: 'Mirage' }], ['Rhino Prime'],
      [{ name: 'Test Frame', group: 'Warframes', helminth: { ability: 'Roar' } }, { name: 'Other', group: 'Primary', helminth: { ability: 'Eclipse' } }]);
    const roar = g.list.find(a => a.name === 'Roar'), ecl = g.list.find(a => a.name === 'Eclipse');
    const c = S.shardCounts([{ type: '/Lotus/Types/Gameplay/NarmerSorties/ArchonCrystalAmar', count: 3 }, { type: '/Lotus/Types/Gameplay/NarmerSorties/ArchonCrystalAmarMythic', count: 1 }], { Crimson: 'Amar', Amber: 'Nira' });
    return g.unlocked === 2 && g.total === 3 && roar.unlocked && roar.infusedIn.join() === 'Test Frame' && !ecl.unlocked && ecl.infusedIn.length === 0 &&
      c.length === 6 && c[0].colour === 'Crimson' && c[0].plain === 3 && c[0].tauforged === 1 && c[1].plain === 0 && c[2].id === null;
  });
})(window.PantheonTest);
