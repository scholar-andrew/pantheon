// The game's DARK REFRACTORY as Muninn's Dark Refractory tab (s58, plan 39 D; seen in the running game on 2026-12-08:
// pantheon-notes/design/descendia-in-game.md, captures in descendia-compare/). Three views as in the game: the
// Refractory itself (two portals), The Descendia (the tower of Infernums) and The Perita Rebellion (the three Recall
// missions and the Focus schools' Initiatives).
//
// Laid out on the same 1920 x 1080 stage as the other game screens (game-helminth.js: ghPos, ghFit). The game was
// measured on a wide screen: its centre column is kept (x -> (x - 784) * 1.634 + 960, y -> y * 1.634) and the corners
// moved in. Everything is drawn here (CSS and SVG): no picture is cut from the game but the items' own pictures.
// Pantheon descends nothing: DESCEND and the Recall cards only say what the game would do.
// Reads: the account (kairos.descent, presets, arsenal, resources), Kairos's world view (descendia), the mission
// history (accountMissions) and PantheonRefractory.
'use strict';

const refractoryState = { view: 'hub', steel: true, start: 0, offset: null, tip: null };
const DR_TIER = 103;          // a tier's height on the stage (63 game px)
const DR_RING_Y = 466;        // where the chosen starting point's ring sits on the stage
const DR_X = 607;             // the tower's centre
const DR_MEDAL_X = 1056;      // the reward medallions' centre
const DR_CARD_X = 1326;       // the starting-point cards' left edge

// Each Infernum's badge on the scene (stage px from the scene's top): the checkpoints 7 and 14 are wider discs with
// room above and below; 21 sits on the rock mound.
function drBadgeY(n) {
  let y = 592 + (n - 1) * DR_TIER;
  if (n > 7) y += 70; if (n >= 7) y += 100;
  if (n > 14) y += 70; if (n >= 14) y += 100;
  if (n >= 21) y += 120;
  return y;
}
const drRingY = n => drBadgeY(n) - 126;
const drOffsetFor = n => DR_RING_Y - drRingY(n);   // the scene's shift that puts Infernum n's ring at DR_RING_Y
const DR_SCENE_H = drBadgeY(21) + 700;

function drSvg(markup, cls) { return ghSvg(markup, cls); }
function drLeft(ms) { const m = Math.max(0, Math.floor(ms / 60000)); return m >= 1440 ? Math.floor(m / 1440) + 'd ' + Math.floor(m % 1440 / 60) + 'h' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; }

// The world view, from Kairos (null when it has not been read).
function drWorld() { return typeof kairosWorld !== 'undefined' && kairosWorld && kairosWorld.world ? kairosWorld.world : null; }

function refractoryScreen(redraw) {
  if (!account) return el('p', { class: 'dim' }, 'The Dark Refractory shows once your account is loaded.');
  if (typeof kairosWorld !== 'undefined' && kairosWorld === null && typeof loadKairosWorld === 'function') loadKairosWorld().then(redraw).catch(() => {});
  const s = refractoryState;
  const stage = el('div', { class: 'gh-stage dr-stage dr-' + s.view + ' no-names' });
  if (s.view === 'descendia') drDescendia(stage, redraw);
  else if (s.view === 'perita') drPerita(stage, redraw);
  else drHub(stage, redraw);
  // The corners as the game has them: the currencies top right, EXIT bottom right.
  stage.append(ghPos(el('div', { class: 'gh-money dr-money' }, el('span', {}, '¤ ' + Number(account.summary.credits || 0).toLocaleString()), el('span', {}, '◈ ' + Number(account.summary.platinum || 0).toLocaleString())), 1500, 40, 380, 42));
  if (s.view !== 'hub') stage.append(ghPos(el('button', { class: 'dr-btn dr-exit', type: 'button', onclick: () => { s.view = 'hub'; s.tip = null; redraw(); } }, 'EXIT'), 1770, 985, 110, 40));
  const fit = el('div', { class: 'gh-fit' }, stage);
  if (ghFitWatch) ghFitWatch.observe(fit); else requestAnimationFrame(() => ghFit(fit));
  return fit;
}

// ---------- the Refractory: the swirling backdrop and the two portals ----------
function drHub(stage, redraw) {
  stage.append(el('div', { class: 'dr-marble', 'aria-hidden': 'true' }, drMarble('a', '#ff7a2a', 7), drMarble('b', '#36e4ff', 23)),
    drSpecks('dr-speck', 70));
  // (s58) The portals are the game's own pictures (app/img/refractory, cut from the hub on 2026-12-08), faded at the
  // edges by a mask as the game's mist fades them; pic: [left, top, width, height] from the button's corner.
  const portal = (id, name, x, cls, pic) => {
    const b = el('button', { class: 'dr-portal ' + cls, type: 'button', 'aria-label': 'Open ' + name, onclick: () => { refractoryState.view = id; refractoryState.offset = null; redraw(); } },
      el('img', { class: 'dr-portal-pic', src: '/img/refractory/portal-' + id + '.jpg', alt: '', decoding: 'async', style: 'left:' + pic[0] + 'px;top:' + pic[1] + 'px;width:' + pic[2] + 'px;height:' + pic[3] + 'px' }),
      el('span', { class: 'dr-portal-mist', 'aria-hidden': 'true' }),
      drSvg('<svg viewBox="0 0 400 90" width="460" height="104"><g fill="none" stroke="#d8b46a" stroke-width="2"><path d="M8 6 C30 30 40 40 40 40"/><path d="M392 6 C370 30 360 40 360 40"/><path d="M40 72 H180 L200 86 L220 72 H360"/><path d="M34 40 L46 40 M354 40 L366 40"/></g><path d="M200 80 l5 6 -5 6 -5 -6z" fill="#d8b46a"/></svg>', 'dr-scroll'),
      el('span', { class: 'dr-portal-name' }, name));
    return ghPos(b, x, 120, 460, 780);
  };
  // Measured in the game: the portals' middles sit at x 422 and 1501 of 1920, their names at y 830.
  stage.append(portal('descendia', 'THE DESCENDIA', 192, 'dr-portal-fire', [-72, 20, 600, 660]), portal('perita', 'THE PERITA REBELLION', 1271, 'dr-portal-ice', [-151, 0, 760, 680]),
    ghPos(el('p', { class: 'dr-hub-note' }, 'The Operator stands between the two. Pick a portal to see this week\'s tower or the Recall missions.'), 760, 420, 400),
    ghPos(el('span', { class: 'dr-btn dr-btn-flat', 'aria-hidden': 'true' }, 'SANCTUM ANATOMICA'), 1480, 985, 276, 40),
    ghPos(el('span', { class: 'dr-btn dr-btn-flat', 'aria-hidden': 'true' }, 'EXIT'), 1770, 985, 110, 40));
}
// The swirling marble: fractal noise cut into thin contour lines (the oil-on-water veins), drawn once and turned slowly.
function drMarble(id, colour, seed) {
  const f = 'dr-mf-' + id;
  const bands = []; for (let i = 0; i < 72; i++) bands.push(i % 9 === 4 || i % 9 === 5 ? 1 : 0);   // (s58) two bands: the game's veins are broad and soft
  return drSvg('<svg viewBox="0 0 1400 1400" width="2800" height="2800" preserveAspectRatio="none"><defs><filter id="' + f + '" x="0" y="0" width="100%" height="100%">' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.0032" numOctaves="4" seed="' + seed + '"/>' +
    '<feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.3"/>' +
    '<feComponentTransfer><feFuncA type="discrete" tableValues="' + bands.join(' ') + '"/></feComponentTransfer>' +
    '<feGaussianBlur stdDeviation="2.6" result="v"/><feFlood flood-color="' + colour + '"/><feComposite operator="in" in2="v"/></filter></defs>' +
    '<rect width="1400" height="1400" filter="url(#' + f + ')"/></svg>', 'dr-veins dr-veins-' + id);
}
function drSpecks(cls, n) {
  const box = el('div', { class: 'dr-specks', 'aria-hidden': 'true' });
  for (let i = 0; i < n; i++) {
    const p = el('span', { class: cls });
    p.style.left = Math.round(Math.random() * 1920) + 'px'; p.style.top = Math.round(300 + Math.random() * 800) + 'px';
    p.style.animationDelay = (-Math.random() * 14).toFixed(2) + 's'; p.style.animationDuration = (9 + Math.random() * 9).toFixed(2) + 's';
    p.style.setProperty('--dx', Math.round(Math.random() * 120 - 60) + 'px');
    if (cls === 'dr-speck') {
      // (s58, the game's hub frame by frame) bright cyan slivers in loose clusters, mostly in the upper half, that
      // drift sideways and flicker, rather than dots rising.
      const cx = [300, 700, 1200, 1650][i % 4], cy = [260, 160, 120, 300][i % 4];
      p.style.left = Math.round(cx + (Math.random() - 0.5) * 520) + 'px'; p.style.top = Math.round(cy + (Math.random() - 0.3) * 420) + 'px';
      p.style.width = Math.round(6 + Math.random() * 22) + 'px'; p.style.height = Math.round(2 + Math.random() * 4) + 'px';
      p.style.setProperty('--rot', Math.round(Math.random() * 180) + 'deg'); p.style.setProperty('--dx', Math.round(Math.random() * 160 - 80) + 'px');
      p.style.animationDuration = (4 + Math.random() * 5).toFixed(2) + 's'; p.style.animationDelay = (-Math.random() * 9).toFixed(2) + 's';
    }
    box.append(p);
  }
  return box;
}

// ---------- The Descendia ----------
function drDescendia(stage, redraw) {
  const s = refractoryState, R = PantheonRefractory;
  const t = R.tower(drWorld(), (account.kairos && account.kairos.descent) || [], Date.now(), s.steel);
  if (s.start >= t.starts.length) s.start = 0;
  const start = t.starts[s.start];
  if (s.offset == null) s.offset = drOffsetFor(start.floor);
  stage.append(drRock());
  const scene = el('div', { class: 'dr-scene' });
  scene.style.height = DR_SCENE_H + 'px';
  scene.style.transform = 'translateY(' + s.offset + 'px)';
  // The fire behind the tower, the floating rocks, the embers.
  scene.append(drFire(), drDebris());
  // The crown on Infernum 1: a wide copper disc ringed with gold spears, a gold cage spire on it, a white-hot light.
  scene.append(ghPos(drCrown(), DR_X - 210, drBadgeY(1) - 460, 420, 400),
    ghPos(el('span', { class: 'dr-bloom', 'aria-hidden': 'true' }), DR_X - 130, drBadgeY(1) - 330, 260, 260));
  for (const f of t.floors) scene.append(drTier(f, t, redraw));
  // The base: the crater of Infernum 21 on its mound, and the lava pool under everything.
  scene.append(ghPos(drBase(), DR_X - 807, drBadgeY(21) - 330, 2320, 1150),
    ghPos(el('div', { class: 'dr-tier dr-tier-base', 'aria-hidden': 'true' }, el('span', { class: 'dr-band' }), el('span', { class: 'dr-disc' }), el('span', { class: 'dr-crater' })), DR_X - 330, drBadgeY(21) - 200, 660, 420),
    // Rocks of the mound in front of the drum's lower sides (they use drBase's gradient and filters).
    ghPos(drSvg('<svg viewBox="0 0 2320 1150" width="2320" height="1150"><g filter="url(#drb-rough)" fill="url(#drb-rock)">'
      + '<path d="M380 660 L420 540 L470 500 L500 420 L560 380 L600 430 L640 470 L660 560 L700 660 Z"/>'
      + '<path d="M940 660 L960 560 L990 480 L1040 400 L1090 440 L1130 500 L1170 520 L1210 600 L1250 660 Z"/></g>'
      + '<g class="dr-cracks"><path d="M470 560 L520 520 L560 540 M1020 520 L1070 500 L1110 560" fill="none" stroke="#ffa21a" stroke-width="3" filter="url(#drb-rough)"/></g></svg>', 'dr-rocks'), DR_X - 807, drBadgeY(21) - 330, 2320, 1150));
  // The ring of blades round the chosen starting point, with its spear line and the line to its card.
  const ry = drRingY(start.floor);
  scene.append(ghPos(drSvg(drRingSvg(), 'dr-ring'), DR_X - 380, ry - 150, 760, 330),
    ghPos(el('span', { class: 'dr-line dr-card-line' }, el('i', {})), DR_X + 260, ry - 1, DR_CARD_X - DR_X - 260, 3));
  // The starting points' cards, and under the open one the switch, DESCEND, the reset and Respawns.
  for (const [i, sp] of t.starts.entries()) scene.append(...drCard(sp, i === s.start, t, redraw));
  stage.append(scene);
  // The embers drift over everything, fixed to the screen.
  stage.append(drSpecks('dr-ember', 40));
  // The chevrons: each jumps to the next starting point (or the one before).
  const jump = d => { const n = s.start + d; if (n < 0 || n >= t.starts.length) return; s.start = n; s.offset = drOffsetFor(t.starts[n].floor); s.tip = null; redraw(); };
  stage.append(ghPos(el('button', { class: 'dr-chev dr-chev-up', type: 'button', 'aria-label': 'The starting point above', disabled: s.start === 0 ? '' : null, onclick: () => jump(-1) }, drChevSvg(true)), DR_X - 60, 40, 120, 60),
    ghPos(el('button', { class: 'dr-chev dr-chev-down', type: 'button', 'aria-label': 'The starting point below', disabled: s.start === t.starts.length - 1 ? '' : null, onclick: () => jump(1) }, drChevSvg(false)), DR_X - 60, 958, 120, 60));
  // The wheel scrolls the scene (clamped to the tower), as in the game; the ring stays on its starting point.
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    s.offset = Math.max(1080 - DR_SCENE_H, Math.min(drOffsetFor(1), s.offset - e.deltaY));
    scene.classList.add('dr-scene-free'); scene.style.transform = 'translateY(' + s.offset + 'px)';
  }, { passive: false });
  stage.append(drLoadout());
  refractoryTipBox(stage);
  if (!t.known) stage.append(ghPos(el('p', { class: 'dr-note' }, 'This week\'s rewards show once your account is read after you open The Descendia in the game. Until then the medallions mark where the rewards are.'), 40, 1000, 900));
}
function drChevSvg(up) {
  return drSvg('<svg viewBox="0 0 120 60" width="120" height="60"><path d="' + (up ? 'M10 52 C40 40 52 20 60 6 C68 20 80 40 110 52 C80 44 66 34 60 24 C54 34 40 44 10 52Z' : 'M10 8 C40 20 52 40 60 54 C68 40 80 20 110 8 C80 16 66 26 60 36 C54 26 40 16 10 8Z') + '" fill="#f3e2c4" stroke="#fff" stroke-width="1"/></svg>', 'dr-chev-svg');
}
// The column of fire: a wide soft plume behind the tower with smoke billowing up through it, and bright flames
// licking up the drums' sides, each rising and flickering at its own pace.
function drFire() {
  const top = drBadgeY(1) - 720, h = drBadgeY(21) - top + 200;
  const f = el('div', { class: 'dr-fire', 'aria-hidden': 'true' },
    el('span', { class: 'dr-plume' }), el('span', { class: 'dr-plume-core' }),
    el('span', { class: 'dr-billows' }, el('span', { class: 'dr-billow' }), el('span', { class: 'dr-billow dr-billow-2' })));
  let seed = 7;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let y = 600; y < h - 100; y += 44) {
    for (const side of [-1, 1]) {
      const t = el('span', { class: 'dr-tongue' });
      const w = 70 + rnd() * 70, x = 430 + side * (165 + rnd() * 45);
      t.style.width = Math.round(w) + 'px'; t.style.height = Math.round(130 + rnd() * 140) + 'px';
      t.style.left = Math.round(x - w / 2) + 'px'; t.style.top = Math.round(y - 100) + 'px';
      t.style.animationDuration = (1.1 + rnd() * 1.2).toFixed(2) + 's, ' + (0.5 + rnd() * 0.6).toFixed(2) + 's';
      t.style.animationDelay = (-rnd() * 3).toFixed(2) + 's, ' + (-rnd() * 2).toFixed(2) + 's';
      f.append(t);
    }
  }
  // Over the crown the plume's tips rise freely.
  for (let i = 0; i < 9; i++) {
    const t = el('span', { class: 'dr-tongue dr-tongue-core' });
    const w = 160 + rnd() * 160;
    t.style.width = Math.round(w) + 'px'; t.style.height = Math.round(280 + rnd() * 260) + 'px';
    t.style.left = Math.round(430 + (rnd() - .5) * 260 - w / 2) + 'px'; t.style.top = Math.round(140 + rnd() * 380) + 'px';
    t.style.animationDuration = (2.2 + rnd() * 1.6).toFixed(2) + 's, ' + (0.9 + rnd() * 0.8).toFixed(2) + 's';
    t.style.animationDelay = (-rnd() * 4).toFixed(2) + 's, ' + (-rnd() * 2).toFixed(2) + 's';
    f.append(t);
  }
  return ghPos(f, DR_X - 430, top, 860, h);
}
// The rock behind the tower: dark red mottled stone with a web of fine dark veins, as the game's.
function drRock() {
  const bands = []; for (let i = 0; i < 64; i++) bands.push(i % 8 === 3 ? 1 : 0);
  return el('div', { class: 'dr-rock', 'aria-hidden': 'true' }, drSvg('<svg viewBox="0 0 1920 1080" width="1920" height="1080"><defs>'
    + '<radialGradient id="drr-g" cx=".42" cy=".42" r=".8"><stop offset="0" stop-color="#641410"/><stop offset=".55" stop-color="#4c0c0a"/><stop offset="1" stop-color="#260404"/></radialGradient>'
    + '<linearGradient id="drr-top" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".35" stop-color="#000" stop-opacity="0"/></linearGradient><filter id="drr-mottle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="5" seed="11"/>'
    + '<feColorMatrix type="matrix" values="0 0 0 0 .08  0 0 0 0 .01  0 0 0 0 .01  0 0 1.4 0 -.6"/></filter>'
    + '<filter id="drr-light" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004" numOctaves="3" seed="5"/>'
    + '<feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .1  0 0 0 0 .08  1.2 0 0 0 -.72"/></filter>'
    + '<filter id="drr-veins" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency="0.0036" numOctaves="2" seed="3"/>'
    + '<feColorMatrix type="matrix" values="0 0 0 0 .06  0 0 0 0 0  0 0 0 0 0  -16 0 0 0 1.25"/><feGaussianBlur stdDeviation=".6"/></filter>'
    + '<filter id="drr-fine" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency="0.009" numOctaves="2" seed="8"/>'
    + '<feColorMatrix type="matrix" values="0 0 0 0 .06  0 0 0 0 0  0 0 0 0 0  -20 0 0 0 1.2"/></filter></defs>'
    + '<rect width="1920" height="1080" fill="url(#drr-g)"/><rect width="1920" height="1080" filter="url(#drr-light)"/><rect width="1920" height="1080" filter="url(#drr-mottle)"/>'
    + '<rect width="1920" height="1080" filter="url(#drr-veins)"/><rect width="1920" height="1080" filter="url(#drr-fine)" opacity=".6"/><rect width="1920" height="1080" fill="url(#drr-top)"/></svg>', 'dr-rock-svg'));
}
// The crown on Infernum 1 (in a 420 x 400 box): the copper disc with its rings, the gold spears round its rim, the
// gold cage spire on it, and the white-hot light at its heart.
let drCrownCache = null;
function drCrown() {
  if (!drCrownCache) {
    const cx = 210, dy = 273, rx = 159, ry = 41, side = 50;
    const spear = (a, len, down) => {
      const x = cx + rx * .97 * Math.cos(a), y = dy + ry * .97 * Math.sin(a);
      const top = y - len, lean = Math.cos(a) * 6;
      return '<path d="M' + x.toFixed(1) + ' ' + (y + (down || 0)).toFixed(1) + ' L' + (x + lean).toFixed(1) + ' ' + top.toFixed(1) + '"/>'
        + '<path class="dr-spear-tip" d="M' + (x + lean).toFixed(1) + ' ' + (top - 12).toFixed(1) + ' l6 18 h-12z M' + (x + lean * .3 - 7).toFixed(1) + ' ' + (y - len * .3).toFixed(1) + ' h14 v3 h-14z"/>';
    };
    let back = '', front = '';
    const lens = [62, 84, 70, 92, 66, 88, 74, 96, 64, 86, 72, 90];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + .2;
      if (Math.sin(a) < 0) back += spear(a, lens[i] * .8, 0); else front += spear(a, lens[i], 34);
    }
    let bars = '';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8, c = Math.cos(a), sn = Math.sin(a);
      const x0 = cx + 69 * c, y0 = 249 + 12 * sn, x1 = cx + 50 * c, y1 = 95 + 9 * sn;
      bars += '<path d="M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' L' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L' + x1.toFixed(1) + ' ' + (y1 - 34).toFixed(1) + '"/>'
        + '<path class="dr-spear-tip" d="M' + x1.toFixed(1) + ' ' + (y1 - 46).toFixed(1) + ' l4 13 h-8z"/>';
    }
    drCrownCache = '<svg viewBox="0 0 420 400" width="420" height="400"><defs>'
      + '<radialGradient id="drc-face" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#ffd8a0"/><stop offset=".25" stop-color="#e89050"/><stop offset=".7" stop-color="#b8582c"/><stop offset="1" stop-color="#7a2e16"/></radialGradient>'
      + '<linearGradient id="drc-side" x1="0" x2="1"><stop offset="0" stop-color="#2a0a06"/><stop offset=".3" stop-color="#7a301c"/><stop offset=".55" stop-color="#9a4a2c"/><stop offset=".8" stop-color="#6a2614"/><stop offset="1" stop-color="#220804"/></linearGradient>'
      + '<radialGradient id="drc-light"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="#fffbe8"/><stop offset=".5" stop-color="#ffe6a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient></defs>'
      // The pedestal the disc stands on, a step wider, filling down to Infernum 1's plate.
      + '<path d="M22 330 V372 A188 36 0 0 0 398 372 V330Z" fill="url(#drc-side)" stroke="#1e0604" stroke-width="2"/>'
      + '<path d="M22 352 A188 36 0 0 0 398 352" fill="none" stroke="#2a0a06" stroke-width="3"/>'
      + '<ellipse cx="210" cy="330" rx="188" ry="36" fill="#6a2a18" stroke="#a85a3a" stroke-width="2"/><ellipse cx="210" cy="332" rx="168" ry="30" fill="none" stroke="#3a1008" stroke-width="3"/>'
      + '<g class="dr-gold" stroke-width="5">' + back + '</g>'
      // The disc: its side band, then its ringed top face.
      + '<path d="M' + (cx - rx) + ' ' + dy + ' V' + (dy + side) + ' A' + rx + ' ' + ry + ' 0 0 0 ' + (cx + rx) + ' ' + (dy + side) + ' V' + dy + 'Z" fill="url(#drc-side)" stroke="#1e0604" stroke-width="2"/>'
      + '<path d="M' + (cx - rx) + ' ' + (dy + 18) + ' A' + rx + ' ' + ry + ' 0 0 0 ' + (cx + rx) + ' ' + (dy + 18) + '" fill="none" stroke="#3a1008" stroke-width="3"/>'
      + '<ellipse cx="' + cx + '" cy="' + dy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#drc-face)" stroke="#c87a48" stroke-width="2.5"/>'
      + '<g fill="none" stroke="#7a2e16" stroke-width="2.2" opacity=".85"><ellipse cx="' + cx + '" cy="' + dy + '" rx="134" ry="34"/><ellipse cx="' + cx + '" cy="' + dy + '" rx="104" ry="26"/><ellipse cx="' + cx + '" cy="' + dy + '" rx="72" ry="18"/></g>'
      + '<g fill="none" stroke="#f0b070" stroke-width="1.2" opacity=".6"><ellipse cx="' + cx + '" cy="' + (dy + 2) + '" rx="120" ry="30"/><ellipse cx="' + cx + '" cy="' + (dy + 2) + '" rx="88" ry="22"/></g>'
      // The cage: its bars, two rings and the tall middle spike.
      + '<g class="dr-gold" stroke-width="3.4">' + bars + '<ellipse cx="' + cx + '" cy="95" rx="50" ry="9" fill="none"/><ellipse cx="' + cx + '" cy="172" rx="60" ry="11" fill="none"/>'
      + '<path d="M' + cx + ' 262 V22"/><path class="dr-spear-tip" d="M' + cx + ' 4 l5 20 h-10z"/></g>'
      + '<g class="dr-gold" stroke-width="5.6">' + front + '</g>'
      + '<g class="dr-rays" stroke="#fff8e0" stroke-width="2" opacity=".55"><path d="M210 260 L150 196 M210 260 L270 196 M210 260 L120 250 M210 260 L300 250 M210 260 L170 300 M210 260 L252 302 M210 260 L210 180"/></g>'
      + '<ellipse class="dr-core" cx="' + cx + '" cy="260" rx="74" ry="52" fill="url(#drc-light)"/></svg>';
  }
  return drSvg(drCrownCache, 'dr-crown');
}
// The ring of blades round the chosen starting point (in a 760 x 330 box, the line at y 150): two thick ivory
// crescents above and two below, a spear line out to the left with a star where it meets them.
function drRingSvg() {
  const star = (x, y, r) => '<path d="M' + x + ' ' + (y - r) + ' Q' + (x + 2) + ' ' + (y - 2) + ' ' + (x + r) + ' ' + y + ' Q' + (x + 2) + ' ' + (y + 2) + ' ' + x + ' ' + (y + r) + ' Q' + (x - 2) + ' ' + (y + 2) + ' ' + (x - r) + ' ' + y + ' Q' + (x - 2) + ' ' + (y - 2) + ' ' + x + ' ' + (y - r) + 'Z" fill="#fffaf0"/>';
  return '<svg viewBox="0 0 760 330" width="760" height="330"><defs><linearGradient id="drblade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff6e6"/><stop offset="1" stop-color="#e8d4b8"/></linearGradient></defs>'
    + '<g fill="url(#drblade)" fill-opacity=".38" stroke="#fffaf2" stroke-width="5" stroke-linejoin="round">'
    + '<path d="M58 140 C64 80 150 26 238 8 C178 40 118 86 90 140 Z"/><path d="M702 140 C696 80 610 26 522 8 C582 40 642 86 670 140 Z"/>'
    + '<path d="M58 162 C70 250 250 312 432 306 C292 290 130 246 90 162 Z"/><path d="M702 162 C690 250 520 312 336 306 C470 290 630 246 670 162 Z"/></g>'
    + '<path d="M0 151 H62 M698 151 H760" stroke="#f3e6cc" stroke-width="3"/>' + star(64, 151, 16) + star(696, 151, 16) + '</svg>';
}
// The dark rock chunks round the lower tower, drifting slowly.
function drDebris() {
  const box = el('div', { class: 'dr-debris', 'aria-hidden': 'true' });
  const spots = [[-330, 6], [-280, 9.4], [-360, 11.2], [260, 10.1], [310, 12.6], [-300, 13.5], [-250, 15.3], [300, 16.4], [-380, 17.6], [340, 18.7], [-290, 19.5], [280, 20.2]];
  for (const [dx, at] of spots) {
    const r = el('span', { class: 'dr-chunk' });
    r.style.left = (DR_X + dx) + 'px'; r.style.top = Math.round(drBadgeY(Math.floor(at)) + (at % 1) * DR_TIER) + 'px';
    r.style.animationDelay = (-at * 1.7).toFixed(1) + 's';
    box.append(r);
  }
  return box;
}
// One Infernum: its disc with the thorns, its badge, and its reward medallion on a line.
function drTier(f, t, redraw) {
  const n = f.floor, y = drBadgeY(n), check = n === 7 || n === 14, base = n === 21;
  const reached = n <= t.claimed + 1;
  const parts = [];
  if (!base) {
    const tier = el('div', { class: 'dr-tier' + (check ? ' dr-tier-check' : '') + (n === 1 ? ' dr-tier-top' : ''), 'aria-hidden': 'true' },
      drSvg(drDrum(check ? 192 : 92, check ? DR_TIER + 210 : DR_TIER + 60, check), 'dr-drum'), check ? el('span', { class: 'dr-eye' }) : null);
    // The lower drums stand in front of the ones above: each one's plate covers the foot of the drum over it.
    tier.style.zIndex = String(40 + n);
    // A checkpoint drum is taller: it fills the room left above and below it.
    if (check) parts.push(ghPos(tier, DR_X - 250, y - 192, 500, DR_TIER + 210));
    else parts.push(ghPos(tier, DR_X - 250, y - 92, 500, DR_TIER + 60));
  }
  // Pantheon's own note on what the Infernum holds (the game shows nothing on a tier): its mode, its penance or boss.
  const what = [f.mode ? f.mode.name + (f.mode.guessed ? ' [?]' : '') : null, f.boss ? 'against ' + f.boss : f.penance ? 'Penance: ' + f.penance + ' [?]' : null].filter(Boolean).join(' · ');
  const badge = el('button', { class: 'dr-badge' + (reached ? ' dr-badge-on' : '') + (f.done ? ' dr-badge-done' : ''), type: 'button',
    'aria-label': 'Infernum ' + n + (what ? ': ' + what : '') + (f.done ? ', claimed this week' : ''),
    onmouseenter: () => drShowTip({ kind: 'floor', floor: f, what }), onmouseleave: drHideTip, onfocus: () => drShowTip({ kind: 'floor', floor: f, what }), onblur: drHideTip },
    drSvg(drBadgeSvg(reached), 'dr-badge-svg'), el('span', { class: 'dr-badge-n' }, String(n)));
  parts.push(ghPos(badge, DR_X - 40, y - 28, 80, 56));
  if (f.reward.kind) {
    const my = base ? drRingY(21) : y - 22;
    const mx = base ? 1210 : DR_MEDAL_X;
    if (base) { /* on the ring's line: no line of its own */ } else parts.push(ghPos(el('span', { class: 'dr-line' }, el('i', {})), DR_X + 130, my, DR_MEDAL_X - DR_X - 194, 3));
    const item = f.reward.items[0] || null;
    const locked = !f.done && n > t.claimed;
    const medal = el('button', { class: 'dr-medal' + (locked ? ' dr-medal-locked' : ''), type: 'button',
      'aria-label': 'Infernum ' + n + ' reward: ' + (item ? item.count + ' x ' + drItemName(item.id) : 'not known yet'),
      onmouseenter: () => drShowTip({ kind: 'reward', floor: f, item }), onmouseleave: drHideTip, onfocus: () => drShowTip({ kind: 'reward', floor: f, item }), onblur: drHideTip },
      drSvg(drMedalFrame(), 'dr-medal-frame'),
      el('span', { class: 'dr-medal-pic' }, item ? gameScreenPic(item.id.replace('/StoreItems/', '/'), 'l', drItemName(item.id)) : el('span', { class: 'dr-medal-blank' }, '?')),
      locked ? drSvg('<svg viewBox="0 0 24 40" width="24" height="40"><circle cx="12" cy="7" r="5" fill="none" stroke="#f4f0ea" stroke-width="2.5"/><path d="M12 12 C21 12 22 22 12 38 C2 22 3 12 12 12Z" fill="#f4f0ea"/><circle cx="12" cy="21" r="3" fill="#2a1010"/><path d="M12 22 V29" stroke="#2a1010" stroke-width="2.4"/></svg>', 'dr-pin') : null);
    parts.push(ghPos(medal, mx - 64, my - 64, 128, 128));
  }
  return el('div', { class: 'dr-floor', 'data-floor': String(n) }, ...parts);
}
// One drum (in a 500-wide box; the badge at height b): its wide plate on top seen from above, its dark body with
// panels and glowing slits, and the black wrought-iron brackets on both sides: an arm out at the badge's height
// ending in curls, and a rib bowing out down to the next arm.
const drDrumCache = {};
function drDrum(b, h, check) {
  const key = b + ':' + h;
  if (drDrumCache[key]) return drDrumCache[key];
  const cx = 250, py = check ? 40 : b - 42, bw = check ? 165 : 150, pw = check ? 212 : 196, arm = b + 18;
  let slits = '';
  for (const [dx, wd] of [[-96, 4], [96, 4]]) slits += '<rect x="' + (cx + dx - wd / 2) + '" y="' + (py + 34) + '" width="' + wd + '" height="' + (h - py - 60) + '" rx="2" fill="url(#drd-slit)"/>';
  const side = d => {
    const X = v => (cx + d * v).toFixed(0);
    return '<path d="M' + X(bw - 4) + ' ' + (arm - 4) + ' L' + X(222) + ' ' + (arm - 5) + ' C' + X(236) + ' ' + (arm - 8) + ' ' + X(244) + ' ' + (arm - 20) + ' ' + X(236) + ' ' + (arm - 30)
      + ' C' + X(232) + ' ' + (arm - 22) + ' ' + X(226) + ' ' + (arm - 14) + ' ' + X(216) + ' ' + (arm - 11) + ' L' + X(bw - 4) + ' ' + (arm - 10) + 'Z"/>'
      + '<path d="M' + X(bw - 4) + ' ' + (arm + 4) + ' L' + X(222) + ' ' + (arm + 5) + ' C' + X(236) + ' ' + (arm + 8) + ' ' + X(246) + ' ' + (arm + 20) + ' ' + X(238) + ' ' + (arm + 32)
      + ' C' + X(232) + ' ' + (arm + 22) + ' ' + X(226) + ' ' + (arm + 15) + ' ' + X(216) + ' ' + (arm + 11) + ' L' + X(bw - 4) + ' ' + (arm + 10) + 'Z"/>'
      + '<path d="M' + X(206) + ' ' + arm + ' C' + X(186) + ' ' + (arm + 30) + ' ' + X(184) + ' ' + (arm + 70) + ' ' + X(202) + ' ' + (arm + DR_TIER - 6)
      + ' L' + X(194) + ' ' + (arm + DR_TIER - 4) + ' C' + X(174) + ' ' + (arm + 70) + ' ' + X(176) + ' ' + (arm + 30) + ' ' + X(196) + ' ' + arm + 'Z"/>'
      + '<path d="M' + X(212) + ' ' + (arm - 7) + ' l' + (d * 8) + ' -16 l' + (d * 3) + ' 15Z M' + X(186) + ' ' + (arm + 40) + ' l' + (-d * 12) + ' 4 l' + (d * 11) + ' 6Z"/>';
  };
  drDrumCache[key] = '<svg viewBox="0 0 500 ' + (h + 120) + '" width="500" height="' + (h + 120) + '"><defs>'
    + '<linearGradient id="drd-body" x1="0" x2="1"><stop offset="0" stop-color="#1c0604"/><stop offset=".22" stop-color="#4a1a10"/><stop offset=".5" stop-color="#6e2c1c"/><stop offset=".78" stop-color="#4a1a10"/><stop offset="1" stop-color="#1c0604"/></linearGradient>'
    + '<linearGradient id="drd-plate" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7a3a28"/><stop offset=".5" stop-color="#4e1c12"/><stop offset="1" stop-color="#2e0e08"/></linearGradient>'
    + '<linearGradient id="drd-rim" x1="0" x2="1"><stop offset="0" stop-color="#160402"/><stop offset=".3" stop-color="#4a1a10"/><stop offset=".5" stop-color="#5e2416"/><stop offset=".7" stop-color="#4a1a10"/><stop offset="1" stop-color="#160402"/></linearGradient>'
    + '<linearGradient id="drd-slit" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e88a30" stop-opacity=".8"/><stop offset=".5" stop-color="#a03a0c" stop-opacity=".6"/><stop offset="1" stop-color="#3a0c04" stop-opacity=".3"/></linearGradient></defs>'
    // The body, down to the next drum's plate.
    + '<path d="M' + (cx - bw) + ' ' + py + ' V' + (h + 20) + ' H' + (cx + bw) + ' V' + py + 'Z" fill="url(#drd-body)"/>'
    + '<g fill="#1a0604" opacity=".7"><rect x="' + (cx - 108) + '" y="' + (py + 28) + '" width="34" height="' + (h - py - 48) + '"/><rect x="' + (cx + 74) + '" y="' + (py + 28) + '" width="34" height="' + (h - py - 48) + '"/>'
    + '<rect x="' + (cx - 40) + '" y="' + (py + 28) + '" width="80" height="' + (h - py - 48) + '" opacity=".5"/></g>' + slits
    + '<path d="M' + (cx - bw) + ' ' + (py + 30) + ' A' + bw + ' 20 0 0 0 ' + (cx + bw) + ' ' + (py + 30) + '" fill="none" stroke="#120302" stroke-width="5" opacity=".7"/>'
    // The plate: its front band, then its top face with a lit rim.
    + '<path d="M' + (cx - pw) + ' ' + py + ' V' + (py + 16) + ' A' + pw + ' 24 0 0 0 ' + (cx + pw) + ' ' + (py + 16) + ' V' + py + 'Z" fill="url(#drd-rim)" stroke="#120302" stroke-width="1.5"/>'
    + '<path d="M' + (cx - pw) + ' ' + (py + 7) + ' A' + pw + ' 24 0 0 0 ' + (cx + pw) + ' ' + (py + 7) + '" fill="none" stroke="#7a3a26" stroke-width="1.5" opacity=".7"/>'
    + '<ellipse cx="' + cx + '" cy="' + py + '" rx="' + pw + '" ry="24" fill="url(#drd-plate)" stroke="#9a5036" stroke-width="2"/>'
    // A raised step on the plate, as the game's drums are stepped.
    + '<path d="M' + (cx - pw + 30) + ' ' + (py - 9) + ' V' + (py + 1) + ' A' + (pw - 30) + ' 18 0 0 0 ' + (cx + pw - 30) + ' ' + (py + 1) + ' V' + (py - 9) + 'Z" fill="url(#drd-rim)" stroke="#120302" stroke-width="1.2"/>'
    + '<ellipse cx="' + cx + '" cy="' + (py - 9) + '" rx="' + (pw - 30) + '" ry="18" fill="url(#drd-plate)" stroke="#a85a3e" stroke-width="1.6"/>'
    + '<ellipse cx="' + cx + '" cy="' + (py - 8) + '" rx="' + (pw - 58) + '" ry="12" fill="none" stroke="#3a120a" stroke-width="2.5"/>'
    + '<g fill="#0c0302" stroke="#3a160e" stroke-width="2.4" stroke-linejoin="round">' + side(-1) + side(1) + '</g></svg>';
  return drDrumCache[key];
}
// An Infernum's badge (in a 200 x 64 box, the diamond in the middle): a maroon diamond edged in gold, with spiky gold
// thorn filigree out to both sides and up and down; darker until it is reached.
function drBadgeSvg(on) {
  const g = on ? '#e8b84a' : '#6a4a28', g2 = on ? '#b88a32' : '#4a321c';
  const twig = d => {
    const X = v => (100 + d * v).toFixed(0);
    return '<path d="M' + X(34) + ' 32 C' + X(50) + ' 30 ' + X(62) + ' 24 ' + X(84) + ' 22 C' + X(70) + ' 27 ' + X(58) + ' 31 ' + X(46) + ' 33 C' + X(58) + ' 35 ' + X(70) + ' 39 ' + X(84) + ' 44 C' + X(62) + ' 42 ' + X(50) + ' 36 ' + X(34) + ' 34Z"/>'
      + '<path d="M' + X(52) + ' 29 l' + (d * 4) + ' -11 l' + (d * 2) + ' 10Z M' + X(52) + ' 37 l' + (d * 4) + ' 11 l' + (d * 2) + ' -10Z M' + X(70) + ' 26 l' + (d * 6) + ' -8 l' + (d * 0) + ' 7Z M' + X(70) + ' 40 l' + (d * 6) + ' 8 l0 -7Z"/>';
  };
  return '<svg viewBox="0 0 200 64" width="240" height="77"><g fill="' + g + '">' + twig(-1) + twig(1)
    + '<path d="M100 0 l4 8 h-8z M100 64 l4 -8 h-8z"/></g>'
    + '<path d="M100 5 L134 33 L100 61 L66 33Z" fill="' + (on ? '#4a0e0c' : '#2a0a08') + '" stroke="' + g + '" stroke-width="3"/>'
    + '<path d="M100 11 L127 33 L100 55 L73 33Z" fill="none" stroke="' + g2 + '" stroke-width="1.4"/></svg>';
}
// The medallion's frame: a dark disc in a bronze ring set with small thorns, and four white cloud-like claws sitting
// on the ring at the diagonals.
let drMedalCache = null;
function drMedalFrame() {
  if (drMedalCache) return drMedalCache;
  let claws = '', thorns = '';
  const at = (a, r, w) => { const c = Math.cos(a), s = Math.sin(a); return (64 + c * r - s * w).toFixed(1) + ' ' + (64 + s * r + c * w).toFixed(1); };
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (i % 4 === 2) continue;
    const L = i % 4 === 0 ? 10 : 6;
    thorns += '<path d="M' + at(a, 55, -3.5) + ' L' + at(a, 57 + L, 0) + ' L' + at(a, 55, 3.5) + 'Z"/>';
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const lobe = (r, w, k) => { const [x, y] = at(a, r, w).split(' ').map(Number); return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + k + '"/>'; };
    claws += '<g>' + lobe(57, 0, 5.5) + lobe(61, -5, 4.2) + lobe(61, 5, 4.2) + lobe(53, -5.5, 3.8) + lobe(53, 5.5, 3.8) + lobe(65, 0, 3.6) + '</g>';
  }
  drMedalCache = '<svg viewBox="0 0 128 128" width="128" height="128"><g fill="#4a2e1e" stroke="#9a6a48" stroke-width="1">' + thorns + '</g>'
    + '<circle cx="64" cy="64" r="54" fill="#120a0a"/><circle cx="64" cy="64" r="54" fill="none" stroke="#8a5a3c" stroke-width="4"/>'
    + '<circle cx="64" cy="64" r="56" fill="none" stroke="#c8946a" stroke-width="1"/><circle cx="64" cy="64" r="50.5" fill="none" stroke="#3a2418" stroke-width="2"/>'
    + '<g fill="#fbf6ee" stroke="#d8ccc0" stroke-width=".8">' + claws + '</g></svg>';
  return drMedalCache;
}
function drItemName(id) {
  const row = gameScreenRow(String(id).replace('/StoreItems/', '/')) || gameScreenRow(id);
  return (row && row.name) || (typeof PantheonAccount !== 'undefined' ? String(id).split('/').pop().replace(/([a-z0-9])([A-Z])/g, '$1 $2') : id);
}
function drOwned(id) {
  const plain = String(id).replace('/StoreItems/', '/');
  let n = 0;
  for (const list of [account.resources, account.consumables, account.blueprints]) for (const r of list || []) if (r.type === plain || r.type === id) n += Number(r.count) || 0;
  for (const m of account.mods || []) if (m.type === plain) n += Number(m.count) || 1;
  return n;
}
// The tooltip, as the game's: a navy slate panel, an orange capitals title, a gold "Owned" line over an orange rule.
function drShowTip(tip) {
  const box = document.querySelector('.dr-stage .dr-tip');
  if (!box) return;
  const f = tip.floor, kids = [];
  if (tip.kind === 'reward') {
    const it = tip.item;
    kids.push(el('div', { class: 'dr-tip-title' }, it ? (it.count > 1 ? it.count + ' X ' : '') + drItemName(it.id).toUpperCase() : 'INFERNUM ' + f.floor + ' REWARD'));
    if (it) kids.push(el('div', { class: 'dr-tip-owned' }, '✓ ' + drOwned(it.id).toLocaleString() + ' Owned'));
    kids.push(el('p', {}, it ? 'This week\'s reward for clearing Infernum ' + f.floor + (f.done ? ' (claimed).' : '.') : 'The game picks this week\'s reward here; your account shows it once you have opened The Descendia this week.'));
  } else {
    kids.push(el('div', { class: 'dr-tip-title' }, 'INFERNUM ' + f.floor + (f.start ? ': ' + f.start.toUpperCase() : '')));
    kids.push(el('div', { class: 'dr-tip-owned' }, f.done ? '✓ Claimed this week' : 'Not claimed this week'));
    kids.push(el('p', {}, tip.what || 'Not in the live game info yet.'));
    kids.push(el('p', { class: 'dr-tip-dim' }, 'Pantheon\'s note: the game does not show this on the tower. [?] marks a name matched by meaning.'));
  }
  box.replaceChildren(...kids);
  const scene = document.querySelector('.dr-stage .dr-scene');
  const off = refractoryState.offset || 0, y = drBadgeY(f.floor) + off;
  box.style.left = (tip.kind === 'reward' ? DR_MEDAL_X + 80 : DR_X + 80) + 'px';
  box.style.top = Math.max(20, Math.min(1080 - 260, y - 60)) + 'px';
  box.hidden = false;
  if (scene) scene.classList.toggle('dr-scene-tip', true);
}
function drHideTip() { const box = document.querySelector('.dr-stage .dr-tip'); if (box) box.hidden = true; }
// A starting point's card: open (the picture, the name, then the switch, DESCEND, the reset, Respawns) or locked
// (chains held by a red seal, and what unlocks it).
const DR_CARD_ART = [1, 7, 14, 21];
function drCard(sp, chosen, t, redraw) {
  const s = refractoryState, ry = drRingY(sp.floor), out = [];
  // (s58) The game's own card pictures (app/img/refractory/card-<floor>.jpg, cut 2026-12-08): The Precipice open, and
  // 7, 14 and 21 as the game shows them locked (the chains and the red seal are in the picture). Where the picture
  // already holds the name and the chains Pantheon does not draw them again; an open 7, 14 or 21 keeps the drawing.
  const art = sp.floor === 1 ? sp.open : (DR_CARD_ART.includes(sp.floor) && !sp.open);
  const card = el('div', { class: 'dr-card dr-card-' + sp.floor + (sp.open ? '' : ' dr-card-locked') + (chosen ? ' dr-card-chosen' : '') + (art ? ' dr-card-art' : '') },
    el('span', { class: 'dr-card-pic', 'aria-hidden': 'true', style: art ? 'background-image:url(/img/refractory/card-' + sp.floor + '.jpg)' : null }),
    drSvg('<svg viewBox="0 0 363 380" width="363" height="380"><path d="M22 4 H341 L359 22 V358 L341 376 H22 L4 358 V22Z" fill="none" stroke="#3e3430" stroke-width="7"/><path d="M22 4 H341 L359 22 V358 L341 376 H22 L4 358 V22Z" fill="none" stroke="#b8aca0" stroke-width="1.6"/><path d="M28 11 H335 L352 28 V352 L335 369 H28 L11 352 V28Z" fill="none" stroke="#7a6a5c" stroke-width="1.2"/>'
      + '<g fill="#4a3e36" stroke="#d8ccbe" stroke-width="1.4"><path d="M10 168 Q12 186 30 190 Q12 194 10 212 Q8 194 -10 190 Q8 186 10 168Z"/><path d="M353 168 Q355 186 373 190 Q355 194 353 212 Q351 194 333 190 Q351 186 353 168Z"/></g></svg>', 'dr-card-frame'),
    el('span', { class: 'dr-card-name' }, el('i', {}), sp.name.toUpperCase(), el('i', {})),
    sp.open || art ? null : drSvg('<svg viewBox="0 0 363 380" width="363" height="380"><g stroke="#140a06" stroke-width="18" stroke-linecap="round"><path d="M20 20 L343 360"/><path d="M343 20 L20 360"/></g><g stroke="#9a8a78" stroke-width="7" stroke-dasharray="14 6" stroke-linecap="round"><path d="M20 20 L343 360"/><path d="M343 20 L20 360"/></g><g stroke="#3a2a20" stroke-width="2" stroke-dasharray="14 6" stroke-dashoffset="7"><path d="M20 20 L343 360"/><path d="M343 20 L20 360"/></g>'
      + '<circle cx="181" cy="190" r="44" fill="#c01818" stroke="#3a0a0a" stroke-width="6"/><circle cx="181" cy="190" r="30" fill="none" stroke="#7a0808" stroke-width="3"/><path d="M181 160 L196 190 L181 222 L166 190Z" fill="#2a0606"/></svg>', 'dr-chains'));
  out.push(ghPos(card, DR_CARD_X, ry - 190, 363, 380));
  if (!sp.open) {
    out.push(ghPos(el('p', { class: 'dr-unlock' }, 'Reach INFERNUM ' + sp.floor + ' to unlock this starting point'), DR_CARD_X - 40, ry + 225, 443));
    return out;
  }
  const sw = (label, on, val) => el('button', { class: 'dr-switch-half' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), onclick: () => { s.steel = val; s.tip = null; redraw(); } }, label);
  out.push(ghPos(el('div', { class: 'dr-switch', role: 'group', 'aria-label': 'Normal or Steel Path' }, sw('NORMAL', !s.steel, false), sw('STEEL PATH', s.steel, true)), DR_CARD_X - 100, ry + 245, 563, 44),
    ghPos(drSvg(drEndStar(), 'dr-end-sw'), DR_CARD_X - 128, ry + 243, 48, 48), ghPos(drSvg(drEndStar(), 'dr-end-sw'), DR_CARD_X + 443, ry + 243, 48, 48),
    ghPos(el('button', { class: 'dr-descend', type: 'button', title: 'Pantheon does not play: DESCEND is the game\'s.', 'aria-disabled': 'true' },
      drSvg(drJetSvg(), 'dr-jet dr-jet-l'), drSvg(drJetSvg(), 'dr-jet dr-jet-r'), drSvg(drEndStar(), 'dr-end dr-end-l'), drSvg(drEndStar(), 'dr-end dr-end-r'), 'DESCEND'), DR_CARD_X - 20, ry + 315, 403, 60),
    ghPos(el('div', { class: 'dr-reset', title: (s.steel ? 'Steel Path' : 'Normal') + ': enemies ' + t.levels + '. ' + (t.claimed ? 'Claimed this week up to Infernum ' + t.claimed + '.' : 'Nothing claimed this week.')
      + (t.boons.length ? ' Boons picked: ' + t.boons.map(b => b.replace(/([a-z0-9])([A-Z])/g, '$1 $2')).join(', ') + '.' : '') }, 'REWARDS RESET IN: ', el('span', { class: 'dr-clock', 'aria-hidden': 'true' }), t.to ? drLeft(t.to - Date.now()) : '—'), DR_CARD_X - 40, ry + 400, 443),
    ghPos(el('div', { class: 'dr-respawn' }, el('span', { class: 'dr-respawn-ico', 'aria-hidden': 'true' }), 'Respawns'), DR_CARD_X - 40, ry + 444, 443));
  return out;
}
// A flame jet blowing out sideways from DESCEND's end (drawn pointing left; the right one is mirrored in CSS).
function drJetSvg() {
  return '<svg viewBox="0 0 120 60" width="120" height="60"><defs><radialGradient id="drj" cx=".82" cy=".5" r=".8"><stop offset="0" stop-color="#fffbe0"/><stop offset=".25" stop-color="#ffd860"/><stop offset=".55" stop-color="#ff8a18"/><stop offset="1" stop-color="#c02a04" stop-opacity="0"/></radialGradient></defs>'
    + '<path class="dr-jet-a" d="M118 30 C104 8 80 2 52 10 C62 16 50 18 20 14 C40 24 30 26 4 30 C30 34 40 36 18 46 C48 42 62 44 52 50 C80 58 104 52 118 30Z" fill="url(#drj)"/>'
    + '<path class="dr-jet-b" d="M118 30 C102 18 82 16 64 22 C72 26 58 28 44 30 C58 32 72 34 64 38 C82 44 102 42 118 30Z" fill="#fff6c8" opacity=".85"/></svg>';
}
// The star-and-barb ornament at each end of DESCEND and of the switch.
function drEndStar() {
  return '<svg viewBox="0 0 48 48" width="48" height="48"><path d="M24 4 Q26 22 44 24 Q26 26 24 44 Q22 26 4 24 Q22 22 24 4Z" fill="#c8b8a4" stroke="#3a2a20" stroke-width="1"/><circle cx="24" cy="24" r="3" fill="#3a2a20"/></svg>';
}
// The loadout column (top left): the active loadout's Warframe, weapons and companion in small framed squares.
function drLoadout() {
  const p = (account.presets || []).find(x => x.active) || null;
  const byId = new Map((account.arsenal || []).map(a => [String(a.id || '').toLowerCase(), a]));
  const ids = p ? [p.items.frame, p.items.primary, p.items.secondary, p.items.melee, p.more && p.more.items.companion, p.items.archgun].filter(Boolean) : [];
  const col = el('div', { class: 'dr-loadout', 'aria-label': p ? 'Your loadout: ' + (p.name || 'active') : 'No active loadout read' });
  for (const id of ids) { const a = byId.get(String(id).toLowerCase()); if (a) col.append(el('span', { class: 'dr-slot', title: a.name || '' }, gameScreenPic(a.picture || a.type, 'm', a.name || ''))); }
  return ghPos(col, 40, 98, 62);
}

// The ground under Infernum 21 (as in the game): a far black shore, a wide jagged mound of brown rock veined with
// lava, and a pool of dark crust with irregular glowing lava pools. Drawn once with noise filters; the tower's
// middle is at x 807 of this picture, Infernum 21's number at y 330.
function drBase() {
  const mound = 'M200 650 L250 570 L300 480 L360 430 L400 340 L470 270 L520 180 L600 128 L1010 118 L1100 168 L1160 228 L1220 268 L1262 338 L1330 388 L1380 458 L1450 528 L1540 606 L1610 656 Z';
  return drSvg('<svg viewBox="0 0 2320 1150" width="2320" height="1150"><defs>'
    + '<linearGradient id="drb-rock" x1="0" x2="0.3" y1="0" y2="1"><stop offset="0" stop-color="#b05a40"/><stop offset=".35" stop-color="#8a3c26"/><stop offset=".8" stop-color="#5a1e10"/><stop offset="1" stop-color="#220804"/></linearGradient>'
    + '<filter id="drb-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="turbulence" baseFrequency="0.03" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="46"/></filter>'
    + '<filter id="drb-facets" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="3" seed="11"/>'
    + '<feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.2 0 0 0 1.6"/><feComponentTransfer><feFuncA type="discrete" tableValues="0 0 .3 .55"/></feComponentTransfer><feGaussianBlur stdDeviation="2" result="f"/>'
    + '<feFlood flood-color="#1a0402"/><feComposite operator="in" in2="f"/></filter>'
    + '<filter id="drb-cracks" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.008" numOctaves="3" seed="19"/>'
    + '<feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.8 0 0 0 -0.4"/><feComponentTransfer><feFuncA type="discrete" tableValues="0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0"/></feComponentTransfer>'
    + '<feGaussianBlur stdDeviation=".8" result="c"/><feFlood flood-color="#ffa21a"/><feComposite operator="in" in2="c" result="o"/>'
    + '<feGaussianBlur in="o" stdDeviation="3" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="o"/></feMerge></filter>'
    + '<filter id="drb-pools" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0055 0.016" numOctaves="3" seed="27"/>'
    + '<feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.4 0 0 0 -0.75"/><feComponentTransfer><feFuncA type="discrete" tableValues="0 0 0 0 0 0 1 1"/></feComponentTransfer><feGaussianBlur stdDeviation="1.2" result="a"/>'
    + '<feMorphology in="a" operator="dilate" radius="4" result="rim"/><feFlood flood-color="#c83a06"/><feComposite operator="in" in2="rim" result="rimc"/>'
    + '<feFlood flood-color="#ff9a18"/><feComposite operator="in" in2="a" result="core"/><feMorphology in="a" operator="erode" radius="9" result="hot"/><feFlood flood-color="#ffd84a"/><feComposite operator="in" in2="hot" result="hotc"/>'
    + '<feGaussianBlur in="rimc" stdDeviation="10" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="rimc"/><feMergeNode in="core"/><feMergeNode in="hotc"/></feMerge></filter>'
    + '<clipPath id="drb-mclip"><path d="' + mound + '"/></clipPath></defs>'
    + '<path d="M0 640 L120 600 L220 622 L330 590 L480 612 L620 580 L800 600 L1000 576 L1200 598 L1400 572 L1600 596 L1800 570 L2000 594 L2320 580 V700 H0 Z" fill="#0c0302"/>'
    + '<rect y="640" width="2320" height="510" fill="#1e0704"/>'
    + '<g class="dr-pools"><rect y="650" width="2320" height="500" filter="url(#drb-pools)"/></g>'
    + '<g filter="url(#drb-rough)"><path d="' + mound + '" fill="url(#drb-rock)"/>'
    + '<g clip-path="url(#drb-mclip)"><rect x="150" y="100" width="1500" height="600" filter="url(#drb-facets)"/><g class="dr-cracks"><rect x="150" y="100" width="1500" height="600" filter="url(#drb-cracks)"/></g></g></g>'
    + '</svg>', 'dr-base');
}

// ---------- The Perita Rebellion ----------
// Measured in the game (2026-12): three framed Recall cards (middles at x 514, 960, 1409; y 176-556), each named on a
// dark band under it; the FOCUS SCHOOL bar below (x 491-1476, y 775-890) with the five Tauron Strike glyphs; the
// Steel Path diamond on the right (x 1800, y 564); THE GUILTY and EXIT bottom right. Gold-rimmed discs float on
// blue water behind.
function drPerita(stage, redraw) {
  const R = PantheonRefractory, runs = R.recalls(typeof accountMissions !== 'undefined' ? accountMissions || [] : []);
  const steel = refractoryState.steel;
  stage.append(el('div', { class: 'dr-perita-bg', 'aria-hidden': 'true' }), drDiscs(), drGlyphs());
  const LOOK = { Hunhullus: 'dr-recall-a', Dactolyst: 'dr-recall-b', Vanguard: 'dr-recall-c' };
  runs.forEach((r, i) => {
    const when = r.last ? new Date(r.last).toLocaleDateString() : null;
    const mine = r.runs ? 'You ran it ' + r.runs + (r.runs === 1 ? ' time' : ' times') + (r.steelPath ? ' (' + r.steelPath + ' on the Steel Path)' : '') + (when ? ', last on ' + when : '') + '.' : 'Not in your recorded missions yet.';
    stage.append(ghPos(el('div', { class: 'dr-recall ' + LOOK[r.id], tabindex: '0', 'aria-label': 'Recall: ' + r.id + '. ' + mine },
      el('span', { class: 'dr-recall-frame', 'aria-hidden': 'true' }, el('span', { class: 'dr-recall-pic' })),
      drSvg('<svg viewBox="0 0 330 110" width="330" height="110"><g fill="none" stroke="#d8b46a" stroke-width="1.6"><path d="M6 0 L40 34 M324 0 L290 34"/><path d="M40 34 H290 M40 92 H150 L165 104 L180 92 H290"/></g><path d="M165 98 l5 6 -5 6 -5 -6z" fill="#d8b46a"/></svg>', 'dr-recall-orn'),
      el('span', { class: 'dr-recall-name' }, el('span', {}, el('i', { class: 'dr-recall-up', 'aria-hidden': 'true' }), 'RECALL:'), el('span', {}, r.id.toUpperCase())),
      el('span', { class: 'dr-tip dr-recall-tip', role: 'tooltip' }, el('b', {}, 'RECALL: ' + r.id.toUpperCase()),
        steel ? el('span', { class: 'dr-tip-hot' }, '(THE STEEL PATH)') : null,
        el('span', {}, 'ANARCH ', el('span', { class: 'dr-tip-hot' }, steel ? '165-170' : '[?]')),
        el('span', { class: 'dr-tip-note' }, mine))),
      349 + i * 450, 176, 322, 480));
  });
  // The Focus schools' bar: each school's Tauron Strike and Initiative on hover.
  const bar = el('div', { class: 'dr-focus', role: 'list', 'aria-label': 'Focus Initiatives' });
  for (const x of R.INITIATIVES) {
    const glyph = '/img/focus/' + x.ability.toLowerCase().replace(/ /g, '-') + '.png';
    bar.append(el('span', { class: 'dr-focus-item', role: 'listitem', tabindex: '0', 'aria-label': x.school + ': ' + x.ability + '. Initiative: ' + x.bonus },
      el('i', { class: 'dr-focus-ico', 'aria-hidden': 'true', style: '--dr-glyph:url("' + glyph + '")' }),
      el('span', { class: 'dr-tip dr-focus-tip', role: 'tooltip' }, el('b', {}, x.school.toUpperCase()), el('span', { class: 'dr-tip-sub' }, x.ability), el('span', {}, x.what),
        el('span', { class: 'dr-focus-init' }, el('i', { class: 'dr-focus-badge', 'aria-hidden': 'true', style: '--dr-glyph:url("' + glyph + '")' }),
          el('span', {}, el('b', {}, 'INITIATIVE'), ': complete orders and find pickups to boost your Warframe with ', el('span', { class: 'dr-tip-hot' }, x.bonus + '.'))))));
  }
  stage.append(ghPos(el('div', { class: 'dr-focus-head' }, 'FOCUS SCHOOL'), 660, 742, 600),
    ghPos(drSvg('<svg viewBox="0 0 1060 120" width="1060" height="120"><path d="M70 4 H990 L1030 60 L990 116 H70 L30 60 Z" fill="rgba(14,22,38,.88)" stroke="#d8b46a" stroke-width="2"/><g fill="none" stroke="#d8b46a" stroke-width="1.6"><path d="M0 60 H30 M1030 60 H1060"/></g><path d="M4 60 l8 -7 8 7 -8 7z M1040 60 l8 -7 8 7 -8 7z" fill="#d8b46a"/></svg>', 'dr-focus-frame'), 450, 774, 1060, 120),
    ghPos(bar, 560, 774, 800, 120),
    ghPos(el('button', { class: 'dr-steel' + (steel ? ' dr-on' : ''), type: 'button', 'aria-pressed': String(steel), 'aria-label': 'The Steel Path', title: 'The Steel Path: enemies +100 levels, 250% health and shields, more resources and mods drop.', onclick: () => { refractoryState.steel = !refractoryState.steel; redraw(); } },
      el('span', { class: 'dr-steel-chev', 'aria-hidden': 'true' })), 1778, 512, 44, 106),
    ghPos(el('span', { class: 'dr-btn dr-btn-flat', 'aria-hidden': 'true' }, 'THE GUILTY ', el('i', { class: 'dr-box' })), 1540, 985, 196, 40),
    drLoadout());
}
// Gold-rimmed discs floating on the water, drifting slowly.
function drDiscs() {
  const box = el('div', { class: 'dr-coins', 'aria-hidden': 'true' });
  const DISCS = [[60, 40, 190], [300, 20, 120], [880, 0, 150], [1500, 30, 170], [1700, 120, 200], [40, 420, 170], [260, 270, 150], [1630, 470, 160], [1740, 690, 150], [120, 930, 220], [420, 960, 170], [1480, 900, 190], [960, 140, 130], [1880, 380, 120], [470, 600, 160]];
  DISCS.forEach(([x, y, w], i) => {
    const d = el('span', { class: 'dr-coin' + (i === 9 || i === 10 || i === 4 ? ' dr-coin-lit' : '') });
    d.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + Math.round(w * .78) + 'px;animation-delay:' + (-i * 1.7).toFixed(1) + 's;animation-duration:' + (9 + i % 5 * 2) + 's';
    box.append(d);
  });
  return box;
}
// The cyan glyph flecks on the water, shimmering.
function drGlyphs() {
  const box = el('div', { class: 'dr-glyphs', 'aria-hidden': 'true' });
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 70; i++) {
    const g = el('span', { class: 'dr-glyph' });
    const left = rnd() < .6 ? 40 + rnd() * 700 : 900 + rnd() * 900;
    g.style.cssText = 'left:' + Math.round(left) + 'px;top:' + Math.round(300 + rnd() * 760) + 'px;width:' + Math.round(6 + rnd() * 22) + 'px;transform:rotate(' + Math.round(rnd() * 180) + 'deg);animation-delay:' + (-rnd() * 6).toFixed(2) + 's';
    box.append(g);
  }
  return box;
}

// The tooltip box lives on the stage, above the scene (drShowTip fills it).
function refractoryTipBox(stage) { const t = el('div', { class: 'dr-tip', role: 'tooltip', hidden: '' }); stage.append(t); return t; }
