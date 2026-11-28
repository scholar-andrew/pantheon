// Tests for the "is it in the game?" rule (app/js/engine/release.js) over a made-up table shaped like the real one:
// a frame with a part (a Shadow), a frame played as two bodies, an unreleased placeholder frame, a wiki entry whose
// game id DE's data lacks, an Operator, Helminth and Railjack abilities.
'use strict';

(function (T) {
  const R = window.PantheonRelease;
  const table = {
    frames: {
      Seva: { type: 'Warframe', id: '/P/Seva', abilities: ['Reap', 'Shadow Out'] },
      "Seva's Shadow": { type: 'Warframe', id: '/P/SevaReaper', abilities: ['Embrace'], partOf: 'Seva', _wiki: { hidden: true } },
      'Sun & Moon': { type: 'Warframe', id: null, abilities: ['Clash'], bodies: ['Sun', 'Moon'] },
      Sun: { type: 'Warframe', id: '/P/SunSuit', abilities: ['Flare', 'Clash'], partOf: 'Sun & Moon', _wiki: { hidden: true } },
      Moon: { type: 'Warframe', id: '/P/MoonSuit', abilities: ['Tide', 'Clash'], partOf: 'Sun & Moon', _wiki: { hidden: true } },
      Placeholder: { type: 'Warframe', id: null, abilities: ['Placeholder ability 1'], _wiki: { hidden: true, tba: true, placeholder: true } },
      'Old Prime': { type: 'Warframe', id: '/P/OldPrimeGuess', abilities: ['Reap'], _wiki: { hidden: true } },
      Wanderer: { type: 'Operator', id: null, abilities: ['Guide'] }
    },
    abilities: {
      Reap: { frame: 'Seva', id: '/A/Reap' }, 'Shadow Out': { frame: 'Seva', id: '/A/ShadowOut' }, Embrace: { frame: "Seva's Shadow", id: '/A/Embrace' },
      Clash: { frame: 'Sun & Moon', id: '/A/Clash' }, Flare: { frame: 'Sun', id: '/A/Flare' }, Guide: { frame: 'Wanderer', id: '/A/Guide' },
      Pillar: { frame: 'Helminth', id: '/A/Pillar' }, Lost: { frame: 'Helminth', id: '/A/Lost' }, Vent: { frame: 'Railjack', id: '/A/Vent' }
    }
  };
  // The catalogue: Seva (listing Reap and Shadow Out), the two bodies, and a Helminth ability row of DE's own.
  const rows = [
    { id: '/P/Seva', name: 'Seva', category: 'Warframe', entry: { abilities: [{ abilityUniqueName: '/A/Reap' }, { abilityUniqueName: '/A/ShadowOut' }] } },
    { id: '/P/SunSuit', name: 'Sun', category: 'Warframe', entry: { abilities: [{ abilityUniqueName: '/A/Flare' }] } },
    { id: '/P/MoonSuit', name: 'Moon', category: 'Warframe', entry: {} },
    { id: '/A/Pillar', name: 'Pillar', category: 'Helminth ability', entry: {} }
  ];
  const ids = R.knownIds(rows);
  const f = n => R.frameState(table, n, ids), a = n => R.abilityState(table, n, ids);

  T('release: the catalogue\'s game ids and its Warframes\' ability ids are known', () => {
    return ids.has('/P/Seva') && ids.has('/A/Reap') && ids.has('/A/Flare') && ids.has('/A/Pillar') && !ids.has('/P/SevaReaper') && ids.size === 7;
  });
  T('release: in DE\'s data = in the game; the wiki\'s "hidden" mark does not take a body out of the game', () => {
    return f('Seva').state === 'released' && f('Sun').state === 'released' && f('Sun').parent === 'Sun & Moon' && f('Moon').state === 'released';
  });
  T('release: a part not in DE\'s data (a Shadow) is part of the frame that is', () => {
    const s = f("Seva's Shadow");
    return s.state === 'part' && s.parent === 'Seva' && /part of Seva/.test(s.why);
  });
  T('release: a frame with no id of its own, played as bodies that are in the game, is in the game', () => {
    const s = f('Sun & Moon');
    return s.state === 'released' && s.bodies.join() === 'Sun,Moon' && /played as Sun and Moon/.test(s.why);
  });
  T('release: tied to nothing in DE\'s data = not confirmed, with the reasons (no id, or an id DE lacks, and the wiki\'s marks)', () => {
    const p = f('Placeholder'), o = f('Old Prime');
    return p.state === 'unconfirmed' && /no game id/.test(p.why) && /TBA/.test(p.why) && /placeholder/.test(p.why) &&
      o.state === 'unconfirmed' && /not in DE's game data/.test(o.why) && /out of its own lists/.test(o.why) && f('Nobody').state === 'unconfirmed';
  });
  T('release: kinds DE\'s data does not list are not judged; with no game data nothing is judged', () => {
    return f('Wanderer').state === 'notJudged' && R.frameState(table, 'Seva', new Set()).state === 'notJudged' && R.abilityState(table, 'Reap', null).state === 'notJudged';
  });
  T('release: abilities: in DE\'s lists; else as their frame (a released frame\'s = part); Helminth needs DE\'s own row; Railjack not judged', () => {
    return a('Reap').state === 'released' && a('Embrace').state === 'part' && a('Clash').state === 'part' && a('Clash').parent === 'Sun & Moon' &&
      a('Flare').state === 'released' && a('Pillar').state === 'released' && a('Lost').state === 'unconfirmed' && a('Vent').state === 'notJudged' && a('Guide').state === 'notJudged';
  });
  T('release: parts of a frame, and the summary the data review shows', () => {
    const s = R.summary(table, ids);
    return R.partsOf(table, 'Seva').join() === "Seva's Shadow" && R.partsOf(table, 'Sun & Moon').join() === 'Sun,Moon' &&
      s.frames.released.length === 4 && s.frames.part.length === 1 && s.frames.unconfirmed.map(x => x.name).join() === 'Placeholder,Old Prime' && s.frames.notJudged.length === 1 &&
      s.abilities.unconfirmed.map(x => x.name).join() === 'Lost' && s.abilities.released === 4 && s.abilities.part === 2 && s.abilities.notJudged === 2;
  });
  // ---------- confirmed by DE's own update and hotfix notes ----------
  const notes = [
    { id: 'forum-1', source: 'pc-notes', kind: 'update', title: 'Update 45: Made-Up', versions: ['45'], publishedAt: 200,
      blocks: [{ t: 'h', x: 'NEW WARFRAME: PLACEHOLDER' }, { t: 'p', x: 'The crystalline citadel ascends, Old Prime Access is here!' }, { t: 'h', x: 'NEW WARFRAME AUGMENT MODS' }] },
    { id: 'forum-0', source: 'pc-notes', kind: 'hotfix', title: 'Made-Up: Hotfix 44.0.1', versions: ['44.0.1'], publishedAt: 100, blocks: [{ t: 'li', x: 'New Warframe: Placeholder' }] },
    { id: 'forum-2', source: 'announcements', kind: 'announcement', title: 'Coming soon', publishedAt: 50, blocks: [{ t: 'h', x: 'New Warframe: Ghost' }] },
    { id: 'forum-3', source: 'pc-notes', kind: 'hotfix', title: 'Made-Up: Hotfix 45.0.1', versions: ['45.0.1'], publishedAt: 300, blocks: [{ t: 'li', x: 'Fixed the Stalker appearing twice.' }] }
  ];
  const ev = R.evidence(notes);
  T('release: patch notes name released Warframes ("New Warframe: X", "X Prime Access"), earliest post kept; announcements and plain mentions do not count', () => {
    const p = ev.get('placeholder'), o = ev.get('old prime');
    return ev.size === 2 && p.postId === 'forum-0' && p.versions.join() === '44.0.1' && p.kind === 'hotfix' && o.postId === 'forum-1' && !ev.has('ghost') && !ev.has('stalker') && !ev.has('placeholder augment mods');
  });
  T('release: a frame DE\'s data lacks but the patch notes name as released is in the game, with the note as the reason; its abilities follow', () => {
    const p = R.frameState(table, 'Placeholder', ids, 0, ev), o = R.frameState(table, 'Old Prime', ids, 0, ev);
    const s = R.summary(table, ids, ev);
    return p.state === 'released' && /Hotfix 44\.0\.1/.test(p.why) && /not yet in the game data on this PC/.test(p.why) && p.notes.postId === 'forum-0' &&
      o.state === 'released' && R.frameState(table, 'Placeholder', ids).state === 'unconfirmed' && s.byNotes.map(x => x.name).join() === 'Placeholder,Old Prime' && s.frames.unconfirmed.length === 0 &&
      R.abilityState({ frames: table.frames, abilities: { 'Placeholder ability 1': { frame: 'Placeholder' } } }, 'Placeholder ability 1', ids, ev).state === 'part';
  });
  T('release: the news name index leaves out abilities that are not confirmed', () => {
    const N = window.PantheonNews;
    const t2 = { abilities: { Embrace: { frame: "Seva's Shadow" }, 'Placeholder ability 1': { frame: 'Placeholder' } }, frames: table.frames };
    const idx = N.nameIndex(rows, t2, name => R.abilityState(Object.assign({}, table, { abilities: Object.assign({}, table.abilities, t2.abilities) }), name, ids).state !== 'unconfirmed');
    return idx.byFirst.has('Embrace') && !idx.byFirst.has('Placeholder');
  });
})(window.PantheonTest);
