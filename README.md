# catan-map-gen

A React web app that makes random, balanced board layouts for Catan-compatible games.
It uses only the pieces in the box (base game, or base plus the 5–6 extension), builds full-size boards, and puts a
number token on every land hex (the desert has none, as in the real game).

Unofficial fan tool. Catan is a trademark of its owners.

## What it does today

The board depends on which pieces you own, not on how many people play.
Switch **With 5–6 extension** on to use the big board; leave it off for the base board.

| Pieces | Board rows | Land hexes | Tokens | Harbors |
|---|---|---|---|---|
| Base game | 3-4-5-4-3 | 19: 4 forest, 4 pasture, 4 fields, 3 hills, 3 mountains, 1 desert | 18: 2, 3×2, 4×2, 5×2, 6×2, 8×2, 9×2, 10×2, 11×2, 12 | 9: 4 × 3:1 and one 2:1 per resource |
| With 5–6 extension | 3-4-5-6-5-4-3 | 30: 6/6/6/5/5 and 2 deserts | 28: 2×2, 3–11 ×3 each (no 7), 12×2 | 11: 5 × 3:1, 2 × wool 2:1, one 2:1 for each other resource |
| Seafarers "New World" with 5–6 (guess, see below) | 7 rows of 8, offset | 56 hexes: 23 sea, 7 forest, 7 pasture, 7 fields, 6 hills, 6 mountains (option: 2 sea → 2 gold fields) | 33 of the 38 discs the 5–6 scenarios use (gold option adds 3 and 11) | 11: 5 × 3:1, 2 × wool 2:1, one 2:1 per other resource |
| Seafarers "New World" (6th edition, 3–4 players) | 7 rows of 6, offset | 42 hexes: 19 sea, 5 forest, 5 pasture, 5 fields, 4 hills, 4 mountains (option: 2 sea → 2 gold fields) | 23: 2, 3×3, 4×3, 5×3, 6×2, 8×2, 9×3, 10×3, 11×2, 12 (gold option adds 2 and 12) | 10: 5 × 3:1, one 2:1 per resource |

Piece sets follow the newest (6th edition, 2025) rulebooks. Seafarers counts come from the
"New World" scenario in the 2025 Seafarers rulebook. Two parts are guesses: the frame shape
(the rulebook only shows it as a picture) and which 2 spare discs go with the gold fields.
The Seafarers 5–6 rulebook gives no New World table, so that set is scaled from the 3–4 New World
(about 45% sea) using only pieces from base + 5–6 + Seafarers + Seafarers 5–6.

Expansion toggles:

- **Cities & Knights**: does not change the board. The toggle shows advice only.
- **Traders & Barbarians** (2025): *Fishing on Catan* (deserts become lakes in the inner area, fishing
  grounds on the coast) and *Merchant Trains* (watering holes replace the deserts), on the base or 5–6 board.
  Guesses: fishing ground numbers (4, 5, 6, 8, 9, 10; 5–6 adds 5 and 9), lake numbers 2, 3, 11, 12, and where
  the two 5–6 watering holes go. Rivers, Barbarian Attack and the T&B scenario use set maps, so they aren't generated.
- **Explorers & Pirates (approximate)**: the rulebook builds this board from frame pieces shown only as
  pictures, and no 2025 English rulebook was found online, so this follows the 2020 rulebook text: a starting
  island in the west (15 base hexes + desert, 15 base tokens, balance rules apply), hidden seas to the north
  (green backs) and south (orange backs) of 16 shuffled hexes each (6 standard land, 1 sea, 3 fish shoals,
  3 spice islands, 3 pirate lairs), and the Council of Catan on the east edge. Fish shoals get die numbers 1–6,
  spice islands one of three villages. "Show the hidden seas" reveals them; otherwise they show as face-down tiles.
  Guesses: the island shape, region token values and the exact frame. 3–4 players only.
- **Seafarers**: random "New World" island map; with the 5–6 extension on, the bigger 5–6 version. Gold fields never get a 6 or 8,
  and ports go on any land-to-sea edge with at least one edge between them.

Balance rules the user can turn on or off:

| Rule | Default | What it means |
|---|---|---|
| 6 and 8 never touch | on | No two red tokens on neighbouring hexes |
| Same numbers never touch | on | e.g. two 9s are never neighbours |
| Share 6s and 8s across resources | on | No resource gets more than its share of red tokens (1 each on 3–4, 2 each on 5–6) |
| Even out resources | on | Each resource's average pips per hex is within 0.8 of the board average |
| Desert in the centre | off | Base board only |
| Same terrain | No clumps of 3 | Anywhere / no group of 3+ joined hexes / never touches |
| Most pips on one corner | 12 | Cap on the pips of the three hexes round any intersection |
| Gold fields | off | Seafarers only: swap 2 sea hexes for the 2 gold fields |
| At least this many islands | 3 | Seafarers only |
| Smallest island | 2 hexes | Seafarers only |

## Page features

- Zoom and pan on the map: mouse wheel, pinch, drag, or the + / − / Fit buttons.
- Language switch: English and Português (PT-PT). Text lives in `src/i18n.js`; add a language by adding a block with the same keys.
- Terrain hexes drawn as picture tiles; names can be shown with "Show terrain names".
- Custom maps: "Edit this map" turns any generated map into a custom one. Drag a hex, number or harbor onto another to swap them (or tap one, then tap where it goes); drag pieces off the board to put them back in the box; "Empty the board" starts from scratch with every piece in the "In the box" tray. Only the pieces in your set can be used. Undo, discard and a rule check (shown as a warning, never a block) come with it.
- Right-panel sections (Your pieces, Other expansions, Balance rules, My maps, Load a map) start closed and open or shut by clicking their title; the page remembers which you opened in this browser.
- Cheating mode (in "Load a map and view"): off by default. Turning it on shows production by resource and the "Mark the richest corner" option; with it off, nothing shows under the map.
- My maps: save any map (generated or custom) under a name. Saved maps stay in this browser only (no accounts yet).

## Run it

```bash
npm install
npm run dev      # local dev server
npm test         # engine tests (node:test, no browser needed)
npm run build    # dist/index.html, a single self-contained file
```

## Map codes

Every map has a code such as `B-RSDBT1P12-k3mx9a`: board, rule letters, seed.
The same code always gives the same map: copy it, and paste it into "Load a map" to get the map back.
The code is not put in the page's web address.

| Part | Meaning |
|---|---|
| `B` / `E` / `S` / `X` / `P` | base / with 5–6 extension / Seafarers New World / Seafarers with 5–6 / Explorers & Pirates (older codes starting 3–6 still load) |
| `R` `S` `D` `B` `C` | 6/8 apart, same numbers apart, reds spread, resources even, desert centre |
| `T0` `T1` `T2` | terrain spread setting |
| `P12` | corner pip cap (`P0` = no cap) |
| `F` / `M` | Traders & Barbarians: Fishing on Catan / Merchant Trains |
| `G`, `I23` | Seafarers only: gold fields in; smallest island 2 hexes, at least 3 islands |
| `k3mx9a` | seed |

Custom maps have codes starting `C-`. A map you edited from a generated one is written as that map plus the changes, e.g. `C-B-RSDBT1P12-k3mx9a~kBTqS`. A map built from scratch packs the whole board, about 45–75 characters. These codes are case-sensitive. Older long codes (with dots) still load. See DOCS.md.

On the online site, a finished custom map also gets a short code such as `C-k3mx9a`. The full code is saved once in the Supabase project `catan-map-gen` and the short code looks it up, so anyone can load it. No accounts are needed. Where the server can't be reached (offline, or the claude.ai preview, which blocks outside servers), the page shows the full code instead.

## Putting it online (GitHub Pages)

`.github/workflows/deploy.yml` tests, builds and publishes the site each time you push to `main`. One-time setup in the GitHub repo: **Settings → Pages → Source: GitHub Actions**. The site then lives at `https://<your-user>.github.io/catan-map-gen/`.

The Supabase setup (table and the two functions `save_map` / `get_map`) is in `supabase/maps.sql`. The address and publishable key are in `src/online.js`; that key is meant to be public, and it can only call those two functions. You can override both with `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`.

See [DOCS.md](DOCS.md) for how the generator works inside.
