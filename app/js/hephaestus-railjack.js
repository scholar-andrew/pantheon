// Hephaestus's Railjack tab (session s52, the large gaps): the Plexus. Pick the Railjack's mods slot by slot and
// read what they add up to. The working out is PantheonPlexus (app/js/engine/plexus.js) over DE's own list of
// Railjack mods (ExportUpgrades.ExportAvionics). A first version: mods only. The ship's parts and guns are in no
// data Pantheon has, so there are no hull, speed or damage numbers. The build is kept in this browser.
'use strict';

const RAILJACK_KEY = 'pantheon.railjack';
const railjackForge = { build: null, open: null, query: '', wrap: null, touched: false, helperAsked: false };
function railjackMods() { return ((gameFiles && gameFiles.ExportUpgrades && gameFiles.ExportUpgrades.ExportAvionics) || []).filter(m => m && m.uniqueName && m.name && PantheonPlexus.groupOf(m)); }
function railjackForgeKeep() {
  const out = {};
  for (const g of PantheonPlexus.LAYOUT) out[g.id] = (railjackForge.build[g.id] || []).map(s => (s ? { id: s.id, rank: s.rank } : null));
  railjackForge.touched = true;
  try { localStorage.setItem(RAILJACK_KEY, JSON.stringify(out)); } catch (e) { /* this visit only */ }
  // (s53, audit N10) Kept by the helper too (benches.json): see hephaestus-operator.js.
  if (typeof benchKeep === 'function') benchKeep('railjack', out);
}
// given: the helper's copy; without one, the browser's own.
function railjackForgeLoad(given) {
  const b = PantheonPlexus.empty();
  try {
    const kept = given || JSON.parse(localStorage.getItem(RAILJACK_KEY) || 'null'), byId = new Map(railjackMods().map(m => [m.uniqueName, m]));
    if (kept && typeof kept === 'object') for (const g of PantheonPlexus.LAYOUT) (Array.isArray(kept[g.id]) ? kept[g.id] : []).slice(0, g.count).forEach((s, i) => {
      const m = s && typeof s.id === 'string' ? byId.get(s.id) : null;
      if (m && PantheonPlexus.groupOf(m) === g.id) b[g.id][i] = { id: m.uniqueName, rank: Math.max(0, Math.min(PantheonPlexus.maxRank(m), Number(s.rank) || 0)) };
    });
  } catch (e) { /* a fresh Plexus */ }
  return b;
}
function railjackForgeRedraw() { if (railjackForge.wrap && railjackForge.wrap.isConnected) railjackForge.wrap.replaceWith(renderRailjackForge()); }
function railjackForgeClear() { railjackForge.build = PantheonPlexus.empty(); railjackForge.open = null; railjackForgeKeep(); railjackForgeRedraw(); }

function renderRailjackForge() {
  const S = railjackForge, P = typeof PantheonPlexus !== 'undefined' ? PantheonPlexus : null;
  const wrap = kids => { S.wrap = el('section', { class: 'section comp-forge' }, el('h2', {}, 'Railjack: the Plexus'), ...kids.filter(Boolean)); return S.wrap; };
  const all = P ? railjackMods() : [];
  if (!P || !all.length) return wrap([el('p', { class: 'dim' }, 'The game data lists no Railjack mods.')]);
  if (!S.build) S.build = railjackForgeLoad();
  if (!S.helperAsked && typeof benchesLoad === 'function') {
    S.helperAsked = true;
    const any = b => PantheonPlexus.LAYOUT.some(g => (b[g.id] || []).some(Boolean));
    benchesLoad().then(b => {
      const k = b && b.railjack;
      if (!k) { if (any(S.build)) railjackForgeKeep(); return; }
      if (S.touched) return;   // changed while the answer was on its way
      S.build = railjackForgeLoad(k);
      try { localStorage.setItem(RAILJACK_KEY, JSON.stringify(k)); } catch (e) { /* this visit only */ }
      railjackForgeRedraw();
    });
  }
  const byId = new Map(all.map(m => [m.uniqueName, m])), parts = [];
  const full = {};
  for (const g of P.LAYOUT) full[g.id] = S.build[g.id].map(s => { const m = s && byId.get(s.id); return m ? { mod: m, rank: s.rank } : null; });
  const r = P.evaluate(full), fitted = P.LAYOUT.reduce((n, g) => n + S.build[g.id].filter(Boolean).length, 0);
  parts.push(el('div', { class: 'row-actions' }, el('span', { class: 'dim' }, fitted + ' of 15 slots filled.'), typeof clearSelection === 'function' ? clearSelection('heph-railjack') : null));
  const put = (gid, i, v) => { S.build[gid] = S.build[gid].map((s, j) => (j === i ? v : s)); if (!v) S.open = null; railjackForgeKeep(); railjackForgeRedraw(); };
  for (const g of P.LAYOUT) {
    parts.push(el('h3', {}, g.label + (g.count > 1 ? ' (' + g.count + ' slots)' : '')), el('div', { class: 'lo-mods comp-mods' }, ...S.build[g.id].map((s, i) => {
      const m = s && byId.get(s.id), key = g.id + ':' + i;
      let inner;
      try { inner = m ? modCard(m, s.rank, { compact: true, width: 118 }) : el('span', { class: 'lo-mod-hole' }); } catch (e) { inner = el('span', { class: 'lo-mod-text' }, m ? m.name : ''); }
      return el('button', { class: 'comp-slot' + (S.open === key ? ' sel' : ''), type: 'button', 'data-plexus-slot': key, 'aria-label': g.label + ' slot ' + (i + 1) + (m ? ': ' + m.name : ', empty'),
        onclick: () => { S.open = S.open === key ? null : key; S.query = ''; railjackForgeRedraw(); } }, inner);
    })));
    if (S.open && S.open.split(':')[0] === g.id) {
      const i = Number(S.open.split(':')[1]), cur = S.build[g.id][i], curMod = cur && byId.get(cur.id);
      const used = new Set(P.LAYOUT.flatMap(x => S.build[x.id]).filter((s, j) => s && s !== cur).map(s => s.id));
      const fits = all.filter(m => P.groupOf(m) === g.id && !used.has(m.uniqueName)).sort((a, b) => a.name.localeCompare(b.name));
      const search = el('input', { class: 'field', type: 'search', placeholder: 'Type a mod name', 'aria-label': 'Find a mod for ' + g.label + ' slot ' + (i + 1), value: S.query });
      const found = el('div', { class: 'lo-pick-list' });
      const draw = () => { const q = search.value.trim().toLowerCase();
        const rows = fits.filter(m => !q || m.name.toLowerCase().includes(q)).slice(0, 60).map(m => el('button', { class: 'lo-pick no-names', type: 'button', onclick: () => put(g.id, i, { id: m.uniqueName, rank: P.maxRank(m) }) },
          itemPicture(m.uniqueName, 's', ''), el('span', {}, el('b', {}, m.name), el('span', { class: 'dim' }, ' ' + P.linesAt(m, P.maxRank(m)).join(' ').slice(0, 120)))));
        found.replaceChildren(...(rows.length ? rows : [el('p', { class: 'dim' }, 'No ' + g.label.toLowerCase() + ' mod by that name.')])); };
      search.addEventListener('input', () => { S.query = search.value; draw(); });
      draw();
      const rankBox = curMod ? el('input', { class: 'field field-small', type: 'number', min: '0', max: String(P.maxRank(curMod)), 'aria-label': 'Rank of ' + curMod.name, value: String(cur.rank) }) : null;
      if (rankBox) rankBox.addEventListener('change', () => put(g.id, i, { id: cur.id, rank: Math.max(0, Math.min(P.maxRank(curMod), Number(rankBox.value) || 0)) }));
      parts.push(el('div', { class: 'lo-side comp-editor' }, el('h3', {}, g.label + ' slot ' + (i + 1) + (curMod ? ': ' + curMod.name : '')),
        curMod ? el('div', { class: 'row-actions' }, el('span', { class: 'dim' }, 'Rank'), rankBox, el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => put(g.id, i, null) }, 'Take it out')) : null,
        el('div', { class: 'row-actions' }, search, el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { S.open = null; railjackForgeRedraw(); } }, 'Close')), found));
    }
  }
  if (fitted) {
    if (r.totals.length) parts.push(el('h3', {}, 'What the Integrated mods and the aura add up to'), el('div', { class: 'comp-cards', 'data-plexus-totals': String(r.totals.length) }, ...r.totals.map(t => el('div', { class: 'card' }, el('h2', {}, t.what), el('div', { class: 'value' }, (t.percent > 0 ? '+' : '') + t.percent + '%')))));
    parts.push(plainDetails('railjack.lines', 'Every mod in its own words (' + r.lines.length + (r.lines.length === 1 ? ' line)' : ' lines)'), el('ul', { class: 'lo-extra' }, ...r.lines.map(l => el('li', {}, el('b', {}, l.mod + ': '), l.text)))));
    parts.push(el('p', { class: 'dim' }, 'The mods take ' + r.drain + ' capacity before slot polarities' + (r.auraGives ? ', and the aura gives ' + r.auraGives + ' back (twice that on a matching slot)' : '') + '. Pantheon does not know your Plexus\'s polarities, so it does not say whether they fit.'));
  } else parts.push(el('p', { class: 'dim' }, 'Click a slot to choose a mod for it.'));
  parts.push(plainDetails('railjack.how', 'How we worked it out',
    el('p', { class: 'dim' }, 'The mods are the game\'s own list of Railjack mods. A Battle mod goes in a Battle slot, a Tactical mod in a Tactical slot, a mod named "... Matrix" in the aura slot and the rest in the Integrated slots. The number of slots (one, eight, three, three) is the game\'s layout as the WARFRAME Wiki describes it; it is not in the game data.'),
    el('p', { class: 'dim' }, 'The cards add up lines of the same wording ("+N% Turret Damage") across the Integrated mods and the aura. Lines worded otherwise, and every Battle and Tactical mod, stay in their own words.'),
    el('p', { class: 'dim' }, 'Not here: the Railjack\'s shields, engines and reactor and its guns (their houses and ranks are in no data Pantheon has), so there are no hull, speed or damage numbers; crew; Intrinsics. Mímir\'s ability view works out the Battle abilities with your reactor. The build is kept with your saved builds.')));
  return wrap(parts);
}
if (typeof clearPlace === 'function') clearPlace({
  id: 'heph-railjack', page: 'hephaestus', label: 'Hephaestus: the mods on the Railjack tab',
  picked: () => !!(railjackForge.build && PantheonPlexus.LAYOUT.some(g => railjackForge.build[g.id].some(Boolean))),
  clear: railjackForgeClear,
  pick: async () => { if (!railjackForge.build) railjackForge.build = PantheonPlexus.empty(); const m = railjackMods().find(x => PantheonPlexus.groupOf(x) === 'integrated'); if (m) railjackForge.build.integrated[0] = { id: m.uniqueName, rank: PantheonPlexus.maxRank(m) }; railjackForge.touched = true; forgeOpenTab = 'railjack'; const main = document.getElementById('main'); main.dataset.view = ''; show('hephaestus'); }
});
