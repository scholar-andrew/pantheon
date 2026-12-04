// Tests for Athena's briefing and reach (app/js/engine/athena.js), over a made-up week.
'use strict';

(function (T) {
  const A = window.PantheonAthena;
  const NOW = 1800000000000, LEVELS = { sortie: ['50-60', '65-80', '80-100'], archon: ['130-135', '135-140', '145-150'] };

  T('Athena: this week\'s missions are listed in order with their level and weapon rule', () => {
    const world = {
      sortie: { to: NOW + 1000, missions: [{ type: 'MT_EXTERMINATION', node: 'SolNode27', modifier: 'SORTIE_MODIFIER_SECONDARY_ONLY' }, { type: 'MT_SURVIVAL', node: 'SolNode712', modifier: 'SORTIE_MODIFIER_ARMOR' }, null, { type: 'MT_ASSASSINATION', node: 'SolNode401' }] },
      archon: { to: NOW + 5000, missions: [{ type: 'MT_DEFENSE', node: 'SolNode101' }] }
    };
    const m = A.missions(world, LEVELS, NOW);
    return m.length === 4 && m.map(x => x.title + x.n).join() === 'Sortie1,Sortie2,Sortie4,Archon Hunt1' &&
      m[0].top === 60 && m[0].range === '50-60' && m[0].only.category === 'Pistols' && m[1].top === 80 && m[1].only === null && m[1].modifier === 'SORTIE_MODIFIER_ARMOR' &&
      m[2].top === 0 && m[2].range === '' && m[3].top === 135 && m[3].to === NOW + 5000 && m[3].modifier === '';
  });

  T('Athena: a week that has ended, or is not there, gives no missions', () => {
    const ended = { sortie: { to: NOW - 1, missions: [{ type: 'MT_X', node: 'SolNode1' }] }, archon: { to: NOW + 1, missions: [] } };
    return A.missions(ended, LEVELS, NOW).length === 0 && A.missions(null, LEVELS, NOW).length === 0 && A.missions({}, null, NOW).length === 0 &&
      A.missions({ sortie: { missions: [{ node: 'SolNode1' }] } }, LEVELS, NOW).length === 0 && A.missions({ sortie: { to: NOW + 1, missions: 'no' } }, LEVELS, NOW).length === 0 &&
      A.missions({ archon: { to: NOW + 1, missions: [{ node: 'SolNode1' }] } }, null, NOW)[0].top === 0;
  });

  T('Athena: a "one kind of weapon only" condition allows that kind and no other', () => {
    const O = A.ONLY;
    return A.allows(null, 'Melee', 'Melee') && A.allows(O.SORTIE_MODIFIER_SECONDARY_ONLY, 'Pistols', 'Pistol') && !A.allows(O.SORTIE_MODIFIER_SECONDARY_ONLY, 'LongGuns', 'Rifle') &&
      A.allows(O.SORTIE_MODIFIER_SHOTGUN_ONLY, 'LongGuns', 'Shotgun') && !A.allows(O.SORTIE_MODIFIER_SHOTGUN_ONLY, 'LongGuns', 'Rifle') && !A.allows(O.SORTIE_MODIFIER_SHOTGUN_ONLY, 'Pistols', 'Shotgun') &&
      A.allows(O.SORTIE_MODIFIER_BOW_ONLY, 'LongGuns', 'Bow') && !A.allows(O.SORTIE_MODIFIER_SNIPER_ONLY, 'LongGuns', 'Bow') && A.allows(O.SORTIE_MODIFIER_MELEE_ONLY, 'Melee', 'Melee') &&
      A.ENEMY.Grineer === 'Heavy Gunner' && A.ENEMY['The Murmur'] === 'The Hollow Vein' && A.ENEMY.Narmer === undefined;
  });

  T('Athena: how far a build goes is the last level it still holds at', () => {
    let asked = 0;
    const upTo = n => level => { asked++; return level <= n; };
    const r = [A.reach(upTo(137), 9999), A.reach(upTo(1), 9999), A.reach(upTo(0), 9999), A.reach(upTo(20000), 9999), A.reach(upTo(9998), 9999), A.reach(upTo(5), 1), A.reach(upTo(5), 0)];
    return r.join() === '137,1,0,9999,9998,1,1' && asked < 120;
  });
})(window.PantheonTest);

(function (T) {
  const A = window.PantheonAthena;
  T('athena: Sortie conditions from the wiki: Augmented Enemy Armor is 4 times the armour (never past 2,700), Augmented Enemy Shields 4 times the shields, a physical enhancement leaves 15% of Impact, Puncture and Slash, an elemental one 15% of the elements; an Eximus Stronghold is named as not counted', () => {
    const t = { faction: 'Grineer', health: 1000, shield: 200, armor: 500 };
    const armour = A.conditionTarget(t, A.CONDITION.SORTIE_MODIFIER_ARMOR), top = A.conditionTarget({ armor: 900, shield: 0 }, A.CONDITION.SORTIE_MODIFIER_ARMOR), shields = A.conditionTarget(t, A.CONDITION.SORTIE_MODIFIER_SHIELDS);
    const per = { Slash: 100, Heat: 100, Viral: 40, Void: 10 };
    const phys = A.conditionPerType(per, A.CONDITION.SORTIE_MODIFIER_SLASH), elem = A.conditionPerType(per, A.CONDITION.SORTIE_MODIFIER_FIRE);
    const m = A.missions({ sortie: { to: 10, missions: [{ type: 'MT_RESCUE', node: 'SolNode1', modifier: 'SORTIE_MODIFIER_ARMOR' }, { type: 'MT_X', node: 'SolNode2', modifier: 'SORTIE_MODIFIER_EXIMUS' }] } }, { sortie: ['50-60', '65-80'] }, 5);
    return armour.armor === 2000 && armour.shield === 200 && top.armor === 2700 && shields.shield === 800 && shields.armor === 500 && A.conditionTarget(t, null) === t
      && Math.abs(phys.Slash - 15) < 1e-9 && phys.Heat === 100 && Math.abs(elem.Heat - 15) < 1e-9 && Math.abs(elem.Viral - 6) < 1e-9 && elem.Slash === 100 && elem.Void === 10 && A.conditionPerType(per, null) === per
      && m[0].condition.armor === 4 && m[0].uncounted === '' && m[1].condition === null && /Eximus/.test(m[1].uncounted);
  });
})(window.PantheonTest);

(function (T) {
  const A = window.PantheonAthena;
  T('athena: an Eximus (wiki, Enemy Level Scaling and Overguard): health max(B x 1.1, 0.25 or 0.375 x (B + 900) x the level step), shields max(B x 1.1, B x the step), Overguard broken by raw damage with Void at x1.5', () => {
    const rec = { General: { Faction: 'Grineer' }, Stats: { Health: 300, Shield: 0, Armor: 500, BaseLevel: 1 } }, x = A.eximusRecord(rec, 30);
    const og = A.eximusOverguard(1), og60 = A.eximusOverguard(60);
    return Math.abs(A.eximusStep(30) - 1.875) < 1e-9 && A.eximusStep(10) === 1 && A.eximusStep(500) === 6 && Math.abs(A.eximusStep(40) - (2.5 + 5 * 2 / 15)) < 1e-9
      && Math.abs(A.eximusHealth(300, 30, true) - 562.5) < 1e-9 && Math.abs(A.eximusHealth(300, 10, true) - 330) < 1e-9 && Math.abs(A.eximusHealth(100, 60, false) - 1800) < 1e-9
      && Math.abs(A.eximusShield(150, 120) - 900) < 1e-9 && Math.abs(A.eximusShield(150, 10) - 165) < 1e-9
      && Math.abs(x.Stats.Health - 562.5) < 1e-9 && x.Stats.Armor === 500 && rec.Stats.Health === 300
      && Math.abs(og - 12) < 1e-9 && og60 > 100000 && A.overguardSeconds(1000, 100, 0.5) === 8 && A.overguardSeconds(0, 0, 0) === 0 && A.overguardSeconds(10, 0, 0) === null
      && A.voidShare({ perType: { Void: 30, Heat: 90 } }) === 0.25 && A.voidShare(null) === 0;
  });
})(window.PantheonTest);

(function (T) {
  const A = window.PantheonAthena;
  T('athena: Warframe builds by role: the best build a role and its score; under the floor of 6 or with no build it is a gap; with no floor nothing is a gap', () => {
    const rows = [{ label: 'Rhino A', scores: { survival: 8.2, support: 3, utility: null } }, { label: 'Wisp B', scores: { survival: 5, support: 5.9, utility: null } }];
    const c = A.roleCoverage(rows, ['survival', 'support', 'utility'], 6), ranked = A.roleCoverage(rows, ['support'], null);
    return c[0].best.label === 'Rhino A' && c[0].score === 8.2 && !c[0].gap && c[1].best.label === 'Wisp B' && c[1].gap && c[2].best === null && c[2].gap && c[2].score === null
      && ranked[0].best.label === 'Wisp B' && !ranked[0].gap && A.roleCoverage([], ['survival'], 6)[0].gap;
  });
})(window.PantheonTest);
