// Tests for the Helminth's feeding detection and appetite (app/js/engine/helminthfeed.js, s57), over a made-up feed
// table and made-up feeding-log records in the helper's feedings.json shape.
'use strict';

(function (T0) {
  const T = (name, fn) => T0('Helminth feeding: ' + name, fn);
  const H = window.PantheonHelminthFeed, S = window.PantheonScreens;
  const table = { appetite: { liked: 30, neutral: 15, disliked: 3, cap: 100 }, secretions: {
    Oxides: [{ name: 'Ferrite', amount: 20000 }, { name: 'Rubedo', amount: 1000 }],
    Biotics: [{ name: 'Ganglion', amount: 50, double: true }, { name: 'Hollvanian Pitchweave Fragment', amount: 700 }],
    Bile: [{ name: 'Ticor Plate', amount: 5000 }] }, sentient: [{ name: 'Cetus Wisp', amount: 5 }] };
  const OX = 'helminth|/Lotus/Types/Items/InfestedFoundry/HelminthOxides', BIO = 'helminth|/Lotus/Types/Items/InfestedFoundry/HelminthBiotics', BILE = 'helminth|/Lotus/Types/Items/InfestedFoundry/HelminthBile';
  const FE = 'MiscItems|/Lotus/Types/Items/MiscItems/Ferrite', RU = 'MiscItems|/Lotus/Types/Items/MiscItems/Rubedo', HO = 'MiscItems|/Lotus/Types/Items/MiscItems/Hollvanian', TI = 'MiscItems|/Lotus/Types/Items/MiscItems/TicorPlate', WI = 'MiscItems|/Lotus/Types/Items/MiscItems/CetusWisp';
  const names = { Ferrite: 'Ferrite', Rubedo: 'Rubedo', Hollvanian: 'Hollvanian Pitchweave Fragment', TicorPlate: 'Ticor Plate', CetusWisp: 'Cetus Wisp' };
  const ctx = extra => Object.assign({ table, nameOf: t => names[String(t).split('/').pop()] || String(t).split('/').pop() }, extra || {});
  const HOUR = 3600000, DAY = 86400000;

  T('a resource that fell by whole feeds while its secretion rose is a feeding, and the share each feed gave is measured', () => {
    // 20,000 Ferrite, Oxides 40% to 70%; 700 Hollvanian, Biotics 40% to 70%
    const f = H.detect([{ at: 1000, known: true, changes: { [OX]: [400, 700], [FE]: [250000, 230000], [BIO]: [400, 700], [HO]: [5000, 4300] } }], ctx());
    const fe = f.feedings.find(x => x.resource === 'Ferrite'), ho = f.feedings.find(x => x.resource === 'Hollvanian Pitchweave Fragment');
    return f.feedings.length === 2 && fe.secretion === 'Oxides' && fe.feeds === 1 && fe.share === 30 && ho.secretion === 'Biotics' && ho.share === 30 && f.excluded.length === 0;
  });
  T('a fall that is not whole feeds, or whose secretion did not move enough, is not a feeding', () => {
    const f = H.detect([{ at: 1, known: true, changes: { [OX]: [100, 200], [FE]: [100000, 80000], [RU]: [5000, 4321] } }], ctx());
    // Ferrite: one feed gives at least 3%, but Oxides rose 1% -> not a feeding
    const g = H.detect([{ at: 1, known: true, changes: { [OX]: [100, 101], [FE]: [100000, 80000] } }], ctx());
    return f.feedings.length === 1 && f.feedings[0].resource === 'Ferrite' && f.feedings[0].share === 1 * 10 / 1 &&
      f.excluded.some(x => x.resource === 'Rubedo' && /whole number/.test(x.reason)) &&
      g.feedings.length === 0 && g.excluded.some(x => x.resource === 'Ferrite' && /does not agree/.test(x.reason));
  });
  T('what the foundry builds started used is taken off first', () => {
    const recipes = new Map([['/Lotus/Types/Recipes/TestBP', [{ ItemType: '/Lotus/Types/Items/MiscItems/Ferrite', ItemCount: 1500 }]]]);
    const f = H.detect([{ at: 1, known: true, changes: { [OX]: [100, 400], [FE]: [100000, 78500], 'pending|/Lotus/Types/Recipes/TestBP': [0, 1] } }], ctx({ recipes }));
    // without the foundry, 21,500 is no whole number of feeds
    const g = H.detect([{ at: 1, known: true, changes: { [OX]: [100, 400], [FE]: [100000, 78500] } }], ctx());
    return f.feedings.length === 1 && f.feedings[0].feeds === 1 && f.feedings[0].share === 30 && g.feedings.length === 0 && g.unexplained.length === 1;
  });
  T('what a vendor purchase cost in the same window is taken off first', () => {
    const wares = [{ cost: 500, currency: 'Rubedo', ids: ['/Lotus/Upgrades/Mods/TestMod'] }];
    const f = H.detect([{ at: 1, known: true, changes: { [OX]: [100, 400], [RU]: [9000, 7500], 'RawUpgrades|/Lotus/Upgrades/Mods/TestMod': [0, 1] } }], ctx({ wares }));
    return f.feedings.length === 1 && f.feedings[0].resource === 'Rubedo' && f.feedings[0].feeds === 1;
  });
  T('a shard taken out in the same window is counted as spent (15%, 30% Tauforged); an infusion or invigoration leaves only a lower bound', () => {
    // Oxides 50% -> 65%: one Ferrite feed of 30% less a plain Crimson shard taken out (15%)
    const a = H.detect([{ at: 1, known: true, changes: { [OX]: [500, 650], [FE]: [100000, 80000], 'shard|/Test/Frame|ACC_RED': [1, 0] } }], ctx());
    // Bile 50% -> 50%: a Ticor feed of 30% less a Tauforged Amber (30%)
    const b = H.detect([{ at: 1, known: true, changes: { [BILE]: [500, 500], [TI]: [9000, 4000], 'shard|/Test/Frame|ACC_YELLOW_MYTHIC': [1, 0] } }], ctx());
    // an invigoration spent an unknown share: Oxides fell, but Ferrite went by one feed -> fed, share unknown
    const c = H.detect([{ at: 1, known: true, changes: { [OX]: [800, 700], [FE]: [100000, 80000], 'helminth|InvigorationsApplied': [3, 4] } }], ctx());
    return a.feedings.length === 1 && a.feedings[0].share === 30 && b.feedings.length === 1 && b.feedings[0].share === 30 &&
      c.feedings.length === 1 && c.feedings[0].share === null;
  });
  T('a record from before the shard and infusion keys were kept gives only a lower bound', () => {
    // Biotics 40% -> 55%: one feed of 30% and an Emerald shard taken out (15%) the record cannot see
    const f = H.detect([{ at: 1, known: false, changes: { [BIO]: [400, 550], [HO]: [5000, 4300] } }], ctx());
    return f.feedings.length === 1 && f.feedings[0].share === null && f.feedings[0].low === 15;
  });
  T('a secretion that reached 100% gives only a lower bound; doubles count twice', () => {
    const f = H.detect([{ at: 1, known: true, changes: { [BIO]: [700, 1000], 'MiscItems|/Lotus/Types/Items/MiscItems/Ganglion': [500, 450] } }], ctx({ nameOf: t => String(t).split('/').pop() }));
    return f.feedings.length === 1 && f.feedings[0].weight === 2 && f.feedings[0].share === null && f.feedings[0].low === 15;
  });
  T('appetite: wanted until fed, a step lower per feed, a step back up when each 24-hour timer runs out; a Sentient feed lifts the least wanted', () => {
    const t0 = 10 * DAY;
    const found = H.detect([{ at: t0, known: true, changes: { [OX]: [100, 400], [FE]: [100000, 80000] } }], ctx());
    const just = H.appetite(found, t0 + HOUR).get('ferrite'), almost = H.appetite(found, t0 + DAY - 1).get('ferrite'), day = H.appetite(found, t0 + DAY).get('ferrite');
    // fed twice (a measured average of 22.5%, the first at 30%): two steps down, to red; a step up after 24 hours, green after 48
    const twice = H.detect([{ at: t0, known: true, changes: { [OX]: [100, 550], [FE]: [100000, 60000] } }], ctx());
    const low = H.appetite(twice, t0).get('ferrite'), mid = H.appetite(twice, t0 + DAY + HOUR).get('ferrite'), back = H.appetite(twice, t0 + 2 * DAY).get('ferrite');
    // a Cetus Wisp feed lifts Ferrite from red a step, to no arrow, and its timer starts again
    const lifted = H.appetite({ feedings: twice.feedings, sentient: [{ at: t0 + HOUR, key: 'cetuswisp', feeds: 1 }] }, t0 + 2 * HOUR).get('ferrite');
    return just.state === 'neutral' && just.share === 15 && just.upAt === t0 + DAY && almost.state === 'neutral' && day === undefined &&
      twice.feedings[0].feeds === 2 && twice.feedings[0].share === 22.5 && low.state === 'disliked' && low.share === 3 && low.upAt === t0 + DAY &&
      mid.state === 'neutral' && mid.upAt === t0 + 2 * DAY && back === undefined &&
      lifted.state === 'neutral' && lifted.upAt === t0 + HOUR + DAY && H.appetite(found, t0).get('rubedo') === undefined;
  });
  T('the planner ranks by deduced appetite but still counts each feed at its most', () => {
    const owned = new Map([['ferrite', 100000], ['rubedo', 9000]]);
    const want = new Map([['ferrite', { share: 15, state: 'neutral', how: 'deduced' }]]);
    const p = S.feedPlan(table, owned, [{ name: 'Oxides', percent: 10 }], want).find(x => x.secretion === 'Oxides');
    return p.pick.name === 'Rubedo' && p.feeds === 3 && p.options.find(o => o.name === 'Ferrite').gain === 30 && p.options.find(o => o.name === 'Ferrite').how === 'deduced';
  });
})(window.PantheonTest);
