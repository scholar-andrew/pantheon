// Ebisu: standing, trade-ins and shops (plan 24, docs/planning/24-syndicates-vendors-in-pantheon.md).
// Step 1: the Standing tab: every syndicate's rank and standing, how far to max, today's limit left, what your
// trade-ins are worth and where they are best spent. The numbers come from app/js/engine/standing.js, a port of the
// Syndicates & Vendors tool's rules, over the account's inventory and app/data/wiki/standing.json.
// Uses main.js's el(), account, accountInventory, currentAccountMeta(), catalogueById; blocks.js; pictures.js.
'use strict';

let ebisuConfig = null;      // app/data/wiki/standing.json; null = not asked yet, false = being read or not there
let ebisuProblem = '';
const ebisuState = { showAll: {}, allTips: false,   // showAll: syndicate tag -> its trade-ins with a count of zero are listed too; allTips: every tip, not the first ten
  shop: '', vendor: '', hideOwned: false, whole: false, query: '' };   // the Shops tab: the open shop, its vendor filter, two switches, the search words
let ebisuShops = null;       // app/data/wiki/shops.json, prepared; null = not asked yet, false = being read or not there
let ebisuTraits = null, ebisuTraitsFor = '';   // what the game data says about items, for the loaded game data
let ebisuStock = null;       // /api/ebisu/stock (the wiki's report of Acrithis's picks); null = not asked yet
let ebisuStockAt = 0;
let ebisuSeen = null, ebisuSeenFor = '';   // /api/ebisu/seen for the current account: { known, seen }; null = not asked yet
let ebisuList = null, ebisuListFor = '';   // /api/ebisu/list for the current account: the shopping list's entries; null = not asked yet
let ebisuNightwave = null;   // app/data/wiki/nightwave.json (each season's rank rewards); null = not asked yet
// The shopping list of the current account.
async function ebisuLoadList(key) {
  ebisuListFor = key; ebisuList = [];
  try { ebisuList = (await api('/api/ebisu/list?key=' + key)).items || []; } catch (e) { ebisuList = []; }
  ebisuRedraw();
}
function ebisuOnList(tag, w) { const k = PantheonShops.wareKey(tag, w); return (ebisuList || []).some(e => e.key === k); }
// Puts a ware on the list, or takes it off; the whole list is kept by the helper.
async function ebisuToggleList(tag, w) {
  const meta = typeof currentAccountMeta === 'function' ? currentAccountMeta() : null;
  if (!meta || !meta.key) return;
  const k = PantheonShops.wareKey(tag, w), had = (ebisuList || []).some(e => e.key === k);
  const next = had ? ebisuList.filter(e => e.key !== k) : (ebisuList || []).concat([PantheonShops.listEntry(tag, w, Date.now())]);
  ebisuList = next;
  ebisuRedraw();
  try { ebisuList = (await api('/api/ebisu/list', { method: 'POST', headers: { 'X-Pantheon-Token': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ key: meta.key, items: next }) })).items || next; } catch (e) { /* kept for this visit */ }
  ebisuRedraw();
}
// A picture from the WARFRAME Wiki by its file name (only files the shop table names; the helper keeps them).
function ebisuWikiPicture(file, size) {
  if (!file || typeof userSettings === 'undefined') return pictureBlank(size || 'm', '');
  const q = encodeURIComponent(String(file)).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  return pictureImg('/wikipic?file=' + q, size || 'm', '');
}
// The wiki's stock report, asked again when the kept answer is older than half an hour.
async function ebisuLoadStock() {
  ebisuStockAt = Date.now();
  if (ebisuStock === null) ebisuStock = false;
  try { ebisuStock = await api('/api/ebisu/stock'); } catch (e) { if (!ebisuStock) ebisuStock = false; }
  ebisuRedraw();
}
// The "seen" mark of the current account.
async function ebisuLoadSeen(key) {
  ebisuSeenFor = key; ebisuSeen = false;
  try { ebisuSeen = await api('/api/ebisu/seen?key=' + key); } catch (e) { ebisuSeen = false; }
  ebisuRedraw();
}
async function ebisuSaveSeen(key, seen) {
  try { ebisuSeen = await api('/api/ebisu/seen', { method: 'POST', headers: { 'X-Pantheon-Token': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ key, seen }) }); } catch (e) { /* the notice stays until it can be kept */ }
  ebisuRedraw();
}
// The in-game news as the stock rules read it.
function ebisuNews() {
  let posts = [];
  try { posts = (huginnData && huginnData.posts) || []; } catch (e) { posts = []; }
  return posts.filter(p => p && p.source === 'world').map(p => ({ text: String(p.title || ''), posted: Number(p.publishedAt) || 0, start: Number(p.startsAt) || null, end: Number(p.endsAt) || null, url: p.link || '' }));
}

// The wares hidden from "Can buy now" (ware keys, PantheonShops.wareKey), kept in this browser.
const EBISU_HIDDEN_KEY = 'pantheon.ebisu.hidden';
function ebisuHiddenWares() {
  try { const v = JSON.parse(localStorage.getItem(EBISU_HIDDEN_KEY) || '[]'); return new Set(Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length < 400).slice(0, 5000) : []); } catch (e) { return new Set(); }
}
function ebisuKeepHidden(set) { try { localStorage.setItem(EBISU_HIDDEN_KEY, JSON.stringify([...set])); } catch (e) { /* not kept: this visit only */ } }
function ebisuRedraw() { if (typeof current !== 'undefined' && current === 'ebisu') { const main = document.getElementById('main'); swapMain(main, renderEbisu(), 'ebisu'); } }
function ebisuNumber(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
// A game thing's name from the game data, without DE's tags; null when the game data does not know it.
function ebisuName(id) {
  let row = null;
  try { row = catalogueById ? catalogueById.get(id) : null; } catch (e) { row = null; }
  return row && row.name ? PantheonNames.tidy(row.name) : null;
}
async function ebisuLoad() {
  ebisuConfig = false;
  try {
    const a = await fetch('/data/wiki/standing.json');
    if (!a.ok) throw new Error('HTTP ' + a.status);
    ebisuConfig = await a.json();
    ebisuProblem = '';
  } catch (e) { ebisuConfig = false; ebisuProblem = 'The standing table could not be read (' + ((e && e.message) || e) + ').'; }
  ebisuRedraw();
}
// The report for the account as it is now (also used by Home and Kairos once they show standing).
function ebisuReport() {
  if (!ebisuConfig || typeof accountInventory === 'undefined' || !accountInventory) return null;
  const meta = typeof currentAccountMeta === 'function' ? currentAccountMeta() : null;
  return PantheonStanding.report(accountInventory, ebisuConfig, { now: Date.now(), snapshotAt: meta ? (Number(meta.sourceTime) || Number(meta.importedAt) || 0) : 0, name: ebisuName });
}

function ebisuBar(done, total, label) {
  const share = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  return el('span', { class: 'progress syn-bar', role: 'img', 'aria-label': label || (ebisuNumber(done) + ' of ' + ebisuNumber(total)) }, el('i', { style: 'width:' + (share * 100).toFixed(1) + '%' }));
}
function ebisuIn(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m >= 2880) return Math.floor(m / 1440) + ' d ' + Math.floor((m % 1440) / 60) + ' h';
  return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min';
}

// One syndicate's card.
function ebisuCard(r, rep) {
  const B = typeof PantheonBlocks !== 'undefined' ? PantheonBlocks : null;
  const head = el('div', { class: 'syn-head' },
    B && B.syndicateEmblemId(r.name) ? itemPicture(B.syndicateEmblemId(r.name), 'm', '') : null,
    el('div', { class: 'syn-title' }, el('strong', {}, r.name),
      el('span', { class: 'dim' }, r.maxRank > 0 ? 'Rank ' + r.rank + ' of ' + r.maxRank + (r.hostile ? ' · hostile to you' : '') : r.noStanding ? '' : 'No ranks'),
      // (Redesign, s57) The ranks as pips: lit up to yours (none lit when hostile).
      r.maxRank > 0 ? el('span', { class: 'rank-pips', role: 'img', 'aria-label': 'Rank ' + r.rank + ' of ' + r.maxRank }, ...Array.from({ length: r.maxRank }, (_, k) => el('i', { class: !r.hostile && k < r.rank ? 'on' : '' }))) : null));
  const kids = [head];
  if (!r.noStanding) {
    if (r.rankLimit != null && r.rankLimit !== 0) kids.push(el('div', { class: 'syn-line' }, ebisuBar(Math.abs(r.rankStanding), Math.abs(r.rankLimit), 'Standing in this rank'),
      el('span', {}, ebisuNumber(r.rankStanding) + ' / ' + ebisuNumber(r.rankLimit) + (r.maxRank > 0 ? ' in this rank' : ''))));
    kids.push(el('p', { class: r.maxed ? 'ok' : '' }, r.maxed ? 'At max standing.' + (r.stashValue > 0 ? ' Spend some first; your trade-ins can refill it.' : '')
      : ebisuNumber(r.roomToCap) + ' to max' + (r.countsTowardLimit && !r.noDailyLimit ? ': about ' + r.daysToCap + (r.daysToCap === 1 ? ' day' : ' days') + ' at the full daily limit' : '') + '.'));
    if (r.roomBeforeRankUp != null && !r.maxed && r.roomBeforeRankUp === 0) kids.push(el('p', { class: 'bad' }, 'This rank is full: rank up in the game before you earn more.'));
  }
  if (r.hasDailyLimit && !r.noDailyLimit) kids.push(el('div', { class: 'syn-line' }, ebisuBar(r.leftToday, r.dailyLimit, 'Standing left to earn today'),
    el('span', {}, ebisuNumber(r.leftToday) + ' left today' + (r.sharedLimit ? ' (one limit for all six)' : ''))));
  // Trade-ins: what you hold and what it is worth.
  const heldItems = r.items.filter(i => i.count > 0), all = !!ebisuState.showAll[r.tag], shown = all ? r.items : heldItems;
  if (r.items.length) {
    const chip = i => el('span', { class: 'need-chip syn-chip' + (i.count > 0 ? '' : ' syn-none') }, /^\/Lotus\//.test(i.type) ? itemPicture(i.type, 's', '') : null,
      el('span', {}, ebisuNumber(i.count) + ' × ' + i.name), i.each > 0 ? el('span', { class: 'dim' }, ' = ' + ebisuNumber(i.value)) : null);
    kids.push(el('div', { class: 'syn-trade' },
      el('p', {}, el('strong', {}, 'Trade-ins: '), r.stashValue > 0 ? ebisuNumber(r.stashValue) + ' standing' + (r.countsTowardLimit ? ' (' + r.stashInDaysOfLimit + (r.stashInDaysOfLimit === 1 ? ' day' : ' days') + ' of the daily limit)' : ' (medallions skip the daily limit)') : 'none held',
        r.tradeInVendor ? el('span', { class: 'dim' }, ' · turned in at ' + r.tradeInVendor) : null),
      shown.length ? el('div', { class: 'chip-row no-names' }, ...shown.map(chip)) : null,
      r.items.length > heldItems.length ? el('button', { class: 'btn btn-quiet', type: 'button', 'aria-expanded': String(all), onclick: () => { ebisuState.showAll[r.tag] = !all; ebisuRedraw(); } },
        all ? 'Show only what I hold' : 'Show all ' + r.items.length + ' kinds') : null));
  }
  if (r.currencies.length && !r.shopOnly) kids.push(el('p', {}, el('strong', {}, 'You hold: '), ...r.currencies.map((c, i) => el('span', {}, i ? ' · ' : '', c.type ? itemPicture(c.type, 's', '') : null, ' ' + ebisuNumber(c.count) + ' ' + c.name))));
  if (r.shop) {
    const sh = r.shop;
    kids.push(el('p', {}, sh.countAll === 0 ? 'You own everything ' + sh.vendor + ' sells.'
      : sh.vendor + ': ' + sh.countAll + (sh.countAll === 1 ? ' ware' : ' wares') + ' you do not own cost ' + ebisuNumber(sh.needAll) + ' Stock: about ' + sh.weeksAll + (sh.weeksAll === 1 ? ' week' : ' weeks') + ' at ' + sh.perWeek + ' a week.'));
  }
  if (r.note) kids.push(el('p', { class: 'dim syn-note' }, r.note));
  return el('article', { class: 'card syn-card' + (r.hostile ? ' syn-hostile' : '') + (r.maxed && !r.noStanding ? ' syn-maxed' : ''), 'data-syndicate': r.tag }, ...kids);
}

function ebisuStandingTab(rep) {
  const S = PantheonStanding, parts = [];
  // The day's limit and the reset.
  // (Redesign, s57) The day at a glance: what is left of the daily limit as a ring, and what the trade-ins are worth.
  const worth = rep.factions.reduce((s, r) => s + r.stashValue, 0) + rep.flexible.reduce((s, x) => s + x.value, 0);
  const used = rep.dailyCap > 0 ? Math.max(0, Math.min(1, 1 - (rep.relayLeftToday || 0) / rep.dailyCap)) : 0;
  parts.push(el('div', { class: 'hero' },
    el('section', { class: 'hero-card' }, el('div', { class: 'hero-kicker' }, 'Relay syndicates, left today'),
      el('div', { class: 'ebisu-left' }, typeof PantheonCharts !== 'undefined' ? PantheonCharts.scoreRing(Math.round(used * 100), 100, { size: 84, text: Math.round(used * 100) + '%', label: 'used', colour: 'var(--accent)' }) : null,
        el('div', {}, el('div', { class: 'hero-num' }, el('b', {}, ebisuNumber(rep.relayLeftToday)), el('span', {}, 'of ' + ebisuNumber(rep.dailyCap))),
          el('div', { class: 'hero-sub' }, 'One limit for the six relay syndicates (16,000 + 500 for each Mastery Rank; yours ' + rep.masteryRank + '). Resets in ' + ebisuIn(rep.nextResetAt - Date.now()) + '.')))),
    el('section', { class: 'hero-card' }, el('div', { class: 'hero-kicker' }, 'Trade-ins you hold'),
      el('div', { class: 'hero-num' }, el('b', {}, ebisuNumber(worth)), el('span', {}, 'standing')),
      el('div', { class: 'hero-sub' }, rep.dailyCap > 0 ? 'About ' + Math.round(worth / rep.dailyCap * 10) / 10 + ' days of the daily limit, across every syndicate. Medallions skip the limit.' : 'Across every syndicate.'))));
  if (rep.capIsEstimated) parts.push(el('p', { class: 'dim', role: 'status' }, 'Your inventory was last read before today\'s reset, so "left today" assumes the full limit until the next read.'));

  // The tips, in the order the rules give them.
  if (rep.tips.length) {
    const MARK = { covered: '✓', low: '!', maxed: '■', hostile: '✗', rank: '▲', backlog: '…', flex: '↔' };
    const shownTips = ebisuState.allTips ? rep.tips : rep.tips.slice(0, 10);
    parts.push(el('section', { class: 'section' }, el('h2', {}, 'Worth knowing'),
      el('ul', { class: 'plain syn-tips ebisu-tips' }, ...shownTips.map(t => el('li', { class: 'figure syn-tip syn-tip-' + t.kind }, el('span', { class: 'syn-tip-mark', 'aria-hidden': 'true' }, MARK[t.kind] || '•'), el('span', {}, t.text)))),
      rep.tips.length > 10 ? el('button', { class: 'btn btn-quiet', type: 'button', 'aria-expanded': String(ebisuState.allTips), onclick: () => { ebisuState.allTips = !ebisuState.allTips; ebisuRedraw(); } },
        ebisuState.allTips ? 'Show the first ten' : 'Show all ' + rep.tips.length) : null));
  }

  // The syndicates you have standing or ranks with, group by group; vendor-only shops are on the Shops tab.
  for (const g of S.groups(rep)) {
    const rows = g.rows.filter(r => !r.shopOnly);
    if (!rows.length) continue;
    parts.push(el('section', { class: 'section' }, el('h2', {}, g.place ? g.group + ': ' + g.place : g.group),
      g.group === 'New' ? el('p', { class: 'dim' }, 'Found in your inventory but not in Pantheon\'s table yet (a game update can add these).') : null,
      el('div', { class: 'syn-grid' }, ...rows.map(r => ebisuCard(r, rep)))));
  }

  // Trade-ins more than one syndicate takes.
  const flex = rep.flexible.filter(x => x.count > 0);
  if (flex.length) parts.push(el('section', { class: 'section' }, el('h2', {}, 'Trade-ins several syndicates take'),
    el('div', { class: 'miss-cards no-names' }, ...flex.map(x => el('div', { class: 'figure miss-card' }, el('span', { class: 'miss-pic' }, itemPicture(x.type, 'm', '')),
      el('div', { class: 'figure-name' }, ebisuNumber(x.count) + ' \u00d7 ' + x.name), el('div', { class: 'figure-value' }, ebisuNumber(x.value)),
      el('div', { class: 'figure-note' }, x.bestTarget && x.bestRoom > 0 ? 'best spent on ' + x.bestTarget + ' (' + ebisuNumber(x.bestRoom) + ' still to max there)' : 'every syndicate that takes them is covered: keep them for after you spend'))))));

  parts.push(plainDetails('ebisu.standing.how', 'How we worked it out',
    el('p', { class: 'dim' }, 'Your inventory counts standing from rank 0 up; the game shows it within the current rank. Each rank holds 5,000, 22,000, 44,000, 70,000, 99,000 and 132,000 standing, so max is 372,000 at rank 5. Below zero the ranks hold 5,000, 22,000 and 44,000.'),
    el('p', { class: 'dim' }, 'Left today comes from your inventory, as of its last read. Relay medallions (500, 1,000 and 5,000) do not count toward the daily limit; everything else does: gems, fish, debt-bonds, toroids, cores, tokens, Voidplumes, Voca and the like.'),
    el('p', { class: 'dim' }, 'Standing is spent at vendors, so trade-ins worth more than the room to max are not lost: they refill it after you spend. The trade-in values and rank rules were gathered from the WARFRAME Wiki and checked in the game by the Syndicates & Vendors tool; Pantheon uses the same rules.')));
  return parts;
}

function renderEbisu() {
  const parts = [el('h1', {}, 'Ebisu'), el('p', { class: 'lead' }, 'Standing and trade: what you can still earn today, what your trade-ins are worth, and where it is best spent.')];
  if (ebisuConfig === null) { ebisuLoad(); parts.push(el('p', { class: 'dim' }, 'Reading the standing table…')); return parts; }
  if (!ebisuConfig) { parts.push(el('p', { class: ebisuProblem ? 'bad' : 'dim' }, ebisuProblem || 'Reading the standing table…')); return parts; }
  if (typeof account === 'undefined' || !account || !accountInventory) { parts.push(el('p', { class: 'dim' }, 'No account yet. Load it in Muninn, and your standing shows here.')); return parts; }
  const rep = ebisuReport();
  if (!rep) { parts.push(el('p', { class: 'dim' }, 'Nothing to show yet.')); return parts; }
  // New syndicate items since you last looked (plan 24 step 3).
  const notice = ebisuNewItems(rep);
  if (notice) parts.push(notice);
  const tabs = [
    { id: 'standing', label: 'Standing', count: rep.factions.filter(r => !r.shopOnly && r.group !== 'New').length, draw: () => ebisuStandingTab(rep) },
    { id: 'shops', label: 'Shops', draw: () => ebisuShopsTab(rep) }
  ];
  const metaNow = typeof currentAccountMeta === 'function' ? currentAccountMeta() : null;
  if (metaNow && metaNow.key && (ebisuList === null || ebisuListFor !== metaNow.key)) ebisuLoadList(metaNow.key);
  tabs.push({ id: 'list', label: 'Shopping list', count: (ebisuList || []).length || null, draw: () => ebisuListTab(rep) });
  if (rep.nightwave && rep.nightwave.seasons.length) tabs.push({ id: 'nightwave', label: 'Nightwave', draw: () => ebisuNightwaveTab(rep) });
  // Operations: shown only while one runs or is announced.
  const ops = ebisuOperations(rep);
  if (ops.length) tabs.push({ id: 'operations', label: 'Operations', count: ops.length, draw: () => ebisuOperationsTab(rep, ops) });
  parts.push(subTabs('ebisu', tabs));
  return parts;
}

// ---------- New syndicate items (the notice above the tabs) ----------
function ebisuNewItems(rep) {
  const meta = typeof currentAccountMeta === 'function' ? currentAccountMeta() : null;
  if (!meta || !meta.key) return null;
  if (ebisuSeen === null || ebisuSeenFor !== meta.key) { ebisuLoadSeen(meta.key); return null; }
  if (!ebisuSeen) return null;
  const R = PantheonRotations, entries = R.seenEntries(rep), cmp = R.compareSeen(entries, ebisuSeen.seen || {});
  // The first look, or a count that went down: the mark moves by itself (nothing to announce).
  if (cmp.changed && !ebisuNewItems.saving) {
    ebisuNewItems.saving = true;
    ebisuSaveSeen(meta.key, cmp.seen).then(() => { ebisuNewItems.saving = false; });
    return null;
  }
  if (!cmp.gains.length) return null;
  const markAll = () => { const seen = Object.assign({}, cmp.seen); for (const e of entries) seen[e.key] = e.count; ebisuSaveSeen(meta.key, seen); };
  const byFaction = new Map();
  for (const g of cmp.gains) { const f = g.entry.faction || 'Other'; if (!byFaction.has(f)) byFaction.set(f, []); byFaction.get(f).push(g); }
  return el('section', { class: 'card ebisu-notice', role: 'status' },
    el('div', { class: 'row-actions' }, el('strong', {}, cmp.gains.length + (cmp.gains.length === 1 ? ' new syndicate item' : ' new syndicate items') + ' since you last looked'),
      el('button', { class: 'btn btn-secondary', type: 'button', onclick: markAll }, 'Mark as seen')),
    ...[...byFaction.entries()].map(([faction, list]) => el('p', { class: 'chip-row' }, el('span', { class: 'dim' }, faction + ': '),
      ...list.slice(0, 12).map(g => el('span', { class: 'need-chip' }, /^\/Lotus\//.test(g.entry.type) ? itemPicture(g.entry.type, 's', '') : null, el('span', {}, '+' + ebisuNumber(g.gain) + ' ' + g.entry.name),
        g.entry.each > 0 ? el('span', { class: 'dim' }, ' = ' + ebisuNumber(g.gain * g.entry.each) + ' standing') : null)),
      list.length > 12 ? el('span', { class: 'dim' }, 'and ' + (list.length - 12) + ' more') : null)));
}

// ---------- Operations (event shops, shown only while one runs or is announced) ----------
function ebisuOperations(rep) {
  let world = null;
  try { world = boosterState ? boosterState.world : null; } catch (e) { world = null; }
  if (!world) return [];
  const rot = PantheonRotations.build({ world, news: ebisuNews(), acrithis: null, name: () => null, now: Date.now() });
  const out = [];
  for (const f of (ebisuConfig.factions || []).filter(x => x.eventMatch)) {
    const op = rot.operation(f.eventMatch);
    if (op.state !== 'none') out.push({ faction: f, op });
  }
  return out;
}
function ebisuOperationsTab(rep, ops) {
  const now = Date.now();
  return [el('p', { class: 'dim' }, 'Event shops show here only while their operation runs or is announced, by the game\'s own event list and its in-game news.'),
    el('div', { class: 'syn-grid' }, ...ops.map(x => el('article', { class: 'card syn-card' }, el('div', { class: 'syn-head' }, el('div', { class: 'syn-title' }, el('strong', {}, x.faction.name),
        el('span', { class: x.op.state === 'live' ? 'ok' : 'dim' }, x.op.state === 'live' ? 'Running now' + (x.op.end ? ', for another ' + ebisuIn(x.op.end - now) : '') : 'Announced' + (x.op.start ? ': starts in ' + ebisuIn(x.op.start - now) + (x.op.approx ? ' (about)' : '') : '')))),
      el('p', { class: 'dim' }, x.op.why), x.faction.note ? el('p', { class: 'dim syn-note' }, x.faction.note) : null,
      el('div', { class: 'row-actions' }, el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { ebisuState.shop = x.faction.tag; ebisuState.vendor = ''; PantheonBlocks.rememberTab('ebisu', 'shops'); ebisuRedraw(); } }, 'Open its shop')))))];
}

// ---------- The Shops tab (plan 24 step 2) ----------
let ebisuBuild = null;       // /api/ebisu/shops: { own, running, progress, report, setting }; null = not asked yet
let ebisuBuildPoll = null;
async function ebisuLoadShops() {
  ebisuShops = false;
  try {
    // A table built on this PC (the button below) comes first; the one that ships with Pantheon otherwise.
    let table = null;
    try { const own = await fetch('/api/ebisu/shops/table', { headers: { 'X-Pantheon-Token': TOKEN } }); if (own.ok) table = await own.json(); } catch (e) { table = null; }
    if (!table || !table.shops) {
      const a = await fetch('/data/wiki/shops.json');
      if (!a.ok) throw new Error('HTTP ' + a.status);
      table = await a.json();
    } else table.own = true;
    ebisuShops = PantheonShops.prepare(table);
  } catch (e) { ebisuShops = false; ebisuProblem = 'The shop table could not be read (' + ((e && e.message) || e) + ').'; }
  ebisuRedraw();
}
// The state of the shop table and of a build of it; while a build runs it is asked again every two seconds, and
// the fresh table is read when the build has finished.
async function ebisuLoadBuild() {
  const was = ebisuBuild && ebisuBuild.running;
  try { ebisuBuild = await api('/api/ebisu/shops'); } catch (e) { if (ebisuBuild === null) ebisuBuild = false; }
  clearTimeout(ebisuBuildPoll);
  if (ebisuBuild && ebisuBuild.running) ebisuBuildPoll = setTimeout(ebisuLoadBuild, 2000);
  else if (was) { ebisuShops = null; }
  ebisuRedraw();
}
async function ebisuStartBuild() {
  try { await fetch('/api/ebisu/shops/build', { method: 'POST', headers: { 'X-Pantheon-Token': TOKEN } }); } catch (e) { /* the status below says what happened */ }
  ebisuLoadBuild();
}
// The part of the Shops tab about where the table comes from, with the button that reads the shops again.
function ebisuBuildSection() {
  if (ebisuBuild === null) { ebisuBuild = false; ebisuLoadBuild(); }
  const b = ebisuBuild || {}, r = b.report, kids = [el('h3', {}, 'The shop table')];
  const read = ebisuShops && ebisuShops.readAt ? new Date(ebisuShops.readAt).toLocaleDateString() : '';
  kids.push(el('p', {}, ebisuShops && ebisuShops.own ? 'In use: the table built on this PC' + (read ? ' on ' + read : '') + '.' : 'In use: the table that came with Pantheon' + (read ? ', read from the wiki on ' + read : '') + '.'));
  // (s52) The watch for a game update: game data downloaded after the table was read may bring vendors and wares the
  // table does not have yet.
  const dataAt = typeof dataStatus !== 'undefined' && dataStatus && dataStatus.current ? Number(dataStatus.current.at) || Number(new Date(dataStatus.current.at)) || 0 : 0;
  if (!b.running && ebisuShops && ebisuShops.readAt && dataAt > Number(ebisuShops.readAt)) kids.push(el('p', { class: 'lo-message', role: 'status', 'data-shops-stale': '1' },
    'The game data on this PC (downloaded ' + new Date(dataAt).toLocaleDateString() + ') is newer than this shop table. A game update can add vendors and wares: read the shops again to pick them up.'));
  if (b.running) kids.push(el('p', { role: 'status' }, 'Reading the shops from the wiki\u2026 ' + (b.progress && b.progress.total ? b.progress.done + ' of ' + b.progress.total + ' shops' + (b.progress.phase ? ' (' + b.progress.phase + ')' : '') : 'starting') + '. You can keep using Pantheon meanwhile.'));
  else {
    const btn = el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { btn.disabled = true; ebisuStartBuild(); } }, 'Read the shops again from the wiki');
    if (b.setting === 'off') btn.disabled = true;
    kids.push(el('div', { class: 'row-actions' }, btn), el('p', { class: 'dim' }, b.setting === 'off' ? 'Reading from the WARFRAME Wiki is switched off in Settings.'
      : 'About 75 small requests to the WARFRAME Wiki, a quarter of a second apart; it takes a minute or two. Nothing about you is sent. It needs AlecaFrame\'s item lists on this PC. The new table is used only if it passes Pantheon\'s checks; otherwise the one in use stays.'));
  }
  if (r) {
    kids.push(el('p', { class: r.ok ? 'ok' : 'bad' }, r.ok ? 'Last build here, ' + new Date(r.builtAt).toLocaleString() + ': ' + (r.counts ? ebisuNumber(r.counts.wares) + ' wares in ' + r.counts.shops + ' shops, ' + ebisuNumber(r.counts.linked) + ' matched to a game item' : 'done') + '.'
      : 'The last build here did not pass, so the table in use stayed: ' + r.problem));
    if (r.ok && (r.unknownIds || r.nameDiffers)) kids.push(plainDetails('ebisu.build.check', 'Second check: ' + (r.unknownIds + r.nameDiffers) + ' wares to look at',
      el('p', { class: 'dim' }, 'Every ware matched to a game item is checked a second time against the game\'s own data. These did not agree (the game does not know the item, or calls it something else), so "owned" may be wrong for them.'),
      el('ul', { class: 'no-names' }, ...r.disagreements.map(d => el('li', {}, d.ware + ' (' + ebisuShopName(d.shop) + '): ' + d.note)))));
    if (r.ok && r.changes && r.changes.length) kids.push(plainDetails('ebisu.build.changes', 'What changed in ' + r.changes.length + (r.changes.length === 1 ? ' shop' : ' shops'),
      el('ul', {}, ...r.changes.map(c => el('li', {}, c.name + ': ' + c.before + ' wares before, ' + c.after + ' now (' + c.added + ' new, ' + c.removed + ' gone, ' + c.changed + ' changed).'))),
      r.repaired && r.repaired.length ? el('p', { class: 'dim' }, 'Kept as they were, because most of their wares went missing (a wiki page probably failed to load): ' + r.repaired.map(ebisuShopName).join(', ') + '.') : null));
  }
  return el('section', { class: 'section' }, ...kids);
}
// Everything a ware's tile needs to know about the account and the game data.
function ebisuContext(rep) {
  let build = '';
  try { build = String(catalogueBuild) + '|' + (catalogue ? catalogue.length : 0); } catch (e) { build = ''; }
  if (!ebisuTraits || ebisuTraitsFor !== build) {
    let files = null, cat = null;
    try { files = gameFiles; cat = catalogue; } catch (e) { files = null; }
    ebisuTraits = PantheonOwned.traits(files || {}, cat || []);
    ebisuTraitsFor = build;
  }
  // What is in stock now: Baro, Varzia and the events from the world view Pantheon already reads; the news from
  // Huginn; Acrithis's picks from the wiki's report.
  let world = null;
  try { world = boosterState ? boosterState.world : null; } catch (e) { world = null; }
  if (ebisuStock === null || Date.now() - ebisuStockAt > 1800000) ebisuLoadStock();
  try { if (huginnData === null && typeof loadHuginn === 'function') loadHuginn().then(ebisuRedraw); } catch (e) { /* no news: operations go by the event list alone */ }
  const now = Date.now();
  const rot = PantheonRotations.build({ world, news: ebisuNews(), acrithis: ebisuStock ? ebisuStock.acrithis : null, name: id => ebisuTraits.nameOf(id), now });
  // Varzia: the game's own list of what she has now replaces the wiki's.
  const varzia = ebisuShops && ebisuShops.shops.Varzia;
  if (varzia) {
    if (!varzia.wikiWares) varzia.wikiWares = varzia.wares;
    const live = PantheonRotations.varziaWares(world, id => ebisuTraits.nameOf(id), ebisuShops.bundles);
    varzia.wares = live && live.length ? live : varzia.wikiWares;
    varzia.live = !!(live && live.length);
  }
  return { owned: PantheonOwned.index(accountInventory, ebisuConfig), traits: ebisuTraits, config: ebisuConfig, table: ebisuShops, report: rep, rot, now };
}
function ebisuShopName(tag) { return ebisuShops && ebisuShops.shops[tag] ? ebisuShops.shops[tag].name : tag; }

// One ware as a tile: its picture, name, price, and what you have of it.
function ebisuWareTile(t, tag, row, ctx, where) {
  const w = t.ware, S = PantheonShops, marks = [], tip = [w.name];
  const fmt = ebisuNumber;
  if (t.prices.options.length) tip.push(S.priceText(t.prices));
  else if (w.extra) tip.push(String(w.extra));
  if (w.rank != null) tip.push('Needs rank ' + w.rank + (w.rankTitle ? ': ' + w.rankTitle : ''));
  if (where) tip.push(where); else if (w.vendor) tip.push('Sold by ' + w.vendor);
  if (t.owned) { marks.push(el('span', { class: 'ware-mark ware-own' }, '\u2713 Owned' + (t.count > 1 ? ' (' + fmt(t.count) + ')' : ''))); tip.push('You own it' + (t.count > 1 ? ' (' + fmt(t.count) + ')' : '') + '.'); }
  else if (t.count > 0) { marks.push(el('span', { class: 'ware-mark' }, 'You have ' + fmt(t.count))); tip.push('You have ' + fmt(t.count) + (t.stack ? ' (it is used up, so you can always buy more).' : '.')); }
  else if (!t.linked && !t.ids.length) tip.push('Not matched to a game item, so Pantheon cannot tell whether you have it.');
  if (t.reusable) tip.push('A reusable blueprint: it stays after you build, so you only buy it once.');
  else if (t.built) { marks.push(el('span', { class: 'ware-mark ware-own' }, t.usedIn ? 'Built (in use)' : 'Built')); tip.push(t.usedIn ? 'You built what this makes: it is part of a modular item of yours.' : 'You already built or own what this makes.'); }
  if (t.mastery && t.mastery.mastered) { marks.push(el('span', { class: 'ware-mark ware-own' }, 'Mastered')); tip.push('Mastered (rank ' + t.mastery.max + ').'); }
  else if (t.mastery && t.mastery.started) tip.push('Rank ' + t.mastery.rank + ' of ' + t.mastery.max + ', not mastered yet.');
  if (t.locked) { marks.push(el('span', { class: 'ware-mark ware-lock' }, 'Rank ' + w.rank)); tip.push('Needs a higher rank than yours.'); }
  if (t.limit) { marks.push(el('span', { class: 'ware-mark' }, t.limit.short)); tip.push(t.limit.text + (t.limit.next ? ' Next reset in ' + ebisuIn(t.limit.next - ctx.now) + '.' : '')); }
  if (t.state === 'now') { marks.push(el('span', { class: 'ware-mark ware-now' }, 'Now')); tip.push('In the current rotation.'); }
  else if (t.state === 'out') tip.push('Not in the current rotation.');
  else if (t.state === 'unknown') { marks.push(el('span', { class: 'ware-mark' }, '?')); tip.push('Rotating stock the game does not publish: it may be on sale today. Check the vendor in the game.'); }
  if (w.mr) tip.push('Needs Mastery Rank ' + w.mr + '.');
  if (w.lastSeen) tip.push('Last offered ' + w.lastSeen + '.');
  if (w.alsoAt) tip.push('Also sold at ' + w.alsoAt + '.');
  // The price line: every part of the price; random and unknown prices in words.
  let price;
  if (t.prices.options.length) {
    const line = [];
    t.prices.options.forEach((option, i) => { if (i) line.push(el('span', { class: 'dim' }, ' or ')); option.forEach((p, j) => { if (j) line.push(' + '); line.push(el('span', { class: 'ware-cost' }, fmt(p.cost) + ' ' + p.currency)); }); });
    price = el('div', { class: 'ware-price' + (t.afford === true && !t.owned && !t.locked ? ' ware-can' : '') }, ...line);
    if (t.afford === true && !t.owned) tip.push('You can pay for it now.');
    else if (t.afford === null) tip.push('Pantheon cannot count one of its currencies, so it does not say whether you can pay.');
  } else if (t.random && t.random.parts.length) {
    price = el('div', { class: 'ware-price dim' }, t.random.pick + ' of: ' + t.random.parts.map(p => p.name).join(', '));
    tip.push('Random price: ' + t.random.pick + ' of these, amounts picked when the offer appears: ' + t.random.parts.map(p => fmt(p.lo) + '-' + fmt(p.hi) + ' ' + p.name).join(', ') + '.');
  } else price = el('div', { class: 'ware-price dim' }, /^Price not published/.test(String(w.extra || '')) ? 'Price unknown' : /^Price varies/.test(String(w.extra || '')) ? 'Price varies' : /^Random price/.test(String(w.extra || '')) ? 'Random price' : 'No price listed');
  // The game's own picture of the thing; for a ware with no game item, the wiki's picture of it.
  const picture = t.ids.length ? itemPicture(t.ids[0], 'm', '') : w.file ? ebisuWikiPicture(w.file, 'm') : pictureBlank('m', '');
  const listed = ebisuOnList(tag, w);
  const listBtn = el('button', { class: 'btn btn-quiet ware-list-btn' + (listed ? ' ware-listed' : ''), type: 'button', 'aria-pressed': String(listed), title: listed ? 'Take it off your shopping list' : 'Put it on your shopping list',
    'aria-label': (listed ? 'Take ' : 'Put ') + w.name + (listed ? ' off your shopping list' : ' on your shopping list'), onclick: ev => { ev.stopPropagation(); ebisuToggleList(tag, w); } }, listed ? '\u2713 On list' : '+ List');
  return el('div', { class: 'ware-tile' + (t.owned || (t.built && !t.reusable) ? ' ware-have' : '') + (t.locked ? ' ware-locked' : '') + (t.state === 'out' ? ' ware-out' : ''), title: tip.join('\n'), tabindex: '0' },
    picture, el('div', { class: 'ware-text' }, el('div', { class: 'ware-name' }, String(w.name)), price, where ? el('div', { class: 'dim ware-where' }, where) : null,
      el('div', { class: 'ware-marks' }, ...marks, listBtn)));
}

// The list of shops: one tile a shop, with how many of its wares you still lack.
function ebisuShopList(rep, ctx) {
  const S = PantheonShops, parts = [], rows = rep.factions;
  const seen = new Set();
  const shopTile = (tag, name, row) => {
    const list = S.tiles(tag, ctx);
    if (!list.length) return null;
    seen.add(tag);
    const linked = list.filter(t => t.linked), lack = linked.filter(t => !t.owned && !(t.built && !t.reusable)).length, can = list.filter(t => t.afford === true && !t.owned && !t.locked && t.state !== 'out').length;
    const fresh = list.filter(t => t.state === 'now' && !t.owned).length;
    let when = null;
    if (tag === 'BaroKiTeer' && ctx.rot && ctx.rot.baro) when = ctx.rot.baro.active ? 'Here for ' + ebisuIn(ctx.rot.baro.leave - ctx.now) : ctx.rot.baro.arrive ? 'Arrives in ' + ebisuIn(ctx.rot.baro.arrive - ctx.now) : 'Away';
    if (tag === 'Varzia' && ctx.rot && ctx.rot.varziaUntil > ctx.now) when = 'This rotation ends in ' + ebisuIn(ctx.rot.varziaUntil - ctx.now);
    const B = typeof PantheonBlocks !== 'undefined' ? PantheonBlocks : null, emblem = B && B.syndicateEmblemId(name);
    return el('button', { class: 'shop-tile', type: 'button', 'data-shop': tag, onclick: () => { ebisuState.shop = tag; ebisuState.vendor = ''; ebisuRedraw(); } },
      emblem ? itemPicture(emblem, 'm', '') : null,
      el('span', { class: 'shop-tile-text' }, el('strong', {}, name), el('span', { class: 'dim' }, list.length + (list.length === 1 ? ' ware' : ' wares') + ' \u00b7 ' + lack + ' you do not have'),
        can ? el('span', { class: 'ok' }, can + ' you can pay for now') : null, fresh ? el('span', { class: 'shop-now' }, fresh + ' in this rotation you do not have') : null,
        when ? el('span', { class: 'dim' }, when) : null, row && row.maxRank > 0 ? el('span', { class: 'dim' }, 'Your rank: ' + row.rank + ' of ' + row.maxRank) : null,
        // (Redesign, s57) How much of what it sells you already have, as a bar.
        linked.length ? el('span', { class: 'meter shop-own', role: 'img', 'aria-label': (linked.length - lack) + ' of ' + linked.length + ' owned' }, el('i', { style: 'width:' + ((linked.length - lack) / linked.length * 100).toFixed(1) + '%' })) : null));
  };
  for (const g of PantheonStanding.groups(rep)) {
    const tiles = g.rows.map(r => shopTile(r.tag, r.name, r)).filter(Boolean);
    if (tiles.length) parts.push(el('section', { class: 'section' }, el('h2', {}, g.place ? g.group + ': ' + g.place : g.group), el('div', { class: 'shop-grid' }, ...tiles)));
  }
  // Shops the standing table has no row for (the Nightwave offerings before a season is known, anything new).
  const rest = Object.keys(ebisuShops.shops).filter(tag => !seen.has(tag)).map(tag => shopTile(tag, ebisuShopName(tag), null)).filter(Boolean);
  if (rest.length) parts.push(el('section', { class: 'section' }, el('h2', {}, 'Other shops'), el('div', { class: 'shop-grid' }, ...rest)));
  return parts;
}

// Wares found by words, across every shop.
function ebisuSearch(rep, ctx, words) {
  const S = PantheonShops, need = words.toLowerCase().split(/\s+/).filter(Boolean), found = [];
  for (const tag of Object.keys(ebisuShops.shops)) {
    const shop = ebisuShops.shops[tag], row = rep.factions.find(r => r.tag === tag) || null;
    for (const w of shop.wares || []) {
      const hay = (w.name + ' ' + shop.name + ' ' + (w.vendor || '')).toLowerCase();
      if (need.every(n => hay.includes(n))) found.push({ tag, row, w });
      if (found.length > 400) break;
    }
  }
  const shown = found.slice(0, 120).map(f => ebisuWareTile(S.tile(f.w, f.tag, f.row, ctx), f.tag, f.row, ctx, ebisuShopName(f.tag) + (f.w.vendor ? ' \u00b7 ' + f.w.vendor : '')));
  return [el('p', { class: 'dim', role: 'status' }, !found.length ? 'Nothing found.' : found.length > 120 ? 'Showing the first 120 of ' + (found.length > 400 ? 'more than 400' : found.length) + '. Type more of the name to narrow it down.' : found.length + ' found.'),
    el('div', { class: 'ware-grid' }, ...shown)];
}

// One shop's screen.
function ebisuShopScreen(rep, ctx, tag) {
  const S = PantheonShops, shop = ebisuShops.shops[tag], row = rep.factions.find(r => r.tag === tag) || null, parts = [];
  const all = S.tiles(tag, ctx), B = typeof PantheonBlocks !== 'undefined' ? PantheonBlocks : null, emblem = B && B.syndicateEmblemId(shop.name);
  parts.push(el('div', { class: 'shop-head' }, emblem ? itemPicture(emblem, 'm', '') : null, el('h2', {}, shop.name), clearSelection('ebisu-shop'),
    el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { ebisuState.shop = ''; ebisuState.vendor = ''; ebisuRedraw(); } }, '\u2190 All shops')));
  // The rank ladder, yours marked.
  const ranks = (shop.ranks || []).slice().sort((a, b) => a.rank - b.rank);
  if (ranks.length && row) parts.push(el('p', { class: 'rank-ladder no-names', role: 'list', 'aria-label': 'Ranks' }, ...ranks.map(r => el('span', { class: 'rank-step' + (r.rank === row.rank ? ' rank-mine' : r.rank < row.rank ? ' rank-done' : ''), role: 'listitem' },
    r.file ? ebisuWikiPicture(r.file, 's') : null, r.rank + ' ' + (r.title || '')))));
  // What the stock rules know about this shop right now.
  const facts = [];
  if (tag === 'BaroKiTeer' && ctx.rot && ctx.rot.baro) facts.push(ctx.rot.baro.active ? 'Baro Ki\'Teer is here for another ' + ebisuIn(ctx.rot.baro.leave - ctx.now) + '. What he brought this time is listed first.' : ctx.rot.baro.arrive ? 'Baro Ki\'Teer is away: he arrives in ' + ebisuIn(ctx.rot.baro.arrive - ctx.now) + '. Tick "Show the whole catalogue" to see everything he has ever brought.' : 'Baro Ki\'Teer is away, and the game has not said when he comes next. Tick "Show the whole catalogue" to see everything he has ever brought.');
  if (tag === 'Varzia') facts.push(shop.live ? 'This is what Varzia has right now, from the game\'s own list' + (ctx.rot.varziaUntil > ctx.now ? '; the rotation ends in ' + ebisuIn(ctx.rot.varziaUntil - ctx.now) + '.' : '.') : 'The game\'s own list of Varzia\'s stock could not be read, so this is the wiki\'s list of everything she has had.');
  if (tag === 'Acrithis') facts.push(ctx.rot && ctx.rot.acrithis ? 'Her picks of the week are as players reported them on the wiki on ' + new Date(ctx.rot.acrithis.observedAt).toLocaleDateString() + '.'
    : ctx.rot && ctx.rot.acrithisStale ? 'Nobody has reported her picks of this week on the wiki yet (the last report is from ' + new Date(ctx.rot.acrithisStale).toLocaleDateString() + '), so they show a question mark.'
    : 'Her picks of the week come from a report on the wiki, which Pantheon could not read; they show a question mark.');
  const cfgRow = (ebisuConfig.factions || []).find(f => f.tag === tag);
  if (cfgRow && cfgRow.eventMatch && ctx.rot && ctx.rot.operation) {
    const op = ctx.rot.operation(cfgRow.eventMatch);
    facts.push(op.state === 'live' ? 'This operation is running' + (op.end ? ' for another ' + ebisuIn(op.end - ctx.now) : '') + ' (' + op.why + ').' : op.state === 'announced' ? 'This operation is announced' + (op.start ? ': it starts in ' + ebisuIn(op.start - ctx.now) + (op.approx ? ' (about)' : '') : '') + ' (' + op.why + ').' : 'This operation is not running now, so its wares are not on sale.');
  }
  for (const rule of (ebisuConfig.rotations || []).filter(x => x.shop === tag)) facts.push((rule.label || rule.vendor) + ': changes every ' + (rule.every === '8h' ? '8 hours' : rule.every) + ', next in ' + ebisuIn(PantheonShops.rotationNext(rule.every, ctx.now) - ctx.now) + (rule.confirmed === false || rule.every === '8h' ? ' (probably)' : '') + '.' + (rule.note ? ' ' + rule.note : ''));
  if (facts.length) parts.push(el('ul', { class: 'plain shop-facts' }, ...facts.map(f => el('li', {}, f))));
  // Vendors inside the shop.
  const vendors = [];
  for (const t of all) { const v = t.ware.vendor || 'General offerings'; if (vendors.indexOf(v) < 0) vendors.push(v); }
  const pick = (v, label) => el('button', { class: 'btn ' + (ebisuState.vendor === v ? 'btn-main' : 'btn-quiet'), type: 'button', 'aria-pressed': String(ebisuState.vendor === v), onclick: () => { ebisuState.vendor = v; ebisuRedraw(); } }, label);
  if (vendors.length > 1) parts.push(el('div', { class: 'choice-row no-names', role: 'group', 'aria-label': 'Vendor' }, pick('', 'Everyone'), ...vendors.map(v => {
    const known = (shop.vendors || []).find(x => x.name === v);
    return pick(v, v + (known && known.activity ? ' (' + known.activity + ')' : ''));
  })));
  const box = (label, key) => { const cb = el('input', { type: 'checkbox' }); cb.checked = !!ebisuState[key]; cb.addEventListener('change', () => { ebisuState[key] = cb.checked; ebisuRedraw(); }); return el('label', { class: 'sec-toggle' }, cb, ' ' + label); };
  const hasOut = all.some(t => t.state === 'out');
  parts.push(el('p', {}, box('Hide what I already have', 'hideOwned'), hasOut ? ' \u00b7 ' : null, hasOut ? box('Show the whole catalogue (also what is not on sale now)', 'whole') : null));
  let list = all.filter(t => !ebisuState.vendor || (t.ware.vendor || 'General offerings') === ebisuState.vendor);
  if (!ebisuState.whole) list = list.filter(t => t.state !== 'out');
  if (ebisuState.hideOwned) list = list.filter(t => !t.owned && !(t.built && !t.reusable));
  // What you hold of each currency these wares take.
  const cur = S.currencies(tag, row, list, ctx);
  if (cur.length) parts.push(el('p', { class: 'shop-currencies' }, el('strong', {}, 'You hold: '), ...cur.slice(0, 8).map((c, i) => el('span', {}, i ? ' \u00b7 ' : '', (c.held == null ? '?' : ebisuNumber(c.held)) + ' ' + c.currency)),
    cur.length > 8 ? el('span', { class: 'dim' }, ' and ' + (cur.length - 8) + ' more currencies') : null));
  const tot = S.totals(list);
  if (tot.wares) parts.push(el('p', {}, 'The ' + tot.wares + (tot.wares === 1 ? ' ware' : ' wares') + ' here you do not have ' + (tot.wares === 1 ? 'costs ' : 'cost ') +
    tot.costs.slice(0, 6).map(c => ebisuNumber(c.cost) + ' ' + c.currency + (c.currency === 'standing' && rep.dailyCap ? ' (' + PantheonStanding.round1(c.cost / rep.dailyCap) + ' days of the daily limit)' : '')).join(', ') +
    (tot.costs.length > 6 ? ' and ' + (tot.costs.length - 6) + ' more currencies' : '') + '.'));
  else if (list.length) parts.push(el('p', { class: 'ok' }, 'You have everything shown here that Pantheon can check.'));
  if (!list.length) parts.push(el('p', { class: 'dim' }, 'Nothing to show with these choices.'));
  for (const sec of S.sections(list, row)) {
    parts.push(el('section', { class: 'section' }, el('h3', { class: sec.locked ? 'ware-sec-locked' : '' }, sec.title + (sec.locked ? ' \u00b7 locked' : ''), el('span', { class: 'subtab-count' }, String(sec.tiles.length))),
      el('div', { class: 'ware-grid' }, ...sec.tiles.map(t => ebisuWareTile(t, tag, row, ctx, '')))));
  }
  return parts;
}

function ebisuShopsTab(rep) {
  if (ebisuShops === null) { ebisuLoadShops(); return [el('p', { class: 'dim' }, 'Reading the shop table\u2026')]; }
  if (!ebisuShops) return [el('p', { class: ebisuProblem ? 'bad' : 'dim' }, ebisuProblem || 'Reading the shop table\u2026')];
  const ctx = ebisuContext(rep), parts = [];
  if (ebisuState.shop && !ebisuShops.shops[ebisuState.shop]) ebisuState.shop = '';
  if (ebisuState.shop) return ebisuShopScreen(rep, ctx, ebisuState.shop);
  const input = el('input', { class: 'field', type: 'search', placeholder: 'Find a ware in any shop', 'aria-label': 'Find a ware in any shop', value: ebisuState.query });
  const results = el('div', {});
  const clearSpot = clearSelectionSpot('ebisu-shop');
  const run = () => { results.replaceChildren(...(ebisuState.query.trim().length >= 2 ? ebisuSearch(rep, ctx, ebisuState.query) : ebisuShopList(rep, ctx))); clearSpot.refresh(); };
  let timer = null;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { ebisuState.query = input.value; run(); }, 250); });
  run();
  const read = ebisuShops.readAt ? new Date(ebisuShops.readAt).toLocaleDateString() : '';
  parts.push(el('div', { class: 'row-actions' }, input, clearSpot), results, ebisuBuildSection(),
    plainDetails('ebisu.shops.how', 'How we worked it out',
      el('p', { class: 'dim' }, 'The shops, their wares and prices were read from the WARFRAME Wiki' + (read ? ' on ' + read : '') + ' and matched to the game\'s own items by Pantheon\'s shop-table builder (the rules were worked out in the Syndicates & Vendors tool). A ware you have is marked Owned; a resource or a consumable is never "owned", only counted, because you can always buy more. A blueprint is marked Built when you own or have levelled what it makes, or when the part sits in a Zaw, Kitgun, Amp or MOA of yours.'),
      el('p', { class: 'dim' }, 'A price in gold is one you can pay now, with the standing you hold in your current rank or the currency you carry. Buy limits are stated, not counted down: your inventory does not say how many you bought. Rotating stock the game publishes nowhere is marked with a question mark.')));
  return parts;
}

// Plan 22 rule 2: the Shops tab back to the list of every shop, nothing typed.
function ebisuShopClear() { Object.assign(ebisuState, { shop: '', vendor: '', hideOwned: false, whole: false, query: '' }); ebisuRedraw(); }
if (typeof clearPlace === 'function') clearPlace({
  id: 'ebisu-shop', page: 'ebisu', label: 'Ebisu: the shop that is open, its vendor and switches, and the search words',
  picked: () => !!(ebisuState.shop || ebisuState.vendor || ebisuState.hideOwned || ebisuState.whole || String(ebisuState.query || '').trim()),
  clear: ebisuShopClear,
  pick: async () => { show('ebisu'); await new Promise(r => setTimeout(r, 400)); clearSweepTab(/^Shops/i); await new Promise(r => setTimeout(r, 1200)); ebisuState.shop = 'CetusSyndicate'; ebisuState.hideOwned = true; ebisuRedraw(); }
});

// ---------- The Shopping list tab (plan 24 step 4): your list, what your goals can be bought for, what you can buy now ----------
function ebisuListTab(rep) {
  if (ebisuShops === null) { ebisuLoadShops(); return [el('p', { class: 'dim' }, 'Reading the shop table\u2026')]; }
  if (!ebisuShops) return [el('p', { class: ebisuProblem ? 'bad' : 'dim' }, ebisuProblem || 'Reading the shop table\u2026')];
  const S = PantheonShops, ctx = ebisuContext(rep), parts = [];
  // Your list.
  const mine = S.shoppingList(ebisuList || [], ctx);
  const listKids = [el('h2', {}, 'Your list')];
  if (!mine.rows.length && !mine.missing) listKids.push(el('p', { class: 'dim' }, 'Nothing on your list yet. Open a shop on the Shops tab and press "+ List" on what you want.'));
  else {
    if (mine.needs.length) listKids.push(el('ul', { class: 'plain shop-facts' }, ...mine.needs.map(n => el('li', {}, ebisuNumber(n.sum) + ' ' + n.currency + ' at ' + n.shop + ': ' +
      (n.held == null ? 'Pantheon cannot count that currency.' : n.short === 0 ? 'you have ' + ebisuNumber(n.held) + ', enough.' : 'you have ' + ebisuNumber(n.held) + ', ' + ebisuNumber(n.short) + ' short' + (n.days ? ' (' + n.days + (n.days === 1 ? ' day' : ' days') + ' of the daily limit).' : '.'))))));
    if (mine.owned) listKids.push(el('p', { class: 'ok' }, mine.owned + (mine.owned === 1 ? ' thing on your list is yours now.' : ' things on your list are yours now.')));
    if (mine.missing) listKids.push(el('p', { class: 'dim' }, mine.missing + (mine.missing === 1 ? ' saved ware is' : ' saved wares are') + ' no longer sold anywhere.'));
    // (s53, audit N11) A listed ware that is a game item can be made a goal in Ganesha, and says when it is one.
    let goalsNow = null;
    try { goalsNow = ganeshaGoals; } catch (e) { goalsNow = null; }
    const plainOf = id => (typeof PantheonOwned !== 'undefined' && PantheonOwned.plain ? PantheonOwned.plain(id) : String(id || ''));
    const goalBit = r => {
      const w = r.tile.ware, id = (w.types || [])[0] || w.product || '';
      if (!id || typeof PantheonGoals === 'undefined' || typeof ganeshaNewId !== 'function') return null;
      const isGoal = (goalsNow || []).some(x => !x.done && plainOf(x.item) === plainOf(id));
      if (isGoal) return el('span', { class: 'dim', 'data-ware-goal': 'yes' }, '\u2713 A goal of yours');
      return el('button', { class: 'btn btn-quiet btn-tiny', type: 'button', 'data-ware-goal': 'no', title: 'Set this as a goal in Ganesha, which works out everything it takes',
        onclick: async () => { try { await postJson('/api/goals/save', { id: ganeshaNewId(), item: PantheonGoals.plainId(id), count: 1 }); if (typeof loadGaneshaGoals === 'function') await loadGaneshaGoals(); } catch (e) { /* the list stays as it is */ } ebisuRedraw(); } }, 'Make it a goal');
    };
    listKids.push(el('div', { class: 'ware-grid' }, ...mine.rows.map(r => el('div', { class: 'ware-hideable' }, ebisuWareTile(r.tile, r.tag, r.row, ctx, r.shop + (r.tile.ware.vendor ? ' \u00b7 ' + r.tile.ware.vendor : '')), goalBit(r)))));
  }
  parts.push(el('section', { class: 'section' }, ...listKids));
  // Your goals (Ganesha) that a shop sells: one list, not two.
  let goals = null;
  try { goals = ganeshaGoals; } catch (e) { goals = null; }
  if (goals === null) { try { if (typeof loadGaneshaGoals === 'function') loadGaneshaGoals().then(ebisuRedraw); } catch (e) { /* no goals */ } }
  const sold = [];
  for (const g of (goals || []).filter(x => !x.done)) for (const hit of S.waresFor(g.item, ctx)) {
    const row = rep.factions.find(r => r.tag === hit.tag) || null, t = S.tile(hit.ware, hit.tag, row, ctx);
    if (t.state !== 'out') sold.push({ goal: g, hit, row, t });
  }
  if (sold.length) parts.push(el('section', { class: 'section' }, el('h2', {}, 'Sold for your goals'),
    el('p', { class: 'dim' }, 'Things you set as goals in Ganesha that a shop sells, or sells the blueprint of.'),
    el('div', { class: 'ware-grid' }, ...sold.slice(0, 60).map(x => ebisuWareTile(x.t, x.hit.tag, x.row, ctx, x.hit.shop + (x.hit.ware.vendor ? ' \u00b7 ' + x.hit.ware.vendor : ''))))));
  // What you can buy right now.
  // (s52: a ware you do not want can be hidden from this list; the hidden ones are kept in this browser.)
  const hidden = ebisuHiddenWares();
  const can = S.canBuyNow(ctx, hidden), shops = new Set(can.map(c => c.tag)).size;
  const hide = c => el('button', { class: 'btn btn-quiet btn-tiny', type: 'button', 'data-hide-ware': '1', title: 'Take this ware off the Can buy now list', onclick: () => { hidden.add(S.wareKey(c.tag, c.tile.ware)); ebisuKeepHidden(hidden); ebisuRedraw(); } }, 'Hide');
  parts.push(el('section', { class: 'section' }, el('h2', {}, 'Can buy now', el('span', { class: 'subtab-count' }, String(can.length))),
    hidden.size ? el('p', { class: 'dim' }, hidden.size + (hidden.size === 1 ? ' ware is' : ' wares are') + ' hidden from this list. ',
      el('button', { class: 'btn btn-quiet btn-tiny', type: 'button', 'data-show-wares': '1', onclick: () => { ebisuKeepHidden(new Set()); ebisuRedraw(); } }, 'Show them again')) : null,
    el('p', { class: 'dim' }, can.length ? can.length + (can.length === 1 ? ' thing' : ' things') + ' you do not have, at ' + shops + (shops === 1 ? ' shop' : ' shops') + ', that you can pay for, have the rank for, and that are on sale now. Left out: resources and consumables, blueprints for things you already have, and wares Pantheon cannot match to a game item.'
      : 'Nothing right now: every ware you could pay for is one you already have, is locked behind a rank, or is not on sale.'),
    el('div', { class: 'ware-grid' }, ...can.slice(0, 300).map(c => el('div', { class: 'ware-hideable' }, ebisuWareTile(c.tile, c.tag, c.row, ctx, c.shop + (c.tile.ware.vendor ? ' \u00b7 ' + c.tile.ware.vendor : '')), hide(c)))),
    can.length > 300 ? el('p', { class: 'dim' }, 'The first 300 are shown.') : null));
  return parts;
}

// ---------- The Nightwave tab (plan 24 step 4) ----------
function ebisuNightwaveTab(rep) {
  if (ebisuNightwave === null) {
    ebisuNightwave = false;
    fetch('/data/wiki/nightwave.json').then(a => (a.ok ? a.json() : null)).then(d => { ebisuNightwave = d || false; ebisuRedraw(); }).catch(() => { ebisuNightwave = false; ebisuRedraw(); });
  }
  const nw = rep.nightwave, cur = nw.current, parts = [];
  if (cur) {
    const table = ebisuNightwave && ebisuNightwave.seasons ? ebisuNightwave.seasons[cur.tag] : null;
    const inRank = cur.standing - cur.rank * nw.standingPerRank;
    parts.push(el('section', { class: 'section' }, el('h2', {}, cur.name),
      el('div', { class: 'cards' },
        el('div', { class: 'card' }, el('h2', {}, 'Rank'), el('div', { class: 'value' }, cur.rank <= cur.ranks ? cur.rank + ' of ' + cur.ranks : cur.ranks + ' + ' + cur.prestige + ' prestige'),
          el('div', { class: 'note' }, ebisuNumber(cur.toNextRank) + ' standing to the next rank' + (cur.rank < cur.ranks ? '; ' + ebisuNumber(cur.toFinalRank) + ' to rank ' + cur.ranks + '.' : ' (each prestige rank gives ' + nw.prestigeCreds + ' creds).')),
          ebisuBar(Math.max(0, inRank), nw.standingPerRank, 'Standing in this rank')),
        el('div', { class: 'card' }, el('h2', {}, 'Creds'), el('div', { class: 'value' }, ebisuNumber(cur.creds)),
          el('div', { class: 'note' }, 'Spend them at Nora\'s Cred Offerings before the season ends; after that they only sell for credits.'),
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { ebisuState.shop = 'NightwaveShop'; ebisuState.vendor = ''; PantheonBlocks.rememberTab('ebisu', 'shops'); ebisuRedraw(); } }, 'Open the Cred Offerings')))));
    if (table && (table.rewards || []).length) parts.push(el('section', { class: 'section' }, el('h2', {}, 'Rank rewards'),
      el('p', { class: 'dim' }, 'A tick marks the ranks you have reached. Pantheon cannot see whether you claimed a reward.'),
      el('ol', { class: 'plain nw-track' }, ...table.rewards.map(r => el('li', { class: 'nw-step' + (r.rank <= cur.rank ? ' nw-done' : r.rank === cur.rank + 1 ? ' nw-next' : '') },
        el('span', { class: 'nw-rank' }, (r.rank <= cur.rank ? '\u2713 ' : '') + r.rank), el('span', {}, String(r.reward || '')))))));
    else if (ebisuNightwave === false) parts.push(el('p', { class: 'dim' }, 'The table of rank rewards could not be read.'));
    else if (ebisuNightwave) parts.push(el('p', { class: 'dim' }, 'Pantheon has no reward list for this season yet.'));
  }
  const old = nw.seasons.filter(s => !s.isCurrent);
  if (old.length) {
    const t = el('table', { class: 'data' }, el('tr', {}, el('th', {}, 'Season'), el('th', {}, 'Rank reached'), el('th', {}, 'Creds left'), el('th', {}, 'They sell for')));
    for (const s of old.slice().reverse()) t.append(el('tr', {}, el('td', {}, s.name), el('td', {}, s.rank <= s.ranks ? String(s.rank) : s.ranks + ' + ' + s.prestige + ' prestige'), el('td', {}, ebisuNumber(s.creds)), el('td', {}, s.creds ? ebisuNumber(s.sellCredits) + ' credits' : '-')));
    parts.push(el('section', { class: 'section' }, el('h2', {}, 'Earlier seasons'),
      nw.oldCreds ? el('p', {}, ebisuNumber(nw.oldCreds) + ' creds from ended seasons can only be sold now: ' + ebisuNumber(nw.oldCredsCredits) + ' credits in all.') : null, el('div', { class: 'table-wrap' }, t)));
  }
  parts.push(plainDetails('ebisu.nightwave.how', 'How we worked it out', el('p', { class: 'dim' }, 'Each rank takes 10,000 standing; a season has 30 ranks (the first Intermission had 15), and every rank past the last is a prestige rank worth 15 creds. Your rank, standing and creds come from your inventory; the rewards of each rank from the WARFRAME Wiki\'s season pages.')));
  return parts;
}

// For Home: the day's standing at a glance.
function ebisuHomeCard() {
  const rep = ebisuReport();
  if (!rep) return null;
  const worth = rep.factions.reduce((s, r) => s + r.stashValue, 0) + rep.flexible.reduce((s, x) => s + x.value, 0);
  return { value: ebisuNumber(rep.relayLeftToday) + ' standing left today', note: 'for the relay syndicates \u00b7 trade-ins worth ' + ebisuNumber(worth) + (rep.tips.length ? ' \u00b7 ' + rep.tips.length + (rep.tips.length === 1 ? ' tip' : ' tips') : '') };
}
