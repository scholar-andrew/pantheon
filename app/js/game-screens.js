// The game's Foundry and VOID RELICS / REFINEMENT screens as Muninn tabs (s57, Plan 36: seen in the running game on
// 2026-12-05; design notes pantheon-notes/design/foundry-in-game.md and relics-in-game.md). Pantheon only shows: it
// builds, claims and refines nothing, so the game's BUILD and REFINE are words, not buttons.
// Reads: PantheonFoundry and PantheonRelics (engine), the account (account), the game's files (gameFiles) and the
// catalogue (catalogueById, PantheonWatch.rowOf). Uses dom.js's el() and pictures.js's itemPicture().
'use strict';

const gameScreenState = { foundry: { tab: 'All', words: '', sort: 'name' }, relics: { era: 'All', words: '', sort: 'owned', selected: null, refinement: 'Intact' } };
function gameScreenRow(id) { try { return typeof catalogueById !== 'undefined' && catalogueById ? PantheonWatch.rowOf(catalogueById, id) : null; } catch (e) { return null; } }
function gameScreenPic(id, size, alt) { return typeof itemPicture === 'function' ? itemPicture(id, size || 's', alt || '') : el('span', {}, ''); }

// ---------- Foundry ----------
// A blueprint as the game's card: the picture with its OWNED and MASTERED marks, the name, what it takes (have/need,
// a tick when there is enough; the names show when the card is pointed at, with the item's description), and the bar:
// credits, build time, blueprints left or REUSABLE BLUEPRINT, then BUILD or NOT ENOUGH COMPONENTS (or the build's state).
// (s57, seen in the game while 100 X CIPHER was built) A card being built swaps what it takes for the build's bar: the
// seconds left above it, the percent under it, and the game's red ✕ (cancel) at its end; its bar then shows the rush
// price in platinum and RUSH. Done: "READY TO CLAIM" over a full bar, 100%, and CLAIM. A key already owned reads ITEM
// ALREADY OWNED. Pantheon cancels, rushes and claims nothing: these are words.
function foundryCard(c) {
  const now = Date.now(), busy = c.state === 'building' || c.state === 'claim';
  const right = { claim: 'CLAIM', building: 'RUSH', ready: 'BUILD', owned: 'ITEM ALREADY OWNED', short: 'NOT ENOUGH COMPONENTS' }[c.state];
  const share = c.state === 'claim' ? 1 : PantheonFoundry.progress(c, now);
  const left = Math.max(0, c.doneAt - now) / 1000;
  const leftText = left >= 3600 ? Math.floor(left / 3600) + 'h ' + Math.floor(left % 3600 / 60) + 'm' : left >= 60 ? Math.floor(left / 60) + 'm ' + Math.floor(left % 60) + 's' : Math.ceil(left) + 's';
  return el('div', { class: 'gsf-card gsf-st-' + c.state, role: 'listitem', tabindex: '0', 'aria-label': c.name + ': ' + right.toLowerCase() },
    el('div', { class: 'gsf-pic' }, gameScreenPic(c.result, 'm', c.plainName),
      c.owned ? el('span', { class: 'gsf-owned' }, '✓ ' + c.owned.toLocaleString() + ' OWNED') : null,
      c.mastered ? el('span', { class: 'gsf-mastered' }, 'MASTERED') : null),
    el('div', { class: 'gsf-body' },
      el('div', { class: 'gsf-name' }, c.name.toUpperCase()),
      c.description ? el('div', { class: 'gsf-desc' }, c.description) : null,
      busy ? el('div', { class: 'gsf-build', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(share * 100)), 'aria-label': c.plainName + ' building' },
        el('span', { class: 'gsf-build-top' }, c.state === 'claim' ? 'READY TO CLAIM' : leftText),
        el('span', { class: 'gsf-build-bar' }, el('i', { style: 'width:' + (share * 100).toFixed(1) + '%' })),
        c.state === 'building' ? el('span', { class: 'gsf-build-x', 'aria-hidden': 'true' }, '✕') : null,
        el('span', { class: 'gsf-build-pct' }, Math.floor(share * 100) + '%'))
        : el('div', { class: 'gsf-needs' }, ...c.needs.map(n => el('div', { class: 'gsf-need' + (n.ok ? ' ok' : ''), title: n.name },
          gameScreenPic(n.id, 's', n.name),
          el('span', { class: 'gsf-need-text' }, el('span', { class: 'gsf-need-name' }, n.name), el('span', {}, n.have.toLocaleString() + '/' + n.need.toLocaleString() + (n.ok ? ' ✓' : ''))))))),
    el('div', { class: 'gsf-bar' },
      ...(c.state === 'building' ? [el('span', { class: 'gsf-rush', title: 'Rush price in platinum' }, '◈ ' + c.rushPlat.toLocaleString())]
        : c.state === 'claim' ? [] : [el('span', { class: 'gsf-credits' }, '¤ ' + c.credits.toLocaleString()), el('span', { class: 'gsf-time' }, '◷ ' + c.time)]),
      c.reusable ? el('span', { class: 'gsf-reusable' }, '∞ REUSABLE BLUEPRINT') : el('span', { class: 'gsf-left' }, c.blueprints + ' BLUEPRINT' + (c.blueprints === 1 ? '' : 'S') + ' LEFT'),
      el('span', { class: 'gsf-state' }, right)));
}

// (s57) The game's menus move away from the pointer and lean as an immersion effect (measured: design/foundry-in-
// game.md). The owner asked for Pantheon's copies to stay still ("make all the moving/dynamic menus static"), so the
// game screens here do not move.

function foundryScreen(redraw) {
  if (!account || !gameFiles || !gameFiles.ExportRecipes) return el('p', { class: 'dim' }, 'The Foundry shows once your account and the game\'s data are loaded.');
  const s = gameScreenState.foundry;
  const all = PantheonFoundry.cards(gameFiles.ExportRecipes.ExportRecipes || [], account, { row: gameScreenRow, now: Date.now() });
  const list = el('div', { class: 'gsf-list', role: 'list', 'aria-label': 'Blueprints' });
  const draw = () => {
    const shown = PantheonFoundry.view(all, s);
    list.replaceChildren(...(shown.length ? shown.slice(0, 200).map(foundryCard) : [el('p', { class: 'gsf-none' }, 'Nothing here.')]));
  };
  // While something is being built the game puts one more tab first, IN PROGRESS (read in the game, s57).
  const busy = all.some(c => c.state === 'building' || c.state === 'claim');
  if (s.tab === 'Building' && !busy) s.tab = 'All';
  // (s57, seen tab by tab in the game) Each tab is the game's icon (cut from a capture: app/img/foundry/tabs); the open
  // one opens out to show its name ("∞ ALL", "READY TO BUILD"), the others name themselves when pointed at.
  const GSF_ICON = { All: 'all', Building: 'building', 'Ready to Build': 'ready', Warframe: 'warframe', Primary: 'primary', Secondary: 'secondary', Melee: 'melee',
    Archwing: 'archwing', Companion: 'companion', 'Landing Craft': 'landing', Appearance: 'appearance', Gear: 'gear', Keys: 'key', Modular: 'modular',
    Fishing: 'fishing', Mining: 'mining', Miscellaneous: 'misc' };
  const tabs = el('div', { class: 'gsf-tabs', role: 'tablist', 'aria-label': 'Kinds' }, ...['All'].concat(busy ? ['Building'] : [], PantheonFoundry.TABS).map(t => {
    const n = t === 'All' ? all.length : PantheonFoundry.view(all, { tab: t }).length, label = t === 'All' ? 'ALL' : t === 'Building' ? 'IN PROGRESS' : t.toUpperCase();
    const icon = '/img/foundry/tabs/' + GSF_ICON[t] + '.png';
    return el('button', { class: 'gsf-tab' + (s.tab === t ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(s.tab === t), 'aria-label': label + ', ' + n,
      disabled: n || t === 'All' ? null : '', title: label + ' (' + n + ')', onclick: () => { s.tab = t; redraw(); } },
      el('span', { class: 'gsf-tab-icon', 'aria-hidden': 'true', style: '-webkit-mask-image:url(' + icon + ');mask-image:url(' + icon + ')' }),
      s.tab === t ? el('span', { class: 'gsf-tab-name' }, label) : null);
  }));
  const search = el('input', { class: 'gsf-search', type: 'search', placeholder: 'SEARCH...', value: s.words, 'aria-label': 'Search blueprints' });
  search.addEventListener('input', () => { s.words = search.value; draw(); });
  const sort = el('select', { class: 'gsf-sort', 'aria-label': 'Sort by' }, ...[['name', 'NAME'], ['state', 'STATE'], ['type', 'TYPE'], ['unowned', 'UNOWNED']].map(([k, label]) => {
    const o = el('option', { value: k }, 'SORT BY: ' + label); if (k === s.sort) o.selected = true; return o; }));
  sort.addEventListener('change', () => { s.sort = sort.value; draw(); });
  draw();
  const building = all.filter(c => c.state === 'building' || c.state === 'claim');
  const inner = el('div', { class: 'gs-inner' },
    el('div', { class: 'gsf-title' }, 'FOUNDRY'), tabs,
    el('div', { class: 'gsf-tools' }, search, el('span', { class: 'gsf-hint' }, 'ⓘ ACQUIRE MATERIALS AND BUILD NEW ITEMS'), sort),
    list,
    el('div', { class: 'gsf-foot' }, all.length.toLocaleString() + ' blueprints · ' + building.length + ' building or ready to claim · ' + Number(account.summary.credits || 0).toLocaleString() + ' credits'));
  return el('div', { class: 'gs-foundry gs-frame no-names' }, inner);
}

// ---------- Void Relics ----------
// A relic's tile: "x12", its picture and name; the selected one is lit.
function relicTile(t, selected, pick) {
  return el('button', { class: 'gsr-tile gsr-' + t.refinement.toLowerCase() + (selected ? ' selected' : ''), type: 'button', 'aria-pressed': String(selected),
    'aria-label': t.name + ' ' + t.refinement + ', ' + t.count + ' owned', onclick: pick },
    el('span', { class: 'gsr-count' }, 'x' + t.count.toLocaleString()), gameScreenPic(t.id, 'm', t.name), el('span', { class: 'gsr-name' }, t.name),
    t.refinement !== 'Intact' ? el('span', { class: 'gsr-ref' }, t.refinement) : null);
}

function relicPanel(t, s, redraw) {
  if (!t) return el('div', { class: 'gsr-panel gsr-empty' }, el('div', { class: 'gsr-emblem', 'aria-hidden': 'true' }, '◈'), el('p', {}, 'ⓘ Select a Relic to view its rewards. ⓘ'));
  const base = gameScreenRow(t.id), owned = id => { const r = (account.resources || []).find(x => x.type === id) || (account.blueprints || []).find(x => x.type === id); return r ? r.count : 0; };
  const rewards = PantheonRelics.rewards(base, s.refinement, { row: gameScreenRow, owned });
  const traces = ((account.resources || []).find(x => /VoidTearDrop$/.test(x.type)) || { count: 0 }).count;
  const cap = PantheonRelics.traceCap(account.summary && account.summary.mr);
  const reward = r => el('div', { class: 'gsr-reward gsr-' + r.rarity.toLowerCase(), tabindex: '0',
    title: r.name + (r.owned ? ' · ' + r.owned + ' owned' : '') + (r.ducats ? ' · can be exchanged for ' + r.ducats + ' Ducats' : '') },
    r.owned ? el('span', { class: 'gsr-have' }, '✓ ' + r.owned.toLocaleString()) : null,
    gameScreenPic(r.id, 'm', r.name), el('span', { class: 'gsr-reward-name' }, (r.count > 1 ? r.count + ' x ' : '') + r.name),
    el('span', { class: 'gsr-chance' }, r.chance + '%'));
  return el('div', { class: 'gsr-panel' },
    el('div', { class: 'gsr-big' }, gameScreenPic(t.id, 'l', t.name)),
    el('div', { class: 'gsr-title' }, el('b', {}, t.name), ' - Possible Rewards'),
    el('div', { class: 'gsr-rewards' }, ...rewards.map(reward)),
    el('div', { class: 'gsr-refs', role: 'radiogroup', 'aria-label': 'Refinement' }, ...PantheonRelics.REFINEMENTS.map(r => el('button', {
      class: 'gsr-diamond' + (r === s.refinement ? ' on' : '') + (r === t.refinement ? ' current' : ''), type: 'button', role: 'radio', 'aria-checked': String(r === s.refinement),
      title: r + (PantheonRelics.TRACES[r] ? ' · ' + PantheonRelics.TRACES[r] + ' Void Traces' : '') + (r === t.refinement ? ' (this relic)' : ''),
      onclick: () => { s.refinement = r; redraw(); } }, el('span', {}, r.charAt(0))))),
    el('div', { class: 'gsr-traces' }, 'Void Traces ' + traces.toLocaleString() + ' / ' + cap.toLocaleString()),
    el('div', { class: 'gsr-refine' }, s.refinement === 'Intact' ? 'CHANCES AS INTACT' : 'REFINE "' + s.refinement.toUpperCase() + '" (' + PantheonRelics.TRACES[s.refinement] + ' Void Traces, in the game)'));
}

function relicScreen(redraw) {
  if (!account || typeof catalogueById === 'undefined' || !catalogueById) return el('p', { class: 'dim' }, 'Void Relics show once your account and the game\'s data are loaded.');
  const s = gameScreenState.relics;
  const relicIds = []; for (const [id, r] of catalogueById) if (r && r.category === 'Relic') relicIds.push(id);
  const r = PantheonRelics.tiles(account, { row: gameScreenRow, relicIds });
  const selected = r.tiles.find(t => t.id === s.selected) || null;
  const grid = el('div', { class: 'gsr-grid', role: 'list', 'aria-label': 'Relics' });
  const draw = () => {
    const shown = PantheonRelics.view(r.tiles, s);
    grid.replaceChildren(...(shown.length ? shown.slice(0, 300).map(t => relicTile(t, t.id === s.selected, () => { s.selected = t.id; s.refinement = t.refinement; redraw(); })) : [el('p', { class: 'gsr-none' }, 'No relics here.')]));
  };
  // (s57, seen in the game) The era filters are the game's icons (app/img/relics/eras), the label over them names the
  // open one ("LITH ERA", "REQUIEM"), or the one pointed at, and the counts follow it.
  const eraName = e => e === 'All' ? 'ALL' : e === 'Requiem' ? 'REQUIEM' : e.toUpperCase() + ' ERA';
  const eraLabel = el('div', { class: 'gsr-era-label' }, eraName(s.era));
  const eras = el('div', { class: 'gsr-eras', role: 'tablist', 'aria-label': 'Eras' }, ...['All'].concat(PantheonRelics.ERAS).map(e => {
    const icon = '/img/relics/eras/' + e.toLowerCase() + '.png';
    const b = el('button', { class: 'gsr-era', type: 'button', role: 'tab', 'aria-selected': String(s.era === e), 'aria-label': eraName(e), title: eraName(e), onclick: () => { s.era = e; redraw(); } },
      el('span', { class: 'gsr-era-icon', 'aria-hidden': 'true', style: '-webkit-mask-image:url(' + icon + ');mask-image:url(' + icon + ')' }));
    b.addEventListener('mouseenter', () => { eraLabel.textContent = eraName(e); });
    b.addEventListener('mouseleave', () => { eraLabel.textContent = eraName(s.era); });
    return b;
  }));
  const counts = s.era !== 'All' && r.byEra && r.byEra[s.era] ? r.byEra[s.era] : r;
  const search = el('input', { class: 'gsr-search', type: 'search', placeholder: 'SEARCH...', value: s.words, 'aria-label': 'Search relics' });
  search.addEventListener('input', () => { s.words = search.value; draw(); });
  const sort = el('select', { class: 'gsr-sort', 'aria-label': 'Sort by' }, ...[['owned', 'OWNED'], ['name', 'NAME'], ['refinement', 'REFINEMENT']].map(([k, label]) => {
    const o = el('option', { value: k }, label); if (k === s.sort) o.selected = true; return o; }));
  sort.addEventListener('change', () => { s.sort = sort.value; draw(); });
  draw();
  const inner = el('div', { class: 'gs-inner gs-relics' },
    el('div', { class: 'gsr-head' }, el('span', { class: 'gsr-h1' }, 'VOID RELICS'), el('span', { class: 'gsr-h2' }, '/REFINEMENT')),
    el('div', { class: 'gsr-left' },
      eraLabel, eras,
      el('div', { class: 'gsr-tools' },
        el('span', { class: 'gsr-collected' }, 'COLLECTED ', el('b', {}, counts.collected + '/' + counts.total), '  RADIANT ', el('b', {}, counts.radiant + '/' + counts.total)),
        sort, search),
      grid),
    relicPanel(selected, s, redraw));
  return el('div', { class: 'gs-relics-frame gs-frame no-names' }, inner);
}

