// Board geometry for pointy-top hexes laid out in rows.
// Hex size is 1 (centre to corner). Everything else is derived from the
// centres, so any row layout works, including future Seafarers frames.

const SQ3 = Math.sqrt(3);
const key = (x, y) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

// rows: hexes per row, top to bottom. Rows are centred, which gives the
// hexagon-shaped boards. A row may also be [length, shift], where shift
// moves it sideways by that many half hexes (used for Seafarers' wide frame).
export function buildBoard(rows) {
  const hexes = [];
  const n = rows.length;
  rows.forEach((row, j) => {
    const [len, shift] = Array.isArray(row) ? row : [row, 0];
    for (let i = 0; i < len; i++) {
      hexes.push({
        id: hexes.length,
        row: j,
        col: i,
        x: (i - (len - 1) / 2 + shift / 2) * SQ3,
        y: (j - (n - 1) / 2) * 1.5,
      });
    }
  });
  // Centre the whole board on (0, 0).
  const cx = (Math.min(...hexes.map((h) => h.x)) + Math.max(...hexes.map((h) => h.x))) / 2;
  hexes.forEach((h) => (h.x -= cx));

  // Neighbours: centres exactly one hex width apart.
  const neighbors = hexes.map(() => []);
  for (const a of hexes) {
    for (const b of hexes) {
      if (a.id < b.id && Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - SQ3) < 1e-6) {
        neighbors[a.id].push(b.id);
        neighbors[b.id].push(a.id);
      }
    }
  }

  // Corners (intersections where settlements go) and the hexes touching each.
  const vertexMap = new Map();
  const hexCorners = hexes.map((h) => {
    const ids = [];
    for (let k = 0; k < 6; k++) {
      const ang = ((60 * k - 30) * Math.PI) / 180;
      const x = h.x + Math.cos(ang);
      const y = h.y + Math.sin(ang);
      const kk = key(x, y);
      if (!vertexMap.has(kk)) vertexMap.set(kk, { id: vertexMap.size, x, y, hexes: [] });
      const v = vertexMap.get(kk);
      v.hexes.push(h.id);
      ids.push(v.id);
    }
    return ids;
  });
  const vertices = [...vertexMap.values()];

  // Edges; an edge with one hex is on the coast.
  const edgeMap = new Map();
  hexCorners.forEach((ids, h) => {
    for (let k = 0; k < 6; k++) {
      const a = ids[k];
      const b = ids[(k + 1) % 6];
      const ek = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (!edgeMap.has(ek)) edgeMap.set(ek, { a: Math.min(a, b), b: Math.max(a, b), hexes: [] });
      edgeMap.get(ek).hexes.push(h);
    }
  });
  const edges = [...edgeMap.values()].map((e) => {
    const va = vertices[e.a];
    const vb = vertices[e.b];
    const mx = (va.x + vb.x) / 2;
    const my = (va.y + vb.y) / 2;
    return { ...e, mx, my, angle: Math.atan2(my, mx) };
  });
  const coast = edges
    .filter((e) => e.hexes.length === 1)
    .map((e) => ({ ...e, hex: e.hexes[0] }))
    .sort((p, q) => p.angle - q.angle);

  return { rows, hexes, neighbors, vertices, hexCorners, edges, coast };
}
