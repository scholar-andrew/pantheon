// Pantheon engine: the damage types, kept in one place (pure data and small functions, no file or network access).
// What it is for: every other engine file takes its list of damage types from here, so a type the game adds is added
// once. It sends nothing and reads nothing.
// What it refuses: to drop damage it has no name for. A slot of DE's damagePerShot list past the ones named here is
// kept under the name "Unknown damage N" (slotType), counted in the total and shown as not understood yet.
//
// The Tau combinations (Bind, Marrow, Rend) are written from what was announced for the Tau update of 2026-12-09
// (Devstream 199 and the Dev Workshop "Tau Damage Expansion", read second-hand from the WARFRAME Wiki's "Warframe: Tau"
// page and two recaps on 2026-11-28; the Workshop itself could not be read). They are estimates until the update's
// own notes are read: TAU_RULE says which parts are assumed.
'use strict';

(function (global) {
  // DE's damagePerShot order (slots 0-8 and 12 checked against single-element weapons; the rest DE's usual order).
  const SLOTS = ['Impact', 'Puncture', 'Slash', 'Heat', 'Cold', 'Electricity', 'Toxin', 'Blast', 'Radiation', 'Gas',
    'Magnetic', 'Viral', 'Corrosive', 'Void', 'Tau', 'Cinematic', 'ShieldDrain', 'HealthDrain', 'EnergyDrain', 'True'];
  const PHYSICAL = ['Impact', 'Puncture', 'Slash'];
  const PRIMARY = ['Heat', 'Cold', 'Electricity', 'Toxin'];
  const COMBINED = ['Blast', 'Corrosive', 'Gas', 'Magnetic', 'Radiation', 'Viral'];
  // Two primary elements in slot order make one combined element (keys: the two names in alphabetical order).
  const COMBINE = { 'Cold+Heat': 'Blast', 'Electricity+Heat': 'Radiation', 'Heat+Toxin': 'Gas', 'Cold+Electricity': 'Magnetic', 'Cold+Toxin': 'Viral', 'Electricity+Toxin': 'Corrosive' };
  const COMBINED_FROM = { Blast: ['Cold', 'Heat'], Radiation: ['Electricity', 'Heat'], Gas: ['Heat', 'Toxin'], Magnetic: ['Cold', 'Electricity'], Viral: ['Cold', 'Toxin'], Corrosive: ['Electricity', 'Toxin'] };

  // A Tau mod with a physical mod on the same weapon (announced; see the note at the top).
  const TAU_COMBINE = { Impact: 'Bind', Puncture: 'Marrow', Slash: 'Rend' };
  const TAU_COMBINED = ['Bind', 'Marrow', 'Rend'];
  // What is assumed about the combination, in one place, so the update's notes can correct it with one edit:
  //   needsMods   both sides must be mods (announced: the weapon's own physical damage does not set it off)
  //   merge       the Tau damage the mods add is counted as the new type (assumed, as two elements become one)
  //   pick        with several physical mods fitted, the one in the earliest slot decides (assumed)
  //   innateTau   a weapon's own Tau damage stays Tau (assumed)
  const TAU_RULE = { needsMods: true, merge: true, pick: 'first slot', innateTau: 'stays Tau', estimate: true,
    source: 'WARFRAME Wiki, "Warframe: Tau", read 2026-11-28 (the Dev Workshop itself was not read)' };

  // What each status does, in plain words, for the types that deal no damage of their own. `estimate`: announced, not
  // read from the game or from the update's notes.
  const STATUS_WORDS = {
    Tau: { text: 'Each stack makes other status effects 10% more likely on this enemy, up to 10 stacks.', estimate: false },
    Bind: { text: 'When this enemy dies, enemies within 5 m are pulled to it (1 m more for each stack).', estimate: true },
    Marrow: { text: '15% of the damage you take goes to this enemy instead (5% more for each stack, 80% at most).', estimate: true },
    Rend: { text: 'This enemy has a 20% chance for each stack to drop a Health Orb and 5% to drop an Energy Orb, up to 10 stacks.', estimate: true }
  };

  // Every type with a name a player sees, in the order lists show them.
  const NAMED = PHYSICAL.concat(PRIMARY, COMBINED, ['Void', 'Tau'], TAU_COMBINED);
  // The types a status can come from (the 13 a random status picks among, then Void and Tau and Tau's combinations).
  const STATUS = PHYSICAL.concat(PRIMARY, ['Blast', 'Corrosive', 'Gas', 'Magnetic', 'Radiation', 'Viral', 'Void', 'Tau'], TAU_COMBINED);
  const UNKNOWN_RE = /^Unknown damage \d+$/;

  // The type a slot of DE's damagePerShot holds. A slot past the named ones keeps its place in the name (counted from 1).
  function slotType(index) { return SLOTS[index] || 'Unknown damage ' + (Number(index) + 1); }
  function isUnknown(type) { return UNKNOWN_RE.test(String(type || '')); }
  function isKnown(type) { return SLOTS.includes(type) || TAU_COMBINED.includes(type); }
  // The slots of a damagePerShot list that hold damage and have no name here: [{ index, type, value }].
  function unknownSlots(damagePerShot) {
    const out = [];
    (damagePerShot || []).forEach((v, i) => { if (i >= SLOTS.length && Number(v)) out.push({ index: i, type: slotType(i), value: Number(v) }); });
    return out;
  }
  // Tau with physical mods: fitted = the physical types the build's mods raise, earliest slot first.
  // Returns { type, from, others } or null when no combination forms.
  function tauCombination(fitted) {
    const list = (fitted || []).filter(t => TAU_COMBINE[t]);
    if (!list.length) return null;
    return { type: TAU_COMBINE[list[0]], from: list[0], others: list.slice(1).map(t => TAU_COMBINE[t]) };
  }

  const api = { SLOTS, PHYSICAL, PRIMARY, COMBINED, COMBINE, COMBINED_FROM, TAU_COMBINE, TAU_COMBINED, TAU_RULE, STATUS_WORDS, NAMED, STATUS,
    slotType, isUnknown, isKnown, unknownSlots, tauCombination };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonDamage = api;
})(typeof window !== 'undefined' ? window : globalThis);
