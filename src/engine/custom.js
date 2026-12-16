// Custom maps: a generated map that the user changes by hand, or a blank board
// they fill from the box. A custom map is plain data (one entry per hex), so it
// can be checked against the rules, saved and shared as a code.

import { boardFor, computeStats, checkRules, DEFAULT_RULES, generateMap } from './generate.js';
import { Writer, Reader, isPacked } from './pack.js';
import { MODES, NO_TOKEN, pieceSet } from './specs.js';
import { encodeRules, decodeRules } from './code.js';

// ---------- making one ----------

export function customFromMap(map) {
  const board = map.board;
  const edgeIndex = (e) => board.edges.findIndex((x) => x.a === e.a && x.b === e.b);
  return {
    mode: map.mode,
    rules: { ...map.rules },
    terrain: map.hexes.map((h) => h.terrain),
    tokens: map.hexes.map((h) => h.token ?? null),
    // Fish die numbers and spice villages (Explorers & Pirates) ride on the hex.
    extra: map.hexes.map((h) => (h.fish != null ? { fish: h.fish } : h.spice ? { spice: h.spice } : null)),
    harbors: map.harbors.map((h) => ({ kind: h.kind, edge: edgeIndex(h.edge) })),
    fishing: (map.fishing || []).map((f) => ({ number: f.number, edge: edgeIndex(f.edge) })),
    // The generated map it started from, so its code can be written as "that map plus changes".
    from: map.seed != null ? { seed: map.seed, rules: { ...map.rules } } : null,
  };
}

// Every spot empty, all pieces back in the tray. Harbor spots stay where they are.
export function blankCustom(c) {
  const n = c.terrain.length;
  const base = MODES[c.mode];
  // Explorers & Pirates: the open sea round the island and regions stays.
  const region = base.explorers ? regionMap(boardFor(base), base) : null;
  const terrain = Array(n).fill(null).map((_, i) => (region && region[i] == null ? 'sea' : null));
  return { ...c, terrain, tokens: Array(n).fill(null), extra: Array(n).fill(null) };
}

// ---------- checking it ----------

const modeOf = (c) => {
  const base = MODES[c.mode];
  return { ...base, ...pieceSet(base, c.rules) };
};

// What is still in the box: pieces of the set minus what is on the board.
export function leftInBox(c) {
  const mode = modeOf(c);
  const terrain = { ...mode.terrain };
  if (mode.regions) for (const reg of Object.values(mode.regions)) for (const t of reg.hexes) terrain[t] = (terrain[t] || 0) + 1;
  if (mode.council) terrain.council = (terrain.council || 0) + 1;
  const tokens = [...mode.tokens, ...(mode.regions ? Object.values(mode.regions).flatMap((r) => r.tokens) : [])];
  // Explorers & Pirates: the open sea round the island and regions is not a counted piece.
  const region = mode.explorers ? regionMap(boardFor(MODES[c.mode]), mode) : null;
  c.terrain.forEach((t, i) => {
    if (t == null) return;
    if (region && region[i] == null && t === 'sea') return;
    if (terrain[t] != null) terrain[t]--;
  });
  c.tokens.forEach((n) => {
    const i = n == null ? -1 : tokens.indexOf(n);
    if (i >= 0) tokens.splice(i, 1);
  });
  for (const k of Object.keys(terrain)) if (terrain[k] <= 0) delete terrain[k];
  return { terrain, tokens: tokens.sort((a, b) => a - b) };
}

// Same shape as generateMap's result, so the page draws it the same way.
export function evaluateCustom(c) {
  const base = MODES[c.mode];
  const mode = modeOf(c);
  const board = boardFor(base);
  const r = { ...DEFAULT_RULES, ...c.rules };
  // Explorers & Pirates: rules and stats look at the starting island only.
  let terrain = c.terrain;
  let tokens = c.tokens;
  let region = null;
  if (base.explorers) {
    region = regionMap(board, base);
    terrain = c.terrain.map((t, i) => (region[i] === 'home' ? t : 'sea'));
    tokens = c.tokens.map((n, i) => (region[i] === 'home' ? n : null));
  }
  const violations = checkRules(board, mode, r, terrain, tokens);
  const left = leftInBox(c);
  const empty = c.terrain.filter((t) => t == null).length;
  const missingTokens = c.terrain.filter((t, i) => t != null && !NO_TOKEN.has(t) && c.tokens[i] == null).length;
  if (empty || missingTokens) violations.unshift('incomplete');
  const stats = computeStats(board, mode, terrain, tokens);
  return {
    mode: c.mode,
    custom: true,
    pieces: { terrain: mode.terrain, tokens: mode.tokens, harbors: mode.harbors, fishing: mode.fishing, regions: mode.regions },
    rules: r,
    attempts: 0,
    violations,
    left,
    empty,
    board,
    hexes: board.hexes.map((h) => ({
      ...h,
      terrain: c.terrain[h.id],
      token: c.tokens[h.id],
      ...(region ? { region: region[h.id] } : {}),
      ...(c.extra?.[h.id] || {}),
    })),
    harbors: c.harbors.filter((h) => h.edge >= 0).map((h) => ({ kind: h.kind, edge: harborEdge(board, c, h.edge) })),
    fishing: (c.fishing || []).filter((f) => f.edge >= 0).map((f) => ({ number: f.number, edge: harborEdge(board, c, f.edge) })),
    stats,
  };
}

function regionMap(board, mode) {
  const out = Array(board.hexes.length).fill(null);
  const id = ([row, col]) => board.hexes.find((h) => h.row === row && h.col === col).id;
  mode.home.forEach((s) => (out[id(s)] = 'home'));
  for (const [name, reg] of Object.entries(mode.regions)) reg.spots.forEach((s) => (out[id(s)] = name));
  return out;
}

// A harbor faces out from the land hex on its edge.
function harborEdge(board, c, i) {
  const e = board.edges[i];
  const land = e.hexes.find((h) => c.terrain[h] != null && c.terrain[h] !== 'sea') ?? e.hexes[0];
  return { ...e, hex: land };
}

// ---------- changing it ----------
// Each returns a new custom map, or null when the move is not allowed.

const canHoldToken = (t) => t != null && !NO_TOKEN.has(t);

function copy(c) {
  return { ...c, terrain: [...c.terrain], tokens: [...c.tokens], extra: [...(c.extra || c.terrain.map(() => null))], harbors: c.harbors.map((h) => ({ ...h })) };
}

// Move a whole hex (with its number) onto another spot; the two swap.
export function moveHex(c, from, to) {
  if (from === to) return null;
  const n = copy(c);
  [n.terrain[from], n.terrain[to]] = [n.terrain[to], n.terrain[from]];
  [n.tokens[from], n.tokens[to]] = [n.tokens[to], n.tokens[from]];
  [n.extra[from], n.extra[to]] = [n.extra[to], n.extra[from]];
  return n;
}

// Move a number token onto another hex; the two numbers swap.
export function moveToken(c, from, to) {
  if (from === to || c.tokens[from] == null || !canHoldToken(c.terrain[to])) return null;
  const n = copy(c);
  [n.tokens[from], n.tokens[to]] = [n.tokens[to], n.tokens[from]];
  return n;
}

// Put a hex from the box on a spot. What was there goes back in the box.
export function placeTerrain(c, to, terrain) {
  const left = leftInBox(c).terrain;
  if (!left[terrain]) return null;
  const n = copy(c);
  n.terrain[to] = terrain;
  n.extra[to] = null;
  if (!canHoldToken(terrain)) n.tokens[to] = null;
  return n;
}

// Put a number from the box on a hex. A number already there goes back.
export function placeToken(c, to, number) {
  if (!canHoldToken(c.terrain[to]) || !leftInBox(c).tokens.includes(number)) return null;
  const n = copy(c);
  n.tokens[to] = number;
  return n;
}

// Send a hex (and its number) or just a number back to the box.
export function removeHex(c, at) {
  if (c.terrain[at] == null) return null;
  const n = copy(c);
  n.terrain[at] = null;
  n.tokens[at] = null;
  n.extra[at] = null;
  return n;
}
export function removeToken(c, at) {
  if (c.tokens[at] == null) return null;
  const n = copy(c);
  n.tokens[at] = null;
  return n;
}

// Two harbors trade kinds.
export function swapHarbors(c, i, j) {
  if (i === j) return null;
  const n = copy(c);
  [n.harbors[i].kind, n.harbors[j].kind] = [n.harbors[j].kind, n.harbors[i].kind];
  return n;
}

// ---------- codes ----------
// Short codes (since 2026-12-16), whichever is shorter:
//   "C-<board>-<rules>-<packed>"        the whole board, packed (see pack.js)
//   "C-<board>-<rules>-<seed>~<packed>" the generated map with that seed, plus the changes
// Older long codes still load:
// "C-<board>-<rules>-<hexes>.<numbers>.<harbors>.<fishing>"
//   hexes: one letter per spot; numbers: one per spot ("0" none, 2–9, a=10, b=11, c=12;
//   fish shoals carry their die 1–6, spice islands x/y/z); harbors and fishing grounds:
//   edge number (2 base-36 digits) + kind letter or number.

const BOARD = { base: 'B', ext56: 'E', seafarers: 'S', seafarers56: 'X', explorers: 'P' };
const BOARD_BACK = Object.fromEntries(Object.entries(BOARD).map(([k, v]) => [v, k]));
const T = { forest: 'f', pasture: 'p', fields: 'c', hills: 'h', mountains: 'm', desert: 'd', gold: 'g', sea: 's', lake: 'l', water: 'w', fish: 'F', spice: 'S', lair: 'L', council: 'K' };
const T_BACK = Object.fromEntries(Object.entries(T).map(([k, v]) => [v, k]));
const HK = { any: 'a', forest: 'f', pasture: 'p', fields: 'c', hills: 'h', mountains: 'm' };
const HK_BACK = Object.fromEntries(Object.entries(HK).map(([k, v]) => [v, k]));
const SPICE = { swift: 'x', pirate: 'y', sale: 'z' };
const SPICE_BACK = { x: 'swift', y: 'pirate', z: 'sale' };
const num = (n) => (n == null ? '0' : n < 10 ? String(n) : 'abc'[n - 10]);
const numBack = (ch) => (ch === '0' ? null : /[2-9]/.test(ch) ? Number(ch) : 10 + 'abc'.indexOf(ch));
const e2 = (i) => i.toString(36).padStart(2, '0');

function encodeLegacy(c) {
  const hexes = c.terrain.map((t) => (t == null ? '_' : T[t])).join('');
  const numbers = c.terrain
    .map((t, i) => {
      const x = c.extra?.[i];
      if (x?.fish != null) return String(x.fish);
      if (x?.spice) return SPICE[x.spice];
      return num(c.tokens[i]);
    })
    .join('');
  const harbors = c.harbors.map((h) => e2(h.edge) + HK[h.kind]).join('');
  const fishing = (c.fishing || []).map((f) => e2(f.edge) + num(f.number)).join('');
  return `C-${BOARD[c.mode]}-${encodeRules(c.rules, boardSwitches(c.mode))}-${hexes}.${numbers}.${harbors}.${fishing}`;
}

function decodeLegacy(code) {
  const m = /^C-([BESXP])-([A-Z0-9]+)-([a-zA-Z_]+)\.([0-9a-cxyz]+)\.([0-9a-z]*)\.([0-9a-z]*)$/.exec(String(code).trim());
  if (!m) return null;
  const mode = BOARD_BACK[m[1]];
  const board = boardFor(MODES[mode]);
  const hexes = m[3];
  const numbers = m[4];
  if (hexes.length !== board.hexes.length || numbers.length !== hexes.length) return null;
  const rules = decodeRules(m[2]);
  if (!rules) return null;
  const terrain = [...hexes].map((ch) => (ch === '_' ? null : T_BACK[ch]));
  if (terrain.some((t) => t === undefined)) return null;
  const tokens = [];
  const extra = [];
  [...numbers].forEach((ch, i) => {
    if (terrain[i] === 'fish') {
      extra.push({ fish: Number(ch) });
      tokens.push(null);
    } else if (terrain[i] === 'spice') {
      extra.push({ spice: SPICE_BACK[ch] });
      tokens.push(null);
    } else {
      extra.push(null);
      tokens.push(numBack(ch));
    }
  });
  const pairs = (s) => s.match(/.{3}/g) || [];
  const harbors = pairs(m[5]).map((p) => ({ edge: parseInt(p.slice(0, 2), 36), kind: HK_BACK[p[2]] }));
  const fishing = pairs(m[6]).map((p) => ({ edge: parseInt(p.slice(0, 2), 36), number: numBack(p[2]) }));
  if (harbors.some((h) => !h.kind || h.edge >= board.edges.length)) return null;
  return { mode, rules, terrain, tokens, extra, harbors, fishing };
}

// Which pieces/board a custom map needs, for the page's switches.
export function boardSwitches(mode) {
  return {
    ext56: mode === 'ext56' || mode === 'seafarers56',
    seafarers: mode === 'seafarers' || mode === 'seafarers56',
    explorers: mode === 'explorers',
  };
}

// ---------- short codes ----------

const TER = Object.keys(T); // symbol 0 = empty spot, 1.. = these terrains
const HKS = Object.keys(HK);
const SPICES = Object.keys(SPICE);
const tSym = (t) => (t == null ? 0 : TER.indexOf(t) + 1);
const tokSym = (n) => (n == null ? 0 : n - 1); // 0 none, 1..11 = 2..12
const extraSym = (x) => (x?.fish != null ? x.fish : x?.spice ? SPICES.indexOf(x.spice) + 1 : 0);
const byEdge = (a, b) => a.edge - b.edge;

// Every piece of the set, on the board or in the box.
function setTotals(c) {
  const b = blankCustom(c);
  const left = leftInBox(b);
  const terrain = { ...left.terrain };
  b.terrain.forEach((t) => t != null && (terrain[t] = (terrain[t] || 0) + 1));
  const tokens = {};
  left.tokens.forEach((n) => (tokens[n] = (tokens[n] || 0) + 1));
  return { terrain, tokens };
}
const tokenSpots = (terrain) => terrain.map((t, i) => (NO_TOKEN.has(t) ? -1 : i)).filter((i) => i >= 0);

function packFull(c, board) {
  const w = new Writer();
  const n = c.terrain.length;
  const tot = setTotals(c);
  const ts = c.terrain.map(tSym);
  if (ts.some((x, i) => x === 0 && c.terrain[i] != null)) return null;
  const counts = Array(TER.length + 1).fill(0);
  ts.forEach((x) => counts[x]++);
  for (let k = 1; k <= TER.length; k++) {
    const most = tot.terrain[TER[k - 1]] || 0;
    if (counts[k] > most) return null;
    w.push(counts[k], most + 1);
  }
  w.pushOrder(ts, counts);
  // Numbers: only on spots that can take one.
  const spots = tokenSpots(c.terrain);
  if (c.tokens.some((x, i) => x != null && NO_TOKEN.has(c.terrain[i]))) return null;
  const ks = spots.map((i) => tokSym(c.tokens[i]));
  const kc = Array(12).fill(0);
  ks.forEach((x) => kc[x]++);
  for (let v = 1; v < 12; v++) {
    const most = tot.tokens[v + 1] || 0;
    if (kc[v] > most) return null;
    w.push(kc[v], most + 1);
  }
  w.pushOrder(ks, kc);
  // Fish dice and spice villages.
  for (let i = 0; i < n; i++) {
    const x = extraSym(c.extra?.[i]);
    if (c.terrain[i] === 'fish') w.push(x, 7);
    else if (c.terrain[i] === 'spice') w.push(x, 4);
    else if (x) return null;
  }
  // Harbors and fishing grounds: which edges, then what sits on each.
  const e = board.edges.length;
  const edgesOf = (list) => {
    const bits = Array(e).fill(0);
    for (const x of list) {
      if (x.edge < 0 || x.edge >= e || bits[x.edge]) return null;
      bits[x.edge] = 1;
    }
    return bits;
  };
  const hs = [...c.harbors].sort(byEdge);
  const hb = edgesOf(hs);
  if (!hb) return null;
  w.push(hs.length, e + 1);
  w.pushOrder(hb, [e - hs.length, hs.length]);
  const hk = hs.map((h) => HKS.indexOf(h.kind));
  if (hk.includes(-1)) return null;
  const hc = Array(HKS.length).fill(0);
  hk.forEach((x) => hc[x]++);
  for (let k = 1; k < HKS.length; k++) w.push(hc[k], hs.length + 1);
  w.pushOrder(hk, hc);
  const fs = [...(c.fishing || [])].sort(byEdge);
  const fb = edgesOf(fs);
  if (!fb) return null;
  w.push(fs.length, e + 1);
  w.pushOrder(fb, [e - fs.length, fs.length]);
  fs.forEach((f) => w.push(f.number ?? 0, 13));
  return w.toString();
}

function unpackFull(str, mode, rules, board) {
  const r = new Reader(str);
  const n = board.hexes.length;
  const c = { mode, rules, terrain: [], tokens: Array(n).fill(null), extra: Array(n).fill(null), harbors: [], fishing: [] };
  const tot = setTotals(c.terrain.length ? c : { ...c, terrain: Array(n).fill(null) });
  const counts = [0];
  for (let k = 1; k <= TER.length; k++) counts.push(r.pull((tot.terrain[TER[k - 1]] || 0) + 1));
  counts[0] = n - counts.reduce((a, b) => a + b, 0);
  if (counts[0] < 0) return null;
  c.terrain = r.pullOrder(counts).map((x) => (x ? TER[x - 1] : null));
  const spots = tokenSpots(c.terrain);
  const kc = [0];
  for (let v = 1; v < 12; v++) kc.push(r.pull((tot.tokens[v + 1] || 0) + 1));
  kc[0] = spots.length - kc.reduce((a, b) => a + b, 0);
  if (kc[0] < 0) return null;
  r.pullOrder(kc).forEach((x, j) => (c.tokens[spots[j]] = x ? x + 1 : null));
  for (let i = 0; i < n; i++) {
    if (c.terrain[i] === 'fish') {
      const x = r.pull(7);
      c.extra[i] = x ? { fish: x } : null;
    } else if (c.terrain[i] === 'spice') {
      const x = r.pull(4);
      c.extra[i] = x ? { spice: SPICES[x - 1] } : null;
    }
  }
  const e = board.edges.length;
  const edgeList = (k) => r.pullOrder([e - k, k]).map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
  const hn = r.pull(e + 1);
  if (hn > e) return null;
  const hEdges = edgeList(hn);
  const hc = [0];
  for (let k = 1; k < HKS.length; k++) hc.push(r.pull(hn + 1));
  hc[0] = hn - hc.reduce((a, b) => a + b, 0);
  if (hc[0] < 0) return null;
  c.harbors = r.pullOrder(hc).map((k, i) => ({ kind: HKS[k], edge: hEdges[i] }));
  const fn = r.pull(e + 1);
  if (fn > e) return null;
  const fEdges = edgeList(fn);
  c.fishing = fEdges.map((edge) => ({ number: r.pull(13) || null, edge }));
  if (!r.done()) return null;
  return c;
}

// The generated map a short "changes" code starts from (kept, since making one takes a moment).
const baseCache = new Map();
function baseFor(mode, seed, rules) {
  const key = `${mode}|${seed}|${encodeRules(rules, boardSwitches(mode))}`;
  if (!baseCache.has(key)) {
    if (baseCache.size > 20) baseCache.delete(baseCache.keys().next().value);
    baseCache.set(key, customFromMap(generateMap({ ...boardSwitches(mode), seed, rules })));
  }
  return baseCache.get(key);
}
const sameSpots = (a, b) => JSON.stringify(a.map((x) => x.edge).sort()) === JSON.stringify(b.map((x) => x.edge).sort());

function packDelta(c, base) {
  const n = c.terrain.length;
  if (base.terrain.length !== n || !sameSpots(c.harbors, base.harbors)) return null;
  const fishKey = (l) => JSON.stringify([...(l || [])].sort(byEdge));
  if (fishKey(c.fishing) !== fishKey(base.fishing)) return null;
  const w = new Writer();
  const changed = [];
  for (let i = 0; i < n; i++) {
    if (c.terrain[i] !== base.terrain[i] || (c.tokens[i] ?? null) !== (base.tokens[i] ?? null) || extraSym(c.extra?.[i]) !== extraSym(base.extra?.[i])) changed.push(i);
  }
  w.push(changed.length, n + 1);
  for (const i of changed) {
    const t = tSym(c.terrain[i]);
    if (t === 0 && c.terrain[i] != null) return null;
    w.push(i, n);
    w.push(t, TER.length + 1);
    w.push(tokSym(c.tokens[i]), 12);
    w.push(extraSym(c.extra?.[i]), 7);
  }
  const hs = [...c.harbors].sort(byEdge);
  const bs = [...base.harbors].sort(byEdge);
  const hChanged = hs.map((h, i) => (h.kind !== bs[i].kind ? i : -1)).filter((i) => i >= 0);
  w.push(hChanged.length, hs.length + 1);
  for (const i of hChanged) {
    w.push(i, hs.length);
    w.push(HKS.indexOf(hs[i].kind), HKS.length);
  }
  return w.toString();
}

function unpackDelta(str, base) {
  const r = new Reader(str);
  const n = base.terrain.length;
  const c = { ...base, terrain: [...base.terrain], tokens: [...base.tokens], extra: [...(base.extra || Array(n).fill(null))], harbors: [...base.harbors].sort(byEdge).map((h) => ({ ...h })) };
  const k = r.pull(n + 1);
  for (let j = 0; j < k; j++) {
    const i = r.pull(n);
    const t = r.pull(TER.length + 1);
    const tok = r.pull(12);
    const x = r.pull(7);
    c.terrain[i] = t ? TER[t - 1] : null;
    c.tokens[i] = tok ? tok + 1 : null;
    c.extra[i] = !x ? null : c.terrain[i] === 'fish' ? { fish: x } : c.terrain[i] === 'spice' ? { spice: SPICES[x - 1] } : null;
  }
  const hk = r.pull(c.harbors.length + 1);
  for (let j = 0; j < hk; j++) {
    const i = r.pull(c.harbors.length);
    c.harbors[i].kind = HKS[r.pull(HKS.length)];
  }
  if (!r.done()) return null;
  return c;
}

export function encodeCustom(c) {
  const sw = boardSwitches(c.mode);
  const rules = encodeRules(c.rules, sw);
  const head = `C-${BOARD[c.mode]}-${rules}-`;
  const options = [];
  try {
    const full = packFull(c, boardFor(MODES[c.mode]));
    if (full) options.push(head + full);
    if (c.from && /^[a-z0-9]{1,24}$/i.test(c.from.seed) && encodeRules(c.from.rules, sw) === rules) {
      const d = packDelta(c, baseFor(c.mode, c.from.seed, c.from.rules));
      if (d) options.push(`${head}${c.from.seed}~${d}`);
    }
  } catch {
    // fall back to the long form below
  }
  if (!options.length) return encodeLegacy(c);
  return options.sort((a, b) => a.length - b.length)[0];
}

export function decodeCustom(code) {
  const str = String(code).trim();
  if (str.includes('.')) return decodeLegacy(str);
  const m = /^C-([BESXP])-([A-Z0-9]+)-(?:([a-z0-9]{1,24})~)?([0-9a-zA-Z]+)$/.exec(str);
  if (!m || !isPacked(m[4])) return null;
  const mode = BOARD_BACK[m[1]];
  const rules = decodeRules(m[2]);
  if (!rules) return null;
  try {
    if (m[3]) {
      const base = baseFor(mode, m[3], rules);
      const c = unpackDelta(m[4], base);
      return c && { ...c, mode, rules, from: { seed: m[3], rules } };
    }
    return unpackFull(m[4], mode, rules, boardFor(MODES[mode]));
  } catch {
    return null;
  }
}
