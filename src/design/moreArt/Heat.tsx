// Heat: Pedal to the Metal: Maple Pass at dusk (the USA world of the Autumn Touge look, docs/design/heat-autumn-touge):
// a navy-to-amber sky, the low sun, a snowy peak, red maples, a torii and a mountain road with two cars drifting round it.
import { ArtSvg, tm } from './ArtSvg'

const BANDS = ['#1B2350', '#3A2A6E', '#7A3A7A', '#C2527A', '#EC7B62', '#F7A55C', '#FBCB7A']

function Maple({ x, y, r, c, c2 }: { x: number; y: number; r: number; c: string; c2: string }) {
  return (
    <>
      <rect x={x - 1.6} y={y} width={3.2} height={r * 0.9} fill="#3B1A14" />
      <circle cx={x} cy={y} r={r} fill={c} />
      <circle cx={x - r * 0.45} cy={y + r * 0.2} r={r * 0.62} fill={c2} />
      <circle cx={x + r * 0.5} cy={y + r * 0.1} r={r * 0.55} fill={c} />
    </>
  )
}

function Car({ x, y, a, c }: { x: number; y: number; a: number; c: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <rect x={-9} y={-4.2} width={18} height={8.4} rx={3.4} fill={c} />
      <rect x={-1.5} y={-3.2} width={6} height={6.4} rx={1.6} fill="#1C0709" opacity=".75" />
      <rect x={6.6} y={-3.4} width={2} height={2} rx={1} fill="#FFF1C8" /><rect x={6.6} y={1.4} width={2} height={2} rx={1} fill="#FFF1C8" />
    </g>
  )
}

export function HeatArt() {
  return (
    <ArtSvg>
      {BANDS.map((c, i) => <rect key={c} y={(i * 150) / 7} width="358" height={150 / 7 + 0.5} fill={c} />)}
      <circle cx="262" cy="92" r="44" fill="#FFD28A" opacity=".16" />
      <circle cx="262" cy="92" r="30" fill="#FFD28A" opacity=".35" />
      <circle cx="262" cy="92" r="21" fill="#FFE9B0" />
      <g className="ma-cloud" style={tm(60, -18)} fill="#FFC9B8" opacity=".7"><rect x="30" y="30" width="70" height="9" rx="4.5" /><rect x="48" y="25" width="34" height="11" rx="5.5" /></g>
      <path d="M0 112L58 70 96 96 150 54 204 98 256 76 316 104 358 84V150H0z" fill="#5B3A78" />
      <path d="M150 54l20 31-9 3zM58 70l13 23-7 2z" fill="#F4D9E4" opacity=".9" />
      <path d="M0 118Q70 100 140 112T290 106T358 112V150H0z" fill="#3E2552" />
      {[30, 74, 118, 238, 300, 338].map((x, i) => <Maple key={x} x={x} y={104 + (i % 2) * 5} r={13 + (i % 3) * 3} c={i % 2 ? '#C8321F' : '#E04A2C'} c2="#F2B83A" />)}
      <g transform="translate(300 78)"><rect x="-14" y="0" width="28" height="3.4" fill="#C8321F" /><rect x="-11" y="7" width="22" height="2.6" fill="#C8321F" /><rect x="-9" y="0" width="3" height="30" fill="#C8321F" /><rect x="6" y="0" width="3" height="30" fill="#C8321F" /></g>
      <path d="M-10 142Q80 112 168 128T358 100V150H-10z" fill="#2A1A33" />
      <path d="M-10 142Q80 112 168 128T358 100" fill="none" stroke="#7A6A80" strokeWidth="15" strokeLinecap="round" />
      <path d="M-10 142Q80 112 168 128T358 100" fill="none" stroke="#FFE9B0" strokeWidth="1.6" strokeDasharray="7 7" opacity=".85" />
      <Car x={96} y={124} a={-17} c="#E5524E" />
      <Car x={196} y={121} a={-6} c="#4C9BD6" />
      <circle cx="40" cy="20" r="1.3" fill="#FFF1E0" opacity=".8" /><circle cx="120" cy="14" r="1" fill="#FFF1E0" opacity=".6" /><circle cx="210" cy="24" r="1.2" fill="#FFF1E0" opacity=".7" />
    </ArtSvg>
  )
}
