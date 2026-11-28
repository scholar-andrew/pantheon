// Tests for a build read out of pasted text (app/js/engine/import-text.js).
'use strict';

(function (T) {
  const I = window.PantheonImportText;
  const items = [{ id: '/Lotus/W/Braton', name: 'Braton', kind: 'W' }, { id: '/Lotus/W/BratonPrime', name: 'Braton Prime', kind: 'W' }, { id: '/Lotus/F/Mesa', name: 'Mesa', kind: 'F' }];
  const mods = [{ id: '/Lotus/M/Serration', name: 'Serration' }, { id: '/Lotus/M/PrimedSerration', name: 'Primed Serration' }, { id: '/Lotus/M/Split', name: 'Split Chamber' },
    { id: '/Lotus/M/Waltz', name: "Mesa's Waltz" }, { id: '/Lotus/M/FlowA', name: 'Flow' }, { id: '/Lotus/M/FlowB', name: 'Flow' }, { id: '/Lotus/M/Aura', name: 'Corrosive Projection' }, { id: '/Lotus/M/Exi', name: 'Power Drift' }];
  T('import from text: the first item named and every mod named, longest names first, each once, in the order of the text; nothing found is said plainly', () => {
    const a = I.parse('My BRATON PRIME build\n\nPrimed Serration  10\nsplit chamber\nSerration\nPrimed Serration\nOverflowing <script>', { items, mods });
    const b = I.parse("Mesa's Waltz and Flow on Mesa", { items, mods });
    return a.ok && a.item.id === '/Lotus/W/BratonPrime' && a.item.kind === 'W' && a.mods.map(m => m.name).join('|') === 'Primed Serration|Split Chamber|Serration'
      && b.ok && b.item.id === '/Lotus/F/Mesa' && b.mods.map(m => m.name).join('|') === "Mesa's Waltz|Flow" && b.mods[1].ids.length === 2
      && /first/.test(I.parse('  ', { items, mods }).error) && /No weapon or Warframe/.test(I.parse('Serration', { items, mods }).error)
      && /No mod/.test(I.parse('Braton', { items, mods }).error) && /too much/.test(I.parse('x'.repeat(I.MAX_TEXT + 1), { items, mods }).error);
  });
  T('import from text: mods go where they fit at the rank given: the aura, the first Exilus mod, eight ordinary slots; what does not fit or finds no room is named', () => {
    const p = I.parse('Mesa: Corrosive Projection, Power Drift, Flow, Serration', { items, mods });
    const slotOf = id => id === '/Lotus/M/Aura' ? 'aura' : id === '/Lotus/M/Exi' ? 'exilus' : id === '/Lotus/M/FlowB' ? 'mod' : null;
    const f = I.toBuild(p, slotOf, () => 10, 'sabc12345', '');
    const many = { ok: true, item: items[0], mods: Array.from({ length: 10 }, (_, i) => ({ name: 'M' + i, ids: ['/Lotus/M/' + i] })) };
    const w = I.toBuild(many, () => 'mod', () => 99, 'sabc12346', ' <b>Mine</b> ');
    return f.kind === 'F' && f.build.frame === '/Lotus/F/Mesa' && f.build.aura.id === '/Lotus/M/Aura' && f.build.exilus.id === '/Lotus/M/Exi' && f.build.mods.length === 8
      && f.build.mods[0].id === '/Lotus/M/FlowB' && f.build.mods[0].rank === 10 && f.build.mods[1] === null && f.placed.length === 3 && f.left.join() === 'Serration' && f.build.name === 'Mesa (from text)'
      && w.kind === 'W' && w.build.weapon === '/Lotus/W/Braton' && w.build.mods.every(Boolean) && w.build.mods[0].rank === 30 && w.left.join() === 'M8,M9' && w.build.name === 'b Mine /b' && w.build.valence.element === '';
  });
})(window.PantheonTest);
