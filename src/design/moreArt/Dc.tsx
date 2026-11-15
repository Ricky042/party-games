// DC Deck-Building: a comic panel. A halftone dusk over a city skyline with a searchlight sweeping a star signal onto
// the clouds, a caped figure on a rooftop, lit windows flickering. No logos, no characters: our own generic shapes,
// in the ember lamp and the Newsstand look.
import { ArtSvg, tm } from './ArtSvg'

const BLDG: [number, number, number][] = [[0, 96, 34], [32, 78, 30], [60, 104, 26], [84, 70, 36], [118, 92, 30], [146, 60, 28], [172, 98, 34], [204, 82, 26], [228, 106, 30], [256, 74, 34], [288, 94, 28], [314, 66, 26], [338, 100, 24]]
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.42 : r; return `${(cx + k * Math.cos(a)).toFixed(1)},${(cy + k * Math.sin(a)).toFixed(1)}` }).join(' ')

export function DcArt() {
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-dc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A1530" />
          <stop offset=".55" stopColor="#8A2E2E" />
          <stop offset="1" stopColor="#F28A4A" />
        </linearGradient>
        <pattern id="ma-dc-dots" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <circle cx="3" cy="3" r="1.3" fill="#000" />
        </pattern>
      </defs>
      <rect width="358" height="150" fill="url(#ma-dc-sky)" />
      <rect width="358" height="150" fill="url(#ma-dc-dots)" opacity=".2" />
      {[[40, 20], [120, 12], [330, 24], [300, 8]].map(([x, y], i) => (
        <polygon key={i} points={star(x, y, 3)} fill="#FFE7B0" className="ma-twinkle" style={tm(2.6 + i * 0.5, -i)} />
      ))}
      {/* the signal */}
      <g className="ma-sweep" style={tm(8)}>
        <path d="M270 30L232 120h8L302 30z" fill="#FFF1C8" opacity=".3" />
        <ellipse cx="286" cy="32" rx="34" ry="16" fill="#FFF1C8" opacity=".9" />
        <polygon points={star(286, 33, 11)} fill="#2A1530" />
      </g>
      <path d="M236 22q6-12 22-8 8-10 22-4M300 52q10-8 24-2 10-4 18 4" fill="none" stroke="#5A2A40" strokeWidth="7" strokeLinecap="round" />
      {/* the skyline */}
      {BLDG.map(([x, y, w], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={150 - y} fill="#1A0F1C" stroke="#000" strokeWidth="2" />
          {Array.from({ length: Math.floor((132 - y) / 12) }, (_, r) => [0, 1].map(c => ((i + r + c) % 3 ? (
            <rect key={`${r}-${c}`} x={x + 6 + c * (w - 18)} y={y + 8 + r * 12} width={6} height={6} fill="#FFD86A"
              className={(i + r) % 4 === 0 ? 'ma-flicker' : undefined} style={tm(2 + (i % 4), -r)} />
          ) : null)))}
        </g>
      ))}
      <rect x="266" y="62" width="14" height="12" fill="#1A0F1C" stroke="#000" strokeWidth="2" />
      <path d="M268 74v-4M278 74v-4" stroke="#000" strokeWidth="2" />
      <rect x="157" y="40" width="2" height="20" fill="#000" />
      <circle cx="158" cy="40" r="2" fill="#FF7062" className="ma-flicker" style={tm(1.4)} />
      {/* the caped figure on the rooftop */}
      <g fill="#000">
        <path d="M91 49L70 62l7 2-6 7 22-5z" className="ma-wave" style={tm(1.8)} />
        <circle cx="96" cy="44" r="4.5" />
        <path d="M90 50h12l2 14h-16z" />
        <rect x="90" y="63" width="4" height="7" />
        <rect x="98" y="63" width="4" height="7" />
      </g>
      <rect y="140" width="358" height="10" fill="#000" />
      <rect x="1.5" y="1.5" width="355" height="147" fill="none" stroke="#000" strokeWidth="3" />
    </ArtSvg>
  )
}
