// Tests for Omoikane, counsel about the goals (app/js/engine/omoikane.js) over made-up recipes and accounts.
'use strict';

(function (T) {
  const O = window.PantheonOmoikane, G = window.PantheonGoals;
  const ing = (id, n) => ({ ItemType: '/Lotus/Test/' + id, ItemCount: n });
  const recipes = [
    { uniqueName: '/Lotus/Test/FrameBlueprint', resultType: '/Lotus/Test/Frame', buildPrice: 25000, buildTime: 259200, skipBuildTimePrice: 50, consumeOnUse: true, num: 1,
      ingredients: [ing('HelmetComponent', 1), ing('Cell', 3)] },
    { uniqueName: '/Lotus/Test/HelmetBlueprint', resultType: '/Lotus/Test/HelmetComponent', buildPrice: 15000, buildTime: 43200, skipBuildTimePrice: 25, consumeOnUse: true, num: 1,
      ingredients: [ing('Ferrite', 1000)] },
    { uniqueName: '/Lotus/Test/GunBlueprint', resultType: '/Lotus/Test/Gun', buildPrice: 20000, buildTime: 86400, skipBuildTimePrice: 35, consumeOnUse: true, num: 1,
      ingredients: [ing('Ferrite', 800), ing('Cell', 1)] },
    { uniqueName: '/Lotus/Test/BladeBlueprint', resultType: '/Lotus/Test/Blade', buildPrice: 5000, buildTime: 3600, skipBuildTimePrice: 5, consumeOnUse: true, num: 1,
      ingredients: [ing('Ferrite', 100)] }
  ];
  const index = G.recipeIndex(recipes);
  const acct = (resources, blueprints, credits, gear, mr) => ({ summary: { credits: credits || 0, mr: mr == null ? 30 : mr, standing: [{ name: 'Test Shop', rank: 3, standing: 9000 }] },
    resources: Object.entries(resources || {}).map(([k, v]) => ({ type: '/Lotus/Test/' + k, name: k, count: v })),
    blueprints: Object.entries(blueprints || {}).map(([k, v]) => ({ type: '/Lotus/Test/' + k, count: v })),
    arsenal: (gear || []).map(k => ({ type: '/Lotus/Test/' + k })) });
  const goal = (item, count) => ({ id: 'g' + item.toLowerCase() + 'aaaa', item: '/Lotus/Test/' + item, count: count || 1 });
  const name = id => String(id).split('/').pop();
  const row = (c, item) => c.rows.find(r => r.goal.item === '/Lotus/Test/' + item);
  const kinds = c => c.advice.map(a => a.kind).join(',');

  T('omoikane: a goal that can be built is said first; one that is owned is to be marked finished; one in the Foundry waits', () => {
    const a = acct({ Ferrite: 100 }, { BladeBlueprint: 1 }, 50000, ['Gun']);
    const c = O.counsel([goal('Gun'), goal('Blade')], index, a, { name });
    return row(c, 'Gun').stage === 'have' && row(c, 'Blade').stage === 'ready' && kinds(c) === 'have,ready' && c.advice[0].title === 'Mark Gun finished' &&
      c.advice[1].title === 'Build Blade now' && /the build takes 1 hour/.test(c.advice[1].why) && row(c, 'Gun').rank === 1 && row(c, 'Blade').rank === 2 && c.order.changed === false;
  });
  T('omoikane: a goal held back only by the order is found, and the suggested order lets more be built now', () => {
    // The Gun comes first and takes the Ferrite and the Cell; the Blade alone would be ready.
    const a = acct({ Ferrite: 850, Cell: 1 }, { BladeBlueprint: 1 }, 50000);
    const c = O.counsel([goal('Gun'), goal('Blade')], index, a, { name });
    return row(c, 'Blade').stage === 'order' && row(c, 'Gun').stage === 'gather' && c.advice[0].kind === 'order' && /could be built now if it came first/.test(c.advice[0].title) &&
      c.order.changed === true && c.order.ids[0] === goal('Blade').id && c.order.readyNow === 0 && c.order.readyThen === 1 && row(c, 'Blade').rank === 1;
  });
  T('omoikane: the order is left alone when changing it builds nothing more', () => {
    const a = acct({ Ferrite: 50 }, {}, 0);
    const c = O.counsel([goal('Gun'), goal('Blade')], index, a, { name });
    return c.order.changed === false && c.order.readyNow === 0 && c.order.readyThen === 0 && c.advice.some(x => x.kind === 'closest');
  });
  T('omoikane: parts that can be started are named; credits alone, and a mastery rank, are said for what they are', () => {
    const parts = O.counsel([goal('Frame')], index, acct({ Ferrite: 1000 }, { HelmetBlueprint: 1 }, 90000), { name });
    const poor = O.counsel([goal('Blade')], index, acct({ Ferrite: 100 }, { BladeBlueprint: 1 }, 1000), { name, creditsPerDay: 2000 });
    const low = O.counsel([goal('Blade')], index, acct({ Ferrite: 100 }, { BladeBlueprint: 1 }, 9000, [], 2), { name, masteryOf: () => 8 });
    const p = parts.advice.find(x => x.kind === 'parts'), cr = poor.advice.find(x => x.kind === 'credits'), m = low.advice.find(x => x.kind === 'mastery');
    return row(parts, 'Frame').stage === 'parts' && p.title === 'Start a part of Frame: HelmetComponent' && /still needs 2 other things/.test(p.why) &&
      row(poor, 'Blade').stage === 'credits' && cr.title === 'Blade needs 4,000 more credits' && /about 2 days at your pace/.test(cr.why) &&
      row(low, 'Blade').stage === 'mastery' && m.title === 'Blade needs mastery rank 8' && /You are rank 2/.test(m.why) && !low.advice.some(x => x.kind === 'ready');
  });
  T('omoikane: a missing thing that is sold for what you hold is offered; one you cannot pay for, or lack the rank for, is not', () => {
    const offer = (cost, rank) => [{ shop: 'Test Shop', vendor: '', name: 'x', cost, currency: 'standing', rank: rank || 0, rankTitle: '', when: '', note: '', set: false, mastery: 0 }];
    const a = acct({ Ferrite: 100 }, {}, 9000);
    const can = O.counsel([goal('Blade')], index, a, { name, offers: id => (/BladeBlueprint/.test(id) ? offer(5000) : []) });
    const dear = O.counsel([goal('Blade')], index, a, { name, offers: id => (/BladeBlueprint/.test(id) ? offer(50000) : []) });
    const rank = O.counsel([goal('Blade')], index, a, { name, offers: id => (/BladeBlueprint/.test(id) ? offer(5000, 5) : []) });
    const b = can.advice.find(x => x.kind === 'buy');
    const cash = cost => [{ shop: 'the Market', vendor: '', name: 'x', cost, currency: 'credits', rank: 0, rankTitle: '', when: '', note: '', set: false, mastery: 0 }];
    const tight = O.counsel([goal('Blade')], index, a, { name, offers: id => (/BladeBlueprint/.test(id) ? cash(6000) : []) }).advice.find(x => x.kind === 'buy');
    const loose = O.counsel([goal('Blade')], index, a, { name, offers: id => (/BladeBlueprint/.test(id) ? cash(3000) : []) }).advice.find(x => x.kind === 'buy');
    return b && b.title === 'Buy BladeBlueprint for Blade' && /Test Shop\) for 5,000 standing/.test(b.why) && row(can, 'Blade').buy.length === 1 &&
      !dear.advice.some(x => x.kind === 'buy') && !rank.advice.some(x => x.kind === 'buy') &&
      /want those credits too/.test(tight.why) && !/want those credits too/.test(loose.why) && /3,000 credits, which you hold\. It may also drop\.$/.test(loose.why);
  });
  T('omoikane: what the world offers is passed on, the closest of the rest is named, and no goals means no counsel', () => {
    const c = O.counsel([goal('Gun'), goal('Frame')], index, acct({}, {}, 0), { name, found: [{ text: 'Varzia sells Gun', to: 5 }, { text: '' }] });
    const none = O.counsel([], index, null, { name }), done = O.counsel([Object.assign(goal('Gun'), { done: true })], index, null, { name });
    const w = c.advice.find(x => x.kind === 'world'), cl = c.advice.find(x => x.kind === 'closest');
    return c.advice.filter(x => x.kind === 'world').length === 1 && w.title === 'Varzia sells Gun' && /it ends/.test(w.why) && w.goal === null &&
      cl.title === 'Closest of the rest: Gun, 3 things to get' && /GunBlueprint/.test(cl.why) && c.advice.indexOf(w) < c.advice.indexOf(cl) &&
      none.rows.length === 0 && none.advice.length === 0 && none.order.ids.length === 0 && done.rows.length === 0;
  });

  // ---------- The upgrade ladder ----------
  // A made-up weapon: damage = 100 x (1 + damage mods) x (1 + multishot mods). Each mod adds `per` for every rank + 1.
  const mod = (name, rarity, ranks, stat, per) => ({ uniqueName: '/Lotus/Test/' + name, name, rarity, levelStats: new Array(ranks + 1).fill({}), stat, per });
  const evaluate = b => {
    let dmg = 0, multi = 0;
    for (const s of (b.mods || []).concat([b.exilus])) { if (!s || !s.mod) continue; const v = s.mod.per * (s.rank + 1); if (s.mod.stat === 'damage') dmg += v; else if (s.mod.stat === 'multi') multi += v; }
    return { dps: 100 * (1 + dmg) * (1 + multi) };
  };
  const Dmg = mod('Damage', 'RARE', 10, 'damage', 0.15), Multi = mod('Multi', 'RARE', 5, 'multi', 0.15), Zoom = mod('Zoom', 'COMMON', 3, 'zoom', 1), Cheap = mod('Cheap', 'COMMON', 3, 'damage', 0.05);
  const slot = (m, rank) => ({ mod: m, rank });

  T('omoikane: ranking a mod costs 10 Endo times its rarity, doubling each rank, and 48.3 credits an Endo', () => {
    const rare = O.rankCost('RARE', 0, 10), primed = O.rankCost('LEGENDARY', 0, 10), one = O.rankCost('COMMON', 3, 4), part = O.rankCost('Uncommon', 2, 5);
    return rare.endo === 30690 && primed.endo === 40920 && primed.credits === 1976436 && one.endo === 80 && part.endo === 20 * (32 - 4) &&
      O.rankCost('RARE', 5, 5) === null && O.rankCost('', 0, 1) === null && O.rankCost('MYTHIC', 0, 1) === null && O.topRank(Dmg) === 10 && O.topRank({ fusionLimit: 5 }) === 5 && O.topRank(null) === 0;
  });
  T('omoikane: the ladder takes the rank that gains most per Endo first, joins ranks on one mod, and adds up the cost', () => {
    const l = O.ladder({ mods: [slot(Dmg, 8), slot(Cheap, 0), null, slot(Multi, 5)], exilus: null }, evaluate, { endoHeld: 100 });
    const first = l.lines[0], last = l.lines[l.lines.length - 1];
    const maxed = evaluate({ mods: [slot(Dmg, 10), slot(Cheap, 3), null, slot(Multi, 5)] }).dps;
    return Math.abs(l.base - evaluate({ mods: [slot(Dmg, 8), slot(Cheap, 0), null, slot(Multi, 5)] }).dps) < 1e-9 && first.mod === Cheap && first.from === 0 && first.to === 3 && first.endo === 70 &&
      first.credits === 3381 && first.affordable === true && last.mod === Dmg && last.from === 8 && last.to === 10 && last.endo === 30 * (1024 - 256) && last.affordable === false &&
      l.lines.length === 2 && Math.abs(l.final - maxed) < 1e-6 && Math.abs(last.totalGain - (maxed / l.base - 1)) < 1e-9 && last.totalEndo === 70 + 23040 && l.flat.length === 0 && l.skipped.length === 0 &&
      Math.abs(first.gain - (evaluate({ mods: [slot(Dmg, 8), slot(Cheap, 3), null, slot(Multi, 5)] }).dps / l.base - 1)) < 1e-9;
  });
  T('omoikane: a rank-up that changes nothing counted is listed apart; a riven, a mod of unknown rarity and a full build are left out', () => {
    const riven = { uniqueName: '/Lotus/Upgrades/Mods/Randomized/LotusRifleRandomModRare', name: 'Riven', levelStats: new Array(9).fill({}), stat: 'damage', per: 0.1 };
    const odd = mod('Odd', '', 5, 'damage', 0.1);
    const l = O.ladder({ mods: [slot(Zoom, 1), slot(riven, 0), slot(odd, 0), slot(Dmg, 10)], exilus: slot(Zoom, 3) }, evaluate);
    const none = O.ladder({ mods: [], exilus: null }, () => ({ dps: 0 }));
    return l.lines.length === 0 && l.flat.length === 1 && l.flat[0].mod === Zoom && l.flat[0].from === 1 && l.flat[0].top === 3 && l.flat[0].endo === 10 * (8 - 2) &&
      l.skipped.length === 2 && /riven/.test(l.skipped[0].why) && /rarity/.test(l.skipped[1].why) && l.final === l.base && none.lines.length === 0 && none.base === 0;
  });
  T('omoikane: with a capacity, a rank that does not fit is never taken and is listed as blocked with what it lacks', () => {
    // Capacity 20; every mod drains its rank + 1.
    const room = b => 20 - (b.mods || []).concat([b.exilus]).reduce((n, s) => n + (s && s.mod ? s.rank + 1 : 0), 0);
    const start = { mods: [slot(Dmg, 8), slot(Cheap, 0), slot(Zoom, 0)], exilus: null };   // drains 9 + 1 + 1 = 11, 9 left
    const l = O.ladder(start, evaluate, { room }), free = O.ladder(start, evaluate);
    const taken = l.lines.reduce((n, x) => n + (x.to - x.from), 0);
    const tight = O.ladder({ mods: [slot(Dmg, 8), slot(Cheap, 0)], exilus: null }, evaluate, { room: b => 12 - b.mods.reduce((n, s) => n + s.rank + 1, 0) });
    const over = O.ladder({ mods: [slot(Dmg, 8)], exilus: null }, evaluate, { room: () => -3 });
    return l.capacity.start === 9 && l.capacity.end === 4 && taken === 5 && l.blocked.length === 0 && l.flat.length === 1 && l.flat[0].mod === Zoom &&
      free.capacity.start === null && free.capacity.end === null && free.blocked.length === 0 &&
      tight.capacity.start === 2 && tight.capacity.end === 0 && tight.lines.reduce((n, x) => n + (x.to - x.from), 0) === 2 && tight.lines[0].mod === Cheap && tight.lines[0].to === 2 &&
      tight.blocked.length === 2 && tight.blocked[0].mod === Dmg && tight.blocked[0].short === 1 && tight.blocked[0].gain > tight.blocked[1].gain && tight.blocked[1].mod === Cheap &&
      over.lines.length === 0 && over.capacity.start === -3 && over.blocked.length === 1 && over.blocked[0].short === 3;
  });
  T('omoikane: the ladder reaches the Exilus slot, never changes the build it was given, and stops at maxSteps', () => {
    const b = { mods: [slot(Dmg, 0)], exilus: slot(Cheap, 1) };
    const l = O.ladder(b, evaluate, { maxSteps: 3 });
    const steps = l.lines.reduce((n, x) => n + (x.to - x.from), 0);
    return b.mods[0].rank === 0 && b.exilus.rank === 1 && steps === 3 && l.lines.some(x => x.slot === 'exilus') && l.lines.every(x => x.affordable === null) && l.final > l.base;
  });
})(window.PantheonTest);

(function (T) {
  const O = window.PantheonOmoikane;
  T('omoikane: builds side by side: the highest damage and the lowest time are marked; a tie marks both; with one value, or all equal, nothing is marked; a build with no value shows none', () => {
    const cols = [{ label: 'A', values: { dps: 100, ttk: 4, crit: 0.5, only: 3 } }, { label: 'B', values: { dps: 250, ttk: 9, crit: 0.5, only: null } }, { label: 'C', values: { dps: 250, ttk: null, crit: 0.5 } }];
    const r = O.compare(cols, [{ key: 'dps', label: 'Damage', better: 'high' }, { key: 'ttk', label: 'Time', better: 'low' }, { key: 'crit', label: 'Crit', better: 'high' }, { key: 'only', label: 'Only', better: 'high' }]);
    return r.length === 4 && r[0].best.join() === '1,2' && r[1].best.join() === '0' && r[1].values[2] === null && r[2].best.length === 0 && r[3].best.length === 0 && r[3].values.join() === '3,,' && O.compare([], []).length === 0;
  });
})(window.PantheonTest);
