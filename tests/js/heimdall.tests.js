// Heimdall's words for the game's internal names (s59): the owner's Fornax bounty of 2026-12-11 showed the node as
// "TauNode120" and an attacker's weapon as "TscSoldatoQuadPistols". The helper's side is checked in Test-Pantheon.ps1.
'use strict';

(function (T) {
  T('Heimdall (s59): where a mission is, from the node\'s name in the game data, with the type only when the name does not say it', () => {
    const had = Object.prototype.hasOwnProperty.call(window, 'placeLabel');
    const bare = heimdallWhere({ missionType: 'MT_RACKET', node: 'TauNode120' }) === 'racket · TauNode120';
    window.placeLabel = a => ({ TauNode120: 'Racket (FORNAX)', TauNode124: 'SURVIVAL (FORNAX)', Node7: 'Apollodorus (Mercury)' })[a.node] || a.node;
    try {
      return bare && heimdallWhere({ missionType: 'MT_RACKET', node: 'TauNode120' }) === 'Racket (FORNAX)' &&
        heimdallWhere({ missionType: 'MT_SURVIVAL', node: 'TauNode124' }) === 'SURVIVAL (FORNAX)' &&
        heimdallWhere({ missionType: 'MT_SURVIVAL', node: 'Node7' }) === 'survival · Apollodorus (Mercury)' &&
        heimdallWhere({ node: 'Node7' }) === 'Apollodorus (Mercury)';
    } finally { if (!had) delete window.placeLabel; }
  });
  T('Heimdall (s59): an attacker\'s weapon in words; an enemy\'s body (…Suit, …PowerSuit) is no weapon and gives none', () =>
    heimdallWeapon('TscSoldatoQuadPistols') === 'Soldato Quad Pistols' && heimdallWeapon('EsoptrolystDashTrigger') === 'Esoptrolyst Dash Trigger' &&
    heimdallWeapon('TscEsoptrolystSuitC') === '' && heimdallWeapon('TscVulchieUnclePowerSuit') === '' && heimdallWeapon('') === '' && heimdallWeapon(null) === '');
})(window.PantheonTest);
