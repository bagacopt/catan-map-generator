import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, DEFAULT_RULES } from '../src/engine/generate.js';
import { MODES, PIPS, countOf, pieceSet } from '../src/engine/specs.js';
import { islands } from '../src/engine/generate.js';
import { encodeMap, decodeMap } from '../src/engine/code.js';

const isRed = (n) => n === 6 || n === 8;
const sorted = (a) => [...a].sort((x, y) => x - y);

for (const ext56 of [false, true]) {
  const mode = ext56 ? MODES.ext56 : MODES.base;
  const name = ext56 ? 'with 5–6 extension' : 'base game';

  test(`${name}: uses exactly the pieces in the box`, () => {
    for (let s = 0; s < 50; s++) {
      const map = generateMap({ ext56, seed: `p${s}` });
      assert.equal(map.hexes.length, countOf(mode.terrain));
      const t = {};
      map.hexes.forEach((h) => (t[h.terrain] = (t[h.terrain] || 0) + 1));
      assert.deepEqual(t, { ...mode.terrain });
      const tokens = map.hexes.filter((h) => h.terrain !== 'desert').map((h) => h.token);
      assert.deepEqual(sorted(tokens), sorted(mode.tokens), 'every land hex has a token, all tokens used');
      assert.ok(map.hexes.filter((h) => h.terrain === 'desert').every((h) => h.token == null));
      const hk = {};
      map.harbors.forEach((h) => (hk[h.kind] = (hk[h.kind] || 0) + 1));
      assert.deepEqual(hk, { ...mode.harbors });
    }
  });

  test(`${name}: default rules hold on 600 maps`, () => {
    for (let s = 0; s < 600; s++) {
      const map = generateMap({ ext56, seed: `r${s}` });
      assert.deepEqual(map.violations, [], `seed r${s}`);
      const { board } = map;
      for (const h of map.hexes) {
        for (const n of board.neighbors[h.id]) {
          const o = map.hexes[n];
          assert.ok(!(isRed(h.token) && isRed(o.token)), '6/8 touch');
          if (h.token != null) assert.notEqual(h.token, o.token, 'same numbers touch');
        }
      }
      assert.ok(map.stats.maxCorner <= DEFAULT_RULES.maxCornerPips);
      // Harbors never share a corner.
      const used = new Set();
      for (const hb of map.harbors) {
        assert.ok(!used.has(hb.edge.a) && !used.has(hb.edge.b));
        used.add(hb.edge.a);
        used.add(hb.edge.b);
      }
    }
  });
}

test('board shapes', () => {
  const b = generateMap({ ext56: false, seed: 'x' }).board;
  assert.equal(b.coast.length, 30);
  const e = generateMap({ ext56: true, seed: 'x' }).board;
  assert.equal(e.hexes.length, 30);
});

test('same code gives the same map', () => {
  const a = generateMap({ ext56: true, seed: 'abc123' });
  const b = generateMap({ ext56: true, seed: 'abc123' });
  assert.deepEqual(a.hexes.map((h) => [h.terrain, h.token]), b.hexes.map((h) => [h.terrain, h.token]));
  assert.deepEqual(a.harbors.map((h) => h.kind), b.harbors.map((h) => h.kind));
});

test('strict rules: desert in centre and no touching terrain', () => {
  for (let s = 0; s < 50; s++) {
    const map = generateMap({ ext56: false, seed: `c${s}`, rules: { desertCenter: true, terrainSpread: 2 } });
    assert.deepEqual(map.violations, []);
    assert.equal(map.hexes[9].terrain, 'desert');
  }
});

test('map codes round-trip', () => {
  const opts = { ext56: true, seafarers: false, explorers: false, seed: 'k3mx9a', rules: { ...DEFAULT_RULES, desertCenter: false, terrainSpread: 2, maxCornerPips: 11 } };
  assert.deepEqual(decodeMap(encodeMap(opts)), opts);
  const sea = { ext56: false, seafarers: true, explorers: false, seed: 'w4ve', rules: { ...DEFAULT_RULES, gold: true, minIsland: 3, minIslands: 4 } };
  const code = encodeMap(sea);
  assert.match(code, /^S-.*G.*I34-w4ve$/);
  assert.deepEqual(decodeMap(code), sea);
  const sea56 = { ...sea, ext56: true };
  assert.match(encodeMap(sea56), /^X-/);
  assert.deepEqual(decodeMap(encodeMap(sea56)), sea56);
  assert.equal(decodeMap('nonsense'), null);
  assert.equal(decodeMap('B-RST1P12-abc').ext56, false);
  assert.equal(decodeMap('6-RST1P12-abc').ext56, true, 'old player-count codes still load');
});

test('pip table matches dice odds', () => {
  for (const [n, p] of Object.entries(PIPS)) assert.equal(p, 6 - Math.abs(7 - Number(n)));
});

for (const [ext56, mode] of [[false, MODES.seafarers], [true, MODES.seafarers56]])
test(`Seafarers New World${ext56 ? ' with 5–6' : ''}: pieces, islands, gold and ports`, () => {
  const size = mode.rows.reduce((a, [n]) => a + n, 0);
  const ports = Object.values(mode.harbors).reduce((a, b) => a + b, 0);
  for (const gold of [false, true]) {
    const set = pieceSet(mode, { gold });
    assert.equal(Object.values(set.terrain).reduce((a, b) => a + b, 0), size, 'pieces fill the frame');
    for (let s = 0; s < 300; s++) {
      const map = generateMap({ ext56, seafarers: true, seed: `sea${s}`, rules: { gold } });
      assert.deepEqual(map.violations, [], `seed sea${s}`);
      assert.equal(map.hexes.length, size);
      const t = {};
      map.hexes.forEach((h) => (t[h.terrain] = (t[h.terrain] || 0) + 1));
      assert.deepEqual(t, set.terrain);
      const tokens = map.hexes.filter((h) => h.terrain !== 'sea').map((h) => h.token);
      assert.deepEqual(sorted(tokens), sorted(set.tokens), 'every land hex has a token');
      assert.ok(map.hexes.filter((h) => h.terrain === 'sea').every((h) => h.token == null));
      assert.ok(map.hexes.filter((h) => h.terrain === 'gold').every((h) => !isRed(h.token)), 'no 6/8 on gold');
      const groups = islands(map.board, map.hexes.map((h) => h.terrain));
      assert.ok(groups.length >= DEFAULT_RULES.minIslands);
      assert.ok(groups.every((g) => g.length >= DEFAULT_RULES.minIsland));
      assert.equal(map.harbors.length, ports);
      const used = new Set();
      for (const hb of map.harbors) {
        const sides = hb.edge.hexes.map((h) => map.hexes[h].terrain);
        assert.equal(sides.filter((x) => x !== 'sea').length, 1, 'port sits between land and sea');
        assert.ok(!used.has(hb.edge.a) && !used.has(hb.edge.b), 'ports never share a corner');
        used.add(hb.edge.a);
        used.add(hb.edge.b);
      }
    }
  }
});

for (const ext56 of [false, true])
  test(`Traders & Barbarians variants${ext56 ? ' with 5–6' : ''}`, () => {
    const mode = ext56 ? MODES.ext56 : MODES.base;
    for (let s = 0; s < 200; s++) {
      // Fishing on Catan: deserts become lakes in the inner area; fishing grounds on the coast.
      const f = generateMap({ ext56, seed: `f${s}`, rules: { tb: 1 } });
      assert.deepEqual(f.violations, []);
      const lakes = f.hexes.filter((h) => h.terrain === 'lake');
      assert.equal(lakes.length, mode.terrain.desert);
      assert.ok(lakes.every((h) => f.board.neighbors[h.id].length === 6 && h.token == null), 'lakes inland, no token');
      assert.equal(f.hexes.filter((h) => h.terrain === 'desert').length, 0);
      assert.equal(f.fishing.length, ext56 ? 8 : 6);
      const harborEdges = new Set(f.harbors.map((h) => `${h.edge.a}-${h.edge.b}`));
      assert.ok(f.fishing.every((g) => !harborEdges.has(`${g.edge.a}-${g.edge.b}`)), 'not on a harbor');
      assert.deepEqual(
        sorted(f.hexes.filter((h) => h.token != null).map((h) => h.token)),
        sorted(mode.tokens),
      );
      // Merchant Trains: watering holes replace the deserts.
      const m = generateMap({ ext56, seed: `m${s}`, rules: { tb: 2 } });
      assert.deepEqual(m.violations, []);
      assert.equal(m.hexes.filter((h) => h.terrain === 'water').length, mode.terrain.desert);
      assert.equal(m.hexes.filter((h) => h.terrain === 'desert').length, 0);
      if (!ext56) assert.equal(m.hexes[9].terrain, 'water', 'watering hole in the centre');
    }
    const code = encodeMap({ ext56, seafarers: false, seed: 'abc', rules: { ...DEFAULT_RULES, tb: 1 } });
    assert.match(code, /F/);
    assert.equal(decodeMap(code).rules.tb, 1);
  });

test('Explorers & Pirates (approximate): starting island and hidden seas', () => {
  const mode = MODES.explorers;
  for (let s = 0; s < 200; s++) {
    const map = generateMap({ explorers: true, seed: `ep${s}` });
    assert.deepEqual(map.violations, [], `seed ep${s}`);
    const home = map.hexes.filter((h) => h.region === 'home');
    assert.equal(home.length, mode.home.length);
    const t = {};
    home.forEach((h) => (t[h.terrain] = (t[h.terrain] || 0) + 1));
    assert.deepEqual(t, { ...mode.terrain });
    assert.deepEqual(sorted(home.filter((h) => h.token != null).map((h) => h.token)), sorted(mode.tokens));
    for (const [name, reg] of Object.entries(mode.regions)) {
      const hx = map.hexes.filter((h) => h.region === name);
      assert.equal(hx.length, reg.hexes.length);
      assert.deepEqual(sorted(hx.filter((h) => h.token != null).map((h) => h.token)), sorted(reg.tokens));
    }
    assert.deepEqual(sorted(map.hexes.filter((h) => h.terrain === 'fish').map((h) => h.fish)), [1, 2, 3, 4, 5, 6]);
    assert.equal(map.hexes.filter((h) => h.terrain === 'spice').length, 6);
    assert.equal(map.hexes.filter((h) => h.terrain === 'council').length, 1);
  }
  const code = encodeMap({ explorers: true, seed: 'x1', rules: DEFAULT_RULES });
  assert.match(code, /^P-/);
  assert.equal(decodeMap(code).explorers, true);
});
