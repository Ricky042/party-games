// 7 Wonders Duel: the Horizon skin's dawn (components/duel/skin.ts, Age I): two rival wonders face each other across
// the plain under one sky, a stepped pyramid on one side and the Colossus with its torch on the other, the sun rising
// between them. In the foreground a gold coin inside a laurel. The sun's rays turn, the torch flickers, the coin
// bobs, birds cross.
import { ArtSvg, tm } from './ArtSvg'

const SERIF = "'Bodoni Moda', Georgia, serif"
const SUN = [196, 104] as const

/** One side of the laurel: leaves along an arc from the coin's foot, mirrored by `m` (1 right, -1 left). */
function Laurel({ cx, cy, m }: { cx: number; cy: number; m: 1 | -1 }) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${m} 1)`}>
      <path d="M2 12q14-2 17-20" fill="none" stroke="#8A7A2E" strokeWidth="1.2" />
      {[[6, 11, 20], [11, 8, 40], [15, 3, 60], [17, -3, 80], [18, -9, 100]].map(([x, y, r], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx="4.2" ry="1.9" transform={`rotate(${-r} ${x} ${y})`} fill="#B7B04A" />
          <ellipse cx={x - 3} cy={y - 1} rx="3.6" ry="1.6" transform={`rotate(${-r - 50} ${x - 3} ${y - 1})`} fill="#8E9A3E" />
        </g>
      ))}
    </g>
  )
}

export function DuelArt() {
  const [sx, sy] = SUN
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-du-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#271F3D" />
          <stop offset=".55" stopColor="#6E4563" />
          <stop offset="1" stopColor="#E3956A" />
        </linearGradient>
        <linearGradient id="ma-du-plain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5E3D34" />
          <stop offset="1" stopColor="#1E1416" />
        </linearGradient>
        <radialGradient id="ma-du-coin" cx=".38" cy=".34" r=".7">
          <stop offset="0" stopColor="#FFE9A0" />
          <stop offset=".6" stopColor="#E7B74A" />
          <stop offset="1" stopColor="#A87820" />
        </radialGradient>
      </defs>
      <rect width="358" height="150" fill="url(#ma-du-sky)" />
      {/* the sun and its slow-turning rays */}
      <g opacity=".22">
        <g className="ma-spin" style={tm(60)}>
          {Array.from({ length: 16 }, (_, i) => {
            const a = (Math.PI / 8) * i
            const p = (r: number, da: number) => `${sx + r * Math.cos(a + da)},${sy + r * Math.sin(a + da)}`
            return <polygon key={i} points={`${p(20, -0.05)} ${p(110, -0.07)} ${p(110, 0.07)} ${p(20, 0.05)}`} fill="#FFD39A" />
          })}
        </g>
      </g>
      <circle cx={sx} cy={sy} r="30" fill="#FFD39A" opacity=".18" className="ma-pulse" style={tm(4)} />
      <circle cx={sx} cy={sy} r="18" fill="#FFD39A" />
      <circle cx={sx} cy={sy} r="18" fill="none" stroke="#FFF2D6" strokeWidth="1" opacity=".7" />
      <g className="ma-bob" style={tm(3.4)}>
        <path d="M230 46q3-3 6 0q3-3 6 0" fill="none" stroke="#271F3D" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M246 54q2.4-2.4 4.8 0q2.4-2.4 4.8 0" fill="none" stroke="#271F3D" strokeWidth="1.1" strokeLinecap="round" />
      </g>
      {/* the plain and the haze on the horizon */}
      <rect y="104" width="358" height="46" fill="url(#ma-du-plain)" />
      <rect y="102.5" width="358" height="2.5" fill="#F2B07E" opacity=".75" />
      <path d="M0 104l16-4 8 2 14-6 10 4 12-2v6z" fill="#3A2333" />
      <path d="M300 104l8-3 10 1 12-4 14 3 14-2v5z" fill="#3A2333" />
      {/* their wonder: the stepped pyramid, lit from the sun on its right */}
      {[[60, 96, 116, 8], [70, 88, 96, 8], [80, 80, 76, 8], [90, 72, 56, 8], [100, 64, 36, 8]].map(([x, y, w, h]) => (
        <g key={y}>
          <rect x={x} y={y} width={w} height={h} fill="#4A2B38" />
          <rect x={x + w * 0.55} y={y} width={w * 0.45} height={h} fill="#8A5148" />
          <rect x={x} y={y} width={w} height="1.2" fill="#E3956A" opacity=".6" />
        </g>
      ))}
      <rect x="111" y="56" width="14" height="8" fill="#5A3446" />
      <rect x="118" y="56" width="7" height="8" fill="#A0604E" />
      <path d="M109 56h18l-9-5z" fill="#E3956A" />
      <path d="M118 104v-6" stroke="#2A1820" strokeWidth="4" />
      {/* your wonder: the Colossus, torch raised */}
      <path d="M268 104l4-12h40l4 12z" fill="#3A2333" />
      <rect x="276" y="86" width="32" height="7" fill="#5E3D44" />
      <rect x="292" y="86" width="16" height="7" fill="#8A5148" />
      <g fill="#3A2333">
        <path d="M288 86l2-22h4l-1 22zM296 86l-1-22h4l2 22z" />
        <path d="M287 64q0-12 5-14h8q5 2 5 14z" />
        <path d="M288 52l-6 18 3 1 6-15z" />
        <path d="M302 52l8-14 3 2-7 14z" />
        <circle cx="296" cy="44" r="5" />
        <path d="M290 41l-2-5 3 3 1-5 2 4 2-5 1 5 2-4 1 5 3-3-2 5z" />
      </g>
      <path d="M300 50q4 2 4 14M306 54l7-14" fill="none" stroke="#F2B07E" strokeWidth="1" opacity=".7" />
      <path d="M298 86l-1-22" stroke="#F2B07E" strokeWidth=".8" opacity=".55" />
      <path d="M309 40l6 2 1-4-6-2z" fill="#6E4A2A" />
      <g className="ma-flicker" style={tm(2.2)}>
        <circle cx="314" cy="34" r="9" fill="#FFB45E" opacity=".25" />
        <path d="M314 38q-5-4-1-10q1 4 3 2q2 4-2 8z" fill="#FFD39A" />
      </g>
      {/* the coin in the laurel */}
      <g className="ma-bob" style={tm(3.8)}>
        <ellipse cx="196" cy="140" rx="16" ry="3" fill="#000" opacity=".3" />
        <Laurel cx={196} cy={126} m={1} />
        <Laurel cx={196} cy={126} m={-1} />
        <circle cx="196" cy="124" r="11" fill="url(#ma-du-coin)" />
        <circle cx="196" cy="124" r="8.2" fill="none" stroke="#A87820" strokeWidth="1" />
        <text x="196" y="128.5" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="12" fill="#6E4A14">3</text>
      </g>
    </ArtSvg>
  )
}
