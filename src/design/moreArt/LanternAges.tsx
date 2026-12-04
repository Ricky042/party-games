// Lantern Ages: War of Light drafted from a pyramid. Under a night sky a Power Battery glows on the left; on the right
// an Age's structure of cards rises in rows, face-up rows in the seven Corps' colours alternating with face-down rows,
// the bottom row lit and ready to take. The battery pulses, the stars twinkle, one open card bobs as if being lifted.
import { ArtSvg, tm } from './ArtSvg'

const CORPS = ['#3ccf5a', '#f2d03a', '#e0413a', '#4fa3e6', '#c45ad8', '#f08a2a', '#6f62e0']
const ROWS = [3, 4, 5]
const W = 26
const H = 34
const DX = 29
const STEP = 20
const CX = 262
const BOTTOM = 72

export function LanternAgesArt() {
  let k = 0
  const cards = ROWS.flatMap((n, r) => Array.from({ length: n }, (_, i) => {
    const x = CX + (i - (n - 1) / 2) * DX - W / 2
    const y = BOTTOM - (ROWS.length - 1 - r) * STEP
    const up = (ROWS.length - 1 - r) % 2 === 0
    const open = r === ROWS.length - 1
    return { x, y, up, open, c: CORPS[k++ % CORPS.length], key: `${r}-${i}` }
  }))
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="la-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0e1006" />
          <stop offset="1" stopColor="#23220b" />
        </linearGradient>
        <radialGradient id="la-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#a8ff8e" stopOpacity=".85" />
          <stop offset="1" stopColor="#8ef07a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="la-back" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#3e3c1b" />
          <stop offset="1" stopColor="#1c1a08" />
        </linearGradient>
      </defs>
      <rect width="358" height="150" fill="url(#la-sky)" />
      {[[22, 18, 0.9], [70, 12, 0.7], [120, 26, 0.8], [160, 10, 0.6], [300, 14, 0.9], [340, 30, 0.7], [110, 60, 0.6], [330, 70, 0.6]].map(([x, y, r], i) => (
        <circle key={i} className="ma-twinkle" style={tm(2.4 + i * 0.5, -i)} cx={x} cy={y} r={r} fill="#f4f1d0" />
      ))}
      {/* the ground */}
      <path d="M0 140h358v10H0z" fill="#161405" />
      <rect x="0" y="138" width="358" height="2" fill="#c9c261" opacity=".4" />
      {/* the Power Battery (raised clear of the tile's PROTOTYPE chip) */}
      <g transform="translate(84 6) scale(.8)">
      <circle className="ma-pulse" style={tm(3)} cx="66" cy="84" r="46" fill="url(#la-glow)" />
      <path d="M48 128h36l-4 10H52z" fill="#2e2c12" stroke="#c9c261" strokeWidth="1.4" />
      <path d="M52 128V70a14 8 0 0 1 28 0v58z" fill="#3f8a32" stroke="#e4e1ac" strokeWidth="1.8" />
      <path d="M58 122V74M66 122V72M74 122V74" stroke="#c8ffb0" strokeWidth="1.6" opacity=".9" />
      <path d="M46 62h40l-6-10H52z" fill="#2e2c12" stroke="#c9c261" strokeWidth="1.4" />
      <circle cx="66" cy="96" r="9" fill="none" stroke="#e8ffd8" strokeWidth="2.6" />
      <path d="M57 96h18" stroke="#e8ffd8" strokeWidth="2" />
      </g>
      {/* the Age's structure: face-up rows in the Corps' colours, face-down rows between */}
      {cards.map((c, i) => c.up ? (
        <g key={c.key} className={c.open && i === cards.length - 3 ? 'ma-bob' : undefined} style={c.open && i === cards.length - 3 ? tm(2.8) : undefined}>
          {c.open ? <rect x={c.x - 3} y={c.y - 3} width={W + 6} height={H + 6} rx="4" fill={c.c} opacity=".22" /> : null}
          <rect x={c.x} y={c.y} width={W} height={H} rx="3" fill="#f4f1e4" stroke="#161405" strokeWidth="1.2" />
          <rect x={c.x + 3} y={c.y + 3} width={W - 6} height={18} rx="1.5" fill={c.c} />
          <circle cx={c.x + W / 2} cy={c.y + 12} r="4.4" fill="none" stroke="#161405" strokeWidth="1.3" opacity=".55" />
          <path d={`M${c.x + 5} ${c.y + 27}h${W - 10}M${c.x + 5} ${c.y + 32}h${W - 14}`} stroke="#161405" strokeWidth="1.3" opacity=".35" />
          {!c.open ? <rect x={c.x} y={c.y} width={W} height={H} rx="3" fill="#161405" opacity=".35" /> : null}
        </g>
      ) : (
        <g key={c.key}>
          <rect x={c.x} y={c.y} width={W} height={H} rx="3" fill="url(#la-back)" stroke="#c9c261" strokeWidth="1" strokeOpacity=".7" />
          <circle cx={c.x + W / 2} cy={c.y + H / 2 - 4} r="6" fill="none" stroke="#c9c261" strokeWidth="1.2" opacity=".6" />
        </g>
      ))}
    </ArtSvg>
  )
}
