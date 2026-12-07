// Tests for Pantheon's own prediction of the Helminth invigoration offers and its judgement
// (app/js/engine/invigorations.js), on a made-up name and a made-up list of Warframes. The expected offers come from
// a separate rebuild of the same method in Python (s57), so the two check each other.
'use strict';

(function (T0) {
  const T = (name, fn) => T0('invigorations: ' + name, fn);
  const I = window.PantheonInvigorations;
  const P = '/Lotus/Powersuits/';
  const id = s => P + s + '/' + s + 'BaseSuit';
  const short = list => list.map(x => x.split('/').pop().replace(/BaseSuit$|^(Offensive|Utility)Invigoration/g, '')).join(',');
  // A made-up ExportWarframes, in its file order: a Prime shares its base's parentName; Umbra and a non-Suit are out.
  const rows = ['Volt', 'Mag', 'Excalibur'].map(s => ({ productCategory: 'Suits', parentName: id(s) }))
    .concat([{ productCategory: 'Suits', parentName: P + 'Excalibur/DarkExcalibur' }, { productCategory: 'SpaceSuits', parentName: id('Archwing') }])
    .concat(['Rhino', 'Frost', 'Volt', 'Saryn', 'IronFrame', 'Nova', 'Ember', 'Trinity', 'Loki', 'Ash', 'Banshee', 'Nyx'].map(s => ({ productCategory: 'Suits', parentName: id(s) })));
  const suits = I.pool(rows);
  const CRC = 682573766;   // CRC-32 of the made-up name "Tenno.Test_1"
  // W599: offered in week 599 (the draw for 600 leaves them out); W600: offered in 600.
  const W599 = ['Volt', 'Mag', 'Rhino'].map(id), W600 = ['Frost', 'Saryn', 'Nova'].map(id);

  T('the draw: each Warframe once, the file\'s order reversed, Excalibur first, Umbra and other kinds left out', () =>
    short(suits) === 'Excalibur,Nyx,Banshee,Ash,Loki,Trinity,Ember,Nova,IronFrame,Saryn,Frost,Rhino,Mag,Volt');

  T('the offers for a week, Warframes and invigorations, as the Python rebuild rolls them', () => {
    const a = I.predict(CRC, 600, W599, suits), b = I.predict(CRC, 601, W600, suits);
    return short(a.suits) === 'Nyx,IronFrame,Loki' && short(a.offensive) === 'PrimaryCritChance,MeleeCritChance,PowerDuration' && short(a.utility) === 'Health,StatusResistance,ReloadSpeed' &&
      short(b.suits) === 'Trinity,Nyx,Mag' && short(b.offensive) === 'PowerRange,PowerDuration,SecondaryDamage' && short(b.utility) === 'MovementSpeed,Energy,StatusResistance';
  });

  T('last week\'s three never come again; with Hildryn or Lavos offered there are no energy buffs', () => {
    let ok = true;
    for (let w = 500; w < 560; w++) {
      const p = I.predict(CRC, w, W599, suits);
      if (p.suits.some(x => W599.includes(x)) || new Set(p.suits).size !== 3) ok = false;
      if (p.suits.includes(id('IronFrame')) && p.utility.some(u => /Energy(Regen)?$/.test(u))) ok = false;
    }
    return ok;
  });

  T('no prediction without a name, or when last week\'s offers name a Warframe the game data lacks (a newer game)', () =>
    I.predict(null, 600, W599, suits) === null && I.predict(CRC, 600, [id('Volt'), id('Mag'), id('Brandnew')], suits) === null && I.predict(CRC, 600, W599, []) === null);

  T('a Warframe added to the game data joins the draw by itself (and can change the answer)', () => {
    const more = I.pool(rows.concat([{ productCategory: 'Suits', parentName: id('Brandnew') }]));
    return more.length === suits.length + 1 && more[1] === id('Brandnew') && I.predict(CRC, 600, [id('Volt'), id('Mag'), id('Brandnew')], more) !== null;
  });

  // --- judge, over made-up answers of the helper ---
  const names = { [id('Volt')]: 'Volt', [id('Mag')]: 'Mag', [id('Rhino')]: 'Rhino', [id('Nyx')]: 'Nyx', [id('IronFrame')]: 'Hildryn', [id('Loki')]: 'Loki', [id('Frost')]: 'Frost', [id('Saryn')]: 'Saryn', [id('Nova')]: 'Nova', [id('Trinity')]: 'Trinity' };
  const opts = { suits, suitName: x => names[x] || '' };
  const state = (week, accWeek, offers, weeks, more) => Object.assign({ week, setting: 'off', hasName: true, nameCrc: CRC, account: { week: accWeek, offers }, weeks }, more || {});

  T('this week\'s offers are in the account: Pantheon works out next week\'s, not yet kept, unproven', () => {
    const j = I.judge(state(599, 599, W599, { 599: { actual: W599 } }), opts);
    return j.target.week === 600 && j.target.when === 'next week' && j.prediction.suits.map(x => x.name).join() === 'Nyx,Hildryn,Loki' && j.prediction.suits[0].offensive === 'Primary Crit Chance' &&
      j.prediction.kept === false && j.trust === 'unproven' && j.warnings.length === 0 && j.canAsk === false && /off/.test(j.whyNot);
  });

  T('last week\'s offers still in the account: the prediction is for this week', () => {
    const j = I.judge(state(600, 599, W599, {}), opts);
    return j.target.week === 600 && j.target.when === 'this week' && j.now.weeksOld === 1 && j.prediction.suits.length === 3;
  });

  T('without the name\'s checksum, or the game data, no prediction, and it says why', () => {
    const a = I.judge(state(599, 599, W599, {}, { nameCrc: null }), opts), b = I.judge(state(599, 599, W599, {}), { suitName: opts.suitName });
    const c = I.judge(state(599, 599, [id('Volt'), id('Mag'), id('Brandnew')], {}), opts);
    return a.prediction === null && /name/.test(a.whyNone) && b.prediction === null && /game data/.test(b.whyNone) && c.prediction === null && /Brandnew/.test(c.whyNone);
  });

  T('a kept prediction that came true proves it; worked out afterwards counts too, and says so', () => {
    const p601 = I.predict(CRC, 600, W599, suits);
    const kept = I.judge(state(600, 600, p601.suits, { 599: { actual: W599 }, 600: { actual: p601.suits, native: Object.assign({ from: W599 }, p601) } }), opts);
    const after = I.judge(state(600, 600, p601.suits, { 599: { actual: W599 }, 600: { actual: p601.suits } }), opts);
    return kept.record.checked === 1 && kept.record.kept === 1 && kept.trust === 'proven' && /1 of them predicted before/.test(kept.trustText) &&
      after.record.rows[0].how === 'afterwards' && after.trust === 'proven' && /afterwards/.test(after.trustText) && kept.target.week === 601;
  });

  T('a prediction the game did not follow is a warning, and the trust is broken', () => {
    const p601 = I.predict(CRC, 600, W599, suits);
    const j = I.judge(state(600, 600, W600, { 599: { actual: W599 }, 600: { actual: W600, native: Object.assign({ from: W599 }, p601) } }), opts);
    return j.trust === 'broken' && j.warnings.some(w => /did not come true/.test(w) && /Nyx, Hildryn, Loki/.test(w) && /Frost, Saryn, Nova/.test(w));
  });

  T('a kept prediction is marked kept; browse.wf\'s answer is shown beside it, agreeing or not', () => {
    const p = I.predict(CRC, 600, W599, suits);
    const agree = I.judge(state(599, 599, W599, { 600: { native: Object.assign({ from: W599 }, p), predicted: { suits: p.suits, from: W599, askedAt: 5 } } }), opts);
    const differ = I.judge(state(599, 599, W599, { 600: { predicted: { suits: W600, from: W599, askedAt: 5 } } }), opts);
    return agree.prediction.kept === true && agree.browse.agrees === true && differ.browse.agrees === false && differ.browse.suits.join() === 'Frost,Saryn,Nova';
  });

  T('a kept prediction the game data now answers differently (a new Warframe) is a warning', () => {
    const j = I.judge(state(599, 599, W599, { 600: { native: { suits: W600, offensive: [], utility: [], from: W599 } } }), opts);
    return j.prediction.kept === false && j.warnings.some(w => /game data has changed/.test(w));
  });

  T('offers two weeks old are a warning', () => I.judge(state(601, 599, W599, {}), opts).warnings.some(w => /2 weeks old/.test(w)));
})(window.PantheonTest);
