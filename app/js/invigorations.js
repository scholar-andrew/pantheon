// "Next invigorations" under Muninn's Helminth section (session s47; the owner's request and his yes to the lookup).
// The offers the account shows, browse.wf's prediction of the ones after them, and how far to trust it: what the
// page says is worked out by PantheonInvigorations.judge (app/js/engine/invigorations.js) from the helper's record
// of every week's real offers beside every prediction (/api/invigorations; helper/Pantheon.Invigorations.psm1).
// Asking browse.wf sends the player's in-game name and the three Warframes offered before to its server, so it is
// off until switched on here, and says so. Uses main.js's api(), userSettings, account, catalogue and dom.js's el().
'use strict';

const invigorationUi = { state: null, forKey: '', forSig: '', loading: false, asking: false, problem: '', suits: null, suitsFor: null };

function invigorationFacts(h) { return { week: h && h.invigorationWeek != null ? h.invigorationWeek : null, offers: (h && h.invigorationOfferTypes) || [] }; }
function invigorationRedraw() { if (typeof current !== 'undefined' && current === 'muninn' && typeof show === 'function') show('muninn'); }
// A Warframe's name from its base id in the game data (the same rule as the account reader: the plain one, not the Prime).
function invigorationSuitName(id) {
  if (typeof catalogue === 'undefined' || !catalogue) return '';
  if (invigorationUi.suitsFor !== catalogue) {
    invigorationUi.suits = new Map(); invigorationUi.suitsFor = catalogue;
    for (const row of catalogue) { const e = row.entry || {}; if (row.category === 'Warframe' && e.parentName && (!invigorationUi.suits.has(e.parentName) || !/Prime$/.test(row.name))) invigorationUi.suits.set(e.parentName, row.name); }
  }
  return invigorationUi.suits.get(id) || '';
}
async function invigorationCall(path, h) {
  const f = invigorationFacts(h), key = userSettings && userSettings.account;
  if (!key) return null;
  return api(path, { method: 'POST', headers: { 'X-Pantheon-Token': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ key, week: f.week, offers: f.offers }) });
}
async function invigorationLoad(h) {
  invigorationUi.loading = true;
  try { invigorationUi.state = await invigorationCall('/api/invigorations', h); invigorationUi.problem = ''; } catch (e) { invigorationUi.state = null; invigorationUi.problem = 'Pantheon\'s helper did not answer.'; }
  invigorationUi.loading = false;
  invigorationRedraw();
}
async function invigorationAsk(h) {
  if (invigorationUi.asking) return;
  invigorationUi.asking = true; invigorationRedraw();
  try {
    const answer = await invigorationCall('/api/invigorations/lookup', h);
    if (answer) { invigorationUi.state = answer; invigorationUi.problem = answer.problem || ''; }
  } catch (e) { invigorationUi.problem = 'Pantheon\'s helper did not answer.'; }
  invigorationUi.asking = false;
  invigorationRedraw();
}
async function invigorationSet(changes, h) {
  try {
    const answer = await api('/api/settings', { method: 'POST', headers: { 'X-Pantheon-Token': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(changes) });
    if (answer && answer.settings) userSettings = answer.settings;
    invigorationUi.problem = '';
  } catch (e) { invigorationUi.problem = 'That name can\'t be used: 4 to 24 letters, digits, dots, underscores or dashes.'; }
  invigorationUi.forSig = '';
  await invigorationLoad(h);
}

function invigorationPanel(h) {
  const out = [el('h2', {}, 'Next invigorations')];
  if (typeof PantheonInvigorations === 'undefined') return el('section', { class: 'section' }, ...out);
  const key = userSettings && userSettings.account, f = invigorationFacts(h);
  const sig = key + '|' + f.week + '|' + f.offers.join(',') + '|' + (userSettings ? userSettings.invigorationLookup + '|' + userSettings.invigorationName : '');
  if (key && (invigorationUi.forSig !== sig) && !invigorationUi.loading) { invigorationUi.forSig = sig; invigorationLoad(h); }
  const st = invigorationUi.state;
  if (!key || !st || !st.ok) {
    out.push(el('p', { class: 'dim' }, !key ? 'Import an account first.' : invigorationUi.problem || 'Reading…'));
    return el('section', { class: 'section' }, ...out);
  }
  const j = PantheonInvigorations.judge(st, { suitName: invigorationSuitName, buffName: id => { const v = PantheonAccount.invigorationOf(id); return v && v.known ? v.name : ''; } });
  const weekStart = w => new Date(1391990400000 + w * 604800000).toLocaleDateString(undefined, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });

  out.push(el('p', {}, el('strong', {}, 'Your account shows: '), j.now.offers.length ? j.now.offers.map(x => x.name).join(', ') + (j.now.weeksOld === 0 ? ' (this week\'s)' : j.now.weeksOld === 1 ? ' (last week\'s: this week\'s load when you open the Helminth\'s Invigorations)' : ' (' + j.now.weeksOld + ' weeks old)') : 'no offers yet'));
  for (const w of j.warnings) out.push(el('p', { class: 'inv-warning', role: 'alert' }, el('b', {}, 'Check this. '), w));

  if (j.prediction) {
    const t = el('table', { class: 'data' }, el('tr', {}, el('th', {}, 'Warframe'), el('th', {}, 'Offense'), el('th', {}, 'Utility')));
    for (const x of j.prediction.suits) t.append(el('tr', {}, el('td', {}, x.name), el('td', {}, x.offensive), el('td', {}, x.utility)));
    out.push(el('p', {}, el('strong', {}, 'Predicted for ' + j.target.when + ' (from ' + weekStart(j.target.week) + '): ')), el('div', { class: 'table-wrap' }, t),
      el('p', { class: 'inv-trust inv-trust-' + j.trust }, j.trustText),
      el('p', { class: 'dim' }, 'A prediction by browse.wf, not from the game. Asked ' + (j.prediction.askedAt ? formatLocal(j.prediction.askedAt) : 'earlier') + '.'));
  } else if (j.target) {
    out.push(el('p', { class: 'dim' }, 'No prediction for ' + j.target.when + ' yet.'));
  }
  if (j.record.checked) {
    out.push(plainDetails('muninn.invigorationRecord', 'Earlier predictions against the game (' + j.record.right + ' of ' + j.record.checked + ' right)',
      el('ul', {}, ...j.record.rows.slice(-12).reverse().map(r => el('li', {}, 'Week of ' + weekStart(r.week) + ': ' + (r.right ? 'right' : 'wrong') + ' · said ' + r.predicted.map(id => invigorationSuitName(id) || id.split('/').pop()).join(', ') + (r.right ? '' : ' · the game offered ' + r.actual.map(id => invigorationSuitName(id) || id.split('/').pop()).join(', '))))) ));
  }

  // The switch, the name and the button. Nothing is sent until the switch is on and the button is pressed.
  const on = st.setting === 'on';
  const toggle = el('button', { class: 'btn ' + (on ? 'btn-main' : 'btn-secondary'), type: 'button', 'aria-pressed': String(on), onclick: () => invigorationSet({ invigorationLookup: on ? 'off' : 'on' }, h) }, on ? 'Lookup is on' : 'Switch the lookup on');
  const nameBox = el('input', { class: 'field field-small', type: 'text', maxlength: '24', value: (userSettings && userSettings.invigorationName) || '', placeholder: st.nameFrom === 'profile' ? 'from your public profile' : 'your in-game name', 'aria-label': 'Your in-game name' });
  const saveName = el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => invigorationSet({ invigorationName: nameBox.value.trim() }, h) }, 'Save name');
  const ask = el('button', { class: 'btn btn-main', type: 'button', onclick: () => invigorationAsk(h) }, invigorationUi.asking ? 'Asking…' : j.prediction ? 'Ask again' : 'Ask browse.wf for ' + (j.target ? j.target.when + '\'s' : 'the next'));
  if (!j.canAsk || invigorationUi.asking) ask.disabled = true;
  out.push(el('div', { class: 'inv-controls' }, toggle, nameBox, saveName, ask));
  if (!j.canAsk && j.whyNot) out.push(el('p', { class: 'dim' }, j.whyNot));
  if (invigorationUi.problem) out.push(el('p', { class: 'inv-warning', role: 'alert' }, invigorationUi.problem));
  out.push(plainDetails('muninn.invigorationHow', 'What this sends, and how it is checked',
    el('p', { class: 'dim' }, 'The game does not publish next week\'s offers. The community site browse.wf can work them out on its server from your in-game name and the three Warframes you were offered before. Pressing the button sends exactly those to browse.wf (the name' + (st.nameFrom === 'profile' ? ' from your public profile' : st.nameFrom === 'typed' ? ' you typed' : '') + ', three Warframe ids, and whether they are this week\'s), once per week. Nothing else about your account is sent, and nothing is sent while the lookup is off.'),
    el('p', { class: 'dim' }, 'Pantheon keeps every prediction and, when its week comes, holds it against the offers your account then shows. Until one has been checked this way, a prediction is unproven. If one turns out wrong, or was made from other offers than your account shows, Pantheon says so above.')));
  return el('section', { class: 'section' }, ...out);
}
