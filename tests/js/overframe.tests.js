// Tests for Overframe build links (app/js/engine/overframe.js), over a link made on overframe.gg's own page
// (2026-12-04) and a few of Overframe's numbers with the DE paths they stand for.
'use strict';

(function (T) {
  const O = window.PantheonOverframe;
  const LINK = 'https://overframe.gg/build/new/8025/narin/?bs=WzEsODAyNSwzMCwxLFtbNjk1LDEwLDBdLFs3OTIsMTAsMV0sWzc5NCw1LDJdLFs2NzYsNSwwXSxbNjc3LDUsM10sWzgwNiw1LDBdLFs1OTI1LDEwLDNdLFs4MDAsMTAsMV0sWzMwMyw1LDldLFs2NSw1LDBdLFs2NTYwLDUsMF0sWzc1ODEsNSwwXV1d';
  const tbl = O.table({ prefix: '/Lotus/', ids: [
    [8025, 'Powersuits/Duelist/Duelist'], [1177, 'Weapons/Tenno/Melee/Nikana/PrimeNikana'], [1225, 'Weapons/Tenno/Rifle/BratonPrime'],
    [695, 'Upgrades/Mods/Sets/Umbra/WarframeUmbraModC'], [792, 'Upgrades/Mods/Warframe/DualStat/CorruptedPowerEfficiencyWarframe'], [794, 'Upgrades/Mods/Warframe/DualStat/CorruptedRangePowerWarframe'],
    [676, 'Upgrades/Mods/Sets/Augur/WarframeAugurMessageMod'], [677, 'Upgrades/Mods/Sets/Augur/WarframeAugurReachMod'], [806, 'Upgrades/Mods/Warframe/AvatarAbilityRangeMod'],
    [5925, 'Upgrades/Mods/Warframe/Kahl/KahlAvatarPowerMaxMod'], [800, 'Upgrades/Mods/Warframe/Expert/AvatarAbilityDurationModExpert'], [303, 'Upgrades/Mods/Aura/EnemyArmorReductionAuraMod'],
    [65, 'Upgrades/Mods/OrokinChallenge/OrokinChallengeModCunning'], [6560, 'Upgrades/CosmeticEnhancers/Offensive/AbilityPowerOnFreeze'], [7581, 'Upgrades/CosmeticEnhancers/Utility/AbilityDurationOnCast'],
    [626, 'Upgrades/Mods/Rifle/WeaponDamageAmountMod'], [642, 'Upgrades/Mods/Rifle/WeaponNoiseReductionMod'], [878, 'Upgrades/Mods/Stances/NikanaStance'], [5505, 'Upgrades/CosmeticEnhancers/Primary/PrimaryOnKillCritChance'], 'bad', [9, 7]] });
  const L = p => '/Lotus/' + p;
  const ctx = {
    kindOf: p => (p === L('Powersuits/Duelist/Duelist') ? 'F' : /Melee/.test(p) ? 'M' : /Rifle\/Braton/.test(p) ? 'G' : null),
    nameOf: p => ({ [L('Powersuits/Duelist/Duelist')]: 'Narin' })[p] || '',
    isAura: p => /\/Aura\//.test(p), isArcane: p => /CosmeticEnhancers/.test(p),
    topRank: p => (/Umbra|Corrupted|Kahl|Expert|WeaponDamageAmount/.test(p) ? 10 : 5), newId: 'x1'
  };

  T('overframe: a link from Overframe\'s page is read: the item, its rank and Reactor, the eight mods in the game\'s order (Overframe\'s last is slot 1), aura, Exilus, two arcanes and every slot\'s polarity', () => {
    const p = O.parseLink(LINK), r = O.toBuild(p, tbl, ctx), b = r.build;
    return tbl.size === 19 && p.ok && p.itemId === 8025 && p.rank === 30 && p.reactor && p.slots.length === 12
      && r.ok && r.kind === 'F' && b.frame === L('Powersuits/Duelist/Duelist') && b.name === 'Narin (from Overframe)' && b.id === 'x1'
      && b.mods[0].id === L('Upgrades/Mods/Warframe/Expert/AvatarAbilityDurationModExpert') && b.mods[0].rank === 10 && b.mods[7].id === L('Upgrades/Mods/Sets/Umbra/WarframeUmbraModC')
      && b.mods[2].id === L('Upgrades/Mods/Warframe/AvatarAbilityRangeMod') && b.aura.id === L('Upgrades/Mods/Aura/EnemyArmorReductionAuraMod') && b.aura.rank === 5
      && b.exilus.id === L('Upgrades/Mods/OrokinChallenge/OrokinChallengeModCunning') && b.arcanes[0].id === L('Upgrades/CosmeticEnhancers/Offensive/AbilityPowerOnFreeze') && b.arcanes[1].rank === 5
      && b.polarities.mods.join() === 'AP_ATTACK,AP_TACTIC,,AP_TACTIC,,AP_DEFENSE,AP_ATTACK,' && b.polarities.aura === '' && b.polarities.exilus === ''
      && r.placed.length === 12 && r.unknown.length === 0 && r.left.length === 0;
  });

  T('overframe: a build made back into a link gives Overframe\'s own link, letter for letter', () => {
    const b = O.toBuild(O.parseLink(LINK), tbl, ctx).build, out = O.toLink('F', b, tbl, null, { slug: 'Narin' });
    return out.ok && out.url === LINK && out.missing.length === 0;
  });

  T('overframe: a gun has Exilus at 8 and its arcane at 9; a melee weapon its stance at 8, Exilus at 9 and arcane at 10; an empty slot keeps its polarity', () => {
    const gun = { weapon: L('Weapons/Tenno/Rifle/BratonPrime'), mods: [{ id: L('Upgrades/Mods/Rifle/WeaponDamageAmountMod'), rank: 10 }, null, null, null, null, null, null, null],
      exilus: { id: L('Upgrades/Mods/Rifle/WeaponNoiseReductionMod'), rank: 3 }, arcane: { id: L('Upgrades/CosmeticEnhancers/Primary/PrimaryOnKillCritChance'), rank: 5 }, polarities: { mods: ['', 'AP_TACTIC'], exilus: 'AP_TACTIC' } };
    const g = O.toLink('W', gun, tbl, 'G', {}), back = O.parseLink(g.url), gb = O.toBuild(back, tbl, ctx).build;
    const melee = { weapon: L('Weapons/Tenno/Melee/Nikana/PrimeNikana'), mods: [], stance: { id: L('Upgrades/Mods/Stances/NikanaStance'), rank: 3 } };
    const m = O.parseLink(O.toLink('W', melee, tbl, 'M', { reactor: false, rank: 25 }).url);
    return g.ok && back.slots.length === 10 && back.slots[7][0] === 626 && back.slots[6].join() === '0,0,3' && back.slots[8].join() === '642,3,3' && back.slots[9][0] === 5505
      && gb.mods[0].rank === 10 && gb.mods[1] === null && gb.polarities.mods[1] === 'AP_TACTIC' && gb.exilus.rank === 3 && gb.arcane.id === L('Upgrades/CosmeticEnhancers/Primary/PrimaryOnKillCritChance')
      && m.slots.length === 11 && m.slots[8][0] === 878 && m.rank === 25 && !m.reactor;
  });

  T('overframe: what cannot be read is said, never guessed: a saved-build link, a link with no build, a damaged or unknown build, an item or mod not in the list', () => {
    const say = t => O.parseLink(t).error || '';
    const unknownMod = O.toBuild(O.parseLink('?bs=' + btoa(JSON.stringify([1, 8025, 30, 1, [[123456, 3, 0], [303, 5, 9]]]))), tbl, ctx);
    const unknownItem = O.toBuild(O.parseLink('bs=' + btoa(JSON.stringify([1, 99999, 30, 1, []]))), tbl, ctx);
    const auraInModSlot = O.toBuild(O.parseLink('?bs=' + btoa(JSON.stringify([1, 8025, 30, 1, [[303, 5, 0]]]))), tbl, ctx);
    const missing = O.toLink('F', { frame: L('Powersuits/Duelist/Duelist'), mods: [{ id: '/Lotus/Upgrades/Mods/Nothing', rank: 1 }] }, tbl, null, {});
    return /saved on Overframe/.test(say('https://overframe.gg/build/123456/narin/')) && /no build in it/.test(say('https://overframe.gg/')) && /could not be read/.test(say('?bs=%%%'))
      && /does not know/.test(say('?bs=' + btoa('[2,1,30,1,[]]'))) && /Paste/.test(say('  ')) && !O.parseLink('x'.repeat(5000)).ok
      && unknownMod.ok && unknownMod.unknown.join() === '123456' && unknownMod.build.mods[7] === null
      && !unknownItem.ok && /99999/.test(unknownItem.error) && auraInModSlot.build.mods[7] === null && auraInModSlot.left.length === 1
      && missing.ok && missing.missing.join() === '/Lotus/Upgrades/Mods/Nothing' && !O.toLink('F', { frame: '/Lotus/Powersuits/Nobody' }, tbl).ok;
  });
})(window.PantheonTest);

(function (T) {
  const O = window.PantheonOverframe, Lo = window.PantheonLoadout;
  // A loadout made on overframe.gg's page (2026-12-04): Narin with mods, and an item in every other slot.
  const LOADOUT = 'https://overframe.gg/build/new/8025/narin/?bs=WzEsNTMxOCwzMCwxLFtbMCwwLDJdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF1dXQ==&slot=SpaceMelee&loadout=Suits:WzEsODAyNSwzMCwxLFtbNjk1LDEwLDBdLFs3OTIsMTAsMV0sWzc5NCw1LDJdLFs2NzYsNSwwXSxbNjc3LDUsM10sWzgwNiw1LDBdLFs1OTI1LDEwLDNdLFs4MDAsMTAsMV0sWzMwMyw1LDldLFs2NSw1LDBdLFs2NTYwLDUsMF0sWzc1ODEsNSwwXV1d,LongGuns:WzEsMTIyNSwzMCwxLFtbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwzXSxbMCwwLDBdXV0%3D,Melee:WzEsMTE3NywzMCwxLFtbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDJdLFswLDAsMV0sWzAsMCwxXSxbMCwwLDBdLFswLDAsMF1dXQ%3D%3D,Sentinels:WzEsMjIzOSwzMCwxLFtbMCwwLDVdLFswLDAsMF0sWzAsMCwyXSxbMCwwLDBdLFswLDAsNV0sWzAsMCw1XSxbMCwwLDFdLFsyNTAsNSwwXSxbMjM1LDUsMF0sWzEzOTEsNSw1XV1d,Pistols:WzEsOTA2LDMwLDEsW1swLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDFdLFswLDAsMF1dXQ%3D%3D,HeavyWeapons:WzEsNzQ4MSwzMCwxLFtbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDNdLFswLDAsMV0sWzAsMCwwXSxbMCwwLDBdXV0%3D,SentinelWeapons:WzEsNTg2NCwzMCwxLFtbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF1dXQ%3D%3D,MechGuns:WzEsNzQ4MSwzMCwxLFtbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDNdLFswLDAsMV0sWzAsMCwwXSxbMCwwLDBdXV0%3D,MechSuits:WzEsNTE1OCw0MCwxLFtbMCwwLDFdLFswLDAsMl0sWzAsMCwwXSxbMCwwLDNdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXV1d,SpaceSuits:WzEsMywzMCwxLFtbMCwwLDFdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMV1dXQ%3D%3D,SpaceGuns:WzEsMTA2NywzMCwxLFtbMCwwLDNdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdLFswLDAsMF0sWzAsMCwwXSxbMCwwLDBdXV0%3D';
  const ids = [[8025, 'Powersuits/Duelist/Duelist'], [1225, 'Weapons/Tenno/Rifle/BratonPrime'], [1177, 'Weapons/Tenno/Melee/Nikana/PrimeNikana'], [2239, 'Types/Sentinels/SentinelPowersuits/PrimeCarrierPowerSuit'],
    [906, 'Weapons/Tenno/Pistols/Acrid'], [7481, 'Weapons/Tenno/Archwing/Primary/Arbucep'], [5864, 'Types/Sentinels/SentinelWeapons/Akaten'], [5158, 'Powersuits/EntratiMech/ThanoTech'],
    [3, 'Powersuits/Archwing/DemolitionJetPack/DemolitionJetPack'], [1067, 'Weapons/Tenno/Archwing/Primary/Corvas'], [5318, 'Weapons/Tenno/Archwing/Melee/Ironbride'],
    [695, 'Upgrades/Mods/Sets/Umbra/WarframeUmbraModC'], [303, 'Upgrades/Mods/Aura/EnemyArmorReductionAuraMod'], [6560, 'Upgrades/CosmeticEnhancers/Offensive/AbilityPowerOnFreeze'],
    [792, 'Upgrades/Mods/Warframe/DualStat/CorruptedPowerEfficiencyWarframe'], [794, 'Upgrades/Mods/Warframe/DualStat/CorruptedRangePowerWarframe'], [676, 'Upgrades/Mods/Sets/Augur/WarframeAugurMessageMod'], [677, 'Upgrades/Mods/Sets/Augur/WarframeAugurReachMod'], [806, 'Upgrades/Mods/Warframe/AvatarAbilityRangeMod'], [5925, 'Upgrades/Mods/Warframe/Kahl/KahlAvatarPowerMaxMod'], [800, 'Upgrades/Mods/Warframe/Expert/AvatarAbilityDurationModExpert'], [65, 'Upgrades/Mods/OrokinChallenge/OrokinChallengeModCunning'], [7581, 'Upgrades/CosmeticEnhancers/Utility/AbilityDurationOnCast'],
    [250, 'Upgrades/Mods/Sentinel/SentinelVacuumMod'], [235, 'Upgrades/Mods/Sentinel/SentinelAssaultMod'], [1391, 'Upgrades/Mods/Sentinel/Precepts/CarrierAssaultMode']];
  const tbl = O.table({ prefix: '/Lotus/', ids });
  const L = p => '/Lotus/' + p, ctx = { isArcane: p => /CosmeticEnhancers/.test(p), isAura: p => /\/Aura\//.test(p), topRank: () => 10, nameOf: () => '' };

  T('overframe: a whole loadout link: the item shown (its slot), and every other item by its slot, each read into the build its Pantheon slot keeps', () => {
    const got = O.parseLoadout(LOADOUT), of = got.items.map(i => i.of).join();
    const r = got.items.map(i => O.itemBuild(i.of, i.parsed, tbl, ctx)), by = s => r.find(x => x.ok && x.slot === s);
    const frame = by('frame'), carrier = by('companion'), mech = by('necramech'), aw = by('archwing'), melee = by('archwingMelee');
    return got.ok && got.items.length === 12 && of === 'SpaceMelee,Suits,LongGuns,Melee,Sentinels,Pistols,HeavyWeapons,SentinelWeapons,MechGuns,MechSuits,SpaceSuits,SpaceGuns'
      && r.every(x => x.ok) && frame.build.frame === L('Powersuits/Duelist/Duelist') && frame.build.mods[7].id === L('Upgrades/Mods/Sets/Umbra/WarframeUmbraModC') && frame.build.arcanes[0].id === L('Upgrades/CosmeticEnhancers/Offensive/AbilityPowerOnFreeze')
      && carrier.build.kind === 'companion' && carrier.build.mods.length === 10 && carrier.build.mods[0].id === L('Upgrades/Mods/Sentinel/Precepts/CarrierAssaultMode') && carrier.build.mods[2].id === L('Upgrades/Mods/Sentinel/SentinelVacuumMod') && carrier.build.mods[9] === null
      && mech.build.kind === 'vehicle' && mech.build.mods.length === 12 && aw.build.mods.length === 8 && melee.build.weapon === L('Weapons/Tenno/Archwing/Melee/Ironbride') && by('archgun').build.weapon === L('Weapons/Tenno/Archwing/Primary/Arbucep')
      && by('companionWeapon').build.weapon === L('Types/Sentinels/SentinelWeapons/Akaten') && by('melee').build.polarities.mods[0] === 'AP_ATTACK' && by('melee').build.polarities.mods[1] === 'AP_DEFENSE' && by('melee').build.polarities.stance === 'AP_ATTACK';
  });

  T('overframe: a loadout written back as a link gives the same items and mods in every slot, the Warframe shown and in the address', () => {
    const got = O.parseLoadout(LOADOUT), builds = {};
    for (const i of got.items) { const r = O.itemBuild(i.of, i.parsed, tbl, ctx); if (r.ok) builds[r.slot] = r.build; }
    const out = O.toLoadoutLink(builds, tbl, { slug: 'Narin' }), back = O.parseLoadout(out.url);
    const same = back.items.every(i => { const a = got.items.find(x => x.of === i.of); return a && JSON.stringify(a.parsed.slots.map(s => [s[0], s[0] ? s[1] : 0])) === JSON.stringify(i.parsed.slots.map(s => [s[0], s[0] ? s[1] : 0])); });
    return out.ok && out.items === 12 && /^https:\/\/overframe\.gg\/build\/new\/8025\/narin\/\?bs=/.test(out.url) && back.items[0].of === 'Suits' && back.items.length === 12 && same && out.skipped.length === 0
      && !O.toLoadoutLink({}, tbl).ok && O.toLoadoutLink({ kdrive: { item: L('Nothing') } }, tbl).ok === false;
  });

  T('loadout: a slot keeps a build of its own between visits, checked (paths, ranks, polarities), and reads it as a config', () => {
    const b = { name: 'X <b>', frame: L('Powersuits/Duelist/Duelist'), mods: [{ id: L('Upgrades/Mods/Sets/Umbra/WarframeUmbraModC'), rank: 99 }, { id: 'javascript:1', rank: 1 }], aura: { id: L('Upgrades/Mods/Aura/EnemyArmorReductionAuraMod'), rank: 5 },
      arcanes: [{ id: L('Upgrades/CosmeticEnhancers/Offensive/AbilityPowerOnFreeze'), rank: 5 }], polarities: { mods: ['AP_ATTACK', 'bad"'], aura: 'AP_ANY' } };
    const lo = { source: 'own', name: 'From Overframe', slots: { frame: { itemId: '', type: L('Powersuits/Duelist/Duelist'), config: null, build: b }, primary: { itemId: '', type: L('Weapons/Tenno/Rifle/BratonPrime'), config: null, build: { weapon: 'nope' } } } };
    const back = Lo.fromSaved(JSON.parse(JSON.stringify(Lo.toSaved(lo, { tab: 'main' })))).loadout, kb = back.slots.frame.build, cfg = Lo.configOf(kb);
    return kb.mods[0].rank === 30 && kb.mods[1] === null && kb.name === 'X  b ' && kb.polarities.mods.join() === 'AP_ATTACK,,,,,,,' && kb.polarities.aura === 'AP_ANY' && !back.slots.primary.build
      && cfg.mods[0].type === L('Upgrades/Mods/Sets/Umbra/WarframeUmbraModC') && cfg.aura.rank === 5 && cfg.arcanes.length === 1 && cfg.fromLink
      && Lo.configOf({ kind: 'companion', item: L('Types/Sentinels/SentinelPowersuits/PrimeCarrierPowerSuit'), mods: new Array(9).fill(null).concat([{ id: L('Upgrades/Mods/Sentinel/SentinelVacuumMod'), rank: 3 }]) }).extra.length === 1;
  });
})(window.PantheonTest);
(function (T) {
  const O = window.PantheonOverframe, Lo = window.PantheonLoadout, L = p => '/Lotus/' + p;
  const tbl = O.table({ prefix: '/Lotus/', ids: [[1225, 'Weapons/Tenno/Rifle/BratonPrime'], [626, 'Upgrades/Mods/Rifle/WeaponDamageAmountMod'], [5856, 'Types/Friendly/Pets/ZanukaPets/ZanukaPetParts/ZanukaPetPartHeadB'], [250, 'Upgrades/Mods/Sentinel/SentinelVacuumMod']] });
  const TIERS = [['evo2:Daring Reverie', 'evo2:Munitions Grit'], ['evo3:Mercenary Chamber', "evo3:Void's Guidance", 'evo3:Gunsmoke Pick Up'], ['evo4:Critical Parallel', 'evo4:Prelude of Might', "evo4:Survivor's Edge"]];
  const ctx = { isArcane: () => false, topRank: () => 10, perkTiers: p => (p === L('Weapons/Tenno/Rifle/BratonPrime') ? TIERS : []) };
  T('overframe: an Incarnon weapon\'s evolutions travel: Overframe\'s [null, null, [1, 2, 3]] (each tier\'s perk by its place) is Daring Reverie, Void\'s Guidance, Survivor\'s Edge with the Incarnon form on, and back the same; a tier left empty is 0', () => {
    // Made on Overframe's page 2026-12-04: Braton Prime, Incarnon on, those three picked.
    const p = O.parseLink('?bs=' + btoa(JSON.stringify([1, 1225, 30, 1, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [626, 10, 0], [0, 0, 3], [0, 0, 0]], null, null, [1, 2, 3]])));
    const b = O.toBuild(p, tbl, Object.assign({ kindOf: () => 'G' }, ctx)).build;
    const back = O.parseLink(O.toLink('W', b, tbl, 'G', { perkTiers: ctx.perkTiers }).url), half = O.parseLink(O.toLink('W', Object.assign({}, b, { perks: [null, "evo3:Void's Guidance", null] }), tbl, 'G', { perkTiers: ctx.perkTiers }).url);
    const plain = O.parseLink(O.toLink('W', { weapon: b.weapon, mods: [] }, tbl, 'G', { perkTiers: ctx.perkTiers }).url);
    const kept = Lo.cleanBuild(b);
    return p.incarnon && p.evo.join() === '1,2,3' && b.perks.join('|') === "evo2:Daring Reverie|evo3:Void's Guidance|evo4:Survivor's Edge" && b.use.evo === true
      && back.incarnon && back.evo.join() === '1,2,3' && half.evo.join() === '0,2,0' && !plain.incarnon && plain.evo.length === 0
      && kept.perks.length === 3 && kept.use.evo === true;
  });
  T('overframe: a companion\'s slot polarities travel in its link (its mods in reverse, as on the Carrier), and a Hound is its head part', () => {
    const r = O.itemBuild('Sentinels', O.parseLink('?bs=' + btoa(JSON.stringify([1, 5856, 30, 1, [[0, 0, 5], [0, 0, 0], [0, 0, 2], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [250, 5, 1], [0, 0, 0]]]))), tbl, ctx);
    const code = O.itemCode('companion', r.build, tbl, {}, []), back = JSON.parse(atob(code[1]));
    return r.ok && r.item === L('Types/Friendly/Pets/ZanukaPets/ZanukaPetParts/ZanukaPetPartHeadB') && r.build.mods[1].id === L('Upgrades/Mods/Sentinel/SentinelVacuumMod')
      && r.build.polarities.mods[1] === 'AP_ATTACK' && r.build.polarities.mods[9] === 'AP_PRECEPT' && r.build.polarities.mods[7] === 'AP_DEFENSE'
      && code[0] === 'Sentinels' && back[1] === 5856 && JSON.stringify(back[4][0]) === '[0,0,5]' && JSON.stringify(back[4][8]) === '[250,5,1]' && JSON.stringify(back[4][2]) === '[0,0,2]'
      && Lo.cleanBuild(r.build).polarities.mods[9] === 'AP_PRECEPT';
  });
})(window.PantheonTest);
(function (T) {
  const O = window.PantheonOverframe, Lo = window.PantheonLoadout, L = p => '/Lotus/' + p;
  const tbl = O.table({ prefix: '/Lotus/', ids: [[20, 'Powersuits/Excalibur/ExcaliburUmbra'], [2398, 'Powersuits/Excalibur/Melee/DoomSwordUmbra'], [4245, 'Weapons/Grineer/Bows/GrnBow/GrnBowWeapon'], [626, 'Upgrades/Mods/Rifle/WeaponDamageAmountMod'],
    [2679, 'Powersuits/MonkeyKing/WukongPrime'], [7157, 'Types/Friendly/Pets/BeastWeapons/HurasPetWeapon'], [2226, 'Types/Sentinels/SentinelPowersuits/FurtiveKubrowPetPowerSuit'], [5864, 'Types/Sentinels/SentinelWeapons/Akaten'], [345, 'Upgrades/Mods/Melee/Maul'], [999, 'Upgrades/Mods/Posture/ProtectorPosture']],
    abilities: [[7782, 'Powersuits/Rhino/Abilities/RhinoRoarAbility', 'Roar']] });
  const ctx = { isArcane: () => false, topRank: () => 10, exaltedKind: p => (/DoomSword/.test(p) ? 'M' : null) };
  const b64 = a => btoa(JSON.stringify(a));
  T('overframe: a Warframe\'s Helminth ability ([its slot from 0, Overframe\'s number]: Roar in slot 2 is [1, 7782]) and a weapon\'s Valence bonus (["3", 0.6] is Heat 60%) come in and go out', () => {
    const f = O.toBuild(O.parseLink('bs=' + b64([1, 20, 30, 1, [], [1, 7782]])), tbl, Object.assign({ kindOf: () => 'F' }, ctx)).build;
    const w = O.toBuild(O.parseLink('bs=' + b64([1, 4245, 30, 1, [[626, 5, 0]], ['3', 0.6]])), tbl, Object.assign({ kindOf: () => 'G' }, ctx)).build;
    const fb = JSON.parse(atob(decodeURIComponent(O.toLink('F', f, tbl, null, {}).url.split('bs=')[1])));
    const wb = JSON.parse(atob(decodeURIComponent(O.toLink('W', w, tbl, 'G', {}).url.split('bs=')[1])));
    const both = JSON.parse(atob(decodeURIComponent(O.toLink('W', Object.assign({}, w, { perks: ['a'], use: { evo: true } }), tbl, 'G', { perkTiers: () => [['a', 'b']] }).url.split('bs=')[1])));
    const none = JSON.parse(atob(decodeURIComponent(O.toLink('W', Object.assign({}, w, { perks: ['b'], valence: { element: '' } }), tbl, 'G', { perkTiers: () => [['a', 'b']] }).url.split('bs=')[1])));
    return f.helminth.ability === 'Roar' && f.helminth.slot === 2 && JSON.stringify(fb[5]) === '[1,7782]' && w.valence.element === 'Heat' && w.valence.percent === 60 && JSON.stringify(wb[5]) === '["3",0.6]'
      && JSON.stringify(both.slice(5)) === '[["3",0.6],null,[1]]' && JSON.stringify(none.slice(5)) === '[null,null,[2]]'
      && Lo.cleanBuild(f).helminth.ability === 'Roar' && Lo.cleanBuild(w).valence.element === 'Heat';
  });
  T('overframe: a loadout\'s exalted weapon (Exalted1, laid out as a melee weapon) and a beast\'s claws (in the companion weapon\'s place, its Posture mod at 8) go to their own slots, and back', () => {
    const link = 'https://overframe.gg/build/new/20/x/?bs=' + b64([1, 20, 30, 1, []]) + '&slot=Suits&loadout=Exalted1:' + encodeURIComponent(b64([1, 2398, 30, 1, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [345, 3, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]]))
      + ',SentinelWeapons:' + encodeURIComponent(b64([1, 7157, 30, 1, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [345, 3, 1], [999, 3, 5]]]));
    const got = O.parseLoadout(link), r = got.items.map(i => O.itemBuild(i.of, i.parsed, tbl, ctx)), by = s => r.find(x => x.ok && x.slot === s);
    const ex = by('exalted'), claws = by('companionClaws');
    const builds = { frame: by('frame').build, exalted: ex.build, companionClaws: claws.build, companionWeapon: { weapon: L('Types/Sentinels/SentinelWeapons/Akaten'), mods: [] } };
    const out = O.toLoadoutLink(builds, tbl, { exaltedKind: ctx.exaltedKind }), back = O.parseLoadout(out.url), sw = back.items.filter(i => i.of === 'SentinelWeapons');
    return ex.build.weapon === L('Powersuits/Excalibur/Melee/DoomSwordUmbra') && ex.build.mods[0].id === L('Upgrades/Mods/Melee/Maul') && claws.build.weapon === L('Types/Friendly/Pets/BeastWeapons/HurasPetWeapon')
      && claws.build.mods[0].rank === 3 && claws.build.exilus.id === L('Upgrades/Mods/Posture/ProtectorPosture') && claws.build.polarities.exilus === 'AP_PRECEPT'
      && out.ok && back.items.some(i => i.of === 'Exalted1' && i.parsed.slots.length === 11) && sw.length === 1 && sw[0].parsed.itemId === 7157 && sw[0].parsed.slots.length === 9 && sw[0].parsed.slots[8][0] === 999;
  });
})(window.PantheonTest);
(function (T) {
  const O = window.PantheonOverframe, Lo = window.PantheonLoadout;
  T('overframe: a riven travels in its slot: type, rank, polarity, three positives and a negative as Overframe\'s stat numbers with their rolls (0 the least, 1 the most), and back the same', () => {
    // Made in Overframe's riven editor on a Braton Prime, 2026-12-04: Damage 185.6 (roll 0.4994), Electricity 100, Multishot at its most, Zoom -50; Mastery Rank 12, Madurai, 5 rerolls.
    const slot = [2499, 8, 0, [[37, 0.49941749782655936], [26, 0.43827160493827144], [38, 1]], [46, 0.13009263889351924], 12, 1, 5];
    const tbl = O.table({ prefix: '/Lotus/', ids: [[1225, 'Weapons/Tenno/Rifle/BratonPrime']] });
    const ctx = { kindOf: () => 'G', isArcane: () => false, rivenStat: (type, short, rank, b, c, curse, roll) => ({ tag: 'Weapon' + short + 'Mod', value: (curse ? -1 : 1) * (1 + roll) }) };
    const r = O.toBuild(O.parseLink('bs=' + btoa(JSON.stringify([1, 1225, 30, 1, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], slot, [0, 0, 0], [0, 0, 0]]]))), tbl, ctx), b = r.build;
    const back = JSON.parse(atob(decodeURIComponent(O.toLink('W', b, tbl, 'G', {}).url.split('bs=')[1])))[4][7];
    const typed = Object.assign({}, b, { riven: Object.assign({}, b.riven, { stats: b.riven.stats.map((s, i) => (i === 0 ? Object.assign({}, s, { roll: null }) : s)) }) });
    const viaValue = JSON.parse(atob(decodeURIComponent(O.toLink('W', typed, tbl, 'G', { rivenRoll: () => 0.25 }).url.split('bs=')[1])))[4][7];
    const kept = Lo.cleanBuild(b);
    return b.mods[0].id === '/Lotus/Upgrades/Mods/Randomized/LotusRifleRandomModRare' && b.mods[0].riven && b.riven.rank === 8 && b.riven.polarity === 'AP_ATTACK' && b.riven.mr === 12 && b.riven.rerolls === 5
      && b.riven.stats.map(s => s.tag).join() === 'WeaponDamageAmountMod,WeaponElectricityDamageMod,WeaponFireIterationsMod,WeaponZoomFovMod' && b.riven.stats[3].curse && Math.abs(b.riven.stats[0].roll - 0.4994) < 1e-3
      && JSON.stringify(back) === JSON.stringify(slot) && viaValue[3][0][1] === 0.25 && kept.riven.stats.length === 4 && kept.riven.polarity === 'AP_ATTACK'
      && O.RIVEN_STATS[2498][1] === 'MeleeDamage' && O.RIVEN_STATS[2498][165] === 'MeleeComboBonusOnHit' && O.RIVEN_STATS[2500][69] === 'FactionDamageInfested' && O.RIVEN_STATS[2504][161] === 'ZoomFov';
  });
})(window.PantheonTest);