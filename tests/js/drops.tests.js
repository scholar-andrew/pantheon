// Tests for the drop index (app/js/engine/drops.js): vaulted relics told apart.
'use strict';

(function (T) {
  const D = window.PantheonDrops;
  T('drops: a relic nothing gives any more is marked vaulted and comes after the ones that can still be had', () => {
    const all = {
      missionRewards: { Void: { Hepit: { gameMode: 'Capture', rewards: [{ itemName: 'Lith A1 Relic', chance: 14 }] } } },
      relics: [
        { tier: 'Lith', relicName: 'A1', state: 'Intact', rewards: [{ itemName: 'Braton Prime Barrel', chance: 2 }] },
        { tier: 'Axi', relicName: 'Z9', state: 'Intact', rewards: [{ itemName: 'Braton Prime Barrel', chance: 25.33 }, { itemName: 'Paris Prime Grip', chance: 11 }] }]
    };
    const idx = D.buildDropIndex(all), barrel = D.sourcesFor(idx, 'Braton Prime Barrel'), grip = D.sourcesFor(idx, 'Paris Prime Grip');
    return barrel.length === 2 && barrel[0].relic === 'Lith A1' && !barrel[0].vaulted && barrel[0].where === 'Lith A1 (Intact)'
      && barrel[1].vaulted === true && barrel[1].where === 'Axi Z9 (Intact, vaulted)' && grip.length === 1 && grip[0].vaulted === true
      && D.sourcesFor(idx, 'Lith A1 Relic')[0].kind === 'Mission';
  });
})(window.PantheonTest);
