// Blood on the Clocktower: the town square at night under a red moon, the CV3 lobby sky's violets. A gothic clock
// tower with a lit brass face (its minute hand creeps round), candle-lit windows in the houses either side, a street
// lamp, two bats and a low fog. Stars twinkle, a thin cloud crosses the moon, the windows flicker.
import { ArtSvg, tm } from './ArtSvg'

const STARS: [number, number][] = [[150, 12], [178, 34], [122, 26], [206, 8], [268, 14], [336, 74], [104, 50], [196, 52], [346, 10], [274, 52], [160, 60]]
const GOLD = '#EACC7A'
const BRASS = '#C2A35E'

function Bat({ x, y, s, d, dl }: { x: number; y: number; s: number; d: number; dl: number }) {
  return (
    <g className="ma-bob" style={tm(d, dl)}>
      <path transform={`translate(${x} ${y}) scale(${s})`} fill="#0B0716"
        d="M0 0q3-4 6-1q2-2 3 0q1-2 3 0q3-3 6 1q-4 0-6 3q-1-2-3-1q-2-1-3 1q-2-3-6-3z" />
    </g>
  )
}

/** A house: a gabled front with lit windows. `w` wide, its eaves at `y`, the roof's peak `r` above them. */
function House({ x, y, w, r, fill, roof, wins }: { x: number; y: number; w: number; r: number; fill: string; roof: string; wins: [number, number, number][] }) {
  return (
    <g>
      <path d={`M${x - 2} ${y}l${w / 2 + 2} ${-r}l${w / 2 + 2} ${r}z`} fill={roof} />
      <rect x={x} y={y} width={w} height={124 - y} fill={fill} />
      {wins.map(([wx, wy, d], i) => (
        <g key={i}>
          <rect x={x + wx - 2} y={wy - 2} width={9} height={11} rx={2} fill={GOLD} opacity=".14" />
          <rect x={x + wx} y={wy} width={5} height={7} rx={1} fill={GOLD} className="ma-flicker" style={tm(d, -i * 0.9)} />
          <path d={`M${x + wx + 2.5} ${wy}v7M${x + wx} ${wy + 3.5}h5`} stroke={fill} strokeWidth=".8" />
        </g>
      ))}
    </g>
  )
}

export function ClocktowerArt() {
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-ct-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0F0A1E" />
          <stop offset=".62" stopColor="#2A1D4D" />
          <stop offset="1" stopColor="#4A2A55" />
        </linearGradient>
        <radialGradient id="ma-ct-moon" cx=".38" cy=".38" r=".7">
          <stop offset="0" stopColor="#FF9A7E" />
          <stop offset=".55" stopColor="#D23C3E" />
          <stop offset="1" stopColor="#7A1424" />
        </radialGradient>
        <radialGradient id="ma-ct-face" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFF1C4" />
          <stop offset="1" stopColor={GOLD} />
        </radialGradient>
      </defs>
      <rect width="358" height="150" fill="url(#ma-ct-sky)" />
      {STARS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 ? 0.8 : 1.2} fill="#F3F0E7" className="ma-twinkle" style={tm(2.6 + (i % 4) * 0.7, -i * 0.5)} />
      ))}
      {/* the red moon, and a thin cloud crossing it */}
      <g className="ma-pulse" style={tm(5)}>
        <circle cx="314" cy="36" r="34" fill="#FF7062" opacity=".1" />
        <circle cx="314" cy="36" r="26" fill="#FF7062" opacity=".14" />
      </g>
      <circle cx="314" cy="36" r="19" fill="url(#ma-ct-moon)" />
      <circle cx="308" cy="31" r="4" fill="#A82632" opacity=".45" />
      <circle cx="320" cy="42" r="2.6" fill="#A82632" opacity=".4" />
      <circle cx="318" cy="28" r="1.8" fill="#A82632" opacity=".35" />
      <g className="ma-cloud" style={tm(70, -36)} fill="#1C1238" opacity=".75">
        <rect x="0" y="40" width="70" height="6" rx="3" />
        <rect x="16" y="35" width="34" height="7" rx="3.5" />
      </g>
      <Bat x={176} y={24} s={1} d={3.4} dl={0} />
      <Bat x={272} y={68} s={0.8} d={2.8} dl={-1.2} />
      {/* the far roofs */}
      <path d="M0 108l14-12 14 12 6 0 0-14 8 0 0 6 16-12 16 12 10 0 12-10 12 10H180V124H0z" fill="#1F1638" />
      <path d="M262 106l16-12 16 12h12l0-10 8 0 0 4 14-10 14 10h16V124H262z" fill="#1F1638" />
      {/* the clock tower */}
      <path d="M214 54L236 6l22 48z" fill="#1C1238" />
      <path d="M236 6l22 48h-9z" fill="#2A1D4D" />
      <path d="M236 6v-5M233.5 3h5" stroke={BRASS} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M212 56l4-14 4 14zM252 56l4-14 4 14z" fill="#1C1238" />
      <rect x="216" y="54" width="40" height="70" fill="#2A1D4D" />
      <rect x="244" y="54" width="12" height="70" fill="#1F1638" />
      <rect x="214" y="54" width="44" height="3" fill="#3A2A60" />
      <path d="M216 94h40" stroke="#1C1238" strokeWidth="1.5" />
      {/* the clock face, lit; the minute hand creeps round */}
      <circle cx="236" cy="76" r="15" fill={GOLD} opacity=".12" />
      <circle cx="236" cy="76" r="11.5" fill="url(#ma-ct-face)" stroke={BRASS} strokeWidth="1.6" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (Math.PI / 6) * i
        return <line key={i} x1={236 + 8.6 * Math.sin(a)} y1={76 - 8.6 * Math.cos(a)} x2={236 + 10 * Math.sin(a)} y2={76 - 10 * Math.cos(a)} stroke="#6E5526" strokeWidth={i % 3 ? 0.7 : 1.3} />
      })}
      <line x1="236" y1="76" x2="232" y2="72" stroke="#2A1D4D" strokeWidth="1.6" strokeLinecap="round" />
      <g className="ma-spin" style={tm(48)}>
        <circle cx="236" cy="76" r="8" fill="none" />
        <line x1="236" y1="76" x2="236" y2="68.5" stroke="#2A1D4D" strokeWidth="1.1" strokeLinecap="round" />
      </g>
      <circle cx="236" cy="76" r="1.3" fill="#2A1D4D" />
      {/* the tower's tall windows */}
      {[226, 241].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 116v-12a2.5 2.5 0 0 1 5 0v12z`} fill={GOLD} opacity=".9" className="ma-flicker" style={tm(3.8, -i * 1.4)} />
        </g>
      ))}
      <path d="M232 124v-8a4 4 0 0 1 8 0v8z" fill="#0F0A1E" />
      {/* the houses round the square */}
      <House x={120} y={96} w={36} r={16} fill="#241943" roof="#160F2C" wins={[[8, 102, 3.2], [22, 110, 4.1]]} />
      <House x={160} y={88} w={44} r={20} fill="#2A1D4D" roof="#1C1238" wins={[[7, 96, 3.6], [30, 96, 2.9], [18, 110, 4.4]]} />
      <House x={264} y={92} w={38} r={18} fill="#2A1D4D" roof="#1C1238" wins={[[8, 98, 3.4], [25, 108, 3.9]]} />
      <House x={306} y={100} w={52} r={14} fill="#241943" roof="#160F2C" wins={[[10, 106, 4.6], [34, 106, 3.1]]} />
      {/* the square: cobbles, a street lamp, fog */}
      <rect y="122" width="358" height="28" fill="#140C2A" />
      <path d="M0 122h358" stroke="#3A2A60" strokeWidth="1" />
      {Array.from({ length: 22 }, (_, k) => (
        <ellipse key={k} cx={8 + k * 16 + (k % 2) * 6} cy={130 + (k % 3) * 6} rx={5} ry={1.6} fill="#2A1D4D" opacity=".55" />
      ))}
      <rect x="78" y="94" width="2.4" height="30" fill="#0B0716" />
      <path d="M74.2 122h10" stroke="#0B0716" strokeWidth="2.4" />
      <g className="ma-flicker" style={tm(2.6)}>
        <circle cx="79.2" cy="90" r="14" fill={GOLD} opacity=".12" />
        <circle cx="79.2" cy="90" r="7" fill={GOLD} opacity=".2" />
        <path d="M75.6 86h7.2l-1 7h-5.2z" fill={GOLD} />
      </g>
      <path d="M74.6 86h9.2l-4.6-4z" fill="#0B0716" />
      <g className="ma-drift" style={tm(9)}>
        <rect x="-10" y="114" width="380" height="14" rx="7" fill="#C3AEFF" opacity=".07" />
        <rect x="40" y="119" width="200" height="8" rx="4" fill="#C3AEFF" opacity=".06" />
      </g>
    </ArtSvg>
  )
}
