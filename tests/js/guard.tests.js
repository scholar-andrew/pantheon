// Tests for the guard (app/js/engine/guard.js): the steps the game cannot undo.
'use strict';

(function (T) {
  const G = window.PantheonGuard;
  T('guard: every step the game cannot undo says what is lost, in a full sentence', () =>
    ['subsume', 'valenceFusion', 'shardFusion', 'shardRemove', 'focus', 'helminthFeed', 'intrinsics'].every(id => { const s = G.step(id); return s && s.name && /\.$/.test(s.loses) && s.loses.length > 30; }) && G.step('nothing') === null);
  T('guard: a Helminth ability from another Warframe: already subsumed needs nothing; the only copy with a build on it is warned about first; a spare or a Prime beside it is plain information; one you do not have must be built; the Helminth\'s own abilities need nothing', () => {
    const roar = { ability: 'Roar', frame: 'Rhino' };
    const done = G.subsumeCheck(Object.assign({ subsumed: ['Rhino'], owned: [] }, roar));
    const only = G.subsumeCheck(Object.assign({ subsumed: [], owned: [{ name: 'Rhino', builds: 2 }] }, roar));
    const bare = G.subsumeCheck(Object.assign({ subsumed: [], owned: [{ name: 'Rhino', builds: 0 }] }, roar));
    const prime = G.subsumeCheck(Object.assign({ subsumed: [], owned: [{ name: 'Rhino', builds: 1 }, { name: 'Rhino Prime', builds: 3 }] }, roar));
    const two = G.subsumeCheck(Object.assign({ subsumed: [], owned: [{ name: 'Rhino', builds: 1 }, { name: 'Rhino', builds: 0 }] }, roar));
    const none = G.subsumeCheck(Object.assign({ subsumed: [], owned: [{ name: 'Rhino Prime', builds: 3 }] }, roar));
    const noAccount = G.subsumeCheck(roar), own = G.subsumeCheck({ ability: 'Empower', frame: 'Helminth', owned: [] });
    return !done.needed && /already subsumed/.test(done.text)
      && only.needed && only.level === 'warn' && /^Keep in mind: Rhino is the only one you have and it carries a build/.test(only.text) && /uses up the Warframe/.test(only.text)
      && bare.level === 'warn' && /the only one you have/.test(bare.text) && !/carries a build/.test(bare.text)
      && prime.level === 'info' && /Prime or Umbra, which stays/.test(prime.text) && two.level === 'info' && /you have 2/.test(two.text)
      && none.needed && none.level === 'info' && /build first/.test(none.text) && noAccount.needed && noAccount.level === 'info'
      && !own.needed && own.text === '';
  });
  T('guard: a mod a saved build uses is named before it is sold: one build by name, several by count; a mod no build uses gives nothing; polarities are not mistaken for mods', () => {
    const builds = [{ name: 'A', mods: [{ id: '/m/serration', rank: 10 }, null], exilus: { id: '/m/exi' }, polarities: { id: '/m/never' } }, { name: 'B', mods: [{ id: '/m/serration' }], arcanes: [{ id: '/a/one' }] }];
    const used = G.modsInUse(builds);
    return used['/m/serration'].join() === 'A,B' && used['/m/exi'].join() === 'A' && used['/a/one'].join() === 'B' && !used['/m/never']
      && G.sellCheck('/m/exi', 'Vigilante Supplies', builds) === 'Vigilante Supplies is used by your build "A". Keep at least one.'
      && /is used by 2 of your builds \("A", "B"\)/.test(G.sellCheck('/m/serration', 'Serration', builds)) && G.sellCheck('/m/other', 'X', builds) === '' && G.sellCheck('/m/exi', 'X', null) === '';
  });

  window.PantheonTest('guard: a keep-rule the player set warns whatever else holds; the list is tidied to plain names with no doubles', () => {
    const owned = [{ name: 'Rhino', builds: 0 }, { name: 'Rhino', builds: 0 }, { name: 'Rhino Prime', builds: 2 }];
    const free = G.subsumeCheck({ ability: 'Roar', frame: 'Rhino', subsumed: [], owned }), kept = G.subsumeCheck({ ability: 'Roar', frame: 'Rhino', subsumed: [], owned, keep: [' rhino '] });
    const done = G.subsumeCheck({ ability: 'Roar', frame: 'Rhino', subsumed: ['Rhino'], owned, keep: ['Rhino'] });
    return free.level === 'info' && kept.level === 'warn' && /^You marked Rhino as one to keep\./.test(kept.text) && done.needed === false &&
      G.keepHit('Rhino', ['RHINO']) && !G.keepHit('Rhino', ['Rhino Prime']) && !G.keepHit('', ['']) && !G.keepHit('Rhino', null) &&
      G.keepList([' Rhino ', 'rhino', '<b>Volt</b>', '', null, 5]).join('|') === 'Rhino|bVolt/b|5' && G.keepList(null).length === 0;
  });
})(window.PantheonTest);
