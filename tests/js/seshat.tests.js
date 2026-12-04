// Tests for Seshat, the ledger (app/js/engine/seshat.js) over made-up recipes, a made-up account and a made-up history.
'use strict';

(function (T) {
  const S = window.PantheonSeshat, G = window.PantheonGoals;
  const ing = (id, n) => ({ ItemType: '/Lotus/Test/' + id, ItemCount: n });
  const recipes = [
    { uniqueName: '/Lotus/Test/FrameBlueprint', resultType: '/Lotus/Test/Frame', buildPrice: 25000, buildTime: 259200, skipBuildTimePrice: 50, consumeOnUse: true, num: 1,
      ingredients: [ing('HelmetComponent', 1), ing('Cell', 3), ing('Ferrite', 500)] },
    { uniqueName: '/Lotus/Test/HelmetBlueprint', resultType: '/Lotus/Test/HelmetComponent', buildPrice: 15000, buildTime: 43200, skipBuildTimePrice: 25, consumeOnUse: true, num: 1,
      ingredients: [ing('Ferrite', 1000)] },
    { uniqueName: '/Lotus/Test/GunBlueprint', resultType: '/Lotus/Test/Gun', buildPrice: 20000, buildTime: 86400, skipBuildTimePrice: 35, consumeOnUse: true, num: 1,
      ingredients: [ing('Ferrite', 800), ing('Cell', 1)] }
  ];
  const index = G.recipeIndex(recipes);
  const acct = (resources, blueprints, credits, gear) => ({ summary: { credits: credits || 0 },
    resources: Object.entries(resources || {}).map(([k, v]) => ({ type: '/Lotus/Test/' + k, count: v })),
    blueprints: Object.entries(blueprints || {}).map(([k, v]) => ({ type: '/Lotus/Test/' + k, count: v })),
    arsenal: (gear || []).map(k => ({ type: '/Lotus/Test/' + k })) });
  const goal = (item, count) => ({ id: 'g' + item, item: '/Lotus/Test/' + item, count: count || 1 });
  const P = id => '/Lotus/Test/' + id;

  T('seshat: costs put the goals side by side with what each takes, and total them; the longest goal is the time, not the sum', () => {
    const a = acct({ Ferrite: 2000, Cell: 3 }, { FrameBlueprint: 1, HelmetBlueprint: 1 }, 50000);
    const c = S.costs(G.plan([goal('Frame'), goal('Gun')], index, a));
    const frame = c.rows[0], gun = c.rows[1];
    return c.rows.length === 2 && frame.state === 'ready' && frame.credits === 40000 && frame.crafts === 2 && frame.seconds === 259200 + 43200 && frame.rushPlat === 75 && frame.missingKinds === 0 &&
      gun.state === 'short' && gun.credits === 20000 && gun.creditsShort === 10000 && gun.rushPlat === 35 && gun.missingKinds === 3 && gun.missingUnits === 1 + 300 + 1 &&
      c.totals.credits === 60000 && c.totals.creditsHeld === 50000 && c.totals.creditsShort === 10000 && c.totals.crafts === 3 && c.totals.seconds === 259200 + 43200 && c.totals.rushPlat === 110 &&
      c.totals.missingKinds === 3 && c.totals.missingUnits === 302;
  });
  T('seshat: costs leave out finished goals, and call a goal for something owned "have"', () => {
    const c = S.costs(G.plan([Object.assign(goal('Gun'), { done: true }), goal('Frame')], index, acct({}, {}, 0, ['Frame'])));
    const none = S.costs(null);
    return c.rows.length === 1 && c.rows[0].state === 'have' && c.rows[0].credits === 0 && c.totals.credits === 0 && none.rows.length === 0 && none.totals.credits === 0 && none.totals.seconds === 0;
  });
  T('seshat: earmarks say what each goal holds of what you own, in order, and what is left free', () => {
    const a = acct({ Ferrite: 2000, Cell: 5, Plastids: 40 }, { FrameBlueprint: 1, HelmetBlueprint: 1 }, 50000);
    const held = G.stockOf(a, index).counts;
    const e = S.earmarks(G.plan([goal('Frame'), goal('Gun')], index, a), held);
    const row = id => e.rows.find(r => r.id === P(id));
    const fer = row('Ferrite'), cell = row('Cell');
    return fer.held === 2000 && fer.reserved === 2000 && fer.free === 0 && fer.by.length === 2 && fer.by[0].goal.id === 'gFrame' && fer.by[0].count === 1500 && fer.by[1].goal.id === 'gGun' && fer.by[1].count === 500 &&
      cell.held === 5 && cell.reserved === 4 && cell.free === 1 && row('FrameBlueprint').reserved === 1 && row('FrameBlueprint').free === 0 && !row('Plastids') &&
      e.rows[0].free === 0 && e.rows[e.rows.length - 1].id === P('Cell') &&
      e.credits.held === 50000 && e.credits.reserved === 50000 && e.credits.free === 0 && e.credits.short === 10000 && e.credits.by.length === 2 && e.credits.by[0].count === 40000;
  });
  T('seshat: earmarks count an owned copy for a goal that wants a second one, and are empty without goals or an account', () => {
    const a = acct({}, {}, 900000, ['Gun']);
    const e = S.earmarks(G.plan([goal('Gun', 2)], index, a), G.stockOf(a, index).counts);
    const none = S.earmarks(G.plan([], index, a), G.stockOf(a, index).counts), bare = S.earmarks(G.plan([goal('Gun')], index, null), G.stockOf(null, index).counts);
    return e.rows.length === 1 && e.rows[0].id === P('Gun') && e.rows[0].held === 1 && e.rows[0].reserved === 1 && e.credits.reserved === 20000 && e.credits.free === 880000 && e.credits.short === 0 &&
      none.rows.length === 0 && none.credits.free === 900000 && bare.rows.length === 0 && bare.credits.held === 0 && bare.credits.short === 20000;
  });

  const DAY = 86400000, NOW = Date.UTC(2026, 10, 23, 12);
  const rec = (daysAgo, changes, extra) => Object.assign({ at: NOW - daysAgo * DAY + 5000, sourceTime: NOW - daysAgo * DAY, changes }, extra || {});
  const history = [
    rec(0.5, { 'cur:RegularCredits': [900000, 1000000], 'cur:FusionPoints': [5000, 4000], 'MiscItems|/Lotus/Test/Ferrite': [100, 600], 'Recipes|/Lotus/Test/GunBlueprint': [1, 0] }),
    rec(3, { 'cur:RegularCredits': [1000000, 900000], 'cur:PremiumCredits': [50, 20], 'cur:PremiumCreditsFree': [0, 10], 'MiscItems|/Lotus/Test/Ferrite': [400, 100], 'xp|abc': [0, 900], 'standing|CetusSyndicate': [0, 5000] }),
    rec(20, { 'cur:RegularCredits': [400000, 1000000], 'MiscItems|/Lotus/Test/Cell': [null, 7] }),
    rec(40, { 'cur:RegularCredits': [0, 400000], 'MiscItems|/Lotus/Test/Cell': [0, 99] }, { first: true })
  ];
  const SPANS = [{ id: 'day', name: 'Last 24 hours', ms: DAY }, { id: 'week', name: 'Last 7 days', ms: 7 * DAY }, { id: 'all', name: 'Everything recorded', ms: 0 }];

  T('seshat: flows add up what came in and went out per span, snapshot by snapshot, and never count the first import', () => {
    const f = S.flows(history, NOW, SPANS);
    const line = (span, id) => f.spans.find(s => s.id === span).lines.find(l => l.id === id);
    return f.records === 3 && f.since === NOW - 40 * DAY && f.spans[0].records === 1 && f.spans[1].records === 2 && f.spans[2].records === 3 &&
      line('day', 'credits').gained === 100000 && line('day', 'credits').spent === 0 && line('day', 'endo').spent === 1000 && line('day', 'endo').net === -1000 &&
      line('week', 'credits').gained === 100000 && line('week', 'credits').spent === 100000 && line('week', 'credits').net === 0 &&
      line('week', 'platinum').spent === 20 && line('week', 'platinum').gained === 0 &&
      line('all', 'credits').gained === 700000 && line('all', 'credits').net === 600000 && Math.abs(line('all', 'credits').perDay - 15000) < 1e-6 && Math.abs(f.spans[2].days - 40) < 1e-9 &&
      Math.abs(line('week', 'endo').perDay - (-1000 / 7)) < 1e-6;
  });
  T('seshat: a span is not credited with days before the history starts, and a pace needs half a day of record', () => {
    const young = [rec(0.2, { 'cur:RegularCredits': [0, 500] }), rec(0.3, { 'cur:RegularCredits': [0, 0] }, { first: true })];
    const older = [rec(1, { 'cur:RegularCredits': [0, 7000] }), rec(2, {}, { first: true })];
    const y = S.flows(young, NOW, SPANS).spans[1], o = S.flows(older, NOW, SPANS).spans[1], none = S.flows([], NOW, SPANS);
    return Math.abs(y.days - 0.3) < 1e-9 && y.lines[0].gained === 500 && y.lines[0].perDay === null && Math.abs(o.days - 2) < 1e-9 && o.lines[0].perDay === 3500 &&
      none.since === 0 && none.records === 0 && none.spans[2].days === 0 && none.spans[2].lines[0].perDay === null && S.flows(null, NOW, null).spans.length === 0;
  });
  T('seshat: movers list what was gained and used up most, by kind; experience and standing are left out', () => {
    const m = S.movers(history, NOW, 7 * DAY, 5), all = S.movers(history, NOW, 0, 1), std = S.movers(history, NOW, 7 * DAY, 5, ['standing']);
    return m.gained.length === 1 && m.gained[0].key === 'MiscItems|/Lotus/Test/Ferrite' && m.gained[0].amount === 500 && m.gained[0].kind === 'MiscItems' && m.gained[0].id === P('Ferrite') &&
      m.spent.length === 2 && m.spent[0].id === P('Ferrite') && m.spent[0].amount === 300 && m.spent[1].kind === 'Recipes' && m.spent[1].amount === 1 &&
      all.gained.length === 1 && all.gained[0].amount === 500 && std.gained.length === 1 && std.gained[0].id === 'CetusSyndicate' && std.gained[0].amount === 5000;
  });
  T('seshat: days to cover what is short at a measured pace; nothing when the pace is not known or not positive', () => {
    return S.daysToCover(10000, 4000) === 2.5 && S.daysToCover(10001, 4000) === 2.6 && S.daysToCover(0, 4000) === null && S.daysToCover(10000, 0) === null &&
      S.daysToCover(10000, -5) === null && S.daysToCover(10000, null) === null;
  });
  T('seshat: what could be sold is the Prime parts no goal claimed and no keep-rule names; a blueprint is named as traders name it; worth counts only priced rows', () => {
    const names = { '/p/barrel': 'Braton Prime Barrel', '/p/neuro': 'Rhino Prime Neuroptics', '/p/chassis': 'Rhino Prime Chassis Blueprint', '/p/volt': 'Volt Prime Systems', '/p/ferrite': 'Ferrite', '/p/odd': '/Lotus/Odd Prime' };
    const acct = { resources: [{ type: '/p/barrel', count: 3 }, { type: '/p/ferrite', count: 900 }, { type: '/p/odd', count: 2 }], blueprints: [{ type: '/p/neuro', count: 2 }, { type: '/p/chassis', count: 1 }, { type: '/p/volt', count: 1 }] };
    const rows = S.tradeParts(acct, id => names[id], new Map([['/p/barrel', 1], ['/p/volt', 1]]), ['rhino prime chassis blueprint']);
    const keptAll = S.tradeParts(acct, id => names[id], null, ['Rhino Prime', 'Braton Prime Barrel']);
    const w = S.tradeWorth(rows, { 'Braton Prime Barrel': { median: 4.5 }, 'Rhino Prime Neuroptics Blueprint': null });
    const w2 = S.tradeWorth(rows, { 'Rhino Prime Neuroptics Blueprint': { median: 10 } });
    return rows.map(r => r.name + ':' + r.free + '/' + r.count).join('|') === 'Braton Prime Barrel:2/3|Rhino Prime Neuroptics Blueprint:2/2'
      && keptAll.map(r => r.name).join() === 'Volt Prime Systems Blueprint' && S.tradeParts(null, null, null, null).length === 0
      && w.total === 9 && w.priced === 1 && w.unasked === 0 && w.rows[0].name === 'Braton Prime Barrel' && w.rows[1].asked && w.rows[1].each === null
      && w2.total === 20 && w2.unasked === 1 && w2.rows[0].worth === 20 && !w2.rows[1].asked;
  });
})(window.PantheonTest);

(function (T) {
  const S = window.PantheonSeshat;
  T('seshat: Ayatan treasures for Endo (wiki formula): Anasa 2,000 empty and 3,450 full, Kitha 3,000 full, Ayr 1,425 full; loose stars 50 and 100; a part-filled sculpture is a range; unknown names are listed', () => {
    const w = S.ayatanWorth([{ name: 'Ayatan Anasa Sculpture', count: 2, filled: 0 }, { name: 'Ayatan Kitha Sculpture', count: 1, filled: 5 }, { name: 'Ayatan Valana Sculpture', count: 1, filled: 1 },
      { name: 'Ayatan Amber Star', count: 3 }, { name: 'Ayatan Cyan Star', count: 2 }, { name: 'Ayatan Mystery Sculpture', count: 1, filled: 0 }, { name: 'Ayatan Sah Sculpture', count: 0, filled: 0 }]);
    const val = w.rows.find(r => /Valana/.test(r.name));
    return S.ayatanEndo('Anasa', 0, 0) === 2000 && S.ayatanEndo('Anasa', 2, 2) === 3450 && S.ayatanEndo('Kitha', 4, 1) === 3000 && S.ayatanEndo('Ayr', 3, 0) === 1425 && S.ayatanEndo('Orta', 3, 1) === 2700
      && S.ayatanEndo('Nothing', 1, 1) === null && S.ayatanKind('Ayatan Zambuka Sculpture') === 'Zambuka'
      && val.low === Math.round((325 + 50) * (1 + 2 / 3)) && val.high === Math.round((325 + 100) * (1 + 2 / 3))
      && w.rows.length === 5 && w.unknown.join() === 'Ayatan Mystery Sculpture' && w.low === 4000 + 3000 + val.low + 300 + 100 && w.high === 4000 + 3000 + val.high + 400;
  });
})(window.PantheonTest);