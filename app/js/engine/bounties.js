// Pantheon engine: bounty records (s59). The bounties the game's log describes (a mission's `jobs`, read by
// helper/Pantheon.EeLog.psm1 from EidolonMissions.lua's lines), for Lachesis's Bounties tab (app/js/main.js).
// Pure functions. Squad sizes are always kept apart: a bigger squad faces more enemies (the owner's rule, s58).
'use strict';

(function (global) {
  const P = () => global.PantheonPlay;
  const GEAR_SLOTS = ['SUIT_SLOT', 'LONG_GUN_SLOT', 'PISTOL_SLOT', 'MELEE_SLOT'];
  const squadLabel = n => n <= 1 ? 'Solo' : 'Squad of ' + n;

  // One row per bounty, newest first: { key, at, name, title, syndicate, hub, place, tier, steelPath, squad, missionAt,
  // stages (PantheonPlay.jobSteps), stagesDone, stagesTotal, failed, bonuses, complete (every stage done), seconds (from
  // the first stage given to the last one done, travel included), fightSeconds (the stages' own times added up),
  // standing, loadout { preset, frame, gear } }.
  function bountyRuns(missions, opts) {
    const o = opts || {}, out = [];
    for (const m of missions || []) {
      for (const j of (m && m.jobs) || []) {
        if (!j) continue;
        const steps = P().jobSteps(j), st = j.stages || [];
        const used = (m.used || []).filter(e => e && e.itemId && GEAR_SLOTS.includes(e.slot)).sort((a, b) => GEAR_SLOTS.indexOf(a.slot) - GEAR_SLOTS.indexOf(b.slot));
        const nameOf = e => (o.nameOf ? o.nameOf(e.itemId, e.slot) : null) || String(e.itemId).slice(-6);
        const frame = used.find(e => e.slot === 'SUIT_SLOT');
        const preset = (o.presetOf ? o.presetOf(m) : null) || (m.loadout && m.loadout.preset && m.loadout.preset.name) || null;
        const first = st.length ? st[0].primedAt : null, lastDone = [...st].reverse().find(s => s.doneAt != null);
        const done = steps.filter(s => s.done).length;
        out.push({ key: (j.name || 'bounty') + '@' + (Number(j.at) || 0), at: Number(j.at) || Number(m.startedAt) || 0, missionAt: Number(m.startedAt) || null,
          name: j.name || null, title: P().jobTitle(j.name) || 'Bounty', syndicate: j.syndicate || null, hub: j.hub || null, place: P().jobHub(j.hub),
          tier: j.tier != null ? Number(j.tier) : null, steelPath: !!m.steelPath, squad: Number(m.squadMax) || 1,
          stages: steps, stagesDone: done, stagesTotal: steps.length, failed: steps.filter(s => s.failed).length, bonuses: steps.filter(s => s.bonus).length,
          complete: steps.length > 0 && done === steps.length,
          seconds: first != null && lastDone ? Math.round((lastDone.doneAt - first) / 1000) : null,
          fightSeconds: steps.some(s => s.seconds != null) ? steps.reduce((n, s) => n + (s.seconds || 0), 0) : null,
          standing: j.standing != null ? Number(j.standing) : null,
          loadout: used.length || preset ? { preset, frame: frame ? nameOf(frame) : null, gear: used.map(nameOf) } : null });
      }
    }
    return out.sort((a, b) => b.at - a.at);
  }

  // Grouping: by 'bounty' (the bounty and its tier), 'place' (the hub), 'squad', 'mode' (Steel Path or normal),
  // 'loadout' (the saved loadout, else the Warframe) or 'frame'; squad sizes always apart, solo first.
  const GROUPS = { bounty: 'Bounty', place: 'Hub', squad: 'Squad size', mode: 'Steel Path or normal', loadout: 'Loadout', frame: 'Warframe' };
  function groupPart(r, by) {
    if (by === 'bounty') return r.title + (r.tier != null ? ' (tier ' + r.tier + ')' : '');
    if (by === 'place') return r.place || 'Hub not recorded';
    if (by === 'mode') return r.steelPath ? 'Steel Path' : 'Normal';
    if (by === 'loadout') return (r.loadout && (r.loadout.preset || r.loadout.frame)) || 'No loadout recorded';
    if (by === 'frame') return (r.loadout && r.loadout.frame) || 'No Warframe recorded';
    return '';
  }
  function groupBounties(runs, by) {
    const map = new Map();
    for (const r of runs || []) {
      const part = !by || by === 'squad' ? '' : groupPart(r, by), key = r.squad + '|' + part;
      if (!map.has(key)) map.set(key, { key, squad: r.squad, part, label: [squadLabel(r.squad), part].filter(Boolean).join(' · '), runs: [] });
      map.get(key).runs.push(r);
    }
    return [...map.values()].sort((a, b) => a.squad - b.squad || a.part.localeCompare(b.part));
  }

  // The bests among some runs (one group): fastest complete bounty, most standing, most bonuses, and the fastest of
  // each stage kind. A tie goes to the newer run. { fastest, standing, bonuses, stages: { kind: { name, seconds, run } } }.
  function bountyBests(runs) {
    const newer = (a, b) => !b || a.at > b.at;
    const out = { fastest: null, standing: null, bonuses: null, stages: {} };
    for (const r of runs || []) {
      if (r.complete && r.seconds != null && (!out.fastest || r.seconds < out.fastest.seconds || (r.seconds === out.fastest.seconds && newer(r, out.fastest)))) out.fastest = r;
      if (r.standing != null && (!out.standing || r.standing > out.standing.standing || (r.standing === out.standing.standing && newer(r, out.standing)))) out.standing = r;
      if (r.bonuses && (!out.bonuses || r.bonuses > out.bonuses.bonuses || (r.bonuses === out.bonuses.bonuses && newer(r, out.bonuses)))) out.bonuses = r;
      for (const s of r.stages) {
        if (!s.done || s.seconds == null) continue;
        const b = out.stages[s.kind];
        if (!b || s.seconds < b.seconds || (s.seconds === b.seconds && newer(r, b.run))) out.stages[s.kind] = { name: s.name, seconds: s.seconds, run: r };
      }
    }
    return out;
  }
  // The runs that hold a best (their keys), for marking them in a list.
  function bountyRecordKeys(bests) {
    const k = new Set();
    for (const r of [bests.fastest, bests.standing, bests.bonuses]) if (r) k.add(r.key);
    for (const s of Object.values(bests.stages || {})) k.add(s.run.key);
    return k;
  }

  // Each stage kind over the runs, squad sizes apart: [{ squad, label, kinds: [{ kind, name, count, done, failed,
  // bonuses, avgSeconds, bestSeconds }] }], kinds by most played.
  function stageStats(runs) {
    const bySquad = new Map();
    for (const r of runs || []) {
      if (!bySquad.has(r.squad)) bySquad.set(r.squad, new Map());
      const kinds = bySquad.get(r.squad);
      for (const s of r.stages) {
        if (!kinds.has(s.kind)) kinds.set(s.kind, { kind: s.kind, name: s.name, count: 0, done: 0, failed: 0, bonuses: 0, timed: 0, total: 0, bestSeconds: null });
        const k = kinds.get(s.kind);
        k.count++; if (s.done) k.done++; if (s.failed) k.failed++; if (s.bonus) k.bonuses++;
        if (s.done && s.seconds != null) { k.timed++; k.total += s.seconds; if (k.bestSeconds == null || s.seconds < k.bestSeconds) k.bestSeconds = s.seconds; }
      }
    }
    return [...bySquad.entries()].sort((a, b) => a[0] - b[0]).map(([squad, kinds]) => ({ squad, label: squadLabel(squad),
      kinds: [...kinds.values()].map(k => ({ kind: k.kind, name: k.name, count: k.count, done: k.done, failed: k.failed, bonuses: k.bonuses,
        avgSeconds: k.timed ? Math.round(k.total / k.timed) : null, bestSeconds: k.bestSeconds })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)) }));
  }

  // Sorting the list: 'newest', 'fastest' (complete bounties first), 'standing', 'bonuses'.
  const SORTS = { newest: 'Newest', fastest: 'Fastest', standing: 'Most standing', bonuses: 'Most bonuses' };
  function sortBounties(runs, how) {
    const r = [...(runs || [])], big = Number.MAX_SAFE_INTEGER;
    if (how === 'fastest') return r.sort((a, b) => (b.complete - a.complete) || ((a.seconds == null ? big : a.seconds) - (b.seconds == null ? big : b.seconds)) || b.at - a.at);
    if (how === 'standing') return r.sort((a, b) => (b.standing || 0) - (a.standing || 0) || b.at - a.at);
    if (how === 'bonuses') return r.sort((a, b) => b.bonuses - a.bonuses || b.at - a.at);
    return r.sort((a, b) => b.at - a.at);
  }

  const api = { bountyRuns, GROUPS, groupBounties, bountyBests, bountyRecordKeys, stageStats, SORTS, sortBounties };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonBounties = api;
})(typeof window !== 'undefined' ? window : globalThis);
