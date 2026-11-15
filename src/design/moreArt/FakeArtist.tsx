// A Fake Artist Goes to New York: an easel in front of a loose, sketched New York skyline at blue hour (Fake Artist's
// blue lamp). On the canvas, one shared drawing in a single line, with one stroke in red that doesn't belong (the
// broken stroke). Brushes in a jar, a palette and paint splashes on the floor. The line draws itself, the windows
// twinkle, a brush sways.
import { ArtSvg, tm } from './ArtSvg'

const INK = '#88C1FF'
const WINDOWS: [number, number][] = [[24, 70], [30, 82], [58, 62], [64, 76], [96, 58], [150, 50], [156, 64], [150, 78], [292, 58], [300, 72], [326, 66], [334, 84], [184, 70]]

export function FakeArtistArt() {
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-fa-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A1421" />
          <stop offset=".7" stopColor="#1E2F44" />
          <stop offset="1" stopColor="#2F4A6A" />
        </linearGradient>
        <linearGradient id="ma-fa-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A2E25" />
          <stop offset="1" stopColor="#1E1712" />
        </linearGradient>
      </defs>
      <rect width="358" height="150" fill="url(#ma-fa-sky)" />
      {/* the skyline, sketched loose: outlines that overshoot their corners */}
      <g fill="#142030" stroke={INK} strokeOpacity=".38" strokeWidth="1" strokeLinecap="round">
        <path d="M14 112V64h22v48M10 64h30" />
        <path d="M44 112V54h28v58M41 54h34M50 54v-6h16v6" />
        <path d="M84 112V48h24v64M80 48h30" />
        <path d="M136 112V60h6V40h6V24h2v-12M150 24h2v16h6v20h6v52" />
        <path d="M172 112V62h24v50M168 62h31" />
        <path d="M280 112V48h30v64M276 48h38M286 48l9-14 9 14" />
        <path d="M318 112V58h30v54M314 58h38M323 58v-8h20v8" />
      </g>
      <path d="M150 12v-6" stroke={INK} strokeOpacity=".6" strokeWidth="1" />
      {WINDOWS.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="3" height="4" fill="#F6DC2E" opacity=".75" className="ma-twinkle" style={tm(3 + (i % 4) * 0.9, -i * 0.7)} />
      ))}
      <circle cx="226" cy="22" r="7" fill="#BCE2FF" opacity=".85" />
      <circle cx="229" cy="20" r="6" fill="#1A2A3E" />
      {/* the studio floor */}
      <path d="M0 112h358V150H0z" fill="url(#ma-fa-floor)" />
      <path d="M0 112h358" stroke="#5A4634" strokeWidth="1.2" />
      {[30, 90, 150, 210, 270, 330].map(x => <path key={x} d={`M${x} 112l${(x - 179) * 0.18} 38`} stroke="#2A211A" strokeWidth="1" />)}
      {/* paint splashes and the palette */}
      <ellipse cx="44" cy="138" rx="10" ry="3.4" fill="#F6DC2E" opacity=".9" />
      <circle cx="58" cy="135" r="1.8" fill="#F6DC2E" opacity=".9" />
      <ellipse cx="128" cy="142" rx="8" ry="2.6" fill="#FF7062" opacity=".85" />
      <circle cx="140" cy="139" r="1.4" fill="#FF7062" opacity=".85" />
      <ellipse cx="318" cy="120" rx="7" ry="2.2" fill={INK} opacity=".7" />
      <path d="M70 126q12-8 30-4t20 8q-2 6-12 4t-12 4q-10 2-20-2t-6-10z" fill="#D9B98A" />
      <circle cx="104" cy="128" r="2.6" fill="#1E2F44" />
      {['#FF7062', '#F6DC2E', INK, '#FDCDF0', '#83D494'].map((c, i) => (
        <circle key={c} cx={78 + i * 7} cy={125 + (i % 2) * 2} r="2.4" fill={c} />
      ))}
      {/* the jar of brushes */}
      <g className="ma-sway" style={tm(5.5)}>
        <path d="M160 116l-10-34" stroke="#C49A62" strokeWidth="2" strokeLinecap="round" />
        <path d="M150 82l-2-7 4 1z" fill="#FF7062" />
      </g>
      <path d="M166 116l2-38" stroke="#8A6A44" strokeWidth="2" strokeLinecap="round" />
      <path d="M168 78l-1-6 3 0z" fill="#F6DC2E" />
      <path d="M170 116l10-32" stroke="#C49A62" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M180 84l2-6 2 2z" fill={INK} />
      <path d="M156 106h22l-2 26h-18z" fill="#BCE2FF" opacity=".35" stroke="#BCE2FF" strokeOpacity=".7" strokeWidth=".8" />
      <rect x="157" y="120" width="20" height="11" fill={INK} opacity=".3" />
      {/* the easel */}
      <path d="M236 42l-26 104M236 42l26 104" stroke="#A47A4C" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M236 40l6 104" stroke="#6E4E2E" strokeWidth="3" strokeLinecap="round" />
      <rect x="204" y="98" width="64" height="4" rx="1" fill="#8A6438" />
      <g transform="rotate(-2 236 66)">
        <rect x="200" y="36" width="72" height="62" fill="#000" opacity=".25" transform="translate(2 2)" />
        <rect x="200" y="36" width="72" height="62" fill="#F3F0E7" />
        <rect x="200" y="36" width="72" height="62" fill="none" stroke="#D8D2C2" strokeWidth="1" />
        {/* one picture, drawn by everyone in one line each; the red stroke is the one that doesn't know */}
        <path className="ma-draw" style={tm(7)} pathLength={100} fill="none" stroke="#234E82" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          d="M210 84q4-16 16-18t18 6q4-12 14-10t6 12q-2 10-12 10M226 66q-2-10 6-14t12 4M244 72q2 8-4 12" />
        <path d="M232 88q8-10 16-2t14-6" fill="none" stroke="#FF7062" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 3" />
      </g>
      <g opacity=".95">
        <path d="M262 98l14-30" stroke="#C49A62" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M276 68l3-6 1 7z" fill="#234E82" />
      </g>
    </ArtSvg>
  )
}
