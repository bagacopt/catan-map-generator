import { buildBoard } from './geometry.js';
import { makeRng } from './random.js';
import { MODES, PIPS, RESOURCE_TERRAINS, NO_TOKEN, isLand, modeFor, pieceSet } from './specs.js';

export const DEFAULT_RULES = {
  noAdjacentRed: true,        // 6 and 8 never touch
  noAdjacentSame: true,       // the same number never touches itself
  spreadRed: true,            // 6s and 8s shared out across resources
  balanceResources: true,     // each resource gets a fair share of pips
  terrainSpread: 1,           // 0 = off, 1 = no clumps of 3+, 2 = same terrain never touches
  desertCenter: false,        // base board only: desert in the middle
  maxCornerPips: 12,          // 0 = off; cap on pips touching one intersection
  gold: false,                // Seafarers only: swap 2 sea hexes for the 2 gold fields
  minIsland: 2,               // Seafarers only: smallest island allowed, in hexes (0 = any)
  minIslands: 3,              // Seafarers only: at least this many islands (0 = any)
  tb: 0,                      // Traders & Barbarians variant: 0 none, 1 Fishing on Catan, 2 Merchant Trains
};

const isRed = (n) => n === 6 || n === 8;
const MAX_ATTEMPTS = 4000;
const TOKEN_BUDGET = 4000;

const boardCache = new Map();
export function boardFor(mode) {
  if (!boardCache.has(mode.id)) boardCache.set(mode.id, buildBoard(mode.rows));
  return boardCache.get(mode.id);
}

/**
 * Make a map.
 * @param {{ext56:boolean, seafarers?:boolean, seed:string, rules?:object}} opts
 *   ext56: true to build the board with the 5–6 extension's pieces.
 *   seafarers: true for a Seafarers "New World" map (with ext56, the 5–6 version).
 * @returns the map, plus stats and any rule that could not be met.
 */
export function generateMap({ ext56 = false, seafarers = false, explorers = false, seed = 'catan', rules = {} } = {}) {
  const base = modeFor(ext56, seafarers, explorers);
  const r = { ...DEFAULT_RULES, ...rules };
  if (base.id !== 'base') r.desertCenter = false;
  if (!base.seafarers) {
    r.gold = false;
    r.minIsland = 0;
    r.minIslands = 0;
  } else {
    r.tb = 0; // T&B variants use the base or 5–6 board
  }
  if (base.explorers) {
    r.tb = 0;
    r.desertCenter = false;
  }
  const mode = { ...base, ...pieceSet(base, r) };
  const board = boardFor(base);
  const rng = makeRng(`${mode.id}${r.gold ? '+gold' : ''}|${seed}`);

  let best = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const terrain = placeTerrain(board, mode, r, rng);
    if (!terrain) continue;
    const tokens = placeTokens(board, mode, r, rng, terrain);
    if (!tokens) continue;
    const candidate = { terrain, tokens };
    const violations = checkRules(board, mode, r, terrain, tokens);
    if (violations.length === 0) return finish(board, mode, r, rng, candidate, seed, attempt, []);
    if (!best || violations.length < best.violations.length) best = { ...candidate, violations };
  }
  // Rules too strict: hand back the closest map and say what was missed.
  if (!best) {
    const terrain = placeTerrain(board, mode, { ...r, terrainSpread: 0, desertCenter: false, minIsland: 0, minIslands: 0 }, rng);
    const tokens = placeTokens(board, mode, { ...r, noAdjacentRed: false, noAdjacentSame: false, maxCornerPips: 0, spreadRed: false }, rng, terrain);
    best = { terrain, tokens, violations: checkRules(board, mode, r, terrain, tokens) };
  }
  return finish(board, mode, r, rng, best, seed, MAX_ATTEMPTS, best.violations);
}

// ---------- terrain ----------

function placeTerrain(board, mode, r, rng) {
  if (mode.seafarers) return placeIslands(board, mode, r, rng);
  if (mode.explorers) return placeHomeIsland(board, mode, r, rng);
  for (let tries = 0; tries < 200; tries++) {
    // Hexes with a set place go first (desert in the centre, lakes, watering holes).
    const terrain = new Array(board.hexes.length).fill(null);
    const counts = { ...mode.terrain };
    for (const [id, t] of fixedPlacements(board, mode, r, rng)) {
      terrain[id] = t;
      counts[t]--;
    }
    const open = board.hexes.map((h) => h.id).filter((id) => terrain[id] == null);
    if (r.terrainSpread >= 2) {
      if (fillApart(board, terrain, rng.shuffle(open), counts, rng)) return terrain;
      continue;
    }
    const bag = [];
    for (const [t, n] of Object.entries(counts)) for (let i = 0; i < n; i++) bag.push(t);
    rng.shuffle(bag).forEach((t, i) => (terrain[open[i]] = t));
    if (terrainOk(board, terrain, r.terrainSpread)) return terrain;
  }
  return null;
}

// Explorers & Pirates: only the starting island is laid face up; the rest is sea
// for now (hidden seas are filled in at the end).
const spotId = (board, [row, col]) => board.hexes.find((h) => h.row === row && h.col === col).id;
function placeHomeIsland(board, mode, r, rng) {
  const home = mode.home.map((s) => spotId(board, s));
  const bag = [];
  for (const [t, n] of Object.entries(mode.terrain)) for (let i = 0; i < n; i++) bag.push(t);
  for (let tries = 0; tries < 200; tries++) {
    const terrain = new Array(board.hexes.length).fill('sea');
    if (r.terrainSpread >= 2) {
      home.forEach((id) => (terrain[id] = null));
      if (fillApart(board, terrain, rng.shuffle(home), countBag(bag), rng)) return terrain;
      continue;
    }
    rng.shuffle(bag).forEach((t, i) => (terrain[home[i]] = t));
    if (terrainOk(board, terrain, r.terrainSpread)) return terrain;
  }
  return null;
}

function fillHiddenSeas(board, mode, rng, terrain, tokens) {
  const region = new Array(board.hexes.length).fill(null);
  const extra = {};
  mode.home.forEach((s) => (region[spotId(board, s)] = 'home'));
  const fish = rng.shuffle(mode.fishNumbers);
  const spice = rng.shuffle(mode.spiceKinds);
  for (const [name, reg] of Object.entries(mode.regions)) {
    const ids = reg.spots.map((s) => spotId(board, s));
    const hexes = rng.shuffle(reg.hexes);
    const nums = rng.shuffle(reg.tokens);
    let k = 0;
    ids.forEach((id, i) => {
      terrain[id] = hexes[i];
      region[id] = name;
      if (!NO_TOKEN.has(hexes[i])) tokens[id] = nums[k++];
      if (hexes[i] === 'fish') extra[id] = { fish: fish.pop() };
      if (hexes[i] === 'spice') extra[id] = { spice: spice.pop() };
    });
  }
  terrain[spotId(board, mode.council)] = 'council';
  return { region, extra };
}

// Hexes the rules put in a given place or area.
function fixedPlacements(board, mode, r, rng) {
  const out = [];
  if (r.desertCenter && mode.terrain.desert) out.push([centerHex(board), 'desert']);
  if (mode.terrain.lake) {
    // Fishing on Catan: lakes go in the inner area (hexes off the coast), at random.
    const inner = board.hexes.filter((h) => board.neighbors[h.id].length === 6).map((h) => h.id);
    rng.shuffle(inner).slice(0, mode.terrain.lake).forEach((id) => out.push([id, 'lake']));
  }
  if (mode.terrain.water) {
    // Merchant Trains: one watering hole in the centre; with 5–6 (guess) two, on the long middle row.
    if (mode.terrain.water === 1) out.push([centerHex(board), 'water']);
    else {
      const mid = Math.floor(board.rows.length / 2);
      const row = board.hexes.filter((h) => h.row === mid);
      out.push([row[1].id, 'water'], [row[row.length - 2].id, 'water']);
    }
  }
  return out;
}

// Groups of joined land hexes. Seafarers maps are made of these.
export function islands(board, terrain) {
  const seen = new Set();
  const out = [];
  for (const h of board.hexes) {
    if (seen.has(h.id) || !isLand(terrain[h.id])) continue;
    const group = [];
    const stack = [h.id];
    seen.add(h.id);
    while (stack.length) {
      const c = stack.pop();
      group.push(c);
      for (const n of board.neighbors[c]) {
        if (!seen.has(n) && isLand(terrain[n])) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    out.push(group);
  }
  return out;
}

function islandsOk(board, terrain, r) {
  if (!r.minIsland && !r.minIslands) return true;
  const groups = islands(board, terrain);
  if (r.minIslands && groups.length < r.minIslands) return false;
  return !r.minIsland || groups.every((g) => g.length >= r.minIsland);
}

// Seafarers: first decide which spots are sea, until the islands fit the
// island rules; then lay the land hexes on the land spots.
function placeIslands(board, mode, r, rng) {
  const seaCount = mode.terrain.sea || 0;
  const ids = board.hexes.map((h) => h.id);
  for (let tries = 0; tries < 400; tries++) {
    const order = rng.shuffle(ids);
    const mask = new Array(ids.length).fill('land');
    order.slice(0, seaCount).forEach((id) => (mask[id] = 'sea'));
    if (!islandsOk(board, mask, r)) continue;
    const landIds = order.slice(seaCount);
    const landBag = [];
    for (const [t, n] of Object.entries(mode.terrain)) if (t !== 'sea') for (let i = 0; i < n; i++) landBag.push(t);
    const terrain = mask.map((m) => (m === 'sea' ? 'sea' : null));
    if (r.terrainSpread >= 2) {
      if (fillApart(board, terrain, landIds, countBag(landBag), rng)) return terrain;
      continue;
    }
    for (let k = 0; k < 50; k++) {
      rng.shuffle(landBag).forEach((t, i) => (terrain[landIds[i]] = t));
      if (terrainOk(board, terrain, r.terrainSpread)) return terrain;
    }
  }
  return null;
}

const countBag = (bag) => bag.reduce((c, t) => ((c[t] = (c[t] || 0) + 1), c), {});

// Fill the given spots so that no two touching hexes share a terrain (sea excepted).
function fillApart(board, terrain, order, counts, rng) {
  let budget = 3000;
  const dfs = (i) => {
    if (i === order.length) return true;
    if (--budget < 0) return false;
    const h = order[i];
    for (const t of rng.shuffle(Object.keys(counts))) {
      if (!counts[t] || (t !== 'sea' && board.neighbors[h].some((n) => terrain[n] === t))) continue;
      terrain[h] = t;
      counts[t]--;
      if (dfs(i + 1)) return true;
      counts[t]++;
      terrain[h] = null;
    }
    return false;
  };
  return dfs(0);
}

// Same terrain never touching: a random hex-by-hex search is far
// more reliable than shuffling and hoping, above all on the 30-hex board.
function centerHex(board) {
  let best = board.hexes[0];
  for (const h of board.hexes) if (Math.hypot(h.x, h.y) < Math.hypot(best.x, best.y)) best = h;
  return best.id;
}

function terrainOk(board, terrain, spread) {
  if (!spread) return true;
  if (spread >= 2) {
    return board.hexes.every(
      (h) => terrain[h.id] === 'sea' || terrain[h.id] == null || board.neighbors[h.id].every((n) => terrain[n] !== terrain[h.id]),
    );
  }
  // spread 1: no group of 3 or more of the same terrain
  const seen = new Set();
  for (const h of board.hexes) {
    if (seen.has(h.id)) continue;
    const stack = [h.id];
    let size = 0;
    seen.add(h.id);
    while (stack.length) {
      const c = stack.pop();
      size++;
      for (const n of board.neighbors[c]) {
        if (!seen.has(n) && terrain[n] === terrain[h.id]) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    if (size >= 3 && terrain[h.id] != null && !NO_TOKEN.has(terrain[h.id])) return false;
  }
  return true;
}

// ---------- number tokens ----------
// Depth-first search that checks each rule as soon as a token is laid,
// so bad branches are cut early.

function placeTokens(board, mode, r, rng, terrain) {
  const land = rng.shuffle(board.hexes.filter((h) => !NO_TOKEN.has(terrain[h.id])).map((h) => h.id));
  const counts = new Map();
  for (const t of mode.tokens) counts.set(t, (counts.get(t) || 0) + 1);
  const values = [...counts.keys()];
  const tokens = new Array(board.hexes.length).fill(null);
  const cornerPips = new Array(board.vertices.length).fill(0);
  const redPerTerrain = {};
  const redCap = Math.ceil(mode.tokens.filter(isRed).length / RESOURCE_TERRAINS.length);
  let budget = TOKEN_BUDGET;

  const fits = (h, t) => {
    for (const n of board.neighbors[h]) {
      const o = tokens[n];
      if (o == null) continue;
      if (r.noAdjacentRed && isRed(t) && isRed(o)) return false;
      if (r.noAdjacentSame && t === o) return false;
    }
    if (r.maxCornerPips) {
      for (const v of board.hexCorners[h]) if (cornerPips[v] + PIPS[t] > r.maxCornerPips) return false;
    }
    if (r.spreadRed && isRed(t) && (redPerTerrain[terrain[h]] || 0) >= redCap) return false;
    // Seafarers rule: gold fields never get a 6 or 8.
    if (terrain[h] === 'gold' && isRed(t)) return false;
    return true;
  };

  const place = (h, t, sign) => {
    tokens[h] = sign > 0 ? t : null;
    for (const v of board.hexCorners[h]) cornerPips[v] += sign * PIPS[t];
    if (isRed(t)) redPerTerrain[terrain[h]] = (redPerTerrain[terrain[h]] || 0) + sign;
    counts.set(t, counts.get(t) - sign);
  };

  const dfs = (i) => {
    if (i === land.length) return true;
    if (--budget < 0) return false;
    const h = land[i];
    // Try reds first so the hardest tokens are placed while there is room.
    const order = rng.shuffle(values).sort((a, b) => isRed(b) - isRed(a));
    for (const t of order) {
      if (!counts.get(t) || !fits(h, t)) continue;
      place(h, t, 1);
      if (dfs(i + 1)) return true;
      place(h, t, -1);
    }
    return false;
  };

  return dfs(0) ? tokens : null;
}

// ---------- checks and stats ----------

export function computeStats(board, mode, terrain, tokens) {
  const perResource = {};
  for (const t of RESOURCE_TERRAINS) perResource[t] = { hexes: 0, pips: 0, reds: 0, numbers: [] };
  const gold = [];
  board.hexes.forEach((h) => {
    const t = terrain[h.id];
    if (t === 'gold') gold.push(tokens[h.id]);
    if (!perResource[t]) return;
    const n = tokens[h.id];
    perResource[t].hexes++;
    perResource[t].pips += PIPS[n] || 0;
    if (isRed(n)) perResource[t].reds++;
    if (n != null) perResource[t].numbers.push(n);
  });
  for (const t of RESOURCE_TERRAINS) perResource[t].numbers.sort((a, b) => a - b);
  const totalPips = RESOURCE_TERRAINS.reduce((s, t) => s + perResource[t].pips, 0);
  const landHexes = RESOURCE_TERRAINS.reduce((s, t) => s + perResource[t].hexes, 0);
  let maxCorner = 0;
  let bestCorner = null;
  for (const v of board.vertices) {
    const s = v.hexes.reduce((a, h) => a + (PIPS[tokens[h]] || 0), 0);
    if (s > maxCorner) {
      maxCorner = s;
      bestCorner = v.id;
    }
  }
  const isl = mode.seafarers ? islands(board, terrain).map((g) => g.length).sort((a, b) => b - a) : null;
  return { perResource, gold: gold.sort((a, b) => a - b), islands: isl, totalPips, avgPips: totalPips / landHexes, maxCorner, bestCorner };
}

export function checkRules(board, mode, r, terrain, tokens) {
  const out = [];
  const pairs = [];
  board.hexes.forEach((h) => board.neighbors[h.id].forEach((n) => n > h.id && pairs.push([h.id, n])));
  const tk = (h) => tokens[h];
  if (r.noAdjacentRed && pairs.some(([a, b]) => isRed(tk(a)) && isRed(tk(b)))) out.push('redTouch');
  if (r.noAdjacentSame && pairs.some(([a, b]) => tk(a) != null && tk(a) === tk(b))) out.push('sameTouch');
  if (!terrainOk(board, terrain, r.terrainSpread)) out.push('clumped');
  if (mode.seafarers && !islandsOk(board, terrain, r)) out.push('islands');
  if (board.hexes.some((h) => terrain[h.id] === 'gold' && isRed(tokens[h.id]))) out.push('goldRed');
  const stats = computeStats(board, mode, terrain, tokens);
  if (r.maxCornerPips && stats.maxCorner > r.maxCornerPips) out.push('corner');
  const redCap = Math.ceil(mode.tokens.filter(isRed).length / RESOURCE_TERRAINS.length);
  if (r.spreadRed && RESOURCE_TERRAINS.some((t) => stats.perResource[t].reds > redCap)) out.push('redShare');
  if (r.balanceResources) {
    // Each resource's average pips per hex stays within 0.8 of the board average.
    const off = RESOURCE_TERRAINS.filter((t) => {
      const p = stats.perResource[t];
      return p.hexes > 0 && Math.abs(p.pips / p.hexes - stats.avgPips) > 0.8;
    });
    if (off.length) out.push('uneven');
  }
  return out;
}

// ---------- harbors ----------

function placeHarbors(board, mode, rng, terrain) {
  const kinds = [];
  for (const [k, n] of Object.entries(mode.harbors)) for (let i = 0; i < n; i++) kinds.push(k);
  if (mode.seafarers) return placeHarborsOnIslands(board, rng, terrain, kinds);
  const L = board.coast.length;
  const N = kinds.length;
  // Evenly spaced along the coast, never two on the same corner.
  const offsets = rng.shuffle([...Array(L).keys()]);
  let picks = null;
  for (const off of offsets) {
    const idx = [...Array(N).keys()].map((i) => (off + Math.floor((i * L) / N)) % L);
    const used = new Set();
    let ok = true;
    for (const i of idx) {
      const e = board.coast[i];
      if (used.has(e.a) || used.has(e.b)) {
        ok = false;
        break;
      }
      used.add(e.a);
      used.add(e.b);
    }
    if (ok) {
      picks = idx;
      break;
    }
  }
  const shuffled = rng.shuffle(kinds);
  return picks.map((i, k) => ({ kind: shuffled[k], edge: board.coast[i] }));
}

// Seafarers: a port goes on any edge between land and sea (or the frame),
// with at least one edge between ports, so no two share a corner.
function placeHarborsOnIslands(board, rng, terrain, kinds) {
  const candidates = board.edges
    .filter((e) => {
      const land = e.hexes.filter((h) => isLand(terrain[h]));
      return land.length === 1 && terrain[land[0]] !== 'desert';
    })
    .map((e) => ({ ...e, hex: e.hexes.find((h) => isLand(terrain[h])) }));
  for (let tries = 0; tries < 50; tries++) {
    const used = new Set();
    const picks = [];
    for (const e of rng.shuffle(candidates)) {
      if (used.has(e.a) || used.has(e.b)) continue;
      picks.push(e);
      used.add(e.a);
      used.add(e.b);
      if (picks.length === kinds.length) break;
    }
    if (picks.length === kinds.length) {
      const shuffled = rng.shuffle(kinds);
      return picks.map((edge, k) => ({ kind: shuffled[k], edge }));
    }
  }
  return [];
}

// Fishing on Catan: fishing grounds sit on coast edges without a harbor,
// spread round the island, never two on one corner.
function placeFishing(board, mode, rng, harbors) {
  const harborEdges = new Set(harbors.map((h) => `${h.edge.a}-${h.edge.b}`));
  const free = board.coast.filter((e) => !harborEdges.has(`${e.a}-${e.b}`));
  const n = mode.fishing.length;
  const numbers = rng.shuffle(mode.fishing);
  const out = [];
  const taken = new Set();
  for (let i = 0; i < n; i++) {
    // Walk from the evenly spaced spot to the nearest free edge.
    const start = Math.floor((i * free.length) / n);
    for (let k = 0; k < free.length; k++) {
      const e = free[(start + k) % free.length];
      if (taken.has(e.a) || taken.has(e.b)) continue;
      taken.add(e.a);
      taken.add(e.b);
      out.push({ number: numbers[i], edge: e });
      break;
    }
  }
  return out;
}

function finish(board, mode, r, rng, picked, seed, attempts, violations) {
  let { terrain, tokens } = picked;
  const harbors = placeHarbors(board, mode, rng, terrain);
  const fishing = mode.fishing ? placeFishing(board, mode, rng, harbors) : [];
  const stats = computeStats(board, mode, terrain, tokens);
  let hidden = null;
  if (mode.explorers) {
    terrain = [...terrain];
    tokens = [...tokens];
    hidden = fillHiddenSeas(board, mode, rng, terrain, tokens);
  }
  return {
    mode: mode.id,
    pieces: { terrain: mode.terrain, tokens: mode.tokens, harbors: mode.harbors, fishing: mode.fishing, regions: mode.regions },
    seed,
    rules: r,
    attempts,
    violations,
    board,
    hexes: board.hexes.map((h) => ({
      ...h,
      terrain: terrain[h.id],
      token: tokens[h.id],
      ...(hidden ? { region: hidden.region[h.id], ...hidden.extra[h.id] } : {}),
    })),
    harbors,
    fishing,
    stats,
  };
}

export { MODES };
