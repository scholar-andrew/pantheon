// Lugh: account progress. Uses the page's shared helpers and data from main.js (el, api, postJson, catalogue,
// catalogueById, gameFiles, account, show) and the engines PantheonProgress and PantheonGoals.
'use strict';

let lughOpen = {};       // kind name -> its lists are open
let lughMessage = '';

function lughRedraw() { if (typeof current !== 'undefined' && current === 'lugh') { const main = document.getElementById('main'); swapMain(main, renderLugh(), 'lugh'); } }
function lughNumber(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
function lughShare(done, total) { return total ? Math.round(100 * done / total) + '%' : '-'; }
function lughBar(done, total) {
  const bar = el('progress', { max: String(Math.max(1, total)), value: String(done), 'aria-label': done + ' of ' + total });
  return bar;
}
function lughNewId() { let s = ''; for (let i = 0; i < 16; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]; return s; }

function renderLugh() {
  const parts = [el('h1', {}, 'Lugh'), el('p', { class: 'lead' }, 'Your progress: mastery, quests, the star chart and more.')];
  if (!catalogue || !gameFiles) { parts.push(gameDataWaiting()); return parts; }
  if (!account) { parts.push(el('p', { role: 'status' }, 'No account loaded. Load your account in Muninn to see your progress.')); return parts; }
  if (lughMessage) parts.push(plainStatus(lughMessage));

  // Plan 22 (s48): pictures, a ring for the whole, and four sub-tabs.
  const pic = (id, size, label) => (typeof itemPicture === 'function' ? itemPicture(id, size, label) : null);
  const tabsOf = { mastery: [], quests: [], chart: [], more: [] };
  // ---------- Mastery ----------
  const m = PantheonProgress.mastery(catalogue, account);
  const recipes = gameFiles.ExportRecipes && typeof PantheonGoals !== 'undefined' ? PantheonGoals.recipeIndex(gameFiles.ExportRecipes.ExportRecipes || []) : null;
  const canBeGoal = id => !!(recipes && recipes.byResult.has(PantheonGoals.plainId(id)));
  const setGoal = async item => {
    try { await postJson('/api/goals/save', { id: lughNewId(), item: PantheonGoals.plainId(item.id), count: 1 }); lughMessage = item.name + ' is now a goal in Ganesha.'; if (typeof ganeshaGoals !== 'undefined') ganeshaGoals = null; }
    catch (e) { lughMessage = plainProblem('Couldn\'t save the goal.', e); }
    lughRedraw();
  };
  const table = el('table', { class: 'data' }, el('tr', {}, el('th', {}, 'Kind'), el('th', {}, 'Mastered'), el('th', {}, ''), el('th', {}, 'Owned, still levelling'), el('th', {}, 'Not owned yet'), el('th', {}, '')));
  const details = [];
  for (const k of m.kinds) {
    const open = !!lughOpen[k.name];
    table.append(el('tr', {}, el('td', {}, k.name), el('td', {}, k.mastered + ' of ' + k.total + ' (' + lughShare(k.mastered, k.total) + ')'), el('td', {}, lughBar(k.mastered, k.total)),
      el('td', {}, String(k.levelling.length)), el('td', {}, String(k.unowned.length)),
      el('td', {}, el('button', { class: 'btn btn-quiet', type: 'button', 'aria-expanded': String(open), 'aria-label': (open ? 'Hide' : 'Show') + ' what is left for ' + k.name, onclick: () => { lughOpen[k.name] = !open; lughRedraw(); } }, open ? 'Hide' : 'Show what is left'))));
    if (open) {
      const mr = account.summary && account.summary.mr != null ? Number(account.summary.mr) : null;
      details.push(el('section', { class: 'section' }, el('h3', {}, k.name + ': what is left'),
        // Plan 22 (s48): what is left as pictures: what you own and are still levelling as chips, what you do not
        // own yet as tiles (the first 300), each with what it asks for and a way to make it a goal.
        k.levelling.length ? el('div', {}, el('p', {}, el('b', {}, 'Owned, still levelling:')), el('div', { class: 'need-chips', role: 'list' }, ...k.levelling.map(i => el('span', { class: 'need-chip', role: 'listitem' }, pic(i.id, 's', ''), i.name + ' · rank ' + i.rank + ' of ' + i.max))))
          : el('p', { class: 'dim' }, 'Nothing you own is waiting to be levelled.'),
        k.unowned.length ? el('div', {}, el('p', {}, el('b', {}, 'Not owned yet' + (k.unowned.length > 300 ? ' (the first 300 of ' + k.unowned.length + ')' : '') + ':')), el('div', { class: 'ars-grid', role: 'list' }, ...k.unowned.slice(0, 300).map(i => el('div', { class: 'ars-tile ars-new', role: 'listitem' },
          pic(i.id, 'm', ''), el('div', { class: 'ars-name' }, i.name),
          i.masteryReq ? el('div', { class: 'ars-meta dim' }, 'Needs Mastery Rank ' + i.masteryReq + (mr != null && mr < i.masteryReq ? ' (you are ' + mr + ')' : '')) : null,
          i.rank ? el('div', { class: 'ars-meta dim' }, 'Levelled to rank ' + i.rank + ' before') : null,
          canBeGoal(i.id) ? el('button', { class: 'btn btn-quiet', type: 'button', 'aria-label': 'Set ' + i.name + ' as a goal', onclick: () => setGoal(i) }, 'Set as a goal') : el('span', { class: 'dim ars-meta' }, 'No Foundry recipe')))))
          : el('p', { class: 'dim' }, 'Nothing is left to get.')));
    }
  }
  tabsOf.mastery.push(el('section', { class: 'section' }, el('h2', {}, 'Mastery'),
    el('div', { class: 'ring-row' }, typeof PantheonCharts !== 'undefined' ? PantheonCharts.scoreRing(m.mastered, m.total, { label: 'things mastered', size: 96, digits: 0 }) : null,
      el('p', {}, 'Mastery Rank ' + (account.summary && account.summary.mr != null ? account.summary.mr : '?') + '. ' + m.mastered + ' of about ' + m.total + ' things mastered (' + lughShare(m.mastered, m.total) + ').')),
    el('div', { class: 'table-wrap' }, table), ...details,
    plainDetails('lugh.mastery', 'How we worked it out', el('p', { class: 'dim' }, 'A thing counts as mastered once its mastery XP reaches its top rank, whether or not you still own it. The totals come from the game data and are about right: a few entries there are parts or variants the game does not count.'))));

  // ---------- Quests ----------
  const q = PantheonProgress.quests((gameFiles.ExportKeys && gameFiles.ExportKeys.ExportKeys) || [], account);
  if (q.total) {
    const left = q.list.filter(x => x.state !== 'done');
    tabsOf.quests.push(el('section', { class: 'section' }, el('h2', {}, 'Quests'),
      el('p', {}, q.done + ' of ' + q.total + ' quests finished (' + lughShare(q.done, q.total) + '). ', lughBar(q.done, q.total)),
      left.length ? el('p', {}, el('b', {}, 'Not finished: '), left.map(x => x.name + (x.state === 'started' ? ' (started)' : '')).join(', ') + '.') : el('p', { class: 'dim' }, 'Every quest in the game data is finished.')));
  }

  // ---------- Star chart ----------
  const s = PantheonProgress.starChart((gameFiles.ExportRegions && gameFiles.ExportRegions.ExportRegions) || [], account);
  if (s.total) {
    const t = el('table', { class: 'data no-names' }, el('tr', {}, el('th', {}, 'Planet'), el('th', {}, 'Nodes done'), el('th', {}, 'Steel Path'), el('th', {}, 'Still to do')));
    for (const p of s.planets) t.append(el('tr', {}, el('td', {}, p.name), el('td', {}, p.done + ' of ' + p.total), el('td', {}, p.steel + ' of ' + p.total), el('td', { class: 'dim' }, p.left.slice(0, 12).join(', ') + (p.left.length > 12 ? ' and ' + (p.left.length - 12) + ' more' : ''))));
    tabsOf.chart.push(el('section', { class: 'section' }, el('h2', {}, 'Star chart'),
      el('p', {}, s.done + ' of ' + s.total + ' nodes done (' + lughShare(s.done, s.total) + '); ' + s.steel + ' on the Steel Path (' + lughShare(s.steel, s.total) + ').'),
      el('div', { class: 'table-wrap' }, t)));
  }

  // ---------- Syndicates, intrinsics, focus ----------
  const sum = account.summary || {};
  if ((sum.standing || []).length) {
    const t = el('table', { class: 'data' }, el('tr', {}, el('th', {}, 'Syndicate'), el('th', {}, 'Rank'), el('th', {}, 'Standing')));
    for (const a of sum.standing) t.append(el('tr', {}, el('td', {}, typeof syndicateBadge === 'function' ? syndicateBadge(a.name, 's') : null, typeof syndicateBadge === 'function' ? null : a.name), el('td', {}, a.rank == null ? '-' : String(a.rank)), el('td', {}, lughNumber(a.standing))));
    tabsOf.more.push(el('section', { class: 'section' }, el('h2', {}, 'Syndicates'), el('div', { class: 'table-wrap' }, t),
      el('p', {}, el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => show('ebisu') }, 'Standing, limits and trade-ins in Ebisu'))));
  }
  const small = [];
  if ((sum.intrinsics || []).length) small.push(el('p', {}, el('b', {}, 'Intrinsics: '), sum.intrinsics.map(i => i.name + ' ' + i.rank).join(', ') + '.'));
  if (sum.focus && (sum.focus.points || []).length) small.push(el('p', {}, el('b', {}, 'Focus: '), sum.focus.points.map(f => f.school + ' ' + lughNumber(f.points)).join(', ') + (sum.focus.active ? '. Active school: ' + sum.focus.active : '') + '.'));
  if (sum.helminth) small.push(el('p', {}, el('b', {}, 'Helminth: '), (sum.helminth.subsumed || []).length + ' Warframes subsumed.'));
  if (small.length) tabsOf.more.push(el('section', { class: 'section' }, el('h2', {}, 'Other progress'), ...small));
  const none = text => [el('p', { class: 'dim' }, text)];
  const list = [
    { id: 'mastery', label: 'Mastery', draw: () => tabsOf.mastery },
    { id: 'quests', label: 'Quests', count: q.total ? q.total - q.done : null, draw: () => (tabsOf.quests.length ? tabsOf.quests : none('The game data lists no quests.')) },
    { id: 'chart', label: 'Star chart', draw: () => (tabsOf.chart.length ? tabsOf.chart : none('The game data lists no star chart.')) },
    { id: 'more', label: 'Syndicates and more', draw: () => (tabsOf.more.length ? tabsOf.more : none('Your account shows no syndicate standing, intrinsics or focus yet.')) }];
  if (typeof subTabs === 'function') parts.push(subTabs('lugh', list));
  else for (const t of list) parts.push(...t.draw());
  return parts;
}
