// Pantheon engine: Athena's briefing (roadmap C1) and reach. Pure functions; the page is app/js/athena.js.
// The briefing takes this week's Sortie and Archon Hunt from the world view the helper gives
// ({ sortie | archon: { to, missions: [{ type, node, modifier }] } }) and says, mission by mission, which enemy to
// measure against, at what level, and which weapons the mission's condition allows.
'use strict';

(function (global) {
  // One enemy a faction, the weapon planner's own. A faction with none here is said on the page, not guessed.
  const ENEMY = { Grineer: 'Heavy Gunner', Corpus: 'Corpus Tech', Infested: 'Ancient Disruptor', Corrupted: 'Corrupted Heavy Gunner', Sentient: 'Battalyst',
    'The Murmur': 'The Hollow Vein', Scaldra: 'Scaldra Dedicant', Techrot: 'Techrot Scaart' };
  // A Sortie condition that allows one kind of weapon only: { category (DE's productCategory), words (for the page),
  // weaponClass (PantheonWeapon.weaponClass, when the condition names one) }.
  const ONLY = {
    SORTIE_MODIFIER_SECONDARY_ONLY: { category: 'Pistols', words: 'secondary weapons only' },
    SORTIE_MODIFIER_MELEE_ONLY: { category: 'Melee', words: 'melee weapons only' },
    SORTIE_MODIFIER_RIFLE_ONLY: { category: 'LongGuns', words: 'rifles only', weaponClass: 'Rifle' },
    SORTIE_MODIFIER_SHOTGUN_ONLY: { category: 'LongGuns', words: 'shotguns only', weaponClass: 'Shotgun' },
    SORTIE_MODIFIER_SNIPER_ONLY: { category: 'LongGuns', words: 'sniper rifles only', weaponClass: 'Sniper' },
    SORTIE_MODIFIER_BOW_ONLY: { category: 'LongGuns', words: 'bows only', weaponClass: 'Bow' }
  };

  // A Sortie condition that changes the enemies (WARFRAME Wiki, "Sortie", the conditions table, read 2026-11-27):
  // Augmented Enemy Armor: +300% armour; Augmented Enemy Shields: +300% shields; Enemy Physical Enhancement: +85%
  // resistance to all physical damage; Enemy Elemental Enhancement: +85% resistance to all elemental damage.
  // { words, armor | shield (a multiplier), resist ('physical' | 'elemental'), keep (the share of damage left) }.
  const PHYSICAL = ['Impact', 'Puncture', 'Slash'];
  const ELEMENTAL = ['Heat', 'Cold', 'Electricity', 'Toxin', 'Blast', 'Corrosive', 'Gas', 'Magnetic', 'Radiation', 'Viral'];
  const physical = { resist: 'physical', keep: 0.15, words: 'enemies resist 85% of Impact, Puncture and Slash' };
  const elemental = { resist: 'elemental', keep: 0.15, words: 'enemies resist 85% of elemental damage' };
  const CONDITION = {
    SORTIE_MODIFIER_ARMOR: { armor: 4, words: 'enemies have 4 times their armour' },
    SORTIE_MODIFIER_SHIELDS: { shield: 4, words: 'enemies have 4 times their shields' },
    SORTIE_MODIFIER_IMPACT: physical, SORTIE_MODIFIER_PUNCTURE: physical, SORTIE_MODIFIER_SLASH: physical,
    SORTIE_MODIFIER_FIRE: elemental, SORTIE_MODIFIER_FREEZE: elemental, SORTIE_MODIFIER_ELECTRICITY: elemental, SORTIE_MODIFIER_TOXIN: elemental, SORTIE_MODIFIER_POISON: elemental,
    SORTIE_MODIFIER_EXPLOSION: elemental, SORTIE_MODIFIER_CORROSIVE: elemental, SORTIE_MODIFIER_GAS: elemental, SORTIE_MODIFIER_MAGNETIC: elemental, SORTIE_MODIFIER_RADIATION: elemental, SORTIE_MODIFIER_VIRAL: elemental
  };
  // A condition Athena names but cannot put into a kill time, with why.
  const UNCOUNTED = {
    SORTIE_MODIFIER_EXIMUS: 'more Eximus units: Athena does not measure Eximus units or Overguard',
    SORTIE_MODIFIER_LOW_ENERGY: 'your Warframe\'s energy is cut to a quarter: weapons are measured the same',
    SORTIE_MODIFIER_HAZARD_RADIATION: 'a hazard of the place: weapons are measured the same', SORTIE_MODIFIER_HAZARD_MAGNETIC: 'a hazard of the place: weapons are measured the same',
    SORTIE_MODIFIER_HAZARD_FOG: 'a hazard of the place: weapons are measured the same', SORTIE_MODIFIER_HAZARD_FIRE: 'a hazard of the place: weapons are measured the same',
    SORTIE_MODIFIER_HAZARD_ICE: 'a hazard of the place: weapons are measured the same', SORTIE_MODIFIER_HAZARD_COLD: 'a hazard of the place: weapons are measured the same'
  };
  // The scaled enemy under a condition (armour keeps the game's top of 2,700: the wiki does not say the condition
  // goes past it), and a weapon's damage by type under it. Both give back the thing itself with no condition.
  function conditionTarget(target, c) {
    if (!c || !target || (!c.armor && !c.shield)) return target;
    return Object.assign({}, target, { armor: Math.min(2700, (Number(target.armor) || 0) * (c.armor || 1)), shield: (Number(target.shield) || 0) * (c.shield || 1) });
  }
  function conditionPerType(perType, c) {
    if (!c || !c.resist || !perType) return perType;
    const hit = c.resist === 'physical' ? PHYSICAL : ELEMENTAL, out = {};
    for (const k of Object.keys(perType)) out[k] = hit.indexOf(k) >= 0 ? perType[k] * c.keep : perType[k];
    return out;
  }

  // Does the mission's condition allow this weapon? only: an ONLY entry or null (anything goes).
  function allows(only, category, weaponClass) {
    if (!only) return true;
    return category === only.category && (!only.weaponClass || weaponClass === only.weaponClass);
  }

  // The missions still running at `now`, in order: [{ title, n, node, type, modifier, range, top, to, only }].
  // levels: { sortie: ['50-60', ...], archon: [...] } (the game's level range for the first, second, third mission).
  // A group that has ended, has no end time or no missions is left out; a mission with no level range has top 0.
  function missions(world, levels, now) {
    const out = [];
    const take = (group, title, ranges) => {
      if (!group || !(Number(group.to) > now) || !Array.isArray(group.missions) || !group.missions.length) return;
      group.missions.forEach((m, i) => {
        if (!m || typeof m !== 'object') return;
        const range = String((ranges || [])[i] || ''), top = Number(range.split('-').pop()) || 0, modifier = String(m.modifier || '');
        out.push({ title, n: i + 1, node: String(m.node || ''), type: String(m.type || ''), modifier, range, top, to: Number(group.to), only: ONLY[modifier] || null, condition: CONDITION[modifier] || null, uncounted: UNCOUNTED[modifier] || '' });
      });
    };
    if (world && typeof world === 'object') {
      take(world.sortie, 'Sortie', levels && levels.sortie);
      take(world.archon, 'Archon Hunt', levels && levels.archon);
    }
    return out;
  }

  // How far something goes: the highest whole level from 1 to `top` at which fast(level) is still true, taking it
  // that once it turns false it stays false. 0: not even at level 1; top: at every level.
  function reach(fast, top) {
    const max = Math.max(1, Math.floor(Number(top) || 1));
    if (!fast(1)) return 0;
    if (fast(max)) return max;
    let lo = 1, hi = max;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (fast(mid)) lo = mid; else hi = mid; }
    return lo;
  }

  // Warframe builds on the coverage map (s50): for each role, the build of yours that scores highest in it, and
  // whether that is a gap (no build, or the best under `floor`). rows: [{ label, scores: { role: number | null } }].
  // floor null: only ranked, nothing is called a gap (the scores are not against the best in the game).
  function roleCoverage(rows, roles, floor) {
    return (roles || []).map(role => {
      let best = null;
      for (const r of rows || []) { const v = r && r.scores ? r.scores[role] : null; if (v != null && isFinite(v) && (!best || v > best.scores[role])) best = r; }
      const score = best ? best.scores[role] : null;
      return { role, best, score, gap: floor == null ? false : !best || score < floor };
    });
  }

  // Netracell keyglyphs and Deep Archimedea deviations and risk variables (s52, the large gaps). The list and the
  // wording are the WARFRAME Wiki's (app/data/wiki/gear.json). Most change how you must play, not how fast a build
  // kills; the few that change the time to kill one enemy are in MODIFIER_RULES:
  //   health: what there is to get through, as a multiple; damageTaken: what your hits are worth, as a multiple.
  const MODIFIER_RULES = {
    'Bolstered Belligerents': { health: 1.5, words: 'Overguard worth half its health is counted as half again as much to get through; Overguard\'s own resistances are not modelled' },
    'Bold Venture': { damageTaken: 1.15, words: 'enemies take 15% more damage' },
    'Sealed Armor': { damageTaken: 0.1, words: 'hits off a weak point do a tenth: counted as if no hit lands on one' }
  };
  // names: the modifiers picked. Returns { factor (what the time to kill is multiplied by), counted: [{ name, words }],
  // uncounted: [names picked that change nothing here] }.
  function modifiers(names) {
    let health = 1, taken = 1;
    const counted = [], uncounted = [];
    for (const n of Array.isArray(names) ? names : []) {
      const r = MODIFIER_RULES[n];
      if (!r) { if (n) uncounted.push(String(n)); continue; }
      if (r.health) health *= r.health;
      if (r.damageTaken) taken *= r.damageTaken;
      counted.push({ name: n, words: r.words });
    }
    return { factor: health / taken, counted, uncounted };
  }

  const api = { ENEMY, ONLY, CONDITION, UNCOUNTED, allows, missions, reach, conditionTarget, conditionPerType, roleCoverage, MODIFIER_RULES, modifiers };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonAthena = api;
})(typeof window !== 'undefined' ? window : globalThis);
