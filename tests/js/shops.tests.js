// Tests for what the account holds (app/js/engine/owned.js) and the shop wares (app/js/engine/shops.js), over a
// made-up inventory, made-up game data and a small table in the shape of app/data/wiki/shops.json.
'use strict';

(function (T) {
  const O = window.PantheonOwned, S = window.PantheonShops, ST = window.PantheonStanding;
  const NOW = Date.UTC(2026, 10, 27, 15, 0, 0);   // Friday 27 November 2026, 15:00 UTC
  const CONFIG = {
    dailyCap: { base: 16000, perMasteryRank: 500, resetHourUtc: 0 }, rankMaxStanding: { 0: 5000, 1: 22000, 2: 44000, 3: 70000, 4: 99000, 5: 132000 }, rankMinStanding: { 0: -5000 },
    ownedOnce: [{ what: 'fishing spears', match: '^/Lotus/Types/Restoratives/Consumable/SpearFishingSpear\\w*$' }, { what: 'Captura scenes', match: '(?i)/PhotoBooth' }],
    currencyIds: [{ shop: 'TriadTag', wiki: 'Chassis', name: 'Harrow Chassis Blueprint', type: '/Lotus/Types/Recipes/HarrowChassisBlueprint' }],
    factions: [
      { group: 'Hub factions', name: 'Ostrons', tag: 'CetusTag', daily: 'DailyAffiliationCetus', maxRank: 5, items: [] },
      { group: 'Other syndicates', name: 'Baro', tag: 'BaroTag', maxRank: 0, noStanding: true, shopOnly: true, items: [], currencies: [{ type: '/Lotus/Types/Items/MiscItems/PrimeBucks', name: 'Orokin Ducats' }] },
      { group: 'Other syndicates', name: 'Steel Path', tag: 'SteelTag', maxRank: 0, noStanding: true, shopOnly: true, items: [], currencies: [{ type: '/Lotus/Types/Items/MiscItems/SteelEssence', name: 'Steel Essence' }] }
    ]
  };
  const FILES = { ExportRecipes: { ExportRecipes: [
    { uniqueName: '/Lotus/Types/Recipes/VaubanSystemsBlueprint', resultType: '/Lotus/Types/Recipes/VaubanSystemsComponent', consumeOnUse: true, ingredients: [{ ItemType: '/Lotus/Types/Items/MiscItems/OrokinCell', ItemCount: 1 }] },
    { uniqueName: '/Lotus/Types/Recipes/VaubanBlueprint', resultType: '/Lotus/Powersuits/Trapper/Trapper', consumeOnUse: true,
      ingredients: [{ ItemType: '/Lotus/Types/Recipes/VaubanSystemsComponent', ItemCount: 1 }, { ItemType: '/Lotus/Types/Items/MiscItems/OrokinCell', ItemCount: 1 }] },
    { uniqueName: '/Lotus/Types/Recipes/RuhangBlueprint', resultType: '/Lotus/Weapons/Ostron/Balance/Ruhang', consumeOnUse: true, ingredients: [] },
    { uniqueName: '/Lotus/Types/Recipes/CopriteAlloyBlueprint', resultType: '/Lotus/Types/Items/MiscItems/CopriteAlloy', consumeOnUse: false, ingredients: [] },
    { uniqueName: '/Lotus/Types/Recipes/BratonBlueprint', resultType: '/Lotus/Weapons/Tenno/Rifle/Braton', consumeOnUse: true, ingredients: [] }
  ] } };
  const CATALOGUE = [
    { id: '/Lotus/Powersuits/Trapper/Trapper', name: 'Vauban', category: 'Warframe' }, { id: '/Lotus/Weapons/Tenno/Rifle/Braton', name: 'Braton', category: 'Primary' },
    { id: '/Lotus/Weapons/Tenno/Grimoire/TnGrimoire', name: 'Grimoire', category: 'Secondary' }, { id: '/Lotus/Weapons/Tenno/Grimoire/TnDoppelgangerGrimoire', name: 'Grimoire', category: 'Secondary' },
    { id: '/Lotus/Types/Items/MiscItems/Kuva', name: 'Kuva', category: 'Resource' }, { id: '/Lotus/Types/Items/MiscItems/PrimeBucks', name: 'Orokin Ducats', category: 'Resource' },
    { id: '/Lotus/Types/Recipes/HarrowChassisBlueprint', name: 'Harrow Chassis Blueprint', category: 'Blueprint' }, { id: '/Lotus/Types/Recipes/SomeChassisComponent', name: 'Chassis', category: 'Component' },
    { id: '/Lotus/Types/Items/MiscItems/Laudavi', name: 'Laudavi', category: 'Resource' }, { id: '/Lotus/StoreItems/Types/Items/MiscItems/Kuva', name: 'Kuva', category: 'Resource' },
    { id: '/Lotus/Weapons/Grineer/KuvaLich/KuvaKohm', name: 'Kuva Kohm', category: 'Primary' }
  ];
  const INV = {
    PlayerLevel: 22, RegularCredits: 30000, PrimeTokens: 4,
    Affiliations: [{ Tag: 'CetusTag', Standing: 80000, Title: 3 }],
    Suits: [{ ItemType: '/Lotus/Powersuits/Trapper/Trapper', XP: 1 }],
    Pistols: [{ ItemType: '/Lotus/Weapons/Tenno/Grimoire/TnGrimoire' }, { ItemType: '/Lotus/Weapons/Ostron/Zaw', ModularParts: ['/Lotus/Weapons/Ostron/Balance/Ruhang', '/Lotus/Weapons/Ostron/Tip/Balla'] }],
    MiscItems: [{ ItemType: '/Lotus/Types/Items/MiscItems/Kuva', ItemCount: 12000 }, { ItemType: '/Lotus/Types/Items/MiscItems/PrimeBucks', ItemCount: 250 }, { ItemType: '/Lotus/Types/Items/MiscItems/SteelEssence', ItemCount: 40 },
      { ItemType: '/Lotus/Types/Items/MiscItems/Laudavi', ItemCount: 300 }],
    Consumables: [{ ItemType: '/Lotus/Types/Restoratives/Consumable/SpearFishingSpearA', ItemCount: 1 }, { ItemType: '/Lotus/Types/Restoratives/EnergyPad', ItemCount: 30 }],
    Recipes: [{ ItemType: '/Lotus/Types/Recipes/CopriteAlloyBlueprint', ItemCount: 1 }, { ItemType: '/Lotus/Types/Recipes/HarrowChassisBlueprint', ItemCount: 260 }],
    Upgrades: [{ ItemType: '/Lotus/Upgrades/Mods/Flow', UpgradeFingerprint: '{"lvl":5}' }, { ItemType: '/Lotus/Upgrades/Mods/Flow', UpgradeFingerprint: '{"lvl":5}' }, { ItemType: '/Lotus/Upgrades/Mods/Flow', UpgradeFingerprint: '{}' }],
    RawUpgrades: [{ ItemType: '/Lotus/Upgrades/Mods/Flow', ItemCount: 7 }],
    XPInfo: [{ ItemType: '/Lotus/Powersuits/Trapper/Trapper', XP: 450000 }, { ItemType: '/Lotus/Weapons/Tenno/Grimoire/TnGrimoire', XP: 450000 }, { ItemType: '/Lotus/Weapons/Grineer/KuvaLich/KuvaKohm', XP: 800000 }],
    OtherHeld: { FlavourItems: { '/Lotus/Types/StoreItems/AvatarImages/GlyphA': 1 }, ShipDecorations: { '/Lotus/Types/Items/ShipDecos/PhotoBooth/SceneA': 1, '/Lotus/Types/Items/ShipDecos/ArmorA': 1 },
      FusionTreasures: { '/Lotus/Types/Items/FusionTreasures/AyatanA': 3 } }
  };
  const TABLE = () => S.prepare({
    limits: { SteelTag: [{ vendor: 'weekly offer', match: '.', limit: 1, per: 'week' }, { match: 'Kuva$', limit: 25, per: 'week' }], BaroTag: [{ match: 'Void Surplus', limit: 1, per: 'visit' }],
      CetusTag: [{ match: 'Echo', limit: 1, per: 'once' }, { match: 'Bait', limit: 3, per: 'day' }] },
    loops: { HexTag: { match: '^(Dual )?Coda ', anchor: '2025-03-18', days: 4, batches: [['Coda Hema'], ['Coda Tysis']] }, LabTag: { match: 'Archon Shard', anchor: '2022-09-12', weeks: 1 } },
    shops: {
      CetusTag: { name: 'Ostrons', ranks: [{ rank: 5, title: 'Kin' }, { rank: 0, title: 'Neutral' }], vendors: [{ name: 'Hok', activity: 'Zaw' }], wares: [
        { name: 'Ruhang Blueprint', cost: 1000, currency: 'standing', rank: 0, rankTitle: 'Neutral', blueprint: true, vendor: 'Hok', types: ['/Lotus/Types/Recipes/RuhangBlueprint'], product: '/Lotus/Weapons/Ostron/Balance/Ruhang' },
        { name: 'Vauban Systems Blueprint', cost: 20000, currency: 'standing', rank: 4, rankTitle: 'Surah', blueprint: true, types: ['/Lotus/Types/Recipes/VaubanSystemsBlueprint'], product: '/Lotus/Types/Recipes/VaubanSystemsComponent' },
        { name: 'Coprite Alloy x20 Blueprint', cost: 500, currency: 'standing', rank: 1, rankTitle: 'Offworlder', blueprint: true, types: ['/Lotus/Types/Recipes/CopriteAlloyBlueprint'] },
        { name: 'Lanzo Fishing Spear', cost: 500, currency: 'standing', rank: 0, rankTitle: 'Neutral', types: ['/Lotus/Types/Restoratives/Consumable/SpearFishingSpearA'] },
        { name: 'Energy Pad', cost: 100, currency: 'standing', types: ['/Lotus/Types/Restoratives/EnergyPad'] },
        { name: '10,000 Kuva', cost: 55000, currency: 'standing', rank: 3 },
        { name: 'Glyph and Scene Set', cost: 10, currency: 'Laudavi', extra: '+ 25,000 credits', allTypes: true, types: ['/Lotus/Types/StoreItems/AvatarImages/GlyphA', '/Lotus/Types/Items/ShipDecos/PhotoBooth/SceneA', '/Lotus/Types/Items/ShipDecos/ArmorB'] },
        { name: 'Glyph A', cost: 10, currency: 'Laudavi', extra: 'or 400 Laudavi', types: ['/Lotus/StoreItems/Types/StoreItems/AvatarImages/GlyphA'] },
        { name: 'Braton Blueprint', cost: 250, currency: 'Chassis', blueprint: true, types: ['/Lotus/Types/Recipes/BratonBlueprint'], product: '/Lotus/Weapons/Tenno/Rifle/Braton' },
        { name: 'Mystery Box', extra: 'Random price, two of: 600-750 Agnovidisc, 240-300 Laudavi, 40-60 Servoris', rotation: 'unknown' },
        { name: 'Harrow Honoria', cost: 250, currency: 'Harrow Chassis Blueprint', types: ['/Lotus/Types/Items/Titles/Harrow'] },
        { name: 'Echo-Lure', cost: 50, currency: 'standing', types: ['/Lotus/Types/Items/Lures/EchoA'] }, { name: 'Peppered Bait', cost: 50, currency: 'standing', types: ['/Lotus/Types/Items/Bait/A'] }
      ] },
      BaroTag: { name: 'Baro', vendors: [], wares: [
        { name: 'Prisma Skana', cost: 510, currency: 'Orokin Ducats', extra: '+ 175,000 credits', group: 'Weapon', rotation: 'baro', types: ['/Lotus/Weapons/PrismaSkana'] },
        { name: 'Void Surplus', cost: 50000, currency: 'credits', group: 'Other', vendor: 'Always stocked' },
        { name: 'Sands of Inaros', cost: 100, currency: 'Orokin Ducats', extra: '+ 25,000 credits', group: 'Other', vendor: 'Always stocked', types: ['/Lotus/Types/Keys/Inaros'] }
      ] },
      SteelTag: { name: 'The Steel Path', vendors: [{ name: 'Teshin (weekly offer)' }], wares: [
        { name: 'Umbra Forma Blueprint', cost: 150, currency: 'Steel Essence', vendor: 'Teshin (weekly offer)', rotation: 'steelpath', rotIndex: 0 },
        { name: 'Zaw Riven Mod', cost: 75, currency: 'Steel Essence', vendor: 'Teshin (weekly offer)', rotation: 'steelpath', rotIndex: 1 },
        { name: '10,000 Kuva', cost: 15, currency: 'Steel Essence', vendor: 'Teshin' }
      ] },
      HexTag: { name: 'The Hex', vendors: [], wares: [{ name: 'Coda Hema', cost: 10, currency: 'Live Heartcell', mr: 17 }, { name: 'Coda Tysis', cost: 10, currency: 'Live Heartcell' }, { name: 'Arcane', cost: 1, currency: 'standing' }] },
      LabTag: { name: 'Cavia', vendors: [], wares: [{ name: 'Crimson Archon Shard', cost: 30000, currency: 'standing' }, { name: 'Amber Archon Shard', cost: 30000, currency: 'standing' }, { name: 'Azure Archon Shard', cost: 30000, currency: 'standing' }] }
    }
  });
  const ctx = (rot) => {
    const owned = O.index(INV, CONFIG), traits = O.traits(FILES, CATALOGUE);
    return { owned, traits, config: CONFIG, table: TABLE(), report: ST.report(INV, CONFIG, { now: NOW, snapshotAt: NOW - 1000 }), rot: rot || null, now: NOW };
  };
  const tileOf = (c, tag, name) => S.tiles(tag, c).find(t => t.ware.name === name);

  T('Owned: resources and consumables are counts, not ownership; a spear and a Captura scene are kept for good; the lists Pantheon keeps only as ids count too', () => {
    const o = O.index(INV, CONFIG), flow = o.rankCounts.get('/Lotus/Upgrades/Mods/Flow');
    return o.held.has('/Lotus/Types/Items/MiscItems/Kuva') && o.stacks.has('/Lotus/Types/Items/MiscItems/Kuva') && o.countOf('/Lotus/Types/Items/MiscItems/Kuva') === 12000 &&
      o.held.has('/Lotus/Types/Restoratives/Consumable/SpearFishingSpearA') && !o.stacks.has('/Lotus/Types/Restoratives/Consumable/SpearFishingSpearA') && o.stacks.has('/Lotus/Types/Restoratives/EnergyPad') &&
      o.held.has('/Lotus/Types/StoreItems/AvatarImages/GlyphA') && !o.stacks.has('/Lotus/Types/Items/ShipDecos/PhotoBooth/SceneA') && o.stacks.has('/Lotus/Types/Items/FusionTreasures/AyatanA') && o.countOf('/Lotus/Types/Items/FusionTreasures/AyatanA') === 3 &&
      o.usedParts.get('/Lotus/Weapons/Ostron/Balance/Ruhang') === '/Lotus/Weapons/Ostron/Zaw' && o.xp.get('/Lotus/Powersuits/Trapper/Trapper') === 450000 && o.countOf('/Lotus/Powersuits/Trapper/Trapper') === 1 &&
      flow.get(5) === 2 && flow.get(0) === 8 && O.index(null, null).held.size === 0 && O.pattern('(?i)/photobooth').test('/X/PhotoBooth/Y') && O.pattern('[') === null;
  });

  T('Owned: the game data says what a blueprint builds, which part goes into which item, which blueprints stay, and which names are look-alikes', () => {
    const tr = O.traits(FILES, CATALOGUE), o = O.index(INV, CONFIG);
    const vauban = O.masteryInfo(o, tr, '/Lotus/Powersuits/Trapper/Trapper'), kohm = O.masteryInfo(o, tr, '/Lotus/Weapons/Grineer/KuvaLich/KuvaKohm'), other = O.masteryInfo(o, tr, '/Lotus/Weapons/Tenno/Grimoire/TnDoppelgangerGrimoire');
    // Vauban: 450,000 XP at 1,000 a rank: sqrt(450) = 21.2 -> rank 21 of 30; mastered at 900,000. Kuva Kohm: 800,000 at 500: sqrt(1600) = 40 of 40, mastered.
    // The other Grimoire has no XP of its own: its look-alike's 450,000 at 500 a rank is rank 30, mastered.
    return tr.product.get('/Lotus/Types/Recipes/VaubanSystemsBlueprint') === '/Lotus/Types/Recipes/VaubanSystemsComponent' && tr.product.get('/Lotus/Types/Recipes/VaubanSystemsComponent') === '/Lotus/Powersuits/Trapper/Trapper' &&
      !tr.product.has('/Lotus/Types/Items/MiscItems/OrokinCell') && tr.reusable.has('/Lotus/Types/Recipes/CopriteAlloyBlueprint') && !tr.reusable.has('/Lotus/Types/Recipes/BratonBlueprint') &&
      tr.sameName('/Lotus/Weapons/Tenno/Grimoire/TnGrimoire').length === 2 && tr.sameName('/Lotus/Powersuits/Trapper/Trapper').length === 1 && tr.byName.get('kuva') === '/Lotus/Types/Items/MiscItems/Kuva' &&
      vauban.rank === 21 && vauban.max === 30 && !vauban.mastered && vauban.started && kohm.max === 40 && kohm.rank === 40 && kohm.mastered && other.mastered && other.rank === 30 &&
      O.masteryInfo(o, tr, '/Lotus/Types/Items/MiscItems/Kuva') === null && O.isPart('/Lotus/Types/Gameplay/Mechs/VoidrigItem') && !O.isPart('/Lotus/Types/Gameplay/Resources/X');
  });

  T('Shops: a price is read as what you pay in all, or either of two; a random price gives its ranges', () => {
    const both = S.prices({ cost: 100, currency: 'Orokin Ducats', extra: '+ 25,000 credits + 5 Kuva' }), either = S.prices({ cost: 10, currency: 'Emerald Talent', extra: 'or 10 Crimson Talent' });
    const none = S.prices({ extra: 'Price not published: see the game' }), rnd = S.randomPrice('Random price, two of: 600-750 Agnovidisc, 240-300 Laudavi, 40-60 Servoris'), bare = S.randomPrice('Random price');
    return both.main.length === 3 && both.main[1].cost === 25000 && both.main[1].currency === 'credits' && both.main[2].currency === 'Kuva' && both.options.length === 1 &&
      either.main.length === 1 && either.options.length === 2 && either.options[1][0].currency === 'Crimson Talent' && S.priceText(either) === '10 Emerald Talent or 10 Crimson Talent' &&
      S.priceText(both) === '100 Orokin Ducats + 25,000 credits + 5 Kuva' && none.main.length === 0 && none.options.length === 0 &&
      rnd.pick === 2 && rnd.parts.length === 3 && rnd.parts[1].lo === 240 && rnd.parts[1].hi === 300 && rnd.parts[1].name === 'Laudavi' && bare.pick === 0 && bare.parts.length === 0 && S.randomPrice('or 5 Kuva') === null;
  });

  T('Shops: what you hold of a currency: standing within the rank, credits, the shop\'s own, an item by name, and never a part taken for a currency', () => {
    const c = ctx(), cetus = c.report.factions.find(r => r.tag === 'CetusTag'), baro = c.report.factions.find(r => r.tag === 'BaroTag');
    // Ostrons: 80,000 at rank 3: 80,000 - 71,000 = 9,000 within the rank.
    return S.heldCurrency('CetusTag', cetus, 'standing', c) === 9000 && S.heldCurrency('BaroTag', baro, 'standing', c) === null && S.heldCurrency('BaroTag', baro, 'credits', c) === 30000 &&
      S.heldCurrency('BaroTag', baro, 'Orokin Ducats', c) === 250 && S.heldCurrency('CetusTag', cetus, 'Regal Aya', c) === 4 && S.heldCurrency('CetusTag', cetus, 'Laudavi', c) === 300 &&
      S.heldCurrency('CetusTag', cetus, 'Chassis', c) === null && S.heldCurrency('CetusTag', cetus, 'Harrow Chassis Blueprint', c) === 260 && S.heldCurrency('CetusTag', cetus, 'No Such Thing', c) === null &&
      S.currencyId('Kuva', c) === '/Lotus/Types/Items/MiscItems/Kuva';
  });

  T('Shops: owned, built, mastered and locked follow the game\'s own ways (a part in your Zaw is built; a reusable blueprint never is; a set needs every part)', () => {
    const c = ctx(), t = n => tileOf(c, 'CetusTag', n);
    const ruhang = t('Ruhang Blueprint'), systems = t('Vauban Systems Blueprint'), coprite = t('Coprite Alloy x20 Blueprint'), spear = t('Lanzo Fishing Spear'), pad = t('Energy Pad'), kuva = t('10,000 Kuva'),
      set = t('Glyph and Scene Set'), glyph = t('Glyph A'), braton = t('Braton Blueprint');
    return !ruhang.owned && ruhang.built && ruhang.usedIn === '/Lotus/Weapons/Ostron/Zaw' && ruhang.isBlueprint && !ruhang.locked && ruhang.afford === true &&
      systems.built && systems.finalId === '/Lotus/Powersuits/Trapper/Trapper' && systems.mastery.rank === 21 && systems.locked && systems.afford === false &&
      coprite.owned && coprite.reusable && !coprite.built && !coprite.productOwned &&
      spear.owned && !spear.stack && spear.count === 1 && !pad.owned && pad.stack && pad.count === 30 &&
      !kuva.linked && kuva.ids[0] === '/Lotus/Types/Items/MiscItems/Kuva' && !kuva.owned && kuva.count === 12000 && kuva.afford === false &&
      !set.owned && set.afford === true && glyph.owned && glyph.ids[0] === '/Lotus/Types/StoreItems/AvatarImages/GlyphA' && glyph.afford === true &&
      !braton.owned && !braton.built && braton.afford === null && t('Harrow Honoria').afford === true && t('Mystery Box').random.pick === 2 && t('Mystery Box').afford === null;
  });

  T('Shops: buy limits by the first rule that fits, with when they reset', () => {
    const c = ctx(), weekly = tileOf(c, 'SteelTag', 'Umbra Forma Blueprint').limit, kuva = tileOf(c, 'SteelTag', '10,000 Kuva').limit;
    // Friday 27 November 15:00 UTC: the week resets Monday 30 November 00:00; the day at 28 November 00:00; the 8 hours at 16:00.
    return weekly.short === '1/wk' && weekly.next === Date.UTC(2026, 10, 30) && kuva.short === '25/wk' && tileOf(c, 'BaroTag', 'Void Surplus').limit.short === '1/visit' &&
      tileOf(c, 'CetusTag', 'Echo-Lure').limit.short === 'once' && tileOf(c, 'CetusTag', 'Peppered Bait').limit.short === '3/day' && tileOf(c, 'CetusTag', 'Peppered Bait').limit.next === Date.UTC(2026, 10, 28) &&
      tileOf(c, 'CetusTag', 'Energy Pad').limit === null && S.rotationNext('8h', NOW) === Date.UTC(2026, 10, 27, 16) && S.rotationNext('week', Date.UTC(2026, 10, 30, 0, 0, 0)) === Date.UTC(2026, 11, 7);
  });

  T('Shops: what is in stock now: Teshin\'s eight-week loop, Baro only while he is here, fixed loops by their anchor, and "unknown" where nothing says', () => {
    // Weeks from Monday 16 November 2020 to 27 November 2026: 314 whole weeks; 314 mod 8 = 2.
    // Coda: days from 18 March 2025 to 27 November 2026 15:00 = 619.6; 619.6 / 4 = 154.9 -> turn 154; 154 mod 2 = 0: batch A.
    // Archon Shard: weeks from Monday 12 September 2022: 219.6 -> 219; 219 mod 3 = 0: the first shard.
    const here = ctx({ baro: { active: true, keys: new Set(['prismaskana']) }, acrithis: null, operations: () => 'none' }), away = ctx({ baro: { active: false, keys: new Set() }, acrithis: null, operations: () => 'none' }), blind = ctx();
    const order = S.sections(S.tiles('SteelTag', blind), null).map(s => s.title + '=' + s.tiles.length).join('|');
    return S.steelIndex(NOW) === 2 && S.steelIndex(Date.UTC(2020, 10, 16)) === 0 && S.steelIndex(Date.UTC(2020, 10, 23)) === 1 &&
      tileOf(blind, 'SteelTag', 'Umbra Forma Blueprint').state === 'out' && tileOf(blind, 'SteelTag', '10,000 Kuva').state === 'perm' &&
      tileOf(here, 'BaroTag', 'Prisma Skana').state === 'now' && tileOf(away, 'BaroTag', 'Prisma Skana').state === 'out' && tileOf(blind, 'BaroTag', 'Prisma Skana').state === 'unknown' && tileOf(blind, 'BaroTag', 'Void Surplus').state === 'perm' &&
      tileOf(blind, 'HexTag', 'Coda Hema').state === 'now' && tileOf(blind, 'HexTag', 'Coda Tysis').state === 'out' && tileOf(blind, 'HexTag', 'Arcane').state === 'perm' &&
      tileOf(blind, 'LabTag', 'Crimson Archon Shard').state === 'now' && tileOf(blind, 'LabTag', 'Azure Archon Shard').state === 'out' && tileOf(blind, 'CetusTag', 'Mystery Box').state === 'unknown' &&
      order === 'Rotating: not on sale now=2|Limited, and the limit resets=1';
  });

  T('Shops: a shop screen\'s headings, what the wares you lack cost in all, and the currencies they take', () => {
    const c = ctx(), list = S.tiles('CetusTag', c), cetus = c.report.factions.find(r => r.tag === 'CetusTag'), sec = S.sections(list, cetus);
    const tot = S.totals(list), cur = S.currencies('CetusTag', cetus, list, c), baro = S.sections(S.tiles('BaroTag', c), null).map(s => s.title).join('|');
    // Not owned, linked and priced: Ruhang 1,000 + Vauban Systems 20,000 + Energy Pad 100 + the set 10 Laudavi and 25,000 credits + Braton 250 Chassis + Harrow Honoria 250 + Echo-Lure 50 + Peppered Bait 50.
    const standing = tot.costs.find(x => x.currency === 'standing');
    return sec[0].title === 'Rotating: the game does not publish what is on sale' && sec.some(s => s.title === 'Limited, and the limit resets') && sec.some(s => s.title === 'Limited in total') &&
      sec.some(s => s.title === 'Rank 0: Neutral' && !s.locked) && sec.some(s => s.title === 'Rank 4: Surah' && s.locked) && sec[sec.length - 1].title === 'Available at any rank' &&
      tot.costs[0].currency === 'standing' && standing.cost === 1000 + 20000 + 100 + 50 + 50 && tot.wares === 8 && tot.costs.find(x => x.currency === 'credits').cost === 25000 &&
      cur[0].currency === 'standing' && cur[0].held === 9000 && cur.find(x => x.currency === 'Laudavi').wares === 3 && cur.find(x => x.currency === 'Chassis').held === null &&
      baro === 'Rotating: the game does not publish what is on sale|Limited, and the limit resets|Other' && S.tiles('NoSuchShop', c).length === 0;
  });

  T('Shops: the shopping list is matched back to today\'s wares, with what it costs per shop and how far short you are; "Can buy now" leaves out what you have, cannot pay for or cannot own', () => {
    const c = ctx({ baro: { active: false, keys: new Set() }, acrithis: null, operations: () => 'none' }), shops = c.table.shops;
    const find = (tag, name) => shops[tag].wares.find(w => w.name === name);
    const items = [S.listEntry('CetusTag', find('CetusTag', 'Vauban Systems Blueprint'), 5), S.listEntry('CetusTag', find('CetusTag', 'Ruhang Blueprint'), 6), S.listEntry('CetusTag', find('CetusTag', 'Lanzo Fishing Spear'), 7),
      S.listEntry('BaroTag', find('BaroTag', 'Sands of Inaros'), 8), { key: 'x', tag: 'CetusTag', vendor: '', name: 'No Longer Sold', cost: 1, currency: 'standing' },
      Object.assign(S.listEntry('CetusTag', find('CetusTag', 'Echo-Lure'), 9), { cost: 999 })];
    const list = S.shoppingList(items, c), standing = list.needs.find(n => n.tag === 'CetusTag' && n.currency === 'standing'), ducats = list.needs.find(n => n.currency === 'Orokin Ducats');
    // Yours already: the Ruhang blueprint (built, in your Zaw), the spear (owned) and Vauban Systems (you have levelled Vauban): 3.
    // Not yours: the Echo-Lure, 50 standing (found by name though its saved price changed); you hold 9,000 in the rank: enough. Baro: 100 ducats (250 held) + 25,000 credits (30,000 held): enough.
    const can = S.canBuyNow(c, null).map(x => x.tile.ware.name), hidden = S.canBuyNow(c, new Set([S.wareKey('CetusTag', find('CetusTag', 'Echo-Lure'))])).map(x => x.tile.ware.name);
    const forVauban = S.waresFor('/Lotus/Types/Recipes/VaubanSystemsComponent', c), forGlyph = S.waresFor('/Lotus/StoreItems/Types/StoreItems/AvatarImages/GlyphA', c);
    return S.wareKey('CetusTag', { name: 'A', cost: 5, currency: 'standing' }) === 'CetusTag||A|5|standing' && list.rows.length === 5 && list.missing === 1 && list.owned === 3 &&
      standing.sum === 50 && standing.held === 9000 && standing.short === 0 && standing.days === null && ducats.sum === 100 && ducats.short === 0 && list.needs.find(n => n.currency === 'credits').short === 0 &&
      can.join('|') === 'Sands of Inaros|Echo-Lure|Glyph and Scene Set|Harrow Honoria|Peppered Bait' && hidden.indexOf('Echo-Lure') < 0 && hidden.length === 4 &&
      forVauban.length === 1 && forVauban[0].ware.name === 'Vauban Systems Blueprint' && forGlyph.length === 2 && S.waresFor('/Lotus/Nothing', c).length === 0;
  });
})(window.PantheonTest);
