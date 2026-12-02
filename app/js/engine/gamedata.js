// Pantheon engine: game data catalogue (pure functions, no file or network access).
// Turns Digital Extremes' Public Export files into one searchable catalogue and compares two builds
// (the patch almanac). Input: { ExportWarframes: {...file json...}, ExportWeapons: {...}, ... }.
'use strict';

(function (global) {
  const CATEGORY_BY_PRODUCT = {
    Suits: 'Warframe', SpaceSuits: 'Archwing', MechSuits: 'Necramech',
    LongGuns: 'Primary', Pistols: 'Secondary', Melee: 'Melee',
    SpaceGuns: 'Arch-gun', SpaceMelee: 'Arch-melee', OperatorAmps: 'Amp',
    SentinelWeapons: 'Companion weapon', Sentinels: 'Companion', KubrowPets: 'Companion', SpecialItems: 'Special'
  };

  function categoryOf(fileKey, listName, entry) {
    if (listName === 'ExportAbilities') return 'Helminth ability';
    if (listName === 'ExportRailjackWeapons') return 'Railjack weapon';
    if (listName === 'ExportModSet') return 'Mod set';
    if (listName === 'ExportAvionics') return 'Railjack avionic';
    if (listName === 'ExportFocusUpgrades') return 'Focus way';
    if (entry.productCategory && CATEGORY_BY_PRODUCT[entry.productCategory]) return CATEGORY_BY_PRODUCT[entry.productCategory];
    switch (fileKey) {
      case 'ExportUpgrades': return 'Mod';
      case 'ExportRelicArcane': return entry.relicRewards ? 'Relic' : 'Arcane';
      case 'ExportResources': return /\/Recipes\//.test(entry.uniqueName || '') ? 'Component' : 'Resource';
      case 'ExportRecipes': return 'Blueprint';
      case 'ExportKeys': return 'Quest or key';
      case 'ExportRegions': return 'Star chart node';
      case 'ExportGear': return 'Gear';
      case 'ExportSortieRewards': return 'Reward table';
      case 'ExportSentinels': return 'Companion';
      default: return fileKey.replace(/^Export/, '');
    }
  }

  // Builds the catalogue: one row per entry that has a unique name.
  function tidyName(n) { return String(n == null ? '' : n).replace(/<[^>]+>\s*/g, '').trim(); }
  function buildCatalogue(files) {
    const rows = [];
    for (const [fileKey, json] of Object.entries(files)) {
      if (!json || typeof json !== 'object') continue;
      // ExportNightwave is one object (the season's standing tag, its acts and its rewards), not a list: its acts
      // become rows so their names can be looked up (R147).
      if (fileKey === 'ExportNightwave') {
        const nw = json.ExportNightwave || {};
        for (const c of Array.isArray(nw.challenges) ? nw.challenges : []) {
          if (c && c.uniqueName) rows.push({ id: c.uniqueName, name: c.name || c.uniqueName.split('/').pop(), category: 'Nightwave act', file: fileKey, list: 'challenges', entry: Object.assign({ season: nw.affiliationTag || null }, c) });
        }
        continue;
      }
      for (const [listName, list] of Object.entries(json)) {
        if (!Array.isArray(list)) continue;
        for (const entry of list) {
          const id = entry.uniqueName || entry.abilityUniqueName;
          if (!id) continue;
          // (s57) DE marks some names with a tag in front ("<ARCHWING> Odonata Prime"): a name as the game shows it leaves
          // the tag out, so it is left out here once for every page (the entry keeps DE's own text).
          const name = tidyName(entry.name || entry.abilityName || id.split('/').pop());
          rows.push({ id, name, category: categoryOf(fileKey, listName, entry), file: fileKey, list: listName, entry });
        }
      }
    }
    // Blueprints carry no name of their own: name them after what they make.
    const nameById = new Map();
    for (const row of rows) if (row.entry.name) nameById.set(row.id, tidyName(row.entry.name));
    for (const row of rows) {
      if (row.category === 'Blueprint' && !row.entry.name && row.entry.resultType) {
        const made = nameById.get(row.entry.resultType) || nameById.get(String(row.entry.resultType).replace('/Lotus/StoreItems/', '/Lotus/'));
        if (made) row.name = made + ' Blueprint';
      }
    }
    rows.sort((a, b) => a.name.localeCompare(b.name));
    return rows;
  }

  // The kinds a search can be narrowed to (Mimir's filter tabs, plan 22 step 3), in the order shown. Every catalogue
  // row belongs to exactly one (groupOf); 'all' is every row.
  const GROUPS = [
    { id: 'all', label: 'All' }, { id: 'frames', label: 'Warframes & abilities' }, { id: 'weapons', label: 'Weapons' },
    { id: 'mods', label: 'Mods' }, { id: 'arcanes', label: 'Arcanes' }, { id: 'resources', label: 'Resources' },
    { id: 'relics', label: 'Relics' }, { id: 'enemies', label: 'Enemies' }, { id: 'quests', label: 'Quests' },
    { id: 'companions', label: 'Companions' }, { id: 'blueprints', label: 'Blueprints' }, { id: 'starchart', label: 'Star chart' },
    { id: 'railjack', label: 'Railjack' }, { id: 'other', label: 'Other' }
  ];
  const GROUP_BY_CATEGORY = {
    Warframe: 'frames', Archwing: 'frames', Necramech: 'frames', 'Helminth ability': 'frames', 'Focus way': 'frames',
    Primary: 'weapons', Secondary: 'weapons', Melee: 'weapons', 'Arch-gun': 'weapons', 'Arch-melee': 'weapons', Amp: 'weapons', 'Companion weapon': 'weapons',
    Mod: 'mods', 'Mod set': 'mods', Arcane: 'arcanes',
    Resource: 'resources', Component: 'resources', Gear: 'resources',
    Relic: 'relics', 'Quest or key': 'quests', Companion: 'companions', Blueprint: 'blueprints', 'Star chart node': 'starchart',
    'Railjack weapon': 'railjack', 'Railjack avionic': 'railjack'
  };
  // The group a row is filed under: by its category; enemies come as "Enemy (<faction>)"; the rest (reward tables,
  // Nightwave acts, special items and kinds added later) is "other".
  function groupOf(row) {
    const c = String((row && row.category) || '');
    return /^Enemy\b/.test(c) ? 'enemies' : (GROUP_BY_CATEGORY[c] || 'other');
  }
  function matcher(text) {
    const words = String(text || '').toLowerCase().split(/\s+/).filter(Boolean);
    return { any: words.length > 0, hit: row => { const hay = (row.name + ' ' + row.category + ' ' + row.id).toLowerCase(); return words.every(w => hay.includes(w)); } };
  }
  // Search: every word must appear in the name, category or id (case-insensitive). group (optional): only rows of
  // that group; with a group and no words, the group itself is listed (browsing). No words and no group finds nothing.
  function search(catalogue, text, limit, group) {
    const m = matcher(text), g = group && group !== 'all' ? group : null;
    if (!m.any && !g) return [];
    const out = [];
    for (const row of catalogue) {
      if (g && groupOf(row) !== g) continue;
      if (m.hit(row)) {
        out.push(row);
        if (out.length >= (limit || 100)) break;
      }
    }
    return out;
  }
  // How many rows a search finds in each group (not cut at a limit): { all, frames, weapons, ... }. With no words it
  // counts the whole catalogue, which is what browsing a group lists.
  function groupCounts(catalogue, text) {
    const m = matcher(text), counts = {};
    for (const g of GROUPS) counts[g.id] = 0;
    for (const row of catalogue) if (m.hit(row)) { counts.all++; counts[groupOf(row)]++; }
    return counts;
  }
  // A relic's refinement, from the end of its id (the export lists each relic four times under one name).
  const REFINEMENT = { Bronze: 'Intact', Silver: 'Exceptional', Gold: 'Flawless', Platinum: 'Radiant' };
  function relicRefinement(id) {
    const m = /(Bronze|Silver|Gold|Platinum)$/.exec(String(id || ''));
    return m ? REFINEMENT[m[1]] : null;
  }

  function countByCategory(catalogue) {
    const counts = {};
    for (const row of catalogue) counts[row.category] = (counts[row.category] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }

  // The numbers that differ between two versions of one export entry: [{ path, from, to }], path in dots
  // ("criticalChance", "damagePerShot.3", "attacks.0.speed"). Numbers only; a number added or removed is left out.
  function numberFields(a, b) {
    const flat = (v, path, out) => {
      if (typeof v === 'number') out.set(path, v);
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) flat(x, path ? path + '.' + k : k, out);
      return out;
    };
    const x = flat(a, '', new Map()), y = flat(b, '', new Map());
    const out = [];
    for (const [path, to] of y) if (x.has(path) && x.get(path) !== to) out.push({ path, from: x.get(path), to });
    return out;
  }

  // Patch almanac: compares two versions of one export file by unique name. Changed entries carry the numbers that
  // changed (fields), which Huginn checks the patch notes against.
  function diffFile(oldJson, newJson) {
    const index = json => {
      const map = new Map();
      for (const list of Object.values(json || {})) {
        if (!Array.isArray(list)) continue;
        for (const e of list) {
          const id = e.uniqueName || e.abilityUniqueName;
          if (id) map.set(id, { name: e.name || e.abilityName || id, text: JSON.stringify(e) });
        }
      }
      return map;
    };
    const before = index(oldJson), after = index(newJson);
    const added = [], removed = [], changed = [];
    for (const [id, v] of after) {
      if (!before.has(id)) added.push({ id, name: v.name });
      else if (before.get(id).text !== v.text) changed.push({ id, name: v.name, fields: numberFields(JSON.parse(before.get(id).text), JSON.parse(v.text)) });
    }
    for (const [id, v] of before) if (!after.has(id)) removed.push({ id, name: v.name });
    return { added, removed, changed };
  }

  // (s54) Mods players hold that Digital Extremes' list leaves out. Quick Thinking: the list has only its flawed
  // copy (three ranks, to +80%), so every config with the real one opened without it.
  // The real mod, from the WARFRAME Wiki: six ranks, +40% to +240%, drain 6 to 11, Vazarin polarity, rare.
  const MISSING_MODS = [{
    uniqueName: '/Lotus/Upgrades/Mods/Warframe/AvatarPowerToHealthOnDeathMod', name: 'Quick Thinking', polarity: 'AP_DEFENSE', rarity: 'RARE', codexSecret: false, baseDrain: 6, fusionLimit: 5,
    compatName: 'WARFRAME', type: 'WARFRAME', addedByPantheon: true,
    levelStats: [40, 80, 120, 160, 200, 240].map(n => ({ stats: ['Drains Energy to stop Lethal Damage with +' + n + '% Efficiency.'] }))
  }];
  // The list with the missing ones added (each only when the list does not have it).
  function withMissingMods(list) { const have = new Set((list || []).map(m => m && m.uniqueName)); return (list || []).concat(MISSING_MODS.filter(m => !have.has(m.uniqueName))); }
  const api = { MISSING_MODS, withMissingMods, buildCatalogue, search, countByCategory, diffFile, numberFields, categoryOf, GROUPS, groupOf, groupCounts, relicRefinement };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PantheonGameData = api;
})(typeof window !== 'undefined' ? window : globalThis);
