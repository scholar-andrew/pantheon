// The forge's loadout (PantheonLoadout, plan 28 step 1, session s52): a whole loadout as the game's Arsenal lays it
// out, filled from one of your in-game loadouts or from what your last missions used. Pure: the saved loadouts come
// from PantheonAccount.presets, the missions from the mission history (the EE.log ledger's records).
//
// A loadout: { source ('' | 'preset' | 'last' | 'own'), name, presetId, at (unix ms of the newest mission, for
// 'last'), slots: { <slot>: { itemId (your copy's arsenal id, '' for something you do not own), type (its game id,
// when known), config (0-based, null = not known), configFrom (the in-game loadout the config was read from),
// at (unix ms the slot was last used, for 'last'), older (true: not from the newest mission) } } }.
// The owner's decisions (2026-11-27): "last used" is filled slot by slot from the last mission that used that slot;
// a config that is not known is left for the player to pick; any slot may hold something the account does not own.
'use strict';

(function () {
  // The Arsenal's four tabs (the owner's list). `ready`: Pantheon reads and builds these slots today (step 1).
  const TABS = [
    { id: 'main', name: 'Warframe and weapons', short: 'Warframe', ready: true, groups: [{ name: '', slots: ['frame', 'primary', 'secondary', 'melee', 'focus', 'exalted', 'exalted2', 'exalted3', 'parazon'] }] },
    { id: 'companion', name: 'Companion', short: 'Companion', ready: true, groups: [{ name: '', slots: ['companion', 'companionWeapon', 'companionClaws'] }] },
    { id: 'archgun', name: 'Arch-gun on land', short: 'Arch-gun', ready: true, groups: [{ name: '', slots: ['archgun'] }] },
    { id: 'vehicles', name: 'Archwing, Necramech and K-Drive', short: 'Vehicles', ready: true, groups: [
      { name: 'Archwing', slots: ['archwing', 'archwingGun', 'archwingMelee'] },
      { name: 'Necramech', slots: ['necramech', 'necramechGun', 'necramechExalted'] },
      { name: 'K-Drive', slots: ['kdrive'] }] }
  ];
  const SLOT_LABEL = { frame: 'Warframe', primary: 'Primary', secondary: 'Secondary', melee: 'Melee', focus: 'Focus school', exalted: 'Exalted', exalted2: 'Exalted', exalted3: 'Exalted', parazon: 'Parazon',
    companion: 'Companion', companionWeapon: 'Companion weapon', companionClaws: 'Claws', archgun: 'Arch-gun', archwing: 'Archwing', archwingGun: 'Arch-gun', archwingMelee: 'Arch-melee',
    necramech: 'Necramech', necramechGun: 'Arch-gun', necramechExalted: 'Exalted weapon', kdrive: 'K-Drive' };
  // The slots that hold an item with mod configs of its own, and the inventory lists each is filled from (step 2:
  // every slot but the Focus school; the lists are those the owner's own loadouts point into, 2026-11-27).
  const ITEM_SLOTS = { frame: ['Suits'], primary: ['LongGuns'], secondary: ['Pistols'], melee: ['Melee'], exalted: ['SpecialItems'], exalted2: ['SpecialItems'], exalted3: ['SpecialItems'], parazon: ['DataKnives'],
    companion: ['Sentinels', 'KubrowPets', 'MoaPets'], companionWeapon: ['SentinelWeapons', 'SpecialItems'], companionClaws: ['SpecialItems'], archgun: ['SpaceGuns'],
    archwing: ['SpaceSuits'], archwingGun: ['SpaceGuns'], archwingMelee: ['SpaceMelee'], necramech: ['MechSuits'], necramechGun: ['SpaceGuns'], necramechExalted: ['SpecialItems'], kdrive: ['Motorcycles'] };
  // Slots that come with something else and are never chosen by themselves: shown only when filled.
  // (companionClaws: a beast's own weapon, with its Claws mods. The game keeps the last beast's claws on a loadout
  // after the companion is changed, so the page shows the slot only beside a beast.)
  const GIVEN = ['exalted', 'exalted2', 'exalted3', 'necramechExalted', 'parazon', 'companionClaws'];
  // What a loadout carries besides the Warframe and its weapons (PantheonAccount.presets' `more`), and what is the
  // same for every loadout (PantheonAccount.vehicles).
  const MORE_SLOTS = ['companion', 'companionWeapon', 'companionClaws', 'parazon', 'archwing', 'archwingGun', 'archwingMelee'];
  const VEHICLE_SLOTS = ['necramech', 'necramechGun', 'necramechExalted', 'kdrive', 'archwing', 'archwingGun', 'archwingMelee'];
  // The mission history's own slot names (seen in the owner's records, 2026-11-27: these six; SPECIAL_C by the
  // saved loadouts' third exalted item).
  const LOG_SLOT = { SUIT_SLOT: 'frame', LONG_GUN_SLOT: 'primary', PISTOL_SLOT: 'secondary', MELEE_SLOT: 'melee', SPECIAL_A_SLOT: 'exalted', SPECIAL_B_SLOT: 'exalted2', SPECIAL_C_SLOT: 'exalted3' };
  const EXALTED = ['exalted', 'exalted2', 'exalted3'];
  const ALL_SLOTS = [].concat.apply([], TABS.map(function (t) { return [].concat.apply([], t.groups.map(function (g) { return g.slots; })); }));

  function low(x) { return String(x || '').toLowerCase(); }
  function empty() { return { source: '', name: '', presetId: '', at: 0, focus: '', slots: {} }; }
  function slotOf(itemId, config, from, more) { return Object.assign({ itemId: low(itemId), type: '', config: Number.isInteger(config) ? config : null, configFrom: Number.isInteger(config) ? from : '', at: 0, older: false }, more || {}); }
  // The rest of a loadout, from the in-game loadout it is (or matches): companion, its weapon, the Parazon, the
  // Archwing set, the Focus school; then what every loadout shares (the Necramech set, the K-Drive, and the Archwing
  // set that is on when the loadout has none of its own). `more`: marks put on each slot filled here.
  function addRest(out, preset, vehicles, more) {
    const pm = (preset && preset.more) || {}, pi = pm.items || {}, pc = pm.configs || {};
    for (const slot of MORE_SLOTS) if (pi[slot] && !out.slots[slot]) out.slots[slot] = slotOf(pi[slot], pc[slot], String((preset && preset.name) || ''), more);
    if (preset && preset.focus) out.focus = String(preset.focus);
    const vi = (vehicles && vehicles.items) || {}, vc = (vehicles && vehicles.configs) || {};
    for (const slot of VEHICLE_SLOTS) if (vi[slot] && !out.slots[slot]) out.slots[slot] = slotOf(vi[slot], vc[slot], '', Object.assign({ shared: true }, more || {}));
  }
  function filled(lo) { return !!lo && Object.keys(lo.slots || {}).some(function (k) { return !!lo.slots[k]; }); }
  function tabOf(slot) { const t = TABS.find(function (x) { return x.groups.some(function (g) { return g.slots.indexOf(slot) >= 0; }); }); return t ? t.id : 'main'; }

  // One of your in-game loadouts (PantheonAccount.presets' shape) -> a loadout.
  function fromPreset(preset, vehicles) {
    const out = empty();
    if (!preset) return out;
    out.source = 'preset'; out.name = String(preset.name || ''); out.presetId = String(preset.id || '');
    const items = preset.items || {}, configs = preset.configs || {};
    for (const slot of Object.keys(ITEM_SLOTS)) {
      if (!items[slot]) continue;
      out.slots[slot] = slotOf(items[slot], configs[slot], out.name);
    }
    addRest(out, preset, vehicles, null);
    return out;
  }

  // Which config of an item a slot uses, read from the in-game loadouts that hold the same item in the same slot:
  // the loadout `best` first (the one that matches most of the loadout), then the one you have on, then the game's
  // order. { config, from } or null when no loadout says.
  function configFor(presets, slot, itemId, best) {
    const want = low(itemId);
    const hits = (presets || []).filter(function (p) { return p && p.items && low(p.items[slot]) === want && p.configs && Number.isInteger(p.configs[slot]); });
    if (!hits.length) return null;
    const hit = (best && hits.find(function (p) { return p.id === best.id; })) || hits.find(function (p) { return p.active; }) || hits[0];
    return { config: hit.configs[slot], from: String(hit.name || '') };
  }
  // The in-game loadout that holds most of these slots' items (the same Warframe counts double); null when none
  // holds any.
  function bestPreset(presets, slots) {
    let best = null, top = 0;
    for (const p of presets || []) {
      if (!p || !p.items) continue;
      let n = 0;
      for (const slot of Object.keys(slots)) if (slots[slot] && low(p.items[slot]) === slots[slot].itemId) n += slot === 'frame' ? 2 : 1;
      if (n > top || (n === top && n > 0 && p.active && !(best && best.active))) { best = p; top = n; }
    }
    return top > 0 ? best : null;
  }

  // What your last missions used. missions: the mission history, any order ([{ endedAt, startedAt, used: [{ slot,
  // itemId }] }]); presets: your in-game loadouts (for the configs). Each slot comes from the newest mission that
  // used it; the exalted slots only from a mission flown with the same Warframe (they belong to it).
  // The mission history records the Warframe, the three weapons and the exalted items only (the owner's records
  // hold no other slot, 2026-11-27). The rest (companion, Parazon, Arch-gun, Archwing set, Focus school) is taken
  // from the in-game loadout with the same Warframe that holds most of the same gear, and marked `assumed`.
  function lastUsed(missions, presets, vehicles) {
    const out = empty();
    const when = function (m) { return Number(m && (m.endedAt || m.startedAt)) || 0; };
    const list = (missions || []).filter(function (m) { return m && Array.isArray(m.used) && m.used.some(function (u) { return u && LOG_SLOT[u.slot] && /^[0-9a-f]{24}$/.test(low(u.itemId)); }); })
      .slice().sort(function (a, b) { return when(b) - when(a); });
    if (!list.length) return out;
    out.source = 'last'; out.at = when(list[0]);
    const idOf = function (m, slot) { const u = m.used.find(function (x) { return x && LOG_SLOT[x.slot] === slot && /^[0-9a-f]{24}$/.test(low(x.itemId)); }); return u ? low(u.itemId) : ''; };
    for (const slot of Object.keys(LOG_SLOT).map(function (k) { return LOG_SLOT[k]; })) {
      const frameId = out.slots.frame ? out.slots.frame.itemId : '';
      const m = list.find(function (x) { return idOf(x, slot) && (EXALTED.indexOf(slot) < 0 || (frameId && idOf(x, 'frame') === frameId)); });
      if (!m) continue;
      out.slots[slot] = { itemId: idOf(m, slot), type: '', config: null, configFrom: '', at: when(m), older: when(m) < out.at };
    }
    const best = bestPreset(presets, out.slots);
    for (const slot of Object.keys(out.slots)) {
      const c = configFor(presets, slot, out.slots[slot].itemId, best);
      if (c) { out.slots[slot].config = c.config; out.slots[slot].configFrom = c.from; }
    }
    out.name = best && Object.keys(out.slots).every(function (s) { return low(best.items[s]) === out.slots[s].itemId; }) ? String(best.name || '') : '';
    const same = best && out.slots.frame && low(best.items.frame) === out.slots.frame.itemId ? best : null;
    if (same && same.items.archgun && !out.slots.archgun) out.slots.archgun = slotOf(same.items.archgun, (same.configs || {}).archgun, String(same.name || ''), { assumed: true });
    out.restFrom = same ? String(same.name || '') : '';
    addRest(out, same, vehicles, { assumed: true });
    return out;
  }

  // Puts one thing in a slot by hand (the picker): your own copy (itemId) or anything in the game (type alone).
  function put(lo, slot, thing) {
    const out = { source: lo && lo.source ? lo.source : 'own', name: lo ? lo.name : '', presetId: lo ? lo.presetId : '', at: lo ? lo.at : 0, focus: (lo && lo.focus) || '', restFrom: (lo && lo.restFrom) || '', slots: Object.assign({}, lo ? lo.slots : {}) };
    if (ALL_SLOTS.indexOf(slot) < 0) return out;
    if (!thing || (!thing.itemId && !thing.type)) delete out.slots[slot];
    else out.slots[slot] = { itemId: low(thing.itemId), type: String(thing.type || ''), config: Number.isInteger(thing.config) ? thing.config : null, configFrom: '', at: 0, older: false };
    // A loadout changed by hand is no longer the in-game one it started as.
    if (out.source === 'preset' || out.source === 'last') { out.source = 'own'; out.presetId = ''; }
    // Another Warframe does not carry the first one's exalted items.
    if (slot === 'frame') for (const x of EXALTED) delete out.slots[x];
    if (slot === 'necramech') delete out.slots.necramechExalted;
    if (slot === 'companion') delete out.slots.companionClaws;
    return out;
  }

  // (s57) A slot may carry its own build (a loadout read from an Overframe link): the saved-build shape of its kind,
  // kept as it is but checked field by field: game paths, ranks 0-30, polarities by DE's AP_ names. null when unusable.
  const PATH = /^\/Lotus\/[A-Za-z0-9_/]{1,200}$/, POL = /^(AP_[A-Z]{3,10})?$/;
  function cleanRef(r) { return r && typeof r === 'object' && typeof r.id === 'string' && PATH.test(r.id) ? { id: r.id, rank: Math.max(0, Math.min(30, Math.floor(Number(r.rank) || 0))) } : null; }
  function cleanList(a, n) { const out = []; for (let i = 0; i < n; i++) out.push(cleanRef(Array.isArray(a) ? a[i] : null)); return out; }
  function cleanPol(p) { return typeof p === 'string' && POL.test(p) ? p : ''; }
  function cleanBuild(b) {
    if (!b || typeof b !== 'object') return null;
    const name = typeof b.name === 'string' ? b.name.replace(/[<>\u0000-\u001f]/g, ' ').slice(0, 60) : '';
    const pol = b.polarities && typeof b.polarities === 'object' ? b.polarities : {};
    const pols = keys => { const o = { mods: Array.from({ length: 8 }, (_, i) => cleanPol((pol.mods || [])[i])) }; for (const k of keys) o[k] = cleanPol(pol[k]); return o; };
    if (typeof b.frame === 'string' && PATH.test(b.frame)) {
      const f = { name, frame: b.frame, mods: cleanList(b.mods, 8), aura: cleanRef(b.aura), exilus: cleanRef(b.exilus), arcanes: cleanList(b.arcanes, 2), polarities: pols(['aura', 'exilus']) };
      // (s57) Its Helminth ability (a name and its ability slot) and its exalted weapons' mods (the Warframe bench's extras).
      if (b.helminth && typeof b.helminth.ability === 'string' && /^[\w :'.,&()-]{1,60}$/.test(b.helminth.ability)) f.helminth = { ability: b.helminth.ability, slot: Math.max(1, Math.min(4, Math.floor(Number(b.helminth.slot) || 1))) };
      if (Array.isArray(b.extras)) f.extras = b.extras.slice(0, 3).filter(x => x && typeof x.item === 'string' && PATH.test(x.item)).map(x => {
        const xp = x.polarities && typeof x.polarities === 'object' ? x.polarities : {};
        return { item: x.item, mods: cleanList(x.mods, 8), aura: null, exilus: cleanRef(x.exilus), stance: cleanRef(x.stance), arcane: cleanRef(x.arcane),
          polarities: { mods: Array.from({ length: 8 }, (_, i) => cleanPol((xp.mods || [])[i])), aura: '', exilus: cleanPol(xp.exilus), stance: cleanPol(xp.stance) } };
      });
      return f;
    }
    if (typeof b.weapon === 'string' && PATH.test(b.weapon)) {
      const w = { name, weapon: b.weapon, mods: cleanList(b.mods, 8), exilus: cleanRef(b.exilus), stance: cleanRef(b.stance), arcane: cleanRef(b.arcane), valence: b.valence && ['Heat', 'Cold', 'Electricity', 'Toxin', 'Impact', 'Magnetic', 'Radiation', 'Puncture', 'Slash'].indexOf(b.valence.element) >= 0 ? { element: b.valence.element, percent: Math.max(0, Math.min(60, Number(b.valence.percent) || 0)) } : { element: '', percent: 0 }, polarities: pols(['exilus', 'stance']) };
      // An Incarnon weapon's chosen evolutions (perk ids, one a tier) and whether its Incarnon form is on.
      if (Array.isArray(b.perks)) w.perks = b.perks.slice(0, 6).map(x => (typeof x === 'string' && x.length < 80 && /^[\w :'.,&()-]+$/.test(x) ? x : null));
      if (b.use && b.use.evo === true) w.use = { evo: true, frame: null, shards: null };
      // A riven: rank, polarity and up to four stats { tag, value, curse, roll }.
      if (b.riven && typeof b.riven === 'object') w.riven = { rank: Math.max(0, Math.min(8, Math.floor(Number(b.riven.rank) || 0))), polarity: cleanPol(b.riven.polarity),
        stats: (Array.isArray(b.riven.stats) ? b.riven.stats : []).slice(0, 4).filter(s => s && typeof s.tag === 'string' && /^[A-Za-z]{1,80}$/.test(s.tag) && isFinite(Number(s.value)))
          .map(s => ({ tag: s.tag, value: Number(s.value), curse: !!s.curse, roll: s.roll == null ? null : Math.max(0, Math.min(1, Number(s.roll))) })) };
      return w;
    }
    if ((b.kind === 'companion' || b.kind === 'vehicle') && typeof b.item === 'string' && PATH.test(b.item)) return { name, kind: b.kind, item: b.item, mods: cleanList(b.mods, 12), polarities: { mods: Array.from({ length: 12 }, (_, i) => cleanPol((pol.mods || [])[i])) } };
    return null;
  }
  // A build as the config shape the account gives an item's configs (PantheonAccount: mods by game path), so the
  // loadout screen lists, counts and opens it as it does one of yours.
  function configOf(b) {
    const c = cleanBuild(b);
    if (!c) return null;
    const t = r => (r ? { type: r.id, rank: r.rank, riven: null } : null);
    const mods = (c.mods || []).map(t);
    return { config: null, name: 'from the link', fromLink: true, mods: mods.slice(0, 8), extra: mods.slice(8).filter(Boolean), exilus: t(c.exilus), stance: t(c.stance), aura: t(c.aura),
      arcanes: (c.arcanes || [c.arcane]).filter(Boolean).map(t), missing: 0 };
  }
  // What is kept in the browser between visits, and read back checked (ids and game paths only).
  function toSaved(lo, view) {
    const slots = {};
    for (const slot of ALL_SLOTS) {
      const s = lo && lo.slots && lo.slots[slot];
      if (s) { slots[slot] = { itemId: s.itemId || '', type: s.type || '', config: Number.isInteger(s.config) ? s.config : null, configFrom: s.configFrom || '', at: Number(s.at) || 0, older: !!s.older, assumed: !!s.assumed, shared: !!s.shared };
        const kb = s.build ? cleanBuild(s.build) : null; if (kb) slots[slot].build = kb; }
    }
    return { v: 1, source: (lo && lo.source) || '', name: (lo && lo.name) || '', presetId: (lo && lo.presetId) || '', at: (lo && Number(lo.at)) || 0, slots: slots,
      focus: (lo && lo.focus) || '', restFrom: (lo && lo.restFrom) || '',
      tab: (view && view.tab) || 'main', selected: (view && view.selected) || '' };
  }
  function fromSaved(raw) {
    const out = { loadout: empty(), tab: 'main', selected: '' };
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return out;
    const lo = out.loadout;
    lo.source = ['preset', 'last', 'own'].indexOf(raw.source) >= 0 ? raw.source : '';
    lo.name = typeof raw.name === 'string' ? raw.name.slice(0, 80) : '';
    lo.presetId = /^[0-9a-f]{24}$/.test(low(raw.presetId)) ? low(raw.presetId) : '';
    lo.at = Number(raw.at) > 0 ? Number(raw.at) : 0;
    const slots = raw.slots && typeof raw.slots === 'object' ? raw.slots : {};
    for (const slot of ALL_SLOTS) {
      const s = slots[slot];
      if (!s || typeof s !== 'object') continue;
      const itemId = /^[0-9a-f]{24}$/.test(low(s.itemId)) ? low(s.itemId) : '', type = typeof s.type === 'string' && /^\/Lotus\/[A-Za-z0-9_/]{1,200}$/.test(s.type) ? s.type : '';
      if (!itemId && !type) continue;
      lo.slots[slot] = { itemId: itemId, type: type, config: Number.isInteger(s.config) && s.config >= 0 && s.config < 12 ? s.config : null,
        configFrom: typeof s.configFrom === 'string' ? s.configFrom.slice(0, 80) : '', at: Number(s.at) > 0 ? Number(s.at) : 0, older: !!s.older, assumed: !!s.assumed, shared: !!s.shared };
      const kb = s.build ? cleanBuild(s.build) : null; if (kb) lo.slots[slot].build = kb;
    }
    lo.focus = ['Madurai', 'Vazarin', 'Naramon', 'Zenurik', 'Unairu'].indexOf(raw.focus) >= 0 ? raw.focus : '';
    lo.restFrom = typeof raw.restFrom === 'string' ? raw.restFrom.slice(0, 80) : '';
    if (!filled(lo)) { lo.source = ''; lo.name = ''; lo.presetId = ''; lo.at = 0; lo.focus = ''; lo.restFrom = ''; }
    out.tab = TABS.some(function (t) { return t.id === raw.tab; }) ? raw.tab : 'main';
    out.selected = ALL_SLOTS.indexOf(raw.selected) >= 0 ? raw.selected : '';
    return out;
  }

  // ---- Step 3: what the rest of a loadout gives one weapon -----------------------------------------------------
  // The gear whose set mods count together in the game: the Warframe, its weapons and exalted items, the companion
  // and the companion's weapon.
  const SET_SLOTS = ['frame', 'primary', 'secondary', 'melee', 'exalted', 'exalted2', 'exalted3', 'companion', 'companionWeapon'];
  // gear: [{ slot, name, sets: [the set id of each set mod fitted, one entry a mod] }]; own: the slot being worked
  // out (its own pieces are counted by the weapon maths itself), or null for the whole loadout.
  // Returns { pieces: { <set id>: n }, from: { <set id>: [{ slot, name, n }] } }: the pieces on the other gear.
  function setPieces(gear, own) {
    const pieces = {}, from = {};
    for (const g of gear || []) {
      if (!g || g.slot === own || SET_SLOTS.indexOf(g.slot) < 0) continue;
      const mine = {};
      for (const s of g.sets || []) if (s) mine[s] = (mine[s] || 0) + 1;
      for (const s of Object.keys(mine)) { pieces[s] = (pieces[s] || 0) + mine[s]; (from[s] = from[s] || []).push({ slot: g.slot, name: String(g.name || ''), n: mine[s] }); }
    }
    return { pieces: pieces, from: from };
  }
  // The buffs a Warframe's abilities give its weapons, from the ability measures of its kit (PantheonAbilityMeasures
  // .measure per ability), each with the way the game applies it (s52, the owner: "worked out one ability at a time").
  // BUFF_RULES, by ability name (WARFRAME Wiki, each ability's page and Damage/Calculation):
  //   faction:  counts as a bonus against a faction, like a Bane mod: it multiplies the hit, and damage over time is
  //             multiplied by it a second time (Roar).
  //   base:     adds to the base damage mods, beside Serration and the like, so it is worth less on a weapon that has
  //             those (Vex Armor's Fury, Octavia's Amp).
  //   final:    a multiplier of its own on the whole hit (Eclipse).
  //   instance: a second hit of one damage type worth a share of the whole hit (Xata's Whisper: Void; Toxic Lash: Toxin).
  //   element:  more damage of one type as a share of the weapon's base damage, like an elemental mod, kept apart
  //             from the weapon's own elements (Nourish: Viral).
  //   critFlat: critical chance added after the mods, as flat points (Wrathful Advance on melee; Covenant; Overdrive's
  //             "final Critical Chance Vulnerability" on the enemies it hits).
  //   critMod:  critical chance added beside the mods, like Point Strike (Cathode Grace: "additive to the bonus from mods").
  //   critDmgMod: critical damage added beside the mods, like Vital Sense (Grave Spirit: "stacks additively with critical
  //             damage mods").
  //   critDmgFinal: critical damage that multiplies every other source (Electric Shield: "multiplicative to all other
  //             sources of critical damage"; only shots fired through it, so not melee).
  //   (s57: the four from their WARFRAME Wiki pages, read 2026-12-03; the first nine checked against their pages
  //   2026-12-05: all as written but Amp, which is a base damage bonus.)
  // only: 'melee' when the buff acts on melee weapons alone; 'gun' when not on melee. An ability with no rule here is taken as `final` and
  // marked assumed: the page says so beside it.
  const BUFF_RULES = {
    'Roar': { how: 'faction' },
    'Vex Armor': { how: 'base' },
    'Eclipse': { how: 'final' },
    // (s57, checked on the WARFRAME Wiki's Amp page: "stacks additively with base damage mods like Serration"; on melee
    // "additively with melee damage mods like Pressure Point") beside the base damage mods, not a multiplier of its own
    'Amp': { how: 'base' },
    "Xata's Whisper": { how: 'instance', type: 'Void' },
    'Toxic Lash': { how: 'instance', type: 'Toxin' },
    'Nourish': { how: 'element', type: 'Viral' },
    'Wrathful Advance': { how: 'critFlat', only: 'melee' },
    'Covenant': { how: 'critFlat' },
    'Overdrive': { how: 'critFlat' },
    'Cathode Grace': { how: 'critMod' },
    'Grave Spirit': { how: 'critDmgMod' },
    'Electric Shield': { how: 'critDmgFinal', only: 'gun' }
  };
  const HOW_WORDS = {
    faction: 'counts as faction damage: it multiplies the hit, and damage over time a second time',
    base: 'adds to the base damage mods, so it is worth less beside Serration and the like',
    final: 'its own multiplier on the whole hit',
    instance: 'a second hit worth this share of the whole hit',
    element: 'added like an elemental mod, kept apart from the weapon\'s own elements',
    critFlat: 'critical chance added after the mods',
    critMod: 'critical chance added beside the mods, like Point Strike',
    critDmgMod: 'critical damage added beside the mods, like Vital Sense',
    critDmgFinal: 'critical damage multiplied on top of every other source',
    speed: 'adds to fire rate and attack speed mods'
  };
  // [{ ability, helminth, kind ('damage' | 'fireRate' | 'critChance'), amount (0.5 = +50%), how, type, only, assumed, words }].
  function abilityBuffs(measures) {
    const out = [];
    for (const m of measures || []) {
      const name = String((m && m.name) || ''), rule = BUFF_RULES[name] || null;
      for (const p of (m && m.parts) || []) {
        if (!p || p.part !== 'Weapon buffs') continue;
        const base = { ability: name, helminth: !!m.helminth };
        if (p.unit === 'x weapon damage' && Number(p.multiplier) > 1 && (!rule || rule.how !== 'critFlat')) {
          const how = rule ? rule.how : 'final';
          out.push(Object.assign(base, { kind: 'damage', amount: Number(p.multiplier) - 1, how: how, type: (rule && rule.type) || '', only: (rule && rule.only) || '', assumed: !rule, words: HOW_WORDS[how] }));
        } else if (p.unit === 'x fire rate' && Number(p.value) > 1) out.push(Object.assign(base, { kind: 'fireRate', amount: Number(p.value) - 1, how: 'speed', type: '', only: (rule && rule.only) || '', assumed: false, words: HOW_WORDS.speed }));
        // A critical chance buff is counted only for an ability whose rule says it is flat points; the others stay out
        // (the measure does not say whether they add or multiply).
        else if (p.unit === 'critical chance added' && rule && (rule.how === 'critFlat' || rule.how === 'critMod') && Number(p.value) > 0) out.push(Object.assign(base, { kind: 'critChance', amount: Number(p.value), how: rule.how, type: '', only: rule.only || '', assumed: false, words: HOW_WORDS[rule.how] }));
        // (s57) Critical damage buffs, by the rule of how each adds (Grave Spirit, Electric Shield).
        else if (p.unit === 'critical damage added' && rule && (rule.how === 'critDmgMod' || rule.how === 'critDmgFinal') && Number(p.value) > 0) out.push(Object.assign(base, { kind: 'critDamage', amount: Number(p.value), how: rule.how, type: '', only: rule.only || '', assumed: false, words: HOW_WORDS[rule.how] }));
      }
    }
    return out;
  }
  // The buffs that are switched on, as the weapon maths' outside sums. opts.melee: the weapon swings (a buff for
  // melee alone is left out for a gun). Faction buffs add to one another, final ones multiply one another, and the
  // two multiply; base ones add to the damage mods; fire rate buffs add up like fire rate mods.
  function buffSum(buffs, opts) {
    const melee = !!(opts && opts.melee);
    let faction = 0, mult = 1, rate = 0, base = 0, crit = 0, critMod = 0, critDmg = 0, critDmgFinal = 1, physical = 0;
    const extra = {};
    for (const b of buffs || []) {
      if (!b || !b.on || !(Number(b.amount) > 0)) continue;
      if (b.only === 'melee' && !melee) continue;
      if (b.only === 'gun' && melee) continue;
      const a = Number(b.amount);
      if (b.kind === 'fireRate') rate += a;
      else if (b.kind === 'critChance') { if (b.how === 'critMod') critMod += a; else crit += a; }
      else if (b.kind === 'critDamage') { if (b.how === 'critDmgFinal') critDmgFinal *= 1 + a; else critDmg += a; }
      else if (b.kind === 'damage') {
        if (b.how === 'faction') faction += a;
        else if (b.how === 'physical') physical += a;   // (s57) every physical type, like IPS mods (Phoenix Talons)
        else if (b.how === 'base') base += a;
        else if ((b.how === 'instance' || b.how === 'element') && b.type) { const k = (b.how === 'instance' ? 'extra' : 'elem') + b.type; extra[k] = (extra[k] || 0) + a; }
        else mult *= 1 + a;
      }
    }
    const out = {}, whole = (1 + faction) * mult;
    if (whole > 1) out.finalDamage = whole - 1;
    if (faction > 0) out.dotExtra = faction;
    if (base > 0) out.damage = base;
    if (rate > 0) out.fireRate = rate;
    if (crit > 0) out.critChanceFlat = crit;
    if (critMod > 0) out.critChance = critMod;
    if (critDmg > 0) out.critDamage = critDmg;
    if (critDmgFinal > 1) out.critDamageFinal = critDmgFinal - 1;
    if (physical > 0) out.physicalAll = physical;
    for (const k of Object.keys(extra)) out[k] = extra[k];
    return out;
  }

  // ---- The loadout picker's order and search (s53) ----
  // entries: [{ name, frame: { name } | null, active, kind ('preset' | 'own'), order (the game's own order) }].
  // 'name': by the loadout's name, as the game's own list is by default (capitals and small letters alike, numbers
  // by their value so "2." comes before "10."); 'frame': by the Warframe's name, then the loadout's; 'game': the
  // order the game keeps them in; 'on': the one you have on first, then by name. A search keeps the loadouts
  // whose name or Warframe holds every word typed.
  const PICK_SORTS = [{ id: 'name', label: 'Name' }, { id: 'frame', label: 'Warframe' }, { id: 'game', label: 'Order made in the game' }, { id: 'on', label: 'The one I have on first' }];
  function pickOrder(entries, sort, query) {
    const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    const text = e => (String(e.name || '') + ' ' + String((e.frame && e.frame.name) || '')).toLowerCase();
    const cmp = (a, b) => String(a || '').localeCompare(String(b || ''), 'en', { numeric: true, sensitivity: 'base' });
    const byName = (a, b) => cmp(a.name, b.name) || (a.order || 0) - (b.order || 0);
    const list = (entries || []).filter(e => e && words.every(w => text(e).indexOf(w) >= 0));
    if (sort === 'game') return list.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    if (sort === 'frame') return list.slice().sort((a, b) => cmp((a.frame && a.frame.name) || '\uffff', (b.frame && b.frame.name) || '\uffff') || byName(a, b));
    if (sort === 'on') return list.slice().sort((a, b) => Number(!!b.active) - Number(!!a.active) || byName(a, b));
    return list.slice().sort(byName);
  }

  const api = { cleanBuild: cleanBuild, configOf: configOf, PICK_SORTS: PICK_SORTS, pickOrder: pickOrder, SET_SLOTS: SET_SLOTS, setPieces: setPieces, abilityBuffs: abilityBuffs, buffSum: buffSum, BUFF_RULES: BUFF_RULES, GIVEN: GIVEN, MORE_SLOTS: MORE_SLOTS, VEHICLE_SLOTS: VEHICLE_SLOTS, TABS: TABS, SLOT_LABEL: SLOT_LABEL, ITEM_SLOTS: ITEM_SLOTS, LOG_SLOT: LOG_SLOT, EXALTED: EXALTED, ALL_SLOTS: ALL_SLOTS, empty: empty, filled: filled, tabOf: tabOf,
    fromPreset: fromPreset, configFor: configFor, bestPreset: bestPreset, lastUsed: lastUsed, put: put, toSaved: toSaved, fromSaved: fromSaved };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.PantheonLoadout = api;
})();
