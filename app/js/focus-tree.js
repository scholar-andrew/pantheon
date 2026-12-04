// Pantheon: each Focus school's tree of ways as the game lays it out (s57, the owner: "build a bespoke layout for each
// focus tree's set of unlockable ways"). Two layouts a school:
//   - FOCUS_BASE: the tree without the school's Tektolyst Artifact, ten ways, read off the WARFRAME Wiki's tree pictures
//     (<School>FocusTree3.0.png, read 2026-12-03; `w` x `h` is that picture's size, a node's x, y its centre there);
//   - FOCUS_TREES: the whole tree once the artifact is in the inventory (Marie gives them), fifteen ways: the ten, the
//     school's Tauron Strike and the four ways that change it, read off the game's Focus screen 2026-12-03.
// (the owner, later the same day: "Do not show the Tektolyst artifact ways until a player has the Tektolyst artifact".)
// Icons: the wiki's way icons (Focus<Way>(xBlack).png, 128 px in app/img/focus/<name>.png) inside the wiki's node frames
// (FocusNodeHex / Ring / Ult: frame-hex.png and the rest), both drawn through a CSS mask so the page colours them.
// Backgrounds: the wiki's tree pictures with the ways, lines and names taken out (app/img/focus/bg-<school>.jpg), and
// with the artifact the game's own larger picture, from the owner's Focus screen screenshots of 2026-12-04 cropped to
// FOCUS_TREES' frame, cleaned the same way (bg-<school>-artifact.jpg).
// A node is [way name, x, y] or [way name, x, y, 1] for the school's Tauron Strike (drawn larger).
'use strict';

const FOCUS_TREES = {
  Vazarin: { w: 1241, h: 833,
    nodes: [['Eroding Rapids', 270, 48], ['Rift Waters', 608, 48], ['Swelling Deluge', 945, 48], ['Squad Regen', 103, 216], ['Void Regen', 440, 216], ['Nidri Tauron Strike', 775, 205, 1], ['Deathless Currents', 1110, 218], ['Mending Unity', 608, 383], ['Void Snare', 945, 383], ['Mending Soul', 440, 551], ['Guardian Shell', 775, 551], ['Protective Sling', 1110, 551], ['Rejuvenating Tides', 270, 718], ['Enduring Tides', 608, 718], ['Guardian Break', 945, 718]],
    edges: [['Eroding Rapids', 'Rift Waters'], ['Rift Waters', 'Nidri Tauron Strike'], ['Swelling Deluge', 'Deathless Currents'], ['Squad Regen', 'Void Regen'], ['Void Regen', 'Mending Unity'], ['Nidri Tauron Strike', 'Mending Unity'], ['Nidri Tauron Strike', 'Deathless Currents'], ['Mending Unity', 'Void Snare'], ['Void Snare', 'Protective Sling'], ['Mending Unity', 'Mending Soul'], ['Mending Unity', 'Guardian Shell'], ['Mending Unity', 'Enduring Tides'], ['Guardian Shell', 'Guardian Break'], ['Rejuvenating Tides', 'Enduring Tides']] },
  Madurai: { w: 1241, h: 899,
    nodes: [['Surging Storm', 897, 48], ['Eternal Gaze', 455, 195], ['Rain of Arrows', 750, 195], ['Downpour', 1043, 195], ['Inner Gaze', 310, 341], ['Thara Tauron Strike', 603, 331, 1], ['Overwhelming Power', 897, 341], ['Power Transfer', 163, 488], ['Phoenix Talons', 455, 488], ['Contamination Wave', 750, 488], ['Void Strike', 310, 635], ['Chained Sling', 603, 635], ['Distilled Contamination', 897, 635], ['Void Fuel', 455, 781], ['Sling Strength', 750, 781]],
    edges: [['Surging Storm', 'Rain of Arrows'], ['Rain of Arrows', 'Downpour'], ['Rain of Arrows', 'Thara Tauron Strike'], ['Eternal Gaze', 'Inner Gaze'], ['Inner Gaze', 'Phoenix Talons'], ['Thara Tauron Strike', 'Phoenix Talons'], ['Thara Tauron Strike', 'Overwhelming Power'], ['Power Transfer', 'Phoenix Talons'], ['Phoenix Talons', 'Contamination Wave'], ['Phoenix Talons', 'Void Strike'], ['Phoenix Talons', 'Chained Sling'], ['Contamination Wave', 'Distilled Contamination'], ['Void Strike', 'Void Fuel'], ['Chained Sling', 'Sling Strength']] },
  Naramon: { w: 1241, h: 899,
    nodes: [['Astral Cut', 453, 48], ['Flowing Strikes', 747, 48], ['Hungering Blades', 1042, 48], ['Vexoric Tauron Strike', 600, 186, 1], ['Spectral Blades', 895, 195], ['Opening Slam', 453, 341], ['Affinity Spike', 747, 341], ['Amp Spike', 305, 488], ['Power Spike', 600, 488], ['Void Levitation', 895, 488], ['Mind Step', 453, 635], ['Lethal Levitation', 747, 635], ['Far Sling', 305, 781], ['Sling Stun', 600, 781], ["Killer's Rush", 895, 781]],
    edges: [['Astral Cut', 'Vexoric Tauron Strike'], ['Flowing Strikes', 'Spectral Blades'], ['Hungering Blades', 'Spectral Blades'], ['Vexoric Tauron Strike', 'Spectral Blades'], ['Vexoric Tauron Strike', 'Power Spike'], ['Opening Slam', 'Amp Spike'], ['Opening Slam', 'Power Spike'], ['Affinity Spike', 'Power Spike'], ['Power Spike', 'Void Levitation'], ['Power Spike', 'Mind Step'], ['Power Spike', 'Sling Stun'], ['Void Levitation', 'Lethal Levitation'], ['Mind Step', 'Far Sling'], ['Sling Stun', "Killer's Rush"]] },
  Zenurik: { w: 1241, h: 899,
    nodes: [['Temporal Shot', 663, 73], ['Temporal Drag', 515, 220], ['Prismatic Beam', 810, 220], ['Void Siphon', 368, 368], ['Lorak Tauron Strike', 663, 356, 1], ['Boundless Energy', 957, 368], ['Void Flow', 222, 515], ['Energy Pulse', 515, 515], ['Spectral Pages', 810, 515], ['Wellspring', 368, 661], ['Disarming Sling', 663, 661], ['Brilliant Insight', 957, 661], ['Hardened Wellspring', 222, 808], ['Inner Might', 515, 808], ['No Quarter', 810, 808]],
    edges: [['Temporal Shot', 'Temporal Drag'], ['Temporal Drag', 'Energy Pulse'], ['Prismatic Beam', 'Lorak Tauron Strike'], ['Lorak Tauron Strike', 'Energy Pulse'], ['Lorak Tauron Strike', 'Spectral Pages'], ['Boundless Energy', 'Spectral Pages'], ['Void Siphon', 'Void Flow'], ['Void Siphon', 'Energy Pulse'], ['Energy Pulse', 'Wellspring'], ['Energy Pulse', 'Disarming Sling'], ['Energy Pulse', 'Inner Might'], ['Spectral Pages', 'Brilliant Insight'], ['Wellspring', 'Hardened Wellspring'], ['Disarming Sling', 'No Quarter']] },
  Unairu: { w: 1241, h: 899,
    nodes: [['Unairu Wisp', 337, 46], ['Seismic Impact', 925, 46], ['Caustic Strike', 483, 193], ['Sundered Bounty', 778, 193], ['Last Gasp', 337, 341], ['Cogron Tauron Strike', 630, 331, 1], ['Tempered Benison', 925, 341], ['Vengeance', 190, 488], ['Poise', 483, 488], ['Great Quake', 778, 488], ['Static Purge', 100, 635], ['Reinforced Return', 337, 635], ['Magnetic Flare', 630, 635], ['Magnetic Boost', 865, 635], ['Stone Skin', 483, 781]],
    edges: [['Unairu Wisp', 'Caustic Strike'], ['Caustic Strike', 'Poise'], ['Seismic Impact', 'Sundered Bounty'], ['Sundered Bounty', 'Cogron Tauron Strike'], ['Sundered Bounty', 'Tempered Benison'], ['Last Gasp', 'Vengeance'], ['Last Gasp', 'Poise'], ['Cogron Tauron Strike', 'Poise'], ['Cogron Tauron Strike', 'Great Quake'], ['Poise', 'Reinforced Return'], ['Poise', 'Stone Skin'], ['Poise', 'Magnetic Flare'], ['Static Purge', 'Reinforced Return'], ['Magnetic Flare', 'Magnetic Boost']] },
};
const FOCUS_BASE = {
  Vazarin: { w: 1453, h: 817,
    nodes: [['Mending Soul', 468, 186], ['Void Regen', 767, 186], ['Squad Regen', 1068, 186], ['Mending Unity', 618, 337], ['Void Snare', 918, 337], ['Guardian Shell', 767, 487], ['Protective Sling', 1068, 487], ['Rejuvenating Tides', 317, 635], ['Enduring Tides', 618, 635], ['Guardian Break', 918, 635]],
    edges: [['Void Regen', 'Squad Regen'], ['Mending Soul', 'Mending Unity'], ['Void Regen', 'Mending Unity'], ['Mending Unity', 'Void Snare'], ['Mending Unity', 'Guardian Shell'], ['Mending Unity', 'Enduring Tides'], ['Void Snare', 'Protective Sling'], ['Guardian Shell', 'Guardian Break'], ['Rejuvenating Tides', 'Enduring Tides']] },
  Madurai: { w: 1350, h: 759,
    nodes: [['Inner Gaze', 421, 97], ['Eternal Gaze', 780, 97], ['Power Transfer', 243, 277], ['Phoenix Talons', 595, 277], ['Contamination Wave', 952, 277], ['Void Strike', 421, 456], ['Chained Sling', 780, 456], ['Distilled Contamination', 1131, 456], ['Void Fuel', 595, 632], ['Sling Strength', 952, 632]],
    edges: [['Inner Gaze', 'Eternal Gaze'], ['Inner Gaze', 'Phoenix Talons'], ['Power Transfer', 'Phoenix Talons'], ['Phoenix Talons', 'Contamination Wave'], ['Phoenix Talons', 'Void Strike'], ['Phoenix Talons', 'Chained Sling'], ['Contamination Wave', 'Distilled Contamination'], ['Void Strike', 'Void Fuel'], ['Chained Sling', 'Sling Strength']] },
  Naramon: { w: 1406, h: 791,
    nodes: [['Opening Slam', 546, 180], ['Affinity Spike', 846, 180], ['Amp Spike', 397, 332], ['Power Spike', 696, 332], ['Void Levitation', 995, 332], ['Mind Step', 546, 481], ['Lethal Levitation', 846, 481], ['Far Sling', 397, 630], ['Sling Stun', 696, 630], ["Killer's Rush", 995, 630]],
    edges: [['Opening Slam', 'Amp Spike'], ['Opening Slam', 'Power Spike'], ['Affinity Spike', 'Power Spike'], ['Power Spike', 'Void Levitation'], ['Power Spike', 'Mind Step'], ['Power Spike', 'Sling Stun'], ['Void Levitation', 'Lethal Levitation'], ['Mind Step', 'Far Sling'], ['Sling Stun', "Killer's Rush"]] },
  Zenurik: { w: 1350, h: 759,
    nodes: [['Void Siphon', 493, 78], ['Temporal Drag', 842, 78], ['Void Flow', 320, 251], ['Energy Pulse', 667, 251], ['Temporal Shot', 1018, 251], ['Wellspring', 493, 429], ['Disarming Sling', 842, 429], ['Hardened Wellspring', 320, 605], ['Inner Might', 667, 605], ['No Quarter', 1018, 605]],
    edges: [['Void Siphon', 'Void Flow'], ['Void Siphon', 'Energy Pulse'], ['Temporal Drag', 'Energy Pulse'], ['Temporal Drag', 'Temporal Shot'], ['Energy Pulse', 'Wellspring'], ['Energy Pulse', 'Disarming Sling'], ['Energy Pulse', 'Inner Might'], ['Wellspring', 'Hardened Wellspring'], ['Disarming Sling', 'No Quarter']] },
  Unairu: { w: 1501, h: 844,
    nodes: [['Last Gasp', 603, 233], ['Caustic Strike', 898, 233], ['Vengeance', 456, 380], ['Poise', 751, 380], ['Unairu Wisp', 1046, 380], ['Static Purge', 368, 528], ['Reinforced Return', 603, 528], ['Magnetic Flare', 898, 528], ['Magnetic Boost', 1135, 528], ['Stone Skin', 751, 675]],
    edges: [['Last Gasp', 'Vengeance'], ['Last Gasp', 'Poise'], ['Caustic Strike', 'Poise'], ['Caustic Strike', 'Unairu Wisp'], ['Poise', 'Reinforced Return'], ['Poise', 'Magnetic Flare'], ['Poise', 'Stone Skin'], ['Static Purge', 'Reinforced Return'], ['Magnetic Flare', 'Magnetic Boost']] },
};
// Each school's Tektolyst Artifact and the five ways it opens (the wiki's school pages: the Tauron Strike costs the
// artifact, and the four ways listed after it change the Tauron Strike).
const FOCUS_ARTIFACT = { Vazarin: 'Nidri', Madurai: 'Thara', Naramon: 'Vexoric', Zenurik: 'Lorak', Unairu: 'Cogron' };
const FOCUS_ARTIFACT_WAYS = {
  Vazarin: ['Nidri Tauron Strike', 'Rift Waters', 'Eroding Rapids', 'Deathless Currents', 'Swelling Deluge'],
  Madurai: ['Thara Tauron Strike', 'Rain of Arrows', 'Surging Storm', 'Downpour', 'Overwhelming Power'],
  Naramon: ['Vexoric Tauron Strike', 'Spectral Blades', 'Flowing Strikes', 'Hungering Blades', 'Astral Cut'],
  Zenurik: ['Lorak Tauron Strike', 'Prismatic Beam', 'Spectral Pages', 'Boundless Energy', 'Brilliant Insight'],
  Unairu: ['Cogron Tauron Strike', 'Sundered Bounty', 'Seismic Impact', 'Tempered Benison', 'Great Quake'] };
// The ways the wiki draws in a hexagon (the rest in a ring; a Tauron Strike in its own frame).
const FOCUS_HEX = ['Mending Unity', 'Mending Soul', 'Enduring Tides', 'Rejuvenating Tides', 'Swelling Deluge', 'Phoenix Talons', 'Power Transfer', 'Inner Gaze', 'Eternal Gaze',
  'Power Spike', 'Affinity Spike', 'Mind Step', 'Far Sling', 'Energy Pulse', 'Inner Might', 'Void Siphon', 'Void Flow', 'Stone Skin', 'Last Gasp', 'Vengeance'];
// The waybound ways (four ranks): each can be made universal, and then counts in every school.
const FOCUS_WAYBOUND = ['Inner Gaze', 'Eternal Gaze', 'Rejuvenating Tides', 'Enduring Tides', 'Mind Step', 'Far Sling', 'Void Siphon', 'Void Flow', 'Last Gasp', 'Vengeance'];
const FOCUS_SCHOOL_OF_POLARITY = { AP_ATTACK: 'Madurai', AP_DEFENSE: 'Vazarin', AP_TACTIC: 'Naramon', AP_POWER: 'Zenurik', AP_WARD: 'Unairu' };
function focusIconUrl(name) { return '/img/focus/' + String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png'; }
function focusFrameOf(name) { return /Tauron Strike$/.test(name) ? 'ult' : FOCUS_HEX.includes(name) ? 'hex' : 'ring'; }
// A way's icon: its frame and its glyph, each a mask the page colours (CSS: .ft-icon), and behind them the hover
// smoke, eight layers the CSS paints one over another (.ft-smoke).
function focusIcon(name) {
  const smoke = el('span', { class: 'ft-smoke' }); for (let k = 0; k < 8; k++) smoke.append(el('b'));
  return el('span', { class: 'ft-icon ft-frame-' + focusFrameOf(name), 'aria-hidden': 'true' }, smoke, el('i', { class: 'ft-frame' }), el('i', { class: 'ft-glyph', style: '--ft-glyph:url("' + focusIconUrl(name) + '")' }));
}

// A school's ways from the game data with what the account has of each: Map name -> { rec, level (-1: not unlocked),
// universal, top }. Two records can share a name (an older Guardian Shell): the one unlocked, else the one with four
// ranks, is taken.
function focusTreeWays(school) {
  const table = typeof gameFiles !== 'undefined' && gameFiles && gameFiles.ExportUpgrades ? gameFiles.ExportUpgrades.ExportFocusUpgrades || [] : [];
  const f = typeof account !== 'undefined' && account && account.summary ? account.summary.focus : null;
  const have = new Map(((f && f.ways) || []).map(w => [w.id, w]));
  const out = new Map();
  for (const r of table) {
    if (!r || !r.name || FOCUS_SCHOOL_OF_POLARITY[r.polarity] !== school) continue;
    const key = String(r.name).toLowerCase(), u = have.get(r.uniqueName), old = out.get(key);
    const row = { rec: r, level: u ? Number(u.level) || 0 : -1, universal: !!(u && u.universal), top: Math.max(0, (r.levelStats || []).length - 1) };
    if (!old || (row.level >= 0 && old.level < 0) || (old.level < 0 && row.level < 0 && (r.levelStats || []).length === 4)) out.set(key, row);
  }
  return { ways: out, account: !!(f && Array.isArray(f.ways) && f.ways.length) };
}
// Whether the account holds the school's Tektolyst Artifact (its inventory's Antiques: summary.operator.artifacts), or
// has unlocked a way only the artifact opens. With no account read: no.
function focusHasArtifact(school) {
  const op = typeof account !== 'undefined' && account && account.summary ? account.summary.operator : null;
  if (op && (op.artifacts || []).some(a => a && a.school === school)) return true;
  const got = focusTreeWays(school);
  return (FOCUS_ARTIFACT_WAYS[school] || []).some(n => { const w = got.ways.get(n.toLowerCase()); return w && w.level >= 0; });
}
// The layout to draw: the whole tree with the artifact, the ten ways without it.
function focusTreeLayout(school) { return focusHasArtifact(school) ? FOCUS_TREES[school] : FOCUS_BASE[school]; }
const focusPlain = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// The tree of one school, drawn as in the game: lines between the ways, each way its icon in its frame, its name and
// its rank marks (filled for the ranks you hold; a waybound way's fourth mark a star). Gold: a way you have unlocked;
// pale: not unlocked (with no account read, every way is drawn plain). Pointing at a way, or reaching it with the
// keyboard, gives its words at the rank held (or its top rank); clicking one shows every rank's words under the tree.
// opts: { compact } (smaller, for a side panel).
const focusTreePicked = {};
function focusTreeScreen(school, opts) {
  const T = focusTreeLayout(school);
  if (!T) return null;
  const withArtifact = T === FOCUS_TREES[school];
  const o = opts || {}, got = focusTreeWays(school), byName = n => got.ways.get(String(n).toLowerCase()) || null;
  const pos = new Map(T.nodes.map(n => [n[0], n]));
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'ft-lines'); svg.setAttribute('viewBox', '0 0 ' + T.w + ' ' + T.h); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
  for (const [a, b] of T.edges) {
    const p = pos.get(a), q = pos.get(b);
    if (!p || !q) continue;
    const l = document.createElementNS(NS, 'line');
    const on = got.account && (byName(a) || {}).level >= 0 && (byName(b) || {}).level >= 0;
    l.setAttribute('x1', p[1]); l.setAttribute('y1', p[2]); l.setAttribute('x2', q[1]); l.setAttribute('y2', q[2]);
    if (on) l.setAttribute('class', 'ft-on');
    svg.append(l);
  }
  const words = w => { const ls = (w.rec.levelStats || [])[Math.max(0, w.level >= 0 ? w.level : w.top)]; return focusPlain(((ls && ls.stats) || []).join(' ')); };
  const detail = el('div', { class: 'ft-detail', role: 'status' });
  const show = name => {
    const w = byName(name);
    focusTreePicked[school] = name;
    detail.replaceChildren(...(w ? [el('b', {}, name), el('span', { class: 'dim' }, w.level >= 0 ? ' · rank ' + (w.level + 1) + ' of ' + (w.top + 1) + (w.universal ? ' · made universal' : '') : got.account ? ' · not unlocked' : ''),
      el('ol', { class: 'ft-ranks' }, ...(w.rec.levelStats || []).map((ls, i) => el('li', { class: i === w.level ? 'ft-held' : '' }, focusPlain(((ls && ls.stats) || []).join(' ')))))]
      : [el('span', { class: 'dim' }, name + ': not in the game data Pantheon has.')]));
  };
  const nodes = T.nodes.map(n => {
    const [name, x, y, big] = n, w = byName(name), wb = FOCUS_WAYBOUND.includes(name);
    const held = w ? w.level : -1, ranks = w ? w.top + 1 : (wb ? 4 : 3);
    const marks = el('span', { class: 'ft-marks', 'aria-hidden': 'true' }, ...Array.from({ length: ranks }, (_, i) => el('i', { class: (i <= held ? 'on' : '') + (wb && i === ranks - 1 ? ' star' : '') })));
    const tip = name + (w ? ': ' + words(w) : '') + (w && held >= 0 ? ' (rank ' + (held + 1) + ' of ' + ranks + (w.universal ? ', made universal' : '') + ')' : got.account ? ' (not unlocked)' : '');
    const node = el('button', { type: 'button', class: 'ft-node' + (big ? ' ft-tauron' : '') + (wb ? ' ft-waybound' : '') + (got.account ? (held < 0 ? ' ft-locked' : ' ft-unlocked') : '') + (w && w.universal ? ' ft-universal' : ''),
      style: 'left:' + (x / T.w * 100).toFixed(2) + '%;top:' + (y / T.h * 100).toFixed(2) + '%', title: tip, 'aria-label': tip, 'data-way': name, onclick: () => show(name) },
      focusIcon(name), marks, el('span', { class: 'ft-name' }, name));
    return node;
  });
  if (focusTreePicked[school] && pos.has(focusTreePicked[school])) show(focusTreePicked[school]);
  else detail.append(el('span', { class: 'dim' }, 'Click a way for what it does at each rank.'));
  // The waybound ways of the other schools, as the game lists them beside the tree: each counts here once made universal.
  const others = FOCUS_WAYBOUND.filter(n => !pos.has(n));
  const side = el('div', { class: 'ft-side' }, el('div', { class: 'ft-side-head' }, 'WAY-BOUND'),
    ...others.map(n => {
      const sc = Object.keys(FOCUS_TREES).find(s => FOCUS_TREES[s].nodes.some(x => x[0] === n)) || '';
      const w = sc ? focusTreeWays(sc).ways.get(n.toLowerCase()) : null;
      const tip = n + ' (' + sc + ')' + (w ? ': ' + words(w) : '') + (w && w.universal ? ' Made universal: counts in every school.' : got.account ? ' Not made universal: counts only in ' + sc + '.' : '');
      return el('div', { class: 'ft-side-way' + (got.account ? (w && w.universal ? ' ft-unlocked' : ' ft-locked') : ''), title: tip, 'aria-label': tip }, focusIcon(n), el('span', {}, n));
    }));
  const board = el('div', { class: 'ft-board ft-' + school.toLowerCase() + (withArtifact ? ' ft-with-artifact' : ''), style: 'aspect-ratio:' + T.w + ' / ' + T.h + ';background-image:url("/img/focus/bg-' + school.toLowerCase() + (withArtifact ? '-artifact' : '') + '.jpg")',
    role: 'group', 'aria-label': school + '\'s Focus ways as the game lays them out', 'data-focus-tree': school }, svg, ...nodes);
  const note = (got.account ? 'Gold: the ways you have unlocked, with a mark for each rank held. Pale: not unlocked yet.' : 'Read your account to see which ways you have unlocked.')
    + (withArtifact ? '' : ' ' + (FOCUS_ARTIFACT_WAYS[school] || [])[0] + ' and the four ways that change it show once you have the ' + FOCUS_ARTIFACT[school] + ' Tektolyst Artifact (from Marie).');
  // (no-names: the page's name linker leaves the way names as they are.)
  return el('div', { class: 'ft-wrap no-names' + (o.compact ? ' ft-compact' : '') }, el('div', { class: 'ft-row' }, el('div', { class: 'ft-scroll' }, board), side), detail, el('p', { class: 'dim' }, note));
}
