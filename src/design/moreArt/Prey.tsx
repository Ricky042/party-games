// Prey: a lunar base under the Earth, its window strip and a neuromod hex glowing teal, a black shape drifting at its
// edge, stars twinkling over the faint hex grid of Prey's card back. Prey's teal lamp throughout.
import { ArtSvg, tm } from './ArtSvg'

const STARS: [number, number][] = [[180, 14], [212, 34], [150, 40], [236, 12], [340, 96], [122, 22], [196, 58], [330, 8]]
const hex = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + Math.PI / 6; return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}` }).join(' ')

export function PreyArt() {
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-prey-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#010D0C" />
          <stop offset="1" stopColor="#0B3533" />
        </linearGradient>
        <radialGradient id="ma-prey-earth" cx=".35" cy=".35" r=".75">
          <stop offset="0" stopColor="#5FB8D8" />
          <stop offset=".6" stopColor="#1F6E96" />
          <stop offset="1" stopColor="#0B3550" />
        </radialGradient>
        <pattern id="ma-prey-grid" width="14" height="24.2" patternUnits="userSpaceOnUse">
          <path d="M7 0l7 4v8l-7 4-7-4V4zM7 16v8.2" fill="none" stroke="#47D6CF" strokeWidth=".6" />
        </pattern>
      </defs>
      <rect width="358" height="150" fill="url(#ma-prey-sky)" />
      <rect width="358" height="150" fill="url(#ma-prey-grid)" opacity=".07" />
      {STARS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 ? 0.8 : 1.2} fill="#E6FFFC" className="ma-twinkle" style={tm(2.4 + (i % 4) * 0.8, -i * 0.6)} />
      ))}
      <circle cx="292" cy="44" r="40" fill="#47D6CF" opacity=".08" />
      <circle cx="292" cy="44" r="32" fill="url(#ma-prey-earth)" />
      <path d="M276 30q8-6 14 0t2 10q-8 4-12-2t-4-8zM296 50q8-2 12 4t-4 10q-6-2-8-8z" fill="#5AA77A" opacity=".85" />
      <path d="M292 12a32 32 0 0 1 0 64a24 32 0 0 0 0-64z" fill="#021817" opacity=".55" />
      <circle cx="292" cy="44" r="32.5" fill="none" stroke="#A8EEE8" strokeWidth="1" opacity=".5" />
      {/* the moon and the base */}
      <path d="M0 112q40-10 90-4t110 0 158-6V150H0z" fill="#25302F" />
      <rect x="250" y="94" width="88" height="13" fill="#144340" stroke="#47D6CF" strokeOpacity=".35" strokeWidth=".8" />
      <path d="M272 94v13M294 94v13M316 94v13" stroke="#47D6CF" strokeOpacity=".3" strokeWidth=".8" />
      <rect x="292" y="107" width="3" height="10" fill="#1B2E2D" />
      <rect x="226" y="58" width="3" height="50" fill="#1B2E2D" />
      <circle cx="227.5" cy="57" r="2.2" fill="#FF7062" className="ma-flicker" style={tm(1.6)} />
      <rect x="112" y="90" width="150" height="24" rx="12" fill="#1B2E2D" />
      <rect x="112" y="90" width="150" height="6" rx="3" fill="#2A4644" />
      <g className="ma-pulse" style={tm(3.2)}>
        {Array.from({ length: 11 }, (_, i) => <rect key={i} x={132 + i * 11} y={100} width={6} height={4} rx={1} fill="#47D6CF" />)}
      </g>
      <path d="M86 116a26 26 0 0 1 52 0z" fill="#20403E" />
      <path d="M95 116a17 26 0 0 1 34 0M112 90v26" fill="none" stroke="#47D6CF" strokeOpacity=".35" strokeWidth=".8" />
      <path d="M0 130q60-8 130-2t130-4 98 2V150H0z" fill="#3A4A48" />
      <ellipse cx="200" cy="138" rx="18" ry="3" fill="#25302F" />
      <ellipse cx="60" cy="142" rx="12" ry="2.2" fill="#25302F" />
      {/* the neuromod and the shape at the edge */}
      <g className="ma-pulse" style={tm(2.8)}>
        <polygon points={hex(40, 100, 15)} fill="#47D6CF" opacity=".15" />
        <polygon points={hex(40, 100, 11)} fill="none" stroke="#47D6CF" strokeWidth="2" />
        <polygon points={hex(40, 100, 5)} fill="#A8EEE8" />
      </g>
      <g className="ma-drift" style={tm(5)} fill="#000">
        <path d="M150 128q-4-12 6-14t10 8q6-6 10 0t-4 10q8 2 2 6t-14-2q-6 4-10-8z" opacity=".9" />
        <path d="M160 120q-8-10-2-16M168 118q4-12 12-12M172 128q12-2 16 6" fill="none" stroke="#000" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    </ArtSvg>
  )
}
