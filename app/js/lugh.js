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
  // (Redesign, s57) Mastery as pictures: a hero with the rank large and a ring of the share mastered, the three
  // counts as figures, and a card per kind with its share large and one bar of mastered, levelling and not owned.
  // The table stays under a box.
  const C = typeof PantheonCharts !== 'undefined' ? PantheonCharts : null;
  const levellingAll = m.kinds.reduce((n, k) => n + k.levelling.length, 0), unownedAll = m.kinds.reduce((n, k) => n + k.unowned.length, 0);
  const kindCards = el('div', { class: 'cov-cards' }, ...m.kinds.map(k => {
    const open = !!lughOpen[k.name], w = v => (k.total ? v / k.total * 100 : 0).toFixed(1) + '%';
    return el('section', { class: 'figure cov-card' + (open ? ' lugh-open' : '') },
      el('div', { class: 'figure-name' }, k.name),
      el('div', { class: 'hero-num' }, el('b', {}, lughShare(k.mastered, k.total)), el('span', {}, k.mastered + ' of ' + k.total + ' mastered')),
      el('div', { class: 'lugh-meter', role: 'img', 'aria-label': k.mastered + ' mastered, ' + k.levelling.length + ' levelling, ' + k.unowned.length + ' not owned, of ' + k.total },
        el('i', { class: 'lugh-done', style: 'width:' + w(k.mastered) }), el('i', { class: 'lugh-lev', style: 'width:' + w(k.levelling.length) })),
      el('div', { class: 'figure-note' }, k.levelling.length + ' levelling · ' + k.unowned.length + ' not owned'),
      k.levelling.length + k.unowned.length ? el('button', { class: 'btn btn-quiet', type: 'button', 'aria-expanded': String(open), 'aria-label': (open ? 'Hide' : 'Show') + ' what is left for ' + k.name, onclick: () => { lughOpen[k.name] = !open; lughRedraw(); } }, open ? 'Hide' : 'Show what is left') : null);
  }));
  const mrNow = account.summary && account.summary.mr != null ? account.summary.mr : '?';
  tabsOf.mastery.push(el('section', { class: 'section' }, el('h2', {}, 'Mastery'),
    el('div', { class: 'hero' }, el('section', { class: 'hero-card' }, el('div', { class: 'hero-kicker' }, 'Mastery Rank'),
      el('div', { class: 'ebisu-left' }, C ? C.scoreRing(m.mastered, m.total, { label: 'things mastered', size: 96, text: lughShare(m.mastered, m.total), colour: 'var(--ok)' }) : null,
        el('div', {}, el('div', { class: 'hero-num' }, el('b', {}, String(mrNow)), el('span', {}, 'Mastery Rank')),
          el('div', { class: 'hero-sub' }, m.mastered.toLocaleString() + ' of about ' + m.total.toLocaleString() + ' things mastered'))))),
    el('div', { class: 'figures section' },
      el('div', { class: 'figure' }, el('div', { class: 'figure-name' }, 'Mastered'), el('div', { class: 'figure-value' }, m.mastered.toLocaleString())),
      el('div', { class: 'figure' }, el('div', { class: 'figure-name' }, 'Owned, still levelling'), el('div', { class: 'figure-value' }, levellingAll.toLocaleString()), el('div', { class: 'figure-note' }, 'the quickest mastery: you have them')),
      el('div', { class: 'figure' }, el('div', { class: 'figure-name' }, 'Not owned yet'), el('div', { class: 'figure-value' }, unownedAll.toLocaleString()))),
    el('div', { class: 'lugh-key dim' }, el('i', { class: 'lugh-done' }), 'Mastered', el('i', { class: 'lugh-lev' }), 'Owned, levelling', el('i', {}), 'Not owned'),
    kindCards, ...details,
    plainDetails('lugh.masteryTable', 'As a table', el('div', { class: 'table-wrap' }, table)),
    plainDetails('lugh.mastery', 'How we worked it out', el('p', { class: 'dim' }, 'A thing counts as mastered once its mastery XP reaches its top rank, whether or not you still own it. The totals come from the game data and are about right: a few entries there are parts or variants the game does not count.'))));

  // ---------- Quests ----------
  const q = PantheonProgress.quests((gameFiles.ExportKeys && gameFiles.ExportKeys.ExportKeys) || [], account);
  if (q.total) {
    const left = q.list.filter(x => x.state !== 'done');
    // (Redesign, s57) A ring of the quests finished; the ones left as chips, the started ones first and marked.
    const started = left.filter(x => x.state === 'started'), notStarted = left.filter(x => x.state !== 'started');
    tabsOf.quests.push(el('section', { class: 'section' }, el('h2', {}, 'Quests'),
      el('div', { class: 'ebisu-left' }, typeof PantheonCharts !== 'undefined' ? PantheonCharts.scoreRing(q.done, q.total, { size: 84, text: lughShare(q.done, q.total), label: 'quests finished', colour: 'var(--ok)' }) : lughBar(q.done, q.total),
        el('div', {}, el('div', { class: 'hero-num' }, el('b', {}, String(q.done)), el('span', {}, 'of ' + q.total + ' quests finished')),
          left.length ? el('div', { class: 'hero-sub' }, started.length + ' started, ' + notStarted.length + ' not started') : null)),
      started.length ? el('div', {}, el('h3', {}, 'Started'), el('div', { class: 'world-chips' }, ...started.map(x => el('span', { class: 'world-task lugh-started' }, x.name)))) : null,
      notStarted.length ? el('div', {}, el('h3', {}, 'Not started'), el('div', { class: 'world-chips' }, ...notStarted.map(x => el('span', { class: 'world-task' }, x.name)))) : null,
      left.length ? null : el('p', { class: 'dim' }, 'Every quest in the game data is finished.')));
  }

  // ---------- Star chart ----------
  const s = PantheonProgress.starChart((gameFiles.ExportRegions && gameFiles.ExportRegions.ExportRegions) || [], account);
  if (s.total) {
    const t = el('table', { class: 'data no-names' }, el('tr', {}, el('th', {}, 'Planet'), el('th', {}, 'Nodes done'), el('th', {}, 'Steel Path'), el('th', {}, 'Still to do')));
    for (const p of s.planets) t.append(el('tr', {}, el('td', {}, p.name), el('td', {}, p.done + ' of ' + p.total), el('td', {}, p.steel + ' of ' + p.total), el('td', { class: 'dim' }, p.left.slice(0, 12).join(', ') + (p.left.length > 12 ? ' and ' + (p.left.length - 12) + ' more' : ''))));
    // (Redesign, s57) Two rings (the chart, the Steel Path) and a card per planet with both as bars; the table under a box.
    const C2 = typeof PantheonCharts !== 'undefined' ? PantheonCharts : null;
    const meter = (v, total, cls, label) => el('div', { class: 'cov-meter ' + cls, role: 'img', 'aria-label': label + ': ' + v + ' of ' + total }, el('i', { style: 'width:' + (total ? v / total * 100 : 0).toFixed(1) + '%' }));
    tabsOf.chart.push(el('section', { class: 'section' }, el('h2', {}, 'Star chart'),
      el('div', { class: 'hero' },
        el('section', { class: 'hero-card' }, el('div', { class: 'hero-kicker' }, 'Star chart'), el('div', { class: 'ebisu-left' }, C2 ? C2.scoreRing(s.done, s.total, { size: 84, text: lughShare(s.done, s.total), label: 'nodes done', colour: 'var(--ok)' }) : null,
          el('div', { class: 'hero-num' }, el('b', {}, String(s.done)), el('span', {}, 'of ' + s.total + ' nodes')))),
        el('section', { class: 'hero-card' }, el('div', { class: 'hero-kicker' }, 'Steel Path'), el('div', { class: 'ebisu-left' }, C2 ? C2.scoreRing(s.steel, s.total, { size: 84, text: lughShare(s.steel, s.total), label: 'nodes on the Steel Path', colour: 'var(--fail)' }) : null,
          el('div', { class: 'hero-num' }, el('b', {}, String(s.steel)), el('span', {}, 'of ' + s.total + ' nodes'))))),
      el('div', { class: 'cov-cards' }, ...s.planets.map(p => el('section', { class: 'figure cov-card' + (p.done === p.total && p.steel === p.total ? ' lugh-full' : '') },
        el('div', { class: 'figure-name' }, p.name),
        el('div', { class: 'lugh-row' }, el('span', {}, 'Nodes'), meter(p.done, p.total, '', 'Nodes done'), el('b', {}, p.done + '/' + p.total)),
        el('div', { class: 'lugh-row' }, el('span', {}, 'Steel Path'), meter(p.steel, p.total, 'lugh-steel', 'Steel Path'), el('b', {}, p.steel + '/' + p.total)),
        p.left.length ? el('div', { class: 'figure-note', title: p.left.join(', ') }, 'Left: ' + p.left.slice(0, 4).join(', ') + (p.left.length > 4 ? ' and ' + (p.left.length - 4) + ' more' : '')) : null))),
      plainDetails('lugh.chartTable', 'As a table, with every node still to do', el('div', { class: 'table-wrap' }, t))));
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
  // (Redesign, s57) Intrinsics as bars of rank out of 10, Focus as bars of points.
  const C3 = typeof PantheonCharts !== 'undefined' ? PantheonCharts : null;
  if ((sum.intrinsics || []).length) small.push(C3 ? el('div', {}, el('h3', {}, 'Intrinsics'), C3.bars(sum.intrinsics.map(i => ({ label: i.name, value: i.rank, text: 'rank ' + i.rank + ' of 10' })), { label: 'Intrinsics, rank of 10', max: 10 }))
    : el('p', {}, el('b', {}, 'Intrinsics: '), sum.intrinsics.map(i => i.name + ' ' + i.rank).join(', ') + '.'));
  if (sum.focus && (sum.focus.points || []).length) small.push(C3 ? el('div', {}, el('h3', {}, 'Focus'), C3.bars(sum.focus.points.map(f => ({ label: f.school + (f.school === sum.focus.active ? ' (active)' : ''), value: f.points, text: lughNumber(f.points) + ' points' })), { label: 'Focus points by school' }))
    : el('p', {}, el('b', {}, 'Focus: '), sum.focus.points.map(f => f.school + ' ' + lughNumber(f.points)).join(', ') + (sum.focus.active ? '. Active school: ' + sum.focus.active : '') + '.'));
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
