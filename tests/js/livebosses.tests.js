// Tests for the squad's damage on a boss from the game's log (app/js/engine/livebosses.js, plan 46).
'use strict';

(function (T) {
  const B = window.PantheonLiveBosses, W = window.PantheonWeapon;
  // A made-up table in the wiki's shape: one Acolyte, one ordinary enemy.
  const enemies = {
    MadeUpAcolyte: { General: { Faction: 'Stalker', InternalName: '/Lotus/Types/Enemies/Acolytes/MadeUpAcolyteAgent' }, Stats: { Health: 2500, Shield: 1500, Armor: 50, BaseLevel: 1 } },
    Lancer: { General: { Faction: 'Grineer', InternalName: '/Lotus/Types/Enemies/Grineer/Lancer' }, Stats: { Health: 100, Armor: 100, BaseLevel: 1 } }
  };

  T('live bosses: an Acolyte (the log does not say which) is any Acolyte in the table; the Hokra Brothers have no numbers yet', () => {
    return B.bossRecord(enemies, 'Acolyte') === enemies.MadeUpAcolyte && B.bossRecord(enemies, 'Hokra Sten') === null
      && B.bossRecord(enemies, 'Lancer') === enemies.Lancer && B.bossRecord(null, 'Acolyte') === null;
  });

  T('live bosses: health and shields over the time it lived; Steel Path x2.5; the level scales it as every other enemy', () => {
    const at1 = B.bossRate(enemies, { name: 'Acolyte', level: 1, spawnedAt: 1000, killedAt: 11000 }, false);
    const sp1 = B.bossRate(enemies, { name: 'Acolyte', level: 1, spawnedAt: 1000, killedAt: 11000 }, true);
    const hi = B.bossRate(enemies, { name: 'Acolyte', level: 155, spawnedAt: 1000, killedAt: 49000 }, true);
    const t = W.scaleEnemy(enemies.MadeUpAcolyte, 155, true);
    return at1.pool === 4000 && at1.seconds === 10 && at1.perSecond === 400 && sp1.pool === 10000
      && Math.abs(hi.pool - (t.health + t.shield)) < 1e-6 && Math.abs(hi.perSecond - hi.pool / 48) < 1e-6 && hi.pool > 1e6;
  });

  T('live bosses: no figure for a boss still alive, one with no level, or one with no numbers', () => {
    return B.bossRate(enemies, { name: 'Acolyte', level: 100, spawnedAt: 1000, killedAt: 0 }, true) === null
      && B.bossRate(enemies, { name: 'Acolyte', level: null, spawnedAt: 1000, killedAt: 5000 }, true) === null
      && B.bossRate(enemies, { name: 'Hokra Sten', level: 200, spawnedAt: 1000, killedAt: 5000 }, true) === null;
  });
})(window.PantheonTest);
