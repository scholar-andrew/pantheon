// Pantheon engine: play analytics over the mission ledger (pure functions, no file or network access).
// Input: ledger records from /api/missions (helper/Pantheon.EeLog.psm1, ConvertTo-PantheonMissionRecord).
// Plan: docs/planning/18-play-analytics.md (P1). Usage counts own-kill XP, not shared XP (§2.2): a weapon
// carried but never fired still gets the even-split pool, so only weaponKills says it was used.
'use strict';

(function (global) {
  const isSolo = m => (m.squadMax || 1) <= 1;

  // filter(missions, { sinceMs, steelPath: true|false|null, squad: 'solo'|'squad'|null, type, outcome })
  function filter(missions, f) {
    f = f || {};
    return (missions || []).filter(m =>
      (!f.sinceMs || (m.startedAt || 0) >= f.sinceMs) &&
      (f.steelPath == null || !!m.steelPath === !!f.steelPath) &&
      (!f.squad || (f.squad === 'solo') === isSolo(m)) &&
      (!f.type || m.missionType === f.type) &&
      (!f.outcome || m.outcome === f.outcome));
  }

  function newest(missions) {
    let best = null;
    for (const m of missions || []) if (!best || (m.startedAt || 0) > (best.startedAt || 0)) best = m;
    return best;
  }

  const avg = (sum, n) => n ? Math.round(sum / n) : null;

  // Per mission type: how often, time spent, Steel Path split, solo split, success rate. Sorted most played.
  function byType(missions) {
    const map = new Map();
    for (const m of missions || []) {
      const k = m.missionType || 'unknown';
      if (!map.has(k)) map.set(k, { type: k, count: 0, steelPath: 0, normal: 0, solo: 0, squad: 0, succeeded: 0, timeMs: 0, timed: 0 });
      const r = map.get(k);
      r.count++; if (m.steelPath) r.steelPath++; else r.normal++;
      if (isSolo(m)) r.solo++; else r.squad++;
      if (m.outcome === 'succeeded') r.succeeded++;
      if (m.durationMs > 0) { r.timeMs += m.durationMs; r.timed++; }
    }
    return [...map.values()].map(r => Object.assign(r, { avgMs: avg(r.timeMs, r.timed) }))
      .sort((a, b) => b.count - a.count || b.timeMs - a.timeMs || a.type.localeCompare(b.type));
  }

  // Preferred type: most played; ties go to more time spent. Split by Steel Path on request.
  function preferredType(missions) {
    const t = byType(missions);
    return t.length ? t[0].type : null;
  }

  function soloSquad(missions) {
    const out = { solo: { count: 0, timeMs: 0, timed: 0, succeeded: 0 }, squad: { count: 0, timeMs: 0, timed: 0, succeeded: 0 } };
    for (const m of missions || []) {
      const r = isSolo(m) ? out.solo : out.squad;
      r.count++; if (m.outcome === 'succeeded') r.succeeded++;
      if (m.durationMs > 0) { r.timeMs += m.durationMs; r.timed++; }
    }
    out.solo.avgMs = avg(out.solo.timeMs, out.solo.timed);
    out.squad.avgMs = avg(out.squad.timeMs, out.squad.timed);
    return out;
  }

  // Per item: missions carried, own-kill XP (weapons), ability XP (Warframes), and XP gained in all.
  // Exalted weapons (SPECIAL_*) mirror the Warframe and are left out, as are slots the usage model skips.
  function usage(missions) {
    const map = new Map();
    const get = (id, slot) => {
      if (!map.has(id)) map.set(id, { itemId: id, slot, missions: 0, ownXp: 0, totalXp: 0 });
      return map.get(id);
    };
    for (const m of missions || []) {
      const u = m.usage || {};
      const kills = u.weaponKills || {};
      for (const e of m.used || []) {
        if (!e || !e.itemId || /^SPECIAL_/.test(e.slot)) continue;
        const r = get(e.itemId, e.slot);
        r.missions++; r.totalXp += e.xp || 0;
        if (e.slot === 'SUIT_SLOT') r.ownXp += Math.max(0, u.abilityOnly || 0);
        else if (kills[e.itemId] != null) r.ownXp += Math.max(0, kills[e.itemId]);
      }
    }
    return [...map.values()].sort((a, b) => b.ownXp - a.ownXp || b.missions - a.missions);
  }

  // The loadout a mission was played with: the Warframe and weapons that gained XP, in slot order.
  const SLOT_ORDER = ['SUIT_SLOT', 'LONG_GUN_SLOT', 'PISTOL_SLOT', 'MELEE_SLOT', 'HEAVY_GUN_SLOT'];
  function loadoutOf(m) {
    const parts = (m.used || []).filter(e => e && e.itemId && SLOT_ORDER.includes(e.slot))
      .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
    return parts.length ? { key: parts.map(e => e.itemId).join('|'), parts: parts.map(e => ({ slot: e.slot, itemId: e.itemId })) } : null;
  }

  // Loadouts per mission type: each type's loadouts, most used first. presets (optional): the account's saved
  // presets (PantheonAccount.buildAccount().presets), to name loadouts whose preset was not recorded (R145).
  function loadoutsByType(missions, presets) {
    const types = new Map();
    for (const m of missions || []) {
      const lo = loadoutOf(m);
      if (!lo) continue;
      const t = m.missionType || 'unknown';
      if (!types.has(t)) types.set(t, new Map());
      const los = types.get(t);
      if (!los.has(lo.key)) los.set(lo.key, Object.assign({ count: 0, steelPath: 0 }, lo));
      const r = los.get(lo.key); r.count++; if (m.steelPath) r.steelPath++;
      const p = presetMatch(m, presets);
      if (p && (!r.match || (r.match.how !== 'recorded' && p.how === 'recorded'))) { r.match = p; r.preset = p.name; }
    }
    return [...types.entries()].map(([type, los]) => ({ type, loadouts: [...los.values()].sort((a, b) => b.count - a.count) }))
      .sort((a, b) => b.loadouts.reduce((s, l) => s + l.count, 0) - a.loadouts.reduce((s, l) => s + l.count, 0));
  }

  function totals(missions) {
    let timeMs = 0, credits = 0, standing = 0, succeeded = 0, steelPath = 0, alerts = 0;
    const fixedItems = {};   // itemType -> count, from fixed rewards (alerts) of missions that succeeded
    for (const m of missions || []) {
      if (m.durationMs > 0) timeMs += m.durationMs;
      credits += m.creditsReward || 0; standing += m.standingXp || 0;
      if (m.outcome === 'succeeded') succeeded++;
      if (m.steelPath) steelPath++;
      if (m.alert) alerts++;
      if (m.outcome === 'succeeded' && m.fixedReward) for (const it of m.fixedReward.items || []) fixedItems[it.itemType] = (fixedItems[it.itemType] || 0) + (it.count || 0);
    }
    return { count: (missions || []).length, timeMs, credits, standing, succeeded, steelPath, alerts, fixedItems };
  }

  // P2: rewards from the inventory snapshots around each mission (helper: Set-PantheonMissionAttribution).
  // Only 'full' missions (their own before/after snapshots) are added up; a shared window (AlecaFrame missed the
  // gap between missions) is counted once, apart, and never split between its missions.
  const delta = pair => (Number(pair && pair[1]) || 0) - (pair && pair[0] != null ? Number(pair[0]) : 0);
  function rewards(missions) {
    const full = {}, windows = new Map();
    let fullCount = 0;
    for (const m of missions || []) {
      if (m.confidence === 'full') {
        fullCount++;
        for (const [k, pair] of Object.entries(m.changes || {})) full[k] = (full[k] || 0) + delta(pair);
      } else if (m.confidence === 'shared-window' && m.snapshots) {
        const wk = m.snapshots.before + '|' + m.snapshots.after;
        if (!windows.has(wk)) windows.set(wk, { before: m.snapshots.before, after: m.snapshots.after, missions: m.windowMissions || 0, changes: m.changes || {} });
      }
    }
    const noSnapshot = (missions || []).filter(m => !m.confidence || m.confidence === 'no-snapshot').length;
    return { full, fullCount, windows: [...windows.values()], noSnapshot };
  }

  // The preset a mission was played with (R145). First the preset recorded with the inventory snapshot, when its
  // Warframe is the one EE.log says was used. Otherwise (no snapshot recorded a preset, which is every mission
  // before presets were recorded, or the active preset was a different one) the gear EE.log lists is matched
  // against the saved presets: the same Warframe, then as many of the same weapons as possible. Presets can be
  // changed after a mission, so a gear match is against the presets as they are now.
  // Returns { name, how: 'recorded' | 'gear' | 'closest', also: [other names that fit as well] } or null.
  const PRESET_SLOT = { SUIT_SLOT: 'frame', LONG_GUN_SLOT: 'primary', PISTOL_SLOT: 'secondary', MELEE_SLOT: 'melee', HEAVY_GUN_SLOT: 'archgun' };
  function presetMatch(m, presets) {
    const lo = m && m.loadout;
    if (lo && lo.preset && lo.preset.name && lo.matchesUsed !== false) return { name: lo.preset.name, how: 'recorded', also: [] };
    const used = ((m && m.used) || []).filter(e => e && e.itemId && PRESET_SLOT[e.slot]);
    const frame = used.find(e => e.slot === 'SUIT_SLOT');
    if (!frame || !(presets || []).length) return null;
    const weapons = used.filter(e => e.slot !== 'SUIT_SLOT');
    let best = [], bestScore = -1;
    for (const p of presets) {
      const items = (p && p.items) || {};
      if (!p || !p.name || items.frame !== frame.itemId) continue;
      const score = weapons.filter(e => items[PRESET_SLOT[e.slot]] === e.itemId).length;
      if (score > bestScore) { best = [p]; bestScore = score; } else if (score === bestScore) best.push(p);
    }
    if (!best.length) return null;
    // Among equal fits, the one recorded as active (if any) first, then by name.
    best.sort((a, b) => (b.id && lo && lo.preset && b.id === lo.preset.id ? 1 : 0) - (a.id && lo && lo.preset && a.id === lo.preset.id ? 1 : 0) || String(a.name).localeCompare(String(b.name)));
    return { name: best[0].name, how: bestScore === weapons.length ? 'gear' : 'closest', also: best.slice(1).map(p => p.name) };
  }
  function presetOf(m, presets) {
    const p = presetMatch(m, presets);
    return p ? p.name : null;
  }
  function byPreset(missions, presets) {
    const map = new Map();
    for (const m of missions || []) {
      const p = presetOf(m, presets);
      if (!p) continue;
      if (!map.has(p)) map.set(p, { preset: p, count: 0, timeMs: 0, types: {} });
      const r = map.get(p); r.count++; if (m.durationMs > 0) r.timeMs += m.durationMs;
      const t = m.missionType || 'unknown'; r.types[t] = (r.types[t] || 0) + 1;
    }
    return [...map.values()].sort((a, b) => b.count - a.count || b.timeMs - a.timeMs);
  }

  const api = { filter, newest, byType, preferredType, soloSquad, usage, loadoutOf, loadoutsByType, totals, isSolo, rewards, presetOf, presetMatch, byPreset, delta };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonPlay = api;
})(typeof window !== 'undefined' ? window : globalThis);
