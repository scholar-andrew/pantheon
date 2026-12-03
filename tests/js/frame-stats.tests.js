// Tests for a Warframe's health, shields, armour, energy and sprint speed (app/js/engine/frame-stats.js, plan 20
// step 2a, s41). Base numbers are DE's ExportWarframes fields for each frame (rank 0); the expected rank-30 numbers
// and the worked examples are the WARFRAME Wiki's own (frame infoboxes, and the Vitality, Shield, Energy Capacity,
// Armor, Archon Shard and Helminth pages, read 2026-11-25).
'use strict';

(function (T) {
  const F = window.PantheonFrameStats;
  const close = (a, b, eps) => Math.abs(a - b) < (eps || 1e-9);
  const suit = (name, health, shield, armor, power, sprintSpeed) => ({ uniqueName: '/Test/Powersuits/' + name.replace(/\W/g, ''), name, health, shield, armor, power, sprintSpeed, productCategory: 'Suits' });
  const FRAMES = {
    Excalibur: suit('Excalibur', 270, 270, 240, 100, 1),
    Inaros: suit('Inaros', 2110, 0, 240, 100, 1),
    Hildryn: suit('Hildryn', 180, 1280, 315, 0, 1),
    Saryn: suit('Saryn', 365, 270, 240, 175, 0.94999999),
    'Rhino Prime': suit('Rhino Prime', 270, 455, 290, 100, 1),
    'Excalibur Umbra': suit('Excalibur Umbra', 270, 270, 315, 175, 1),
    Kullervo: suit('Kullervo', 1005, 0, 550, 175, 1.1),
    Frost: suit('Frost', 270, 450, 300, 100, 1),
    'Volt Prime': suit('Volt Prime', 270, 455, 135, 200, 1)
  };
  const at30 = n => F.baseStats(FRAMES[n]).rank30;
  const same = (s, h, sh, a, e) => s.health === h && s.shield === sh && s.armor === a && s.energy === e;
  const mod = (name, lines, extra) => ({ mod: Object.assign({ name, uniqueName: '/Test/Mods/' + name.replace(/\W/g, ''), levelStats: [{ stats: lines }] }, extra || {}), rank: 0 });

  T('frame stats: rank 30 as the wiki\'s infoboxes show it: Excalibur 370 / 370 / 240 / 150, Saryn 465 / 370 / 240 / 225 (sprint 0.95), Rhino Prime 370 / 555 / 290 / 150, Excalibur Umbra 370 / 370 / 315 / 225', () => {
    const saryn = at30('Saryn');
    return same(at30('Excalibur'), 370, 370, 240, 150) && same(saryn, 465, 370, 240, 225) && saryn.sprint === 0.95 &&
      same(at30('Rhino Prime'), 370, 555, 290, 150) && same(at30('Excalibur Umbra'), 370, 370, 315, 225) && !F.baseStats(FRAMES.Excalibur).exception;
  });
  T('frame stats: the wiki\'s rank-up exceptions: Inaros +200 health and no shields (2310 / 0); Hildryn +500 shields and no energy (280 / 1780 / 0); Kullervo +100 armour (650); Volt Prime +100 energy (300)', () => {
    return same(at30('Inaros'), 2310, 0, 240, 150) && same(at30('Hildryn'), 280, 1780, 315, 0) && at30('Kullervo').armor === 650 && at30('Kullervo').health === 1205 &&
      at30('Volt Prime').energy === 300 && F.baseStats(FRAMES.Hildryn).exception && Object.keys(F.RANK_UP_EXCEPTIONS).length === 31;
  });
  T('frame stats: only Warframes are read from ExportWarframes (Archwings and Necramechs left out), by name', () => {
    const list = F.fromExport({ ExportWarframes: [FRAMES.Saryn, FRAMES.Excalibur, Object.assign(suit('Odonata', 300, 300, 50, 100, 1), { productCategory: 'SpaceSuits' })] });
    return list.length === 2 && list[0].name === 'Excalibur' && F.forRow({ entry: FRAMES.Inaros }).rank30.health === 2310 && F.forRow({ entry: { name: 'Braton', productCategory: 'LongGuns' } }) === null;
  });

  T('frame stats: a number DE writes with a thousands comma is one number: Arcane Tanker rank 5 "+1,200 Armor" is +1200 (it read +200), conditional', () => {
    const t = F.statLines(['On Archgun Equipped:\r\n+1,200 Armor for 60s\r\n+1 Arcane Revive', '+1 Arcane Revive'])[0];
    return t && t.stat === 'armor' && t.kind === 'flat' && t.value === 1200 && t.conditional;
  });
  T('frame stats: DE\'s mod text read: Vitality +100% health, Primed Vigor shields and health, Armored Agility sprint and armour, Catalyzing Shields x0.2; healing, pickups, spawn energy, recharge, enemy auras and companions\' numbers are not capacity', () => {
    const L = x => F.statLines([].concat(x));
    const vigor = L(['+75% Shield Capacity', '+75% Health']), agility = L('+15% Sprint Speed | +40% Armor'.split(' | '));
    const conv = L('Health Orbs grant 450 Armor, stacking up to 3x. Taking damage will consume a stack after 3s.')[0];
    const none = ['Health pickups give +110% Energy. Energy pickups give +110% Health.', '+100% Maximum Energy is filled on Spawn', '+90% Shield Recharge', 'Enemies lose -18% Armor',
      'Gain 6% Ability Strength for every 250 Max Health up to 72%.', 'Squad\'s Companions receive +300 Health and +180 Armor', 'On Void Mode:\r\nHeal Warframes within 30m by 25% Health/s.',
      '+5 Health Regen/s', 'Regenerative Molt Augment: After casting Molt, Saryn regenerates 50 Health/s for 10s.'].every(t => L(t).length === 0);
    const vit = L('+100% Health')[0], cat = L('x0.20 Max Shield Capacity')[0], blessing = L('On Health Pickup:\r\n+24 Max Health. Stacks up to 50x.\r\n+1 Arcane Revive')[0];
    return vit.stat === 'health' && vit.kind === 'percent' && close(vit.value, 1) && !vit.conditional &&
      vigor.length === 2 && vigor[0].stat === 'shield' && vigor[1].stat === 'health' && close(vigor[1].value, 0.75) &&
      agility[0].stat === 'sprint' && close(agility[0].value, 0.15) && agility[1].stat === 'armor' && close(agility[1].value, 0.4) &&
      cat.kind === 'times' && close(cat.value, 0.2) && conv.stat === 'armor' && conv.kind === 'flat' && conv.value === 1350 && conv.conditional &&
      blessing.stat === 'health' && blessing.value === 1200 && blessing.conditional && L('+30 Shield Capacity')[0].kind === 'flat' && none;
  });

  T('frame stats: wiki\'s Vitality example: Frost 270 health, 370 at rank 30, max Vitality doubles it to 740', () => {
    const r = F.build(F.baseStats(FRAMES.Frost), { mods: [mod('Vitality', ['+100% Health'])] });
    return r.base.health === 370 && r.stats.health === 740 && r.sources.length === 1 && r.sources[0].counted;
  });
  T('frame stats: wiki\'s Shield example: Hildryn 1780 x (1 + Redirection 1 + Primed Vigor 0.75 + Elemental Ward 0.3) = 5429; without the Ward 4895', () => {
    const mods = [mod('Redirection', ['+100% Shield Capacity']), mod('Primed Vigor', ['+75% Shield Capacity', '+75% Health'])];
    const ward = mod('Ward stand-in', ['+30% Shield Capacity']);
    const h = F.baseStats(FRAMES.Hildryn);
    return F.build(h, { mods }).stats.shield === 4895 && close(F.build(h, { mods: mods.concat([ward]) }).stats.shield, 5429) && F.build(h, { mods }).stats.health === 280 * 1.75;
  });
  T('frame stats: wiki\'s Energy example: Volt Prime 300 energy; Flow 600, Primed Flow 855; Primed Flow + Entropy 0.25 + a Tauforged Azure shard (+75 after all bonuses) = 1005', () => {
    const v = F.baseStats(FRAMES['Volt Prime']);
    const pf = mod('Primed Flow', ['+185% Energy Max']), entropy = mod('Entropy stand-in', ['+25% Energy Max']);
    const shards = [{ colour: 'Azure', tauforged: true, stat: 'Energy Max' }];
    return F.build(v, { mods: [mod('Flow', ['+100% Energy Max'])] }).stats.energy === 600 && close(F.build(v, { mods: [pf] }).stats.energy, 855) &&
      close(F.build(v, { mods: [pf, entropy], shards }).stats.energy, 1005);
  });
  T('frame stats: wiki\'s Armor rule: mods add up before multiplying the base: Steel Fiber 1.0 + Armored Agility 0.4 = x2.4 (Excalibur Umbra 315 -> 756); +1000 armour invigoration and an Azure armour shard (+150) are added after', () => {
    const u = F.baseStats(FRAMES['Excalibur Umbra']);
    const mods = [mod('Steel Fiber', ['+100% Armor']), mod('Armored Agility', ['+15% Sprint Speed', '+40% Armor'])];
    const r = F.build(u, { mods }), r2 = F.build(u, { mods, invigorations: ['+1000 Armor'], shards: [{ colour: 'Azure', tauforged: false, stat: 'Armor Max' }] });
    return close(r.stats.armor, 756) && close(r.stats.sprint, 1.15) && close(r2.stats.armor, 1906) && r2.sources.some(s => s.kind === 'invigoration' && s.how === 'flat');
  });
  T('frame stats: Archon shards and invigorations per the wiki: Azure +150 health (Tauforged +225), Crimson and Amber change none of the five; +1000 health after Vitality (370 x 2 + 1000 = 1740); +5 / +25 health a second kept as regeneration', () => {
    const e = F.baseStats(FRAMES.Excalibur);
    const shards = [{ colour: 'Azure', tauforged: true, stat: 'Health Max' }, { colour: 'Azure', tauforged: false, stat: 'Health Regen' }, { colour: 'Crimson', tauforged: false, stat: 'Ability Strength' }, { colour: 'Amber', tauforged: false, stat: 'Starting Energy' }];
    const r = F.build(e, { shards }), r2 = F.build(e, { mods: [mod('Vitality', ['+100% Health'])], invigorations: ['health', 'healthRegen'] });
    return r.stats.health === 595 && r.regen.health === 5 && r.sources.length === 2 && r2.stats.health === 1740 && r2.regen.health === 25;
  });
  T('frame stats: a frame with none of a stat gets nothing from it: Azure shield shard on Inaros, Flow and the +200% Energy invigoration on Hildryn (listed, not counted)', () => {
    const i = F.build(F.baseStats(FRAMES.Inaros), { shards: [{ colour: 'Azure', tauforged: false, stat: 'Shield Max' }], mods: [mod('Redirection', ['+100% Shield Capacity'])] });
    const h = F.build(F.baseStats(FRAMES.Hildryn), { mods: [mod('Flow', ['+100% Energy Max'])], invigorations: ['+200% Energy Max'] });
    return i.stats.shield === 0 && i.sources.length === 2 && i.sources.every(s => !s.counted && /no shields/.test(s.note)) && h.stats.energy === 0 && h.sources.every(s => !s.counted);
  });
  T('frame stats: Umbral set of three: Umbral Vitality +100% x 1.8 = +180% (Excalibur 370 -> 1036); Catalyzing Shields leaves a fifth of the shields (Excalibur with Redirection 740 -> 148)', () => {
    const set = '/Lotus/Upgrades/Mods/Sets/Umbra/UmbraSetMod';
    const um = (n, line, v) => mod(n, [line, '+11% <DT_SENTIENT>Tau Resistance'], { modSet: set, modSetValues: v });
    const mods = [um('Umbral Vitality', '+100% Health', [0.3, 0.8]), um('Umbral Fiber', '+100% Armor', [0.3, 0.8]), um('Umbral Intensify', '+44% Ability Strength', [0.25, 0.75])];
    const e = F.baseStats(FRAMES.Excalibur);
    const r = F.build(e, { mods }), c = F.build(e, { mods: [mod('Redirection', ['+100% Shield Capacity']), mod('Catalyzing Shields', ['x0.20 Max Shield Capacity', '1.33s Full Shield Gate immunity duration'])] });
    return close(r.stats.health, 1036) && close(r.stats.armor, 240 * 2.8) && close(c.stats.shield, 148);
  });
  T('frame stats: conditional bonuses (Arcane Guardian +900 armour when hit) are listed but counted only when ticked; sprint adds Rush +30% and the +75% invigoration (Saryn 0.95 -> 1.9475)', () => {
    const s = F.baseStats(FRAMES.Saryn);
    const arcanes = [{ arcane: { name: 'Arcane Guardian', uniqueName: '/Test/Arcanes/Guardian', levelStats: [{ stats: ['On Damaged:\r\n15% chance for +900 Armor for 20s\r\n+1 Arcane Revive'] }] }, rank: 0 }];
    const r = F.build(s, { arcanes }), g = r.sources[0];
    const r2 = F.build(s, { arcanes, use: { [g.id]: true } }), sp = F.build(s, { mods: [mod('Rush', ['+30% Sprint Speed'])], invigorations: ['+75% Sprint Speed'] });
    return g.conditional && !g.counted && r.stats.armor === 240 && r2.stats.armor === 1140 && close(sp.stats.sprint, 1.9475, 0.001);
  });
  // (s54) An Oberon in the game's Arsenal, 2026-11-29: armour 385, energy 341 with Arcane Battery.
  T('frame stats: Arcane Battery gives maximum energy from armour, up to its limit (Oberon 225 -> 341 at 385 armour)', () => {
    const oberon = { name: 'Oberon', rank30: { health: 465, shield: 370, armor: 385, energy: 225, sprint: 1 } };
    const battery = { arcane: { name: 'Arcane Battery', uniqueName: '/Test/Arcanes/Battery', levelStats: [{ stats: ['Gain 0.30 maximum Energy per Armor point, up to 1000 Energy.\r\n+1 Arcane Revive'] }] }, rank: 0 };
    const one = F.build(oberon, { arcanes: [battery] }), fibre = F.build(oberon, { arcanes: [battery], mods: [mod('Steel Fiber', ['+100% Armor'])] }), none = F.build(oberon, {});
    const big = F.build({ name: 'Tank', rank30: { health: 100, shield: 0, armor: 5000, energy: 100, sprint: 1 } }, { arcanes: [battery] }), dry = F.build({ name: 'Dry', rank30: { health: 100, shield: 0, armor: 300, energy: 0, sprint: 1 } }, { arcanes: [battery] });
    return Math.round(one.stats.energy) === 341 && close(one.stats.energy, 340.5) && close(fibre.stats.energy, 225 + 770 * 0.3) && close(none.stats.energy, 225) && close(big.stats.energy, 1100) && dry.stats.energy === 0 &&
      one.sources.some(s => s.name === 'Arcane Battery' && s.stat === 'energy' && s.counted) && dry.sources.some(s => s.name === 'Arcane Battery' && !s.counted);
  });
  T('frame stats: account names map to the invigorations and shards they are (PantheonAccount.invigorationOf / shards)', () => {
    return F.invigorationKey('+1000 Health') === 'health' && F.invigorationKey('+200% Energy Max') === 'energy' && F.invigorationKey('+25 Health Regen/s') === 'healthRegen' &&
      F.invigorationKey('+200% Ability Strength') === null && F.shardStat('Health Max') === 'health' && F.shardStat('Shield Max') === 'shield' && F.shardStat('Energy Max') === 'energy' &&
      F.shardStat('Armor Max') === 'armor' && F.shardStat('Health Regen') === 'healthRegen' && F.shardStat('Ability Strength') === null;
  });
})(window.PantheonTest);
