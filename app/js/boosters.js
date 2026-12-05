// The boosters icon in the header's top right (session s47; the owner: "events plus manual"). What is running is
// worked out by PantheonBoosters (app/js/engine/boosters.js): event boosters from the helper's view of the world state
// (/api/world), and the player's own, entered here and kept in the helper's settings file (/api/settings, "boosters").
// With nothing running the icon is a quiet outline; with something running it shows the first booster's picture and
// how many there are. Pointing at it or clicking it opens the list (time left, an event's or your own) and the small
// form for a booster of your own. Uses main.js's api() and TOKEN, dom.js's el() and pictures.js.
'use strict';

const boosterState = {
  own: [],          // the player's own boosters, as the settings file holds them
  world: null,      // the helper's world view (only its boosters are read)
  pinned: false,    // the list was opened by a click and stays open
  problem: '',      // why the last save did not work, in plain words
  form: { kind: 'affinity', amount: '3', unit: 'days' },
  openInfo: new Set(),   // (s57) the rows opened to show what the booster gives and how it works

  tick: null, wake: null, saving: false, started: false
};

// A booster's or blessing's symbol as the game shows a running one (s57: shipped with Pantheon), else the market's
// picture of the booster, and when neither can be had a round mark with two letters instead.
function boosterMark(row, size) {
  const fallback = () => el('span', { class: 'booster-mark booster-mark-' + size + ' booster-k-' + (row.blessing ? 'blessing' : row.kind || 'event'), 'aria-hidden': 'true' }, row.short || '2×');
  const market = row.picture ? PantheonPictures.pictureUrl(row.picture) : null;
  const src = row.icon || market;
  if (!src) return fallback();
  const img = el('img', { class: 'booster-pic booster-pic-' + size + (row.blessing ? ' booster-blessing' : ''), src, alt: '', decoding: 'async' });
  img.addEventListener('error', () => {
    if (!img.parentNode) return;
    if (market && img.getAttribute('src') !== market) img.setAttribute('src', market); else img.replaceWith(fallback());
  });
  return img;
}

async function boosterSave(list) {
  const B = PantheonBoosters;
  boosterState.saving = true;
  try {
    const answer = await api('/api/settings', { method: 'POST', headers: { 'X-Pantheon-Token': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ boosters: list }) });
    boosterState.own = B.clean(answer.settings && answer.settings.boosters, Date.now());
    boosterState.problem = '';
    if (typeof userSettings === 'object' && userSettings) userSettings.boosters = boosterState.own;
  } catch (e) {
    boosterState.problem = 'That could not be saved. Is Pantheon\'s helper still running?';
  }
  boosterState.saving = false;
}

async function boosterLoad() {
  const B = PantheonBoosters;
  try {
    const stored = (await api('/api/settings')).settings.boosters;
    boosterState.own = B.clean(stored, Date.now());
    // Something stored has run out since: drop it from the file too.
    if (B.stale(stored, Date.now())) boosterSave(boosterState.own);
  } catch (e) { /* the helper is not answering: keep what is known */ }
  await boosterLoadWorld();
  boosterDraw();
}
async function boosterLoadWorld() {
  try { const a = await shared('/api/world', () => api('/api/world')); if (a && a.world) boosterState.world = a.world; } catch (e) { /* keep the last view */ }
  if (typeof worldTabsDraw === 'function') worldTabsDraw();   // the world state tabs beside the icon read the same view
}

// (s57) The account copy's boosters and blessings (buildAccount's `boosters`), or none while no account is loaded.
function boosterAccount() { return typeof account !== 'undefined' && account && Array.isArray(account.boosters) ? account.boosters : []; }
function boosterRows() { return PantheonBoosters.active(boosterState.world, boosterState.own, Date.now(), boosterAccount()); }

// (s57, the owner: "collapsed by default, just the title") A row shows the booster's or blessing's name only; a
// click on it opens what it gives and how it works. Which rows are open is kept across the panel's redraws.
function boosterWhat(r) {
  const key = r.source + '|' + (r.code || r.kind);
  const more = el('span', { class: 'booster-more' },
    el('span', { class: 'dim no-names' }, r.source === 'event' ? r.gives : r.source === 'account' ? r.gives + (r.blessing ? ' · a Relay blessing' : ' · yours') : r.gives + ' · yours, entered by you'),
    r.how ? el('span', { class: 'dim booster-how' }, r.how) : null);
  const info = el('details', { class: 'booster-what' },
    el('summary', { class: 'no-names' }, el('b', {}, r.name)),   // "Iceblade of Narin", "Affinity Blessing": a name, not words to link
    more);
  if (boosterState.openInfo.has(key)) info.open = true;
  info.addEventListener('toggle', () => { if (info.open) boosterState.openInfo.add(key); else boosterState.openInfo.delete(key); });
  return info;
}

// The panel's list and form, built anew on every change; the time-left cells are then kept current by boosterTick.
function boosterPanel(rows) {
  const B = PantheonBoosters, f = boosterState.form;
  const list = rows.length ? el('ul', { class: 'booster-list' }) : el('p', { class: 'dim booster-none' }, 'No boosters are running right now.');
  for (const r of rows) {
    list.append(el('li', { class: 'booster-row booster-from-' + r.source },
      boosterMark(r, 'm'),
      boosterWhat(r),
      el('span', { class: 'booster-left', 'data-to': String(r.to || 0) }, r.left == null ? 'no end given' : B.leftText(r.left)),
      r.source === 'own'
        ? el('button', { class: 'booster-x', type: 'button', title: 'Remove this booster', 'aria-label': 'Remove ' + r.name, onclick: async () => { await boosterSave(B.remove(boosterState.own, r.kind, Date.now())); boosterDraw(); } }, '×')
        : el('span', { class: 'booster-x-none' })));
  }
  const kind = el('select', { class: 'field field-small', 'aria-label': 'Which booster', onchange: e => { f.kind = e.target.value; } }, ...B.KINDS.map(k => { const o = el('option', { value: k.id }, k.name); if (k.id === f.kind) o.selected = true; return o; }));
  const amount = el('input', { class: 'field booster-amount', type: 'text', inputmode: 'decimal', maxlength: '6', value: f.amount, 'aria-label': 'How long', oninput: e => { f.amount = e.target.value; } });
  const unit = el('select', { class: 'field field-small', 'aria-label': 'Minutes, hours or days', onchange: e => { f.unit = e.target.value; } }, ...['minutes', 'hours', 'days'].map(u => { const o = el('option', { value: u }, u); if (u === f.unit) o.selected = true; return o; }));
  const addIt = async () => {
    const length = B.lengthMs(f.amount, f.unit);
    if (!length) { boosterState.problem = 'Type how long it runs, as a number: 3 days, 72 hours, 45 minutes. At most 400 days.'; boosterDraw(); return; }
    const next = B.add(boosterState.own, f.kind, length, Date.now());
    if (!next) { boosterState.problem = 'That is longer than a booster can run (400 days at most).'; boosterDraw(); return; }
    await boosterSave(next);
    boosterDraw();
  };
  const form = el('form', { class: 'booster-form', onsubmit: e => { e.preventDefault(); addIt(); } },
    el('h3', {}, 'Add a booster of yours'),
    el('p', { class: 'dim' }, 'Pantheon reads your boosters and blessings from your account, as AlecaFrame last saw it. A booster you started since then shows after AlecaFrame reads your account again; to see it now, tell Pantheon what you started and how long is left. Adding the same booster again adds its time, as in the game.'),
    el('div', { class: 'booster-fields' }, kind, amount, unit, el('button', { class: 'btn btn-main', type: 'submit' }, 'Add')),
    boosterState.problem ? el('p', { class: 'booster-problem', role: 'alert' }, boosterState.problem) : null);
  return el('div', { class: 'booster-panel', id: 'boosterPanel', role: 'group', 'aria-label': 'Boosters' },
    el('h2', {}, 'Boosters'), list, form,
    el('p', { class: 'dim booster-foot' }, 'Event boosters come from the game\'s live info and are on for everyone. A Relay blessing gives 25% more for 3 hours; given again, its 3 hours start over.'));
}

function boosterDraw() {
  const spot = document.getElementById('boosterSpot');
  if (!spot || typeof PantheonBoosters === 'undefined') return;
  const B = PantheonBoosters, rows = boosterRows(), s = B.summary(rows);
  // Keep a box being typed in: only the list part changes under an open form.
  const typing = spot.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName) && spot.dataset.count === String(s.count) && spot.dataset.problem === boosterState.problem;
  if (typing) { boosterTick(); return; }
  spot.dataset.count = String(s.count);
  spot.dataset.problem = boosterState.problem;
  spot.className = 'booster-spot' + (s.count ? ' booster-on' : ' booster-quiet') + (boosterState.pinned ? ' open' : '');
  const face = s.count
    ? [boosterMark(s.first || rows[0], 's'), el('span', { class: 'booster-count', 'aria-hidden': 'true' }, String(s.count))]
    : [el('span', { class: 'booster-mark booster-mark-s booster-k-none', 'aria-hidden': 'true' }, '2×')];
  const button = el('button', { class: 'booster-button', type: 'button', id: 'boosterButton', 'aria-expanded': String(boosterState.pinned), 'aria-controls': 'boosterPanel', 'aria-label': s.text + '. Open the boosters list', title: s.text,
    onclick: () => { boosterState.pinned = !boosterState.pinned; boosterState.problem = ''; boosterDraw(); const b = document.getElementById('boosterButton'); if (b) b.focus(); } }, ...face);
  spot.replaceChildren(button, boosterPanel(rows));
  boosterSchedule();
}

// Every second: the time-left cells, and a redraw when something ran out (it is then dropped from the file too).
function boosterTick() {
  const B = PantheonBoosters, now = Date.now();
  const spot = document.getElementById('boosterSpot');
  if (!spot) return;
  let ended = false;
  for (const cell of spot.querySelectorAll('.booster-left')) {
    const to = Number(cell.dataset.to);
    if (!to) continue;
    if (to <= now) ended = true;
    else cell.textContent = B.leftText(to - now);
  }
  if (ended || boosterRows().length !== Number(spot.dataset.count)) {
    if (B.stale(boosterState.own, now) && !boosterState.saving) { boosterState.own = B.clean(boosterState.own, now); boosterSave(boosterState.own); }
    spot.dataset.count = '';   // forces the redraw even under a box being typed in
    boosterDraw();
  } else {
    const button = document.getElementById('boosterButton');
    const s = B.summary(boosterRows());
    if (button && button.title !== s.text) { button.title = s.text; button.setAttribute('aria-label', s.text + '. Open the boosters list'); }
  }
}

// The clock runs every second while anything is running (the list may be open by pointing at it); with nothing
// running it only wakes when a listed event begins.
function boosterSchedule() {
  const B = PantheonBoosters, now = Date.now();
  const running = boosterRows().length > 0;
  if (running && !boosterState.tick) boosterState.tick = setInterval(boosterTick, 1000);
  if (!running && boosterState.tick) { clearInterval(boosterState.tick); boosterState.tick = null; }
  clearTimeout(boosterState.wake);
  const at = B.nextChange(boosterState.world, boosterState.own, now, boosterAccount());
  if (at && !running) boosterState.wake = setTimeout(boosterDraw, Math.min(Math.max(at - now + 500, 1000), 6 * 3600000));
}

function startBoosters() {
  if (boosterState.started || !document.getElementById('boosterSpot') || typeof PantheonBoosters === 'undefined') return;
  boosterState.started = true;
  boosterDraw();
  boosterLoad();
  // The world state is read anew by the helper every 20 minutes at most; ask every 5 so a new event shows soon.
  setInterval(() => boosterLoadWorld().then(boosterDraw), 5 * 60000);
  // A click elsewhere, or Escape, closes a list that was opened by a click.
  document.addEventListener('click', e => { const spot = document.getElementById('boosterSpot'); if (boosterState.pinned && spot && !spot.contains(e.target) && document.contains(e.target)) { boosterState.pinned = false; boosterDraw(); } });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const spot = document.getElementById('boosterSpot');
    const inside = spot && spot.contains(document.activeElement);
    if (!boosterState.pinned && !inside) return;
    boosterState.pinned = false; spot.dataset.count = ''; boosterDraw();
    const b = document.getElementById('boosterButton'); if (b) b.focus();
  });
}
