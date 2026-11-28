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
})(window.PantheonTest);
