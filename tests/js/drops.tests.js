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
  // (s57) Varzia's stock: a vaulted relic she sells now reads so and can be had; next week it reads vaulted again.
  T('drops: a vaulted relic Varzia sells now reads "Varzia sells it now", is not vaulted, and goes back when she stops', () => {
    const all = { relics: [{ tier: 'Axi', relicName: 'Z9', state: 'Intact', rewards: [{ itemName: 'Paris Prime Grip', chance: 11 }] }, { tier: 'Meso', relicName: 'B2', state: 'Intact', rewards: [{ itemName: 'Paris Prime Grip', chance: 2 }] }] };
    const idx = D.buildDropIndex(all), grip = () => D.sourcesFor(idx, 'Paris Prime Grip');
    const n = D.markOnSale(idx, ['Meso B2 Relic']);
    const on = grip().map(s => [s.where, s.vaulted, !!s.varzia]);
    const n2 = D.markOnSale(idx, []);
    const off = grip().map(s => [s.where, s.vaulted, !!s.varzia]);
    return n === 1 && on[0][0] === 'Meso B2 (Intact, Varzia sells it now)' && on[0][1] === false && on[0][2] && on[1][1] === true &&
      n2 === 0 && off.every(x => x[1] === true && !x[2] && / vaulted\)$/.test(x[0])) && D.markOnSale(null, ['x']) === 0;
  });
})(window.PantheonTest);
