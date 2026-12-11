// Tests for the Portau advice (app/js/engine/portau.js). Boards and hands are made up.
'use strict';

(function (T) {
  const P = window.PantheonPortau;
  // A board from the slots that are filled: { 'A': 'card', '7': 'joker', ... }.
  function board(filled) {
    const b = [];
    for (let i = 0; i < 13; i++) b.push(filled[P.RANKS[i]] || null);
    return b;
  }

  T('portau: a card scores 2 with one side filled, 4 with both, 7 at a midpoint; A and K have one side', () => {
    const b = board({ A: 'card', 7: 'card' });
    return P.points(b, 3) === 7 && P.points(b, 4) === 4 && P.points(b, 9) === 2 && P.points(b, 12) === 2
      && P.points(b, 0) === null && P.points(board({ 2: 'joker', 6: 'card' }), 2) === 4 && P.points(board({ 2: 'joker', 6: 'card' }), 3) === 7;
  });

  T('portau: a Joker goes on any empty slot; a real card takes a Joker on its slot back (0 points, the Joker to its hand)', () => {
    const b = board({ 5: 'joker', 9: 'card' });
    const list = P.plays(b, ['5', 'JK', '9']);
    const take = list.find((p) => p.card === '5');
    const after = P.apply(b, ['5', 'JK', '9'], take);
    return take.capture && take.points === 0 && list.filter((p) => p.card === 'JK').length === 11 && !list.some((p) => p.card === '9')
      && after.board[4] === 'card' && after.hand.filter((c) => c === 'JK').length === 2;
  });

  T('portau: take the 7 when holding the midpoint card', () => {
    const a = P.advise({ board: board({ 3: 'card', 9: 'card' }), mine: ['6', '2', 'Q', 'K'], theirs: ['4', '5', 'J', 'A'], myTurn: true });
    return a.play.card === '6' && a.play.points === 7 && /midway between 3 and 9/.test(a.lines.join(' '));
  });

  T('portau: no play that opens a midpoint the other side holds the card for', () => {
    // 5 beside 3 opens 4 (1-1); The House holds a 4. 8 scores the same 2 and opens nothing.
    const a = P.advise({ board: board({ 3: 'card' }), mine: ['5', '8', 'K', 'A'], theirs: ['4', 'Q', 'Q', '2'], myTurn: true });
    return a.play.card !== '5';
  });

  T('portau: a warning when the chosen play still hands over a 7', () => {
    // Only the 5 can be placed, and it opens 4 for The House.
    const a = P.advise({ board: board({ 3: 'card', 8: 'card', 9: 'card', 10: 'card', J: 'card', Q: 'card', K: 'card', A: 'card', 2: 'card' }), mine: ['5', 'Q', 'K', '9'], theirs: ['4', 'Q', '9', '10'], myTurn: true });
    return a.play.card === '5' && a.warnings.some((w) => /opens 4 for 7/.test(w));
  });

  T('portau: trade dead cards first, but not one drawn earlier this turn', () => {
    const b = board({ 10: 'card', Q: 'card' });
    const a = P.advise({ board: b, mine: ['10', 'Q', '6', '3'], theirs: ['A', 'A', '2', '2'], myTurn: true });
    const l = P.advise({ board: b, mine: ['10', 'Q', '6', '3'], theirs: ['A', 'A', '2', '2'], myTurn: true, locked: ['Q'] });
    return a.trades.map((t) => t.card).sort().join() === '10,Q' && /Trade first: 10/.test(a.lines[0])
      && l.trades.map((t) => t.card).join() === '10' && l.notes.some((n) => /Q was just drawn/.test(n));
  });

  T('portau: a second copy of the card being played is traded before the play', () => {
    const a = P.advise({ board: board({ 3: 'card', 9: 'card' }), mine: ['6', '6', 'Q', 'K'], theirs: ['4', '5', 'J', 'A'], myTurn: true });
    return a.play.card === '6' && a.trades.some((t) => t.card === '6' && /second 6/.test(t.why));
  });

  T('portau: a Joker where The House holds that card is flagged; a Joker counts as a 7 anywhere a midpoint is open', () => {
    const a = P.advise({ board: board({ 2: 'card', 6: 'card', 7: 'card', 8: 'card', 9: 'card', 10: 'card', J: 'card', Q: 'card', K: 'card', A: 'card' }), mine: ['JK', 'Q', 'Q', 'K'], theirs: ['4', '5', '5', '9'], myTurn: true });
    // 3, 4, 5 open: 4 is midway between 2 and 6.
    return a.play.card === 'JK' && a.play.slot === 3 && a.play.points === 7 && a.warnings.some((w) => /holds a 4/.test(w));
  });

  T('portau: on The House\'s turn, the 7s it can take', () => {
    const a = P.advise({ board: board({ 3: 'card', 9: 'card' }), mine: ['2'], theirs: ['6', 'K'], myTurn: false });
    return a.play === null && a.lines[0] === 'The House to play.' && /7 on 6/.test(a.lines[1]);
  });

  T('portau: log card ids: 1-52 are four suits of A..K, 53-56 Jokers', () => {
    return P.cardOfId(39) === 'K' && P.cardOfId(24) === 'J' && P.cardOfId(49) === '10' && P.cardOfId(28) === '2'
      && P.cardOfId(1) === 'A' && P.cardOfId(56) === 'JK' && P.cardOfId(53) === 'JK' && P.cardOfId(0) === null && P.cardOfId('nil') === null;
  });

  T('portau: unseen cards: four of each, less the board and both hands', () => {
    const u = P.unseen(board({ 5: 'card', 6: 'joker' }), ['5', 'JK'], ['5', 'K']);
    return u.left['5'] === 1 && u.left.JK === 2 && u.left.K === 3 && u.total === 56 - 6;
  });
})(window.PantheonTest);
