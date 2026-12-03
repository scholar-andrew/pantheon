// Pantheon engine: a Kitgun or a Zaw worked out from its parts (s57). Pure functions.
// DE's export lists each part with no numbers of its own (a chamber or strike carries its damage split only), so the
// numbers are the WARFRAME Wiki's (app/data/wiki/modular.json, from Module:Modular/data), put together the way the
// wiki's own Module:Modular does (read 2026-12-03):
//   Kitgun: damage and fire rate are the chamber's for that grip; critical chance, critical multiplier and status
//     chance are the chamber's plus the loader's; the magazine is the chamber's for the loader's size; the reload is
//     the loader's. A grip of the primary set makes a primary.
//   Zaw: damage is the strike's total plus the grip's and the link's, times the strike's multiplier for a one- or
//     two-handed grip, split as the strike splits it (a Plague strike: the added damage shared equally by its four
//     types); attack speed is the grip's plus the strike's and the link's; critical and status chance the strike's
//     plus the link's.
// (A Hound's numbers come from gear.json, PantheonCompanion.houndStats, s54; a MOA's likewise.)
// The answer is a weapon record shaped like one of DE's export, so the weapon maths (PantheonWeapon) take it as any
// other weapon. Not counted: gilding (it changes no number here), Kitgun and Zaw arcanes are fitted as usual.
'use strict';

(function (global) {
  const D = global.PantheonDamage || (typeof require === 'function' ? require('./damage.js') : null);
  const SLOTS = D ? D.SLOTS : ['Impact', 'Puncture', 'Slash', 'Heat', 'Cold', 'Electricity', 'Toxin', 'Blast', 'Radiation', 'Gas',
    'Magnetic', 'Viral', 'Corrosive', 'Void', 'Tau', 'Cinematic', 'ShieldDrain', 'HealthDrain', 'EnergyDrain', 'True'];
  // The primary Kitguns the wiki files as shotguns (Module:Weapons/data/modular, Class "Shotgun"): they take
  // shotgun mods. The Tombfinger's primary is a launcher there, which takes rifle mods.
  const PRIMARY_SHOTGUNS = ['Catchmoon', 'Sporelacer'];
  const TRIGGERS = { 'Semi-Auto': 'SEMI', Auto: 'AUTO', Held: 'HELD', Charge: 'CHARGE', Burst: 'BURST' };
  const ZAW_SLOTS = { OneHanded: 'one-handed', TwoHanded: 'two-handed' };

  function damageArray(byType) {
    const arr = SLOTS.map(() => 0);
    for (const [type, v] of Object.entries(byType || {})) { const i = SLOTS.indexOf(type); if (i >= 0) arr[i] += Number(v) || 0; }
    return arr;
  }
  const total = arr => arr.reduce((n, v) => n + v, 0);
  const round = (v, places) => { const f = Math.pow(10, places); return Math.round(v * f) / f; };

  // Which kind the parts make: { kind: 'kitgunSecondary'|'kitgunPrimary'|'zaw', parts by role } or null.
  // parts: the part names (as the account lists them: main part first), in any order after it.
  function identify(table, parts) {
    if (!table || !Array.isArray(parts) || !parts.length) return null;
    const names = parts.map(p => String(p || '').trim());
    const pick = (kind, role) => names.find(n => table[kind] && table[kind][role] && table[kind][role][n]) || null;
    for (const kind of ['kitgunPrimary', 'kitgunSecondary']) {
      const grip = pick(kind, 'grip'), chamber = pick(kind, 'chamber'), loader = pick(kind, 'loader');
      if (grip && chamber && loader) return { kind, chamber, grip, loader };
    }
    const strike = pick('zaw', 'strike'), zgrip = pick('zaw', 'grip'), link = pick('zaw', 'link');
    if (strike && zgrip && link) return { kind: 'zaw', strike, grip: zgrip, link };
    return null;
  }

  function kitgun(table, id) {
    const t = table[id.kind], c = t.chamber[id.chamber], l = t.loader[id.loader], primary = id.kind === 'kitgunPrimary';
    const dmg = damageArray((c.Damage || {})[id.grip] || (c.Damage || {}).Base);
    const shotgun = primary && PRIMARY_SHOTGUNS.includes(id.chamber);
    const charge = c.ChargeTime && typeof c.ChargeTime === 'object' ? Number(c.ChargeTime[id.grip]) || 0 : Number(c.ChargeTime) || 0;
    const w = {
      name: id.chamber + ' (' + id.grip + ', ' + id.loader + ')',
      uniqueName: '/Pantheon/Modular/' + (shotgun ? 'Shotgun/' : '') + [id.chamber, id.grip, id.loader].join('/'),
      productCategory: primary ? 'LongGuns' : 'Pistols',
      damagePerShot: dmg, totalDamage: round(total(dmg), 3),
      criticalChance: round((Number(c.CritChance) || 0) + (Number(l.CritChance) || 0), 4),
      criticalMultiplier: round((Number(c.CritMultiplier) || 0) + (Number(l.CritMultiplier) || 0), 4),
      procChance: round((Number(c.StatusChance) || 0) + (Number(l.StatusChance) || 0), 4),
      fireRate: Number((c.FireRate || {})[id.grip]) || 0,
      magazineSize: Number((c.Magazine || {})[l.Magazine]) || 0,
      reloadTime: Number(l.Reload) || 0,
      multishot: Number(c.Multishot) || 1,
      trigger: TRIGGERS[c.Trigger] || 'AUTO',
      omegaAttenuation: Number(c.Disposition) || 1,
      modular: { kind: 'kitgun', slot: primary ? 'primary' : 'secondary', parts: { chamber: id.chamber, grip: id.grip, loader: id.loader }, shotType: c.ShotType || '' }
    };
    if (charge > 0) w.chargeTime = charge;
    return w;
  }

  function zaw(table, id) {
    const t = table.zaw, s = t.strike[id.strike], g = t.grip[id.grip], l = t.link[id.link];
    const hand = g.Type === 'TwoHanded' ? 'TwoHanded' : 'OneHanded';
    const base = Object.entries(s.Damage || {}), baseTotal = base.reduce((n, [, v]) => n + (Number(v) || 0), 0);
    const mult = Number((((s.Multi || {})[hand]) || {}).Base) || 1;
    const all = (baseTotal + (Number(g.Damage) || 0) + (Number(l.Damage) || 0)) * mult;
    const plague = /^Plague /.test(id.strike);
    const byType = {};
    for (const [type, v] of base) byType[type] = plague ? (Number(v) || 0) + (all - baseTotal) / Math.max(1, base.length) : baseTotal > 0 ? (Number(v) || 0) * all / baseTotal : 0;
    const dmg = damageArray(byType);
    return {
      name: id.strike + ' (' + id.grip + ', ' + id.link + ')',
      uniqueName: '/Pantheon/Modular/Zaw/' + [id.strike, id.grip, id.link].join('/'),
      productCategory: 'Melee',
      damagePerShot: dmg, totalDamage: round(total(dmg), 3),
      criticalChance: round((Number(s.CritChance) || 0) + (Number(l.CritChance) || 0), 4),
      criticalMultiplier: Number(s.CritMultiplier) || 0,
      procChance: round((Number(s.StatusChance) || 0) + (Number(l.StatusChance) || 0), 4),
      fireRate: round((Number(g.Speed) || 0) + (Number(s.Speed) || 0) + (Number(l.Speed) || 0), 3),
      omegaAttenuation: Number(s.Disposition) || 1,
      modular: { kind: 'zaw', slot: 'melee', hand: ZAW_SLOTS[hand], type: (s.Type || {})[hand] || '', parts: { strike: id.strike, grip: id.grip, link: id.link },
        slide: round(all * (Number((((s.Multi || {})[hand]) || {}).Slide) || 0), 1) }
    };
  }

  // A weapon record for a Kitgun or Zaw (see the top), or null when the parts are not a whole one the table knows.
  function weapon(table, parts) {
    const id = identify(table, parts);
    if (!id) return null;
    return id.kind === 'zaw' ? zaw(table, id) : kitgun(table, id);
  }

  const api = { identify, weapon, PRIMARY_SHOTGUNS };
  global.PantheonModular = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
