// Pantheon engine: the squad's damage on a boss from the game's log (plan 46, s59). The log gives a boss's level and
// when it appeared and died (Pantheon.Live.psm1); its health and shields at that level come from the wiki's enemy
// table scaled the way every other enemy is (PantheonWeapon.scaleEnemy, Steel Path x2.5). Health plus shields over
// the time it lived is the health the whole squad took off it each second. It is not the damage dealt: armour,
// damage attenuation (Acolytes have it) and the time a boss spends out of reach all lower it, so it is a floor.
// Pure functions; Heimdall (app/js/heimdall.js) shows them.
'use strict';

(function (global) {
  // The wiki table's record for a boss as the log names it. Acolytes all share one set of numbers; the log does not
  // say which one came, so the first Acolyte in the table stands for all six. The Hokra Brothers have no numbers on
  // the wiki yet (their pages were "work in progress" on 2026-12-10): null until the table has them.
  function bossRecord(enemies, name) {
    if (!enemies || !name) return null;
    const plain = String(name).replace(/^Hokra[ -]/, 'Hokra-');
    if (enemies[plain]) return enemies[plain];
    if (/^Acolyte$/.test(name) || /Acolyte/i.test(name)) {
      for (const n of Object.keys(enemies)) {
        const g = enemies[n] && enemies[n].General;
        if (g && /\/Acolytes\//.test(g.InternalName || '')) return enemies[n];
      }
    }
    return null;
  }

  // { pool, health, shield, perSecond, seconds } for one boss the log followed, or null when its numbers, level or
  // times are missing. boss: { name, level, spawnedAt, killedAt } (milliseconds).
  function bossRate(enemies, boss, steelPath) {
    if (!boss || !boss.level || !boss.spawnedAt || !boss.killedAt || boss.killedAt <= boss.spawnedAt) return null;
    const rec = bossRecord(enemies, boss.name);
    if (!rec || typeof PantheonWeapon === 'undefined') return null;
    const t = PantheonWeapon.scaleEnemy(rec, boss.level, !!steelPath);
    const pool = (t.health || 0) + (t.shield || 0);
    if (!pool) return null;
    const seconds = (boss.killedAt - boss.spawnedAt) / 1000;
    return { pool, health: t.health, shield: t.shield, armor: t.armor, seconds, perSecond: pool / seconds };
  }

  const api = { bossRecord, bossRate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonLiveBosses = api;
})(typeof window !== 'undefined' ? window : globalThis);
