// Tend: the valley at the Farm stop, from the Valley Road design's scene kit (docs/design/tend-valley-road, pano(1)):
// the banded sunset, the sun, pink peaks, lilac hills, the purple woods, the barn, silo and windmill, the pond's edge
// and the front tufts. The clouds drift and the windmill turns.
import { ArtSvg, tm } from './ArtSvg'

const BANDS = ['#5E5AA6', '#7C63AE', '#A870B0', '#D27FA6', '#F09A92', '#F7B88C', '#FBD69A']
const X = (k: number) => 195 + 150 * k

function Tree({ x, s, c, c2 }: { x: number; s: number; c: string; c2: string }) {
  return (
    <>
      <path d={`M${x} 118l${-13 * s} 0l${13 * s} ${-46 * s}l${13 * s} ${46 * s}z`} fill={c} />
      <path d={`M${x} 118l0 ${-46 * s}l${13 * s} ${46 * s}z`} fill={c2} />
    </>
  )
}

function TendCloud({ y, w, d, dl }: { y: number; w: number; d: number; dl: number }) {
  return (
    <g className="ma-cloud" style={tm(d, dl)} fill="#FFD9CC" opacity=".85">
      <rect x={0} y={y} width={w} height={10} rx={5} />
      <rect x={w * 0.24} y={y - 6} width={w * 0.44} height={12} rx={6} />
    </g>
  )
}

export function TendArt() {
  const x1 = X(1), x2 = X(2), x0 = X(0)
  return (
    <ArtSvg>
      <g transform="translate(0 -6)">
        {BANDS.map((c, i) => <rect key={c} y={(i * 156) / 7} width="390" height={156 / 7 + 0.5} fill={c} />)}
        <circle cx="275" cy="100" r="47" fill="#FFE9A8" opacity=".14" />
        <circle cx="275" cy="100" r="34" fill="#FFE9A8" opacity=".3" />
        <circle cx="275" cy="100" r="25" fill="#FFE9A8" />
        <TendCloud y={31} w={74} d={58} dl={-20} />
        <TendCloud y={56} w={44} d={74} dl={-50} />
        <g transform="translate(-22.5 0)">
          <path d="M0 116L50 66 96 94 160 46 222 96 276 70 336 104 396 60 452 98 503 78V156H0z" fill="#D88FA6" />
          <path d="M160 46l24 40-11 4zM50 66l17 31-8 2zM396 60l19 31-8 4zM276 70l15 27-6 2z" fill="#F3B9A8" />
        </g>
        <g transform="translate(-60 0)">
          <path d="M0 110Q60 82 130 102T260 94T400 104T520 90T690 100V156H0z" fill="#B583B6" />
          <path d="M0 120Q90 102 180 114T360 108T540 116T690 108V156H0z" fill="#9A78B4" />
          {[70, 210, 330, 470].map(x => (
            <path key={x} d={`M${x} 112l-6 0 6-20 6 20zM${x + 14} 114l-5 0 5-15 5 15z`} fill="#8565A6" />
          ))}
        </g>
        <g transform="translate(-150 0)">
          <path d="M0 118Q130 108 260 116T520 112T780 116V156H0z" fill="#7DBB8E" />
          <path d="M0 118Q130 108 260 116T520 112T780 116" stroke="#B9E0A8" strokeWidth="3" fill="none" />
          <Tree x={x0 - 52} s={0.9} c="#7A5BB5" c2="#9A7BD0" />
          <Tree x={x0 - 26} s={1.3} c="#6A4CA6" c2="#8A6BC6" />
          <Tree x={x0 + 6} s={1} c="#7A5BB5" c2="#A88BDC" />
          <Tree x={x0 + 34} s={1.2} c="#6A4CA6" c2="#9A7BD0" />
          <Tree x={x0 + 60} s={0.8} c="#7A5BB5" c2="#A88BDC" />
          <circle cx={x0 + 92} cy={116} r={7} fill="#5FA07C" />
          <circle cx={x0 + 97.6} cy={118} r={5.25} fill="#6FB088" />
          {/* the farm: barn, silo, windmill, fence */}
          <rect x={x1 - 34} y={86} width={46} height={31} fill="#E8705A" />
          <path d={`M${x1 - 39} 87l28-19 28 19z`} fill="#B8463A" />
          <rect x={x1 - 17} y={99} width={12} height={18} fill="#FFE9CC" />
          <path d={`M${x1 - 17} 99l12 18M${x1 - 5} 99l-12 18`} stroke="#E8705A" strokeWidth="1.5" />
          <rect x={x1 + 18} y={66} width={15} height={51} rx={2} fill="#FFE9CC" />
          <path d={`M${x1 + 18} 68q7.5-12 15 0z`} fill="#E8705A" />
          <rect x={x1 + 48} y={80} width={3} height={37} fill="#FFE9CC" />
          <g className="ma-spin" style={tm(12)}>
            <path d={`M${x1 + 49.5} 80l-3-17h6zM${x1 + 49.5} 80l17-3v6zM${x1 + 49.5} 80l3 17h-6zM${x1 + 49.5} 80l-17 3v-6z`} fill="#FFF8EA" />
          </g>
          {[-70, -62, -54].map(d => <rect key={d} x={x1 + d} y={106} width={2.5} height={11} fill="#FFE9CC" />)}
          <rect x={x1 - 72} y={109} width={24} height={2} fill="#FFE9CC" />
          {/* the pond's edge */}
          <ellipse cx={x2} cy={128} rx={62} ry={12} fill="#7CC6EA" />
          <ellipse cx={x2 - 12} cy={126} rx={26} ry={3.5} fill="#C9ECFA" />
          <path d={`M${x2 - 50} 122v-18M${x2 - 44} 122v-13M${x2 - 56} 122v-11`} stroke="#4E8A5E" strokeWidth="2.5" />
          <ellipse cx={x2 - 50} cy={103} rx={2.5} ry={5} fill="#8A5A3A" />
        </g>
        <g transform="translate(-195 0)" fill="#3E7A62">
          {Array.from({ length: 16 }, (_, k) => {
            const a = 11 + ((k * 7) % 9), b = 7 + ((k * 5) % 6)
            return <path key={k} d={`M${k * 40 + 6} 156l4-${a} 4 ${a} 3-${b} 4 ${b}z`} />
          })}
          <circle cx="560" cy="150" r="11" />
          <circle cx="572" cy="152" r="8" fill="#4E8A6E" />
        </g>
      </g>
    </ArtSvg>
  )
}
