// Active boosters (PantheonBoosters, session s47; the owner: "events plus manual"). Pure: no page, no clock of its own.
// Two sources. Event boosters for everyone come from the world state's GlobalUpgrades, which the helper's world view
// passes on as world.boosters ({ type, value, from, to }, times in unix ms). A player's own boosters cannot be read
// from anywhere (AlecaFrame's file has no booster list and EE.log has no line for an active one; checked in s46), so
// the player enters them: which kind and for how long. They are kept as { kind, from, to } in the helper's settings
// file and dropped once they have run out.
// The kinds and what each does: the wiki's booster pages (read 2026-11-27). The world state's codes: WFCD
// warframe-worldstate-data, data/upgradeTypes.json (read 2026-11-27), plus GAMEPLAY_PICKUP_RATE as Kairos already
// names it. The pictures are the market's own booster items in DE's picture list.
'use strict';

(function () {
  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const STORE = '/Lotus/Types/StoreItems/Boosters/';
  // id: Pantheon's word for the kind (what the settings file holds). codes: the world state's UpgradeType values that
  // are this kind of boost. short: the two letters drawn when the picture cannot be had.
  const KINDS = [
    { id: 'affinity', name: 'Affinity Booster', gives: 'Double affinity', short: 'Af', picture: STORE + 'AffinityBooster3DayStoreItem', codes: ['GAMEPLAY_KILL_XP_AMOUNT'] },
    { id: 'credit', name: 'Credit Booster', gives: 'Double credits', short: 'Cr', picture: STORE + 'CreditBooster3DayStoreItem', codes: ['GAMEPLAY_MONEY_REWARD_AMOUNT', 'GAMEPLAY_MONEY_PICKUP_AMOUNT'] },
    { id: 'resource', name: 'Resource Booster', gives: 'Double resources from pickups', short: 'Re', picture: STORE + 'ResourceAmount3DayStoreItem', codes: ['GAMEPLAY_PICKUP_AMOUNT'] },
    { id: 'resourceChance', name: 'Resource Drop Chance Booster', gives: 'Double chance of resource drops', short: 'Rd', picture: STORE + 'ResourceDropChance3DayStoreItem', codes: ['GAMEPLAY_PICKUP_RATE'] },
    { id: 'modChance', name: 'Mod Drop Chance Booster', gives: 'Double chance of mod, Endo and arcane drops', short: 'Md', picture: STORE + 'ModDropChanceBooster3DayStoreItem', codes: [] }
  ];
  // What an event's code boosts, in the words of a sentence ("Double affinity").
  const EVENT_WORDS = { GAMEPLAY_KILL_XP_AMOUNT: 'affinity', GAMEPLAY_MONEY_REWARD_AMOUNT: 'credits from missions', GAMEPLAY_MONEY_PICKUP_AMOUNT: 'credits picked up', GAMEPLAY_PICKUP_AMOUNT: 'resources from pickups', GAMEPLAY_PICKUP_RATE: 'chance of resource drops' };
  const MAX_OWN = 10;              // the settings file holds at most this many (there are five kinds)
  const MAX_LENGTH = 400 * DAY;    // the longest a booster entered by hand may run (a 90-day pack several times over)

  function kind(id) { return KINDS.find(k => k.id === id) || null; }
  function kindOfCode(code) { return KINDS.find(k => k.codes.includes(code)) || null; }

  // One stored booster of the player's own, checked: { kind, from, to } or null.
  function cleanOne(b) {
    if (!b || typeof b !== 'object' || !kind(b.kind)) return null;
    const from = Number(b.from), to = Number(b.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to <= from || to - from > MAX_LENGTH) return null;
    return { kind: b.kind, from: Math.round(from), to: Math.round(to) };
  }
  // The player's own boosters that are still running at `now`: bad entries and ended ones dropped, one per kind (the
  // one that ends last), in the order of KINDS.
  function clean(list, now) {
    const best = {};
    for (const raw of Array.isArray(list) ? list : []) {
      const b = cleanOne(raw);
      if (!b || b.to <= now) continue;
      if (!best[b.kind] || b.to > best[b.kind].to) best[b.kind] = b;
    }
    return KINDS.map(k => best[k.id]).filter(Boolean).slice(0, MAX_OWN);
  }
  // True when cleaning at `now` would change what is stored (something ran out or was bad): time to save again.
  function stale(list, now) { return JSON.stringify(clean(list, now)) !== JSON.stringify(Array.isArray(list) ? list : []); }

  // The player started a booster of this kind for lengthMs. The game adds the time of a second booster of the same
  // kind to the first (the wiki: "cumulative"), so a running one is extended; else it runs from now. Returns the new
  // list, or null when the kind or the length is not usable.
  function add(list, kindId, lengthMs, now) {
    const length = Number(lengthMs);
    if (!kind(kindId) || !Number.isFinite(length) || length < MIN || length > MAX_LENGTH) return null;
    const kept = clean(list, now);
    const running = kept.find(b => b.kind === kindId);
    const from = running ? running.from : now;
    const to = Math.min((running ? running.to : now) + Math.round(length), from + MAX_LENGTH);
    return clean(kept.filter(b => b.kind !== kindId).concat([{ kind: kindId, from, to }]), now);
  }
  function remove(list, kindId, now) { return clean(list, now).filter(b => b.kind !== kindId); }

  // A length typed as a number and a unit ('minutes', 'hours', 'days') in ms; 0 when it is not a usable length.
  function lengthMs(amount, unit) {
    const n = Number(String(amount == null ? '' : amount).replace(',', '.'));
    const per = { minutes: MIN, hours: HOUR, days: DAY }[unit];
    if (!per || !Number.isFinite(n) || n <= 0) return 0;
    const ms = Math.round(n * per);
    return ms >= MIN && ms <= MAX_LENGTH ? ms : 0;
  }

  function multiplierWord(value) {
    const v = Number(value);
    if (!Number.isFinite(v) || v <= 0 || v === 1) return 'Boosted';
    if (v === 2) return 'Double';
    if (v === 3) return 'Triple';
    return 'x' + (Math.round(v * 100) / 100);
  }
  function plainCode(code) {
    return String(code || '').replace(/^GAMEPLAY_/, '').toLowerCase().replace(/_/g, ' ');
  }

  // The event boosters of the world view that are running at `now`. An entry with no end time (0) counts as running
  // with no time left known; one that has not begun or has ended is left out.
  function fromWorld(world, now) {
    const out = [];
    for (const b of (world && Array.isArray(world.boosters)) ? world.boosters : []) {
      if (!b || typeof b.type !== 'string' || !b.type) continue;
      const from = Number(b.from) || 0, to = Number(b.to) || 0;
      if (from > now || (to > 0 && to <= now)) continue;
      const k = kindOfCode(b.type);
      out.push({ source: 'event', kind: k ? k.id : '', code: b.type, name: multiplierWord(b.value) + ' ' + (EVENT_WORDS[b.type] || plainCode(b.type)),
        gives: 'An event: on for everyone', picture: k ? k.picture : null, short: k ? k.short : 'Ev', value: Number(b.value) || 0, from, to, left: to > 0 ? to - now : null });
    }
    return out;
  }

  // Everything running at `now`: the events' boosters and the player's own, the one that ends first on top (an event
  // with no known end last). Each: { source: 'event' | 'own', kind, name, gives, picture, short, from, to, left }.
  function active(world, own, now) {
    const mine = clean(own, now).map(b => {
      const k = kind(b.kind);
      return { source: 'own', kind: k.id, code: '', name: k.name, gives: k.gives, picture: k.picture, short: k.short, value: 2, from: b.from, to: b.to, left: b.to - now };
    });
    const all = fromWorld(world, now).concat(mine);
    all.sort((a, b) => (a.left == null ? Infinity : a.left) - (b.left == null ? Infinity : b.left));
    return all;
  }

  // What the header shows at a glance: how many are running, how many of each source, the one ending first, and a
  // sentence for a screen reader and the hover text.
  function summary(list) {
    const rows = Array.isArray(list) ? list : [];
    const events = rows.filter(r => r.source === 'event').length, own = rows.length - events;
    const first = rows.find(r => r.left != null) || rows[0] || null;
    let text = 'No boosters running';
    if (rows.length) {
      text = rows.length === 1 ? '1 booster running' : rows.length + ' boosters running';
      if (first && first.left != null) text += ', ' + (rows.length === 1 ? '' : 'the first ends in ') + leftText(first.left) + (rows.length === 1 ? ' left' : '');
    }
    return { count: rows.length, events, own, first, text };
  }

  // Time left in words: "12d 4h", "3h 12m", "12m 05s", "45s"; "ended" at or under zero; "" when it is not known.
  function leftText(ms) {
    if (ms == null) return '';
    if (!(ms > 0)) return 'ended';
    const s = Math.ceil(ms / 1000);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (d > 0) return d + 'd ' + h + 'h';
    if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm';
    if (m > 0) return m + 'm ' + String(sec).padStart(2, '0') + 's';
    return sec + 's';
  }

  // When the list will next change by itself (a booster ends, or a listed event begins): the page wakes then.
  function nextChange(world, own, now) {
    let at = Infinity;
    for (const b of clean(own, now)) at = Math.min(at, b.to);
    for (const b of (world && Array.isArray(world.boosters)) ? world.boosters : []) {
      if (!b || typeof b.type !== 'string' || !b.type) continue;
      const from = Number(b.from) || 0, to = Number(b.to) || 0;
      if (from > now) at = Math.min(at, from);
      else if (to > now) at = Math.min(at, to);
    }
    return Number.isFinite(at) ? at : 0;
  }

  const api = { KINDS, MAX_OWN, MAX_LENGTH, kind, kindOfCode, clean, stale, add, remove, lengthMs, fromWorld, active, summary, leftText, nextChange, multiplierWord };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.PantheonBoosters = api;
})();
