// Tests for what is in stock now (app/js/engine/rotations.js), over a made-up world view, made-up news and a
// made-up wiki report.
'use strict';

(function (T) {
  const R = window.PantheonRotations, S = window.PantheonShops, O = window.PantheonOwned;
  const NOW = Date.UTC(2026, 10, 27, 15, 0, 0);   // Friday 27 November 2026; the week began Monday 23 November
  const DAY = 86400000;
  const NAMES = { '/Lotus/Weapons/PrismaSkana': 'Prisma Skana', '/Lotus/Types/Items/Primed/Flow': 'Primed Flow', '/Lotus/Powersuits/Mag/MagPrime': 'Mag Prime' };
  const name = id => NAMES[id] || null;

  T('Rotations: Acrithis\'s picks count only when players reported them this week', () => {
    const fresh = R.acrithis({ observedAt: Date.UTC(2026, 10, 24, 9), items: ['Kuva', 'Enigma Sense'] }, NOW), old = R.acrithis({ observedAt: Date.UTC(2026, 10, 20), items: ['Kuva'] }, NOW);
    return R.weekStart(NOW) === Date.UTC(2026, 10, 23) && fresh.picks.join() === 'Kuva,Enigma Sense' && old.stale === Date.UTC(2026, 10, 20) && !old.picks && R.acrithis(null, NOW) === null && R.acrithis({ items: [] }, NOW) === null;
  });

  T('Rotations: Baro\'s stock counts only while he is here; the names of what he brought are matched to the wares', () => {
    const here = R.build({ world: { trader: { from: NOW - DAY, to: NOW + DAY, node: 'Kronia Relay', items: ['/Lotus/StoreItems/Weapons/PrismaSkana', '/Lotus/StoreItems/Types/Items/Primed/Flow', '/Lotus/StoreItems/Unknown/Thing'] }, goals: [] }, name, now: NOW });
    const away = R.build({ world: { trader: { from: NOW + 5 * DAY, to: NOW + 7 * DAY, items: ['/Lotus/StoreItems/Weapons/PrismaSkana'] }, goals: [] }, name, now: NOW }), blind = R.build({ world: null, name, now: NOW });
    const ctx = rot => ({ rot, now: NOW }), ware = { name: 'Prisma Skana', rotation: 'baro' };
    return here.baro.active && here.baro.keys.has('prismaskana') && here.baro.keys.has('primedflow') && here.baro.keys.size === 2 && !away.baro.active && away.baro.keys.size === 0 && away.baro.arrive === NOW + 5 * DAY &&
      S.state(ware, ctx(here)) === 'now' && S.state({ name: 'Prisma Gorgon', rotation: 'baro' }, ctx(here)) === 'out' && S.state(ware, ctx(away)) === 'out' && S.state(ware, ctx(blind)) === 'unknown' && !blind.known && here.known &&
      S.state(ware, ctx(R.build({ world: { goals: [] }, name, now: NOW }))) === 'out';   // the game's list read, with no visit in it: he is away
  });

  T('Rotations: an operation runs while the game\'s event list says so, or while its announced start has passed; before that it is announced', () => {
    const goals = [{ text: 'InfestedPlains | PlagueStarDesc | SolNode1', from: NOW - DAY, to: NOW + 3 * DAY }, { text: 'Later | Thing', from: NOW + 2 * DAY, to: NOW + 9 * DAY }, { text: 'Over | Old', from: NOW - 9 * DAY, to: NOW - DAY }];
    const news = [
      { text: 'Operation: Belly of the Beast returns December 4!', posted: NOW - DAY, start: null, end: null, url: 'https://example.invalid/belly' },
      { text: 'Nights of Naberus is live now', posted: NOW - 2 * DAY, start: NOW - 2 * DAY, end: NOW + 5 * DAY, url: '' },
      { text: 'Eight Claw starts soon', posted: NOW - DAY, start: null, end: null, url: '' },
      { text: 'Old Fest came back on November 3', posted: NOW - 30 * DAY, start: null, end: null, url: '' }];
    const live = R.operationState('PlagueStar|InfestedPlains', goals, news, NOW), later = R.operationState('Later', goals, news, NOW), over = R.operationState('Over', goals, news, NOW);
    const belly = R.operationState('Belly of the Beast', goals, news, NOW), naberus = R.operationState('Naberus', goals, news, NOW), claw = R.operationState('Eight Claw', goals, news, NOW), fest = R.operationState('Old Fest', goals, news, NOW);
    // "returns December 4" posted 26 November: 4 December 2026, a week ahead: announced. "came back on November 3" has no word of coming: a plain headline counts as running.
    return live.state === 'live' && live.end === NOW + 3 * DAY && later.state === 'announced' && later.start === NOW + 2 * DAY && over.state === 'none' &&
      belly.state === 'announced' && belly.start === Date.UTC(2026, 11, 4) && !belly.approx && belly.url === 'https://example.invalid/belly' && naberus.state === 'live' && claw.state === 'announced' && claw.start === null &&
      fest.state === 'live' && R.operationState('', goals, news, NOW).state === 'none' && R.operationState('[', goals, news, NOW).state === 'none' && R.operationState('Nothing', goals, news, NOW).state === 'none';
  });

  T('Rotations: a date in a headline is read with its year on or after the post; "in December" is about', () => {
    const posted = Date.UTC(2026, 10, 26);
    const a = R.announcedDate('Coming November 30', posted), b = R.announcedDate('Returns 4th of January', posted), c = R.announcedDate('Coming in December', posted), d = R.announcedDate('Starts Feb 31', posted);
    return a.at === Date.UTC(2026, 10, 30) && !a.approx && b.at === Date.UTC(2027, 0, 4) && c.at === Date.UTC(2026, 11, 1) && c.approx && d === null && R.announcedDate('No date here', posted) === null;
  });

  T('Rotations: Varzia\'s wares are the game\'s own list, with what she always has apart and bundles owned only with every part', () => {
    const world = { vault: { to: NOW + 20 * DAY, wares: [{ item: '/Lotus/StoreItems/Powersuits/Mag/MagPrime', price: 3, regal: true, always: false }, { item: '/Lotus/Types/StoreItems/Packages/MPVArmorSet', price: 2, regal: true, always: false },
      { item: '/Lotus/StoreItems/Types/Game/Projections/T1VoidProjectionMagNovaVaultABronze', price: 1, regal: false, always: true }] } };
    const bundles = { storeIds: { '/Lotus/Types/StoreItems/Packages/MPVArmorSet': 'Verv Armor Set' }, bundles: { 'Verv Armor Set': ['/Lotus/Armor/VervA', '/Lotus/Armor/VervB'] } };
    const w = R.varziaWares(world, name, bundles), rot = R.build({ world, name, now: NOW });
    return w.length === 3 && w[0].name === 'Mag Prime' && w[0].currency === 'Regal Aya' && w[0].cost === 3 && w[0].rotation === 'varzia' && w[0].vendor === 'This rotation' && w[0].types[0] === '/Lotus/Powersuits/Mag/MagPrime' &&
      w[1].name === 'Verv Armor Set' && w[1].allTypes === true && w[1].types.length === 2 && w[2].currency === 'Aya' && w[2].vendor === 'Always here' && !w[2].rotation && /Projection/.test(w[2].name) &&
      rot.varziaUntil === NOW + 20 * DAY && R.varziaWares({}, name, bundles) === null && S.state(w[0], { rot, now: NOW }) === 'now' && S.state(w[2], { rot, now: NOW }) === 'perm';
  });

  T('Rotations: new syndicate items: a gain shows until marked seen; a first look and a count that dropped move the mark by themselves', () => {
    const rep = { factions: [
      { group: 'Relay syndicates', name: 'Red Veil', tag: 'RedVeil', items: [{ type: '/Lotus/Tags/VeilTag', name: 'Insignia', kind: 'Medallion', count: 7, each: 500 }], currencies: [] },
      { group: 'Hub factions', name: 'Ostrons', tag: 'Cetus', items: [{ type: '/Lotus/Fish/Mawfish', name: 'Mawfish (S)', kind: 'Fish', count: 4, each: 25 }, { type: '/Lotus/Fish/Mawfish', name: 'Mawfish (L)', kind: 'Fish', count: 2, each: 50 }],
        currencies: [{ name: 'credits', type: null, count: 5, noNotice: true }, { name: 'Stock', type: '/Lotus/Stock', count: 9 }] },
      { group: 'New', name: 'Possible new trade-ins', tag: 'NewTradeIns', items: [{ type: '/Lotus/Tags/NewTag', name: 'New Tag', kind: 'Item', count: 3, each: 0 }], currencies: [] }],
      flexible: [{ type: '/Lotus/Tags/Universal', name: 'Universal Medallion', count: 6, each: 1000, accepts: ['Red Veil'] }] };
    const entries = R.seenEntries(rep), first = R.compareSeen(entries, {});
    // First look: everything known starts from what you hold now; the game-update thing counts from zero.
    const later = R.compareSeen(entries, Object.assign({}, first.seen, { 'item|/Lotus/Tags/VeilTag': 4, 'fish|/Lotus/Fish/Mawfish|S': 9 }));
    return entries.length === 6 && entries.map(e => e.key).join() === 'item|/Lotus/Tags/VeilTag,fish|/Lotus/Fish/Mawfish|S,fish|/Lotus/Fish/Mawfish|L,cur|/Lotus/Stock,new|/Lotus/Tags/NewTag,item|/Lotus/Tags/Universal' &&
      first.changed && first.gains.length === 1 && first.gains[0].entry.key === 'new|/Lotus/Tags/NewTag' && first.gains[0].gain === 3 && first.seen['cur|/Lotus/Stock'] === 9 &&
      later.changed && later.seen['fish|/Lotus/Fish/Mawfish|S'] === 4 && later.gains.length === 2 && later.gains[0].entry.name === 'Insignia' && later.gains[0].before === 4 && later.gains[0].gain === 3 &&
      R.compareSeen(entries, Object.assign({}, later.seen, { 'item|/Lotus/Tags/VeilTag': 7, 'new|/Lotus/Tags/NewTag': 3 })).gains.length === 0 && R.compareSeen([], null).gains.length === 0;
  });
})(window.PantheonTest);
