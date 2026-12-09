// Tests for pricing purchases the game's log recorded (app/js/engine/purchases.js), over a made-up shop table.
'use strict';

(function (T) {
  const P = window.PantheonPurchases;
  const table = { shops: {
    SteelMeridianSyndicate: { name: 'Steel Meridian', wares: [{ name: 'Syndicate Relic Pack (3 X Random Void Relics)', cost: 20000, currency: 'standing' }] },
    RedVeilSyndicate: { name: 'Red Veil', wares: [{ name: 'Syndicate Relic Pack (3 x Random Void Relics)', cost: 20000, currency: 'standing' }] },
    SteelPath: { name: 'Steel Path Honors', wares: [{ name: 'Relic Pack (3x Void Relics)', cost: 15, currency: 'Steel Essence', vendor: 'Teshin' }] },
    DevilsTriad: { name: 'The Devil\'s Triad', wares: [{ name: 'Test Arena', cost: 150, currency: 'Maphica', vendor: 'Roathe', types: ['/Lotus/Types/Items/Test/TestArena'] }] },
    Palladino: { name: 'Palladino', wares: [{ name: 'Test Glyph', cost: 10, currency: 'Platinum' }] }
  } };
  const pack = '/Lotus/StoreItems/Types/BoosterPacks/RandomSyndicateProjectionPack';
  const names = id => (id === '/Lotus/Types/Items/Test/TestGlyph' ? 'Test Glyph' : null);

  T('purchases: an item the table knows by game id is priced from its shop, sure', () => {
    const r = P.price({ at: 5, item: '/Lotus/StoreItems/Types/Items/Test/TestArena', via: '/Lotus/Language/CircleOfHell/BrowseCosmetics', outcome: 'done' }, table, names);
    return r.shop === 'DevilsTriad' && r.name === 'Test Arena' && r.cost === 150 && r.currency === 'Maphica' && r.sure && P.priceText(r) === '150 Maphica';
  });
  T('purchases: a syndicate pack is priced in that syndicate\'s standing, by the shop its list named', () => {
    const r = P.price({ at: 6, item: pack, via: '/Lotus/Syndicates/RedVeilManifest', outcome: 'done' }, table, names);
    return r.shop === 'RedVeilSyndicate' && r.cost === 20000 && r.sure && P.priceText(r) === '20,000 Red Veil standing';
  });
  T('purchases: Teshin\'s pack is the Steel Path shop\'s, in Steel Essence', () => {
    const r = P.price({ at: 7, item: pack, via: '/Lotus/Language/Syndicates/TeshinHardModeVendor', outcome: 'done' }, table, names);
    return r.shop === 'SteelPath' && r.cost === 15 && r.currency === 'Steel Essence' && r.sure;
  });
  T('purchases: with no shop named, a pack sold for different prices is one of several, not guessed', () => {
    const r = P.price({ at: 8, item: pack, via: null, outcome: 'done' }, table, names);
    return r.cost === null && !r.sure && r.choices.length === 3 && P.priceText(r) === null;
  });
  T('purchases: an item matched by its game name; one not in the table keeps its id\'s words and no price', () => {
    const g = P.price({ at: 9, item: '/Lotus/StoreItems/Types/Items/Test/TestGlyph', outcome: 'done' }, table, names);
    const x = P.price({ at: 9, item: '/Lotus/StoreItems/Types/Items/Test/MysteryThing', outcome: 'done' }, table, names);
    return g.shop === 'Palladino' && g.cost === 10 && g.sure && x.cost === null && x.name === 'Mystery Thing' && x.shop === null;
  });
  T('purchases: listed newest first, each once; totals per currency count only finished purchases', () => {
    const list = [{ at: 6, item: pack, via: '/Lotus/Syndicates/RedVeilManifest', outcome: 'done' }, { at: 6, item: pack, via: '/Lotus/Syndicates/RedVeilManifest', outcome: 'done' },
      { at: 10, item: pack, via: '/Lotus/Syndicates/RedVeilManifest', outcome: 'done' }, { at: 11, item: pack, via: '/Lotus/Syndicates/SteelMeridianManifest', outcome: 'unconfirmed' }];
    const a = P.priceAll(list, table, names);
    const rv = a.totals.find(t => t.shopName === 'Red Veil');
    return a.rows.length === 3 && a.rows[0].at === 11 && rv && rv.cost === 40000 && !a.totals.some(t => t.shopName === 'Steel Meridian');
  });
  T('purchases: packs opened count: six packs cost six times the price, in the totals too', () => {
    const a = P.priceAll([{ at: 12, item: pack, via: '/Lotus/Syndicates/RedVeilManifest', outcome: 'done', count: 6 }], table, names);
    const r = a.rows[0];
    return r.count === 6 && r.each === 20000 && r.cost === 120000 && P.priceText(r) === '120,000 Red Veil standing' && a.totals[0].cost === 120000;
  });
  T('purchases: a purchase question\'s own price wins, matched by its name, with no store item', () => {
    const a = P.priceAll([{ at: 13, item: null, name: 'Test Glyph', priceAmount: 12, priceCurrency: 'Live Heartcell', outcome: 'done', count: 1 }], table, names);
    const r = a.rows[0];
    return a.rows.length === 1 && r.name === 'Test Glyph' && r.cost === 12 && r.currency === 'Live Heartcell' && r.fromLog && r.sure && r.shop === 'Palladino';
  });
  T('purchases: with no shop table yet, purchases are still listed by name without a price', () => {
    const a = P.priceAll([{ at: 1, item: pack, outcome: 'done' }], null, null);
    return a.rows.length === 1 && a.rows[0].cost === null && a.rows[0].name === 'Random Syndicate Projection Pack' && a.totals.length === 0;
  });
})(window.PantheonTest);
