// Pantheon engine: the list of pages, how they are grouped in the "All pages" panel, and the "Go to" search over
// them. Pure functions; the page shell (main.js) draws from this.
// Each page: id, name (its own name), job (a few plain words: what the page is for, shown under the name in the top
// row and in the browser tab), does (a plain line for the panel), row (it sits in the top row), words (more words a
// player might type to find it, the page's old title among them).
'use strict';

(function (global) {
  const GROUPS = [
    { id: 'build', name: 'Build', pages: [
      { id: 'hephaestus', name: 'Hephaestus', job: 'Build gear', does: 'Build a weapon or a Warframe', row: true, words: 'forge mods damage weapon warframe companion bench arcane riven' },
      { id: 'athena', name: 'Athena', job: 'Against enemies', does: 'Your builds against each enemy', row: true, words: 'war enemy faction time to kill best build' },
      { id: 'thoth', name: 'Thoth', job: 'Build faults', does: 'What is wrong with each build', words: 'grades check faults mistakes review' }
    ] },
    { id: 'goals', name: 'Goals', pages: [
      { id: 'ganesha', name: 'Ganesha', job: 'Goals and costs', does: 'Goals and what they cost', row: true, words: 'paths missing buy foundry parts farm need' },
      { id: 'omoikane', name: 'Omoikane', job: 'What to do next', does: 'What to do next, and why', words: 'counsel advice next plan order rank up' },
      { id: 'seshat', name: 'Seshat', job: 'The ledger', does: 'Costs, sales and earnings', words: 'ledger credits platinum sell spare earned' }
    ] },
    { id: 'now', name: 'Now', pages: [
      { id: 'kairos', name: 'Kairos', job: 'What is on', does: 'What is on in the game now', row: true, words: 'timing today fissures sortie invasions alerts baro cycles events' },
      { id: 'ebisu', name: 'Ebisu', job: 'Shops, standing', does: 'Shops and standing', row: true, words: 'trade vendor syndicate buy standing trade-in wares' },
      { id: 'huginn', name: 'Huginn', job: 'News', does: 'News and update notes', words: 'news patch notes hotfix update devstream workshop' }
    ] },
    { id: 'account', name: 'Account', pages: [
      { id: 'muninn', name: 'Muninn', job: 'What you own', does: 'What you own', words: 'memory account inventory arsenal import alecaframe resources rivens' },
      { id: 'lugh', name: 'Lugh', job: 'Mastery', does: 'Mastery and progress', words: 'mastery rank quests star chart syndicates progress' },
      { id: 'lachesis', name: 'Lachesis', job: 'Your missions', does: 'Your missions', row: true, words: 'fortune missions log rewards history last mission' },
      { id: 'norns', name: 'Norns', job: 'What changed', does: 'What changed in your account', words: 'timeline changes history between imports' }
    ] },
    { id: 'reference', name: 'Reference', pages: [
      { id: 'mimir', name: 'Mímir', job: 'Look up an item', does: 'Look up any item', words: 'mimir knowledge search item drops enemies abilities game data patch almanac' },
      { id: 'hermes', name: 'Hermes', job: 'Data sources', does: 'Where the data comes from', words: 'connections sources wiki out of date' },
      { id: 'settings', name: 'Settings', job: '', does: 'Themes, switches, updates', words: 'theme text size window updates phone warframe updates about' }
    ] }
  ];
  const HOME = { id: 'home', name: 'Pantheon', job: 'Home', does: 'Home', words: 'home start' };

  // Every page, home first, each knowing its group's name.
  function all() {
    const out = [Object.assign({ group: '' }, HOME)];
    for (const g of GROUPS) for (const p of g.pages) out.push(Object.assign({ group: g.name }, p));
    return out;
  }
  // The pages of the top row, in the row's order.
  const ROW_ORDER = ['hephaestus', 'athena', 'ganesha', 'kairos', 'lachesis', 'ebisu'];
  function row() { const byId = {}; for (const p of all()) byId[p.id] = p; return ROW_ORDER.map(id => byId[id]); }

  // Letters without their accents, lower case: "Mímir" is found by "mimir".
  function plain(text) { return String(text == null ? '' : text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  // The ids of the pages a "Go to" text finds, best first: a name that starts with it, then a name that holds it,
  // then what the page does, then its group and other words. Every word typed must be found. '' finds every page
  // (home left out: the panel does not list it).
  function find(query) {
    const words = plain(query).split(/\s+/).filter(Boolean);
    const pages = all().filter(p => p.id !== 'home');
    if (!words.length) return pages.map(p => p.id);
    const scored = [];
    pages.forEach((p, order) => {
      const name = plain(p.name), does = plain(p.job + ' ' + p.does), rest = plain(p.group + ' ' + p.words);
      let score = 0;
      for (const w of words) {
        const s = name.startsWith(w) ? 4 : name.includes(w) ? 3 : does.includes(w) ? 2 : rest.includes(w) ? 1 : 0;
        if (!s) return;
        score += s;
      }
      scored.push({ id: p.id, score, order });
    });
    return scored.sort((a, b) => b.score - a.score || a.order - b.order).map(s => s.id);
  }

  const api = { GROUPS, HOME, all, row, find, plain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonPages = api;
})(typeof window !== 'undefined' ? window : globalThis);
