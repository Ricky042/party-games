// Spyfall: a spy under a streetlamp across from an embassy at dusk; the windows flicker, the flag waves and the
// location pin bobs over the roof. Spyfall's green lamp, warm dusk at the horizon.
import { ArtSvg, Cloud, tm } from './ArtSvg'

const COLS = [184, 206, 228, 250, 272, 294]

export function SpyfallArt() {
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-spy-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B1C14" />
          <stop offset=".45" stopColor="#1F4A35" />
          <stop offset=".78" stopColor="#8E8A4E" />
          <stop offset="1" stopColor="#F0B060" />
        </linearGradient>
        <radialGradient id="ma-spy-glow">
          <stop offset="0" stopColor="#FFE2A0" stopOpacity=".75" />
          <stop offset="1" stopColor="#FFE2A0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="358" height="150" fill="url(#ma-spy-sky)" />
      {[[250, 14], [300, 22], [338, 10], [214, 30], [326, 40]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={0.9} fill="#E6F5E2" className="ma-twinkle" style={tm(2.6 + i * 0.7, -i)} />
      ))}
      <circle cx="96" cy="118" r="26" fill="#FFD08A" opacity=".7" />
      <g className="ma-cloud" style={tm(80, -30)}><Cloud x={0} y={40} w={70} fill="#2F5A44" opacity={0.55} /></g>
      <g className="ma-cloud" style={tm(110, -80)}><Cloud x={0} y={60} w={46} fill="#5C6E45" opacity={0.5} /></g>
      {/* the city behind */}
      <path d="M0 112h14v-14h10v8h12v-20h12v26h18v-10h10v10h40v-18h8v-8h6v26h200v-12h14v-8h10v20h10V150H0z" fill="#264536" />
      {/* the embassy */}
      <rect x="150" y="122" width="190" height="8" fill="#0F2419" />
      <rect x="160" y="116" width="170" height="7" fill="#143222" />
      <rect x="172" y="76" width="146" height="41" fill="#163323" />
      <path d="M166 77L245 48 324 77z" fill="#1C3D2A" />
      <path d="M186 73L245 54 304 73z" fill="none" stroke="#2E5A40" strokeWidth="1.5" />
      <rect x="166" y="75" width="158" height="4" fill="#24493A" />
      {COLS.map((x, i) => (
        <g key={x}>
          {i < 5 && <rect x={x + 9} y={84} width={9} height={14} fill="#FFD27A" className={i % 2 ? 'ma-flicker' : undefined} style={tm(3 + i, -i * 0.8)} />}
          {i < 5 && <rect x={x + 9} y={102} width={9} height={12} fill={i === 2 ? '#2A4A38' : '#F5C56A'} />}
          <rect x={x} y={80} width={7} height={37} fill="#2B5A42" />
        </g>
      ))}
      <rect x="244" y="22" width="2" height="27" fill="#0F2419" />
      <path d="M246 23h18l-4 5 4 5h-18z" fill="#83D494" className="ma-wave" />
      <g className="ma-bob" style={tm(3.4)}>
        <path d="M334 24c-5.5 0-9 4-9 8.5 0 6 9 14 9 14s9-8 9-14c0-4.5-3.5-8.5-9-8.5z" fill="#83D494" />
        <circle cx="334" cy="32.5" r="3.2" fill="#0B1C14" />
      </g>
      {/* the street, the lamp and the spy */}
      <rect y="128" width="358" height="22" fill="#08140D" />
      <circle cx="122" cy="74" r="34" fill="url(#ma-spy-glow)" className="ma-flicker" style={tm(4.2)} />
      <path d="M98 150L122 78 146 150z" fill="#FFE2A0" opacity=".08" />
      <rect x="120.5" y="74" width="3" height="56" fill="#08140D" />
      <path d="M114 74h16l-3-7h-10z" fill="#08140D" />
      <rect x="117" y="73" width="10" height="3" fill="#FFE9B0" />
      <ellipse cx="88" cy="130" rx="26" ry="2.6" fill="#000" opacity=".45" />
      <g fill="#040B07">
        <ellipse cx="90" cy="84.5" rx="11" ry="2.4" />
        <path d="M84 84.5c0-6 2.5-8 6-8s6 2 6 8z" />
        <circle cx="90" cy="89" r="4.6" />
        <path d="M82 93h16l7 33H76z" />
        <path d="M86 93l4 8 4-8z" fill="#1C3D2A" />
        <rect x="82" y="124" width="4" height="6" />
        <rect x="93" y="124" width="4" height="6" />
      </g>
    </ArtSvg>
  )
}
