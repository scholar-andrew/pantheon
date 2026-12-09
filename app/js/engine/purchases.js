// Purchases from vendors, as the game's log records them (the helper's EE.log sessions: `purchases`, s59), priced
// from the shop table (app/data/wiki/shops.json, PantheonShops). The log says what was bought, when, and which shop
// screen it was bought on. The shop window never says what was paid, so the price is the table's; a plain purchase
// question does ("Purchase <item> for <currency> x <amount>?": name, priceAmount, priceCurrency), and that price
// wins. `count` is the packs opened (one card reveal a pack), 1 otherwise. Every entry says how sure the price is.
'use strict';

(function (root) {
  // The shop a logged purchase was made at, from the log's `via`: a shop's list loading (the game's
  // /Lotus/Syndicates/<X>Manifest, whose shop is <X>Syndicate in the table) or a conversation option that opened the
  // shop. The forms seen in the game's log so far: Roathe's cosmetics, the syndicates' shops, Teshin's Steel Path Honors, Eleanor.
  const VIA = [
    [/^\/Lotus\/Syndicates\/([A-Za-z0-9_]+)Manifest$/, m => m[1] + 'Syndicate'],
    [/^\/Lotus\/Language\/CircleOfHell\//, () => 'DevilsTriad'],
    [/^\/Lotus\/Language\/Syndicates\/TeshinHardModeVendor$/, () => 'SteelPath'],
    [/^\/Lotus\/Language\/1999\//, () => 'HexSyndicate']
  ];
  // Wares the shop table lists by name only: the store item's game id -> a pattern on the ware's name.
  const ALIAS = { '/Lotus/StoreItems/Types/BoosterPacks/RandomSyndicateProjectionPack': /Relic Pack/i };

  function shopOf(via, shops) {
    for (const [re, tag] of VIA) { const m = re.exec(String(via || '')); if (m) { const t = tag(m); return shops && shops[t] ? t : null; } }
    return null;
  }
  // The store item's id as the table's `types` write it (/Lotus/StoreItems/Types/... -> /Lotus/Types/...).
  function typeOf(item) { return String(item || '').replace(/^\/Lotus\/StoreItems\//, '/Lotus/'); }

  // One purchase priced: { at, item, outcome, via, shop (tag or null), shopName, name, count, each, cost (each x count),
  // currency, extra, sure, fromLog (the log gave the price), choices (when it could be one of several prices) }.
  // table: the shop table; nameOf(id): the game's name or null.
  function price(p, table, nameOf) {
    const shops = (table && table.shops) || {};
    const id = typeOf(p && p.item), alias = ALIAS[p && p.item] || null;
    const given = p && p.name ? String(p.name) : nameOf && p && p.item ? nameOf(id) : null, plain = given ? String(given).toLowerCase() : null;
    const fits = w => (p && p.item && Array.isArray(w.types) && w.types.includes(id)) || (alias && alias.test(String(w.name))) || (plain && String(w.name).toLowerCase() === plain);
    const look = only => {
      const out = [];
      for (const tag of Object.keys(shops)) {
        if (only && tag !== only) continue;
        for (const w of shops[tag].wares || []) if (w && fits(w)) out.push({ shop: tag, shopName: shops[tag].name || tag, vendor: w.vendor || null, name: w.name, cost: w.cost == null ? null : Number(w.cost), currency: w.currency || null, extra: w.extra || null });
      }
      return out;
    };
    const tag = shopOf(p && p.via, shops);
    let found = tag ? look(tag) : [];
    if (!found.length) found = look(null);
    const same = found.length > 0 && found.every(f => f.cost === found[0].cost && f.currency === found[0].currency && f.cost != null);
    const first = found[0] || null;
    const shop = found.length && found.every(f => f.shop === first.shop) ? first.shop : tag;
    const count = Math.max(1, Math.floor(Number(p && p.count) || 1));
    const logged = p && p.priceAmount != null && p.priceCurrency ? { cost: Number(p.priceAmount), currency: String(p.priceCurrency) } : null;
    const each = logged ? logged.cost : same ? first.cost : null;
    return {
      at: p && p.at, item: p && p.item || null, outcome: p && p.outcome, via: p && p.via || null, shop,
      shopName: shop && shops[shop] ? shops[shop].name || shop : null,
      name: first ? first.name : given || String((p && p.item) || '').split('/').pop().replace(/([a-z])([A-Z])/g, '$1 $2'),
      count, each, cost: each == null ? null : each * count,
      currency: logged ? logged.currency : same ? first.currency : null, extra: !logged && same ? first.extra : null,
      sure: !!logged || (same && (found.length === 1 || !!tag)), fromLog: !!logged, choices: logged || same ? [] : found
    };
  }
  // A price in words: "150 Maphica", "20,000 Steel Meridian standing" (the whole purchase, all its packs).
  function priceText(r) {
    if (!r || r.cost == null) return null;
    const n = Number(r.cost).toLocaleString('en-US');
    return r.currency === 'standing' ? n + ' ' + (r.shopName || 'syndicate') + ' standing' : n + ' ' + (r.currency || '');
  }
  // Many purchases priced, newest first, each kept once (the same item at the same time from two sessions), with the
  // totals per currency of those whose price is known: { rows, totals: [{ currency, shopName, cost }] }.
  function priceAll(list, table, nameOf) {
    const seen = new Set(), rows = [];
    for (const p of list || []) {
      if (!p || !(p.item || p.name)) continue;
      const k = p.at + '|' + (p.item || p.name);
      if (seen.has(k)) continue;
      seen.add(k); rows.push(price(p, table, nameOf));
    }
    rows.sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));
    const sum = new Map();
    for (const r of rows) {
      if (r.cost == null || r.outcome !== 'done') continue;
      const key = r.currency === 'standing' ? 'standing|' + r.shopName : String(r.currency);
      const s = sum.get(key) || { currency: r.currency, shopName: r.currency === 'standing' ? r.shopName : null, cost: 0 };
      s.cost += r.cost; sum.set(key, s);
    }
    return { rows, totals: [...sum.values()] };
  }

  const api = { price, priceAll, priceText, shopOf, typeOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PantheonPurchases = api;
})(typeof window !== 'undefined' ? window : globalThis);
