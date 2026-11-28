// Tests for the Warframe planner (app/js/engine/frame-planner.js, plan 20 step 2f, s42). A stand-in Warframe (300
// health, 300 shields, 300 armour, 150 energy at rank 30) carrying Roar with its wiki rows; mods with DE's own wording.
// Worked by hand in each test's name; the event rates are the engines' BASELINEs.
'use strict';

(function (T) {
  const F = window.PantheonFramePlanner;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps == null ? 1e-6 : eps);
  const row = (field, label, values, unit, scalesWith, extra) => Object.assign({ field, label, values, unit, scalesWith }, extra || {});
  const table = {
    frames: { Testframe: { type: 'Warframe', abilities: ['Roar'] }, Fourframe: { type: 'Warframe', abilities: ['A1', 'A2', 'A3', 'A4'] } },
    abilities: {
      Roar: { frame: 'Rhino', key: 3, cost: 75, description: 'Rhino lets out a powerful roar that increases the damage of nearby allies\' weapons.', stats: [
        row('energy', null, [75], '', 'efficiency'), row('strength', null, [10, 15, 25, 50], '%', 'strength'), row('range', null, [15, 20, 22, 25], 'm', 'range'), row('duration', null, [30], 's', 'duration')] }
    }
  };
  const frameRow = { name: 'Testframe', rank30: { health: 300, shield: 300, armor: 300, energy: 150, sprint: 1 } };
  const ctx = { table, frame: 'Testframe', frameRow, entries: [] };
  const mod = (name, text) => ({ mod: { name, uniqueName: '/Mods/' + name, levelStats: [{ stats: [text] }] }, rank: 0 });
  const streamline = mod('Streamline', '+30% Ability Efficiency'), intensify = mod('Intensify', '+30% Ability Strength'), vitality = mod('Vitality', '+440% Health');

  T('frame planner: a bare build: 300 health x (300 + 300) / 300 + 300 shields x 2 = 1,200 effective health, nothing else, so Survival 1,200; Roar needs 75 / 30 s = 2.5 energy a second against 2 orbs a minute (0.83): uptime 3.3, so Roar\'s x1.5 counts a third: weapons x1.167 (0.167 added); the squad gets x1.5 (0.5 added)', () => {
    const r = F.measure(ctx, {});
    const wp = r.measures.weaponPower.parts['Weapon buffs · x weapon damage'], sq = r.measures.support.parts['Buffs for the squad · x ally weapon damage'];
    return near(r.measures.survival.value, 1200) && r.measures.uptime.score === 3.3 && near(wp.value, 0.5 / 3) && near(wp.raw, 1 + 0.5 / 3) && near(sq.value, 0.5) &&
      Object.keys(r.measures.abilityDamage.parts).length === 0;
  });
  T('frame planner: Streamline\'s +30% Efficiency makes Roar 52.5 energy: 1.75 a second, 0.83 made = 48% (4.8 / 10), weapons x1.238; Vitality\'s +440% health makes 1,620 health: 3,240 + 600 = 3,840', () => {
    const s = F.measure(ctx, { mods: [streamline] }), v = F.measure(ctx, { mods: [vitality] });
    return s.measures.uptime.score === 4.8 && near(s.measures.weaponPower.parts['Weapon buffs · x weapon damage'].value, 0.5 * (50 / 60) / 1.75) && near(v.measures.survival.value, 3840);
  });
  T('frame planner: 100% damage reduction is counted as 95% in the Survival number (else effective health is endless and every other build scores 0): Shell kept up (25 energy every 30 s, 0.83 made) gives (600 + 600) / 0.05 = 24,000, flagged as an estimate', () => {
    const t = { frames: { Shellframe: { type: 'Warframe', abilities: ['Shell'] } }, abilities: { Shell: { frame: 'Shellframe', key: 1, cost: 25, description: 'Hardens your skin.', stats: [
      row('strength', 'damage reduction', [100], '%', 'strength'), row('duration', null, [30], 's', 'duration')] } } };
    const r = F.measure({ table: t, frame: 'Shellframe', frameRow, entries: [] }, {});
    return r.detail.capped && near(r.measures.survival.value, 24000) && F.sourcesOf(r.detail).some(s => s.kind === 'judgement' && /up to 95%/.test(s.what));
  });
  T('frame planner: scores on a log scale, each part against its own best, the spoke = best part + 25% of the rest: Survival 1,200 against 4,800 (two halvings) 6.67; Ability damage parts 1,000 of 8,000 (5) and 0.25 of 1 (6.67) = 6.67 + 1.25 = 7.92; an empty spoke 0; Support null when solo', () => {
    const m = { survival: { value: 1200 }, abilityDamage: { parts: { a: { part: 'Direct and area damage', value: 1000 }, b: { part: 'Weakening enemies', value: 0.25 } } }, weaponPower: { parts: {} }, crowdControl: { parts: {} }, support: null, utility: { parts: {} }, uptime: { score: 5 } };
    const s = F.spokeScores(m, { survival: 4800, parts: { abilityDamage: { a: 8000, b: 1 } } });
    return near(s.survival, 10 - 20 / 6) && near(s.abilityDamage, (10 - 20 / 6) + 0.25 * 5) && s.weaponPower === 0 && s.support === null;
  });
  T('frame planner: a yes / no part that only qualifies damage ("Holding up at high level") counts at half weight: damage 1,000 of 8,000 (5) and holding up (10 x 0.5 = 5) make 5 + 1.25 = 6.25, not 10', () => {
    const m = { survival: { value: 1 }, abilityDamage: { parts: { a: { part: 'Direct and area damage', unit: 'damage a second to the crowd', value: 1000 }, h: { part: 'Holding up at high level', unit: 'yes', value: 1 } } } };
    return near(F.spokeScores(m, { survival: 1, parts: { abilityDamage: { a: 8000, h: 1 } } }).abilityDamage, 6.25);
  });
  T('frame planner: fit = the sliders\' weighted mean with uptime weighted by its own slider: (6 x 6.67 + 8 x 7.92 + 4 x 5) / 18 = 6.85 (Support null, Weapon power at 0 weight); floors on Ability damage 8 and uptime 6 both missed', () => {
    const spokes = { survival: 10 - 20 / 6, abilityDamage: (10 - 20 / 6) + 1.25, weaponPower: 0, crowdControl: 0, support: null, utility: 0 };
    const f = F.fit(spokes, 5, { sliders: { survival: 6, abilityDamage: 8, weaponPower: 0, crowdControl: 0, support: 5, utility: 0 }, uptime: 4, floors: { abilityDamage: 8, uptime: 6 } });
    return near(f.fit, (6 * (10 - 20 / 6) + 8 * ((10 - 20 / 6) + 1.25) + 20) / 18) && !f.ok && f.below.length === 2 && f.below.some(b => b.spoke === 'uptime');
  });
  T('frame planner: the search fills every kind of slot and keeps anchors: x1,000 survival x1.5 per Azure health shard, x2 with Roar from Helminth (only slot 4 is free to swap), x1.5 with the health invigoration, x1.3 with mod Z (Y x1.2 doesn\'t fit beside Z): 1,000 x 3.5 x 2 x 1.5 x 1.3 = 13,650, with the anchored mod X kept', () => {
    const X = mod('X', ''), Y = mod('Y', ''), Z = mod('Z', '');
    const has = (b, n) => b.mods.some(s => s && s.mod.name === n);
    const evaluate = b => {
      const shards = b.shards.filter(s => s.colour === 'Azure' && s.stat === 'Health Max').length;
      const v = 1000 * (1 + 0.5 * shards) * (b.helminth && b.helminth.ability === 'Roar' ? 2 : 1) * (b.invigorations.utility === 'health' ? 1.5 : 1) * (has(b, 'Y') ? 1.2 : 1) * (has(b, 'Z') ? 1.3 : 1);
      return { survival: { value: v, parts: {} }, uptime: { score: 0 } };
    };
    const r = F.searchFrame({ evaluate, objective: F.spokeObjective('survival'), mods: [X, Y, Z], helminth: ['Roar', 'A2'], abilities: ['A1', 'A2', 'A3', 'A4'], invigorations: { offense: ['strength'], utility: ['efficiency', 'health'] },
      anchors: { mods: ['/Mods/X'], keep: ['A1', 'A2', 'A3'] }, room: b => (has(b, 'Y') && has(b, 'Z') ? -1 : 10) });
    const best = r.results[0];
    return near(best.measures.survival.value, 13650) && has(best.build, 'X') && has(best.build, 'Z') && !has(best.build, 'Y') && best.build.helminth.ability === 'Roar' && best.build.helminth.slot === 4 &&
      best.build.shards.length === 5 && best.build.invigorations.utility === 'health' && r.pinned.includes('X');
  });
  T('frame planner: a second aura that also acts (the other brother of a pair, a second aura slot) is counted with the first', () => {
    const a1 = mod('Aura One', '+30% Ability Strength'), a2 = mod('Aura Two', '+20% Ability Strength');
    const st = b => F.measure(ctx, b).detail.abilityStats.stats.strength, on = b => F.allOn(ctx, b).abilityStats.stats.strength;
    return Math.abs(st({ aura: a1 }) - 1.3) < 1e-9 && Math.abs(st({ aura: a1, aura2: a2 }) - 1.5) < 1e-9 && Math.abs(st({ aura2: a2 }) - 1.2) < 1e-9 && Math.abs(on({ aura: a1, aura2: a2 }) - 1.5) < 1e-9 && F.emptyBuild().aura2 === null;
  });
  T('frame planner: a search on the real engines for weapon buffs alone picks Streamline and Intensify (both raise Roar), Crimson Strength shards and an offense invigoration, and leaves Vitality out (no gain)', () => {
    const profile = { sliders: { survival: 0, abilityDamage: 0, weaponPower: 10, crowdControl: 0, support: 0, utility: 0 }, uptime: 0, floors: {} };
    const refs = F.bests([F.measure(ctx, { mods: [streamline, intensify] }).measures]);
    const r = F.searchFrame({ ctx, profile, refs, mods: [vitality, streamline, intensify], invigorations: { offense: ['strength', 'duration'], utility: [] } });
    const b = r.results[0].build, names = b.mods.filter(Boolean).map(s => s.mod.name);
    return names.includes('Streamline') && names.includes('Intensify') && !names.includes('Vitality') && b.shards.some(s => s.colour === 'Crimson') && !!b.invigorations.offense;
  });
  T('frame planner: the headline names spokes at 6 / 10 or more, strongest first, adds "Needs energy help" for an uptime under 4, then what it needs: "Shield gating · Buffs your weapons · Buffs the squad · Needs energy help · Needs Helminth, 2 Forma"', () => {
    const b = { helminth: { ability: 'Roar', slot: 1 } };
    const r = F.measure(ctx, {}), rt = F.rate(r.measures, { game: F.bests([r.measures]), account: F.bests([r.measures]) }, { sliders: {}, uptime: 5 });
    const h = F.headline(Object.assign({ measures: r.measures }, rt), { detail: r.detail, bests: F.bests([r.measures]), forma: 2, build: b });
    return h.text === 'Shield gating · Buffs your weapons · Buffs the squad · Needs energy help · Needs Helminth, 2 Forma';
  });
  T('frame planner: two bodies weighed into one fit: 8.0 and 4.0 at half the time each give 6.0, at a quarter as the other body 7.0, at none 8.0; a minimum the other body misses counts unless it is never played', () => {
    const main = { fit: 8, below: [], ok: true }, shadow = { name: 'Shadow', fit: { fit: 4, below: [{ spoke: 'survive', score: 2, floor: 5 }], ok: false } };
    const half = F.weighBodies(main, [shadow], 50), quarter = F.weighBodies(main, [shadow], 25), none = F.weighBodies(main, [shadow], 0), alone = F.weighBodies(main, [], 50);
    return half.fit === 6 && !half.ok && half.below[0].body === 'Shadow' && quarter.fit === 7 && none.fit === 8 && none.ok && alone.fit === 8 && alone.share === 0
      && F.weighBodies(main, [shadow, { name: 'B', fit: { fit: 6, below: [] } }], 100).fit === 5 && F.weighBodies(main, [shadow], 400).fit === 4;
  });
  T('frame planner: build words of 20b section 3: "Swap Ability 2 for Roar (Helminth)", "Needs a +200% Strength invigoration (this week\'s Helminth)", "Crimson shard: +10% Strength", "Tauforged Azure shard: +225 health"', () => {
    const l = F.buildLines({ helminth: { ability: 'Roar', slot: 2 }, invigorations: { offense: 'strength' }, shards: [{ colour: 'Crimson', stat: 'Ability Strength' }, { colour: 'Azure', stat: 'Health Max', tauforged: true }] });
    return l.join('|') === 'Swap Ability 2 for Roar (Helminth)|Needs a +200% Strength invigoration (this week\'s Helminth)|Crimson shard: +10% Strength|Tauforged Azure shard: +225 health';
  });
  T('frame planner: what a suggestion lacks: a mod not owned, one owned at a lower rank, a Helminth ability not fed, a second Crimson shard', () => {
    const own = { modRank: id => (id === '/Mods/Streamline' ? 0 : id === '/Mods/Intensify' ? null : 5), helminth: new Set(['Nourish']), shards: [{ colour: 'Crimson' }] };
    const m = F.missing({ mods: [Object.assign({}, streamline, { rank: 5 }), intensify, vitality], helminth: { ability: 'Roar', slot: 2 }, shards: [{ colour: 'Crimson', stat: 'Ability Strength' }, { colour: 'Crimson', stat: 'Ability Duration' }] }, own);
    return m.length === 4 && m[0].name === 'Streamline' && m[0].have === 0 && m[1].name === 'Intensify' && m[1].have === null && m.some(x => x.where === 'Helminth') && m.some(x => x.where === 'shard');
  });
  T('frame planner: source flags name DE\'s export, the wiki, hand rules and each judgement (kills, orbs, hits, crowd); sensitivity re-measures at half and double of 6 guesses (12 variants) and Streamline stays ahead of a bare build under all of them', () => {
    const src = F.sourcesOf(F.measure(ctx, {}).detail);
    const kinds = new Set(src.map(s => s.kind));
    const profile = { sliders: { survival: 0, abilityDamage: 0, weaponPower: 10, crowdControl: 0, support: 0, utility: 0 }, uptime: 0, floors: {} };
    const list = [{ ctx, build: { mods: [streamline] } }, { ctx, build: {} }];
    const bb = { game: F.bests(list.map(x => F.measure(ctx, x.build).measures)), account: F.bests(list.map(x => F.measure(ctx, x.build).measures)) };
    const s = F.sensitivity(list, bb, profile, null, 'game');
    return ['export', 'wiki', 'rule', 'judgement'].every(k => kinds.has(k)) && src.some(x => /30 kills, 2 Energy Orbs/.test(x.what)) && s.variants.length === 12 && s.steady === true;
  });
  T('Warframe stats with everything on: a mod line with a trigger is left out of the arsenal numbers and counted in "all on"', () => {
    const F = window.PantheonFramePlanner, row = window.PantheonFrameStats.baseStats({ name: 'Testframe', health: 100, shield: 100, armor: 100, power: 100 });
    const plainMod = { name: 'Vitality', uniqueName: '/T/Vitality', levelStats: [{ stats: ['+100% Health'] }] };
    const onKill = { name: 'Made-up Might', uniqueName: '/T/Might', levelStats: [{ stats: ['On Kill:\r\n+30% Ability Strength for 20s'] }] };
    const armour = { name: 'Made-up Guard', uniqueName: '/T/Guard', levelStats: [{ stats: ['On Damaged:\r\n+200 Armor for 10s'] }] };
    const build = Object.assign(F.emptyBuild(), { mods: [{ mod: plainMod, rank: 0 }, { mod: onKill, rank: 0 }, { mod: armour, rank: 0 }, null, null, null, null, null] });
    const on = F.allOn({ frameRow: row }, build), none = F.allOn({ frameRow: row }, Object.assign(F.emptyBuild(), { mods: [{ mod: plainMod, rank: 0 }] }));
    const calmA = window.PantheonAbilities.buildStats({ mods: build.mods.filter(Boolean) }).stats, calmS = window.PantheonFrameStats.build(row, { mods: build.mods.filter(Boolean) }).stats;
    return Math.abs(calmA.strength - 1) < 1e-9 && Math.abs(on.abilityStats.stats.strength - 1.3) < 1e-9 && calmS.armor === 100 && on.frameStats.stats.armor === 300 && on.frameStats.stats.health === calmS.health &&
      on.turnedOn.join() === 'Made-up Might,Made-up Guard' && none.turnedOn.length === 0 && none.frameStats.stats.health === 400;
  });
})(window.PantheonTest);
