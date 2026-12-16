import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../src/engine/generate.js';
import {
  customFromMap, blankCustom, evaluateCustom, leftInBox, moveHex, moveToken,
  placeTerrain, placeToken, removeHex, swapHarbors, encodeCustom, decodeCustom,
} from '../src/engine/custom.js';

const boards = [
  ['base', {}],
  ['5–6', { ext56: true }],
  ['Seafarers', { seafarers: true, rules: { gold: true } }],
  ['Seafarers 5–6', { ext56: true, seafarers: true }],
  ['Fishing on Catan', { rules: { tb: 1 } }],
  ['Explorers & Pirates', { explorers: true }],
];

for (const [name, opts] of boards) {
  test(`custom ${name}: a generated map edits, checks and round-trips`, () => {
    const map = generateMap({ seed: 'edit1', ...opts });
    const c = customFromMap(map);
    const e = evaluateCustom(c);
    assert.deepEqual(e.violations, map.violations, 'same verdict as the generator');
    assert.deepEqual(e.hexes.map((h) => [h.terrain, h.token ?? null]), map.hexes.map((h) => [h.terrain, h.token ?? null]));
    assert.deepEqual(leftInBox(c).tokens, [], 'nothing left in the box');
    // Code round trip.
    const back = decodeCustom(encodeCustom(c));
    assert.ok(back, 'code decodes');
    assert.deepEqual(back.terrain, c.terrain);
    assert.deepEqual(back.tokens, c.tokens);
    const sorted = (l) => [...l].sort((a, b) => a.edge - b.edge);
    assert.deepEqual(sorted(back.harbors), sorted(c.harbors));
    assert.deepEqual(back.fishing, c.fishing);
  });
}

test('moving hexes and numbers', () => {
  const map = generateMap({ seed: 'edit2' });
  const c = customFromMap(map);
  const land = c.terrain.map((t, i) => (t !== 'desert' ? i : -1)).filter((i) => i >= 0);
  const desert = c.terrain.indexOf('desert');
  const [a, b] = land;
  const m = moveHex(c, a, b);
  assert.equal(m.terrain[a], c.terrain[b]);
  assert.equal(m.tokens[a], c.tokens[b], 'the number moves with the hex');
  const t = moveToken(c, a, b);
  assert.equal(t.terrain[a], c.terrain[a], 'hexes stay');
  assert.equal(t.tokens[a], c.tokens[b]);
  assert.equal(moveToken(c, a, desert), null, 'no number on the desert');
  assert.equal(swapHarbors(c, 0, 1).harbors[0].kind, c.harbors[1].kind);
});

test('blank board: fill it from the box', () => {
  const map = generateMap({ seed: 'edit3' });
  let c = blankCustom(customFromMap(map));
  let e = evaluateCustom(c);
  assert.ok(e.violations.includes('incomplete'));
  assert.equal(e.empty, 19);
  assert.equal(leftInBox(c).terrain.forest, 4);
  assert.equal(leftInBox(c).tokens.length, 18);
  // Put back exactly what the generated map had.
  map.hexes.forEach((h) => {
    c = placeTerrain(c, h.id, h.terrain);
    if (h.token != null) c = placeToken(c, h.id, h.token);
  });
  e = evaluateCustom(c);
  assert.deepEqual(e.violations, []);
  assert.deepEqual(leftInBox(c), { terrain: {}, tokens: [] });
  // No more pieces than the box holds.
  const forest = c.terrain.indexOf('forest');
  assert.equal(placeTerrain(removeHex(c, c.terrain.indexOf('pasture')), forest, 'forest'), null);
});

test('rule check catches a bad edit', () => {
  const map = generateMap({ seed: 'edit4' });
  let c = customFromMap(map);
  const reds = c.tokens.map((n, i) => (n === 6 || n === 8 ? i : -1)).filter((i) => i >= 0);
  const board = map.board;
  // Put a red number next to another red one.
  const target = board.neighbors[reds[0]].find((n) => c.tokens[n] != null && c.tokens[n] !== 6 && c.tokens[n] !== 8);
  c = moveToken(c, reds[1], target);
  assert.ok(evaluateCustom(c).violations.includes('redTouch'));
});

test('short codes: full board and "map plus changes" both round-trip and stay short', () => {
  const sorted = (l) => [...l].sort((a, b) => a.edge - b.edge);
  const same = (a, b) => {
    assert.deepEqual(a.terrain, b.terrain);
    assert.deepEqual(a.tokens, b.tokens);
    assert.deepEqual((a.extra || []).map((x) => x ?? null), (b.extra || []).map((x) => x ?? null));
    assert.deepEqual(sorted(a.harbors), sorted(b.harbors));
    assert.deepEqual(sorted(a.fishing || []), sorted(b.fishing || []));
  };
  for (const [name, opts] of boards) {
    const map = generateMap({ seed: 'short1', ...opts });
    const c = customFromMap(map);
    // One swap: written as the generated map plus one change.
    const land = c.terrain.map((t, i) => (t && t !== 'sea' && t !== 'desert' && t !== c.terrain[0] ? i : -1)).filter((i) => i >= 0);
    const m = moveHex(c, land[0], land[1]) || c;
    const code = encodeCustom(m);
    assert.ok(code.includes('~'), `${name}: uses the changes form`);
    assert.ok(code.length < 45, `${name}: short code ${code}`);
    same(decodeCustom(code), m);
    // A board with no history: the whole board packed.
    const { from, ...plain } = m;
    const full = encodeCustom(plain);
    assert.ok(!full.includes('.') && !full.includes('~'), `${name}: packed form ${full}`);
    same(decodeCustom(full), m);
    // Half-filled board.
    const blank = blankCustom(plain);
    const half = { ...blank, terrain: blank.terrain.map((t, i) => (i % 2 ? t : m.terrain[i])) };
    same(decodeCustom(encodeCustom(half)), half);
    // The old long codes still load.
    assert.ok(decodeCustom('C-B-RSDBT1P12-_________f_________.0000000002000000000.0xm0ja04a0ep0ua19f1xh1va1sc.'));
  }
});

test('a typo in a short code is refused, not read as another map', () => {
  const c = customFromMap(generateMap({ seed: 'typo' }));
  const { from, ...plain } = c;
  const code = encodeCustom(plain);
  assert.equal(decodeCustom(code + 'zz'), null);
});
