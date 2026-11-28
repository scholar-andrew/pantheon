// Predicted Helminth invigoration offers, and how far to trust them (PantheonInvigorations, session s47).
// The prediction itself is browse.wf's (its server works it out from the player's name and the three Warframes
// offered before; helper/Pantheon.Invigorations.psm1 asks, only with the player's yes). This file is the owner's
// condition for using it (2026-11-27): "Always check it against what you can actually see and warn the player if the
// data is inconsistent, and use previous data to vet if the invigoration prediction is accurate."
// Pure. Input: the helper's answer to /api/invigorations:
//   { week (the game's week now), setting 'on' | 'off', hasName, account: { week, offers: [3 game ids] },
//     weeks: { "<week>": { actual: [3 ids] | null, seenAt, predicted: { suits, offensive, utility, askedAt, from, peek } | null } } }
// `actual` is what the account showed for that week; `predicted.from` the offers the prediction was made from.
'use strict';

(function () {
  function same(a, b) { return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.slice().sort().join('|') === b.slice().sort().join('|'); }

  // Every week that has both a prediction and what the game then offered: was it right?
  function record(weeks) {
    const rows = Object.keys(weeks || {}).map(Number).filter(Number.isFinite).sort((a, b) => a - b)
      .map(w => ({ week: w, e: weeks[String(w)] })).filter(x => x.e && x.e.predicted && Array.isArray(x.e.actual) && x.e.actual.length)
      .map(x => ({ week: x.week, right: same(x.e.predicted.suits, x.e.actual), predicted: x.e.predicted.suits.slice(), actual: x.e.actual.slice() }));
    return { rows, checked: rows.length, right: rows.filter(r => r.right).length, wrong: rows.filter(r => !r.right).length, last: rows.length ? rows[rows.length - 1] : null };
  }

  // What to show and what to warn about.
  //   opts.suitName(id) -> "Volt" (or '' when the game data does not know it); opts.buffName(id) -> "+200% Ability Strength".
  // Returns { now: { week, offers, weeksOld }, target: { week, when: 'next week' | 'this week' } | null,
  //   prediction: { suits: [{ id, name, offensive, utility }], askedAt } | null, canAsk, whyNot,
  //   record, trust: 'none' | 'unproven' | 'proven' | 'mixed' | 'broken', trustText, warnings: [text] }.
  function judge(state, opts) {
    const o = opts || {}, s = state || {}, weeks = s.weeks || {};
    const suitName = id => (o.suitName && o.suitName(id)) || '';
    const buffName = id => (o.buffName && o.buffName(id)) || String(id || '').split('/').pop().replace(/^(Offensive|Utility)Invigoration/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
    const nameOr = id => suitName(id) || String(id || '').split('/').pop().replace(/BaseSuit$/, '');
    const acc = s.account || {}, offers = Array.isArray(acc.offers) ? acc.offers : [];
    const haveOffers = offers.length === 3 && Number.isFinite(Number(acc.week)) && acc.week != null;
    const weeksOld = haveOffers ? Math.max(0, Number(s.week) - Number(acc.week)) : 0;
    const warnings = [];
    const out = { now: { week: haveOffers ? Number(acc.week) : null, offers: offers.map(id => ({ id, name: nameOr(id) })), weeksOld }, target: null, prediction: null, canAsk: false, whyNot: '', record: record(weeks), trust: 'none', trustText: '', warnings };

    if (!haveOffers) { out.whyNot = 'Your account shows no three invigoration offers yet. Open the Helminth\'s Invigorations in the game once, then pass a loading screen.'; return finish(out); }
    const targetWeek = weeksOld === 0 ? Number(s.week) + 1 : Number(s.week);
    out.target = { week: targetWeek, when: weeksOld === 0 ? 'next week' : 'this week' };
    if (weeksOld > 1) warnings.push('Your account\'s offers are ' + weeksOld + ' weeks old. The prediction takes them as last week\'s; if the game rolled offers in between, it will be wrong.');
    if (s.setting !== 'on') out.whyNot = 'The lookup is off.';
    else if (!s.hasName) out.whyNot = 'Pantheon does not know your in-game name yet.';
    else out.canAsk = true;

    const entry = weeks[String(targetWeek)], p = entry && entry.predicted;
    if (p && Array.isArray(p.suits) && p.suits.length === 3) {
      out.prediction = { askedAt: Number(p.askedAt) || 0, suits: p.suits.map((id, i) => ({ id, name: nameOr(id), known: !!suitName(id), offensive: buffName((p.offensive || [])[i]), utility: buffName((p.utility || [])[i]) })) };
      // Against what can be seen now.
      if (!same(p.from, offers)) warnings.push('This prediction was made from other offers (' + (p.from || []).map(nameOr).join(', ') + ') than your account shows now (' + offers.map(nameOr).join(', ') + '). Ask again.');
      if (o.suitName && out.prediction.suits.some(x => !x.known)) warnings.push('The prediction names a Warframe Pantheon\'s game data does not know (' + out.prediction.suits.filter(x => !x.known).map(x => x.name).join(', ') + '). The game data may be out of date, or the answer is wrong.');
      if (new Set(p.suits).size !== 3) warnings.push('The prediction names the same Warframe twice, which the game does not do.');
    }
    // A prediction made for the week the account's offers are from, that the game did not follow.
    const mine = weeks[String(acc.week)];
    if (mine && mine.predicted && !same(mine.predicted.suits, offers)) {
      warnings.push('The prediction for the week of your current offers did not come true: it said ' + mine.predicted.suits.map(nameOr).join(', ') + ', the game offered ' + offers.map(nameOr).join(', ') + '. Do not rely on the next one.');
    }
    return finish(out);
  }

  function finish(out) {
    const r = out.record;
    if (!r.checked) {
      out.trust = out.prediction ? 'unproven' : 'none';
      out.trustText = 'Not checked yet: there is no earlier prediction to hold against what the game then offered. Pantheon keeps this one and checks it when its week comes.';
    } else if (!r.wrong) {
      out.trust = 'proven';
      out.trustText = r.checked === 1 ? 'Checked once: the earlier prediction matched what the game offered.' : 'Checked ' + r.checked + ' times: every earlier prediction matched what the game offered.';
    } else {
      out.trust = r.last && !r.last.right ? 'broken' : 'mixed';
      out.trustText = r.wrong + ' of ' + r.checked + ' earlier predictions did not match what the game offered' + (r.last && !r.last.right ? ', the latest among them' : '') + '. Treat this as a guess.';
      if (!out.warnings.some(w => /did not come true/.test(w))) out.warnings.push(out.trustText);
    }
    return out;
  }

  const api = { judge, record, same };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.PantheonInvigorations = api;
})();
