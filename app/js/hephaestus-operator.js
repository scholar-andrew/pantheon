// Hephaestus's Operator and Amp tab (session s52, the large gaps): put an Amp together from a prism and a scaffold,
// see each attack's numbers, and choose the two Amp arcanes and the two Operator arcanes to read what they do.
// The working out is PantheonAmp (app/js/engine/amp.js) over the wiki's Amp table (wiki.abilities.amps) and arcane
// table (wiki.abilities.operatorArcanes). A first version: no braces (not in the table), arcanes and Focus in words
// only, no enemy. The choice is kept by the helper (s53; see benchesLoad below), with a copy in this browser.
'use strict';

const OPERATOR_KEY = 'pantheon.operator';
const operatorForge = (() => {
  const blank = { prism: '', scaffold: '', whole: '', brace: '', ampArcanes: ['', ''], opArcanes: ['', ''], from: '', wrap: null, wikiAsked: false };
  try { const kept = JSON.parse(localStorage.getItem(OPERATOR_KEY) || 'null'); if (kept && typeof kept === 'object') for (const k of ['prism', 'scaffold', 'whole', 'brace']) if (typeof kept[k] === 'string') blank[k] = kept[k].slice(0, 60);
    if (kept && Array.isArray(kept.ampArcanes)) blank.ampArcanes = [0, 1].map(i => String(kept.ampArcanes[i] || '').slice(0, 60)); if (kept && Array.isArray(kept.opArcanes)) blank.opArcanes = [0, 1].map(i => String(kept.opArcanes[i] || '').slice(0, 60)); } catch (e) { /* a fresh bench */ }
  return blank;
})();
// (s53, audit N10) Both this tab and the Railjack tab are kept by the helper (/api/benches: benches.json in the
// config folder), so they survive the browser's site data being cleared and follow Pantheon into its own window.
// The browser's copy stays as the quick first paint; the helper's copy wins when it has one, and a browser copy
// from before this is handed to the helper once.
let benchesAsked = null;
function benchesLoad() { if (!benchesAsked) benchesAsked = api('/api/benches').then(r => (r && r.benches) || {}).catch(() => ({})); return benchesAsked; }
function benchKeep(bench, value) { try { postJson('/api/benches/save', { bench, value }).catch(() => {}); } catch (e) { /* no helper: the browser's copy is all there is */ } }
function operatorForgeValue() { const s = operatorForge; return { prism: s.prism, scaffold: s.scaffold, whole: s.whole, brace: s.brace, ampArcanes: s.ampArcanes, opArcanes: s.opArcanes }; }
function operatorForgePicked() { const s = operatorForge; return !!(s.prism || s.scaffold || s.whole || s.ampArcanes.some(Boolean) || s.opArcanes.some(Boolean)); }
function operatorForgeKeep() { operatorForge.touched = true; try { localStorage.setItem(OPERATOR_KEY, JSON.stringify(operatorForgeValue())); } catch (e) { /* this visit only */ } benchKeep('operator', operatorForgeValue()); }
function operatorForgeFromHelper() {
  if (operatorForge.helperAsked) return;
  operatorForge.helperAsked = true;
  benchesLoad().then(b => {
    const k = b && b.operator, s = operatorForge;
    if (!k) { if (operatorForgePicked()) benchKeep('operator', operatorForgeValue()); return; }
    if (s.touched) return;   // changed while the answer was on its way: what the player just set stays
    for (const f of ['prism', 'scaffold', 'whole', 'brace']) s[f] = typeof k[f] === 'string' ? k[f].slice(0, 60) : '';
    for (const f of ['ampArcanes', 'opArcanes']) s[f] = [0, 1].map(i => String((Array.isArray(k[f]) && k[f][i]) || '').slice(0, 60));
    try { localStorage.setItem(OPERATOR_KEY, JSON.stringify(operatorForgeValue())); } catch (e) { /* this visit only */ }
    operatorForgeRedraw();
  });
}
function operatorForgeRedraw() { if (operatorForge.wrap && operatorForge.wrap.isConnected) operatorForge.wrap.replaceWith(renderOperatorForge()); }
function operatorForgeClear() { Object.assign(operatorForge, { prism: '', scaffold: '', whole: '', brace: '', ampArcanes: ['', ''], opArcanes: ['', ''], from: '' }); operatorForgeKeep(); operatorForgeRedraw(); }

function renderOperatorForge() {
  const S = operatorForge, A = typeof PantheonAmp !== 'undefined' ? PantheonAmp : null, parts = [];
  operatorForgeFromHelper();
  const wrap = kids => { S.wrap = el('section', { class: 'section comp-forge' }, el('h2', {}, 'Operator and Amp'), ...kids.filter(Boolean)); return S.wrap; };
  if (typeof wiki === 'undefined' || !wiki) { if (!S.wikiAsked && typeof loadWiki === 'function') { S.wikiAsked = true; loadWiki().then(operatorForgeRedraw); } return wrap([el('p', { class: 'dim' }, 'Reading the tables…')]); }
  const amps = wiki.abilities && wiki.abilities.amps, arcTable = wiki.abilities && wiki.abilities.operatorArcanes;
  if (!A || !amps || !Object.keys(amps).length) return wrap([el('p', { class: 'dim' }, 'The Amp table is not loaded.')]);
  const names = A.parts(amps), num = n => Math.round(n).toLocaleString('en-US');
  const set = change => { Object.assign(S, change); operatorForgeKeep(); operatorForgeRedraw(); };
  const sel = (label, list, value, onPick, none) => { const b = el('select', { class: 'field', 'aria-label': label }, el('option', { value: '' }, none), ...list.map(n => el('option', { value: n }, n))); b.value = list.includes(value) ? value : ''; b.addEventListener('change', () => onPick(b.value)); return b; };
  parts.push(el('div', { class: 'row-actions' },
    sel('Prism', names.prisms, S.prism, v => set({ prism: v, whole: '', from: '' }), '— prism (main fire) —'),
    sel('Scaffold', names.scaffolds, S.scaffold, v => set({ scaffold: v, whole: '', from: '' }), '— scaffold (alt fire) —'),
    (() => { const list = A.braces(), b = el('select', { class: 'field', 'aria-label': 'Brace' }, el('option', { value: '' }, '— brace —'), ...list.map(x => el('option', { value: x.name }, x.name + ' (' + x.words + ')')));
      b.value = list.some(x => x.name === S.brace) ? S.brace : ''; b.addEventListener('change', () => set({ brace: b.value, whole: '', from: '' })); return b; })(),
    names.whole.length ? sel('A whole Amp', names.whole, S.whole, v => set({ whole: v, prism: v ? '' : S.prism, scaffold: v ? '' : S.scaffold, from: '' }), '— or a whole Amp —') : null,
    typeof clearSelection === 'function' ? clearSelection('heph-operator') : null));
  // Your own Amps (the account's list), each by its parts.
  const mine = ((account && account.arsenal) || []).filter(a => a.source === 'OperatorAmps');
  if (mine.length) parts.push(el('div', { class: 'row-actions' }, el('span', { class: 'dim' }, 'Your Amps:'), ...mine.slice(0, 12).map(a => {
    const got = A.fromOwned(amps, a.parts || [], a.name), label = (a.customName ? '"' + a.customName + '" ' : '') + (got.whole || [got.prism, got.scaffold].filter(Boolean).map(x => x.replace(/ (Prism|Scaffold)$/, '')).join(' + ') || a.name);
    return el('button', { class: 'btn btn-quiet', type: 'button', 'data-own-amp': a.id || a.type, onclick: () => set({ prism: got.prism, scaffold: got.scaffold, whole: got.whole, brace: got.brace, from: 'Your Amp' + (a.customName ? ' "' + a.customName + '"' : '') + (got.brace ? ', with the ' + got.brace + '.' : '.') }) }, label);
  })));
  if (S.from) parts.push(el('p', { class: 'dim' }, S.from));
  const b = A.build(amps, S);
  if (!b.main && !b.alt) { parts.push(el('p', { class: 'dim' }, 'Pick a prism, a scaffold or a whole Amp to see its numbers.')); }
  else {
    const card = (a, of) => el('div', { class: 'card' }, el('h2', {}, of + ': ' + a.name), el('div', { class: 'value' }, num(a.dps) + ' a second'),
      el('div', { class: 'note' }, a.types.map(t => num(t.value) + ' ' + t.type).join(', ') + (a.multishot > 1 ? ' × ' + a.multishot + ' at once' : '') + ' · critical ' + Math.round(a.critChance * 100) + '% at ' + a.critMultiplier + '× · status ' + Math.round(a.statusChance * 100) + '% · '
        + (Math.round(a.fireRate * 100) / 100) + ' a second · about ' + num(a.average) + ' a hit with critical hits counted' + (a.area ? ' · an explosion' : '')));
    const cards = [].concat(b.main ? b.main.attacks.map(a => card(a, b.whole ? b.main.name : 'Main fire')) : [], b.alt ? b.alt.attacks.map(a => card(a, 'Alt fire')) : []);
    parts.push(el('div', { class: 'comp-cards', 'data-amp-cards': String(cards.length) }, ...cards));
    const e = b.main || b.alt;
    if (e && e.energy != null) parts.push(el('p', { class: 'dim' }, 'Amp energy ' + num(e.energy) + (e.rechargeRate != null ? ', coming back at ' + num(e.rechargeRate) + ' a second' : '') + (e.rechargeDelay != null ? ' after ' + e.rechargeDelay + ' s without firing' : '') + '.' + (b.brace ? ' The ' + b.brace + ' is counted in these.' : '')));
  }
  // The arcanes: two on the Amp, two on the Operator. Their words at the top rank.
  const arcBox = (kind, key, title) => {
    const list = A.arcanes(arcTable, kind);
    if (!list.length) return null;
    const rows = [0, 1].map(i => {
      const cur = list.find(x => x.name === S[key][i]) || null;
      const pick = sel(title + ' arcane ' + (i + 1), list.map(x => x.name).filter(n => n === S[key][i] || !S[key].includes(n)), S[key][i], v => set({ [key]: S[key].map((x, j) => (j === i ? v : x)) }), '— ' + title.toLowerCase() + ' arcane ' + (i + 1) + ' —');
      return el('div', { class: 'lo-own-row' }, pick, cur ? el('span', { class: 'dim' }, (cur.maxRank != null ? 'At rank ' + cur.maxRank + ': ' : '') + cur.description) : null);
    });
    return el('div', {}, el('h3', {}, title + ' arcanes'), ...rows);
  };
  parts.push(arcBox('Amp', 'ampArcanes', 'Amp'), arcBox('Operator', 'opArcanes', 'Operator'));
  parts.push(plainDetails('operator.how', 'How we worked it out',
    el('p', { class: 'dim' }, 'Each card is one attack of the part, as the WARFRAME Wiki lists it: its damage, times how many it fires at once, times one plus critical chance times (critical multiplier less one), times its fire rate. That is damage a second while it fires, against nothing in particular.'),
    el('p', { class: 'dim' }, 'The brace is counted: its energy and recharge on the Amp, and its critical and status chance on the attacks that are not an explosion, as the game lists them. Not counted: the arcanes you pick here (shown in their own words), Focus (Void Strike and the rest), the enemy\'s health and resistances, and the Amp running out of energy. An Amp takes no mods.'),
    el('p', { class: 'dim' }, 'The Operator has no numbers here: the game data lists none. Your picks are kept with your saved builds.')));
  return wrap(parts);
}
if (typeof clearPlace === 'function') clearPlace({
  id: 'heph-operator', page: 'hephaestus', label: 'Hephaestus: the Amp and arcanes on the Operator tab',
  picked: () => operatorForgePicked(),
  clear: operatorForgeClear,
  pick: async () => { if (typeof loadWiki === 'function') await loadWiki(); const n = PantheonAmp.parts((wiki.abilities || {}).amps || {}); operatorForge.prism = n.prisms[0] || ''; operatorForge.scaffold = n.scaffolds[0] || ''; operatorForge.touched = true; forgeOpenTab = 'operator'; const main = document.getElementById('main'); main.dataset.view = ''; show('hephaestus'); }
});
