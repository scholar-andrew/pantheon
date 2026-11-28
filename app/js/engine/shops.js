// Pantheon engine: shop wares (plan 24 steps 2 and 3, Ebisu). Pure functions over app/data/wiki/shops.json.
// The rules are the Syndicates & Vendors tool's (its BACKEND.md sections 6.4, 7, 8, 10 to 13): which game ids a ware
// stands for, how its price is read, how much of a currency you hold, whether you can afford it, whether you own it
// or have built what it makes, its buy limit, and whether it is in stock now.
// ctx (the context every ware of an account shares): { owned: PantheonOwned.index(...), traits: PantheonOwned.traits(...),
//   report: PantheonStanding.report(...), config: standing.json, table: prepare(shops.json), rot: stock facts or null, now }.
'use strict';

(function (global) {
  const O = () => global.PantheonOwned;
  const num = s => Number(String(s).replace(/,/g, ''));
  const DAY = 86400000;

  // ---- Stock that takes turns on a fixed loop (Bird 3's Archon Shard week by week; Eleanor's Coda batches) ----
  // Returns the table with those wares marked: rotation 'weekloop', rotIndex, rotAnchor, rotDays, rotCount.
  function prepare(table) {
    const t = table || {}, shops = t.shops || {};
    for (const tag of Object.keys(t.loops || {})) {
      const shop = shops[tag], L = t.loops[tag];
      if (!shop || !L || !L.match) continue;
      let re;
      try { re = new RegExp(L.match); } catch (e) { continue; }
      const days = L.days != null ? Number(L.days) : L.weeks != null ? 7 * Number(L.weeks) : 7;
      const batches = Array.isArray(L.batches) ? L.batches : null;
      const wares = (shop.wares || []).filter(w => re.test(String(w.name)));
      const count = batches ? batches.length : wares.length;
      let i = 0;
      for (const w of wares) {
        let idx = i;
        if (batches) {
          idx = -1;
          batches.forEach((names, b) => { for (const n of names || []) if (String(w.name).toLowerCase().indexOf(String(n).toLowerCase()) === 0) idx = b; });
          if (idx < 0) continue;
        }
        w.rotation = 'weekloop'; w.rotIndex = idx; w.rotAnchor = String(L.anchor); w.rotDays = days; w.rotCount = count;
        i++;
      }
    }
    return t;
  }
  // Whose turn it is on a loop: { index, next (unix ms when it changes) }.
  function loopTurn(anchor, days, count, now) {
    const a = Date.parse(String(anchor) + 'T00:00:00Z'), n = Math.floor((now - a) / (days * DAY));
    return { index: ((n % count) + count) % count, next: a + (n + 1) * days * DAY };
  }
  // Teshin's weekly offer: eight wares, one a week, from Monday 16 November 2020.
  function steelIndex(now) { return ((Math.floor((now - Date.UTC(2020, 10, 16)) / (7 * DAY)) % 8) + 8) % 8; }
  // The next change of a stock or a limit: tomorrow 00:00 UTC, next Monday 00:00 UTC, or the next 00 / 08 / 16 UTC.
  function rotationNext(every, now) {
    const d = new Date(now), today = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (every === 'week') { const dow = (d.getUTCDay() + 6) % 7; return today + (7 - dow) * DAY; }
    if (every === '8h') { const h = d.getUTCHours(); return today + (Math.floor(h / 8) + 1) * 8 * 3600000; }
    return today + DAY;
  }

  // ---- Which game ids a ware stands for ----
  function wareIds(w, traits) {
    const out = [];
    for (const t of (w && w.types) || []) if (t) out.push(O().plain(t));
    if (!out.length && w && w.name && traits && traits.byName) {
      // A ware the table could not link gets one exact look-up by its name, amounts aside ("10,000 Kuva" is Kuva).
      const n = String(w.name).replace(/^[\d,.]+\s*(x\s+)?/, '').replace(/\s*\([\d,.\s]+\)\s*$/, '').replace(/\s+x\s*\d+$/, '');
      const id = traits.byName.get(O().nameKey(n));
      if (id) out.push(id);
    }
    return out;
  }

  // ---- Prices ----
  // main: what you pay, all of it; options: every way to pay (main is the first).
  function prices(w) {
    const main = [], options = [], extra = w && w.extra ? String(w.extra) : '';
    if (w && w.cost != null && String(w.cost) !== '' && w.currency) main.push({ cost: Number(w.cost), currency: String(w.currency) });
    if (/^\s*\+/.test(extra)) {
      const re = /\+\s*([\d,]+)\s+([^+]+?)\s*(?=\+|$)/g;
      for (let m = re.exec(extra); m; m = re.exec(extra)) main.push({ cost: num(m[1]), currency: m[2].trim() });
    }
    if (main.length) options.push(main);
    const or = /^\s*or\s+([\d,]+)\s+(.+?)\s*$/.exec(extra);
    if (or) options.push([{ cost: num(or[1]), currency: or[2].trim() }]);
    return { main, options, extra };
  }
  // A random price from the wiki ("Random price, two of: 250-350 Agnovidisc, 100-140 Laudavi"): how many
  // currencies the game picks and each one's range; null when the text is not a random price.
  function randomPrice(text) {
    const t = String(text || '');
    if (!/^Random price/.test(t)) return null;
    const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5 };
    const m = /\b(one|two|three|four|five|\d+) of:\s*(.+)$/.exec(t);
    let pick = 0;
    const parts = [];
    if (m) {
      pick = WORDS[m[1]] || Number(m[1]) || 0;
      const re = /([\d,]+)\s*-\s*([\d,]+)\s+([^,]+?)\s*(?:,|$)/g;
      for (let p = re.exec(m[2]); p; p = re.exec(m[2])) parts.push({ lo: num(p[1]), hi: num(p[2]), name: p[3].trim() });
    }
    return { pick, parts };
  }
  // The game id a price's currency counts: a fixed one from the table, else the item with that name; a name that
  // only matches a part or blueprint ("Chassis") gives null unless the currency says Blueprint: a wrong count is
  // worse than none.
  function currencyId(currency, ctx) {
    const fixed = ((ctx.config && ctx.config.currencyIds) || []).find(c => c && c.name === currency && c.type);
    if (fixed) return fixed.type;
    const id = ctx.traits && ctx.traits.byName ? ctx.traits.byName.get(O().nameKey(currency)) : null;
    if (!id) return null;
    if (/\/Recipes\/|Component$|Blueprint$/.test(id) && !/blueprint/i.test(currency)) return null;
    return id;
  }
  // How much of a price's currency you hold for this shop; null when it cannot be counted.
  function heldCurrency(tag, row, currency, ctx) {
    const c = String(currency);
    if (c === 'standing') {
      if (!row || row.noStanding) return null;
      return row.maxRank > 0 && row.rankStanding != null ? row.rankStanding : row.standing;
    }
    if (/^[Cc]redits$/.test(c)) return ctx.report ? ctx.report.credits : null;
    if (c === 'Regal Aya') return ctx.report ? ctx.report.regalAya : null;
    for (const x of (row && row.currencies) || []) if (x && (x.name === c || (tag === 'NightwaveShop' && /Creds$/.test(String(x.name))))) return x.count;
    const id = currencyId(c, ctx);
    return id ? ctx.owned.countOf(id) : null;
  }
  // true when you hold every price of at least one way to pay; null when a currency cannot be counted.
  function canAfford(tag, row, p, ctx) {
    let unknown = false;
    for (const option of p.options) {
      let ok = true;
      for (const price of option) {
        const held = heldCurrency(tag, row, price.currency, ctx);
        if (held == null) { unknown = true; ok = false; break; }
        if (held < price.cost) { ok = false; break; }
      }
      if (ok) return true;
    }
    return unknown ? null : false;
  }

  // ---- Buy limits ----
  // { per, n, short ('1/wk'), text, next (unix ms of the reset, when it resets on a clock) } or null.
  function limit(tag, w, ctx) {
    const rules = ctx.table && ctx.table.limits ? ctx.table.limits[tag] : null;
    if (!rules || !w) return null;
    for (const x of rules) {
      let ok = false;
      try { ok = new RegExp(x.match).test(String(w.name)) && (!x.vendor || new RegExp(x.vendor).test(String(w.vendor || ''))); } catch (e) { ok = false; }
      if (!ok) continue;
      const n = Number(x.limit) || 1, now = ctx.now;
      if (x.per === 'day') return { per: 'day', n, short: n + '/day', text: 'Limited: ' + n + ' a day. Resets every day at 00:00 UTC.', next: rotationNext('day', now) };
      if (x.per === '8h') return { per: '8h', n, short: n + '/8h', text: 'Limited: ' + n + ' every 8 hours (probably at 00:00, 08:00 and 16:00 UTC; the wiki does not say which hours).', next: rotationNext('8h', now) };
      if (x.per === 'visit') return { per: 'visit', n, short: n + '/visit', text: 'Limited: ' + n + ' each time Baro visits.', next: null };
      if (x.per === 'once') return { per: 'once', n, short: n === 1 ? 'once' : n + ' max', next: null,
        text: x.scope === 'operation' ? 'Limited: ' + n + ' in total for the whole operation.' : n === 1 ? 'Limited: can be bought only once, ever.' : 'Limited: ' + n + ' in total, ever.' };
      return { per: 'week', n, short: n + '/wk', text: 'Limited: ' + n + ' a week. Resets every Monday at 00:00 UTC.', next: rotationNext('week', now) };
    }
    return null;
  }

  // ---- Stock: 'perm' (always sold), 'now' (in this rotation), 'out' (not this rotation), 'unknown' ----
  // rot (from the world state and the wiki, engine/rotations.js): { baro: { active, keys: Set of name keys } | null,
  //   acrithis: { picks: [match] } | null, operations: match => 'live' | 'announced' | 'none', known: bool }.
  function state(w, ctx) {
    const kind = (w && w.rotation) || 'permanent', rot = ctx.rot || null, now = ctx.now;
    if (kind === 'permanent') return 'perm';
    if (kind === 'varzia') return 'now';
    if (kind === 'steelpath') return w.rotIndex != null ? (Number(w.rotIndex) === steelIndex(now) ? 'now' : 'out') : 'unknown';
    if (kind === 'weekloop') { try { return Number(w.rotIndex) === loopTurn(w.rotAnchor, Number(w.rotDays), Number(w.rotCount), now).index ? 'now' : 'out'; } catch (e) { return 'unknown'; } }
    if (kind === 'acrithis') return rot && rot.acrithis ? (rot.acrithis.picks.indexOf(w.rotMatch) >= 0 ? 'now' : 'out') : 'unknown';
    if (kind === 'baro') return rot && rot.baro ? (rot.baro.active && rot.baro.keys.has(O().nameKey(w.name)) ? 'now' : 'out') : 'unknown';
    if (kind === 'event') return rot && typeof rot.operations === 'function' ? (w.rotMatch && rot.operations(String(w.rotMatch)) === 'live' ? 'now' : 'out') : 'unknown';
    return 'unknown';
  }

  // ---- One ware as a shop screen shows it ----
  function tile(w, tag, row, ctx) {
    const owned = ctx.owned, tr = ctx.traits, ids = wareIds(w, tr), linked = ((w && w.types) || []).some(Boolean);
    // Resources and consumables are counted, never "owned": you can always buy more.
    let own = ids.some(t => owned.held.has(t) && !owned.stacks.has(t));
    if (own && w.allTypes) own = ids.every(t => owned.held.has(t));   // a bundle or set: every part
    let count = 0, stack = false;
    for (const t of ids) { count += owned.countOf(t); if (owned.stacks.has(t)) stack = true; }
    const myRank = row ? row.rank : 0;
    const locked = w.rank != null && Number(w.rank) > myRank;
    const p = prices(w), random = w.cost == null && w.extra ? randomPrice(w.extra) : null;
    const st = state(w, ctx), lim = limit(tag, w, ctx);
    // What a blueprint builds; a part blueprint goes one step further to the finished item (Vauban Systems -> Vauban).
    let prodId = O().plain(w.product || '');
    if (!prodId) for (const t of ids) if (tr.product.has(t)) { prodId = tr.product.get(t); break; }
    const isBlueprint = !!(prodId && (w.blueprint || /blueprint$/i.test(String(w.name)) || (ids.length && tr.product.has(ids[0]))));
    const finalId = isBlueprint && tr.product.has(prodId) ? tr.product.get(prodId) : null;
    const mastery = O().masteryInfo(owned, tr, isBlueprint ? (finalId || prodId) : ids[0]);
    let prodCount = 0, prodHeld = false;
    if (isBlueprint) for (const id of tr.sameName(prodId)) { prodCount += owned.countOf(id); if (owned.held.has(id)) prodHeld = true; }
    const finalHeld = !!(finalId && (owned.held.has(finalId) || owned.xp.has(finalId)));
    const usedIn = isBlueprint && prodId && owned.usedParts.has(prodId) ? owned.usedParts.get(prodId) : null;
    let built = isBlueprint && (prodCount > 0 || !!(mastery && mastery.started) || prodHeld || finalHeld || !!usedIn);
    let productOwned = isBlueprint && (prodCount > 0 || prodHeld || finalHeld || !!usedIn);
    // A reusable blueprint stays after building: you only buy it once, and what it builds says nothing about that.
    const reusable = ids.some(t => tr.reusable.has(t));
    if (reusable) { built = false; productOwned = false; }
    // Rotating wares in stock first, then the other rotating ones, then wares with a limit, then the rest.
    const prio = st === 'now' ? 0 : st === 'out' || st === 'unknown' ? 1 : lim ? 2 : 3;
    return { ware: w, ids, linked, owned: own, count, stack, locked, prices: p, random, afford: p.options.length ? canAfford(tag, row, p, ctx) : null,
      state: st, limit: lim, prio, isBlueprint, product: prodId || null, finalId, built, productOwned, reusable, mastery, usedIn,
      productHave: !!(w.product && (owned.held.has(O().plain(w.product)) || owned.mastered.has(O().plain(w.product)))) };
  }
  // Every ware of a shop as tiles (the rows of a shop screen).
  function tiles(tag, ctx) {
    const shop = ctx.table && ctx.table.shops ? ctx.table.shops[tag] : null;
    if (!shop) return [];
    const row = ctx.report ? ctx.report.factions.find(r => r.tag === tag) || null : null;
    return (shop.wares || []).map(w => tile(w, tag, row, ctx));
  }
  // What the wares you do not own cost, per currency (main prices; wares not linked to an item are left out, since
  // whether you own them is not known). Standing first.
  function totals(list) {
    const sum = new Map();
    let wares = 0;
    for (const t of list) {
      if (!t.linked || t.owned || t.state === 'out') continue;
      if (!t.prices.main.length) continue;
      wares++;
      for (const p of t.prices.main) sum.set(p.currency, (sum.get(p.currency) || 0) + p.cost);
    }
    const out = [...sum.entries()].map(([currency, cost]) => ({ currency, cost })).sort((a, b) => (a.currency === 'standing' ? -1 : b.currency === 'standing' ? 1 : b.cost - a.cost));
    return { wares, costs: out };
  }
  // The currencies a list of wares costs (second and "or" prices too), the most used first, with what you hold.
  function currencies(tag, row, list, ctx) {
    const use = new Map();
    for (const t of list) for (const option of t.prices.options) for (const p of option) use.set(p.currency, (use.get(p.currency) || 0) + 1);
    return [...use.entries()].sort((a, b) => b[1] - a[1]).map(([currency, wares]) => ({ currency, wares, held: heldCurrency(tag, row, currency, ctx) }));
  }
  // The headings of a shop screen: rotating wares in stock, the others that rotate, limited per reset, limited in
  // total, then by the shop's own groups or by rank. Returns [{ title, locked, tiles }].
  function sections(list, row) {
    const myRank = row ? row.rank : 0, out = [], put = (title, items, locked) => { if (items.length) out.push({ title, locked: !!locked, tiles: items }); };
    put('In stock now', list.filter(t => t.state === 'now'));
    put('Rotating: not on sale now', list.filter(t => t.state === 'out'));
    put('Rotating: the game does not publish what is on sale', list.filter(t => t.state === 'unknown'));
    const rest = list.filter(t => t.state === 'perm');
    put('Limited, and the limit resets', rest.filter(t => t.limit && t.limit.per !== 'once'));
    put('Limited in total', rest.filter(t => t.limit && t.limit.per === 'once'));
    const plainOnes = rest.filter(t => !t.limit);
    if (plainOnes.some(t => t.ware.group)) {
      const groups = [];
      for (const t of plainOnes) { const g = t.ware.group || 'Other'; if (groups.indexOf(g) < 0) groups.push(g); }
      for (const g of groups) put(g, plainOnes.filter(t => (t.ware.group || 'Other') === g));
    } else {
      const ranks = [];
      for (const t of plainOnes) { const r = t.ware.rank == null ? null : Number(t.ware.rank); if (ranks.indexOf(r) < 0) ranks.push(r); }
      ranks.sort((a, b) => (a == null ? 1 : b == null ? -1 : a - b));
      for (const r of ranks) {
        const items = plainOnes.filter(t => (t.ware.rank == null ? null : Number(t.ware.rank)) === r);
        const title = r == null ? 'Available at any rank' : 'Rank ' + r + (items[0].ware.rankTitle ? ': ' + items[0].ware.rankTitle : '');
        put(title, items, r != null && r > myRank);
      }
    }
    return out;
  }
  // A price in words: "5,000 standing", "100 Orokin Ducats + 25,000 credits", "10 Emerald Talent or 10 Crimson Talent".
  function priceText(p) {
    const fmt = n => Math.round(n).toLocaleString('en-US');
    return p.options.map(o => o.map(x => fmt(x.cost) + ' ' + x.currency).join(' + ')).join(' or ');
  }

  // ---- The shopping list and "Can buy now" (plan 24 step 4) ----
  // A ware is known by its shop, vendor, name and price (the same thing can be sold twice).
  function wareKey(tag, w) { return [tag, w.vendor || '', w.name, w.cost == null ? '' : w.cost, w.currency || ''].join('|'); }
  // A saved list entry for a ware.
  function listEntry(tag, w, now) { return { key: wareKey(tag, w), tag, vendor: w.vendor || '', name: String(w.name), cost: w.cost == null ? null : Number(w.cost), currency: w.currency || '', addedAt: now || 0 }; }
  // The saved list matched back to today's shop tables. Returns { rows: [{ entry, tag, row, tile | null, note }],
  // missing (entries no shop sells any more), owned, needs: [{ tag, shop, currency, sum, held, short, days }] }.
  function shoppingList(items, ctx) {
    const rows = [], need = new Map();
    let missing = 0, owned = 0;
    for (const e of items || []) {
      const shop = ctx.table && ctx.table.shops ? ctx.table.shops[e.tag] : null;
      const row = ctx.report ? ctx.report.factions.find(r => r.tag === e.tag) || null : null;
      let w = null;
      if (shop) {
        w = (shop.wares || []).find(x => String(x.name) === e.name && String(x.vendor || '') === String(e.vendor || '') && String(x.cost == null ? '' : x.cost) === String(e.cost == null ? '' : e.cost));
        if (!w) w = (shop.wares || []).find(x => String(x.name) === e.name) || null;   // its price or vendor changed
      }
      if (!w) { missing++; continue }
      const t = tile(w, e.tag, row, ctx);
      const have = t.owned || (t.built && !t.reusable);
      if (have) owned++;
      else for (const p of t.prices.main) {
        const k = e.tag + '|' + p.currency;
        if (!need.has(k)) need.set(k, { tag: e.tag, shop: shop.name, row, currency: p.currency, sum: 0 });
        need.get(k).sum += p.cost;
      }
      rows.push({ entry: e, tag: e.tag, shop: shop.name, row, tile: t, have });
    }
    const cap = ctx.report ? ctx.report.dailyCap : 0;
    const needs = [...need.values()].map(n => {
      const held = heldCurrency(n.tag, n.row, n.currency, ctx), short = held == null ? null : Math.max(0, n.sum - held);
      return { tag: n.tag, shop: n.shop, currency: n.currency, sum: n.sum, held, short, days: n.currency === 'standing' && short && cap > 0 ? Math.ceil(short / cap) : null };
    });
    return { rows, missing, owned, needs };
  }
  // Everything you could buy right now: not owned, what it builds not owned either, in stock or always sold, at
  // your rank, and paid for with what you hold. Left out: resources and consumables (always "affordable", never a
  // goal), wares Pantheon cannot match to an item, and anything in `hidden` (a set of ware keys).
  function canBuyNow(ctx, hidden) {
    const out = [];
    const shops = (ctx.table && ctx.table.shops) || {};
    for (const tag of Object.keys(shops)) {
      const row = ctx.report ? ctx.report.factions.find(r => r.tag === tag) || null : null;
      for (const w of shops[tag].wares || []) {
        if (!w || !w.name) continue;
        if (hidden && hidden.has(wareKey(tag, w))) continue;
        if (w.rank != null && Number(w.rank) > (row ? row.rank : 0)) continue;
        const t = tile(w, tag, row, ctx);
        if (!t.prices.options.length || !t.ids.length) continue;
        if (t.state !== 'perm' && t.state !== 'now') continue;
        if (t.afford !== true || t.owned || t.productOwned || t.built || t.stack) continue;
        out.push({ tag, shop: shops[tag].name, row, tile: t });
      }
    }
    return out.sort((a, b) => (a.shop === b.shop ? String(a.tile.ware.name).localeCompare(String(b.tile.ware.name)) : a.shop.localeCompare(b.shop)));
  }
  // The wares that sell a thing (by its game id, or by the id of what a blueprint builds): [{ tag, shop, ware }].
  function waresFor(id, ctx) {
    const want = O().plain(id), out = [];
    const shops = (ctx.table && ctx.table.shops) || {};
    for (const tag of Object.keys(shops)) for (const w of shops[tag].wares || []) {
      const ids = (w.types || []).map(O().plain);
      if (ids.indexOf(want) >= 0 || O().plain(w.product || '') === want) out.push({ tag, shop: shops[tag].name, ware: w });
    }
    return out;
  }

  const api = { prepare, loopTurn, steelIndex, rotationNext, wareIds, prices, randomPrice, currencyId, heldCurrency, canAfford, limit, state, tile, tiles, totals, currencies, sections, priceText,
    wareKey, listEntry, shoppingList, canBuyNow, waresFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonShops = api;
})(typeof window !== 'undefined' ? window : globalThis);
