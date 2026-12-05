// Tests for share codes (app/js/engine/share.js): a saved build to text and back.
'use strict';

(function (T) {
  const S = window.PantheonShare;
  const weapon = { id: 'abc12345', savedAt: 5, name: 'Crit Bratön', notes: 'for Steel Path', weapon: '/Lotus/Weapons/Tenno/Rifle/BratonPrime',
    mods: [{ id: '/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod', rank: 10 }, null], valence: { element: '', percent: 0 } };

  T('share: a weapon build becomes a code "PAN1.W.<text>.<8 hex>" and comes back the same, less its id and save time, with a new id and "(shared)" after its name; spaces and line breaks a chat adds do no harm', () => {
    const code = S.encode('W', weapon), parts = code.split('.');
    const back = S.decode('  ' + code.slice(0, 20) + '\n' + code.slice(20) + ' ', 1795000000000, 0.5);
    return parts.length === 4 && parts[0] === 'PAN1' && parts[1] === 'W' && /^[0-9a-f]{8}$/.test(parts[3]) && /^[A-Za-z0-9_-]+$/.test(parts[2])
      && back.ok && back.kind === 'W' && back.words === 'weapon build' && back.build.name === 'Crit Bratön (shared)' && back.build.notes === 'for Steel Path'
      && back.build.weapon === weapon.weapon && back.build.mods[0].rank === 10 && back.build.mods[1] === null && back.build.id !== weapon.id && /^[a-z0-9]{8,32}$/.test(back.build.id) && !('savedAt' in back.build);
  });
  T('share: a Warframe build goes as F; a build with no item, or of an unknown kind, gives no code; a shared build shared again keeps one "(shared)"', () => {
    const frame = { id: 'f1234567', name: 'Tank (shared)', frame: '/Lotus/Powersuits/Rhino/Rhino', mods: [] };
    const back = S.decode(S.encode('F', frame));
    return back.ok && back.kind === 'F' && back.build.name === 'Tank (shared)' && back.build.frame === frame.frame
      && S.encode('W', { name: 'x' }) === '' && S.encode('F', weapon) === '' && S.encode('Q', weapon) === '' && S.encode('W', null) === '';
  });
  T('share: an Arch-gun build carries both its arcanes, Primary and Secondary (s57)', () => {
    const arch = { id: 'x1', name: 'Velocitus', weapon: '/Lotus/Weapons/Tenno/Archwing/Primary/ArchHeavyPistols/ArchHeavyPistols', mods: [],
      arcane: { id: '/Lotus/Upgrades/CosmeticEnhancers/Offensive/PrimaryDamageOnKill', rank: 5 }, arcane2: { id: '/Lotus/Upgrades/CosmeticEnhancers/Offensive/SecondaryEnervate', rank: 5 } };
    const back = S.decode(S.encode('W', arch));
    return back.ok && back.build.arcane.rank === 5 && back.build.arcane2.id === arch.arcane2.id && back.build.arcane2.rank === 5;
  });
  T('share: what is not a good code is refused with a plain reason: nothing pasted, other text, a code cut short, a code changed on the way, a code naming no weapon, a code far too long', () => {
    const code = S.encode('W', weapon), parts = code.split('.');
    const changed = [parts[0], parts[1], parts[2].slice(0, -2) + (parts[2].slice(-2) === 'AA' ? 'BB' : 'AA'), parts[3]].join('.');
    const body = btoa(JSON.stringify({ name: 'x', weapon: 'javascript:alert(1)' })).replace(/=+$/, '');
    const noItem = ['PAN1', 'W', body, S.sum('W' + body)].join('.');
    const errors = [S.decode(''), S.decode('hello there'), S.decode(code.slice(0, -12)), S.decode(changed), S.decode(noItem), S.decode('PAN1.W.' + new Array(30000).join('A') + '.00000000')];
    return errors.every(e => e.ok === false && typeof e.error === 'string' && e.error.length > 10) && /Paste/.test(errors[0].error) && /not a Pantheon share code/.test(errors[1].error)
      && /incomplete or was changed/.test(errors[3].error) && /names no weapon/.test(errors[4].error) && /too long/.test(errors[5].error);
  });
  T('share: a name with markup or control characters is made plain, and a code cannot set an object\'s prototype', () => {
    const body = btoa('{"name":"<b>hi</b>\\u0007","weapon":"/Lotus/Weapons/X","__proto__":{"polluted":true}}').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    const back = S.decode(['PAN1', 'W', body, S.sum('W' + body)].join('.'));
    return back.ok && back.build.name === 'b hi /b (shared)' && ({}).polluted === undefined && back.build.polluted === undefined;
  });
})(window.PantheonTest);
