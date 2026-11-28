// Tests for active boosters (app/js/engine/boosters.js), over a made-up world view and made-up boosters of the
// player's own.
'use strict';

(function (T0) {
  const T = (name, fn) => T0('boosters: ' + name, fn);
  const B = window.PantheonBoosters;
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const NOW = 1800000000000;
  // A double-affinity weekend that is on, a credit event that ended, a resource event that has not begun, an event
  // with a code Pantheon has no words for and no end time, and an entry that is not a booster at all.
  const world = { boosters: [
    { type: 'GAMEPLAY_KILL_XP_AMOUNT', value: 2, from: NOW - DAY, to: NOW + 2 * DAY },
    { type: 'GAMEPLAY_MONEY_REWARD_AMOUNT', value: 2, from: NOW - 3 * DAY, to: NOW - HOUR },
    { type: 'GAMEPLAY_PICKUP_AMOUNT', value: 3, from: NOW + HOUR, to: NOW + DAY },
    { type: 'GAMEPLAY_SOMETHING_NEW', value: 1.5, from: 0, to: 0 },
    { value: 2, from: 0, to: NOW + DAY }
  ] };

  T('an event booster is on only between its start and its end; an unknown code still shows, in plain words', () => {
    const got = B.fromWorld(world, NOW);
    return got.length === 2 && got[0].name === 'Double affinity' && got[0].kind === 'affinity' && got[0].source === 'event' && got[0].left === 2 * DAY &&
      /AffinityBooster3DayStoreItem$/.test(got[0].picture) && got[1].name === 'x1.5 something new' && got[1].left === null && got[1].picture === null && got[1].short === 'Ev' &&
      B.fromWorld(world, NOW + HOUR)[1].name === 'Triple resources from pickups' && B.fromWorld(null, NOW).length === 0 && B.fromWorld({}, NOW).length === 0;
  });

  T('a booster of your own is added for a length, a second of the same kind adds its time, and another kind stands beside it', () => {
    const one = B.add([], 'credit', 3 * DAY, NOW);
    const two = B.add(one, 'credit', DAY, NOW + HOUR);
    const three = B.add(two, 'affinity', 90 * MIN, NOW + HOUR);
    return one.length === 1 && one[0].kind === 'credit' && one[0].from === NOW && one[0].to === NOW + 3 * DAY &&
      two.length === 1 && two[0].from === NOW && two[0].to === NOW + 4 * DAY &&
      three.length === 2 && three[0].kind === 'affinity' && three[0].to === NOW + HOUR + 90 * MIN && three[1].kind === 'credit' &&
      B.add(one, 'nonsense', DAY, NOW) === null && B.add(one, 'credit', 0, NOW) === null && B.add(one, 'credit', 500 * DAY, NOW) === null &&
      B.remove(three, 'credit', NOW + HOUR).length === 1 && B.remove(three, 'credit', NOW + HOUR)[0].kind === 'affinity';
  });

  T('a booster that has run out is dropped, and so is anything stored that is not a booster', () => {
    const stored = [{ kind: 'credit', from: NOW, to: NOW + DAY }, { kind: 'affinity', from: NOW, to: NOW + HOUR }, { kind: 'evil', from: NOW, to: NOW + DAY },
      { kind: 'resource', from: NOW + DAY, to: NOW }, { kind: 'modChance', from: 'x', to: NOW + DAY }, null, 'text', { kind: 'credit', from: NOW, to: NOW + 2 * HOUR }];
    const early = B.clean(stored, NOW), late = B.clean(stored, NOW + HOUR), gone = B.clean(stored, NOW + DAY);
    return early.length === 2 && early[0].kind === 'affinity' && early[1].kind === 'credit' && early[1].to === NOW + DAY &&
      late.length === 1 && late[0].kind === 'credit' && gone.length === 0 && B.clean('nothing', NOW).length === 0 && B.clean(null, NOW).length === 0 &&
      B.stale(stored, NOW) === true && B.stale(early, NOW) === false && B.stale(early, NOW + HOUR) === true && B.stale([], NOW) === false;
  });

  T('events and your own are one list, the one ending first on top, each saying where it comes from', () => {
    const own = B.add(B.add([], 'resource', 3 * HOUR, NOW), 'modChance', 5 * DAY, NOW);
    const all = B.active(world, own, NOW), s = B.summary(all);
    return all.map(r => r.source + ':' + (r.kind || r.code)).join(',') === 'own:resource,event:affinity,own:modChance,event:GAMEPLAY_SOMETHING_NEW' &&
      all[0].name === 'Resource Booster' && all[0].gives === 'Double resources from pickups' && all[0].left === 3 * HOUR && all[1].gives === 'An event: on for everyone' &&
      s.count === 4 && s.events === 2 && s.own === 2 && s.first.kind === 'resource' && s.text === '4 boosters running, the first ends in 3h 00m' &&
      B.summary(B.active(null, own, NOW + 4 * HOUR)).text === '1 booster running, 4d 20h left' && B.summary(B.active(null, [], NOW)).text === 'No boosters running' && B.summary([]).count === 0;
  });

  T('the time left reads in days, hours, minutes or seconds; a typed length is minutes, hours or days', () => {
    return B.leftText(12 * DAY + 4 * HOUR + 5 * MIN) === '12d 4h' && B.leftText(3 * HOUR + 12 * MIN) === '3h 12m' && B.leftText(12 * MIN + 5000) === '12m 05s' && B.leftText(45000) === '45s' &&
      B.leftText(500) === '1s' && B.leftText(0) === 'ended' && B.leftText(-5) === 'ended' && B.leftText(null) === '' &&
      B.lengthMs('3', 'days') === 3 * DAY && B.lengthMs('1,5', 'hours') === 90 * MIN && B.lengthMs(45, 'minutes') === 45 * MIN &&
      B.lengthMs('', 'days') === 0 && B.lengthMs('-2', 'days') === 0 && B.lengthMs('abc', 'hours') === 0 && B.lengthMs('3', 'weeks') === 0 && B.lengthMs('999', 'days') === 0;
  });

  T('the next change is the nearest end of a running booster or start of a listed event', () => {
    const own = B.add([], 'credit', 30 * MIN, NOW);
    return B.nextChange(world, own, NOW) === NOW + 30 * MIN && B.nextChange(world, [], NOW) === NOW + HOUR && B.nextChange(world, [], NOW + HOUR) === NOW + DAY &&
      B.nextChange(null, [], NOW) === 0 && B.kindOfCode('GAMEPLAY_MONEY_PICKUP_AMOUNT').id === 'credit' && B.kindOfCode('GAMEPLAY_PICKUP_RATE').id === 'resourceChance' && B.kind('nope') === null && B.KINDS.length === 5;
  });
})(window.PantheonTest);
