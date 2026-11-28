// Thoth: every build you have, weighed at once (session s48; roadmap F3 "Thoth's scales", the build audit that until
// now showed only inside Hephaestus, one build at a time). It lists the builds saved in Hephaestus and the configs on
// your own weapons (Omoikane's list: omoikaneBuildList), runs each through the same audit Hephaestus shows
// (PantheonThoth.audit by way of ledgerTools: what each slot adds against a level 100 Steel Path enemy you pick, damage
// types the target resists or is weak to, the same mod twice, empty slots), and puts the builds with something to fix
// first. Nothing is stored; the audits are worked out in small steps so the page stays usable, and kept until the
// builds, the account or the game data change. A second tab looks over the configs on your own Warframes (what a
// fitted thing needs and the config lacks, empty slots, low ranks): thothFrames. Uses main.js (el, account, wiki, loadWiki, gameDataWaiting,
// plainDetails, swapMain), hephaestus.js (buildForgeIndex, forgeBuilds, loadForgeBuilds, forgeFromSaved,
// forgeFromEquipped, redrawForge), ledger-ui.js (ledgerTools, ledgerEngineBuild) and omoikane.js (omoikaneBuildList,
// omoikaneEquippedSaved).
'use strict';

const thothState = { key: '', rows: null, running: null, target: 'Heavy Gunner', filter: '', show: 'all', asked: false, wikiAsked: false, open: {} };

function thothRedraw() { if (typeof current !== 'undefined' && current === 'thoth') { const main = document.getElementById('main'); swapMain(main, renderThoth(), 'thoth'); } }

// One build's audit: { entry, label, weapon, verdict, bad, warn, dps, findings } or { entry, label, weapon, problem }.
function thothAudit(idx, entry) {
  const row = { entry, label: entry.label, weapon: entry.weapon };
  try {
    const saved = entry.saved || omoikaneEquippedSaved(idx, entry);
    const build = ledgerEngineBuild(idx, entry.weapon, saved);
    const a = ledgerTools(entry.weapon).audit(build, thothState.target);
    row.verdict = a.verdict; row.findings = a.findings; row.dps = a.dps;
    row.bad = a.findings.filter(f => f.level === 'bad').length; row.warn = a.findings.filter(f => f.level === 'warn').length;
    row.mods = (build.mods || []).filter(s => s && s.mod).length;
  } catch (e) { row.problem = String((e && e.message) || e); row.bad = 0; row.warn = 0; row.findings = []; }
  return row;
}

// Works the list out in steps of about a tenth of a second.
function thothRun(idx, list, key) {
  thothState.key = key; thothState.rows = []; thothState.running = { done: 0, total: list.length };
  const todo = list.slice();
  const step = () => {
    if (thothState.key !== key) return;   // the builds changed meanwhile: a newer run has taken over
    const t0 = Date.now();
    while (todo.length && Date.now() - t0 < 100) { thothState.rows.push(thothAudit(idx, todo.shift())); thothState.running.done++; }
    if (todo.length) {
      const bar = document.getElementById('thoth-progress');
      if (bar) bar.textContent = 'Checking your builds: ' + thothState.running.done + ' of ' + thothState.running.total + '…';
      setTimeout(step, 0);
      return;
    }
    thothState.running = null;
    thothRedraw();
  };
  setTimeout(step, 0);
}

function thothOpen(idx, row) {
  const e = row.entry;
  try {
    if (e.saved) forgeFromSaved(e.saved);
    else { forgeFromEquipped(idx, e.weapon, e.owned, e.cfg); forge.weaponId = e.weapon.uniqueName; }
    PantheonBlocks.rememberTab('hephaestus', 'build');
    const main = document.getElementById('main');
    if (main) main.dataset.view = '';   // Hephaestus is built once per visit: have it built again for this build
    show('hephaestus');
  } catch (err) { /* the build could not be opened: the page stays */ }
}

// ---- Warframes: every config on your own Warframes, looked over (PantheonThoth.frameAudit) ----
const thothFrameState = { key: '', rows: null, filter: '', show: 'all', open: {} };

// (s52) A config's strength number: the Warframe planner's own measures of it (PantheonFramePlanner.measure, with the
// planner's settings as they stand): how much damage it can take in a minute under fire, that against the same
// Warframe with nothing fitted, how much of the time its energy keeps its abilities up, and its four ability stats.
// null when the planner's tables are not loaded or the config cannot be worked out.
const thothBareSurvival = new Map();
function thothFrameStrength(idx, f, own, cfg, saved) {
  if (!f || typeof PantheonFramePlanner === 'undefined' || typeof framePlannerCtx !== 'function' || !wiki || !wiki.abilities) return null;
  try {
    const P = PantheonFramePlanner, ctx = framePlannerCtx(f), eb = P.emptyBuild();
    const slot = (s, byId) => { const m = s && byId.get(s.type || s.id); return m ? { mod: m, rank: Number(s.rank) || 0 } : null; };
    eb.mods = Array.from({ length: 8 }, (_, i) => slot((cfg.mods || [])[i], idx.modById));
    eb.aura = slot(cfg.aura, idx.auraById); eb.exilus = slot(cfg.exilus, idx.modById);
    eb.arcanes = [0, 1].map(i => slot((cfg.arcanes || [])[i], idx.arcaneById));
    const shards = saved ? saved.shards : own.shards;
    eb.shards = (Array.isArray(shards) ? shards : []).filter(s => s && s.colour).map(s => ({ colour: s.colour, stat: s.stat, tauforged: !!s.tauforged }));
    eb.helminth = cfg.helminth && cfg.helminth.ability ? { ability: cfg.helminth.ability, slot: Number(cfg.helminth.slot) || 1 } : null;
    const m = P.measure(ctx, eb), ab = m.detail.abilityStats.stats, survival = m.measures.survival ? Number(m.measures.survival.value) || 0 : 0;
    const bareKey = catalogueBuild + '|' + f.id;
    if (!thothBareSurvival.has(bareKey)) { const b0 = P.measure(ctx, P.emptyBuild()); thothBareSurvival.set(bareKey, b0.measures.survival ? Number(b0.measures.survival.value) || 0 : 0); }
    const bare = thothBareSurvival.get(bareKey);
    return { survival, times: bare > 0 ? survival / bare : null, uptime: m.measures.uptime ? Math.min(1, Number(m.measures.uptime.ratio) || 0) : null, strength: ab.strength, duration: ab.duration, range: ab.range, efficiency: ab.efficiency };
  } catch (e) { return null; }
}
function thothStrengthText(s) {
  const n = x => Math.round(x).toLocaleString('en-US'), p = x => Math.round(x * 100) + '%';
  return 'Takes ' + n(s.survival) + ' damage in a minute under fire' + (s.times != null ? ' (\u00d7' + (Math.round(s.times * 10) / 10).toLocaleString('en-US') + ' the bare Warframe)' : '')
    + (s.uptime != null ? ' \u00b7 energy keeps its abilities up ' + p(s.uptime) + ' of the time' : '')
    + ' \u00b7 Strength ' + p(s.strength) + ', Duration ' + p(s.duration) + ', Range ' + p(s.range) + ', Efficiency ' + p(s.efficiency);
}
// One row a config that has anything fitted: { key, label, own, cfg, verdict, findings, bad, warn, fitted, strength }.
function thothFrameRows(idx) {
  const rows = [], B = PantheonBlocks, letters = typeof CONFIG_LETTERS !== 'undefined' ? CONFIG_LETTERS : 'ABCDEFGH';
  const helminths = (() => { try { return PantheonAbilities.helminth(wiki.abilities); } catch (e) { return []; } })();
  // The Warframe builds saved in Hephaestus, in the shape of a config ({ frame, mods: [{ id, rank }], ... }).
  const frames = typeof framePlannerFrames === 'function' ? framePlannerFrames() : [];
  const savedList = (typeof frameBuilds !== 'undefined' && Array.isArray(frameBuilds) ? frameBuilds : []).map(b => {
    const f = frames.find(x => x.id === b.frame);
    return f ? { own: { type: f.id, name: f.name, id: (typeof framePlannerOwnedFrame === 'function' && framePlannerOwnedFrame(f.name) || {}).id || '' }, saved: b,
      cfg: { config: 's' + b.id, name: b.name || '', mods: b.mods || [], aura: b.aura || null, exilus: b.exilus || null, arcanes: (b.arcanes || []).filter(Boolean), helminth: b.helminth || null } } : null;
  }).filter(Boolean);
  const mine = ((account && account.arsenal) || []).filter(a => a.source === 'Suits' && Array.isArray(a.builds) && a.builds.length);
  for (const entry of savedList.concat(...mine.map(own => own.builds.map(cfg => ({ own, cfg }))))) {
    const own = entry.own, cfg = entry.cfg;
    {
      const notes = [];
      const take = (s, byId, what) => {
        if (!s) return null;
        const m = byId.get(s.type || s.id);
        if (!m) { notes.push(what + ' that is not in this game data'); return null; }
        const top = B.maxRank(m);
        return { item: m, name: m.name, rank: Math.min(Number(s.rank) || 0, top), top };
      };
      const mods = Array.from({ length: 8 }, (_, i) => take((cfg.mods || [])[i], idx.modById, 'a mod'));
      const aura = take(cfg.aura, idx.auraById, 'an aura'), exilus = take(cfg.exilus, idx.modById, 'an Exilus mod');
      const arcs = (cfg.arcanes || []).map(a => take(a, idx.arcaneById, 'an arcane')).filter(Boolean);
      if (!mods.some(Boolean) && !aura && !exilus && !arcs.length) continue;   // nothing fitted: not a build yet
      let warnings = [];
      try {
        const defs = [aura, exilus].concat(mods, arcs).filter(Boolean).map((x, i) => ({ key: 'k' + i, item: x.item }));
        const known = cfg.helminth && cfg.helminth.ability ? helminths.find(a => a.name.toLowerCase() === String(cfg.helminth.ability).toLowerCase()) : null;
        if (cfg.helminth && cfg.helminth.ability && !known) notes.push('its Helminth ability (' + cfg.helminth.ability + ')');
        const ctx = needsFrameContext({ id: own.type, name: own.name }, known ? { ability: known.name, slot: cfg.helminth.slot || 1 } : null, defs.map(d => d.item));
        ctx.loadout = own.id ? needsLoadoutContext(idx, own.id, null) : { known: false };
        warnings = Object.values(PantheonNeeds.audit(defs, ctx));
      } catch (e) { notes.push('what its mods need'); }
      const a = PantheonThoth.frameAudit({ mods, aura, exilus, arcanes: [arcs[0] || null, arcs[1] || null], warnings, missing: cfg.missing, notes });
      rows.push(Object.assign({ key: (own.id || own.type) + '|' + cfg.config, own, cfg, saved: entry.saved || null, strength: thothFrameStrength(idx, frames.find(x => x.id === own.type), own, cfg, entry.saved || null),
        label: entry.saved ? (cfg.name || own.name) + ' (saved, ' + own.name + ')' : own.name + (own.customName ? ' "' + own.customName + '"' : '') + ' (your config ' + (letters[cfg.config] || cfg.config) + (cfg.name ? ', ' + cfg.name : '') + ')' }, a));
    }
  }
  return rows;
}

// Opens a config on Hephaestus's Warframe tab.
function thothOpenFrame(idx, row) {
  try {
    const f = framePlannerFrames().find(x => x.id === row.own.type);
    if (!f) return false;
    if (row.saved) frameForgeOpenSaved(row.saved);
    else {
      frameForgePick(f.id);
      const notes = frameForgeFromConfig(idx, f, row.own, row.cfg);
      frameForge.message = notes.length ? 'Left out: ' + notes.join('; ') + '.' : '';
    }
    PantheonBlocks.rememberTab('hephaestus', 'frame');
    const main = document.getElementById('main');
    if (main) main.dataset.view = '';
    show('hephaestus');
    return true;
  } catch (err) { return false; }
}

function thothFrames(idx) {
  const parts = [], S = thothFrameState;
  if (typeof PantheonThoth.frameAudit !== 'function' || typeof PantheonNeeds === 'undefined' || typeof needsFrameContext !== 'function') { parts.push(el('p', { class: 'dim' }, 'The Warframe check is not loaded.')); return parts; }
  if (typeof frameBuilds !== 'undefined' && frameBuilds === null && typeof loadFrameBuilds === 'function' && !S.asked) { S.asked = true; loadFrameBuilds().then(thothRedraw); }
  const savedN = typeof frameBuilds !== 'undefined' && Array.isArray(frameBuilds) ? frameBuilds : [];
  if (!account && !savedN.length) { parts.push(el('p', { role: 'status' }, 'Load your account in Muninn, or save a Warframe build in Hephaestus: the configs on your own Warframes and your saved Warframe builds are checked here.')); return parts; }
  const key = [catalogueBuild, account ? account.mods.length + '/' + account.arsenal.length + '/' + (account.presets || []).length : 'none', savedN.map(b => b.id + ':' + (b.updated || b.savedAt || '')).join(',')].join('|');
  if (S.key !== key) { S.key = key; S.rows = thothFrameRows(idx); }
  const rows = (S.rows || []).slice().sort((a, b) => (b.bad - a.bad) || (b.warn - a.warn) || a.label.localeCompare(b.label));
  if (!rows.length) { parts.push(el('p', { role: 'status' }, 'None of your Warframes has a config with mods fitted yet, and no Warframe build is saved in Hephaestus.')); return parts; }
  const toFix = rows.filter(r => r.bad > 0).length, toLook = rows.filter(r => !r.bad && r.warn > 0).length, fine = rows.length - toFix - toLook;
  if (typeof PantheonCharts !== 'undefined') parts.push(el('div', { class: 'ring-row' },
    PantheonCharts.scoreRing(toFix, rows.length, { label: 'with something to fix', size: 80, digits: 0 }),
    PantheonCharts.scoreRing(toLook, rows.length, { label: 'worth a look', size: 80, digits: 0 }),
    PantheonCharts.scoreRing(fine, rows.length, { label: 'nothing found', size: 80, digits: 0 })));
  parts.push(el('p', {}, rows.length + (rows.length === 1 ? ' Warframe build' : ' Warframe builds') + ' looked over: ' + toFix + ' with something to fix, ' + toLook + ' worth a look, ' + fine + ' with nothing found.'));
  const filter = el('input', { class: 'field', type: 'search', placeholder: 'Filter by Warframe or config name', 'aria-label': 'Filter the Warframe configs', value: S.filter });
  const pick = (id, label) => el('button', { class: 'btn ' + (S.show === id ? 'btn-main' : 'btn-quiet'), type: 'button', 'aria-pressed': String(S.show === id), onclick: () => { S.show = id; thothRedraw(); } }, label);
  const listBox = el('div', {}), MARK = { bad: '\u2717', warn: '!', info: 'i' };
  const draw = () => {
    const words = filter.value.trim().toLowerCase();
    const shown = rows.filter(r => (S.show === 'all' || (S.show === 'fix' ? r.bad > 0 : S.show === 'look' ? !r.bad && r.warn > 0 : !r.bad && !r.warn)) && (!words || r.label.toLowerCase().includes(words)));
    listBox.replaceChildren(...(shown.length ? shown.slice(0, 150).map(r => {
      const open = !!S.open[r.key], findings = r.findings.filter(f => open || f.level !== 'info');
      return el('section', { class: 'section goal-card' },
        el('div', { class: 'goal-side' }, typeof itemPicture === 'function' ? itemPicture(r.own.type, 'm', '') : ''),
        el('div', { class: 'goal-body' },
          el('h3', {}, r.label),
          el('p', { role: 'status' }, el('b', {}, r.verdict), ' \u00b7 ' + r.fitted + ' of 8 mods fitted'),
          r.strength ? el('p', { class: 'dim', 'data-frame-strength': '1' }, thothStrengthText(r.strength)) : '',
          findings.length ? el('ul', { class: 'plain' }, ...findings.map(f => el('li', {}, el('b', {}, (MARK[f.level] || '') + ' '), f.text))) : '',
          el('div', { class: 'row-actions' },
            el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => thothOpenFrame(idx, r) }, 'Open in Hephaestus'),
            r.findings.some(f => f.level === 'info') ? el('button', { class: 'btn btn-quiet', type: 'button', 'aria-expanded': String(open), onclick: () => { S.open[r.key] = !open; draw(); } }, open ? 'Show less' : 'Show everything found') : '')));
    }) : [el('p', { class: 'dim' }, 'No config matches.')]), shown.length > 150 ? el('p', { class: 'dim' }, 'The first 150 of ' + shown.length + ' are shown; filter to see the others.') : '');
  };
  filter.addEventListener('input', () => { S.filter = filter.value; draw(); });
  draw();
  parts.push(el('div', { class: 'row-actions' }, filter, el('span', { class: 'choice-row', role: 'group', 'aria-label': 'Which configs to show' }, pick('all', 'All'), pick('fix', 'To fix (' + toFix + ')'), pick('look', 'Worth a look (' + toLook + ')'), pick('fine', 'Nothing found (' + fine + ')'))), listBox);
  parts.push(plainDetails('thoth.frames.how', 'How we worked it out',
    el('p', { class: 'dim' }, 'The configs: every config on your own Warframes that has anything fitted, as your account file has it, and every Warframe build saved in Hephaestus.'),
    el('p', { class: 'dim' }, '"To fix": the same mod fitted twice, or a mod the config names that is no longer in your inventory. "Worth a look": a mod or arcane that needs something this config does not have (the same warnings Hephaestus marks on the slots: an ability of a kind the Warframe lacks, shields on a Warframe with none, a weapon the loadout does not hold), empty mod slots, no aura, an empty arcane slot. "Show everything found" adds the Exilus slot, things below their top rank and anything that could not be read.'),
    el('p', { class: 'dim' }, 'The line of numbers under each verdict is the Warframe planner\'s measure of the config, with the planner\'s settings as they stand: the damage it can take in a minute under fire (its health, shields, armour and what its abilities add, for the share of the time its energy can keep them up), that against the same Warframe with nothing fitted, and its four ability stats. Archon shards count for a saved build and for the Warframe they sit on. How hard its abilities hit is not in the line: Hephaestus\'s Warframe tab works that out for one config, and Omoikane\'s Warframe planner looks for better ones.')));
  return parts;
}

function renderThoth() {
  const parts = [el('h1', {}, 'Thoth'), el('p', { class: 'lead' }, 'Every build you have, checked at once: what in it does nothing, what works against the enemy, and what is missing.')];
  if (typeof PantheonThoth === 'undefined' || typeof ledgerTools !== 'function' || typeof omoikaneBuildList !== 'function') { parts.push(el('p', { class: 'dim' }, 'The build check is not loaded.')); return parts; }
  if (!gameFiles || !catalogue) { parts.push(gameDataWaiting()); return parts; }
  if (!wiki) { if (!thothState.wikiAsked) { thothState.wikiAsked = true; loadWiki().then(thothRedraw); } parts.push(el('p', { class: 'dim' }, 'Reading the tables…')); return parts; }
  if (typeof forgeBuilds !== 'undefined' && forgeBuilds === null && !thothState.asked) { thothState.asked = true; loadForgeBuilds().then(thothRedraw); }
  const idx = buildForgeIndex();
  if (typeof subTabs !== 'function') return parts.concat(thothWeapons(idx));
  parts.push(subTabs('thoth', [{ id: 'weapons', label: 'Weapons', draw: () => thothWeapons(idx) }, { id: 'frames', label: 'Warframes', draw: () => thothFrames(idx) }]));
  return parts;
}

// The Weapons tab: every weapon build, through the damage check.
function thothWeapons(idx) {
  const parts = [];
  const list = omoikaneBuildList(idx);
  if (!list.length) {
    parts.push(el('p', { role: 'status' }, account ? 'No builds to check yet. Save a build in Hephaestus, or fit mods on a weapon in the game: the configs on your own weapons are checked here.'
      : 'No builds to check yet. Save a build in Hephaestus, or load your account in Muninn: the configs on your own weapons are checked here.'));
    return parts;
  }
  // The enemy the builds are checked against: the weapon planner's list.
  const targets = (typeof PLANNER_TARGETS !== 'undefined' ? PLANNER_TARGETS : []).filter(t => wiki.enemies && wiki.enemies[t.name]);
  if (!targets.some(t => t.name === thothState.target)) thothState.target = 'Heavy Gunner';
  const key = [catalogueBuild, thothState.target, account ? account.mods.length + '/' + account.arsenal.length : 'none', list.map(e => e.key).join(',')].join('|');
  if (thothState.key !== key) thothRun(idx, list, key);
  if (thothState.running) {
    parts.push(el('p', { id: 'thoth-progress', role: 'status' }, 'Checking your builds: ' + thothState.running.done + ' of ' + thothState.running.total + '…'));
    return parts;
  }
  const rows = (thothState.rows || []).slice().sort((a, b) => (b.bad - a.bad) || (b.warn - a.warn) || a.label.localeCompare(b.label));
  const toFix = rows.filter(r => r.bad > 0).length, toLook = rows.filter(r => !r.bad && r.warn > 0).length, fine = rows.length - toFix - toLook;
  // The whole at a glance: three rings.
  if (typeof PantheonCharts !== 'undefined') parts.push(el('div', { class: 'ring-row' },
    PantheonCharts.scoreRing(toFix, rows.length, { label: 'with something to fix', size: 80, digits: 0 }),
    PantheonCharts.scoreRing(toLook, rows.length, { label: 'worth a look', size: 80, digits: 0 }),
    PantheonCharts.scoreRing(fine, rows.length, { label: 'nothing found', size: 80, digits: 0 })));
  const tSel = el('select', { class: 'field', 'aria-label': 'Enemy to check against' }, ...targets.map(t => el('option', { value: t.name }, t.label)));
  tSel.value = thothState.target;
  tSel.addEventListener('change', () => { thothState.target = tSel.value; thothRedraw(); });
  if (targets.length > 1) parts.push(el('p', {}, 'Check against ', tSel));
  parts.push(el('p', {}, rows.length + (rows.length === 1 ? ' build' : ' builds') + ' checked against a level 100 Steel Path ' + thothState.target + ': ' + toFix + ' with something to fix, ' + toLook + ' worth a look, ' + fine + ' with nothing found.'));

  const filter = el('input', { class: 'field', type: 'search', placeholder: 'Filter by weapon or build name', 'aria-label': 'Filter the builds', value: thothState.filter });
  const pick = (id, label) => el('button', { class: 'btn ' + (thothState.show === id ? 'btn-main' : 'btn-quiet'), type: 'button', 'aria-pressed': String(thothState.show === id), onclick: () => { thothState.show = id; thothRedraw(); } }, label);
  const listBox = el('div', {});
  const MARK = { bad: '✗', warn: '!', good: '✓', info: 'i' };
  const draw = () => {
    const words = filter.value.trim().toLowerCase();
    const shown = rows.filter(r => (thothState.show === 'all' || (thothState.show === 'fix' ? r.bad > 0 : thothState.show === 'look' ? !r.bad && r.warn > 0 : !r.bad && !r.warn)) && (!words || r.label.toLowerCase().includes(words)));
    listBox.replaceChildren(...(shown.length ? shown.slice(0, 150).map(r => {
      const open = !!thothState.open[r.entry.key];
      const findings = (r.findings || []).filter(f => open || f.level === 'bad' || f.level === 'warn');
      return el('section', { class: 'section goal-card' },
        el('div', { class: 'goal-side' }, typeof itemPicture === 'function' ? itemPicture(r.weapon.uniqueName, 'm', '') : null),
        el('div', { class: 'goal-body' },
          el('h3', {}, r.label),
          r.problem ? el('p', { class: 'dim' }, 'Pantheon couldn\'t work this build out (' + r.problem + ').')
            : el('p', { role: 'status' }, el('b', {}, r.verdict), r.dps > 0 ? ' · ' + Math.round(r.dps).toLocaleString('en') + ' damage a second' : '', r.mods != null ? ' · ' + r.mods + ' of 8 mods fitted' : ''),
          findings.length ? el('ul', { class: 'plain' }, ...findings.map(f => el('li', {}, el('b', {}, (MARK[f.level] || '') + ' '), f.text))) : null,
          el('div', { class: 'row-actions' },
            el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => thothOpen(idx, r) }, 'Open in Hephaestus'),
            (r.findings || []).some(f => f.level === 'good' || f.level === 'info') ? el('button', { class: 'btn btn-quiet', type: 'button', 'aria-expanded': String(open), onclick: () => { thothState.open[r.entry.key] = !open; draw(); } }, open ? 'Show less' : 'Show everything found') : null)));
    }) : [el('p', { class: 'dim' }, 'No build matches.')]), shown.length > 150 ? el('p', { class: 'dim' }, 'The first 150 of ' + shown.length + ' are shown; filter to see the others.') : '');
  };
  const clearSpot = clearSelectionSpot('thoth');
  filter.addEventListener('input', () => { thothState.filter = filter.value; draw(); clearSpot.refresh(); });
  draw();
  parts.push(el('div', { class: 'row-actions' }, filter, clearSpot, el('span', { class: 'choice-row', role: 'group', 'aria-label': 'Which builds to show' }, pick('all', 'All'), pick('fix', 'To fix (' + toFix + ')'), pick('look', 'Worth a look (' + toLook + ')'), pick('fine', 'Nothing found (' + fine + ')'))), listBox);
  parts.push(plainDetails('thoth.how', 'How we worked it out',
    el('p', { class: 'dim' }, 'The builds: every build saved in Hephaestus and every config on your own primary, secondary and melee weapons that has mods fitted.'),
    el('p', { class: 'dim' }, 'The check is the one Hephaestus shows under "Grade and cost": each mod, the Exilus and the arcane is taken out in turn to see what it adds to the damage against the enemy you picked, at level 100 on the Steel Path; the build\'s damage types are held against what that enemy\'s faction resists and is weak to; a mod fitted twice and empty slots are named. "To fix" is a slot that adds nothing or lowers the damage, or a mod fitted twice; "worth a look" is a slot that adds under 3%, an empty slot, or damage the enemy resists.'),
    el('p', { class: 'dim' }, 'A mod that works on things this number leaves out (status over time, weak points, handling) shows no gain here; open the build in Hephaestus and "Show everything found" says so. Nothing found does not mean the build is the best: Omoikane\'s weapon planner looks for better ones. Other levels are not checked here; Hephaestus lets you set one.')));
  return parts;
}

// Plan 22 rule 2: Thoth's weapons tab back to its start: the Heavy Gunner, every build, no filter.
function thothClear() {
  Object.assign(thothState, { target: 'Heavy Gunner', filter: '', show: 'all', open: {} });
  thothRedraw();
}
if (typeof clearPlace === 'function') clearPlace({
  id: 'thoth', page: 'thoth', label: 'Thoth: the enemy checked against, the filter and which builds are shown',
  picked: () => thothState.target !== 'Heavy Gunner' || !!thothState.filter || thothState.show !== 'all',
  clear: thothClear,
  pick: async () => { show('thoth'); await new Promise(r => setTimeout(r, 300)); clearSweepTab(/^Weapons/i); thothState.target = 'Corpus Tech'; thothState.show = 'fix'; thothRedraw(); }
});
