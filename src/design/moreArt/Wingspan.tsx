// Wingspan Pocket: a golden-hour meadow under a big branch, a nest of eggs, round creatures perched and one flying
// past, and capture capsules in the grass (one does the little "caught?" wobble). Generic creatures, our own drawing;
// Wingspan's wheat lamp.
import { ArtSvg, Cloud, tm } from './ArtSvg'

function Critter({ x, y, r, body, belly, flip }: { x: number; y: number; r: number; body: string; belly: string; flip?: boolean }) {
  const s = flip ? -1 : 1
  return (
    <g>
      <path d={`M${x - s * r * 0.9} ${y + r * 0.1}l${-s * r * 0.8} ${-r * 0.2} ${s * r * 0.4} ${r * 0.6}z`} fill={body} />
      <circle cx={x} cy={y} r={r} fill={body} />
      <ellipse cx={x + s * r * 0.25} cy={y + r * 0.35} rx={r * 0.6} ry={r * 0.5} fill={belly} />
      <ellipse cx={x - s * r * 0.35} cy={y + r * 0.15} rx={r * 0.45} ry={r * 0.3} fill="#000" opacity=".18" />
      <circle cx={x + s * r * 0.38} cy={y - r * 0.2} r={r * 0.28} fill="#FFF" />
      <circle cx={x + s * r * 0.45} cy={y - r * 0.18} r={r * 0.15} fill="#1F1A15" />
      <path d={`M${x + s * r * 0.82} ${y - r * 0.05}l${s * r * 0.5} ${r * 0.14} ${-s * r * 0.5} ${r * 0.16}z`} fill="#F2A230" />
      <path d={`M${x - s * r * 0.1} ${y - r * 0.95}q${s * r * 0.2} ${-r * 0.5} ${s * r * 0.5} ${-r * 0.3}`} stroke={body} strokeWidth={r * 0.18} fill="none" strokeLinecap="round" />
    </g>
  )
}

function Capsule({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y + r * 0.95} rx={r} ry={r * 0.22} fill="#000" opacity=".25" />
      <path d={`M${x - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0z`} fill="#E2583E" />
      <path d={`M${x - r} ${y}a${r} ${r} 0 0 0 ${2 * r} 0z`} fill="#FFF6E0" />
      <circle cx={x} cy={y} r={r} fill="none" stroke="#2A2009" strokeWidth={r * 0.16} />
      <path d={`M${x - r} ${y}h${2 * r}`} stroke="#2A2009" strokeWidth={r * 0.16} />
      <circle cx={x} cy={y} r={r * 0.32} fill="#FFF6E0" stroke="#2A2009" strokeWidth={r * 0.14} />
      <ellipse cx={x - r * 0.4} cy={y - r * 0.5} rx={r * 0.25} ry={r * 0.14} fill="#FFF" opacity=".5" />
    </g>
  )
}

export function WingspanArt() {
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-ws-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4A3A12" />
          <stop offset=".5" stopColor="#B07E2A" />
          <stop offset="1" stopColor="#F3CF84" />
        </linearGradient>
      </defs>
      <rect width="358" height="150" fill="url(#ma-ws-sky)" />
      <circle cx="196" cy="84" r="34" fill="#FFE7A8" opacity=".35" />
      <circle cx="196" cy="84" r="24" fill="#FFE7A8" opacity=".85" />
      <g className="ma-cloud" style={tm(70, -20)}><Cloud x={0} y={34} w={60} fill="#F3DBA9" opacity={0.45} /></g>
      <g className="ma-cloud" style={tm(95, -60)}><Cloud x={0} y={56} w={40} fill="#F3DBA9" opacity={0.4} /></g>
      <path d="M0 108q60-18 130-6t120-4 108 0V150H0z" fill="#8A7A2A" />
      <path d="M0 122q80-12 170-2t188-6V150H0z" fill="#6E6420" />
      <path d="M0 136q100-8 200 0t158-4V150H0z" fill="#4E5A1E" />
      {Array.from({ length: 30 }, (_, k) => (
        <path key={k} d={`M${k * 12 + 4} 150l2-${8 + (k * 5) % 7} 2 ${8 + (k * 5) % 7}z`} fill="#3E4A16" />
      ))}
      {/* the branch, the nest and the perched creatures */}
      <path d="M358 52q-60 4-110 28t-60 18l4 5q20-6 62-24t104-17z" fill="#3A2A12" />
      <path d="M300 62q-6-14 6-20" stroke="#3A2A12" strokeWidth="3" fill="none" />
      {[[318, 40, 16], [344, 48, 18], [298, 36, 11], [336, 26, 13]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? '#5E6B22' : '#7A8A2E'} />
      ))}
      <ellipse cx="248" cy="78" rx="7" ry="9" fill="#FFF3D6" />
      <ellipse cx="258" cy="76" rx="7" ry="9" fill="#F7E3B6" />
      <ellipse cx="240" cy="80" rx="6" ry="8" fill="#FFF8E6" />
      <path d="M226 80q24 22 46-4" fill="#8A5A24" />
      <path d="M228 84q20 10 42-4M232 89q16 6 32-4" stroke="#5E3A14" strokeWidth="1.2" fill="none" />
      <Critter x={292} y={60} r={9} body="#6FA8DC" belly="#E4F1FA" flip />
      <Critter x={166} y={112} r={8} body="#F07A5A" belly="#FFE3D4" />
      <g className="ma-cloud" style={tm(26, -9)}>
        <g className="ma-bob" style={tm(1.4)}>
          <path d="M50 44q-8-10-14-4 6 2 14 6z" fill="#8FCF7A" className="ma-flap" />
          <Critter x={50} y={48} r={6} body="#8FCF7A" belly="#EAF7DE" />
        </g>
      </g>
      {/* capsules in the grass */}
      <g className="ma-wobble" style={tm(4.2)}><Capsule x={112} y={130} r={12} /></g>
      <Capsule x={76} y={140} r={7} />
    </ArtSvg>
  )
}
