// Pantheon engine: the guard (roadmap A1, "Prometheus"; plan 27 item 4, session s50). Pure functions.
// The steps the game cannot undo, what each uses up, and the checks the pages ask before they suggest one.
// Facts: codex 13.2 (subsuming uses up a built, non-Prime, non-Umbra Warframe, takes about 23 hours, once a
// Warframe), 14.2 (Valence Fusion uses up the other weapon), 12.7 (shard fusion), and the list the owner accepted in
// 07-feature-ideas.md A1 (Focus, Helminth feeding, taking out shards, Intrinsics).
'use strict';

(function (global) {
  const STEPS = {
    subsume: { name: 'Subsuming a Warframe', loses: 'Subsuming uses up the Warframe: a built one that is not a Prime or Umbra. It takes about 23 hours, and each Warframe can be subsumed once.' },
    valenceFusion: { name: 'Valence Fusion', loses: 'Valence Fusion uses up the other weapon, with everything on it.' },
    shardFusion: { name: 'Fusing Archon shards', loses: 'Fusing Archon shards cannot be undone: the shards you fuse are gone.' },
    shardRemove: { name: 'Taking out an Archon shard', loses: 'Taking an Archon shard out of a Warframe costs some of the Helminth\'s secretions.' },
    focus: { name: 'Spending Focus', loses: 'Focus spent on a way is not given back.' },
    helminthFeed: { name: 'Feeding the Helminth', loses: 'What you feed the Helminth is not given back.' },
    intrinsics: { name: 'Spending Intrinsics', loses: 'Intrinsics points cannot be moved once they are spent.' }
  };
  function step(id) { return STEPS[id] || null; }

  // A build wants a Helminth ability that comes from another Warframe. What does getting it cost this player?
  //   o.ability, o.frame: the ability and the Warframe it comes from ('Helminth' for the Helminth's own).
  //   o.subsumed: the names of the Warframes already subsumed; o.owned: [{ name, builds }] the Warframes held
  //   (builds: how many configs have mods on them); no o.owned at all: no account is loaded.
  // Returns { needed, level: 'none' | 'info' | 'warn', text }.
  // The built-in keep-rule: when the Warframe to use up is the only one of its kind you hold (no Prime of it either)
  // and it carries a build, the text says so first.
  function subsumeCheck(o) {
    const frame = String((o && o.frame) || ''), ability = String((o && o.ability) || '');
    if (!frame || frame === 'Helminth') return { needed: false, level: 'none', text: '' };
    const plain = n => String(n || '').replace(/ (Prime|Umbra)$/, '');
    if (((o && o.subsumed) || []).some(n => plain(n) === frame)) return { needed: false, level: 'none', text: frame + ' is already subsumed: ' + ability + ' is ready to put on.' };
    const lose = STEPS.subsume.loses;
    // A keep-rule of the player's own (Settings: the owner, 2026-11-27, "allow user configuration"): a warning whatever else holds.
    if (keepHit(frame, o && o.keep)) return { needed: true, level: 'warn', text: 'You marked ' + frame + ' as one to keep. ' + ability + ' comes from subsuming it. ' + lose };
    if (!o || !Array.isArray(o.owned)) return { needed: true, level: 'info', text: ability + ' comes from ' + frame + '. ' + lose };
    const base = o.owned.filter(a => a && a.name === frame), variant = o.owned.some(a => a && a.name !== frame && plain(a.name) === frame);
    if (!base.length) return { needed: true, level: 'info', text: ability + ' comes from ' + frame + ', which you would have to build first (the plain ' + frame + ', not a Prime). ' + lose };
    const withBuild = base.some(a => Number(a.builds) > 0);
    if (base.length === 1 && !variant && withBuild) return { needed: true, level: 'warn', text: 'Keep in mind: ' + frame + ' is the only one you have and it carries a build. ' + ability + ' comes from subsuming it. ' + lose };
    if (base.length === 1 && !variant) return { needed: true, level: 'warn', text: ability + ' comes from subsuming ' + frame + ', the only one you have. ' + lose };
    return { needed: true, level: 'info', text: ability + ' comes from subsuming ' + frame + (variant ? ' (you also have its Prime or Umbra, which stays)' : ' (you have ' + base.length + ')') + '. ' + lose };
  }

  // Which saved builds use a mod: { mod id: [build names] }. builds: the saved shapes ({ name, mods: [{ id }],
  // exilus, stance, aura, arcanes ... }); any field holding { id } or a list of them counts.
  function modsInUse(builds) {
    const out = {};
    const take = (id, name) => { if (typeof id !== 'string' || !id) return; (out[id] = out[id] || []); if (out[id].indexOf(name) < 0) out[id].push(name); };
    for (const b of builds || []) {
      if (!b || typeof b !== 'object') continue;
      const name = String(b.name || 'a build');
      for (const key of Object.keys(b)) {
        const v = b[key];
        if (Array.isArray(v)) { for (const x of v) if (x && typeof x === 'object') take(x.id, name); }
        else if (v && typeof v === 'object' && key !== 'polarities') take(v.id, name);
      }
    }
    return out;
  }
  // Selling or dissolving a mod: '' when no saved build uses it, else the warning.
  function sellCheck(modId, modName, builds) {
    const used = modsInUse(builds)[modId] || [];
    if (!used.length) return '';
    return (modName || 'This mod') + ' is used by ' + (used.length === 1 ? 'your build "' + used[0] + '"' : used.length + ' of your builds ("' + used.slice(0, 3).join('", "') + '"' + (used.length > 3 ? ' and more' : '') + ')') + '. Keep at least one.';
  }

  // Whether a name is on the player's keep list (names as typed in Settings; capitals and outer spaces do not matter).
  function keepHit(name, keep) {
    const n = String(name || '').trim().toLowerCase();
    return !!n && (Array.isArray(keep) ? keep : []).some(k => String(k || '').trim().toLowerCase() === n);
  }
  // The keep list tidied: plain names, no doubles, at most 300.
  function keepList(list) {
    const out = [], seen = new Set();
    for (const k of Array.isArray(list) ? list : []) {
      const n = String(k == null ? '' : k).replace(/[<>]/g, '').trim().slice(0, 80), key = n.toLowerCase();
      if (n && !seen.has(key)) { seen.add(key); out.push(n); }
    }
    return out.slice(0, 300);
  }
  const api = { STEPS, step, subsumeCheck, modsInUse, sellCheck, keepHit, keepList };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonGuard = api;
})(typeof window !== 'undefined' ? window : globalThis);
