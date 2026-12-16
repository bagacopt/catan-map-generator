import { useEffect, useMemo, useRef, useState } from 'react';
import { TERRAINS, PIPS } from '../engine/specs.js';
import { TileDefs } from './Tiles.jsx';

const S = 50; // hex size in px (centre to corner)
const SQ3 = Math.sqrt(3);

function hexPoints(cx, cy, size) {
  const pts = [];
  for (let k = 0; k < 6; k++) {
    const a = ((60 * k - 30) * Math.PI) / 180;
    pts.push(`${(cx + size * Math.cos(a)).toFixed(1)},${(cy + size * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

// Sea hexes all round the island, like the frame in the box.
function seaRing(hexes) {
  const k = (x, y) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
  const land = new Set(hexes.map((h) => k(h.x, h.y)));
  const sea = new Map();
  for (const h of hexes) {
    for (let i = 0; i < 6; i++) {
      const a = (60 * i * Math.PI) / 180;
      const x = h.x + SQ3 * Math.cos(a);
      const y = h.y + SQ3 * Math.sin(a);
      const kk = k(x, y);
      if (!land.has(kk)) sea.set(kk, { x, y });
    }
  }
  return [...sea.values()];
}

function Token({ n, x, y }) {
  const red = n === 6 || n === 8;
  const pips = PIPS[n];
  return (
    <g className="token">
      <circle cx={x} cy={y} r={S * 0.36} />
      <text x={x} y={y + 2} className={red ? 'num red' : 'num'} textAnchor="middle" dominantBaseline="middle">
        {n}
      </text>
      {Array.from({ length: pips }, (_, i) => (
        <circle key={i} cx={x + (i - (pips - 1) / 2) * 4.4} cy={y + S * 0.22} r="1.6" className={red ? 'pip red' : 'pip'} />
      ))}
    </g>
  );
}

export default function Board({ map, showBest, showNames, reveal, editing, selected, t: tr }) {
  const { hexes, harbors, board, stats, fishing = [] } = map;
  const sea = useMemo(() => seaRing(hexes), [hexes]);
  const xs = sea.map((h) => h.x);
  const ys = sea.map((h) => h.y);
  const pad = 1.05;
  const minX = (Math.min(...xs) - pad) * S;
  const maxX = (Math.max(...xs) + pad) * S;
  const minY = (Math.min(...ys) - 1.1) * S;
  const maxY = (Math.max(...ys) + 1.1) * S;
  const best = showBest && stats.bestCorner != null ? board.vertices[stats.bestCorner] : null;
  const zoom = useZoom({ x: minX, y: minY, w: maxX - minX, h: maxY - minY }, editing);
  const isSel = (type, id) => selected && selected.type === type && selected.id === id;
  const v = zoom.view;

  return (
    <div className="boardwrap">
    <svg
      ref={zoom.ref}
      className={`board${zoom.k > 1 ? ' zoomed' : ''}${editing ? ' editing' : ''}`}
      viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`}
      role="img"
      aria-label={tr('boardLabel')}
    >
      <TileDefs />
      {sea.map((h, i) => (
        <polygon key={`s${i}`} className={map.mode.startsWith('seafarers') ? 'sea frame' : 'sea'} points={hexPoints(h.x * S, h.y * S, S * 0.985)} />
      ))}
      {hexes.map((h) => {
        const x = h.x * S;
        const y = h.y * S;
        const hidden = !reveal && !editing && (h.region === 'north' || h.region === 'south');
        const tile = hidden ? (h.region === 'north' ? 'fogNorth' : 'fogSouth') : h.terrain;
        const name = hidden ? tr('hiddenSea') : h.terrain ? tr('t.' + h.terrain) : '';
        return (
          <g key={h.id} className={`hex ${tile ?? 'empty'}${isSel('hex', h.id) ? ' sel' : ''}`} data-hex={h.id}>
            <title>{tile == null ? tr('emptySpot') : !hidden && h.token != null ? `${name} ${h.token}` : name}</title>
            {tile == null ? (
              <polygon className="emptyspot" points={hexPoints(x, y, S * 0.9)} />
            ) : (
              <use href={`#tile-${tile}`} x={x} y={y} />
            )}
            {isSel('hex', h.id) && <polygon className="selring" points={hexPoints(x, y, S * 0.9)} />}
            {!hidden && h.token != null && (
              <g data-token={h.id} className={isSel('token', h.id) ? 'tokwrap sel' : 'tokwrap'}>
                <Token n={h.token} x={x} y={y} />
              </g>
            )}
            {!hidden && h.fish != null && (
              <g className="die">
                <rect x={x - 11} y={y - 11} width="22" height="22" rx="4" />
                <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle">{h.fish}</text>
              </g>
            )}
            {!hidden && h.spice && (
              <text x={x} y={y + 4} textAnchor="middle" className="spicekind">{tr('spice.' + h.spice)}</text>
            )}
            {showNames && !hidden && h.terrain && h.terrain !== 'sea' && (
              <text x={x} y={y + S * 0.74} textAnchor="middle" className="tlabel">
                {name}
              </text>
            )}
          </g>
        );
      })}
      {harbors.map((hb, i) => {
        const h = board.hexes[hb.edge.hex];
        const va = board.vertices[hb.edge.a];
        const vb = board.vertices[hb.edge.b];
        const dx = hb.edge.mx - h.x;
        const dy = hb.edge.my - h.y;
        const len = Math.hypot(dx, dy);
        const px = (hb.edge.mx + (dx / len) * 0.62) * S;
        const py = (hb.edge.my + (dy / len) * 0.62) * S;
        const t = hb.kind === 'any' ? null : TERRAINS[hb.kind];
        return (
          <g
            key={`h${i}`}
            data-harbor={i}
            className={`${['forest', 'hills', 'mountains'].includes(hb.kind) ? 'harbor dark' : 'harbor'}${isSel('harbor', i) ? ' sel' : ''}`}
          >
            <line x1={va.x * S} y1={va.y * S} x2={px} y2={py} />
            <line x1={vb.x * S} y1={vb.y * S} x2={px} y2={py} />
            <circle cx={px} cy={py} r={S * 0.34} fill={t ? t.color : '#fbf6e9'} />
            <text x={px} y={py - (t ? 4 : 0)} textAnchor="middle" dominantBaseline="middle" className="hratio">
              {t ? '2:1' : '3:1'}
            </text>
            {t && (
              <text x={px} y={py + 8} textAnchor="middle" dominantBaseline="middle" className="hres">
                {tr('r.' + hb.kind)}
              </text>
            )}
          </g>
        );
      })}
      {fishing.map((g, i) => {
        const h = board.hexes[g.edge.hex];
        const dx = g.edge.mx - h.x;
        const dy = g.edge.my - h.y;
        const len = Math.hypot(dx, dy);
        const px = (g.edge.mx + (dx / len) * 0.55) * S;
        const py = (g.edge.my + (dy / len) * 0.55) * S;
        return (
          <g key={`f${i}`} className="fishing">
            <title>{tr('fishingGround', { n: g.number })}</title>
            <path d={`M${px - 14} ${py} q14 -16 28 0 q-14 16 -28 0z`} />
            <text x={px} y={py + 1} textAnchor="middle" dominantBaseline="middle">
              {g.number}
            </text>
          </g>
        );
      })}
      {hexes
        .filter((h) => h.terrain === 'lake')
        .map((h) => (
          <g key={`l${h.id}`} className="lakenums">
            {[2, 3, 11, 12].map((n, i) => (
              <text key={n} x={h.x * S + (i % 2 ? 16 : -16)} y={h.y * S + (i < 2 ? -6 : 14)} textAnchor="middle">
                {n}
              </text>
            ))}
          </g>
        ))}
      {best && (
        <g className="best">
          <circle cx={best.x * S} cy={best.y * S} r="9" />
          <text x={best.x * S} y={best.y * S + 1} textAnchor="middle" dominantBaseline="middle">
            {stats.maxCorner}
          </text>
        </g>
      )}
    </svg>
      <div className="zoombar">
        <button onClick={() => zoom.by(1.5)} aria-label={tr('zoomIn')} title={tr('zoomIn')}>+</button>
        <button onClick={() => zoom.by(1 / 1.5)} aria-label={tr('zoomOut')} title={tr('zoomOut')} disabled={zoom.k <= 1}>−</button>
        <button onClick={zoom.reset} title={tr('zoomReset')} disabled={zoom.k <= 1}>{tr('zoomFit')}</button>
      </div>
    </div>
  );
}

// Zoom and pan inside the board: mouse wheel or pinch to zoom, drag to move,
// buttons for both. The view never leaves the board.
const MAX_ZOOM = 5;
function useZoom(base, editing) {
  const ref = useRef(null);
  const editRef = useRef(editing);
  editRef.current = editing;
  const [z, setZ] = useState({ k: 1, cx: 0.5, cy: 0.5 }); // centre as a fraction of the board
  const key = `${base.x}|${base.y}|${base.w}|${base.h}`;
  useEffect(() => setZ({ k: 1, cx: 0.5, cy: 0.5 }), [key]);

  const clamp = ({ k, cx, cy }) => {
    k = Math.min(MAX_ZOOM, Math.max(1, k));
    const half = 0.5 / k;
    return { k, cx: Math.min(1 - half, Math.max(half, cx)), cy: Math.min(1 - half, Math.max(half, cy)) };
  };
  const view = {
    w: base.w / z.k,
    h: base.h / z.k,
    x: base.x + (z.cx - 0.5 / z.k) * base.w,
    y: base.y + (z.cy - 0.5 / z.k) * base.h,
  };

  // Board fraction under a screen point.
  const frac = (clientX, clientY) => {
    const r = ref.current.getBoundingClientRect();
    const fx = (clientX - r.left) / r.width;
    const fy = (clientY - r.top) / r.height;
    return { fx, fy };
  };
  // Zoom by factor f keeping the point (fx, fy) of the screen still.
  const zoomAt = (f, fx = 0.5, fy = 0.5) =>
    setZ((p) => {
      const k = Math.min(MAX_ZOOM, Math.max(1, p.k * f));
      const px = p.cx - 0.5 / p.k + fx / p.k; // board fraction under the point
      const py = p.cy - 0.5 / p.k + fy / p.k;
      return clamp({ k, cx: px - fx / k + 0.5 / k, cy: py - fy / k + 0.5 / k });
    });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      const { fx, fy } = frac(e.clientX, e.clientY);
      zoomAt(Math.exp(-e.deltaY * 0.0015), fx, fy);
    };
    const pts = new Map();
    let last = null;
    const onDown = (e) => {
      // While editing, pieces are dragged, not the board.
      if (editRef.current && e.target.closest('[data-hex],[data-harbor]')) return;
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      last = null;
    };
    const onMove = (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = el.getBoundingClientRect();
      if (pts.size === 1) {
        const dx = (e.clientX - prev.x) / r.width;
        const dy = (e.clientY - prev.y) / r.height;
        setZ((p) => clamp({ ...p, cx: p.cx - dx / p.k, cy: p.cy - dy / p.k }));
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const { fx, fy } = frac((a.x + b.x) / 2, (a.y + b.y) / 2);
        if (last) zoomAt(d / last, fx, fy);
        last = d;
      }
    };
    const onUp = (e) => {
      pts.delete(e.pointerId);
      last = null;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return { ref, view, k: z.k, by: (f) => zoomAt(f), reset: () => setZ({ k: 1, cx: 0.5, cy: 0.5 }) };
}
