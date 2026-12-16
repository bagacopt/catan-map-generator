// Piece sets and board shapes for each game mode.
// Every count here is the number of physical pieces in the box, so a
// generated map can always be built on the table with nothing extra.

export const TERRAINS = {
  forest:    { label: 'Forest',    resource: 'Lumber', color: '#2f6b3a' },
  pasture:   { label: 'Pasture',   resource: 'Wool',   color: '#9ccc5a' },
  fields:    { label: 'Fields',    resource: 'Grain',  color: '#e9c440' },
  hills:     { label: 'Hills',     resource: 'Brick',  color: '#c4623a' },
  mountains: { label: 'Mountains', resource: 'Ore',    color: '#8b9099' },
  desert:    { label: 'Desert',    resource: null,     color: '#e4cf98' },
  gold:      { label: 'Gold field', resource: 'Any',    color: '#a9782a' },
  sea:       { label: 'Sea',       resource: null,     color: '#2f86bd' },
  lake:      { label: 'Lake',      resource: null,     color: '#58b4d8' },
  water:     { label: 'Watering hole', resource: null, color: '#d9c27e' },
  fish:      { label: 'Fish shoal', resource: null,  color: '#3a9bc9' },
  spice:     { label: 'Spice island', resource: null, color: '#c98a4a' },
  lair:      { label: 'Pirate lair', resource: null, color: '#6d5a3a' },
  council:   { label: 'Council of Catan', resource: null, color: '#2f86bd' },
};

// Hexes that never get a number token.
export const NO_TOKEN = new Set(['desert', 'sea', 'lake', 'water', 'fish', 'spice', 'lair', 'council']);
export const isLand = (t) => t !== 'sea';

export const RESOURCE_TERRAINS = ['forest', 'pasture', 'fields', 'hills', 'mountains'];

// Harbor kinds: "any" is a generic 3:1 harbor, the rest are 2:1 for that terrain's resource.
export const HARBOR_KINDS = ['any', ...RESOURCE_TERRAINS];

// Dots printed on each number token = ways to roll it with two dice.
export const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

export const MODES = {
  base: {
    id: 'base',
    label: 'Base game',
    players: '3–4',
    // Hexes per row, top to bottom.
    rows: [3, 4, 5, 4, 3],
    terrain: { forest: 4, pasture: 4, fields: 4, hills: 3, mountains: 3, desert: 1 },
    tokens: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
    harbors: { any: 4, forest: 1, pasture: 1, fields: 1, hills: 1, mountains: 1 },
  },
  ext56: {
    id: 'ext56',
    label: 'With 5–6 extension',
    players: '3–6',
    rows: [3, 4, 5, 6, 5, 4, 3],
    // Base set plus the 5–6 player extension (11 more hexes).
    terrain: { forest: 6, pasture: 6, fields: 6, hills: 5, mountains: 5, desert: 2 },
    // Base set plus the extension's 10 tokens.
    tokens: [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12],
    // Base 9 harbors plus one 3:1 and one wool 2:1 from the extension.
    harbors: { any: 5, forest: 1, pasture: 2, fields: 1, hills: 1, mountains: 1 },
  },
  seafarers: {
    id: 'seafarers',
    label: 'Seafarers: New World',
    players: '3–4',
    seafarers: true,
    // Guess: the rulebook shows the frame only as a picture. 42 hexes fill
    // 7 rows of 6, each row shifted half a hex from the one above.
    rows: [[6, 0], [6, 1], [6, 0], [6, 1], [6, 0], [6, 1], [6, 0]],
    // "New World" in the 2025 (6th edition) Seafarers rulebook: 42 hexes.
    terrain: { sea: 19, forest: 5, pasture: 5, fields: 5, hills: 4, mountains: 4 },
    // 23 discs from the base game + Seafarers sets (counts per value from the rulebook table).
    tokens: [2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12],
    // 10 ports: 5 × 3:1 and 5 × 2:1, one per resource.
    harbors: { any: 5, forest: 1, pasture: 1, fields: 1, hills: 1, mountains: 1 },
    // Optional (rulebook allows changing hexes): swap 2 sea for the 2 gold fields,
    // adding 2 spare discs. Gold fields never get a 6 or 8.
    goldOption: { swap: { sea: -2, gold: 2 }, tokens: [2, 12] },
  },
  seafarers56: {
    id: 'seafarers56',
    label: 'Seafarers: New World, with 5–6',
    players: '5–6',
    seafarers: true,
    // The 5–6 rulebook says only "place the listed hexes randomly" for New World,
    // with no table, so this set is scaled from the 3–4 New World (about 45% sea)
    // using pieces from base + 5–6 + Seafarers + Seafarers 5–6. Guess: 7 rows of 8.
    rows: [[8, 0], [8, 1], [8, 0], [8, 1], [8, 0], [8, 1], [8, 0]],
    terrain: { sea: 23, forest: 7, pasture: 7, fields: 7, hills: 6, mountains: 6 },
    // 33 of the 38 discs the 5–6 scenarios use (one 2, 3, 11, 12 and 8 left out).
    tokens: [2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 10, 11, 11, 11, 12, 12],
    // 11 ports, as in every 5–6 Seafarers scenario: 5 × 3:1 and 6 × 2:1 (wool twice).
    harbors: { any: 5, forest: 1, pasture: 2, fields: 1, hills: 1, mountains: 1 },
    // Gold: the 5–6 sets hold 4 gold fields; 2 swap in for sea, with 2 more discs.
    goldOption: { swap: { sea: -2, gold: 2 }, tokens: [3, 11] },
  },
  explorers: {
    id: 'explorers',
    label: 'Explorers & Pirates (approximate)',
    players: '3–4',
    explorers: true,
    // APPROXIMATE. The rulebook builds this map from frame pieces shown only as
    // pictures; this layout follows its text (5th edition, 2020): a starting island
    // in the west, hidden seas to the north (green backs) and south (orange backs),
    // and the Council of Catan on the east edge. 7 rows of 10.
    rows: [[10, 0], [10, 1], [10, 0], [10, 1], [10, 0], [10, 1], [10, 0]],
    // Starting island (row, column spots) and its pieces from the base game.
    home: [[1, 1], [1, 2], [2, 0], [2, 1], [2, 2], [2, 3], [3, 0], [3, 1], [3, 2], [3, 3], [4, 0], [4, 1], [4, 2], [4, 3], [5, 1], [5, 2]],
    terrain: { forest: 3, pasture: 3, fields: 3, hills: 3, mountains: 3, desert: 1 },
    tokens: [3, 3, 4, 4, 5, 6, 6, 8, 8, 9, 10, 10, 11, 11, 12],
    harbors: {},
    council: [3, 9],
    // Hidden seas: 16 face-down hexes each, shuffled; standard land hexes get the
    // region's number tokens as they are found. Token values are a guess.
    regions: {
      north: {
        spots: [[0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [2, 5], [2, 6], [2, 7], [2, 8], [2, 9]],
        hexes: ['forest', 'pasture', 'fields', 'hills', 'mountains', 'pasture', 'sea', 'fish', 'fish', 'fish', 'spice', 'spice', 'spice', 'lair', 'lair', 'lair'],
        tokens: [3, 5, 6, 8, 9, 11],
      },
      south: {
        spots: [[4, 5], [4, 6], [4, 7], [4, 8], [4, 9], [5, 5], [5, 6], [5, 7], [5, 8], [5, 9], [6, 4], [6, 5], [6, 6], [6, 7], [6, 8], [6, 9]],
        hexes: ['forest', 'pasture', 'fields', 'hills', 'mountains', 'forest', 'sea', 'fish', 'fish', 'fish', 'spice', 'spice', 'spice', 'lair', 'lair', 'lair'],
        tokens: [2, 4, 5, 9, 10, 12],
      },
    },
    // Fish shoals show a die number 1–6; spice islands have one of three villages.
    fishNumbers: [1, 2, 3, 4, 5, 6],
    spiceKinds: ['swift', 'swift', 'pirate', 'pirate', 'sale', 'sale'],
  },
};

// Expansions the user can toggle. "board" says whether it changes the map.
export const EXPANSIONS = {
  citiesKnights: {
    label: 'Cities & Knights',
    board: false,
    note: 'Uses the same board as the base game or 5–6 extension. Ore, grain and wool matter more, so "Even out resources" is worth keeping on.',
  },
  seafarers: {
    label: 'Seafarers',
    board: true,
    note: 'Random "New World" map from the 2025 Seafarers rules. With the 5–6 extension on, it also uses the Seafarers 5–6 pieces.',
  },
};

// The board depends only on which pieces the user owns, not on how many play:
// with the 5–6 extension the big board is used, otherwise the base board.
export function modeFor(ext56, seafarers = false, explorers = false) {
  if (explorers) return MODES.explorers;
  if (seafarers) return ext56 ? MODES.seafarers56 : MODES.seafarers;
  return ext56 ? MODES.ext56 : MODES.base;
}

// The pieces for one map: the mode's set, plus any options that change it.
// Traders & Barbarians (2025) board variants for the base and 5–6 boards.
//  Fishing on Catan: each desert becomes a lake (in the inner area); fishing grounds
//    go on the coast. Guess: grounds show 4, 5, 6, 8, 9, 10 as in older editions,
//    and the 5–6 set's 2 extra grounds show 5 and 9.
//  Merchant Trains: deserts go back in the box; watering holes take their place.
export const TB_VARIANTS = { 1: 'fishing', 2: 'merchant' };
const FISHING = { base: [4, 5, 6, 8, 9, 10], ext56: [4, 5, 5, 6, 8, 9, 9, 10] };

export function pieceSet(mode, rules = {}) {
  const terrain = { ...mode.terrain };
  let tokens = [...mode.tokens];
  let fishing = null;
  if (!mode.seafarers && rules.tb && terrain.desert) {
    const kind = rules.tb === 1 ? 'lake' : 'water';
    terrain[kind] = terrain.desert;
    delete terrain.desert;
    if (rules.tb === 1) fishing = FISHING[mode.id];
  }
  if (mode.goldOption && rules.gold) {
    for (const [t, d] of Object.entries(mode.goldOption.swap)) terrain[t] = (terrain[t] || 0) + d;
    tokens = [...tokens, ...mode.goldOption.tokens].sort((a, b) => a - b);
  }
  return { terrain, tokens, harbors: { ...mode.harbors }, fishing };
}

export function countOf(obj) {
  return Object.values(obj).reduce((a, b) => a + b, 0);
}
