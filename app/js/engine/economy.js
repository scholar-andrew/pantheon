// Pantheon engine: a Warframe loadout's survival and resource economy, and what each slot adds to it (redesign, s57,
// 2026-12-02). Pure functions: no file, network or page access. Load after uptime.js and frame-planner.js.
//
// The owner (2026-12-02): what each mod gives a Warframe or companion build, in utility or survival, measured against
// the rest of the same loadout (Link Vitality, Synth Deconstruct); "it's not just healing, but if there's equilibrium or
// a health/energy conversion archon shard it contributes to energy economy."
//
// Three figures for a loadout (a Warframe build plus the names of its companion's mods):
//   Survival  the Warframe planner's own: the damage it can take in a minute under fire (PantheonFramePlanner.measure)
//   Energy    energy the loadout makes a second on its own (PantheonUptime: orbs, mods, arcanes, shards, the kit)
//   Health    health it gets back a second: regeneration, Health Orbs picked up (enemies' and the loadout's own, 50
//             each), and every sustain entry the build counts that gives health (pickups turned into health, heals on
//             a trigger, a share of max health...)
// Chains count because each figure is worked out for the whole loadout: a companion's Synth Deconstruct makes Health
// Orbs, which are health on their own and energy through Equilibrium or a Violet Archon shard; taking it out lowers both.
// What a slot adds: the figure with it less the figure without it (`slotShares`), so a pair that feeds each other shows
// on both halves. Event rates (kills, orbs, hits a minute) are the uptime engine's settings, not predictions.
'use strict';

(function (global) {
  const U = () => global.PantheonUptime, FP = () => global.PantheonFramePlanner;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

  // Health a second from one sustain entry, at the event rates in ctx (PantheonUptime.evaluate's context). Orbs it drops
  // are not counted here: they are in ctx.orbs, and every Health Orb picked up is counted once, in `measure`.
  function healthOf(entry, ctx, maxHealth) {
    const u = U(), r0 = u.eventsPerMinute(entry, ctx);
    let total = 0;
    for (const g of entry.gives || []) {
      if (g.resource !== 'health' || g.capacity) continue;   // (capacity: a larger maximum, which frame-stats counts)
      const cont = r0 == null, per = cont ? (entry.cooldown ? 60 / entry.cooldown : null) : u.limit(r0, entry);
      switch (g.unit) {
        case 'per-second': {
          // (An "always" regeneration a second is frame-stats' regeneration, already in the figure: not twice.)
          if (cont) { if (!g.rate) total += num(g.amount); break; }
          total += num(g.amount) * Math.min(1, per * (entry.duration || ctx.R.buffSeconds) / 60);
          break;
        }
        case 'flat': total += num(g.amount) * (per == null ? 0 : per) / 60; break;
        case 'percent-max': total += num(g.amount) / 100 * maxHealth * (per == null ? (g.rate ? 1 : 0) : per / 60); break;
        case 'percent': {
          const from = String(g.from || ''), chance = entry.chance != null ? entry.chance / 100 : 1;
          const pick = /energy (orb|pickup)/i.test(from) ? u.ORB.energy * ctx.orbs.energy : /health (orb|pickup)/i.test(from) ? u.ORB.health * ctx.orbs.health : 0;
          total += num(g.amount) / 100 * pick * chance / 60;
          break;
        }
        case 'convert': if (/damage on health/i.test(g.from || '')) total += num(g.amount) / 100 * ctx.R.healthDamagePerMinute / 60; break;
        default: break;
      }
    }
    return total;
  }

  // One loadout's figures. ctx: the Warframe planner's context (framePlannerCtx) with companionMods: [names]; build: the
  // planner's build. Returns { survival, energy, energyNeeded, health, healthSources: [{ name, perSecond }], orbs,
  // uptimeScore, measured (the planner's whole result) }.
  function measure(ctx, build) {
    const m = FP().measure(ctx, build), d = m.detail, up = d.uptime, c = up.context || { R: up.rates, orbs: up.orbs };
    const maxHealth = num(d.frameStats && d.frameStats.stats && d.frameStats.stats.health);
    const sources = [];
    const regen = num(d.healPerSecond);
    if (regen) sources.push({ name: 'Health regeneration', perSecond: regen });
    const orbs = num(c.orbs && c.orbs.health);
    if (orbs) sources.push({ name: 'Health Orbs picked up', perSecond: orbs * U().ORB.health / 60 });
    for (const e of up.counted || []) { const h = healthOf(e, c, maxHealth); if (h > 1e-9) sources.push({ name: e.name, perSecond: h }); }
    return { survival: num(m.measures.survival.value), energy: num(up.made), energyNeeded: num(up.needed), runsOn: up.runsOn,
      health: sources.reduce((t, s) => t + s.perSecond, 0), healthSources: sources, orbs: c.orbs, uptimeScore: up.score, measured: m };
  }

  // The build with one slot taken out. key: 'aura', 'aura2', 'exilus', 'mod0'..'mod7', 'arcane0', 'arcane1', 'shard0'...
  // (an index into build.shards) or 'comp0'... (an index into ctx.companionMods). Returns { ctx, build }.
  function without(ctx, build, key) {
    const b = Object.assign({}, build, { mods: (build.mods || []).slice(), arcanes: (build.arcanes || []).slice(), shards: (build.shards || []).slice() });
    let c = ctx;
    const n = Number((/\d+$/.exec(key) || [])[0]);
    if (key === 'aura' || key === 'aura2' || key === 'exilus') b[key] = null;
    else if (/^mod\d+$/.test(key)) b.mods[n] = null;
    else if (/^arcane\d+$/.test(key)) b.arcanes[n] = null;
    else if (/^shard\d+$/.test(key)) b.shards.splice(n, 1);
    else if (/^comp\d+$/.test(key)) c = Object.assign({}, ctx, { companionMods: (ctx.companionMods || []).map((x, i) => (i === n ? null : x)) });
    return { ctx: c, build: b };
  }

  // What each slot adds. slots: [{ key (as `without` takes it), name, page (the page's own key for it, optional) }].
  // Returns { base, list: [{ key, page, name, survival, energy, health, survivalShare, energyShare, healthShare }] }:
  // survival, energy and health are what the loadout loses without it (energy and health a second); the shares are
  // those losses as a share of the loadout's figure (0 when the figure is 0).
  function slotShares(ctx, build, slots) {
    const base = measure(ctx, build);
    const share = (now, lost) => (now > 1e-9 ? lost / now : 0);
    const list = (slots || []).map(s => {
      const w = without(ctx, build, s.key), r = measure(w.ctx, w.build);
      const sv = base.survival - r.survival, en = base.energy - r.energy, he = base.health - r.health;
      return { key: s.key, page: s.page || s.key, name: s.name, survival: sv, energy: en, health: he,
        survivalShare: share(base.survival, sv), energyShare: share(base.energy, en), healthShare: share(base.health, he) };
    });
    return { base, list };
  }

  const api = { healthOf, measure, without, slotShares };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonEconomy = api;
})(typeof window !== 'undefined' ? window : globalThis);
