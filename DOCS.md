# How the generator works

## Files

```
src/
  engine/            plain JavaScript, no React; runs in Node and the browser
    specs.js         piece sets per mode, terrain colours, pip table, expansions
    geometry.js      builds a board (hex centres, neighbours, corners, coast) from row lengths
    random.js        seeded random numbers (mulberry32 on a string hash), shuffles, seeds
    generate.js      generateMap(): terrain, tokens, rule checks, harbors, stats
    code.js          encodeMap() / decodeMap() for map codes
    custom.js        custom (hand-made or edited) maps: moves, checks, C- codes
    pack.js          packs numbers and piece orders into short base-62 codes
  online.js          short codes C-xxxxxx via Supabase (save_map / get_map), with fallback to the full code
  components/
    Board.jsx        SVG drawing: sea frame, hexes, tokens with pips, harbors
    Editor.jsx       drag & drop / tap-to-move editing, the "In the box" tray, drag ghost
    Tiles.jsx        picture tile for each terrain (trees, sheep, wheat, bricks, peaks, ...)
  i18n.js            all page text in English and Portuguese (PT-PT); t(key, values)
    Stats.jsx        production per resource and the piece list
    HowItWorks.jsx   the explainer shown on the page
  App.jsx            controls, state, map code, history, link
  main.jsx           mounts the app
test/generate.test.js
test/custom.test.js
```

## Board geometry (`geometry.js`)

Hexes are pointy-topped, size 1 (centre to corner), laid out in rows. Row `j` with `L` hexes puts
hex `i` at `x = (i - (L-1)/2) * √3`, `y = (j - (n-1)/2) * 1.5`. A row given as `[L, shift]` moves
sideways by `shift` half hexes (Seafarers' frame is 7 rows of 6, alternate rows shifted). Everything else comes from those
centres, so any row layout works:

- **neighbours**: hexes whose centres are exactly √3 apart;
- **corners** (intersections): each hex's six corners, merged when two hexes share one; each keeps the list of hexes touching it;
- **coast**: edges that belong to one hex only, sorted by angle round the middle of the board.

## Making a map (`generateMap({ ext56, seafarers, seed, rules })`)

1. **Pick the mode**: `ext56: false` → `MODES.base`, `ext56: true` → `MODES.ext56`. The user says which pieces they own; player count is not asked.
   `seafarers: true` → `MODES.seafarers`, or `MODES.seafarers56` when `ext56` is also true. `pieceSet(mode, rules)` applies options
   that change the pieces, such as the Seafarers gold fields.
2. **Seed the random generator** with `mode + seed`, so a code always rebuilds the same map.
3. **Terrain**: hexes with a set place go first (`fixedPlacements`): desert in the centre if asked, lakes
   at random in the inner area (Fishing on Catan), watering holes (Merchant Trains). The rest are shuffled
   onto the open spots. With *No clumps of 3*, reshuffle until no three same-terrain hexes join up. With
   *Never touches*, a depth-first search places hexes one at a time, each different from its neighbours.
   **Seafarers**: first choose which 19 spots are sea, redrawing until the islands meet the island
   rules (at least N islands, none smaller than M hexes). Then lay the land hexes on the land spots with
   the same terrain rules.
4. **Tokens**: a depth-first search walks the land hexes in random order and tries the remaining token
   values (6 and 8 first). Before a token is laid it checks: red next to red, same number next to same,
   the pip total of each of the hex's corners against the cap, the red share for that resource, and
   (Seafarers) no 6 or 8 on a gold field. Sea and desert hexes get no token.
   On a dead end it steps back. A budget of 4,000 steps stops hopeless searches.
5. **Whole-board check**: rules that can only be judged at the end, mainly *Even out resources*.
   If anything fails, go back to step 3. Typical maps need 1–2 tries; the limit is 4,000.
6. **Harbors**: take the box's harbor kinds, space that many evenly round the coast from a random start
   so no two share a corner, and shuffle the kinds onto them. On Seafarers maps, ports go on random
   edges between land and sea (or the frame), never two on one corner, as the New World rules say.
   **Explorers & Pirates**: only the starting island goes through steps 3–5. Afterwards `fillHiddenSeas`
   shuffles each region's 16 hexes onto its spots, deals the region's tokens to its standard land hexes, and
   gives fish shoals die numbers and spice islands village kinds. Hexes carry `region` (home / north / south).
   **Fishing grounds** (Fishing on Catan) go on coast edges without a harbor, spread evenly, never two on one corner.
7. **Stats**: pips per resource, numbers per resource, richest corner.

If the rules cannot all be met within 4,000 tries, the map with the fewest broken rules is returned
and `violations` lists what it misses; the page shows that as a warning.

## Result shape

```js
{
  mode: 'base' | 'ext56',
  seed, rules, attempts,
  violations: [],                 // empty when every rule holds
  pieces: { terrain, tokens, harbors },             // the pieces this map uses
  hexes: [{ id, row, col, x, y, terrain, token }],   // token null on deserts and sea
  harbors: [{ kind: 'any' | 'forest' | ..., edge: { a, b, hex, mx, my } }],
  fishing: [{ number, edge }],    // Fishing on Catan only
  board,                          // geometry from buildBoard()
  stats: { perResource, gold, islands, totalPips, avgPips, maxCorner, bestCorner },
}
```

## Pips

A token's dots are the number of ways to roll it with two dice out of 36: 2 and 12 → 1, 3 and 11 → 2,
4 and 10 → 3, 5 and 9 → 4, 6 and 8 → 5. All balance rules work in pips.

## Custom maps (`custom.js`)

A custom map is `{ mode, ext56, seafarers, explorers, rules, terrain[], tokens[], harbors[], fishing[], extra }`:
one terrain and one number per board spot (`null` = empty), plus harbor and fishing-ground placements.

- `customFromMap(map)` turns a generated map into a custom one ("Edit this map").
- `blankCustom(c)` empties the board: every piece goes back in the box (Explorers & Pirates keeps its open sea).
- `leftInBox(c)` counts the pieces of the set that are not on the board, so only standard pieces can be used.
- Moves return a new custom map, or `null` if not allowed: `moveHex`, `moveToken` (swap or move),
  `placeTerrain`, `placeToken` (from the box), `removeHex`, `removeToken` (back to the box), `swapHarbors`.
  Numbers can't go on a desert, sea, lake or other no-number hex; moving a hex keeps its number with the spot.
- `evaluateCustom(c)` returns the same shape as `generateMap()` plus `custom: true`, `left` and `empty`.
  It runs the same rule checks and adds `incomplete` while spots are empty. A custom map is never blocked
  by the rules: broken rules are listed as a warning.
- Codes (`encodeCustom` / `decodeCustom`, packing in `pack.js`) pick the shorter of two forms:
  - `C-<board>-<rules>-<seed>~<packed>`: the generated map with that seed and rules, plus the changed spots
    (spot, terrain, number, fish die/spice) and changed harbor kinds. Used when the custom map came from a generated
    one (`c.from = { seed, rules }`) with the same rules and harbor spots. One swap is about 6 characters.
  - `C-<board>-<rules>-<packed>`: the whole board. How many of each terrain and number are on the board (each capped
    by the set), then the order of the pieces as one rank among all orders of those pieces, then fish dice / spice,
    harbor edges (a rank among edge sets), harbor kinds, fishing grounds.
  - `<packed>` is one big number in base 62 (`0-9a-zA-Z`), so these codes are case-sensitive. Leftover digits after
    reading mean a typo, and the code is refused.
  - Short online codes `C-<6 letters/digits>`: `online.js` sends the full code to the Supabase function `save_map`,
    which stores it once (same map, same id) and returns the id; `get_map(id)` gives the full code back. Visitors
    can't read or change the table directly. SQL in `supabase/maps.sql`. Asked for only once editing is done.
  - Older long codes `C-<board>-<rules>-<hexes>.<numbers>.<harbors>.<fishing>` (one letter per spot) still load.

The page keeps an undo list (60 steps), and "My maps" saves named codes in the browser (`localStorage` key `hexmap.saved.v1`).

## Adding an expansion

1. Add a mode in `specs.js` with its `rows`, `terrain`, `tokens` and `harbors` counts. Sea and gold
   are already terrain kinds; `NO_TOKEN` lists hexes that get no number.
2. Options that change the pieces go in `pieceSet()` (see `goldOption`).
3. Add any new rules to `DEFAULT_RULES`, the checks in `placeTokens` / `checkRules`, a letter in `code.js`, and a control in `App.jsx`.
4. Add tests for the piece counts in `test/generate.test.js`.

## Tests

`npm test` checks, for the base board and the extension board, that every map uses exactly the box's hexes, tokens and
harbors, that every land hex has a token, that the default rules hold on 600 seeds, that harbors never
share a corner, that the same seed gives the same map, and that map codes round-trip. For Seafarers it checks 600 maps
(with and without gold): exact pieces, island rules, no 6/8 on gold, 10 ports on land-to-sea edges.
