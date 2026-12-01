// Tests for the list of pages and the "Go to" search (app/js/engine/pages.js).
'use strict';

(function (T) {
  const P = window.PantheonPages;

  T('pages: every page is in exactly one group, has a name and a plain line for what it does, and the seventeen pages are all there', () => {
    const all = P.all(), ids = all.map(p => p.id);
    const want = ['home', 'hephaestus', 'athena', 'thoth', 'ganesha', 'omoikane', 'seshat', 'kairos', 'ebisu', 'huginn', 'muninn', 'lugh', 'lachesis', 'norns', 'mimir', 'hermes', 'settings'];
    return all.length === 17 && new Set(ids).size === 17 && want.every(id => ids.includes(id))
      && all.every(p => p.name && p.does) && all.filter(p => p.id !== 'home').every(p => p.group)
      && P.GROUPS.map(g => g.name).join(',') === 'Build,Goals,Now,Account,Reference' && P.GROUPS.every(g => g.pages.length >= 3 && g.pages.length <= 4);
  });

  T('pages: the top row holds the six pages used most, in their order, and each has a few plain words under its name', () => {
    const row = P.row();
    return row.map(p => p.id).join(',') === 'hephaestus,athena,ganesha,kairos,lachesis,ebisu' && row.every(p => p.row && p.job && p.job.length <= 16);
  });

  T('pages: Go to finds a page by its name, by what it does, by its old title and without accents; a name that starts with the text comes first; every word typed must be found; nothing typed lists every page but home', () => {
    return P.find('').length === 16 && !P.find('').includes('home')
      && P.find('mimir')[0] === 'mimir' && P.find('Mím')[0] === 'mimir'
      && P.find('shops')[0] === 'ebisu' && P.find('forge')[0] === 'hephaestus' && P.find('mastery')[0] === 'lugh'
      && P.find('news')[0] === 'huginn' && P.find('what you own')[0] === 'muninn' && P.find('theme')[0] === 'settings'
      && P.find('h').slice(0, 3).join(',') === 'hephaestus,huginn,hermes'
      && P.find('build')[0] === 'hephaestus' && P.find('build').includes('athena') && P.find('build').includes('thoth')
      && P.find('goals costs')[0] === 'ganesha' && P.find('zzz').length === 0 && P.find('build zzz').length === 0;
  });
})(window.PantheonTest);
