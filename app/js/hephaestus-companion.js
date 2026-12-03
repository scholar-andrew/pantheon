// Hephaestus's Companion tab and its Archwing and Necramech tab (plan 28 step 4, session s52): pick one, fit its mod
// slots, and see its health, shields and armour (a vehicle's energy and ability stats too) with them. The working
// out is PantheonCompanion (app/js/engine/companion.js); both tabs are the same bench, made twice (gearBench).
// A first version: Sentinels and beasts (MOAs and Hounds are not in DE's export), the five Archwings and the two
// Necramechs. Builds are saved by the helper (/api/gearbuilds). Capacity is shown as the mods' drain added up,
// before polarities. K-Drives have no entry in the export and no numbers.
'use strict';

// def: { id (the sub-tab's id), file (the export file), kinds (PantheonCompanion.kindOf values), sources (the
// account's lists), link (Link mods take the Warframe's numbers), clearId, words: { one, pick, none } }.
// The bench's state: id (the game id picked), mods (its slots, each { id, rank } or null), frame (the Warframe's
// numbers for the Link mods), open (the slot being chosen for), from (where the build came from).
// The saved companion, Archwing and Necramech builds from the helper (/api/gearbuilds: gear-builds.json in the config
// folder), newest first; null = not asked yet. Both benches share the list, each showing its own kind.
let gearBuilds = null;
async function loadGearBuilds() { try { gearBuilds = (await api('/api/gearbuilds')).builds || []; } catch (e) { gearBuilds = []; } }

function gearBench(def) {
  // buildId, name: the saved build on the bench ('' for one not saved yet); saveMsg: what the last save said.
  const state = { id: '', mods: new Array(10).fill(null), frame: { name: '', health: 0, shields: 0, armor: 0 }, open: null, query: '', from: '', wrap: null, buildId: '', name: '', saveMsg: '', core: '', gyro: '' };
  const C = () => PantheonCompanion;
  const nameOf = c => String(c.name || '').replace(/^<ARCHWING> /, '');
  // (s52, the large gaps) The wiki's companion table (app/data/wiki/gear.json): MOA and Hound models, slot polarities,
  // a beast's attacks. Asked for once; the bench draws again when it is there.
  const gear = () => { if (typeof wiki !== 'undefined' && wiki) return wiki.gear || null; if (!state.wikiAsked && typeof loadWiki === 'function') { state.wikiAsked = true; loadWiki().then(() => redraw()); } return null; };
  const list = () => forgeList(def.file).filter(c => c && c.name && c.uniqueName && def.kinds.includes(C().kindOf(c))).concat(def.robots ? C().robots(gear()) : []).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  // The thing on the bench; a MOA with the numbers its core and gyro give.
  const now = () => { const c = state.id ? list().find(x => x.uniqueName === state.id) || null : null; return c && C().kindOf(c) === 'moa' ? Object.assign({}, c, C().moaStats(gear(), state.core, state.gyro) || {}) : c && C().kindOf(c) === 'hound' ? Object.assign({}, c, C().houndStats(gear(), state.core, state.gyro) || {}) : c; };
  const empty = c => new Array(c ? C().slotsOf(c) : 10).fill(null);
  const redraw = () => { if (state.wrap && state.wrap.isConnected) state.wrap.replaceWith(render()); };
  const clear = () => { Object.assign(state, { id: '', mods: empty(null), open: null, query: '', from: '', buildId: '', name: '', saveMsg: '', core: '', gyro: '' }); redraw(); };
  // Saving: the build as the helper keeps it (ids, ranks, the Warframe's three numbers), checked there field by field.
  const save = async asNew => {
    const c = now();
    if (!c) return;
    if (!state.name.trim()) { state.saveMsg = 'Give the build a name.'; redraw(); return; }
    const id = asNew || !state.buildId ? newBuildId() : state.buildId;
    try {
      const data = await postJson('/api/gearbuilds/save', { id, name: state.name.trim(), kind: def.id, item: c.uniqueName, mods: state.mods.map(s => (s ? { id: s.id, rank: s.rank } : null)),
        frame: { health: Math.round(state.frame.health) || 0, shields: Math.round(state.frame.shields) || 0, armor: Math.round(state.frame.armor) || 0 }, parts: { core: state.core || '', gyro: state.gyro || '' } });
      state.buildId = id; state.saveMsg = 'Saved ' + formatLocal(data.build.savedAt) + '.';
      await loadGearBuilds();
    } catch (e) { state.saveMsg = 'Not saved (' + ((e && e.message) || e) + '). Check the name and try again.'; }
    redraw();
  };
  const openSaved = b => {
    const c = list().find(x => x.uniqueName === b.item);
    if (!c) { state.saveMsg = 'That build\'s ' + def.words.one.toLowerCase() + ' is not in this game data.'; redraw(); return; }
    Object.assign(state, { id: c.uniqueName, open: null, query: '', from: 'Your saved build “' + b.name + '”.', buildId: b.id, name: b.name, saveMsg: '', core: (b.parts && b.parts.core) || '', gyro: (b.parts && b.parts.gyro) || '',
      mods: Array.from({ length: C().slotsOf(c) }, (_, i) => { const s = (b.mods || [])[i]; return s && s.id ? { id: s.id, rank: Number(s.rank) || 0 } : null; }) });
    if (def.link && b.frame) state.frame = { name: '', health: Number(b.frame.health) || 0, shields: Number(b.frame.shields) || 0, armor: Number(b.frame.armor) || 0 };
    redraw();
  };
  const remove = async b => {
    if (!confirm('Delete the build "' + b.name + '"? This cannot be undone.')) return;
    try { await postJson('/api/gearbuilds/delete', { id: b.id }); if (state.buildId === b.id) state.buildId = ''; await loadGearBuilds(); } catch (e) { state.saveMsg = 'Not deleted: ' + ((e && e.message) || e); }
    redraw();
  };
  // The saved builds of this bench's kind, as a short list: open or delete.
  const savedList = () => {
    if (gearBuilds === null) { gearBuilds = []; loadGearBuilds().then(redraw); }
    const mineList = (gearBuilds || []).filter(b => b.kind === def.id);
    if (!mineList.length) return null;
    const names = new Map(list().map(c => [c.uniqueName, nameOf(c)]));
    return plainDetails(def.id + '.saved', 'Saved builds (' + mineList.length + ')', el('div', { class: 'lo-pick-list' }, ...mineList.map(b => el('div', { class: 'row-actions no-names' },
      el('button', { class: 'btn btn-quiet', type: 'button', 'data-gear-open': b.id, onclick: () => openSaved(b) }, b.name), el('span', { class: 'dim' }, (names.get(b.item) || 'not in this game data') + ' · ' + formatLocal(b.savedAt)),
      el('button', { class: 'btn btn-destructive btn-tiny', type: 'button', 'aria-label': 'Delete ' + b.name, onclick: () => remove(b) }, 'Delete')))));
  };
  // One of your own configs (the account's "builds": eight mods, the rest in `extra`) onto the bench. Returns the
  // names of what was fitted in the game but does not go on this kind of thing here.
  const fromConfig = (idx, c, cfg, from) => {
    const fitted = [], left = [];
    for (const s of ((cfg && cfg.mods) || []).concat((cfg && cfg.extra) || [], cfg && cfg.exilus ? [cfg.exilus] : [], cfg && cfg.aura ? [cfg.aura] : []).filter(Boolean)) {
      const m = idx.modById.get(s.type);
      if (m && C().modFits(m, c)) fitted.push({ id: m.uniqueName, rank: Math.min(Number(s.rank) || 0, PantheonBlocks.maxRank(m)) }); else left.push(m ? m.name : String(s.type).split('/').pop());
    }
    Object.assign(state, { id: c.uniqueName, open: null, from: from || '', buildId: '', name: '', saveMsg: '', mods: Array.from({ length: C().slotsOf(c) }, (_, i) => fitted[i] || null) });
    return left;
  };

  function render() {
    const idx = buildForgeIndex(), all = list(), c = now(), parts = [];
    const mine = new Set((account && account.arsenal ? account.arsenal : []).filter(a => def.sources.test(a.source)).map(a => a.type));
    const pick = el('select', { class: 'field', 'aria-label': def.words.one }, el('option', { value: '' }, '— ' + def.words.pick + ' —'),
      ...all.map(x => el('option', { value: x.uniqueName }, nameOf(x) + (mine.has(x.uniqueName) ? ' (yours)' : ''))));
    pick.value = state.id;
    pick.addEventListener('change', () => { const x = all.find(y => y.uniqueName === pick.value) || null; Object.assign(state, { id: pick.value, mods: empty(x), open: null, from: '', buildId: '', name: '', saveMsg: '', core: '', gyro: '' }); redraw(); });
    parts.push(el('div', { class: 'row-actions' }, pick, typeof clearSelection === 'function' ? clearSelection(def.clearId) : null));
    const savedBox = savedList();
    if (!c) {
      parts.push(el('p', { class: 'dim' }, def.words.none));
      if (savedBox) parts.push(savedBox);
      state.wrap = el('section', { class: 'section comp-forge' }, el('h2', {}, def.words.one), ...parts);
      return state.wrap;
    }
    if (state.mods.length !== C().slotsOf(c)) state.mods = Array.from({ length: C().slotsOf(c) }, (_, i) => state.mods[i] || null);
    if (state.from) parts.push(el('p', { class: 'dim' }, state.from));
    // Name and save (the helper keeps the build; it is there the next time Pantheon is opened).
    const nameBox = el('input', { class: 'field field-name', type: 'text', maxlength: '60', placeholder: 'Build name', 'aria-label': def.words.one + ' build name', value: state.name });
    nameBox.addEventListener('input', () => { state.name = nameBox.value; });
    parts.push(el('div', { class: 'row-actions' }, nameBox, el('button', { class: 'btn btn-main', type: 'button', 'data-gear-save': def.id, onclick: () => save(false) }, state.buildId ? 'Save' : 'Save build'),
      state.buildId ? el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => save(true) }, 'Save as new') : null, el('span', { class: 'dim', role: 'status' }, state.saveMsg)));
    if (savedBox) parts.push(savedBox);
    const slots = state.mods.map(s => { const m = s && idx.modById.get(s.id); return m ? { mod: m, rank: s.rank } : null; });
    const kind = C().kindOf(c), G = gear();
    // A MOA's parts: its core and gyro set its three numbers.
    if (kind === 'moa' && G && G.moa && G.moa.base) {
      const sel = (key, table, label) => { const b = el('select', { class: 'field', 'aria-label': label }, el('option', { value: '' }, '\u2014 ' + label.toLowerCase() + ' \u2014'),
        ...Object.keys(table || {}).map(n => { const p = table[n], pc = v => (v > 0 ? '+' : '') + (Math.round(v * 1000) / 10) + '%'; return el('option', { value: n }, n + ' (health ' + pc(p.health) + ', shields ' + pc(p.shields) + ', armour ' + pc(p.armor) + ')'); }));
        b.value = state[key]; b.addEventListener('change', () => { state[key] = b.value; redraw(); }); return b; };
      parts.push(el('div', { class: 'row-actions' }, el('span', { class: 'dim' }, 'Its parts:'), sel('core', G.moa.cores, 'Core'), sel('gyro', G.moa.gyros, 'Gyro')),
        el('p', { class: 'dim' }, 'A MOA starts at ' + G.moa.base.health + ' health, ' + G.moa.base.shields + ' shields and ' + G.moa.base.armor + ' armour; its core and gyro add or take a share of each. The shares shown are those of a MOA before it is gilded; once gilded they count double, and the numbers here are those of a gilded MOA, as the Arsenal in the game shows them. The bracket and the model set its precepts and polarities, not these numbers.'));
    }
    // (s54) A Hound's parts: its core sets its three numbers, its bracket adds or takes a share (kept in the build's
    // "gyro" field, which a Hound has no other use for).
    if (kind === 'hound' && G && G.hound && G.hound.cores) {
      const pc = v => (v > 0 ? '+' : '') + (Math.round(v * 2000) / 10) + '%';
      const sel = (key, table, label, words) => { const b = el('select', { class: 'field', 'aria-label': label }, el('option', { value: '' }, '\u2014 ' + label.toLowerCase() + ' \u2014'),
        ...Object.keys(table || {}).map(n => el('option', { value: n }, n + ' (' + words(table[n]) + ')')));
        b.value = state[key]; b.addEventListener('change', () => { state[key] = b.value; redraw(); }); return b; };
      parts.push(el('div', { class: 'row-actions' }, el('span', { class: 'dim' }, 'Its parts:'), sel('core', G.hound.cores, 'Core', p => 'health ' + p.health + ', shields ' + p.shields + ', armour ' + p.armor),
        sel('gyro', G.hound.brackets, 'Bracket', p => 'health ' + pc(p.health) + ', shields ' + pc(p.shields) + ', armour ' + pc(p.armor))),
        el('p', { class: 'dim' }, 'A Hound takes its health, shields and armour from its core, and its bracket adds or takes a share of each. The shares shown are those of a gilded Hound, as the Arsenal in the game shows them. The model and the stabilizer set its precepts and polarities, not these numbers.'));
    }
    const f = state.frame, known = def.link && (f.health > 0 || f.shields > 0 || f.armor > 0);
    const r = C().evaluate(c, slots, known ? f : null);
    const num = n => Math.round(n).toLocaleString('en-US');

    // ---- The numbers ----
    const cards = Object.keys(r.stats).map(k => {
      const s = r.stats[k];
      return el('div', { class: 'card' }, el('h2', {}, s.label), el('div', { class: 'value' }, num(s.value)),
        el('div', { class: 'note' }, 'its own ' + num(s.base) + (s.lines.length ? ' · ' + s.lines.join(', ') : ', no mod changes it')));
    });
    if (r.regen) cards.push(el('div', { class: 'card' }, el('h2', {}, 'Health regeneration'), el('div', { class: 'value' }, num(r.regen) + ' a second')));
    if (r.overguard) cards.push(el('div', { class: 'card' }, el('h2', {}, 'Overguard'), el('div', { class: 'value' }, 'up to ' + num(r.overguard)), el('div', { class: 'note' }, 'built up by its hits')));
    if (r.ability) for (const k of ['strength', 'range', 'efficiency', 'duration']) {
      cards.push(el('div', { class: 'card' }, el('h2', {}, 'Ability ' + k), el('div', { class: 'value' }, Math.round(r.ability.values[k] * 100) + '%'),
        el('div', { class: 'note' }, r.ability.lines[k].length ? r.ability.lines[k].join(', ') : 'no mod changes it')));
    }
    if (c.noNumbers) parts.push(el('p', { class: 'lo-message', role: 'status' }, kind === 'hound' ? 'Choose the core of your Hound above to see its health, shields and armour. Its mods can be fitted and saved either way.' : 'Pantheon has no numbers for this one.'));
    else parts.push(el('div', { class: 'comp-cards' }, ...cards));
    // ---- A beast's own attacks (the wiki's list) ----
    const hits = C().attacksOf(G, c);
    if (hits.length) parts.push(el('h3', {}, 'Its own attacks'), el('div', { class: 'comp-cards' }, ...hits.map(a => el('div', { class: 'card' }, el('h2', {}, a.name), el('div', { class: 'value' }, num(a.total) + ' a hit'),
      el('div', { class: 'note' }, a.types.map(t => num(t.value) + ' ' + t.type).join(', ') + ' \u00b7 critical ' + Math.round(a.critChance * 100) + '% at ' + a.critMultiplier + '\u00d7 \u00b7 status ' + Math.round(a.statusChance * 100) + '% \u00b7 about ' + num(a.average) + ' a hit with critical hits counted')))),
      el('p', { class: 'dim' }, 'Before any mod: Claws mods go on the beast\'s own weapon, which has its own mod screen on the Weapon tab ("' + nameOf(c) + ' claws"). How often it attacks is not in the data, so there is no damage a second.'));
    if (r.needsFrame) parts.push(el('p', { class: 'lo-message', role: 'status' }, 'A Link mod is fitted, and it gives a share of your Warframe\'s numbers. Type them below, or open the companion from a loadout, and its share is counted.'
      + (def.link && typeof frameForgeFrame === 'function' && frameForgeFrame() ? ' (The bars under the mods already take them from ' + frameForgeFrame().name + ' on the Warframe tab.)' : '')));

    // ---- The Warframe's numbers, for the Link mods ----
    if (def.link) {
      const box = (key, label) => { const b = el('input', { class: 'field field-small', type: 'number', min: '0', max: '100000', 'aria-label': 'Your Warframe\'s ' + label, value: String(Math.round(f[key]) || '') });
        b.addEventListener('change', () => { state.frame = Object.assign({}, state.frame, { [key]: Math.max(0, Number(b.value) || 0), name: '' }); redraw(); }); return b; };
      parts.push(el('div', { class: 'row-actions' }, el('span', { class: 'dim' }, 'Your Warframe' + (f.name ? ' (' + f.name + ', from the loadout)' : '') + ', for the Link mods: health'), box('health', 'health'),
        el('span', { class: 'dim' }, 'shields'), box('shields', 'shields'), el('span', { class: 'dim' }, 'armour'), box('armor', 'armour')));
    }

    // ---- The slots ----
    // Drag and drop (redesign, s57), by the shared rule (PantheonBlocks.dropIntoSlots): mods swap between slots, come
    // from the tray under the slots, and go back to it to come off. Every slot takes every mod that fits this one.
    const fitsHere = idx.mods.filter(m => C().modFits(m, c)).sort((a, b) => a.name.localeCompare(b.name));
    const fitIds = new Set(fitsHere.map(m => m.uniqueName));
    const rule = { keys: state.mods.map((_, i) => 'slot' + i),
      get: k => state.mods[Number(k.slice(4))] || null,
      set: (k, v) => { state.mods = state.mods.map((s, j) => (j === Number(k.slice(4)) ? v : s)); },
      fits: (k, s) => { const m = idx.modById.get(s.id); return !!m && C().modFits(m, c); },
      make: id => { const m = fitIds.has(id) && idx.modById.get(id); return m ? { id: m.uniqueName, rank: PantheonBlocks.maxRank(m) } : null; } };
    const dropOn = (to, what) => { if (PantheonBlocks.dropIntoSlots(to, what, rule)) { state.open = null; redraw(); } };
    const grid = el('div', { class: 'lo-mods comp-mods' }, ...state.mods.map((s, i) => {
      const m = s && idx.modById.get(s.id);
      let inner;
      try { inner = m ? modCard(m, s.rank, { compact: true, width: 118 }) : el('span', { class: 'lo-mod-hole' }); } catch (e) { inner = el('span', { class: 'lo-mod-text' }, m ? m.name : ''); }
      const slot = el('button', { class: 'comp-slot' + (state.open === i ? ' sel' : ''), type: 'button', 'data-comp-slot': String(i), 'aria-label': 'Slot ' + (i + 1) + (m ? ': ' + m.name : ', empty'),
        onclick: () => { state.open = state.open === i ? null : i; state.query = ''; redraw(); } }, inner);
      if (m) dragSource(slot, () => ({ slot: 'slot' + i, name: m.name }));
      dropTarget(slot, { cls: 'bg-drop-ok', accept: what => what.slot !== 'slot' + i, drop: what => dropOn('slot' + i, what) });
      return slot;
    }));
    const tray = modTray({ label: 'Mods', items: fitsHere.map(m => ({ id: m.uniqueName, name: m.name })), taken: new Set(state.mods.filter(Boolean).map(s => s.id)),
      query: { get: () => state.trayQuery || '', set: v => { state.trayQuery = v; } },
      onPick: id => { const free = state.mods.findIndex(s => !s); if (free >= 0) dropOn('slot' + free, { item: id }); },
      onRemove: k => dropOn(null, { remove: k }) });
    const room = C().kindOf(c) === 'necramech' ? 'A Necramech at rank 40 with an Orokin Reactor has 80.' : 'At rank 30 with an Orokin Reactor it has 60.';
    // (s52) Capacity against its slot polarities: an Archwing's and a Necramech's from the wiki's Warframe table, a
    // companion's from the wiki's companion table. The wiki says which polarities, not which slots.
    const polRow = def.id === 'vehicle' ? ((typeof wiki !== 'undefined' && wiki && wiki.frameSlots && wiki.frameSlots[c.uniqueName]) || null) : (G && G.companions ? G.companions[c.uniqueName] : null);
    const pols = polRow ? (def.id === 'vehicle' ? polRow.mods : polRow.polarities) : null;
    const fit = C().fitCapacity(c, slots, Array.isArray(pols) ? pols : null);
    const polWords = Array.isArray(pols) ? (pols.length ? pols.map(p => PantheonCapacity.polarityName(p) || p).join(', ') : 'none') : '';
    // What each mod adds (redesign, s57): C the companion's own toughness (health and shields, armour counted as for a
    // Warframe), and for a companion with a Warframe on the Warframe tab, E and H: the energy and health a second it
    // gives that Warframe's loadout (PantheonEconomy: Synth Deconstruct's orbs, Medi-Ray, Equilibrium on the Warframe).
    const tough = (list, link) => { const x = C().evaluate(c, list, link), g = k => (x.stats[k] ? Number(x.stats[k].value) || 0 : 0); return g('health') * (g('armor') + 300) / 300 + g('shields') * 2; };
    const filled = state.mods.map((s, i) => ({ s, i })).filter(x => x.s && idx.modById.get(x.s.id));
    const fr = def.link && typeof frameForgeFrame === 'function' ? frameForgeFrame() : null;
    setTimeout(() => {
      if (!grid.isConnected || !filled.length) return;
      let econ = null;
      try {
        if (fr && typeof PantheonEconomy !== 'undefined' && typeof framePlannerCtx === 'function') {
          const names = state.mods.map(s => { const m = s && idx.modById.get(s.id); return m ? m.name : null; });
          econ = PantheonEconomy.slotShares(Object.assign({}, framePlannerCtx(fr), { companionMods: names }), frameForgeEngineBuild(idx), filled.map(x => ({ key: 'comp' + x.i, page: String(x.i), name: idx.modById.get(x.s.id).name })));
        }
      } catch (e) { econ = null; }
      // The Link mods take the Warframe's numbers: the ones typed here, else the Warframe tab's (worked out above).
      const fsx = econ && econ.base.measured.detail.frameStats ? econ.base.measured.detail.frameStats.stats : null;
      const link = known ? f : fsx ? { health: Number(fsx.health) || 0, shields: Number(fsx.shield) || 0, armor: Number(fsx.armor) || 0 } : null;
      const toughAll = c.noNumbers ? 0 : tough(slots, link);
      const list = filled.map(x => {
        const e = econ ? econ.list.find(y => y.page === String(x.i)) : null;
        const lost = toughAll ? toughAll - tough(slots.map((y, j) => (j === x.i ? null : y)), link) : 0;
        return { name: idx.modById.get(x.s.id).name, page: String(x.i), toughShare: toughAll ? lost / toughAll : null,
          energy: e ? e.energy : null, energyShare: e ? e.energyShare : null, health: e ? e.health : null, healthShare: e ? e.healthShare : null,
          // (s57) Shields and Overguard for the Warframe, from the companion's mods (Overguard only when the loadout gains any).
          shield: e ? e.shield : null, shieldShare: e ? e.shieldShare : null, overguard: e ? e.overguard : null, overguardShare: e && econ.base.overguard > 1e-9 ? e.overguardShare : null };
      });
      const figs = [{ key: 'toughShare', letter: 'C', name: 'Its own toughness' }].concat(econ ? [
        { key: 'energyShare', abs: 'energy', letter: 'E', name: 'Energy for ' + fr.name, unit: 'energy a second', short: '/s' },
        { key: 'healthShare', abs: 'health', letter: 'H', name: 'Health for ' + fr.name, unit: 'health a second', short: '/s' },
        { key: 'shieldShare', abs: 'shield', letter: 'Sh', name: 'Shields for ' + fr.name, unit: 'shields a second', short: '/s' }]
        .concat(econ.base.overguard > 1e-9 ? [{ key: 'overguardShare', abs: 'overguard', letter: 'O', name: 'Overguard for ' + fr.name, unit: 'Overguard a second', short: '/s' }] : []) : []);
      slotBars(grid, list, figs, x => grid.querySelector('[data-comp-slot="' + x.page + '"]'),
        econ ? 'E, H, Sh' + (econ.base.overguard > 1e-9 ? ', O' : '') + ': for the whole loadout with ' + fr.name + ' from the Warframe tab' + (known ? '.' : '; the Link mods take its numbers from there too.') : def.link ? 'Put a Warframe on the Warframe tab to see the energy, health and shields each mod gives it.' : '');
    }, 30);
    parts.push(el('h3', {}, 'Mods'), grid, tray,
      fit.known ? el('p', { class: fit.fits ? 'dim' : 'lo-message', role: 'status', 'data-gear-capacity': fit.fits ? 'fits' : 'over' }, 'Capacity: ' + fit.used + ' of ' + fit.total + ' used, ' + (fit.fits ? fit.remaining + ' to spare.' : (fit.used - fit.total) + ' too many: lower a rank, take a mod out or add a Forma.')
          + ' Its own slot polarities: ' + polWords + '. Each mod is counted on its best slot' + (fit.matched ? ' (' + fit.matched + ' on a matching one' + (fit.mismatched ? ', ' + fit.mismatched + ' on a clashing one' : '') + ')' : '') + '. ' + room + ' Forma you added are not known.')
        : el('p', { class: 'dim' }, 'The mods take ' + r.drain + ' capacity before slot polarities. ' + room + ' Pantheon has no slot polarities for it' + (kind === 'moa' || kind === 'hound' ? ' (a MOA\'s and a Hound\'s come from its parts, and the wiki\'s table has none)' : '') + ', so it cannot say whether they fit.'));

    // ---- Choosing a mod for the open slot ----
    if (state.open != null && state.open < state.mods.length) {
      const i = state.open, cur = state.mods[i], curMod = cur && idx.modById.get(cur.id);
      const used = new Set(state.mods.filter((s, j) => s && j !== i).map(s => s.id));
      const fits = idx.mods.filter(m => C().modFits(m, c) && !used.has(m.uniqueName)).sort((a, b) => a.name.localeCompare(b.name));
      const search = el('input', { class: 'field', type: 'search', placeholder: 'Type a mod name', 'aria-label': 'Find a mod for slot ' + (i + 1), value: state.query });
      const found = el('div', { class: 'lo-pick-list' });
      const put = v => { state.mods = state.mods.map((s, j) => (j === i ? v : s)); if (!v) state.open = null; redraw(); };
      const draw = () => {
        const q = search.value.trim().toLowerCase();
        const rows = fits.filter(m => !q || m.name.toLowerCase().includes(q)).slice(0, 60).map(m => el('button', { class: 'lo-pick no-names', type: 'button',
          onclick: () => put({ id: m.uniqueName, rank: PantheonBlocks.maxRank(m) }) }, itemPicture(m.uniqueName, 's', ''), el('span', {}, el('b', {}, m.name))));
        found.replaceChildren(...(rows.length ? rows : [el('p', { class: 'dim' }, 'No mod by that name fits ' + nameOf(c) + '.')]));
      };
      search.addEventListener('input', () => { state.query = search.value; draw(); });
      draw();
      const rankBox = curMod ? el('input', { class: 'field field-small', type: 'number', min: '0', max: String(PantheonBlocks.maxRank(curMod)), 'aria-label': 'Rank of ' + curMod.name, value: String(cur.rank) }) : null;
      if (rankBox) rankBox.addEventListener('change', () => put({ id: cur.id, rank: Math.max(0, Math.min(PantheonBlocks.maxRank(curMod), Number(rankBox.value) || 0)) }));
      parts.push(el('div', { class: 'lo-side comp-editor' }, el('h3', {}, 'Slot ' + (i + 1) + (curMod ? ': ' + curMod.name : '')),
        curMod ? el('div', { class: 'row-actions' }, el('span', { class: 'dim' }, 'Rank'), rankBox, el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => put(null) }, 'Take it out')) : null,
        el('div', { class: 'row-actions' }, search, el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { state.open = null; redraw(); } }, 'Close')), found));
    }

    // ---- What the mods do besides, and what is not counted ----
    if (r.other.length) parts.push(plainDetails(def.id + '.other', 'What its other mods do (' + r.other.length + ')', el('ul', { class: 'lo-extra' }, ...r.other.map(o => el('li', {}, el('b', {}, o.mod + ': '), o.lines.join(' ')))),
      el('p', { class: 'dim' }, 'These are the mods\' own words. Pantheon does not turn them into numbers yet.')));
    const own = C().precepts(c, idx.mods);
    if (own.length) parts.push(plainDetails(def.id + '.precepts', (def.link ? 'Its own precepts (' : 'Its own mods (') + own.length + ')', el('ul', { class: 'lo-extra' }, ...own.map(o => el('li', {}, el('b', {}, o.name + ': '), o.lines.join(' ')))),
      el('p', { class: 'dim' }, 'The mods only ' + nameOf(c) + ' takes, in their own words at the top rank' + (def.link ? '. A companion uses a precept only while its mod is fitted' : '') + '. Pantheon does not turn them into numbers.')));
    parts.push(plainDetails(def.id + '.how', 'How we worked it out', el('p', { class: 'dim' }, 'Each number is its own figure from the game data, times one plus the percent mods that raise it'
      + (def.link ? ' (Enhanced Vitality, Calculated Redirection, Metal Fiber), plus a Link mod\'s share of your Warframe\'s figure. Two things are assumed and not checked against the game: that a Link mod\'s share is not raised by the percent mods, and that the game data\'s figures are the ones the Arsenal shows at your companion\'s rank.'
        : '. Its own figure is the one at full rank: the game data\'s, plus what it gains by ranking up (health, shields and 50 energy). An ability stat starts at 100% and the mods\' percents are added. Checked against the game\'s Arsenal for a Voidrig and an Amesha.')),
      el('p', { class: 'dim' }, 'Capacity: the WARFRAME Wiki lists which polarities its slots carry, not which slots, so every mod is counted where it drains least; the game may hold a mod on a worse slot until you move it.'),
      el('p', { class: 'dim' }, 'Not worked out: ' + (def.link ? 'how often it attacks, what its precepts do in numbers, shield recharge (a beast\'s claw mods are on the Weapon tab, under its claws)' : 'its abilities in numbers, its movement, shield recharge') + '.')));
    state.wrap = el('section', { class: 'section comp-forge' }, el('h2', {}, nameOf(c)), ...parts);
    return state.wrap;
  }

  if (typeof clearPlace === 'function') clearPlace({
    id: def.clearId, page: 'hephaestus', label: 'Hephaestus: ' + def.words.one.toLowerCase() + ' on the bench',
    picked: () => !!state.id, clear,
    pick: async () => {
      const c = list()[0];
      state.id = c ? c.uniqueName : ''; state.mods = empty(c);
      forgeOpenTab = def.id;
      const main = document.getElementById('main'); main.dataset.view = ''; show('hephaestus');
    }
  });
  return { state, list, now, redraw, clear, fromConfig, render, openSaved, def, nameOf };
}
// On the Saved builds tab: every saved companion, Archwing and Necramech build, beside the weapon and Warframe ones.
// A name opens the build on its own tab (onOpen(tabId) switches to it).
function gearSavedSection(onOpen) {
  const box = el('section', { class: 'section' });
  const draw = () => {
    const benches = [companionBench, vehicleBench], rows = [];
    for (const b of gearBuilds || []) {
      const bench = benches.find(x => x.def.id === b.kind);
      if (!bench) continue;
      const item = bench.list().find(c => c.uniqueName === b.item);
      rows.push(el('tr', {},
        el('td', {}, el('button', { class: 'btn btn-quiet', type: 'button', 'data-gear-row': b.id, title: 'Open this build on its own tab', onclick: () => { bench.openSaved(b); if (onOpen) onOpen(bench.def.id); } }, b.name)),
        el('td', { class: 'no-names' }, item ? bench.nameOf(item) : 'Not in this game data'), el('td', {}, b.kind === 'vehicle' ? 'Archwing or Necramech' : 'Companion'),
        el('td', {}, (b.mods || []).filter(Boolean).length + ' mods'), el('td', {}, formatLocal(b.savedAt))));
    }
    box.replaceChildren(el('h2', {}, 'Companion and vehicle builds (' + rows.length + ')'), rows.length
      ? el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('tr', {}, el('th', {}, 'Build'), el('th', {}, 'For'), el('th', {}, 'Kind'), el('th', {}, 'Mods'), el('th', {}, 'Saved')), ...rows))
      : el('p', { class: 'dim' }, 'No saved companion or vehicle builds yet. Save one on the Companion tab or the Archwing and Necramech tab.'));
  };
  if (gearBuilds === null) { gearBuilds = []; loadGearBuilds().then(draw); }
  draw();
  return box;
}

const companionBench = gearBench({ id: 'companion', file: 'ExportSentinels', kinds: ['sentinel', 'beast'], robots: true, sources: /^(Sentinels|KubrowPets)$/, link: true, clearId: 'heph-companion',
  words: { one: 'Companion', pick: 'pick a companion', none: 'Pick a Sentinel, a beast, a MOA or a Hound to fit its mods and see its health, shields and armour. A MOA\'s numbers come from its core and gyro, a Hound\'s from its core and bracket.' } });
const vehicleBench = gearBench({ id: 'vehicle', file: 'ExportWarframes', kinds: ['archwing', 'necramech'], sources: /^(SpaceSuits|MechSuits)$/, link: false, clearId: 'heph-vehicle',
  words: { one: 'Archwing or Necramech', pick: 'pick an Archwing or a Necramech', none: 'Pick an Archwing or a Necramech to fit its mods and see its health, shields, armour, energy and ability stats. K-Drives have no numbers: their mods change speed and tricks.' } });
// (The names the loadout screen and the forge use.)
const companionForge = companionBench.state, vehicleForge = vehicleBench.state;
function companionForgeList() { return companionBench.list(); }
function companionForgeFromConfig(idx, c, cfg, from) { return companionBench.fromConfig(idx, c, cfg, from); }
function renderCompanionForge() { return companionBench.render(); }
function renderVehicleForge() { return vehicleBench.render(); }
