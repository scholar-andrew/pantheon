// Mímir's search filter tabs and emblems (plan 22 step 3): which tab a thing is filed under, searching inside a tab,
// the counts on the tabs, relic refinements, and the emblem each faction wears.
'use strict';
(function (T) {
  const G = window.PantheonGameData, B = window.PantheonBlocks, P = window.PantheonPictures;
  const row = (name, category, id) => ({ name, category, id: id || '/Lotus/Test/' + name.replace(/\W/g, ''), entry: {} });
  const cat = [
    row('Braton Prime', 'Primary'), row('Braton Prime Blueprint', 'Blueprint'), row('Braton Prime Barrel', 'Component'), row('Serration', 'Mod'), row('Vigilante Set', 'Mod set'),
    row('Arcane Guardian', 'Arcane'), row('Lith B1 Relic', 'Relic', '/Lotus/Types/Game/Projections/T1VoidProjectionBBronze'), row('Lith B1 Relic', 'Relic', '/Lotus/Types/Game/Projections/T1VoidProjectionBPlatinum'),
    row('Butcher', 'Enemy (Grineer)', 'wiki:Butcher'), row('Inaros', 'Warframe'), row('Marked for Death', 'Helminth ability'), row('The War Within', 'Quest or key'),
    row('Smeeta Kavat', 'Companion'), row('Apollodorus', 'Star chart node', 'SolNode94'), row('Apoc', 'Railjack weapon'), row('Void Hole', 'Railjack avionic'),
    row('Sortie reward', 'Reward table'), row('Orokin Cell', 'Resource'), row('Sirocco', 'Amp'), row('Something new', 'A kind added later')
  ];
  T('Mímir search: every thing is filed under exactly one filter tab, and a kind Pantheon does not know goes under Other', () => {
    const ids = G.GROUPS.map(g => g.id), of = n => G.groupOf(cat.find(r => r.name === n));
    return ids.join() === 'all,frames,weapons,mods,arcanes,resources,relics,enemies,quests,companions,blueprints,starchart,railjack,other' &&
      of('Braton Prime') === 'weapons' && of('Sirocco') === 'weapons' && of('Braton Prime Blueprint') === 'blueprints' && of('Braton Prime Barrel') === 'resources' && of('Orokin Cell') === 'resources' &&
      of('Serration') === 'mods' && of('Vigilante Set') === 'mods' && of('Arcane Guardian') === 'arcanes' && of('Lith B1 Relic') === 'relics' && of('Butcher') === 'enemies' &&
      of('Inaros') === 'frames' && of('Marked for Death') === 'frames' && of('The War Within') === 'quests' && of('Smeeta Kavat') === 'companions' && of('Apollodorus') === 'starchart' &&
      of('Apoc') === 'railjack' && of('Void Hole') === 'railjack' && of('Sortie reward') === 'other' && of('Something new') === 'other' &&
      cat.every(r => ids.includes(G.groupOf(r)) && G.groupOf(r) !== 'all');
  });
  T('Mímir search: a filter tab keeps only its kind; All (or no tab) searches everything as before', () => {
    const names = (text, group) => G.search(cat, text, 100, group).map(r => r.name + '/' + r.category).join('|');
    return names('braton') === 'Braton Prime/Primary|Braton Prime Blueprint/Blueprint|Braton Prime Barrel/Component' && names('braton', 'all') === names('braton') &&
      names('braton', 'weapons') === 'Braton Prime/Primary' && names('braton', 'blueprints') === 'Braton Prime Blueprint/Blueprint' && names('braton', 'mods') === '' &&
      names('prime barrel', 'resources') === 'Braton Prime Barrel/Component';
  });
  T('Mímir search: with a tab picked and nothing typed the tab is browsed; nothing typed under All lists nothing; the limit still cuts', () =>
    G.search(cat, '', 100, 'relics').length === 2 && G.search(cat, '  ', 100, 'railjack').map(r => r.name).join() === 'Apoc,Void Hole' &&
    G.search(cat, '', 100).length === 0 && G.search(cat, '', 100, 'all').length === 0 && G.search(cat, '', 1, 'relics').length === 1 && G.search(cat, 'a', 3).length === 3);
  T('Mímir search: the tabs show how many of the hits each holds, counted past the limit', () => {
    const c = G.groupCounts(cat, 'braton'), all = G.groupCounts(cat, ''), none = G.groupCounts(cat, 'zzzz');
    return c.all === 3 && c.weapons === 1 && c.blueprints === 1 && c.resources === 1 && c.mods === 0 && all.all === cat.length && all.relics === 2 && all.other === 2 &&
      G.GROUPS.every(g => typeof c[g.id] === 'number') && G.GROUPS.filter(g => g.id !== 'all').reduce((s, g) => s + all[g.id], 0) === cat.length && none.all === 0;
  });
  T('Mímir search: a relic\'s refinement is read from the end of its id', () =>
    G.relicRefinement('/Lotus/Types/Game/Projections/T1VoidProjectionBBronze') === 'Intact' && G.relicRefinement('/Lotus/Types/Game/Projections/T5VoidProjectionImmortalDSilver') === 'Exceptional' &&
    G.relicRefinement('/Lotus/X/YGold') === 'Flawless' && G.relicRefinement('/Lotus/X/YPlatinum') === 'Radiant' && G.relicRefinement('/Lotus/Types/Game/Projections/T5VoidProjectionImmortalOmniA') === null && G.relicRefinement(null) === null);
  T('Emblems: a faction wears the game\'s emblem by its name as the wiki writes it; one with no emblem in DE\'s list has none', () =>
    B.factionEmblem('Grineer') === 'Grineer' && B.factionEmblem('Kuva Grineer') === 'Kuva' && B.factionEmblem('Corpus Amalgam') === 'Amalgam' && B.factionEmblem('Infested Deimos') === 'Deimos' &&
    B.factionEmblem('The Murmur') === 'Murmur' && B.factionEmblem('Corrupted') === 'Orokin' && B.factionEmblem('Infested') === 'Infested' && B.factionEmblem('Techrot') === 'Techrot' &&
    B.factionEmblem('Narmer') === null && B.factionEmblem('Sentient') === null && B.factionEmblem('') === null && B.factionEmblem(undefined) === null &&
    B.factionEmblemId('Corpus') === '/Lotus/Types/StoreItems/AvatarImages/Factions/GlyphFactionCorpus' && B.factionEmblemId('Tenno') === null &&
    B.FACTION_EMBLEM.every(f => B.factionEmblem(f) === f && /^\/picture\?id=/.test(P.pictureUrl(B.factionEmblemId(f)) || '')));
  T('Game data: a mod the list leaves out (Quick Thinking) is added once, and not when the list has it', () => {
    const qt = G.MISSING_MODS[0], flawed = { uniqueName: '/Lotus/Upgrades/Mods/Warframe/Beginner/AvatarPowerToHealthOnDeathModBeginner', name: 'Quick Thinking' };
    const added = G.withMissingMods([flawed]), kept = G.withMissingMods([flawed, { uniqueName: qt.uniqueName, name: 'From The Game' }]);
    return added.length === 2 && added[1].name === 'Quick Thinking' && added[1].levelStats.length === 6 && /\+240% Efficiency/.test(added[1].levelStats[5].stats[0]) && added[1].baseDrain + added[1].fusionLimit === 11 &&
      kept.length === 2 && kept[1].name === 'From The Game' && G.withMissingMods(null).length === 1;
  });
  T('Emblems: the six syndicates and Cephalon Simaris have theirs, with or without "The"', () =>
    B.syndicateEmblemId('Steel Meridian') === '/Lotus/Upgrades/Skins/Sigils/SyndicateSigilSteelMeridianA' && B.syndicateEmblemId('Perrin Sequence') === '/Lotus/Upgrades/Skins/Sigils/SyndicateSigilPerrinSequenceA' &&
    B.syndicateEmblemId('The Perrin Sequence') === B.syndicateEmblemId('perrin sequence') && B.syndicateEmblemId('Cephalon Simaris') === '/Lotus/Types/StoreItems/AvatarImages/ImageCephalonSimaris' &&
    ['Arbiters of Hexis', 'Cephalon Suda', 'Red Veil', 'New Loka'].every(s => !!B.syndicateEmblemId(s)) && B.syndicateEmblemId('Ostron') === null && B.syndicateEmblemId('') === null);
})(window.PantheonTest);
