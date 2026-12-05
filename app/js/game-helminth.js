// The game's HELMINTH screens as one screen in Muninn's Helminth and Focus tab (s57, Plan 36; seen in the running
// game on 2026-12-05: pantheon-notes/design/helminth-in-game.md and shards-in-game.md, captures in helminth-compare/
// and shards-compare/). Two tabs as in the game: HELMINTH (INFUSE ABILITY, and FEED behind FEED HELMINTH) and ARCHON
// SHARDS.
//
// Laid out on a 1920 x 1080 stage scaled to the page (as the 1999 calendar is). The game's menus hang from the screen's
// edges, so each piece keeps its measured distance from the edge it hangs from: the title, tabs and left panel from
// the left, the shard counts, fusion buttons, stats and buttons from the right, the shard slots and Invigorations from
// the middle. Sizes are the game's pixels at 1080 high. The decorative pieces are drawn here (the tabs, the shard
// slots' nested hexagons, the Invigoration diamonds, the lines) or cut from the captures (app/img/helminth: the
// Metamorphosis emblem, the eye, the Invigorations emblem, the six colour emblems, the two fusion buttons).
// Pantheon feeds, infuses, fuses and removes nothing: the game's buttons that would are words here.
// Reads: the account (account), Pantheon's abilities table (wiki.abilities, PantheonAbilities), PantheonScreens,
// PantheonBlocks (shards), PantheonFrameStats and PantheonAbilities.buildStats (the stats panel), the catalogue.
'use strict';

const gameHelminthState = { tab: 'helminth', view: 'infuse', words: '', feedWords: '', frame: null };
const GH_IMG = '/img/helminth/';
const GH_SHARD_EMBLEM = { Crimson: 'crimson', Amber: 'amber', Azure: 'azure', Emerald: 'emerald', Topaz: 'topaz', Violet: 'violet' };
function ghImg(name, cls) { return el('img', { class: cls || '', src: GH_IMG + name + '.png', alt: '', decoding: 'async' }); }
function ghPos(node, x, y, w, h) {   // a piece placed on the stage (game pixels)
  node.style.left = x + 'px'; node.style.top = y + 'px';
  if (w != null) node.style.width = w + 'px';
  if (h != null) node.style.height = h + 'px';
  return node;
}
function ghSvg(markup, cls) { const s = el('span', { class: cls || '', 'aria-hidden': 'true' }); s.innerHTML = markup; return s; }

// The tab: a long hexagon with points left and right, an outline, an inner outline, and circuit lines running in from
// both ends (seen: the chosen tab red #ff3500, the other orange #fd8402, both on a dark fill).
function ghTabSvg(on) {
  const c = on ? '#ff3500' : '#9a5a1c', w = 284, h = 54;
  return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' +
    '<polygon points="2,27 24,2 260,2 282,27 260,52 24,52" fill="#101826" fill-opacity=".92" stroke="' + c + '" stroke-width="2"/>' +
    '<polygon points="16,27 32,10 252,10 268,27 252,44 32,44" fill="none" stroke="' + c + '" stroke-opacity=".55" stroke-width="1.2"/>' +
    '<path d="M34 20 H60 L68 27 H54 M34 34 H60 L68 27 M250 20 H224 L216 27 H230 M250 34 H224 L216 27" fill="none" stroke="' + c + '" stroke-opacity=".6" stroke-width="1.2"/></svg>';
}

// A shard slot: nested hexagons with points left and right (236 x 220): a thin orange outline, six thick red-orange
// bars along the sides with gaps at the corners, a thin inner outline, and a dark purple middle with a fine web.
// The middle takes a dark tint of the shard's colour (seen: purple behind violet shards, dark slate behind the amber
// one) and the bars turn orange behind an amber shard (seen once; the other colours were not seen).
const GH_SLOT_TINT = { Crimson: '#4a1a22', Amber: '#2a2c30', Azure: '#1a2a4a', Emerald: '#183a2a', Topaz: '#3a2418', Violet: '#3a2a6a' };
function ghSlotSvg(filled, colour) {
  const W = 236, H = 220, cx = W / 2, cy = H / 2;
  const hex = s => [[-1, 0], [-0.5, -1], [0.5, -1], [1, 0], [0.5, 1], [-0.5, 1]].map(([x, y]) => [cx + x * (W / 2) * s, cy + y * (H / 2) * s]);
  const pts = a => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const o = hex(1), a = hex(0.9), b = hex(0.76), inner = hex(0.68);
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  let bars = '';
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    bars += '<polygon points="' + pts([lerp(a[i], a[j], 0.14), lerp(a[i], a[j], 0.86), lerp(b[i], b[j], 0.86), lerp(b[i], b[j], 0.14)]) + '" fill="' + (colour === 'Amber' ? '#ff8a10' : '#ff3a10') + '"/>';
  }
  let web = '';
  for (const p of inner) web += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '"/>';
  web += '<polygon points="' + pts(hex(0.45)) + '" fill="none"/><polygon points="' + pts(hex(0.22)) + '" fill="none"/>';
  // a dot on each inner corner, where the web meets the frame and the spoke carries on outward (seen close up)
  // and the spoke itself through the frame's corner gap, from the inner corner to the outer one
  o.forEach((q, i) => { const p = inner[i]; bars += '<line x1="' + p[0].toFixed(1) + '" y1="' + p[1].toFixed(1) + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '" stroke="#ff3a10" stroke-width="1.6"/>'; });
  for (const p of inner) web += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5" fill="#ff3a10" stroke="none" fill-opacity="1"/>';
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">' +
    '<defs><radialGradient id="ghslot" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="' + (filled ? GH_SLOT_TINT[colour] || '#3a2a6a' : '#22182e') + '"/><stop offset="1" stop-color="#140c20"/></radialGradient></defs>' +
    '<polygon points="' + pts(o) + '" fill="#120a10" fill-opacity=".55" stroke="#ff7a1a" stroke-width="2"/>' + bars +
    '<polygon points="' + pts(inner) + '" fill="url(#ghslot)" stroke="#ff7a1a" stroke-width="2"/>' +
    '<g stroke="#ff5a2a" stroke-opacity=".35" stroke-width="1">' + web + '</g></svg>';
}

// An Invigoration frame: a diamond with a double orange outline, heavier at the bottom (140 x 140).
function ghDiamondSvg() {
  return '<svg viewBox="0 0 140 140" width="140" height="140"><polygon points="70,4 136,70 70,136 4,70" fill="#141c2a" fill-opacity=".75" stroke="#ff9a1a" stroke-width="3"/>' +
    '<polygon points="70,16 124,70 70,124 16,70" fill="none" stroke="#ff9a1a" stroke-opacity=".6" stroke-width="1.5"/>' +
    '<path d="M16 70 L70 124 L124 70" fill="none" stroke="#ffb02a" stroke-width="7" stroke-opacity=".85"/></svg>';
}

// A shard as the game draws it (seen side by side in its counts, s57): a plain one crisp, its cracks and facets sharp; a
// Tauforged one smooth and glowing, white-hot along its length with wisps at its edges and a soft bloom of its colour.
// Drawn as DE's shard picture with DE's Tauforged halo picture (its glow, gleams and sparkles) laid over it, as
// shardPicture in blocks.js does, but still: the game's screen does not pulse.
function ghShard(colour, tauforged, size, alt) {
  const B = PantheonBlocks, id = B.shardId(colour);
  const box = el('span', { class: 'gh-shard gh-shard-' + String(colour).toLowerCase() + (tauforged ? ' tau' : '') }, gameScreenPic(id, size, alt));
  if (tauforged && typeof PantheonPictures !== 'undefined') {
    const halo = el('img', { class: 'gh-halo', src: PantheonPictures.pictureUrl(B.shardHaloId(colour)), alt: '', decoding: 'async', draggable: 'false' });
    halo.addEventListener('error', () => halo.remove(), { once: true });
    box.append(halo);
  }
  return box;
}

function ghFit(box) {
  const room = box ? box.clientWidth : 0, stage = box ? box.querySelector('.gh-stage') : null;
  if (stage && room > 0) { const z = Math.min(1, room / 1920); stage.style.setProperty('--gh-zoom', String(z)); box.style.height = Math.round(1080 * z) + 'px'; }
}
const ghFitWatch = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(entries => { for (const e of entries) ghFit(e.target); }) : null;

function helminthScreen(redraw) {
  if (!account) return el('p', { class: 'dim' }, 'The Helminth shows once your account is loaded.');
  const s = gameHelminthState, shards = s.tab === 'shards';
  const page = shards ? 'ARCHON SHARDS' : s.view === 'feed' ? 'FEED' : 'INFUSE ABILITY';
  const stage = el('div', { class: 'gh-stage gh-' + (shards ? 'shards' : s.view) + ' no-names' });
  // The header: the two small boxes, HELMINTH/<page> in tall spaced capitals, the rule under it, the currencies.
  stage.append(
    ghPos(el('span', { class: 'gh-box' }), 95, 47, 42, 42), ghPos(el('span', { class: 'gh-box gh-plus' }, '+'), 145, 47, 42, 42),
    ghPos(el('div', { class: 'gh-title' }, el('span', { class: 'gh-title-a' }, 'HELMINTH/'), el('span', { class: 'gh-title-b' }, page)), 192, 40),
    ghPos(el('span', { class: 'gh-rule' }), 0, 100, 910, 2),
    ghPos(el('div', { class: 'gh-money' }, el('span', {}, '¤ ' + Number(account.summary.credits || 0).toLocaleString()), el('span', {}, '◈ ' + Number(account.summary.platinum || 0).toLocaleString())), 1495, 47, 325, 42));
  for (const [k, label, x] of [['helminth', 'HELMINTH', 98], ['shards', 'ARCHON SHARDS', 398]]) {
    const on = s.tab === k;
    stage.append(ghPos(el('button', { class: 'gh-tab' + (on ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(on), onclick: () => { s.tab = k; s.view = 'infuse'; redraw(); } },
      ghSvg(ghTabSvg(on), 'gh-tab-bg'), el('span', {}, label)), x, 128, 284, 54));
  }
  if (shards) ghShards(stage, redraw); else if (s.view === 'feed') ghFeed(stage, redraw); else ghInfuse(stage, redraw);
  const fit = el('div', { class: 'gh-fit' }, stage);
  if (ghFitWatch) ghFitWatch.observe(fit); else requestAnimationFrame(() => ghFit(fit));
  return fit;
}

// The left panel's head, the same on INFUSE and FEED: the Metamorphosis emblem and lines, the eye, ALL and the filters.
function ghPanelHead(stage, h) {
  stage.append(ghPos(el('div', { class: 'gh-panel' }), 60, 108, 885, 895),
    ghPos(ghImg('metamorphosis', 'gh-meta-pic'), 98, 203, 110, 110),
    ghPos(el('div', { class: 'gh-meta' }, el('div', { class: 'gh-meta-a' }, (h.subsumed || []).length + ' WARFRAMES SUBSUMED'), el('div', { class: 'gh-meta-b' }, 'HELMINTH XP ' + Number(h.xp || 0).toLocaleString())), 220, 226),
    ghPos(ghImg('eye', 'gh-eye'), 566, 236, 44, 40),
    ghPos(ghSvg('<svg viewBox="0 0 110 80" width="110" height="80"><path d="M0 40 H40 L60 20 H110 M0 40 H40 L60 60 H110 M50 40 H110 M70 10 H100 M70 70 H100" fill="none" stroke="#ff3500" stroke-opacity=".5" stroke-width="1.5"/></svg>'), 612, 218, 110, 80),
    ghPos(el('div', { class: 'gh-all' }, 'ALL'), 95, 318),
    ghPos(el('span', { class: 'gh-filter on' }, '∞'), 96, 352, 36, 36), ghPos(el('span', { class: 'gh-filter' }, '◈'), 136, 352, 36, 36));
}

function ghInfuse(stage, redraw) {
  const s = gameHelminthState, h = account.summary.helminth || {};
  ghPanelHead(stage, h);
  const list = typeof PantheonAbilities !== 'undefined' && typeof wiki !== 'undefined' && wiki && wiki.abilities ? PantheonAbilities.helminth(wiki.abilities) : [];
  const g = PantheonScreens.helminthGrid(list, h.subsumed, account.arsenal);
  const grid = ghPos(el('div', { class: 'gh-grid', role: 'list', 'aria-label': 'Helminth abilities' }), 98, 450, 790, 530);
  const draw = () => {
    const w = s.words.toLowerCase().trim();
    grid.replaceChildren(...g.list.filter(a => !w || (a.name + ' ' + a.frame).toLowerCase().includes(w)).map(a => el('div', { class: 'gh-tile' + (a.unlocked ? '' : ' locked') + (a.infusedIn.length ? ' infused' : ''), role: 'listitem', tabindex: '0',
      title: a.name.toUpperCase() + (a.frame && a.frame !== 'Helminth' ? ' (' + a.frame + ')' : ' (the Helminth\'s own)') + (a.description ? '\n' + a.description : '') + (a.cost != null ? '\nEnergy ' + a.cost : '')
        + (a.augments.length ? '\nAugments: ' + a.augments.join(', ') : '') + (a.unlocked ? '' : '\nNot unlocked: subsume ' + a.frame + '.') + (a.infusedIn.length ? '\nInfused in ' + a.infusedIn.join(', ') + '.' : '') },
      el('span', { class: 'gh-tile-icon' }, a.id ? gameScreenPic(a.id, 'm', '') : null),
      a.infusedIn.length ? el('span', { class: 'gh-infused' }, 'INFUSED IN ' + a.infusedIn[0].toUpperCase()) : null,
      el('span', { class: 'gh-tile-name' }, a.name))));
  };
  const search = el('input', { class: 'gh-search', type: 'search', placeholder: 'SEARCH...', value: s.words, 'aria-label': 'Search abilities' });
  search.addEventListener('input', () => { s.words = search.value; draw(); });
  draw();
  stage.append(
    ghPos(el('div', { class: 'gh-sort' }, 'NAME', el('span', {}, '▼')), 95, 397, 237, 33),
    ghPos(el('div', { class: 'gh-unlocked' }, 'UNLOCKED ', el('span', {}, g.unlocked + '/' + g.total)), 640, 362, 240),
    ghPos(el('div', { class: 'gh-search-box' }, search, el('span', { class: 'gh-mag', 'aria-hidden': 'true' }, '⌕')), 640, 397, 238, 33),
    grid,
    ghPos(el('div', { class: 'gh-select' }, el('span', { class: 'gh-i' }, 'i'), 'SELECT AN ABILITY'), 1525, 208, 395, 97));
  // The Invigorations: three diamonds with the offered Warframes rising out of them, the band with the time to the
  // weekly reset, INVIGORATIONS, the Helminth's emblem, and ten diamonds for the Invigorations applied (the tenth, the
  // larger, is the Override).
  const now = Date.now(), reset = typeof PantheonKairos !== 'undefined' ? PantheonKairos.periodEnd('week', now) : 0;
  const ms = Math.max(0, reset - now), left = Math.floor(ms / 86400000) + 'd ' + Math.floor(ms % 86400000 / 3600000) + 'h';
  const X = 960;   // the band's left edge on the stage (the game's 1095, centre-right of its screen)
  (h.invigorationOffers || []).slice(0, 3).forEach((n, i) => {
    const own = account.arsenal.find(a => a.group === 'Warframes' && a.name === n);
    let id = own ? own.picture || own.type : null;
    if (!id && typeof catalogueById !== 'undefined' && catalogueById) for (const [k, r] of catalogueById) if (r && r.category === 'Warframe' && r.name === n) { id = k; break; }
    stage.append(ghPos(el('div', { class: 'gh-invig', tabindex: '0', title: 'Invigoration for ' + n + ' · lasts for 7 days' }, ghSvg(ghDiamondSvg(), 'gh-diamond'),
      id ? gameScreenPic(id, 'l', n) : el('span', { class: 'gh-invig-name' }, n)), X + 80 + i * 163, 712, 140, 180));
  });
  const applied = Math.max(0, Math.min(10, Number(h.invigorationsApplied) || 0));
  stage.append(ghPos(el('div', { class: 'gh-band' }), X, 846, 620, 50),
    ghPos(el('div', { class: 'gh-timer' }, '◷ ' + left), X + 10, 852),
    ghPos(el('div', { class: 'gh-band-title' }, 'INVIGORATIONS'), X + 185, 852, 255, 38),
    ghPos(ghImg('invigoration-emblem'), X + 573, 846, 50, 50),
    ghPos(el('div', { class: 'gh-dots', role: 'img', 'aria-label': applied + ' of 10 Invigorations towards the Override' }, ...Array.from({ length: 10 }, (_, i) => el('i', { class: (i < applied ? 'on' : '') + (i === 9 ? ' big' : '') }))), X + 140, 893, 340, 26),
    ghPos(el('div', { class: 'gh-buttons' }, el('span', { class: 'gh-i' }, 'i'),
      el('button', { class: 'gh-btn', type: 'button', onclick: () => { gameHelminthState.view = 'feed'; redraw(); } }, 'FEED HELMINTH')), 1480, 990, 340, 36));
}

// FEED: the resources (their counts; which secretion each feeds is not in Pantheon's data) and the six secretions down
// the right edge as round pictures in rings filled to their percent, with the percent beside each.
function ghFeed(stage, redraw) {
  const s = gameHelminthState, h = account.summary.helminth || {};
  ghPanelHead(stage, h);
  // What the game lists to feed: ordinary resources (its list showed Ferrite, Salvage, Nano Spores, Alloy Plate, Rubedo,
  // ...), not shards, Ducats, Cred, relics or the secretions themselves.
  const feedable = r => /^\/Lotus\/Types\/Items\/(MiscItems|Gems|Plants|Fish)\//.test(r.type) && !/PrimeBucks|Creds?$|Cred[A-Z]|Helminth|VoidTearDrop|Projection/.test(r.type);
  const rows = (account.resources || []).filter(r => { const row = gameScreenRow(r.type); return r.count > 0 && row && row.category === 'Resource' && feedable(r); }).sort((a, b) => b.count - a.count);
  const grid = ghPos(el('div', { class: 'gh-grid', role: 'list', 'aria-label': 'Resources' }), 98, 450, 790, 530);
  const draw = () => {
    const w = s.feedWords.toLowerCase().trim();
    grid.replaceChildren(...rows.filter(r => { const n = (gameScreenRow(r.type) || {}).name || r.name || ''; return !w || n.toLowerCase().includes(w); }).slice(0, 120).map(r => {
      const name = (gameScreenRow(r.type) || {}).name || r.name || '';
      return el('div', { class: 'gh-tile gh-res', role: 'listitem', tabindex: '0', title: name.toUpperCase() + '\n' + r.count.toLocaleString() + ' owned\n(Which secretion it feeds is not in Pantheon\'s data.)' },
        el('span', { class: 'gh-res-count' }, '✓ ' + r.count.toLocaleString()), el('span', { class: 'gh-tile-icon' }, gameScreenPic(r.type, 'm', '')), el('span', { class: 'gh-tile-name' }, name));
    }));
  };
  const search = el('input', { class: 'gh-search', type: 'search', placeholder: 'SEARCH...', value: s.feedWords, 'aria-label': 'Search resources' });
  search.addEventListener('input', () => { s.feedWords = search.value; draw(); });
  draw();
  stage.append(ghPos(el('div', { class: 'gh-sort' }, 'COUNT', el('span', {}, '▼')), 95, 397, 237, 33),
    ghPos(el('div', { class: 'gh-search-box' }, search, el('span', { class: 'gh-mag', 'aria-hidden': 'true' }, '⌕')), 640, 397, 238, 33), grid);
  // The six secretions in the account's order (the game's own order was not confirmed).
  (h.secretions || []).slice(0, 6).forEach((x, i) => {
    const y = 158 + i * 139, pct = Math.max(0, Math.min(100, x.percent));
    stage.append(ghPos(el('div', { class: 'gh-pct' }, (Math.round(x.percent * 10) / 10) + '%'), 1618, y + 42, 88, 38),
      ghPos(el('div', { class: 'gh-ring', tabindex: '0', title: x.name.toUpperCase() + ': ' + (Math.round(x.percent * 10) / 10) + '% of the tank', style: '--fill:' + pct.toFixed(1) + '%' },
        gameScreenPic(x.type, 'm', x.name)), 1705, y, 120, 120));
  });
  stage.append(ghPos(el('div', { class: 'gh-buttons' }, el('span', { class: 'gh-i' }, 'i'),
    el('button', { class: 'gh-btn', type: 'button', onclick: () => { gameHelminthState.view = 'infuse'; redraw(); } }, 'BACK')), 1480, 990, 340, 36));
}

// ARCHON SHARDS: the five slots in a shallow W around the middle (308 apart, each row 175-180 lower), joined by thin
// red-orange lines with dots, each bonus under its slot; the counts per colour at the top right; the two fusion
// buttons; the stats panel; and a picker for the Warframe (Pantheon's own: the game shows the one in the Arsenal).
const GH_SLOTS = [[332, 410], [640, 585], [948, 765], [1256, 585], [1564, 410]];
function ghShards(stage, redraw) {
  const s = gameHelminthState, B = PantheonBlocks;
  const frames = account.arsenal.filter(a => a.group === 'Warframes').sort((a, b) => (b.shards.length - a.shards.length) || a.name.localeCompare(b.name));
  const pick = frames.find(a => a.type === s.frame) || frames[0] || null;
  // The lines behind the slots (the owner, s57: "six points that extend from the corners of the hexagons"; seen
  // close up in the capture): each hexagon throws six spokes outward, the lines from its centre through its six
  // corners carried on past the frame. A large dot sits on the frame's corner and smaller dots follow along each spoke.
  // The two side spokes are horizontal and long, reaching a common edge on each side (the game's 465 and its mirror;
  // here 150 and 1770). The four slanting ones run on to about 210 px from the centre and fade out, with a large dot at about 160 and a small one at 173.
  let lines = '';
  const dot = (x, y, r, o) => '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '"' + (o != null ? ' fill-opacity="' + o + '"' : '') + '/>';
  for (const [cx, cy] of GH_SLOTS) {
    for (const [vx, vy] of [[-118, 0], [118, 0], [-59, -110], [59, -110], [-59, 110], [59, 110]]) {
      const len = Math.hypot(vx, vy), ux = vx / len, uy = vy / len;
      const at = r => [cx + ux * r, cy + uy * r];
      const [x0, y0] = at(len);   // the frame's corner
      lines += dot(x0, y0, 4.5);
      if (vy === 0) {   // a side spoke: horizontal, to the common edge
        const edge = vx < 0 ? 150 : 1770;
        lines += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + edge + '" y2="' + y0 + '"/>';
        for (const d of [24, 50, 82]) lines += dot(x0 + Math.sign(vx) * d, y0, d === 50 ? 3.4 : 2.4);
        for (let d = 140; Math.sign(vx) * (edge - (x0 + Math.sign(vx) * d)) > 20; d += 64) lines += dot(x0 + Math.sign(vx) * d, y0, 2.2, 0.7);
      } else {          // a slanting spoke, fading out
        // (measured on the capture: a large dot about 160 from the centre, a small one at 172, the line on to ~210)
        const [x1, y1] = at(210);
        lines += '<line x1="' + x0.toFixed(1) + '" y1="' + y0.toFixed(1) + '" x2="' + x1.toFixed(1) + '" y2="' + y1.toFixed(1) + '" stroke="url(#ghfade' + (vx < 0 ? 'l' : 'r') + (vy < 0 ? 'u' : 'd') + ')" stroke-width="2" stroke-opacity="1"/>';
        lines += dot(...at(160), 3.6) + dot(...at(173), 2.2, 0.85);
      }
    }
  }
  // the fades for the slanting spokes: full at the frame, gone at the end
  const fades = [['lu', 1, 1], ['ru', 0, 1], ['ld', 1, 0], ['rd', 0, 0]].map(([k, x, y]) => '<linearGradient id="ghfade' + k + '" x1="' + x + '" y1="' + y + '" x2="' + (1 - x) + '" y2="' + (1 - y) + '"><stop offset="0" stop-color="#ff3a10"/><stop offset=".65" stop-color="#ff3a10"/><stop offset="1" stop-color="#ff3a10" stop-opacity="0"/></linearGradient>').join('');
  for (const [x, y] of GH_SLOTS) lines += '<path d="M' + (x - 40) + ' ' + (y + 210) + ' L' + x + ' ' + (y + 250) + ' L' + (x + 40) + ' ' + (y + 210) + '" fill="none" stroke-opacity=".25" stroke-width="5"/>';
  stage.append(ghPos(ghSvg('<svg viewBox="0 0 1920 1080" width="1920" height="1080"><defs>' + fades + '</defs><g stroke="#ff3a10" stroke-opacity=".7" stroke-width="1.5" fill="#ff3a10">' + lines + '</g></svg>', 'gh-lines'), 0, 0, 1920, 1080));
  if (pick) stage.append(ghPos(el('div', { class: 'gh-frame-pic' }, gameScreenPic(pick.picture || pick.type, 'l', pick.name)), 810, 230, 300, 300));
  GH_SLOTS.forEach(([x, y], i) => {
    const sh = pick && pick.shards[i];
    const gives = sh ? B.shardGives(sh).words : '';
    stage.append(ghPos(el('div', { class: 'gh-slot' + (sh ? ' filled' : ''), tabindex: '0', title: sh ? B.shardName(sh).toUpperCase() + '\n' + gives : 'Empty shard slot' },
      ghSvg(ghSlotSvg(!!sh, sh && sh.colour), 'gh-slot-frame'), sh ? ghShard(sh.colour, sh.tauforged, 'l', B.shardName(sh)) : null), x - 118, y - 110, 236, 220));
    if (sh) stage.append(ghPos(el('div', { class: 'gh-gives' }, sh.tauforged ? el('span', { class: 'gh-up', title: 'Tauforged' }, '≙ ') : null, gives), x - 125, y + 122, 250));
  });
  // the counts: the colour's emblem, then plain (in a dark band with an orange edge, as the game draws that row) and
  // Tauforged, each a small shard in a hexagon (the shard spills over it) and the number
  stage.append(ghPos(el('span', { class: 'gh-count-band' }), 1196, 136, 630, 36));
  PantheonScreens.shardCounts(account.resources, B.SHARD_ID).forEach((c, i) => {
    const x = 1218 + i * 102;
    const bonuses = (B.SHARD_GIVES[c.colour] || []).map(r => r[1]).join('\n');
    stage.append(ghPos(ghImg('shard-emblem-' + GH_SHARD_EMBLEM[c.colour], 'gh-emblem'), x + 2, 90, 40, 40),
      ghPos(el('div', { class: 'gh-count', tabindex: '0', title: c.colour.toUpperCase() + ' ARCHON SHARD\nEMBED BONUSES:\n' + bonuses },
        el('span', { class: 'gh-count-hex' }, c.id ? ghShard(c.colour, false, 's', '') : null), el('b', {}, c.plain.toLocaleString())), x - 14, 133, 100, 42),
      ghPos(el('div', { class: 'gh-count', tabindex: '0', title: 'TAUFORGED ' + c.colour.toUpperCase() + ' ARCHON SHARD\n' + c.tauforged.toLocaleString() + ' held' },
        el('span', { class: 'gh-count-hex tau' }, c.id ? ghShard(c.colour, true, 's', '') : null), el('b', {}, c.tauforged.toLocaleString())), x - 14, 182, 100, 42));
  });
  stage.append(ghPos(el('span', { class: 'gh-fusion', tabindex: '0', title: 'Coalescent Fusion: 2 different Archon Shards make 1 Coalescent Shard (in the game; FUSE costs 50).' }, ghImg('fusion-coalescent')), 1720, 292, 100, 96),
    ghPos(el('span', { class: 'gh-fusion', tabindex: '0', title: 'Ascent Fusion: 3 Archon Shards of the same colour make 1 Tauforged Archon Shard (in the game; FUSE costs 100).' }, ghImg('fusion-ascent')), 1720, 432, 100, 96));
  // the stats panel: the Warframe's numbers with its first saved config and its shards
  const st = ghStats(pick);
  const row = (label, value) => el('div', { class: 'gh-stat' }, el('span', {}, label), el('b', {}, value));
  stage.append(ghPos(el('div', { class: 'gh-stats' }, ...(st ? [row('Health', st.health), row('Shield', st.shield), row('Armor', st.armor), row('Energy', st.energy), row('Sprint Speed', st.sprint),
    el('div', { class: 'gh-stat-gap' }), el('div', { class: 'gh-stat-head' }, 'ABILITY'), row('Duration', st.duration), row('Efficiency', st.efficiency), row('Range', st.range), row('Strength', st.strength)] : [])), 1465, 655, 357, 318));
  const sel = el('select', { class: 'gh-picker', 'aria-label': 'Warframe' }, ...frames.map(a => { const o = el('option', { value: a.type }, a.name.toUpperCase() + (a.shards.length ? '  (' + a.shards.length + ')' : '')); if (pick && a.type === pick.type) o.selected = true; return o; }));
  sel.addEventListener('change', () => { s.frame = sel.value; redraw(); });
  stage.append(ghPos(sel, 98, 205, 284, 36),
    ghPos(el('div', { class: 'gh-buttons' }, el('span', { class: 'gh-i' }, 'i'), el('span', { class: 'gh-btn' }, 'BACK')), 1640, 990, 180, 36));
}
// The stats panel's numbers: PantheonFrameStats and PantheonAbilities.buildStats with the Warframe's first saved
// config (the game shows the config in use; the account does not say which that is) and its shards.
function ghStats(item) {
  if (!item || typeof PantheonFrameStats === 'undefined' || typeof catalogueById === 'undefined' || !catalogueById) return null;
  try {
    const row = catalogueById.get(item.type); if (!row) return null;
    const base = PantheonFrameStats.forRow(row), b = (item.builds || [])[0] || {};
    const entry = t => { const r = t ? gameScreenRow(t) : null; return r ? r.entry : null; };
    const mods = [].concat(b.mods || [], [b.aura, b.exilus]).filter(Boolean).map(x => ({ mod: entry(x.type), rank: x.rank })).filter(x => x.mod);
    const arcanes = (b.arcanes || []).map(x => ({ arcane: entry(x.type), rank: x.rank })).filter(x => x.arcane);
    const fr = PantheonFrameStats.build(base, { mods, arcanes, shards: item.shards || [], invigorations: [] });
    const ab = PantheonAbilities.buildStats({ mods, arcanes, shards: item.shards || [], invigorations: [], use: {}, statusCount: 0 });
    const n = v => Math.round(Number(v) || 0).toLocaleString(), p = v => Math.round((Number(v) || 0) * 100) + '%';
    return { health: n(fr.stats.health), shield: n(fr.stats.shield), armor: n(fr.stats.armor), energy: n(fr.stats.energy), sprint: String(Math.round((Number(fr.stats.sprint) || 0) * 100) / 100),
      duration: p(ab.stats.duration), efficiency: p(ab.stats.efficiency), range: p(ab.stats.range), strength: p(ab.stats.strength) };
  } catch (e) { return null; }
}
