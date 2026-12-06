// Tests for each ability's part in the playstyles (app/js/engine/ability-measures.js, plan 20 step 2e, s42). The rows
// are the real abilities' wiki rows (shape of app/data/wiki/abilities.json); worked by hand in each test's name.
'use strict';

(function (T) {
  const M = window.PantheonAbilityMeasures;
  const near = (a, b, eps) => Math.abs(a - b) <= (eps == null ? 1e-6 : eps);
  const row = (field, label, values, unit, scalesWith, extra) => Object.assign({ field, label, values, unit, scalesWith }, extra || {});
  const A = {
    Miasma: { frame: 'Saryn', key: 4, cost: 75, categories: ['Viral Damage'], description: 'Saryn releases a cloud of toxic gas that damages nearby enemies.', stats: [
      row('energy', null, [75], '', 'efficiency'), row('strength', 'Viral damage', [110, 125, 135, 150], '', 'strength', { damageTypes: ['Viral'] }), row('range', null, [10, 12, 16, 20], 'm', 'range'), row('duration', null, [6], 's', 'duration')] },
    Roar: { frame: 'Rhino', key: 3, cost: 75, description: 'Rhino lets out a powerful roar that increases the damage of nearby allies\' weapons.', stats: [
      row('energy', null, [75], '', 'efficiency'), row('strength', null, [10, 15, 25, 50], '%', 'strength'), row('range', null, [15, 20, 22, 25], 'm', 'range'), row('duration', null, [30], 's', 'duration')] },
    'Radial Blind': { frame: 'Excalibur', key: 3, cost: 50, categories: ['Stealth Abilities'], description: 'Emits a bright flash of light, blinding all enemies in a radius.', stats: [
      row('energy', null, [50], '', 'efficiency'), row('range', null, [8, 12, 15, 25], 'm', 'range'), row('duration', null, [7, 10, 12, 15], 's', 'duration')] },
    'Molecular Prime': { frame: 'Nova', key: 4, cost: 100, categories: ['Blast Damage', 'Damage Vulnerability', 'Slow'], description: 'Nova primes enemies, slowing them.', stats: [
      row('energy', null, [100], '', 'efficiency'), row('strength', 'slow/speed-up', [35, 40, 45, 50], '%', 'strength'), row('range', 'explosion radius', [6, 7, 8, 10], 'm', 'range'),
      row('duration', 'wave duration', [2, 3, 4, 6], 's', 'duration'), row('duration', 'prime duration', [10, 15, 20, 30], 's', 'duration')] },
    Desecrate: { frame: 'Nekros', key: 3, cost: 10, channelled: true, description: 'Forces fallen enemies around you to drop additional loot.', stats: [row('energy', null, [10], '', 'efficiency')] },
    'Mind Fog': { frame: 'Testframe', key: 1, cost: 25, description: 'Puts enemies to sleep.', stats: [row('energy', null, [25], '', 'efficiency'), row('range', null, [5, 6, 8, 10], 'm', 'range'), row('duration', null, [4, 5, 6, 8], 's', 'duration')] },
    'Mind Haze': { frame: 'Testframe', key: 2, cost: 25, description: 'Puts enemies to sleep.', stats: [row('energy', null, [25], '', 'efficiency'), row('range', null, [5], 'm', 'range'), row('duration', null, [4], 's', 'duration')] }
  };
  A['Kinetic Plating'] = { frame: 'Gauss', key: 2, cost: 25, description: 'Generate armor plating.', stats: [row('strength', 'melee damage bonus, follow through, and stagger chance from Redline', [10, 20, 30, 40], '%', 'strength')] };
  A.Warcry = { frame: 'Valkyr', key: 2, cost: 75, description: 'Valkyr lets out a rallying cry that bolsters Armor and Attack Speed for allies.', stats: [row('strength', 'attack speed buff', [15, 25, 35, 50], '%', 'strength'), row('duration', null, [10, 15, 20, 25], 's', 'duration')] };
  A['Cathode Grace'] = { frame: 'Gyre', key: 2, cost: 50, description: 'Gain a brief burst of increased Critical Chance.', stats: [row('strength', 'weapon crit chance', [20, 30, 40, 50], '%', 'strength'), row('duration', null, [4, 5, 6, 8], 's', 'duration')] };
  const m = (n, stats, o) => M.measure(Object.assign({ name: n }, A[n]), stats || {}, o);
  const part = (r, p) => r.parts.find(x => x.part === p);

  T('ability measures: Miasma 150 Viral to the 20 enemies within 20 m (0.02 a square metre, at most 20), once every 6 s = 500 damage a second to the crowd; half as much at 50% energy share', () => {
    const a = part(m('Miasma'), 'Direct and area damage'), b = part(m('Miasma', {}, { share: 0.5 }), 'Direct and area damage');
    return near(a.perCast, 150) && a.enemies === 20 && near(a.value, 500) && near(b.value, 250) && a.line === 'About 150 damage a cast, to enemies within 20 m';
  });
  T('ability measures: Roar\'s weapon buff through its rule, x1.5 at rank 3, up all the time (30 s, recast every 30 s), and the same buff for the squad', () => {
    const r = m('Roar');
    return near(part(r, 'Weapon buffs').value, 1.5) && part(r, 'Weapon buffs').line === 'Your weapons deal ×1.5 damage (Roar)' && near(part(r, 'Buffs for the squad').value, 1.5);
  });
  T('ability measures: a row about another ability (Kinetic Plating\'s "...from Redline") is no weapon buff; Warcry\'s 50% attack speed and Cathode Grace\'s 50% critical chance are their own parts, not damage multipliers', () => {
    const kp = m('Kinetic Plating'), wc = m('Warcry'), cg = m('Cathode Grace');
    return !kp.parts.some(p => p.spoke === 'Weapon power') && part(wc, 'Weapon buffs').unit === 'x fire rate' && near(part(wc, 'Weapon buffs').value, 1.5) &&
      part(cg, 'Weapon buffs').unit === 'critical chance added' && near(part(cg, 'Weapon buffs').value, 0.5) && part(cg, 'Weapon buffs').line === 'Raises weapon critical chance by 50%';
  });
  T('ability measures: Radial Blind blinds every enemy within 25 m for 15 s, recast every 15 s: 20 enemies blinded at once', () => {
    const b = part(m('Radial Blind'), 'Blind and disarm');
    return near(b.value, 20) && b.line === 'Blinds enemies within 25 m for 15 s';
  });
  T('ability measures: Molecular Prime slows by 50% for its 30 s prime (not the 6 s wave): 50% of the 6.3 enemies within 10 m; its vulnerability is flagged with no row', () => {
    const r = m('Molecular Prime'), s = part(r, 'Slows');
    return r.duration === 30 && near(s.value, 0.5 * 0.02 * Math.PI * 100, 1e-9) && s.line === 'Slows enemies by 50% within 10 m' && r.parts.some(p => p.debuff === 'vulnerability' && p.value == null);
  });
  T('ability measures: Desecrate is extra loot (hand list); a kit\'s part takes its best ability fully and the rest at 25%: two sleep abilities', () => {
    const d = part(m('Desecrate'), 'Farming and loot');
    const table = { frames: { Testframe: { type: 'Warframe', abilities: ['Mind Fog', 'Mind Haze'] } }, abilities: A };
    const k = M.forKit({ table, frame: 'Testframe', abilityStats: {} });
    const held = k.spokes['Crowd control'].parts['Holding enemies still · enemies held at once'];
    const fog = k.abilities[0].parts[0].value, haze = k.abilities[1].parts[0].value;
    return d && /drop table/.test(d.line) && near(held.value, Math.max(fog, haze) + 0.25 * Math.min(fog, haze)) && M.card(k)['Crowd control'].words[0] === 'Locks down crowds';
  });
  T('ability measures: a kit\'s bonus for one slot only (Precision Intensify, byKey) is measured on that slot\'s ability alone', () => {
    const table = { frames: { Testframe: { type: 'Warframe', abilities: ['Mind Fog', 'Mind Haze'] } }, abilities: A };
    const base = { strength: 1, duration: 1, range: 1, efficiency: 1 }, parts = k => JSON.stringify(k.parts);
    const plain = M.forKit({ table, frame: 'Testframe', abilityStats: base }), boosted = M.forKit({ table, frame: 'Testframe', abilityStats: base, byKey: { 2: { strength: 0.9 } } });
    const strong = M.forKit({ table, frame: 'Testframe', abilityStats: Object.assign({}, base, { strength: 1.9 }) });
    return parts(boosted.abilities[0]) === parts(plain.abilities[0]) && parts(boosted.abilities[1]) === parts(strong.abilities[1]);
  });
  T('measures: Vex Armor\'s weapon buff is its "Fury max damage bonus" (275%, x3.75), not the armour row that names a weapon (15%) nor a rate of gain per health point or per kill; Eclipse keeps its one buff row', () => {
    const vex = { name: 'Vex Armor', frame: 'Chroma', key: 3, cost: 75, description: 'When shields are hit, Chroma\'s armor grows stronger; when health takes a hit, weapon damage increases.', stats: [
      row('energy', null, [75], '', 'efficiency'), row('strength', '/SP Scorn armor bonus per shield point lost', [0.5, 0.625, 0.75, 0.875], '%', 'strength'), row('strength', 'Scorn armor bonus per melee weapon kill', [7, 10, 12, 15], '%', 'strength'),
      row('strength', 'Scorn max armor bonus', [200, 250, 300, 350], '%', 'strength'), row('strength', '/HP Fury damage bonus per health point lost', [2, 2.25, 2.5, 2.75], '%', 'strength'),
      row('strength', 'Fury damage bonus per ranged weapon kill', [7, 10, 12, 15], '%', 'strength'), row('strength', 'Fury max damage bonus', [200, 225, 250, 275], '%', 'strength'), row('range', null, [8, 10, 15, 18], 'm', 'range'), row('duration', null, [10, 15, 20, 25], 's', 'duration')] };
    const eclipse = { name: 'Eclipse', frame: 'Mirage', key: 3, cost: 25, description: 'Standing in light, Mirage deals heavy damage.', stats: [row('energy', null, [25], '', 'efficiency'), row('strength', 'damage reduction', [25, 40, 60, 75], '%', 'strength'),
      row('strength', 'weapon and melee damage bonus', [50, 100, 150, 200], '%', 'strength'), row('duration', null, [10, 15, 20, 25], 's', 'duration')] };
    const buff = a => M.measure(a, {}, { share: 1 }).parts.filter(p => p.part === 'Weapon buffs' && p.unit === 'x weapon damage');
    const v = buff(vex), e = buff(eclipse);
    return v.length === 1 && near(v[0].multiplier, 3.75) && e.length === 1 && near(e[0].multiplier, 3);
  });

  // (s57 shakedown) Reading damage rows the way each ability's page writes them.
  const scaled = a => window.PantheonAbilities.scaled(a, 3, {}).rows;
  const dmg = a => M.damageRows(scaled(a), a.name, !!a.channelled);
  T('ability damage: a row with no damage type counts (Radial Javelin\'s 1,000); "types" that are not damage do not (Naraemagi\'s Overguard cap); caps, alternatives and boosts are not damage', () => {
    const jav = { name: 'Radial Javelin', stats: [row('strength', 'damage', [500, 600, 800, 1000], '', 'strength'), row('range', null, [25], 'm', 'range')] };
    const nar = { name: 'Naraemagi', stats: [row('strength', 'Shields Restored or Overguard granted', [75], '', 'strength', { damageTypes: ['Overguard'] }), row('strength', 'Overguard Cap', [15000], '', 'strength', { damageTypes: ['Overguard'] })] };
    const bat = { name: 'Ballistic Battery Test', stats: [row('strength', 'max damage per instance', [140], '', 'strength'), row('strength', 'max stored damage', [5000], '', 'strength')] };
    const lav = { name: 'Ophidian Bite', stats: [row('strength', 'Toxin damage', [1000], '', 'strength', { damageTypes: ['Toxin'] }), row('strength', 'imbued elemental damage', [1000], '', 'strength')] };
    const sol = { name: 'Sol Gate Test', stats: [row('strength', 'base beam damage per second', [1500], '', 'strength'), row('strength', 'boosted beam damage per second', [3000], '', 'strength')] };
    return dmg(jav).length === 1 && dmg(jav)[0].perCast === 1000 && dmg(nar).length === 0 && dmg(bat).length === 0 && dmg(lav).length === 1 && dmg(sol).length === 1;
  });
  T('ability damage: per half second and per tick become per second; damage a second lasts the duration it belongs to (not another), a held ability 10 s, else 1 s; "per javelin" counts the javelins', () => {
    const jade = { name: "Light's Judgment", stats: [row('strength', 'Heat damage per half second', [500], '', 'strength', { damageTypes: ['Heat'] }), row('duration', 'well and buff timer', [10], 's', 'duration')] };
    const ripe = { name: 'Riptide Test', stats: [row('strength', 'Cold damage per tick', [500], '', 'strength', { damageTypes: ['Cold'] }), row('misc', 'tick interval', [0.5], 's', null), row('duration', 'duration', [10], 's', 'duration')] };
    const fus = { name: 'Fusion Test', stats: [row('strength', 'laser Tau damage per second', [15000], '/s', 'strength', { damageTypes: ['Tau'] }), row('duration', 'fallout duration', [15], 's', 'duration'), row('duration', 'stun duration', [3], 's', 'duration')] };
    const quake = { name: 'Quake Test', stats: [row('strength', 'Blast damage', [200], '/s', 'strength', { damageTypes: ['Blast'] }), row('duration', null, [25], 's', 'duration')] };
    const held = { name: 'Held Test', channelled: true, stats: [row('strength', 'beam damage per second', [1500], '', 'strength')] };
    const fs = { name: 'Volley Test', stats: [row('strength', 'Slash damage on direct hit per javelin', [1500], '', 'strength', { damageTypes: ['Slash'] }), row('misc', 'number of javelins', [30], '', null)] };
    const j = dmg(jade)[0], r = dmg(ripe)[0], f = dmg(fus)[0], q = dmg(quake)[0], h = dmg(held)[0], v = dmg(fs)[0];
    // 500 every half second for its 10 s timer; 500 a 0.5 s tick for 10 s; the laser's 15,000 for the one fallout row it shares no word with... yet it is the only duration left: 15 s.
    return near(j.perCast, 1000 * 10) && near(r.perCast, 1000 * 10) && near(f.perCast, 15000 * 15) && near(q.perCast, 200 * 25) && near(h.perCast, 1500 * M.BASELINE.exaltedSeconds) && v.count === 30 && near(v.perCast, 45000);
  });
  T('ability reach: a cast, seek or teleport range is not an area (one enemy); a cone is its share of the circle (45 degrees over 20 m: about 3 enemies)', () => {
    const tp = { name: 'Reach Test', description: 'Teleport to a target.', stats: [row('strength', 'damage', [500], '', 'strength'), row('range', 'teleport distance', [25], 'm', 'range')] };
    const wave = { name: 'Cone Test', description: 'A wave of ice.', stats: [row('strength', 'Cold damage', [700], '', 'strength', { damageTypes: ['Cold'] }), row('misc', 'angle', [45], '°', null), row('range', 'length', [20], 'm', 'range')] };
    const e1 = M.measure(tp, {}, {}).enemies, e2 = M.measure(wave, {}, {}).enemies;
    return e1 === 1 && near(e2, 0.02 * Math.PI * 400 / 8, 1e-9);
  });
  T('ability hand table: Toxic Lash adds 30% to guns, Provoke gives allies 20% Ability Strength, Elude dodges gunfire, Decoy draws fire, Tornado\'s own crit and Redline\'s buff to Kinetic Plating are not weapon buffs', () => {
    const lash = { name: 'Toxic Lash', description: 'While active, attacks deal additional Toxin Damage.', stats: [row('strength', 'added gun damage', [30], '%', 'strength'), row('strength', 'added melee damage', [60], '%', 'strength'), row('duration', null, [45], 's', 'duration')] };
    const prov = { name: 'Pacify & Provoke', description: 'Increases Ability Strength of nearby allies.', stats: [row('strength', 'Ability Strength bonus', [20], '%', 'strength'), row('range', null, [16], 'm', 'range')] };
    const torn = { name: 'Tornado', description: 'Create deadly tornadoes. Shoot them with weapons.', stats: [row('strength', 'damage per second', [160], '', 'strength'), row('misc', 'critical damage multiplier', [200], '%', null), row('duration', null, [20], 's', 'duration')] };
    const red = { name: 'Redline', description: 'Supercharges abilities and sets Fire Rate for weapons.', stats: [row('misc', 'melee damage bonus, follow through, and stagger chance for Kinetic Plating', [100], '%', null)] };
    const w = M.measure(lash, {}, {}).parts.find(p => p.part === 'Weapon buffs'), s = M.measure(prov, {}, {}).parts.find(p => p.unit === 'Ability Strength for allies');
    const noTorn = !M.measure(torn, {}, {}).parts.some(p => p.part === 'Weapon buffs'), noRed = !M.measure(red, {}, {}).parts.some(p => p.part === 'Weapon buffs');
    return w && near(w.multiplier, 1.3) && /30% Toxin damage to guns, 60% to melee/.test(w.line) && s && near(s.value, 0.2) && noTorn && noRed && M.HAND.Elude.evade === 1 && M.HAND.Decoy.drawFire === true;
  });
})(window.PantheonTest);
