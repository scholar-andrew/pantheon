// Pantheon engine: the 1999 calendar (PantheonCalendar, s57; the owner: "track 1999 calendar progress ... in the style
// the game has it"). Pure: no page, no clock of its own.
//
// What it reads:
//   cal: the helper's world view `calendar` (Pantheon.Kairos.psm1): { from, to, season: 'CST_SUMMER', year, list: [{ day,
//        events: [{ type: CET_CHALLENGE | CET_REWARD | CET_UPGRADE, item: path }] }] }. `day` is the day of the year 1999
//        (185 = July 4); a day with no events is a Hex member's birthday.
//   facts: the account's calendar facts (PantheonAccount kairosFacts().calendar): { season, year, lastDay,
//        lastChallengeDay, activated: [paths], upgrades: [paths], progress: { CalendarKill...: count } }. lastDay is an
//        index into cal.list: the days done (-1: none).
//   names: app/data/wiki/calendar.json's data: { challenges, overrides, birthdays } (tools/data/update_calendar_table.py).
// As in the game (seen in the running game, s57): the calendar's date is the next day not done; every day before it
// is grey, the days of the month before the season's first event too; a To Do's count shows 0 until it is started.
'use strict';

(function (global) {
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SEASONS = { CST_WINTER: { name: 'Winter', months: [1, 2, 3] }, CST_SPRING: { name: 'Spring', months: [4, 5, 6] },
    CST_SUMMER: { name: 'Summer', months: [7, 8, 9] }, CST_FALL: { name: 'Autumn', months: [10, 11, 12] }, CST_AUTUMN: { name: 'Autumn', months: [10, 11, 12] } };
  const NEXT = { Winter: 'Spring', Spring: 'Summer', Summer: 'Autumn', Autumn: 'Winter' };
  const KIND = { CET_CHALLENGE: 'todo', CET_REWARD: 'prize', CET_UPGRADE: 'override' };

  function tail(path) { return String(path || '').split('/').pop(); }
  function words(code) { return String(code || '').replace(/^Calendar/, '').replace(/(Easy|Medium|Hard)$/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim(); }
  // A day of the year 1999 -> { month: 1-12, date: 1-31 }; and back.
  function dateOf(doy) { const d = new Date(Date.UTC(1999, 0, doy)); return { month: d.getUTCMonth() + 1, date: d.getUTCDate() }; }
  function doyOf(month, date) { return Math.round((Date.UTC(1999, month - 1, date) - Date.UTC(1999, 0, 0)) / 86400000); }
  function longDate(doy) { const d = dateOf(doy); return MONTH_NAMES[d.month - 1] + ' ' + d.date + ', 1999'; }

  // A To Do task's name and words, its target (the first number in the game's words) and its count so far.
  function todo(path, names, facts, current) {
    const t = tail(path), n = names && names.challenges && names.challenges[t];
    const task = n ? n.task : words(t);
    const m = /(\d[\d,]*)/.exec(task);
    const target = m ? Number(m[1].replace(/,/g, '')) : null;
    const started = !!(facts && (facts.activated || []).some(a => tail(a) === t));
    const count = current ? (started && facts.progress && facts.progress[t] != null ? Number(facts.progress[t]) : 0) : null;
    return { path, code: t, name: n ? n.name : words(t), task, target, count, started };
  }
  function override(path, names, facts) {
    const t = tail(path), n = names && names.overrides && names.overrides[t];
    const taken = !!(facts && (facts.upgrades || []).some(u => tail(u) === t));
    return { path, code: t, name: n ? n.name : words(t), effect: n ? n.effect : '', member: n && n.member ? n.member : '', kind: n && n.kind ? n.kind : '', taken };
  }

  // The season as the game's calendar shows it. opts: { itemName(path), isWanted(path) }. null without a season.
  function build(cal, facts, names, now, opts) {
    const o = opts || {};
    if (!cal || !Array.isArray(cal.list) || !cal.list.length) return null;
    const season = SEASONS[cal.season] || null;
    const list = cal.list.filter(d => d && d.day >= 1 && d.day <= 365).slice().sort((a, b) => a.day - b.day);
    // The account's progress counts only when it is about this season (the same kind and year).
    const same = !!(facts && (!facts.season || facts.season === cal.season) && (facts.year == null || cal.year == null || !cal.year || facts.year === cal.year));
    const lastDay = same && facts.lastDay != null ? Math.max(-1, Math.min(list.length - 1, Number(facts.lastDay))) : -1;
    const currentIdx = lastDay + 1 < list.length ? lastDay + 1 : null;
    const days = list.map((d, i) => {
      const evs = Array.isArray(d.events) ? d.events : [];
      const kinds = evs.map(e => KIND[e.type]).filter(Boolean);
      const kind = kinds[0] || (evs.length ? 'other' : 'birthday');
      const out = { index: i, doy: d.day, date: dateOf(d.day), label: longDate(d.day), kind, done: i <= lastDay, current: i === currentIdx };
      if (kind === 'todo') out.todo = todo((evs.find(e => e.type === 'CET_CHALLENGE') || {}).item, names, same ? facts : null, i === currentIdx);
      if (kind === 'prize') out.prizes = evs.filter(e => e.type === 'CET_REWARD' && e.item).map(e => ({ path: e.item, name: o.itemName ? o.itemName(e.item) : words(tail(e.item)), wanted: !!(o.isWanted && o.isWanted(e.item)) }));
      if (kind === 'override') out.overrides = evs.filter(e => e.type === 'CET_UPGRADE' && e.item).map(e => override(e.item, names, same ? facts : null));
      if (kind === 'birthday') out.birthday = (names && names.birthdays && names.birthdays[String(d.day)]) || '';
      return out;
    });
    const byDoy = {};
    for (const d of days) byDoy[d.doy] = d;
    const monthsOf = season ? season.months : Array.from(new Set(days.map(d => d.date.month)));
    // (s57, seen in the running game with every day of Summer done) A finished season: the date is the season's last
    // day (September 30, not the last event's day), every day is grey, none is "today".
    const finished = same && lastDay >= 0 && currentIdx == null;
    const lastMonth = monthsOf[monthsOf.length - 1];
    const today = currentIdx != null ? days[currentIdx].doy
      : finished && lastMonth ? doyOf(lastMonth, new Date(Date.UTC(1999, lastMonth, 0)).getUTCDate()) : days[days.length - 1].doy;
    const first = days[0].doy;
    const months = monthsOf.map(m => {
      const lead = new Date(Date.UTC(1999, m - 1, 1)).getUTCDay(), length = new Date(Date.UTC(1999, m, 0)).getUTCDate();
      const cells = [];
      for (let i = 0; i < lead; i++) cells.push(null);
      for (let date = 1; date <= length; date++) {
        const doy = doyOf(m, date), ev = byDoy[doy] || null;
        cells.push({ date, doy, event: ev ? ev.index : null, state: doy < first ? 'before' : doy < today || finished ? 'past' : doy === today ? 'today' : 'open' });
      }
      while (cells.length % 7) cells.push(null);
      const weeks = [];
      for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
      return { month: m, name: MONTH_NAMES[m - 1], weeks, hasToday: monthOfDoy(today) === m };
    });
    // The Hex Overrides taken this year, and how many from each member (the row of portraits over the override cards).
    const taken = (same && facts && Array.isArray(facts.upgrades) ? facts.upgrades : []).map(p => override(p, names, null));
    const perMember = {};
    for (const t of taken) if (t.member) perMember[t.member] = (perMember[t.member] || 0) + 1;
    const todos = days.filter(d => d.kind === 'todo');
    return {
      season: season ? season.name : String(cal.season || '').replace(/^CST_/, ''), code: cal.season || '', year: cal.year || null,
      from: Number(cal.from) || 0, to: Number(cal.to) || 0, left: Number(cal.to) > now ? Number(cal.to) - now : 0,
      known: same, finished, next: season ? NEXT[season.name] : null, days, months, today, todayLabel: longDate(today), current: currentIdx != null ? days[currentIdx] : null,
      done: lastDay + 1, total: days.length, todosDone: todos.filter(d => d.done).length, todos: todos.length,
      nextTodo: todos.find(d => !d.done) || null, overridesTaken: taken, perMember
    };
  }
  function monthOfDoy(doy) { return dateOf(doy).month; }

  const api = { build, dateOf, doyOf, longDate, SEASONS, MONTH_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonCalendar = api;
})(typeof window !== 'undefined' ? window : globalThis);
