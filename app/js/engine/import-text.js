// Pantheon engine: a build read out of pasted text (session s52). Pure functions.
// Build sites refuse to be read by a program, so the player copies a build page's text (or types the names) and
// pastes it: the first weapon or Warframe named in it is the item, and every mod named in it, in the order they
// appear, is the build. Names are the game's own; nothing in the text is run, and only ids the game data knows come
// back, so pasted text can never put anything else into a build.
'use strict';

(function (global) {
  const MAX_TEXT = 60000, SLOTS = 8;
  const isWord = ch => !!ch && /[A-Za-z0-9]/.test(ch);

  // Every place one of the names stands as whole words, longest names first so "Primed Serration" is not also read
  // as "Serration". names: [{ name, ... }]. Returns [{ entry, at }] in the order of the text; `used` marks what is taken.
  function findNames(lower, names, used) {
    const hits = [];
    const sorted = names.filter(n => n && typeof n.name === 'string' && n.name.trim().length >= 3).sort((a, b) => b.name.length - a.name.length);
    for (const entry of sorted) {
      const key = entry.name.trim().toLowerCase();
      let from = 0;
      for (;;) {
        const at = lower.indexOf(key, from);
        if (at < 0) break;
        from = at + key.length;
        if (isWord(lower[at - 1]) || isWord(lower[at + key.length])) continue;
        let free = true;
        for (let i = at; i < at + key.length; i++) if (used[i]) { free = false; break; }
        if (!free) continue;
        for (let i = at; i < at + key.length; i++) used[i] = 1;
        hits.push({ entry, at });
      }
    }
    return hits.sort((a, b) => a.at - b.at);
  }

  // text: what was pasted. opts: { items: [{ id, name, kind: 'W' | 'F' }], mods: [{ id, name }] }.
  // Returns { ok: true, item: { id, name, kind }, mods: [{ name, ids: [every id with that name] }] } (each name once,
  // in the order of the text) or { ok: false, error }.
  function parse(text, opts) {
    const raw = String(text == null ? '' : text);
    if (!raw.trim()) return { ok: false, error: 'Paste the text of a build first.' };
    if (raw.length > MAX_TEXT) return { ok: false, error: 'That is too much text. Copy only the part of the page with the build.' };
    const lower = raw.toLowerCase(), used = new Uint8Array(lower.length);
    const byName = new Map();
    for (const m of (opts && opts.mods) || []) {
      if (!m || !m.id || typeof m.name !== 'string') continue;
      const key = m.name.trim().toLowerCase();
      if (!byName.has(key)) byName.set(key, { name: m.name.trim(), ids: [] });
      byName.get(key).ids.push(m.id);
    }
    // (Mods are marked first: "Mesa's Waltz" is a mod, not the Warframe Mesa.)
    const modHits = findNames(lower, [...byName.values()], used);
    const itemHits = findNames(lower, ((opts && opts.items) || []).filter(i => i && i.id), used);
    if (!itemHits.length) return { ok: false, error: 'No weapon or Warframe is named in that text. Add its name on a line of its own.' };
    const seen = new Set(), mods = [];
    for (const h of modHits) { if (!seen.has(h.entry.name)) { seen.add(h.entry.name); mods.push({ name: h.entry.name, ids: h.entry.ids.slice() }); } }
    if (!mods.length) return { ok: false, error: 'No mod is named in that text.' };
    const it = itemHits[0].entry;
    return { ok: true, item: { id: it.id, name: it.name, kind: it.kind === 'F' ? 'F' : 'W' }, mods };
  }

  // The parsed text as a saved build. slotOf(id, item) says where a mod goes on that item: 'mod', 'exilus', 'aura',
  // 'stance', or null when it does not fit; rankOf(id) is the rank to give it (its top rank).
  // Returns { kind, build, placed: [names], left: [names that did not fit or found no room] }.
  function toBuild(parsed, slotOf, rankOf, id, title) {
    const item = parsed.item, mods = [], single = { exilus: null, aura: null, stance: null }, placed = [], left = [];
    for (const m of parsed.mods) {
      let done = false;
      for (const mid of m.ids) {
        const where = slotOf ? slotOf(mid, item) : null;
        if (!where) continue;
        const slot = { id: mid, rank: Math.max(0, Math.min(30, Math.floor(Number(rankOf ? rankOf(mid) : 0)) || 0)) };
        if (where === 'mod') { if (mods.length < SLOTS) { mods.push(slot); done = true; } }
        else if (where === 'exilus' && !single.exilus) { single.exilus = slot; done = true; }
        else if (where === 'exilus') { if (mods.length < SLOTS) { mods.push(slot); done = true; } }   // a second Exilus mod sits in an ordinary slot
        else if (Object.prototype.hasOwnProperty.call(single, where) && !single[where]) { single[where] = slot; done = true; }
        break;
      }
      (done ? placed : left).push(m.name);
    }
    while (mods.length < SLOTS) mods.push(null);
    const name = (String(title || '').replace(/[\u0000-\u001f<>]/g, ' ').trim() || item.name + ' (from text)').slice(0, 50);
    const build = item.kind === 'F'
      ? { id, name, notes: '', frame: item.id, mods, aura: single.aura, exilus: single.exilus }
      : { id, name, notes: '', weapon: item.id, mods, valence: { element: '', percent: 0 }, exilus: single.exilus, stance: single.stance };
    return { kind: item.kind, build, placed, left };
  }

  const api = { MAX_TEXT, parse, toBuild };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonImportText = api;
})(typeof window !== 'undefined' ? window : globalThis);
