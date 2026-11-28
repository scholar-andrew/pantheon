// Pictures and core symbols (plan 22 step 1): the addresses the page asks for.
'use strict';
(function (T) {
  const P = window.PantheonPictures;
  T('Pictures: a game thing\'s picture is asked from the helper by its id, encoded; anything that is not a game id gets none', () =>
    P.pictureUrl('/Lotus/Powersuits/Sandman/Sandman') === '/picture?id=%2FLotus%2FPowersuits%2FSandman%2FSandman' &&
    P.pictureUrl('/Other/Thing') === null && P.pictureUrl('/Lotus/a b') === null && P.pictureUrl('/Lotus/x?y=1') === null &&
    P.pictureUrl('https://example.invalid/x.png') === null && P.pictureUrl(null) === null && P.pictureUrl('') === null);
  T('Pictures: every polarity a slot can be given has its own symbol; no polarity has none', () =>
    window.PantheonCapacity.PICKABLE.every(p => /^\/img\/core\/polarity-[a-z]+\.svg$/.test(P.polarityUrl(p) || '')) &&
    P.polarityUrl('AP_ATTACK') === '/img/core/polarity-madurai.svg' && P.polarityUrl('AP_UNIVERSAL') === null && P.polarityUrl('') === null);
  T('Pictures: damage types have icons (the engine\'s names); bookkeeping types have none', () =>
    ['Impact', 'Puncture', 'Slash', 'Heat', 'Cold', 'Electricity', 'Toxin', 'Blast', 'Radiation', 'Gas', 'Magnetic', 'Viral', 'Corrosive', 'Void', 'Tau', 'True'].every(t => P.damageUrl(t) === '/img/core/damage-' + t.toLowerCase() + '.png') &&
    P.damageUrl('Cinematic') === null && P.damageUrl('../x') === null);
  T('Pictures: core items, rank stars and mod card parts come from the shipped set only', () =>
    P.itemUrl('forma') === '/img/core/item-forma.png' && P.itemUrl('reactor') === '/img/core/item-reactor.png' && P.itemUrl('nope') === null &&
    P.starUrl(true) === '/img/core/rank-star-on.png' && P.starUrl(false) === '/img/core/rank-star-off.png' &&
    P.modPartUrl('gold', 'frametop') === '/img/core/mod-gold-frametop.png' && P.modPartUrl('riven', 'background') === null && P.modPartUrl('plastic', 'frametop') === null &&
    P.modPartUrl('peculiar', 'frametop') === '/img/core/mod-peculiar-frametop.png' && P.modHeaderUrl('umbra') === '/img/core/mod-header-umbra.png' &&
    P.modHeaderUrl('vigilante') === '/img/core/mod-header-vigilante.png' && P.modHeaderUrl('archon') === null && P.modPartUrl('archon', 'frame') === '/img/core/mod-archon-frame.png' && P.modPartUrl('archon', 'frametop') === '/img/core/mod-archon-frametop.png');
})(window.PantheonTest);
