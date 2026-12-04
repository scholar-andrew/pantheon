// Tests for the Focus trees' layout data (app/js/focus-tree.js, s57): read off the game's Focus screen 2026-12-03.
'use strict';

(function (T) {
  T('Focus trees: five schools of 15 ways each, every line joins two of its ways, each school has its Tauron Strike, the ten waybound ways are on the trees, and every way has its icon', () => {
    const trees = window.FOCUS_TREES || (typeof FOCUS_TREES !== 'undefined' ? FOCUS_TREES : null);
    if (!trees) return false;
    const all = [];
    for (const [school, t] of Object.entries(trees)) {
      const names = t.nodes.map(n => n[0]);
      if (t.nodes.length !== 15 || new Set(names).size !== 15) return false;
      if (!t.edges.every(([a, b]) => names.includes(a) && names.includes(b))) return false;
      if (t.nodes.filter(n => n[3]).length !== 1 || !/Tauron Strike$/.test(t.nodes.find(n => n[3])[0])) return false;
      if (!t.nodes.every(n => n[1] > 0 && n[1] < t.w && n[2] > 0 && n[2] < t.h)) return false;
      all.push(...names);
    }
    const icon = n => { const x = new XMLHttpRequest(); x.open('HEAD', '../../app' + focusIconUrl(n), false); x.send(); return x.status === 200; };
    return Object.keys(trees).sort().join() === 'Madurai,Naramon,Unairu,Vazarin,Zenurik' && FOCUS_WAYBOUND.every(n => all.includes(n)) && all.every(icon) && focusIconUrl("Killer's Rush") === '/img/focus/killer-s-rush.png';
  });

  T('Focus trees without the artifact: each school\'s ten ways are its fifteen minus the five its Tektolyst Artifact opens, lines join two of them, and the frames and backgrounds are there', () => {
    const here = p => { const x = new XMLHttpRequest(); x.open('HEAD', '../../app' + p, false); x.send(); return x.status === 200; };
    for (const school of Object.keys(FOCUS_TREES)) {
      const full = FOCUS_TREES[school].nodes.map(n => n[0]), base = FOCUS_BASE[school], art = FOCUS_ARTIFACT_WAYS[school];
      const names = base.nodes.map(n => n[0]);
      if (names.length !== 10 || art.length !== 5 || !/Tauron Strike$/.test(art[0])) return false;
      if (full.filter(n => !art.includes(n)).sort().join() !== names.slice().sort().join()) return false;
      if (!base.edges.every(([a, b]) => names.includes(a) && names.includes(b))) return false;
      if (!base.nodes.every(n => n[1] > 0 && n[1] < base.w && n[2] > 0 && n[2] < base.h)) return false;
      if (!here('/img/focus/bg-' + school.toLowerCase() + '.jpg')) return false;
    }
    return ['hex', 'ring', 'ult'].every(f => here('/img/focus/frame-' + f + '.png')) && focusFrameOf('Thara Tauron Strike') === 'ult' && focusFrameOf('Inner Gaze') === 'hex' && focusFrameOf('Void Fuel') === 'ring';
  });
})(window.PantheonTest);
