// Tend "Valley Road": the scene kit, ported by hand from the design's `pano()` (docs/design/tend-valley-road/index.html).
// Flat SVG only: no gradients, blur or outlines. Every builder draws in the design's 156-tall box, where the near
// layer's stop k sits at x = 195 + 150k. Anything scattered comes from a seeded generator, so the valley is the same
// on every phone and every render.
import type { ReactElement } from 'react'
import { LAND } from '../palette'

/** The design box: layers are drawn 156 tall; a 390-wide phone shows stop k's landmark centred at X(k). */
export const BOX_H = 156
export const X = (k: number) => 195 + 150 * k
/** Each layer's drawn width (enough for the phone plus five stops of travel). */
export const LAYER_W = [503, 690, 1140, 1365] as const

/** mulberry32: a small seeded generator, 0 ≤ n < 1. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const f1 = (n: number) => +n.toFixed(1)

/** A two-faced pine: dark left face, lit right face. */
export function Tree({ x, s, c, c2, b = 118 }: { x: number; s: number; c: string; c2: string; b?: number }) {
  return (
    <>
      <path d={`M${x} ${b}l${f1(-13 * s)} 0l${f1(13 * s)} ${f1(-46 * s)}l${f1(13 * s)} ${f1(46 * s)}z`} fill={c} />
      <path d={`M${x} ${b}l0 ${f1(-46 * s)}l${f1(13 * s)} ${f1(46 * s)}z`} fill={c2} />
    </>
  )
}

export function Bush({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={LAND.bush} />
      <circle cx={f1(x + r * 0.8)} cy={y + 2} r={f1(r * 0.75)} fill={LAND.bushLit} />
    </>
  )
}

/** A landmark's shadow on the ground: a flat ellipse leaning away from the sun. `tall` scales the lean. */
export function Shadow({ x, w, dx, tall = 1, y = 118 }: { x: number; w: number; dx: number; tall?: number; y?: number }) {
  const lean = dx * tall
  return <ellipse className="tv-shadow" cx={f1(x + lean / 2)} cy={y + 1.5} rx={f1(w / 2 + Math.abs(lean) / 2)} ry={2.6} fill={LAND.shadow} />
}

/** Layer 1: the far mountains with their lit faces. */
export function FarRidge() {
  return (
    <>
      <path d="M0 116L50 66 96 94 160 46 222 96 276 70 336 104 396 60 452 98 503 78V156H0z" fill={LAND.far} />
      <path d="M160 46l24 40-11 4zM50 66l17 31-8 2zM396 60l19 31-8 4zM276 70l15 27-6 2z" fill={LAND.farLit} />
    </>
  )
}

/** Layer 2: two rolling hill bands and small paired trees. */
export function MidHills() {
  return (
    <>
      <path d="M0 110Q60 82 130 102T260 94T400 104T520 90T690 100V156H0z" fill={LAND.mid} />
      <path d="M0 120Q90 102 180 114T360 108T540 116T690 108V156H0z" fill={LAND.mid2} />
      {[70, 210, 330, 470, 610].map((x) => (
        <g key={x}>
          <path d={`M${x} 112l-6 0 6-20 6 20z`} fill={LAND.midTree} />
          <path d={`M${x + 14} 114l-5 0 5-15 5 15z`} fill={LAND.midTree} />
        </g>
      ))}
    </>
  )
}

/** A swaying crop tuft (the farm's rows and the pond's reeds): sways from its foot. */
function Tuft({ x, y, h, c, delay }: { x: number; y: number; h: number; c: string; delay: number }) {
  return (
    <g className="tv-sway tv-amb" style={{ animationDelay: `${-delay}s` }}>
      <path d={`M${x} ${y}q-1-${h * 0.6} -4-${h}M${x} ${y}q1-${h * 0.6} 4-${h}M${x} ${y}v-${h * 0.8}`} stroke={c} strokeWidth={1.8} strokeLinecap="round" fill="none" />
    </g>
  )
}

/** The Woods: a purple pine cluster with a stump and a bush. */
export function WoodsMark({ dx }: { dx: number }) {
  const x = X(0)
  return (
    <g>
      <Shadow x={x + 4} w={130} dx={dx} tall={1.2} />
      <Tree x={x - 52} s={0.9} c="#7A5BB5" c2="#9A7BD0" />
      <Tree x={x - 26} s={1.3} c="#6A4CA6" c2="#8A6BC6" />
      <Tree x={x + 6} s={1} c="#7A5BB5" c2="#A88BDC" />
      <Tree x={x + 34} s={1.2} c="#6A4CA6" c2="#9A7BD0" />
      <Tree x={x + 60} s={0.8} c="#7A5BB5" c2="#A88BDC" />
      <path d={`M${x - 74} 118v-9h12v9z`} fill="#5E3552" />
      <ellipse cx={x - 68} cy={109} rx={6} ry={2.3} fill="#EBD3E2" />
      <Bush x={x + 92} y={116} r={7} />
    </g>
  )
}

/** The Farm: red barn, cream silo, windmill, a fence and a row of swaying crops. */
export function FarmMark({ dx }: { dx: number }) {
  const x = X(1)
  return (
    <g>
      <Shadow x={x - 2} w={96} dx={dx} tall={1.3} />
      <rect x={x - 34} y={86} width={46} height={31} fill="#E8705A" />
      <path d={`M${x - 39} 87l28-19 28 19z`} fill="#B8463A" />
      <rect x={x - 17} y={99} width={12} height={18} fill="#FFE9CC" />
      <path d={`M${x - 17} 99l12 18M${x - 5} 99l-12 18`} stroke="#E8705A" strokeWidth={1.5} />
      <rect x={x + 18} y={66} width={15} height={51} rx={2} fill="#FFE9CC" />
      <path d={`M${x + 18} 68q7.5-12 15 0z`} fill="#E8705A" />
      <rect x={x + 48} y={80} width={3} height={37} fill="#FFE9CC" />
      <g className="tv-mill tv-amb" style={{ transformOrigin: `${x + 49.5}px 80px` }}>
        <path d={`M${x + 49.5} 80l-3-17h6zM${x + 49.5} 80l17-3v6zM${x + 49.5} 80l3 17h-6zM${x + 49.5} 80l-17 3v-6z`} fill="#FFF8EA" />
      </g>
      {[-70, -62, -54].map((d) => <rect key={d} x={x + d} y={106} width={2.5} height={11} fill="#FFE9CC" />)}
      <rect x={x - 72} y={109} width={24} height={2} fill="#FFE9CC" />
      {[0, 1, 2, 3, 4].map((k) => <Tuft key={k} x={x + 60 + k * 7} y={118} h={7 + (k % 2) * 2} c="#4E8A5E" delay={k * 0.7} />)}
    </g>
  )
}

/** The Pond: water, a jetty, reeds with a bulrush and a small tree. */
export function PondMark({ dx }: { dx: number }) {
  const x = X(2)
  return (
    <g>
      <ellipse cx={x} cy={128} rx={62} ry={12} fill="#7CC6EA" />
      <ellipse cx={x - 12} cy={126} rx={26} ry={3.5} fill="#C9ECFA" />
      <rect x={x + 16} y={119} width={36} height={4} fill="#C98A6A" />
      <rect x={x + 22} y={119} width={3} height={12} fill="#A86A4A" />
      <rect x={x + 44} y={119} width={3} height={12} fill="#A86A4A" />
      <g className="tv-sway tv-amb" style={{ animationDelay: '-1.2s' }}>
        <path d={`M${x - 50} 122v-18M${x - 44} 122v-13M${x - 56} 122v-11`} stroke="#4E8A5E" strokeWidth={2.5} />
        <ellipse cx={x - 50} cy={103} rx={2.5} ry={5} fill="#8A5A3A" />
      </g>
      <Shadow x={x + 74} w={20} dx={dx} tall={0.8} />
      <Tree x={x + 74} s={0.8} c="#4E8A6A" c2="#6FB088" />
    </g>
  )
}

/** The Mines: an amber mountain, a timbered mouth and an ore cart. */
export function MinesMark({ dx }: { dx: number }) {
  const x = X(3)
  return (
    <g>
      <Shadow x={x} w={132} dx={dx} tall={1.4} />
      <path d={`M${x - 66} 118L${x - 12} 44 ${x + 26} 78 ${x + 66} 118z`} fill="#D9963F" />
      <path d={`M${x - 12} 44l38 34 6 40h-36z`} fill="#F0B95E" />
      <path d={`M${x - 16} 118v-19q11-11 22 0v19z`} fill="#3A2440" />
      <path d={`M${x - 21} 98h32`} stroke="#FFE9CC" strokeWidth={3.5} />
      <path d={`M${x - 21} 98v20M${x + 11} 98v20`} stroke="#FFE9CC" strokeWidth={3} />
      <rect x={x + 26} y={106} width={20} height={10} rx={2} fill="#7A4A6A" />
      <circle cx={x + 31} cy={118} r={3} fill="#23202F" />
      <circle cx={x + 41} cy={118} r={3} fill="#23202F" />
      <path d={`M${x + 28} 106l4-5 5 3 4-4 3 6z`} fill="#B58BE8" />
    </g>
  )
}

/** The Shop: a cream store with a red striped awning and a sign. */
export function ShopMark({ dx }: { dx: number }) {
  const x = X(4)
  return (
    <g>
      <Shadow x={x} w={70} dx={dx} tall={1} />
      <rect x={x - 32} y={80} width={64} height={37} fill="#FFE9CC" />
      <path d={`M${x - 38} 82h76l-7-15h-62z`} fill="#E5524E" />
      <path d={`M${x - 22} 67l-4 15M${x - 8} 67l-1.5 15M${x + 8} 67l1.5 15M${x + 22} 67l4 15`} stroke="#FFE9CC" strokeWidth={5} />
      <rect x={x - 24} y={90} width={18} height={14} fill="#7CC6EA" />
      <rect x={x + 4} y={90} width={15} height={27} fill="#9A78B4" />
      <rect x={x - 14} y={52} width={28} height={12} rx={3} fill="#23202F" />
      <circle cx={x} cy={58} r={3.5} fill="#F8D45A" />
      <Bush x={x - 58} y={116} r={7} />
    </g>
  )
}

/** The Depot: a cream rocket with a teal nose on its pad, crates beside it. */
export function DepotMark({ dx }: { dx: number }) {
  const x = X(5)
  return (
    <g>
      <Shadow x={x} w={100} dx={dx} tall={1.6} y={117} />
      <rect x={x - 48} y={113} width={96} height={6} fill="#5B3A8C" />
      <path d={`M${x} 36q16 20 14 77h-28q-2-57 14-77z`} fill="#FFF1DC" />
      <path d={`M${x} 36q9 11 11 25h-22q2-14 11-25z`} fill="#3FC8BC" />
      <path d={`M${x - 14} 98l-14 15h14zM${x + 14} 98l14 15h-14z`} fill="#E5524E" />
      <circle cx={x} cy={80} r={6} fill="#5B3A8C" />
      <rect x={x + 30} y={99} width={14} height={14} fill="#E9A23B" />
      <rect x={x + 36} y={85} width={14} height={14} fill="#C98A5A" />
      <rect x={x - 48} y={101} width={12} height={12} fill="#E9A23B" />
    </g>
  )
}

/** One landmark per stop, in road order. */
export const LANDMARKS: ReadonlyArray<(p: { dx: number }) => ReactElement> = [WoodsMark, FarmMark, PondMark, MinesMark, ShopMark, DepotMark]

/** Layer 3: the near ground with its rim and every stop's landmark. */
export function NearGround({ dx }: { dx: number }) {
  const ground = 'M0 118Q130 108 260 116T520 112T780 116T1140 112'
  return (
    <>
      <path d={`${ground}V156H0z`} fill={LAND.near} />
      <path d={ground} stroke={LAND.nearRim} strokeWidth={3} fill="none" />
      {LANDMARKS.map((M, k) => <M key={k} dx={dx} />)}
    </>
  )
}

/** Layer 4: front grass blades and bushes, heights from the seed. */
export function FrontGrass({ seed = 7 }: { seed?: number }) {
  const r = seeded(seed)
  const blades = Array.from({ length: 35 }, (_, k) => {
    const a = 11 + Math.floor(r() * 9), b = 7 + Math.floor(r() * 6)
    return <path key={k} d={`M${k * 40 + 6} 156l4-${a} 4 ${a} 3-${b} 4 ${b}z`} fill={LAND.front} />
  })
  return (
    <>
      {blades}
      {[120, 560, 905, 1250].map((x) => (
        <g key={x}>
          <circle cx={x} cy={150} r={11} fill={LAND.front} />
          <circle cx={x + 12} cy={152} r={8} fill={LAND.front2} />
        </g>
      ))}
    </>
  )
}

/** The sun with its two pale rings (drawn at the origin; the panorama moves it). */
export function SunDisc() {
  return (
    <>
      <circle r={47} fill="rgba(255,233,168,.14)" />
      <circle r={34} fill="rgba(255,233,168,.3)" />
      <circle r={25} fill={LAND.sun} />
    </>
  )
}
