// Tests for a Railjack's own numbers (app/js/engine/railship.js) and its parts read from a made-up account.
'use strict';

(function (T) {
  const R = window.PantheonRailship, A = window.PantheonAccount;
  // The wiki's figures for these rows (Shield Array, Engines, Plating pages; Module:Weapons/data/railjack), 2026-12-04.
  const table = { base: { hull: 1050, armor: 650, shield: 1000, recharge: 5, delay: 5, speed: 150, boost: 1.25 },
    parts: { shield: { 'Mk III': { Zetki: { shield: [1050, 1500], delayCut: [1, 4], recharge: [10, 12] } }, starter: { Sigma: { shield: [1000, 1000], delayCut: [0, 0], recharge: [5, 5] } } },
      engines: { 'Mk III': { Vidar: { speed: [30, 60], boost: [0.05, 0.2] }, Sigma: { speed: [30, 30], boost: [0.2, 0.2] } } },
      plating: { 'Mk III': { Lavan: { hull: [4500, 6000], armor: [2150, 2688] } } } },
    guns: { '/Lotus/Weapons/CrewShip/MassDriver/AutoCannon/ZektiAutoCannonTierC': { name: 'Zetki Apoc Mk III', kind: 'turret', damage: { Puncture: 523.6, Slash: 224.4 }, crit: 0.3, critMult: 2, status: 0.1, fireRate: 8.33, multishot: 1, heatPerShot: 18, heatCap: 1000 },
      '/Lotus/Weapons/CrewShip/Missiles/MissleLauncherWeaponTierC': { name: 'Tycho Seeker Mk III', kind: 'ordnance', damage: { Blast: 39168 }, crit: 0.5, critMult: 2, status: 0, fireRate: 1, multishot: 1, heatPerShot: 0, heatCap: 0 } } };

  T('railjack: a part\'s roll places it in its House and Mk\'s range; the bare ship has the base; speed is (150 + the Engines\' bonus) x the Plexus, boost (1.25 + its bonus) x the Plexus; the Plexus\'s always-on lines count and the rest stay in words', () => {
    const bare = R.ship({ table });
    const s = R.ship({ table, parts: { shield: { house: 'Zetki', mark: 'Mk III', rolls: { ShieldMax: 0.5, ShieldRegenDelay: 1, ShieldRegenRate: 0 } }, engines: { house: 'Vidar', mark: 'Mk III', rolls: { EngineSpeed: 1, BoostSpeed: 0 } }, plating: { house: 'Lavan', mark: 'Mk III', rolls: {} } },
      plexusLines: ['+38.3% Railjack Speed', '+67.5% Railjack Boost Speed', '+33.75% Hull and Armor', '+38.25% Max Shields and Shield Recharge', '+35% Turret Damage per enemy destroyed, for 8s (Maximum 5 stacks)'] });
    const close = (a, b) => Math.abs(a - b) < 1e-6;
    return bare.hull === 1050 && bare.shield === 1000 && bare.speed === 150 && bare.delay === 5
      && close(s.shield, 1275 * 1.3825) && close(s.recharge, 10 * 1.3825) && s.delay === 1 && close(s.hull, 6000 * 1.3375) && close(s.armor, 2688 * 1.3375)
      && close(s.speed, 210 * 1.383) && close(s.boost, 1.3 * 1.675) && close(s.boostSpeed, s.speed * s.boost) && s.words.length === 1 && /per enemy/.test(s.words[0]);
  });

  T('railjack: a gun\'s damage a second averages crits with the Plexus\'s turret damage, critical chance and critical damage; an innate bonus (30-60%) goes by its roll; ordnance takes ordnance damage only; shots before it overheats', () => {
    const apoc = '/Lotus/Weapons/CrewShip/MassDriver/AutoCannon/ZektiAutoCannonTierC', tycho = '/Lotus/Weapons/CrewShip/Missiles/MissleLauncherWeaponTierC';
    const s = R.ship({ table, plexusLines: ['+112.5% Turret Damage', '+75% Turret Critical Chance', '+127.3% Ordnance Damage'],
      guns: { port: { type: apoc, innate: { tag: 'InnateDamage', roll: 0.5 } }, ordnance: { type: tycho, innate: null }, pilot: { type: '/nothing' } } });
    const p = s.guns.port, o = s.guns.ordnance, close = (a, b) => Math.abs(a - b) < 1e-6;
    return close(p.perShot, 748 * 1.45 * 2.125) && close(p.critChance, 0.525) && close(p.avgHit, p.perShot * 1.525) && close(p.dps, p.avgHit * 8.33) && p.heatShots === 55 && p.bonus === '+45% damage'
      && close(o.perShot, 39168 * 2.273) && close(o.critChance, 0.5) && o.heatShots === null && !s.guns.pilot
      && R.gunStats(table.guns[apoc], { tag: 'InnateFireRate', roll: 1 }, {}).fireRate === 8.33 * 1.6;
  });

  T('railjack: the account\'s parts (Shield Array, Engines, Plating) with their rolls and which are fitted, and its guns with their innate bonus in their seats', () => {
    const M = 0x3FFFFFFF, oid = s => ({ $oid: s });
    const inv = { CrewShipWeaponSkins: [
      { ItemType: '/Lotus/Upgrades/Skins/RailJack/ShieldArrayZektiC', ItemId: oid('a1'), UpgradeFingerprint: JSON.stringify({ buffs: [{ Tag: 'ShieldMax', Value: M }, { Tag: 'ShieldRegenRate', Value: 0 }] }) },
      { ItemType: '/Lotus/Upgrades/Skins/RailJack/HullMaterialsLavanB', ItemId: oid('a2'), UpgradeFingerprint: { buffs: [{ Tag: 'Hull', Value: M / 2 }] } },
      { ItemType: '/Lotus/Upgrades/Skins/RailJack/EnginesVidarC', ItemId: oid('a3') } ],
      CrewShipWeapons: [{ ItemType: '/Lotus/Weapons/CrewShip/MassDriver/AutoCannon/ZektiAutoCannonTierC', ItemId: oid('g1'), UpgradeFingerprint: JSON.stringify({ buffs: [{ Tag: 'InnateDamage', Value: M }] }) }],
      CrewShips: [{ ItemType: '/Lotus/Types/Game/CrewShip/RailJack/DefaultHarness', Configs: [{ Skins: [oid('a1'), oid('a2')] }], Weapon: { PILOT: { PRIMARY_A: { ItemId: oid('g1'), ItemType: '/Lotus/Weapons/CrewShip/MassDriver/AutoCannon/ZektiAutoCannonTierC' } }, PORT_GUNS: { PRIMARY_A: { ItemId: oid('g1') } } } }] };
    const rj = A.buildAccount(inv, []).summary.railjack, sh = rj.parts.find(p => p.part === 'shield'), pl = rj.parts.find(p => p.part === 'plating'), en = rj.parts.find(p => p.part === 'engines');
    return rj.hasShip && rj.parts.length === 3 && sh.house === 'Zetki' && sh.mark === 'Mk III' && sh.rolls.ShieldMax === 1 && sh.rolls.ShieldRegenRate === 0 && sh.fitted
      && pl.house === 'Lavan' && pl.mark === 'Mk II' && Math.abs(pl.rolls.Hull - 0.5) < 1e-6 && pl.fitted && !en.fitted
      && rj.guns.length === 1 && rj.guns[0].innate.tag === 'InnateDamage' && rj.guns[0].innate.roll === 1 && rj.seats.pilot.id === 'g1' && rj.seats.port.id === 'g1' && !rj.seats.ordnance
      && A.buildAccount({}, []).summary.railjack.parts.length === 0;
  });
})(window.PantheonTest);
