// Last Light: the last lantern in deep space. A ring of the nine Corps lights burns around it while the dark (a
// villain's shadow, the Anti-Monitor's ragged edge) closes in from the right. The stars twinkle, the lantern pulses
// and the ring turns slowly.
import { ArtSvg, tm } from './ArtSvg'

const CORPS = ['#e8b416', '#ee7b1c', '#c8141e', '#c2389b', '#3b3a96', '#2a7fd4', '#2e9e48', '#ffffff', '#6b5a7a']
const STARS: [number, number, number][] = [
  [18, 20, 1.1], [44, 62, 0.8], [70, 14, 1.3], [96, 104, 0.9], [30, 126, 1], [122, 34, 0.8], [150, 132, 1.1],
  [212, 18, 0.9], [236, 128, 0.8], [58, 92, 0.7], [108, 72, 0.6], [138, 8, 0.7], [8, 82, 0.9], [176, 142, 0.7],
]
const CX = 128, CY = 76, R = 44

export function LastLightArt() {
  return (
    <ArtSvg>
      <defs>
        <radialGradient id="ll-sky" cx="36%" cy="50%" r="80%">
          <stop offset="0" stopColor="#3a2150" />
          <stop offset=".45" stopColor="#1b1030" />
          <stop offset="1" stopColor="#07050e" />
        </radialGradient>
        <radialGradient id="ll-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff4d6" stopOpacity=".9" />
          <stop offset=".35" stopColor="#f0d1ff" stopOpacity=".35" />
          <stop offset="1" stopColor="#f0d1ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ll-dark" x1="0" x2="1">
          <stop offset="0" stopColor="#050308" stopOpacity="0" />
          <stop offset=".35" stopColor="#050308" stopOpacity=".85" />
          <stop offset="1" stopColor="#020104" />
        </linearGradient>
      </defs>
      <rect width="358" height="150" fill="url(#ll-sky)" />
      {STARS.map(([x, y, r], i) => (
        <circle key={i} className="ma-twinkle" style={tm(2.4 + (i % 5) * 0.7, -i * 0.6)} cx={x} cy={y} r={r} fill="#f4e9ff" />
      ))}
      {/* the glow, then the ring of Corps lights turning around the lantern */}
      <circle className="ma-pulse" style={tm(3.4)} cx={CX} cy={CY} r={R + 30} fill="url(#ll-glow)" />
      <g className="ma-spin" style={tm(40)}>
        <circle cx={CX} cy={CY} r={R} fill="none" stroke="#ffffff" strokeOpacity=".08" strokeWidth="14" />
        {CORPS.map((c, i) => {
          const a = (i / CORPS.length) * Math.PI * 2 - Math.PI / 2
          const x = CX + Math.cos(a) * R, y = CY + Math.sin(a) * R
          return (
            <g key={c}>
              <circle cx={x} cy={y} r="7.5" fill={c} opacity=".22" />
              <circle cx={x} cy={y} r="3.6" fill={c} stroke="#0b0714" strokeWidth=".8" />
            </g>
          )
        })}
      </g>
      {/* the lantern */}
      <g transform={`translate(${CX} ${CY})`}>
        <path d="M-9 -14h18l3 4h-24z" fill="#cdb6dc" />
        <rect x="-11" y="-10" width="22" height="22" rx="3" fill="#2a1838" stroke="#cdb6dc" strokeWidth="2" />
        <path className="ma-flicker" style={tm(3.6)} d="M0 -6c4.5 4.6 6 7.6 6 10.2a6 6 0 0 1-12 0c0-2.6 1.5-5.6 6-10.2z" fill="#fff1c9" />
        <path d="M0 -1c2 2.2 2.6 3.6 2.6 4.8a2.6 2.6 0 0 1-5.2 0c0-1.2.6-2.6 2.6-4.8z" fill="#ffd36a" />
        <path d="M-12 12h24l-3 5h-18z" fill="#cdb6dc" />
        <path d="M-4 -14v-4h8v4" fill="none" stroke="#cdb6dc" strokeWidth="2" />
      </g>
      {/* the dark closing in */}
      <g className="ma-drift" style={tm(7)}>
        <rect x="200" width="158" height="150" fill="url(#ll-dark)" />
        <path d="M262 0c-8 18 6 26-4 42s10 22-2 40 8 26-6 40 4 18-2 28H358V0z" fill="#020104" />
        <path d="M262 0c-8 18 6 26-4 42s10 22-2 40 8 26-6 40 4 18-2 28" fill="none" stroke="#c2389b" strokeOpacity=".35" strokeWidth="1.2" />
        <circle className="ma-pulse" style={tm(2.2)} cx="306" cy="58" r="3.2" fill="#ff4d5a" />
        <circle className="ma-pulse" style={tm(2.2)} cx="326" cy="58" r="3.2" fill="#ff4d5a" />
      </g>
    </ArtSvg>
  )
}
