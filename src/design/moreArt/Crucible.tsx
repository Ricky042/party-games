// Crucible: a night apothecary. Moonlight through an arched window falls on a copper alembic over its burner; the
// flask glows and bubbles, the beak drips into a receiving phial, and on the shelf four vials of essence (Ember, Tide,
// Bloom, Gold) glow. The flame flickers, the bubbles rise, the drip pulses.
import { ArtSvg, tm } from './ArtSvg'

const VIALS: [number, string][] = [[262, '#f0773a'], [286, '#4fb0e6'], [310, '#5fcf7a'], [334, '#e9c85a']]
const BUBBLES: [number, number, number, number][] = [[150, 92, 2.2, 2.6], [160, 100, 1.6, 3.1], [143, 104, 1.3, 2.2], [156, 86, 1.1, 3.6], [166, 94, 1.4, 2.9]]

export function CrucibleArt() {
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="cr-wall" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#1a1e3a" />
          <stop offset="1" stopColor="#0b0d1c" />
        </linearGradient>
        <linearGradient id="cr-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2c3570" />
          <stop offset="1" stopColor="#141a3c" />
        </linearGradient>
        <radialGradient id="cr-flask" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#e2c6ff" />
          <stop offset=".45" stopColor="#9a7dff" />
          <stop offset="1" stopColor="#3b2d8a" />
        </radialGradient>
        <radialGradient id="cr-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#b9a6ff" stopOpacity=".55" />
          <stop offset="1" stopColor="#b9a6ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cr-copper" x1="0" x2="1">
          <stop offset="0" stopColor="#8a4a22" />
          <stop offset=".5" stopColor="#e0a060" />
          <stop offset="1" stopColor="#9a5a2a" />
        </linearGradient>
        <radialGradient id="cr-moon" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#f3efff" />
          <stop offset=".6" stopColor="#d0dbff" stopOpacity=".5" />
          <stop offset="1" stopColor="#d0dbff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="358" height="150" fill="url(#cr-wall)" />
      {/* the arched window, moon and a few stars */}
      <path d="M26 132V46a30 30 0 0 1 60 0v86z" fill="url(#cr-sky)" stroke="#b98a52" strokeWidth="2.4" />
      <circle cx="66" cy="44" r="18" fill="url(#cr-moon)" />
      <circle cx="66" cy="44" r="7.5" fill="#eef0ff" />
      {[[40, 60, 0.9], [52, 30, 0.8], [74, 84, 0.7], [44, 100, 0.8]].map(([x, y, r], i) => (
        <circle key={i} className="ma-twinkle" style={tm(2.6 + i * 0.7, -i)} cx={x} cy={y} r={r} fill="#eef0ff" />
      ))}
      <path d="M56 16v116M26 74h60" stroke="#b98a52" strokeWidth="1.6" />
      {/* moonlight falling across the bench */}
      <path d="M86 60L190 132H120L86 100z" fill="#d0dbff" opacity=".05" />
      {/* the bench */}
      <rect x="0" y="132" width="358" height="18" fill="#2a1c18" />
      <rect x="0" y="130" width="358" height="3" fill="#b98a52" opacity=".7" />
      {/* the burner and its flame */}
      <path d="M138 132l4-14h28l4 14z" fill="url(#cr-copper)" />
      <path className="ma-flicker" style={tm(1.8)} d="M156 118c-5-4-6-8-3-13 1 3 3 3 3 1 2 3 5 6 3 9-1 2-2 3-3 3z" fill="#ffb24a" />
      <path d="M156 118c-2-2-2-4-1-6 1 2 2 3 3 2 0 2-1 4-2 4z" fill="#fff0c0" />
      {/* the glow, the flask and the still-head */}
      <circle className="ma-pulse" style={tm(3.2)} cx="156" cy="88" r="44" fill="url(#cr-glow)" />
      <circle cx="156" cy="88" r="22" fill="url(#cr-flask)" stroke="#e0a060" strokeWidth="1.6" />
      <path d="M137 94a22 22 0 0 0 38 0" fill="#7a5cff" opacity=".55" />
      <ellipse cx="148" cy="80" rx="5" ry="3" fill="#ffffff" opacity=".35" />
      {BUBBLES.map(([x, y, r, d], i) => (
        <circle key={i} className="ma-bob" style={tm(d, -i * 0.5)} cx={x} cy={y} r={r} fill="#f1e8ff" opacity=".8" />
      ))}
      <path d="M150 67V52h12v15" fill="#2a2f60" stroke="#e0a060" strokeWidth="1.6" />
      <path d="M144 52a12 9 0 0 1 24 0z" fill="url(#cr-copper)" />
      {/* the beak, down to the receiving phial */}
      <path d="M166 46l52 26" stroke="url(#cr-copper)" strokeWidth="3.4" strokeLinecap="round" />
      <circle className="ma-pulse" style={tm(1.6)} cx="219" cy="80" r="1.8" fill="#c9b8ff" />
      <path d="M212 88h14v6l4 10a8 8 0 0 1-8 10h-6a8 8 0 0 1-8-10l4-10z" fill="#1e2246" stroke="#d0dbff" strokeOpacity=".6" strokeWidth="1.2" />
      <path d="M208 106a8 8 0 0 0 7 8h6a8 8 0 0 0 7-8z" fill="#a58bff" opacity=".85" />
      {/* the shelf of essences */}
      <rect x="248" y="70" width="104" height="4" fill="#b98a52" />
      {VIALS.map(([x, c], i) => (
        <g key={x}>
          <circle className="ma-pulse" style={tm(2.4 + i * 0.4, -i * 0.6)} cx={x} cy={58} r={13} fill={c} opacity=".18" />
          <path d={`M${x - 3} 38h6v8l5 9v11a3 3 0 0 1-3 3h-10a3 3 0 0 1-3-3V55l5-9z`} fill="#14172e" stroke="#d0dbff" strokeOpacity=".5" strokeWidth="1" />
          <path d={`M${x - 8} 56h16v10a3 3 0 0 1-3 3h-10a3 3 0 0 1-3-3z`} fill={c} />
          <rect x={x - 3.5} y={34} width={7} height={4} rx={1} fill="#b98a52" />
        </g>
      ))}
      {/* a second shelf with a mortar and a stack of ledgers */}
      <rect x="248" y="112" width="104" height="4" fill="#b98a52" />
      <path d="M262 112c0-8 4-12 10-12s10 4 10 12z" fill="#3a3f6a" />
      <path d="M276 96l10-8" stroke="#8a8fc0" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="300" y="104" width="40" height="8" rx="1" fill="#5a3a5a" />
      <rect x="304" y="96" width="34" height="8" rx="1" fill="#3e4783" />
      <rect x="302" y="90" width="30" height="6" rx="1" fill="#6a4a2a" />
    </ArtSvg>
  )
}
