// Tests for the 1999 calendar (app/js/engine/calendar.js), over a made-up season in the world view's shape (as read
// from the live game info, 2026-12-04) and made-up account facts.
'use strict';

(function (T0) {
  const T = (name, fn) => T0('1999 calendar: ' + name, fn);
  const C = window.PantheonCalendar;
  const NOW = 1800000000000, DAY = 86400000;
  const CH = '/Lotus/Types/Challenges/Calendar1999/', UP = '/Lotus/Upgrades/Calendar/', RW = '/Lotus/StoreItems/Types/';
  const cal = { from: NOW - DAY, to: NOW + 2 * DAY, season: 'CST_SUMMER', year: 25, list: [
    { day: 185, events: [{ type: 'CET_CHALLENGE', item: CH + 'CalendarKillTechrotEnemiesWithAbilitiesEasy' }] },
    { day: 189, events: [{ type: 'CET_REWARD', item: RW + 'Boosters/AffinityBooster3DayStoreItem' }, { type: 'CET_REWARD', item: RW + 'Recipes/Components/OrokinCatalystBlueprint' }] },
    { day: 191, events: [] },
    { day: 199, events: [{ type: 'CET_CHALLENGE', item: CH + 'CalendarKillTechrotEnemiesEasy' }] },
    { day: 201, events: [{ type: 'CET_UPGRADE', item: UP + 'CompanionDamage' }, { type: 'CET_UPGRADE', item: UP + 'MeleeAttackSpeed' }, { type: 'CET_UPGRADE', item: UP + 'MadeUpOverride' }] },
    { day: 269, events: [{ type: 'CET_REWARD', item: RW + 'Recipes/Components/FormaBlueprint' }] }] };
  const names = { challenges: { CalendarKillTechrotEnemiesWithAbilitiesEasy: { name: 'Null and Void', task: 'Kill 100 Techrot with Abilities' }, CalendarKillTechrotEnemiesEasy: { name: 'Even the odds', task: 'Kill 1,250 Techrot' } },
    overrides: { CompanionDamage: { name: 'Got Your Back', effect: 'Specters and companions gain +250% damage.', member: 'Eleanor', kind: 'boost' }, MeleeAttackSpeed: { name: 'No Quarter', effect: '+25% Melee Attack Speed', member: 'Arthur', kind: 'boost' } },
    birthdays: { 191: 'Aoi' } };

  T('a day of the year 1999 is its date (185 = July 4, 269 = September 26); and back', () =>
    C.dateOf(185).month === 7 && C.dateOf(185).date === 4 && C.dateOf(269).month === 9 && C.dateOf(269).date === 26 && C.doyOf(7, 10) === 191 && C.longDate(1) === 'January 1, 1999');

  T('nothing done: today is the first event day, the days before it in July are grey, three months of weeks from Sunday', () => {
    const c = C.build(cal, { season: 'CST_SUMMER', year: 25, lastDay: -1, activated: [], upgrades: [], progress: { CalendarKillTechrotEnemiesWithAbilitiesEasy: 40 } }, names, NOW, { itemName: p => p.split('/').pop() });
    const july = c.months[0], cells = [].concat(...july.weeks);
    const byDate = d => cells.find(x => x && x.date === d);
    return c.season === 'Summer' && c.months.map(m => m.name).join() === 'July,August,September' && july.hasToday && july.weeks[0].slice(0, 4).every(x => x === null) &&
      byDate(1).state === 'before' && byDate(4).state === 'today' && byDate(5).state === 'open' && byDate(8).event === 1 && byDate(10).event === 2 &&
      c.todayLabel === 'July 4, 1999' && c.done === 0 && c.total === 6 && c.todos === 2 && c.current.index === 0 &&
      c.current.todo.name === 'Null and Void' && c.current.todo.target === 100 && c.current.todo.count === 0 && !c.current.todo.started && c.left === 2 * DAY;
  });

  T('a started To Do counts from the account; prizes, overrides (with their Hex member, taken or not) and the birthday are named; done days go grey', () => {
    const facts = { season: 'CST_SUMMER', year: 25, lastDay: 2, activated: [CH + 'CalendarKillTechrotEnemiesEasy'], upgrades: [UP + 'MeleeAttackSpeed'], progress: { CalendarKillTechrotEnemiesEasy: 300 } };
    const c = C.build(cal, facts, names, NOW, { itemName: p => p.split('/').pop(), isWanted: p => /Catalyst/.test(p) });
    const july = [].concat(...c.months[0].weeks), cell = d => july.find(x => x && x.date === d);
    const prize = c.days[1], bday = c.days[2], todo = c.days[3], ov = c.days[4];
    return c.done === 3 && c.todosDone === 1 && c.current === todo && todo.todo.count === 300 && todo.todo.target === 1250 && todo.todo.started && c.nextTodo === todo &&
      cell(4).state === 'past' && cell(18).state === 'today' && prize.done && prize.prizes.length === 2 && prize.prizes[1].wanted && !prize.prizes[0].wanted &&
      bday.kind === 'birthday' && bday.birthday === 'Aoi' && ov.kind === 'override' && ov.overrides[0].member === 'Eleanor' && !ov.overrides[0].taken && ov.overrides[1].taken &&
      ov.overrides[2].name === 'Made Up Override' && ov.overrides[2].member === '' && c.overridesTaken.length === 1 && c.perMember.Arthur === 1;
  });

  T('another season\'s progress is not counted; everything done finishes the season; no season, no calendar', () => {
    const other = C.build(cal, { season: 'CST_SPRING', year: 25, lastDay: 4 }, names, NOW, {});
    const all = C.build(cal, { season: 'CST_SUMMER', year: 25, lastDay: 5 }, names, NOW, {});
    return !other.known && !other.finished && other.done === 0 && other.current.index === 0 && all.current === null && all.nextTodo === null && all.done === 6 && all.finished &&
      C.build(null, null, names, NOW) === null && C.build({ list: [] }, null, names, NOW) === null;
  });

  // (seen in the running game, September 30, 1999 with all of Summer done)
  T('a finished season: its date is the last day of its last month, every day of every month is grey (none today), the next season is Autumn', () => {
    const all = C.build(cal, { season: 'CST_SUMMER', year: 25, lastDay: 5 }, names, NOW, {});
    const cells = [].concat(...all.months.map(m => [].concat(...m.weeks))).filter(Boolean);
    const sept = [].concat(...all.months[2].weeks).filter(Boolean);
    const part = C.build(cal, { season: 'CST_SUMMER', year: 25, lastDay: 4 }, names, NOW, {});
    return all.todayLabel === 'September 30, 1999' && all.months[2].hasToday && cells.every(x => x.state === 'past' || x.state === 'before') &&
      sept.find(x => x.date === 30).state === 'past' && all.next === 'Autumn' && !part.finished && part.todayLabel === 'September 26, 1999' &&
      C.build(Object.assign({}, cal, { season: 'CST_FALL' }), { season: 'CST_FALL', year: 25, lastDay: 5 }, names, NOW, {}).next === 'Winter';
  });
})(window.PantheonTest);
