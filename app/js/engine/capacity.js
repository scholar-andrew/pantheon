// Pantheon engine: mod capacity and slot polarities, as the game's upgrade screen works them out.
// Pure code (no page, no network). Checked against the owner's upgrade-screen snapshots (2026-11-23):
//   Braton, 8 mods + Exilus, shows 0/60; Mesa with Energy Siphon in a matching aura slot shows 9/74;
//   Skana with Crimson Dervish in a matching stance slot shows 4/70.
// Rules used:
//   a mod's drain is its base drain plus its rank;
//   in a slot of its own polarity the drain is halved, rounded up;
//   in a slot of another polarity it is raised by a quarter, rounded to the nearest whole;
//   an aura or stance has a negative drain: it adds capacity, doubled in a slot of its own polarity and cut by a
//   fifth (rounded to the nearest whole) in a slot of another polarity. [The two "other polarity" roundings are
//   from the wiki's description, not yet seen on a snapshot.]
//   capacity is the item's rank (to 40 for the few items that go that far; never less than the player's mastery rank,
//   to 30), doubled by a Catalyst or Reactor.
'use strict';

(function () {
  const POLARITY = { AP_ATTACK: 'Madurai', AP_DEFENSE: 'Vazarin', AP_TACTIC: 'Naramon', AP_POWER: 'Zenurik', AP_WARD: 'Unairu', AP_PRECEPT: 'Penjaga', AP_UMBRA: 'Umbra', AP_ANY: 'Any', AP_UNIVERSAL: '' };
  // Short marks for the polarities (the game draws symbols; these are letters people use for them).
  const MARK = { AP_ATTACK: 'V', AP_DEFENSE: 'D', AP_TACTIC: '—', AP_POWER: '=', AP_WARD: 'R', AP_PRECEPT: 'Y', AP_UMBRA: 'U', AP_ANY: '✱', AP_UNIVERSAL: '' };
  const PICKABLE = ['AP_ATTACK', 'AP_DEFENSE', 'AP_TACTIC', 'AP_POWER', 'AP_WARD', 'AP_PRECEPT', 'AP_UMBRA', 'AP_ANY'];
  // Extra slots after the eight mod slots, in the account file's order (see account.js EXTRA_LAYOUT).
  const EXTRA = { LongGuns: ['exilus'], Pistols: ['exilus'], SpaceGuns: ['exilus'], Melee: ['stance', 'exilus'], Suits: ['aura', 'exilus'] };

  function polarityName(p) { return POLARITY[p] || ''; }
  function polarityMark(p) { return MARK[p] || ''; }

  // 'match', 'mismatch' or 'neutral' for a mod of polarity modPol in a slot of polarity slotPol.
  // A slot without a polarity is neutral, also for an Omni mod. The Omni ("any") polarity matches every polarity, on
  // the slot or on the mod (owner, 2026-11-26: an Omni mod fits a slot of any polarity and the other way round, and a
  // slot with no polarity gives it nothing). Umbra stays apart, as before: Omni and Umbra do not match.
  function fit(slotPol, modPol) {
    if (!slotPol || slotPol === 'AP_UNIVERSAL' || !modPol || modPol === 'AP_UNIVERSAL') return 'neutral';
    if (slotPol === 'AP_ANY' || modPol === 'AP_ANY') return (slotPol === 'AP_ANY' ? modPol : slotPol) === 'AP_UMBRA' ? 'neutral' : 'match';
    return slotPol === modPol ? 'match' : 'mismatch';
  }

  // What a mod costs (positive) or gives (negative: an aura or stance) at a rank in a slot.
  // Returns { drain, fit } or null when the mod has no base drain.
  function drain(mod, rank, slotPol) {
    if (!mod || typeof mod.baseDrain !== 'number') return null;
    const size = Math.abs(mod.baseDrain) + Math.max(0, Number(rank) || 0);
    const how = fit(slotPol, mod.polarity);
    if (mod.baseDrain < 0) {
      const gives = how === 'match' ? size * 2 : how === 'mismatch' ? Math.round(size * 0.8) : size;
      return { drain: -gives, fit: how };
    }
    const costs = how === 'match' ? Math.ceil(size / 2) : how === 'mismatch' ? Math.round(size * 1.25) : size;
    return { drain: costs, fit: how };
  }

  // The capacity an item has before its aura or stance.
  function baseCapacity(rank, masteryRank, doubled) {
    const r = Math.max(0, Math.min(40, Number(rank) || 0), Math.min(30, Number(masteryRank) || 0));
    return doubled ? r * 2 : r;
  }

  // slots: [{ mod, rank, polarity }] (empty slots may be left out or have no mod).
  // Returns { total, used, remaining, bonus } as the upgrade screen shows them ("remaining/total").
  function capacity(opts) {
    let used = 0, bonus = 0;
    for (const s of (opts && opts.slots) || []) {
      const d = s && s.mod ? drain(s.mod, s.rank, s.polarity) : null;
      if (!d) continue;
      if (d.drain < 0) bonus -= d.drain; else used += d.drain;
    }
    const total = baseCapacity(opts && opts.rank, opts && opts.masteryRank, !opts || opts.doubled !== false) + bonus;
    return { total, used, remaining: total - used, bonus };
  }

  // The account file's slot polarities for one item -> the game's slots.
  // list: the item's Polarity entries [{ Slot, Value }]; they hold the slots Forma changed (a changed slot may be
  // listed as AP_UNIVERSAL: polarity removed). File slots 0-7 are the mod slots in REVERSE of the game's order
  // (file slot 0 is the game's slot 8), like the mods themselves; then the extra slots (see EXTRA).
  // Shown by the owner's AX-52 and Braton snapshots: with this order every green (halved) drain sits on a matching
  // slot. A slot the file does not list keeps the item's own polarity, which the file does not say: null here.
  function slotPolarities(list, category) {
    const out = { mods: new Array(8).fill(null), exilus: null, stance: null, aura: null };
    const extra = EXTRA[category] || [];
    for (const e of list || []) {
      const n = Number(e && e.Slot), v = e && e.Value;
      if (!Number.isInteger(n) || n < 0 || typeof v !== 'string' || !(v in POLARITY)) continue;
      if (n < 8) out.mods[7 - n] = v;
      else if (extra[n - 8]) out[extra[n - 8]] = v;
    }
    return out;
  }

  // The item's own polarities (it comes with them; the wiki lists which, not on which slots) placed on the slots the
  // account file does not list. slots: the mod slots' polarities, null = not listed (the item's own or none);
  // own: the item's own polarities ['AP_ATTACK', ...]; modPols: the polarity of the mod in each slot ('' = none).
  // A player puts mods where they fit, so each own polarity goes first under a mod of that polarity, then on an empty
  // slot, then under a mod it does not change (no polarity), and only last under a mod of another polarity.
  // Returns { mods: [polarity or ''], placed: [slot indexes given an own polarity] }. A slot Forma changed may once
  // have carried an own polarity: the file does not say, so such a polarity is still placed (one too many).
  function placeOwn(slots, own, modPols) {
    const out = (slots || []).map(p => (p == null ? null : p)), placed = [];
    const left = (own || []).filter(p => p && p !== 'AP_UNIVERSAL');
    const mp = i => (modPols && modPols[i]) || '';
    const tiers = [
      (i, p) => mp(i) === p || (p === 'AP_ANY' && mp(i) && mp(i) !== 'AP_UMBRA' && mp(i) !== 'AP_UNIVERSAL') || (mp(i) === 'AP_ANY' && p !== 'AP_UMBRA'),
      i => modPols && modPols[i] == null,
      i => !mp(i) || mp(i) === 'AP_UNIVERSAL',
      () => true
    ];
    for (const ok of tiers) for (let k = 0; k < left.length; k++) {
      const i = out.findIndex((p, j) => p === null && ok(j, left[k]));
      if (i < 0) continue;
      out[i] = left[k]; placed.push(i); left.splice(k, 1); k--;
    }
    return { mods: out.map(p => p || ''), placed: placed.sort((a, b) => a - b) };
  }

  // A build on an item whose slot polarities are known but whose mods may go in any slot (the build planner):
  // o.pool = the mod slots' polarities (where they are does not matter), o.exilus = the Exilus slot's, o.mods = each
  // mod's polarity, o.exilusMod = the Exilus mod's, o.forma = Forma allowed. The pool's polarities go under the mods
  // they fit (placeOwn); with Forma, each mod still without a matching slot gets one Forma, as do the Exilus and (a
  // Warframe) the aura: o.aura = the aura slot's polarity, o.auraMod = the aura's.
  // Returns { mods: [slot polarity per mod], exilus, aura, forma: how many Forma }.
  function fitBuild(o) {
    const pool = ((o && o.pool) || []).filter(p => p && p !== 'AP_UNIVERSAL');
    const mp = ((o && o.mods) || []).map(p => p || '');
    const n = Math.max(8, mp.length, pool.length);
    const r = placeOwn(new Array(n).fill(null), pool, mp.concat(new Array(n - mp.length).fill(null)));
    const slots = r.mods.slice(0, mp.length);
    let forma = 0, ex = (o && o.exilus) || '', aura = (o && o.aura) || '';
    if (o && o.forma) {
      slots.forEach((s, i) => { const p = mp[i]; if (p && p !== 'AP_UNIVERSAL' && fit(s, p) !== 'match') { slots[i] = p; forma++; } });
      const p = o.exilusMod;
      if (p && p !== 'AP_UNIVERSAL' && fit(ex, p) !== 'match') { ex = p; forma++; }
      const a = o.auraMod;
      if (a && a !== 'AP_UNIVERSAL' && fit(aura, a) !== 'match') { aura = a; forma++; }
    }
    return { mods: slots, exilus: ex, aura, forma };
  }

  // The mods moved to the slots where they drain least, the slots' polarities staying as they are (the Warframe
  // build page's "Put mods on their best slots"). slotPols: each slot's polarity ('' = none); mods: what sits in each
  // slot now ({ mod, rank } or null). Exact (every arrangement is weighed, by subsets); between arrangements that
  // drain the same, the one that moves the fewest mods wins.
  // Returns { order: [for each slot, the index of the mod that goes there], moved, before, after (total drain) }.
  function bestSlots(slotPols, mods) {
    const list = (mods || []).slice(0, 10), n = list.length;
    const pol = i => ((slotPols || [])[i] && slotPols[i] !== 'AP_UNIVERSAL' ? slotPols[i] : '');
    const cost = (j, i) => { const m = list[j], d = m && m.mod ? drain(m.mod, m.rank, pol(i)) : null; return d ? d.drain : 0; };
    const full = (1 << n) - 1, best = new Array(full + 1).fill(Infinity), pick = new Array(full + 1).fill(-1);
    best[0] = 0;
    for (let mask = 0; mask < full; mask++) {
      if (best[mask] === Infinity) continue;
      let i = 0;
      for (let b = mask; b; b &= b - 1) i++;          // the next slot to fill is the number of mods placed so far
      for (let j = 0; j < n; j++) {
        if (mask & (1 << j)) continue;
        const to = mask | (1 << j), c = best[mask] + cost(j, i) + (j === i ? 0 : 1e-6);
        if (c < best[to]) { best[to] = c; pick[to] = j; }
      }
    }
    const order = new Array(n).fill(0);
    for (let mask = full, i = n - 1; i >= 0; i--) { order[i] = pick[mask]; mask &= ~(1 << pick[mask]); }
    const total = o => o.reduce((t, j, i) => t + cost(j, i), 0);
    return { order, moved: order.filter((j, i) => j !== i && (list[j] || list[i])).length, before: total(list.map((_, i) => i)), after: total(order) };
  }

  // The stance built into an exalted melee weapon (Exalted Blade, Valkyr's Talons with Hysteria, Iron Staff with Primal
  // Fury, Shadow Claws with Ravenous Wraith, Desert Wind with Serene Storm). DE's export has no such stance mods; the
  // wiki's stance table (stances.json) lists them under the weapon's own name as their class, or as the stance's name.
  // It sits in the weapon's stance slot on a matching polarity and cannot be taken out, so it always gives a rank 3
  // stance's capacity doubled: 10 (the owner, 2026-11-26: "built-in bespoke stances (with matching polarities) that
  // increase their capacity"). weaponName: "Exalted Prime Blade", "Valkyr Prime Talons" (Prime and Umbra are dropped).
  // Returns { name, capacity: 10, mod (a stand-in stance mod for capacity() and the build grid), rank: 3, polarity }
  // or null for a weapon with none (or when the table is not loaded).
  const BUILT_IN_STANCE_POLARITY = 'AP_ATTACK';
  // Built-in stances the wiki's table does not list: Titania's Diwata has its own (the owner, 2026-11-27).
  const BUILT_IN_UNLISTED = { Diwata: 'Diwata' };
  function builtInStance(weaponName, stances) {
    const base = String(weaponName || '').replace(/\b(Prime|Umbra)\b/g, '').replace(/\s+/g, ' ').trim();
    if (!base) return null;
    const table = Object.values(stances || {});
    if (table.length && BUILT_IN_UNLISTED[base] && !table.some(s => s && (s.class === base || s.name === base))) table.push({ name: BUILT_IN_UNLISTED[base], class: base });
    for (const s of table) {
      if (!s || s.conclaveOnly || s.stancelessStance || s.uniqueToWeapon || !(s.class === base || s.name === base)) continue;
      const words = 'Built into ' + base + ': it cannot be changed. Its polarity matches the slot, so it adds 10 capacity.';
      const mod = { name: s.name, uniqueName: '', type: 'STANCE', compatName: base, polarity: BUILT_IN_STANCE_POLARITY, baseDrain: -2, fusionLimit: 3, rarity: 'RARE', builtIn: true,
        levelStats: [0, 1, 2, 3].map(() => ({ stats: [words] })) };
      return { name: s.name, capacity: 10, mod, rank: 3, polarity: BUILT_IN_STANCE_POLARITY };
    }
    return null;
  }

  // An exalted melee weapon whose stance slot takes a normal stance of a weapon class (not a built-in one): Garuda's
  // Talons take claws stances (the owner's file holds Four Riders in that slot, 2026-11-26). Returns the stance mods'
  // compatName ('Claws') or null.
  function exaltedStanceClass(weaponName) {
    return /^Garuda (Prime )?Talons$/.test(String(weaponName || '')) ? 'Claws' : null;
  }

  // The Forma planner (plan 27 item 3, s50; roadmap D1): one item that carries several builds. Finds the polarity
  // for each slot that lets every build fit its capacity with the fewest Forma. Each build keeps its mods in the
  // slots they are in (nothing is moved).
  //   o.base: the capacity before an aura or stance (baseCapacity(...)).
  //   o.start: { slot id: polarity now ('' none) }; a slot not listed has none.
  //   o.builds: [{ name, slots: [{ slot, mod: { baseDrain, polarity }, rank }] }].
  // A slot may keep its polarity or take the polarity of a mod that one of the builds has in it (one Forma; an Umbra
  // polarity is an Umbra Forma, counted in `umbra` as well). Among layouts with the same Forma count, the one that
  // leaves the most room in its tightest build wins.
  // Returns { ok: true, forma, umbra, layout, changes: [{ slot, from, to }], builds: [{ name, used, total, remaining }] },
  // or { ok: false, alone: [{ name, fits }] }: no layout fits them all; `fits` says whether that build could fit by
  // itself with every slot matching its own mods. `partial: true` when the search was cut short (very many slots).
  function sharedLayout(o) {
    const base = Number(o && o.base) || 0, start = (o && o.start) || {}, builds = ((o && o.builds) || []).filter(b => b && Array.isArray(b.slots));
    const ids = [];
    for (const b of builds) for (const s of b.slots) if (s && s.slot != null && s.mod && typeof s.mod.baseDrain === 'number' && ids.indexOf(s.slot) < 0) ids.push(s.slot);
    const now = id => start[id] || '';
    const room = layout => builds.map(b => {
      let used = 0, bonus = 0;
      for (const s of b.slots) { const d = s && s.mod ? drain(s.mod, s.rank, layout[s.slot] == null ? now(s.slot) : layout[s.slot]) : null; if (!d) continue; if (d.drain < 0) bonus -= d.drain; else used += d.drain; }
      return { name: b.name || '', used, total: base + bonus, remaining: base + bonus - used };
    });
    const choices = ids.map(id => {
      const list = [now(id)];
      for (const b of builds) for (const s of b.slots) { const p = s && s.slot === id && s.mod ? s.mod.polarity : ''; if (p && p !== 'AP_UNIVERSAL' && p !== 'AP_ANY' && list.indexOf(p) < 0) list.push(p); }
      return list;
    });
    let best = null, leaves = 0, partial = false;
    const layout = {};
    const walk = (i, cost) => {
      if (best && cost > best.forma) return;
      if (leaves > 300000) { partial = true; return; }
      if (i === ids.length) {
        leaves++;
        const r = room(layout), tight = Math.min.apply(null, r.map(x => x.remaining).concat([Infinity]));
        if (tight < 0) return;
        if (!best || cost < best.forma || tight > best.tight) best = { forma: cost, tight, layout: Object.assign({}, layout), builds: r };
        return;
      }
      for (const p of choices[i]) { layout[ids[i]] = p; walk(i + 1, cost + (p === now(ids[i]) ? 0 : 1)); }
      delete layout[ids[i]];
    };
    walk(0, 0);
    if (!best) {
      // Could each build fit by itself, every slot matching its own mod?
      const alone = builds.map(b => {
        const own = {};
        for (const s of b.slots) if (s && s.mod && s.mod.polarity && s.mod.polarity !== 'AP_UNIVERSAL' && s.mod.polarity !== 'AP_ANY') own[s.slot] = s.mod.polarity;
        let used = 0, bonus = 0;
        for (const s of b.slots) { const d = s && s.mod ? drain(s.mod, s.rank, own[s.slot] || now(s.slot)) : null; if (!d) continue; if (d.drain < 0) bonus -= d.drain; else used += d.drain; }
        return { name: b.name || '', fits: used <= base + bonus };
      });
      return { ok: false, alone, partial };
    }
    const changes = ids.filter(id => best.layout[id] !== now(id)).map(id => ({ slot: id, from: now(id), to: best.layout[id] }));
    return { ok: true, forma: best.forma, umbra: changes.filter(c => c.to === 'AP_UMBRA').length, layout: best.layout, changes, builds: best.builds, partial };
  }

  const api = { builtInStance, exaltedStanceClass, POLARITY, PICKABLE, polarityName, polarityMark, fit, drain, baseCapacity, capacity, slotPolarities, placeOwn, fitBuild, bestSlots, sharedLayout };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.PantheonCapacity = api;
})();
