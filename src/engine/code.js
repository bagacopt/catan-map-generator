// Map codes: one short string that rebuilds the exact same map.
// Format: <board>-<rule letters>-<seed>, e.g. "B-RSDBT1P12-k3mx9a".
//   board: B = base game pieces, E = with the 5–6 extension, S = Seafarers New World,
//          X = Seafarers New World with 5–6, P = Explorers & Pirates (approximate)
//   R  6 and 8 never touch          S  same numbers never touch
//   D  6s and 8s spread by resource B  even out resources
//   C  desert in the centre         T0/T1/T2 terrain spread
//   P<n> max pips at one corner (P0 = off)
//   Traders & Barbarians: F = Fishing on Catan, M = Merchant Trains
//   Seafarers only: G = gold fields in, I<a><b> smallest island a hexes, at least b islands (0 = any)

import { DEFAULT_RULES } from './generate.js';

export function encodeMap({ ext56, seafarers, explorers, seed, rules }) {
  const r = { ...DEFAULT_RULES, ...rules };
  let f = '';
  if (r.noAdjacentRed) f += 'R';
  if (r.noAdjacentSame) f += 'S';
  if (r.spreadRed) f += 'D';
  if (r.balanceResources) f += 'B';
  if (r.desertCenter && !seafarers && !ext56 && !explorers) f += 'C';
  if (seafarers && r.gold) f += 'G';
  if (!seafarers && !explorers && r.tb === 1) f += 'F';
  if (!seafarers && !explorers && r.tb === 2) f += 'M';
  f += `T${r.terrainSpread}P${r.maxCornerPips}`;
  if (seafarers) f += `I${r.minIsland}${r.minIslands}`;
  const board = explorers ? 'P' : seafarers ? (ext56 ? 'X' : 'S') : ext56 ? 'E' : 'B';
  return `${board}-${f}-${seed}`;
}

export function decodeMap(code) {
  // Older codes started with a player count (3–6); 5 and 6 meant the extension.
  const m = /^([BESXP3-6])-([RSDBCGFM]*)T([0-2])P(\d{1,2})(?:I([0-3])([0-6])?)?-([a-z0-9]{1,24})$/i.exec(String(code).trim());
  if (!m) return null;
  const flags = m[2].toUpperCase();
  const b = m[1].toUpperCase();
  return {
    ext56: b === 'E' || b === 'X' || b === '5' || b === '6',
    seafarers: b === 'S' || b === 'X',
    explorers: b === 'P',
    seed: m[7].toLowerCase(),
    rules: {
      noAdjacentRed: flags.includes('R'),
      noAdjacentSame: flags.includes('S'),
      spreadRed: flags.includes('D'),
      balanceResources: flags.includes('B'),
      desertCenter: flags.includes('C'),
      terrainSpread: Number(m[3]),
      maxCornerPips: Number(m[4]),
      gold: flags.includes('G'),
      tb: flags.includes('F') ? 1 : flags.includes('M') ? 2 : 0,
      minIsland: m[5] != null ? Number(m[5]) : DEFAULT_RULES.minIsland,
      minIslands: m[6] != null ? Number(m[6]) : DEFAULT_RULES.minIslands,
    },
  };
}
