// Picture tiles for each terrain, drawn like the printed hexes of the board game:
// the whole hex is the landscape, with a clear middle for the number token.
// Each tile is drawn once in <defs> around (0, 0) and placed with <use>.

const R = 48.5; // drawn hex radius (board hex size is 50)
const hex = (r) =>
  Array.from({ length: 6 }, (_, k) => {
    const a = ((60 * k - 30) * Math.PI) / 180;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

// Spots round the edge of a hex, clear of the token in the middle.
const RING = [
  [-24, -30], [0, -36], [24, -30], [-34, -10], [34, -10], [-34, 12], [34, 12],
  [-24, 30], [0, 36], [24, 30], [-14, -20], [14, -20], [-12, 24], [12, 24],
];

const Tree = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x="-1.5" y="5" width="3" height="5" fill="#5a3a1c" />
    <path d="M0 -12 L8 2 L4 2 L9 8 L-9 8 L-4 2 L-8 2Z" fill="#1d4a24" />
    <path d="M0 -12 L8 2 L4 2 L9 8 L0 8Z" fill="#163b1c" />
  </g>
);

const Sheep = ({ x, y, flip }) => (
  <g transform={`translate(${x},${y}) scale(${flip ? -1 : 1},1)`}>
    <rect x="-4" y="3" width="1.6" height="4" fill="#3b3b3b" />
    <rect x="2" y="3" width="1.6" height="4" fill="#3b3b3b" />
    <ellipse cx="0" cy="0" rx="7" ry="5" fill="#fbfbf5" stroke="#cfcfc3" strokeWidth=".8" />
    <ellipse cx="7" cy="-2" rx="2.8" ry="2.3" fill="#3b3b3b" />
  </g>
);

const Wheat = ({ x, y }) => (
  <g transform={`translate(${x},${y})`} stroke="#a8740f" strokeWidth="1.2" fill="#c98f1a">
    <path d="M0 8 V-6" fill="none" />
    <ellipse cx="0" cy="-7" rx="1.8" ry="3.5" />
    <ellipse cx="-2.6" cy="-2" rx="1.4" ry="2.6" transform="rotate(-25 -2.6 -2)" />
    <ellipse cx="2.6" cy="-2" rx="1.4" ry="2.6" transform="rotate(25 2.6 -2)" />
  </g>
);

const Bricks = ({ x, y }) => (
  <g transform={`translate(${x},${y})`} fill="#9b3a1c" stroke="#7a2c14" strokeWidth=".7">
    <rect x="-9" y="0" width="8" height="4.5" />
    <rect x="1" y="0" width="8" height="4.5" />
    <rect x="-4" y="-5" width="8" height="4.5" />
  </g>
);

const Peak = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <path d="M-13 9 L0 -12 L13 9Z" fill="#6f747c" />
    <path d="M0 -12 L13 9 L3 9Z" fill="#555a61" />
    <path d="M0 -12 L-4.5 -4.5 L-1.5 -6 L1 -3.5 L4 -5.5Z" fill="#f4f6f8" />
  </g>
);

const Nugget = ({ x, y }) => (
  <g transform={`translate(${x},${y})`}>
    <path d="M-4 1 L-2 -3 L3 -3 L5 1 L1 4Z" fill="#f2c230" stroke="#9a6b00" strokeWidth=".8" />
    <path d="M-2 -3 L0 -1 L3 -3" stroke="#fff3b0" strokeWidth=".8" fill="none" />
  </g>
);

function TileArt({ id }) {
  switch (id) {
    case 'forest':
      return (
        <>
          <polygon points={hex(R)} fill="#3e7a3c" />
          {RING.map(([x, y], i) => (
            <Tree key={i} x={x} y={y} s={i % 3 === 0 ? 1.15 : 0.95} />
          ))}
        </>
      );
    case 'pasture':
      return (
        <>
          <polygon points={hex(R)} fill="#9fd25d" />
          {RING.filter((_, i) => i % 2).map(([x, y], i) => (
            <path key={i} d={`M${x - 4} ${y + 3} l2 -5 l2 5 l2 -5 l2 5`} stroke="#6fa83a" strokeWidth="1.3" fill="none" />
          ))}
          <Sheep x={-22} y={-26} />
          <Sheep x={25} y={-14} flip />
          <Sheep x={-26} y={18} />
          <Sheep x={18} y={30} flip />
          <path d="M-42 -2 H-30 M30 0 H42" stroke="#c9a46a" strokeWidth="2" />
        </>
      );
    case 'fields':
      return (
        <>
          <polygon points={hex(R)} fill="#ecc94b" />
          {[-36, -24, -12, 12, 24, 36].map((y) => (
            <path key={y} d={`M-44 ${y} H44`} stroke="#d4a62a" strokeWidth="3" />
          ))}
          {RING.slice(0, 10).map(([x, y], i) => (
            <Wheat key={i} x={x} y={y} />
          ))}
        </>
      );
    case 'hills':
      return (
        <>
          <polygon points={hex(R)} fill="#cf6b3e" />
          <path d="M-44 -18 Q-20 -30 0 -22 T44 -20" stroke="#b5532a" strokeWidth="3" fill="none" />
          <path d="M-44 22 Q-20 12 0 20 T44 18" stroke="#b5532a" strokeWidth="3" fill="none" />
          {[[-22, -32], [22, -30], [-32, 4], [32, 2], [-18, 34], [20, 34]].map(([x, y], i) => (
            <Bricks key={i} x={x} y={y} />
          ))}
        </>
      );
    case 'mountains':
      return (
        <>
          <polygon points={hex(R)} fill="#a3a8af" />
          <Peak x={-18} y={-26} s={1.2} />
          <Peak x={14} y={-30} />
          <Peak x={-32} y={6} s={0.9} />
          <Peak x={32} y={2} s={1.05} />
          <Peak x={-14} y={32} />
          <Peak x={18} y={30} s={1.15} />
        </>
      );
    case 'desert':
      return (
        <>
          <polygon points={hex(R)} fill="#ead59d" />
          {[-28, -10, 12, 30].map((y, i) => (
            <path key={y} d={`M${-40 + i * 4} ${y} q14 -8 28 0 t28 0`} stroke="#d0b46c" strokeWidth="2.5" fill="none" />
          ))}
          <g transform="translate(24,-26)" fill="#5f8f3a">
            <rect x="-2" y="-8" width="4" height="16" rx="2" />
            <rect x="-7" y="-3" width="3" height="7" rx="1.5" />
            <rect x="4" y="-6" width="3" height="6" rx="1.5" />
          </g>
          <circle cx="-24" cy="26" r="3" fill="#bfa15a" />
        </>
      );
    case 'gold':
      return (
        <>
          <polygon points={hex(R)} fill="#8a6b34" />
          <path d="M-30 -42 Q-6 -20 -28 0 T-8 44" stroke="#4fa3d6" strokeWidth="9" fill="none" />
          <path d="M30 -42 Q8 -18 28 4 T10 44" stroke="#4fa3d6" strokeWidth="7" fill="none" />
          {[[-30, -18], [-20, 14], [-28, 34], [26, -22], [32, 18], [16, 34], [-10, -34], [8, -36]].map(([x, y], i) => (
            <Nugget key={i} x={x} y={y} />
          ))}
        </>
      );
    case 'lake':
      return (
        <>
          <polygon points={hex(R)} fill="#8fcf6a" />
          <ellipse cx="0" cy="2" rx="38" ry="34" fill="#4aa9d4" stroke="#e8f4f8" strokeWidth="2" />
          {[[-22, -14], [20, 16], [-16, 22]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y} q5 -6 10 0 q-5 6 -10 0 l-4 -3 v6z`} fill="#1f6f99" />
          ))}
          <path d="M-36 30 l4 -10 M-30 34 l3 -9 M32 -28 l4 -9" stroke="#3f7a3c" strokeWidth="2" />
        </>
      );
    case 'water':
      return (
        <>
          <polygon points={hex(R)} fill="#e3cf92" />
          <ellipse cx="0" cy="4" rx="30" ry="22" fill="#4aa9d4" />
          {[[-30, -26], [28, -24], [-32, 22], [30, 26]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x},${y})`}>
              <rect x="-1.5" y="-4" width="3" height="12" fill="#7a5530" />
              <path d="M0 -4 q-10 -2 -12 4 M0 -4 q10 -2 12 4 M0 -4 q-4 -8 -10 -8 M0 -4 q4 -8 10 -8" stroke="#3f8a3a" strokeWidth="3" fill="none" />
            </g>
          ))}
        </>
      );
    case 'fish':
      return (
        <>
          <polygon points={hex(R)} fill="#3a9bc9" />
          {[[-20, -24], [12, -28], [-30, 4], [26, 2], [-14, 28], [18, 26]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y} q7 -7 14 0 q-7 7 -14 0 l-5 -4 v8z`} fill="#d9eef7" />
          ))}
        </>
      );
    case 'council':
      return (
        <>
          <polygon points={hex(R)} fill="#2f86bd" />
          <ellipse cx="0" cy="6" rx="30" ry="22" fill="#e6d49c" />
          <path d="M-16 8 h32 v-4 h-32z M-13 4 v-14 M-6 4 v-14 M1 4 v-14 M8 4 v-14 M14 4 v-14 M-18 -10 h36 l-18 -10z" fill="#f7f2e4" stroke="#8a7548" strokeWidth="1.5" />
        </>
      );
    case 'spice':
      return (
        <>
          <polygon points={hex(R)} fill="#2f86bd" />
          <ellipse cx="0" cy="2" rx="38" ry="34" fill="#d99a52" />
          {[[-22, -18], [20, -20], [-24, 20], [22, 22]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x},${y})`}>
              <path d="M-6 6 q-2 -10 6 -12 q8 2 6 12z" fill={['#b8402a', '#e2b13c', '#7a8f2e', '#a0522d'][i]} stroke="#5a3a1c" strokeWidth="1" />
            </g>
          ))}
        </>
      );
    case 'lair':
      return (
        <>
          <polygon points={hex(R)} fill="#2f86bd" />
          <ellipse cx="0" cy="2" rx="38" ry="34" fill="#8a6b34" />
          {[[-26, -16], [24, 18], [-20, 24], [22, -22]].map(([x, y], i) => (
            <Nugget key={i} x={x} y={y} />
          ))}
          <g transform="translate(-2,-30)">
            <rect x="-1" y="0" width="2" height="18" fill="#3b2a18" />
            <path d="M1 0 h16 v10 h-16z" fill="#1b1b1b" />
            <circle cx="9" cy="5" r="2.4" fill="#f4f4f4" />
          </g>
        </>
      );
    case 'fogNorth':
    case 'fogSouth':
      return (
        <>
          <polygon points={hex(R)} fill={id === 'fogNorth' ? '#3d7a5a' : '#b0693a'} />
          <polygon points={hex(R * 0.78)} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="2" strokeDasharray="4 4" />
          <text x="0" y="12" textAnchor="middle" fontSize="34" fontWeight="800" fill="rgba(255,255,255,.75)">?</text>
        </>
      );
    case 'sea':
      return (
        <>
          <polygon points={hex(R)} fill="#2f86bd" />
          {[-28, -8, 12, 32].map((y, i) => (
            <path key={y} d={`M${-36 + (i % 2) * 8} ${y} q5 -5 10 0 t10 0 t10 0 t10 0 t10 0 t10 0`} stroke="rgba(255,255,255,.35)" strokeWidth="2" fill="none" />
          ))}
        </>
      );
    default:
      return <polygon points={hex(R)} fill="#ccc" />;
  }
}

export const TILE_IDS = ['forest', 'pasture', 'fields', 'hills', 'mountains', 'desert', 'gold', 'sea', 'lake', 'water', 'fish', 'council', 'spice', 'lair', 'fogNorth', 'fogSouth'];

export function TileDefs() {
  return (
    <defs>
      <clipPath id="hexclip">
        <polygon points={hex(R)} />
      </clipPath>
      {TILE_IDS.map((id) => (
        <g id={`tile-${id}`} key={id} clipPath="url(#hexclip)">
          <TileArt id={id} />
          <polygon points={hex(R - 1.5)} fill="none" stroke={id === 'sea' ? '#2a77a8' : '#f2e6c4'} strokeWidth="3" />
        </g>
      ))}
    </defs>
  );
}
