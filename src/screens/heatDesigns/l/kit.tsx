// Design L "Dust Rally": the shared craft. A painted desert in blazing light (Scene), worn leather, canvas and riveted
// steel for every panel, rally cars, stencil cards, dials with springing needles. Motion lives in ./dust.css.
import { useId, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import type { HeatCard } from '../../../types/heat'
import { seeded, useSize } from '../f/kit'
import './dust.css'

export { useSize, seeded }
export const FD = `'Barlow Condensed', 'Archivo Narrow', 'Figtree', system-ui, sans-serif`
export const FU = `'Figtree', system-ui, sans-serif`
export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

export const C = {
  night: '#120F2E', indigo: '#231E57', indigo2: '#383283', indigoSoft: '#4A4390',
  sunHot: '#FFFAEA', sun: '#FFE9A8', gold: '#FFC857', ochre: '#E8A03E', terra: '#C85A32', rust: '#8E3B24', rustDeep: '#521F17',
  sand: '#F2D49B', sandLit: '#FBE8BC', sandDeep: '#D2A664', canvas: '#E7D1A0', canvasDeep: '#C9AB72',
  leather: '#6E3B21', leatherLit: '#93552F', leatherDeep: '#3A1D10', steel: '#9AA0B8', steelLit: '#D6D9E8', steelDeep: '#4A4D6B',
  ink: '#2A1B33', inkSoft: '#6A4A46', cactus: '#3F6B58', green: '#3F9B6A', red: '#E4452F',
} as const
export const CAR_COLORS = ['#E8503A', '#2F7BD9', '#FFC24A', '#1FB5A0', '#D8458F', '#F1EBDB'] as const
export const colorOf = (i: number) => CAR_COLORS[((i % 6) + 6) % 6]

/* ------------------------------------------------------------------ surfaces */

const grain = `repeating-linear-gradient(45deg, rgba(255,230,180,.045) 0 1px, transparent 1px 4px), repeating-linear-gradient(-45deg, rgba(0,0,0,.05) 0 1px, transparent 1px 5px)`

/** Worn leather: dark panel with a lit top edge and stitched border (stitching drawn by <Stitch>). */
export const leatherStyle: CSSProperties = {
  background: `${grain}, radial-gradient(130% 100% at 25% 0%, ${C.leatherLit}, ${C.leather} 45%, ${C.leatherDeep})`,
  borderRadius: 16, color: C.sandLit,
  boxShadow: `0 4px 0 ${C.leatherDeep}, 0 14px 24px rgba(10,6,40,.5), inset 0 1.5px 0 rgba(255,210,150,.35), inset 0 -10px 18px rgba(20,8,0,.35)`,
}
/** Sun-bleached canvas: the pale paper-like face for notes and lists. */
export const canvasStyle: CSSProperties = {
  background: `repeating-linear-gradient(0deg, rgba(120,80,30,.07) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(120,80,30,.06) 0 1px, transparent 1px 3px), radial-gradient(120% 100% at 20% 0%, #FFF3D2, ${C.canvas} 60%, ${C.canvasDeep})`,
  borderRadius: 14, color: C.ink,
  boxShadow: `0 3px 0 rgba(90,50,20,.55), 0 12px 22px rgba(10,6,40,.42), inset 0 0 0 1.5px rgba(150,100,50,.4)`,
}
/** Riveted steel plate. */
export const steelStyle: CSSProperties = {
  background: `linear-gradient(180deg, rgba(255,255,255,.28), rgba(255,255,255,0) 36%, rgba(0,0,0,.18)), repeating-linear-gradient(90deg, rgba(255,255,255,.07) 0 1px, transparent 1px 3px), linear-gradient(${C.steelLit}, ${C.steel} 55%, ${C.steelDeep})`,
  borderRadius: 12, color: C.night,
  boxShadow: `0 3px 0 ${C.steelDeep}, 0 10px 18px rgba(10,6,40,.5), inset 0 1.5px 0 rgba(255,255,255,.75), inset 0 0 0 1px rgba(40,40,80,.4)`,
}

export const Rivet = ({ style }: { style?: CSSProperties }) => (
  <i style={{ position: 'absolute', width: 7, height: 7, borderRadius: 7, background: 'radial-gradient(circle at 35% 30%, #fff, #A9AEC6 45%, #50537A)', boxShadow: '0 1px 1px rgba(0,0,0,.55)', ...style }} />
)
/** a stitched seam just inside the edge */
export const Stitch = ({ inset = 5, color = 'rgba(255,214,150,.55)', radius = 12 }: { inset?: number; color?: string; radius?: number }) => (
  <i style={{ position: 'absolute', inset, borderRadius: radius, border: `1.5px dashed ${color}`, pointerEvents: 'none' }} />
)

/* ------------------------------------------------------------------ small icons */

export function Flame({ size = 22, hot = true, still }: { size?: number; hot?: boolean; still?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 24 28" style={{ display: 'block', overflow: 'visible' }}>
      <defs><linearGradient id={`fl${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={hot ? '#FF5A1F' : '#C85A32'} /><stop offset=".55" stopColor="#FFA52E" /><stop offset="1" stopColor="#FFE680" /></linearGradient></defs>
      <g className={still ? undefined : 'dl-flame'}>
        <path d="M12 1c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 1.6-5 3-6.6C9 11 10 12 11 12c-1.2-3.4-.6-7 1-11z" fill={`url(#fl${id})`} />
        <path d="M12 12c.6 3 3.6 4.4 3.6 7.6a3.6 3.6 0 0 1-7.2 0c0-2 1.2-3 2-4.4.5.8 1 1.2 1.6 1.2-.6-1.6-.4-3.2 0-4.4z" fill={C.sunHot} opacity=".95" />
      </g>
    </svg>
  )
}
export const Snow = ({ size = 20, color = '#DFF3FF' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" /></svg>
)
export const Chevrons = ({ size = 22, color = C.night }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6l7 6-7 6M12 6l7 6-7 6" /></svg>
)
export const Pulse = ({ size = 22, color = C.night }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 13h4l2.5-7 4 14 3-9 1.5 2H22" /></svg>
)
export const Gauge = ({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round"><path d="M3.5 18a9 9 0 1 1 17 0" /><path d="M12 15l4-5" /></svg>
)

/* ------------------------------------------------------------------ cars */

/** A rally car seen from above, nose up, drawn in a 5 x 10 box centred on 0,0 (units of the circuit map). */
export function CarShape({ color, number }: { color: string; number?: number }) {
  return (
    <g>
      <ellipse cx="0.5" cy="1.1" rx="3.2" ry="5.4" fill="rgba(20,10,60,.38)" />
      {[[-2.6, -3.1], [2.6, -3.1], [-2.7, 3.2], [2.7, 3.2]].map(([x, y], i) => <rect key={i} x={x - 0.65} y={y - 1.2} width="1.3" height="2.4" rx=".5" fill="#1B1440" />)}
      <path d="M-2.2 -4.4 Q0 -5.6 2.2 -4.4 L2.5 -1.6 L2.4 3.6 Q2.4 4.7 0 4.8 Q-2.4 4.7 -2.4 3.6 L-2.5 -1.6 Z" fill={color} stroke="rgba(30,10,40,.55)" strokeWidth=".3" />
      <path d="M-1.9 -4 Q0 -4.9 1.9 -4 L1.9 -2.6 L-1.9 -2.6 Z" fill="rgba(255,255,255,.26)" />
      <path d="M-1.6 -1.9 L1.6 -1.9 L1.35 0.55 L-1.35 0.55 Z" fill="#1E1844" />
      <path d="M-1.5 -1.7 L-0.1 -1.7 L-0.6 0.1 L-1.2 0.1 Z" fill="rgba(255,255,255,.35)" />
      <rect x="-.55" y="-4.5" width="1.1" height="9.3" fill="rgba(255,255,255,.55)" />
      <rect x="-2.5" y="4" width="5" height="1" rx=".4" fill="rgba(25,12,50,.75)" />
      <circle cx="0" cy="2.3" r="1.1" fill="#fff" opacity=".92" />
      {number !== undefined && <text x="0" y="2.75" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize="1.55" fill="#1B1440">{number}</text>}
      <circle cx="-1.6" cy="-4.6" r=".5" fill="#FFF3B0" /><circle cx="1.6" cy="-4.6" r=".5" fill="#FFF3B0" />
    </g>
  )
}
export const CarIcon = ({ color, size = 20 }: { color: string; size?: number }) => (
  <svg width={size * 0.58} height={size} viewBox="-3.4 -6.4 6.8 12.8" style={{ display: 'block', flex: 'none', overflow: 'visible' }}><CarShape color={color} /></svg>
)

/* ------------------------------------------------------------------ the painted desert */

const mesaPath = (x: number, w: number, h: number, base: number, notch = 0.55) =>
  `M${x - w / 2 - h * 0.3} ${base} L${x - w / 2} ${base - h * notch} L${x - w / 2 + 5} ${base - h * (notch + 0.04)} L${x - w / 2 + 8} ${base - h} L${x + w / 2 - 8} ${base - h} L${x + w / 2 - 5} ${base - h * (notch + 0.1)} L${x + w / 2} ${base - h * notch} L${x + w / 2 + h * 0.34} ${base}Z`

const TILE = 600
function farLayer(): ReactNode {
  const r = seeded(5)
  const out: string[] = []
  for (let i = 0; i < 6; i++) { const x = 40 + i * 100 + r() * 30; out.push(mesaPath(x, 26 + r() * 40, 42 + r() * 50, 120, 0.4 + r() * 0.2)) }
  return <path d={out.join('')} />
}
function midLayer() {
  const r = seeded(17)
  const parts: string[] = []
  const xs = [60, 190, 330, 450, 560]
  xs.forEach((x, i) => parts.push(mesaPath(x, 30 + r() * 44, 56 + r() * 56, 150, 0.45 + (i % 2) * 0.1)))
  // a natural arch: a fat butte with an eye cut through it
  const arch = `M388 150 L392 92 Q396 66 440 62 Q486 66 490 92 L494 150 L470 150 L468 108 Q464 92 440 90 Q416 92 412 108 L410 150 Z`
  return { mesas: parts.join(''), arch }
}
function duneLayer(seed: number, amp: number, h: number, waves: number) {
  const r = seeded(seed)
  const pts: [number, number][] = []
  const n = waves
  for (let i = 0; i <= n; i++) pts.push([(i / n) * TILE, h * (0.35 + 0.65 * r())])
  pts[n] = [TILE, pts[0][1]]
  let d = `M0 ${h}L0 ${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]
    const cx = x0 + (x1 - x0) * 0.62
    d += `Q${cx} ${Math.min(y0, y1) - amp * (0.4 + r() * 0.6)} ${x1} ${y1}`
  }
  const crest = d.replace(`M0 ${h}L0`, 'M0')
  return { fill: `${d}L${TILE} ${h}Z`, crest }
}

export interface SceneProps { horizon?: number; camp?: boolean; dim?: number; sunX?: number }

/** The full-bleed painted backdrop: sky, giant low sun with breathing rays, far and mid mesas, a rock arch, three drifting
 *  dune layers, heat shimmer at the horizon, floating dust, a tumbleweed. Fills its parent. */
export function Scene({ horizon = 0.3, camp = false, dim = 0.35, sunX = 0.66 }: SceneProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const uid = useId().replace(/:/g, '')
  const far = useMemo(farLayer, [])
  const mid = useMemo(midLayer, [])
  const d1 = useMemo(() => duneLayer(3, 18, 90, 5), [])
  const d2 = useMemo(() => duneLayer(8, 22, 110, 4), [])
  const d3 = useMemo(() => duneLayer(21, 26, 130, 3), [])
  const motes = useMemo(() => { const r = seeded(9); return Array.from({ length: 16 }, () => ({ x: r(), y: 0.2 + r() * 0.75, s: 4 + r() * 8, d: 8 + r() * 10, dl: -r() * 14 })) }, [])
  const hz = h * horizon
  const sunR = Math.max(44, Math.min(w * 0.26, hz * 0.8))
  const tileW = w
  const farH = Math.min(hz * 0.62, 120), midH = Math.min(hz * 0.8, 160)
  const dH1 = Math.min(h * 0.1, 90), dH2 = Math.min(h * 0.13, 120), dH3 = Math.min(h * 0.17, 150)
  const tile = (inner: (key: number) => ReactNode, vbH: number, height: number, top: number, dur: number, opacity = 1) => (
    <div className="dl-drift" style={{ top, height, ['--d' as string]: `${dur}s`, opacity, display: 'flex' }}>
      {[0, 1].map((i) => (
        <svg key={i} width={tileW} height={height} viewBox={`0 0 ${TILE} ${vbH}`} preserveAspectRatio="none" style={{ flex: 'none', display: 'block' }}>{inner(i)}</svg>
      ))}
    </div>
  )
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.night, pointerEvents: 'none' }} aria-hidden>
      {w > 0 && (
        <>
          {/* sky */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hz + 4, background: 'linear-gradient(180deg, #17123E 0%, #3A2670 26%, #A0467C 56%, #F0875A 80%, #FFD38A 96%, #FFE9B0 100%)' }} />
          {/* sun: glow, spinning rays, disc */}
          <div className="dl-sunglow" style={{ left: w * sunX, top: hz * 0.84, width: sunR * 4.4, height: sunR * 4.4, background: 'radial-gradient(circle, rgba(255,235,170,.85) 0%, rgba(255,170,90,.38) 28%, rgba(255,110,80,0) 66%)' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hz + 4, overflow: 'hidden' }}>
            <div className="dl-rays-b" style={{ position: 'absolute', left: w * sunX, top: hz * 0.84, width: 0, height: 0 }}>
              <div className="dl-rays" style={{ left: 0, top: 0, width: sunR * 6.4, height: sunR * 6.4, background: 'repeating-conic-gradient(from 0deg, rgba(255,236,170,.34) 0deg 4deg, transparent 4deg 15deg)', WebkitMaskImage: 'radial-gradient(circle, #000 8%, transparent 66%)', maskImage: 'radial-gradient(circle, #000 8%, transparent 66%)' }} />
            </div>
            <div style={{ position: 'absolute', left: w * sunX - sunR * 0.62, top: hz * 0.84 - sunR * 0.62, width: sunR * 1.24, height: sunR * 1.24, borderRadius: '50%', background: `radial-gradient(circle at 42% 38%, ${C.sunHot} 0%, #FFF0B8 38%, ${C.gold} 78%, #FFA73A 100%)`, boxShadow: '0 0 40px 14px rgba(255,214,120,.65)' }} />
          </div>
          {/* far haze mesas */}
          <svg style={{ position: 'absolute', left: 0, top: hz - farH, display: 'block' }} width={0} height={0}><defs>
            <linearGradient id={`fm${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5A3F93" /><stop offset=".75" stopColor="#B55F86" /><stop offset="1" stopColor="#F3A06E" /></linearGradient>
            <linearGradient id={`mm${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7C2F3E" /><stop offset=".5" stopColor="#C4563A" /><stop offset="1" stopColor="#F08F55" /></linearGradient>
            <linearGradient id={`st${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="150" spreadMethod="repeat"><stop offset="0" stopColor="rgba(255,190,120,.0)" /><stop offset=".22" stopColor="rgba(255,190,120,.0)" /><stop offset=".23" stopColor="rgba(255,200,130,.22)" /><stop offset=".4" stopColor="rgba(255,200,130,.22)" /><stop offset=".41" stopColor="rgba(60,10,40,.2)" /><stop offset=".6" stopColor="rgba(60,10,40,.2)" /><stop offset=".61" stopColor="rgba(0,0,0,0)" /></linearGradient>
            <linearGradient id={`d1${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD58A" /><stop offset="1" stopColor="#E08A47" /></linearGradient>
            <linearGradient id={`d2${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F29D54" /><stop offset=".6" stopColor="#C8602F" /><stop offset="1" stopColor="#7A3342" /></linearGradient>
            <linearGradient id={`d3${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B04A33" /><stop offset=".5" stopColor="#5B2A4C" /><stop offset="1" stopColor="#1C1646" /></linearGradient>
          </defs></svg>
          {tile(() => <g fill={`url(#fm${uid})`} opacity=".85">{far}</g>, 120, farH, hz - farH + 1, 260, 1)}
          {tile(() => <g><g fill={`url(#mm${uid})`}><path d={mid.mesas} /><path d={mid.arch} fillRule="evenodd" /></g><g fill={`url(#st${uid})`}><path d={mid.mesas} /><path d={mid.arch} fillRule="evenodd" /></g></g>, 150, midH, hz - midH + 2, 190)}
          {/* horizon ground */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: hz, bottom: 0, background: 'linear-gradient(180deg, #F6C87F 0%, #E58E49 18%, #B4502F 46%, #4A2550 78%, #1B1546 100%)' }} />
          {/* heat shimmer */}
          <div className="dl-shimmer" style={{ position: 'absolute', left: 0, right: 0, top: hz - 10, height: 22, overflow: 'hidden' }}>
            {[0, 1, 2, 3, 4].map((i) => <i key={i} className="dl-haze" style={{ top: 2 + i * 4, ['--d' as string]: `${5 + i * 1.3}s`, ['--dl' as string]: `${-i * 1.2}s`, opacity: 0.8 }} />)}
          </div>
          {tile(() => <g><path d={d1.fill} fill={`url(#d1${uid})`} /><path d={d1.crest} fill="none" stroke="rgba(255,244,200,.8)" strokeWidth="1.6" /></g>, 90, dH1, hz + 6, 130, 0.95)}
          {camp && <Camp w={w} y={hz + 6} />}
          {tile(() => <g><path d={d2.fill} fill={`url(#d2${uid})`} /><path d={d2.crest} fill="none" stroke="rgba(255,206,130,.7)" strokeWidth="1.8" /></g>, 110, dH2, hz + dH1 * 0.7, 80, 0.97)}
          {tile(() => <g><path d={d3.fill} fill={`url(#d3${uid})`} /><path d={d3.crest} fill="none" stroke="rgba(255,150,90,.55)" strokeWidth="2" />
            <Saguaro x={70} y={64} s={1.1} /><Saguaro x={188} y={88} s={0.7} flip /><Saguaro x={430} y={58} s={1.25} /><Saguaro x={540} y={92} s={0.6} flip /></g>, 130, dH3, hz + dH1 + dH2 * 0.5, 46)}
          {/* the lower dark: panels sit here */}
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: hz + dH1, background: `linear-gradient(180deg, rgba(18,15,46,0), rgba(18,15,46,${dim}) 45%, rgba(18,15,46,${dim + 0.22}))` }} />
          {/* dust motes in the light */}
          {motes.map((m, i) => <i key={i} className="dl-mote" style={{ left: `${m.x * 100}%`, top: m.y * h, width: m.s, height: m.s, ['--d' as string]: `${m.d}s`, ['--dl' as string]: `${m.dl}s` }} />)}
          {/* a tumbleweed in the foreground */}
          <div className="dl-weed-run" style={{ top: hz + dH1 + dH2 * 0.6 - 8, height: 28, ['--dl' as string]: '-7s' }}>
            <div className="dl-weed-hop" style={{ width: 24, height: 24 }}>
              <svg className="dl-weed-rot" width="24" height="24" viewBox="-12 -12 24 24" fill="none" stroke="#2A1638" strokeWidth="1.4" strokeLinecap="round">
                <circle r="9.5" strokeOpacity=".9" /><path d="M-9 -2Q0 -9 9 -2M-8 4Q0 -2 8 5M-3 -9Q4 0 -3 9M3 -9Q-5 1 4 9M-9 0H9M0 -9V9" strokeOpacity=".8" />
              </svg>
            </div>
          </div>
          {/* vignette */}
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 90% at 50% 40%, rgba(0,0,0,0) 55%, rgba(14,8,40,.5) 100%)' }} />
        </>
      )}
    </div>
  )
}

function Saguaro({ x, y, s = 1, flip }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} fill="#17123A">
      <rect x="-3.5" y="-46" width="7" height="46" rx="3.5" />
      <path d="M-3.5 -20 H-10 a3 3 0 0 1 -3 -3 V-34 a3.2 3.2 0 0 1 6.4 0 V-25 H-3.5Z" />
      <path d="M3.5 -26 H10 a3 3 0 0 0 3 -3 V-39 a3.2 3.2 0 0 0 -6.4 0 V-31 H3.5Z" />
      <rect x="-3.5" y="-46" width="2" height="46" fill="rgba(255,150,90,.28)" />
    </g>
  )
}

/** The service camp: striped tents, bunting, a car under the awning. */
function Camp({ w, y }: { w: number; y: number }) {
  const s = Math.min(1.25, w / 400)
  const tent = (x: number, col: string, big = 1) => (
    <g transform={`translate(${x} 0) scale(${big})`}>
      <path d="M-26 0 L0 -34 L26 0Z" fill="#F7E7C0" />
      {[-20, -8, 4, 16].map((o, i) => <path key={o} d={`M${o} 0 L0 -34 L${o + 8} 0Z`} fill={i % 2 ? '#F7E7C0' : col} opacity={i % 2 ? 0 : 1} />)}
      <path d="M0 -34 L26 0 L8 0Z" fill="rgba(60,20,60,.38)" />
      <path d="M-5 0 L0 -13 L5 0Z" fill="#2A1236" />
      <rect x="-1" y="-42" width="2" height="9" fill="#5A3A28" /><path d="M1 -42 L12 -39 L1 -36Z" fill={col} />
    </g>
  )
  return (
    <svg style={{ position: 'absolute', left: 0, top: y - 42 * s, display: 'block' }} width={w} height={60 * s + 20} viewBox={`0 -44 ${w / s} ${60 + 20 / s}`}>
      <g transform={`translate(${(w / s) * 0.1} 20)`}>{tent(0, C.terra, 1)}</g>
      <g transform={`translate(${(w / s) * 0.27} 22)`}>{tent(0, '#2F7BD9', 0.8)}</g>
      <g transform={`translate(${(w / s) * 0.34} 18)`}>
        <path d="M-6 -22 H44 L38 -30 H0Z" fill="#E8503A" /><path d="M-6 -22 H44 V-19 H-6Z" fill="#8E2A1E" /><rect x="-4" y="-19" width="2" height="19" fill="#5A3A28" /><rect x="40" y="-19" width="2" height="19" fill="#5A3A28" />
        <g transform="translate(18 -4) scale(1.5)"><rect x="-10" y="-3" width="20" height="4.4" rx="1.8" fill="#FFC24A" /><path d="M-5 -3 L-3 -7 H4 L7 -3Z" fill="#1E1844" /><circle cx="-6" cy="1.6" r="2" fill="#120F2E" /><circle cx="6.4" cy="1.6" r="2" fill="#120F2E" /></g>
      </g>
      <path d={`M${(w / s) * 0.08} -26 Q${(w / s) * 0.3} -12 ${(w / s) * 0.56} -28`} fill="none" stroke="#2A1236" strokeWidth=".9" />
      {Array.from({ length: 9 }, (_, i) => { const t = i / 8; const px = (w / s) * (0.08 + 0.48 * t); const py = -26 + Math.sin(t * Math.PI) * 11 + (t - 0.5) * 1; return <path key={i} d={`M${px - 3} ${py} L${px + 3} ${py} L${px} ${py + 6}Z`} fill={['#E8503A', '#FFC24A', '#F1EBDB', '#1FB5A0'][i % 4]} /> })}
      <g transform={`translate(${(w / s) * 0.8} 20)`}>{tent(0, '#D8458F', 0.9)}</g>
    </svg>
  )
}

/* ------------------------------------------------------------------ a dial with a springing needle */

export function Dial({ value, max, size, label, display, sub, redTo, range, glow }: { value: number; max: number; size: number; label: string; display: string; sub?: string; redTo?: number; range?: [number, number]; glow?: boolean }) {
  const id = useId().replace(/:/g, '')
  const A0 = -128, A1 = 128
  const ang = (v: number) => A0 + (Math.max(0, Math.min(max, v)) / max) * (A1 - A0)
  const pol = (a: number, r: number) => [50 + r * Math.sin((a * Math.PI) / 180), 50 - r * Math.cos((a * Math.PI) / 180)] as const
  const arc = (a: number, b: number, r: number) => { const [x0, y0] = pol(a, r), [x1, y1] = pol(b, r); return `M${x0} ${y0}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1} ${y1}` }
  const step = max > 8 ? max / 4 : 1
  const ticks = []
  for (let v = 0; v <= max + 0.001; v += max > 8 ? max / 20 : 1) ticks.push(v)
  return (
    <div style={{ width: size, flex: 'none', position: 'relative', textAlign: 'center' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <radialGradient id={`bz${id}`} cx=".35" cy=".25" r=".9"><stop offset="0" stopColor="#FFF2CF" /><stop offset=".4" stopColor="#E3A650" /><stop offset="1" stopColor="#6E3B21" /></radialGradient>
          <radialGradient id={`fc${id}`} cx=".5" cy=".4" r=".7"><stop offset="0" stopColor="#3B3586" /><stop offset="1" stopColor="#120F2E" /></radialGradient>
        </defs>
        <circle cx="50" cy="52" r="48" fill="rgba(10,6,40,.5)" />
        <circle cx="50" cy="50" r="48" fill={`url(#bz${id})`} />
        <circle cx="50" cy="50" r="41.5" fill={`url(#fc${id})`} stroke="#4A2C16" strokeWidth="1.5" />
        {glow && <circle cx="50" cy="50" r="40" fill="none" stroke="#FFD27A" strokeOpacity=".7" strokeWidth="2.2" />}
        {redTo !== undefined && <path d={arc(A0, ang(redTo), 36)} fill="none" stroke={C.red} strokeWidth="4" strokeLinecap="round" opacity=".9" />}
        {range && range[1] > range[0] && <path d={arc(ang(range[0]), ang(range[1]), 33)} fill="none" stroke="#FFE9A8" strokeOpacity=".8" strokeWidth="3.4" strokeLinecap="round" />}
        {ticks.map((v, i) => { const [x0, y0] = pol(ang(v), 38), [x1, y1] = pol(ang(v), Number.isInteger(v / step) ? 31 : 34.5); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={Number.isInteger(v / step) ? '#FFE9B8' : 'rgba(255,230,180,.6)'} strokeWidth={Number.isInteger(v / step) ? 1.8 : 1} /> })}
        <text x="50" y="74" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={sub ? 16 : 20} fill="#FFFAEA" style={{ letterSpacing: 0.5 }}>{display}</text>
        <text x="50" y="85" textAnchor="middle" fontFamily={FD} fontWeight={700} fontSize="7.5" fill="#F3B76B" style={{ letterSpacing: 1.8 }}>{label}</text>
        <g className="dl-needle" style={{ transform: `rotate(${ang(value)}deg)` }}>
          <path d="M48.6 56 L50 14 L51.4 56Z" fill="#FF5A32" /><path d="M50 14 L51.4 56 H50Z" fill="#B82E16" />
        </g>
        <circle cx="50" cy="50" r="5.4" fill="#2A1B33" stroke="#E3A650" strokeWidth="1.6" /><circle cx="49" cy="49" r="1.6" fill="rgba(255,255,255,.7)" />
        <path d="M14 36 A40 40 0 0 1 50 10" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ cards */

const FACE: Record<string, { top: string; bot: string; num: string }> = {
  s1: { top: '#F6E2B2', bot: '#E0BF84', num: '#8A5A2A' },
  s2: { top: '#F4CC84', bot: '#DC9B48', num: '#7A3D18' },
  s3: { top: '#EE9A62', bot: '#C85A32', num: '#4E1A10' },
  s4: { top: '#D9583B', bot: '#8E2A1E', num: '#FFF2D2' },
}

/** One playing card, worn: canvas for speed, steel for the 0 and 5 upgrades, a black heat-glow card, a hazard-striped stress card. */
export function HeatCardFace({ kind, w, selected, order, dim, delay = 0, rot = 0, onClick, still, lift = 0 }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; delay?: number; rot?: number; onClick?: () => void; still?: boolean; lift?: number }) {
  const h = Math.round(w * 1.42)
  const f = FACE[kind]
  const big = w >= 40
  const num = kind === 'u0' ? '0' : kind === 'u5' ? '5' : kind.startsWith('s') ? kind.slice(1) : ''
  const r = w * 0.13
  const inner: ReactNode = (() => {
    if (kind === 'H') return (
      <>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(90% 70% at 50% 62%, rgba(255,120,40,.55), transparent 70%)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: '14%', display: 'flex', justifyContent: 'center' }}><Flame size={w * 0.58} still={still} /></div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '10%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.22, letterSpacing: 1.5, color: '#FFE6B0' }}>HEAT</div>}
      </>
    )
    if (kind === 'X') return (
      <>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '16%', overflow: 'hidden', background: '#FFC857' }}><div className="dl-hazard" style={{ position: 'absolute', inset: '0 -24px', background: `repeating-linear-gradient(-45deg, #2A1B33 0 6px, transparent 6px 12px)` }} /></div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '16%', overflow: 'hidden', background: '#FFC857' }}><div className="dl-hazard" style={{ position: 'absolute', inset: '0 -24px', background: `repeating-linear-gradient(-45deg, #2A1B33 0 6px, transparent 6px 12px)` }} /></div>
        <svg viewBox="0 0 40 52" style={{ position: 'absolute', left: '12%', top: '20%', width: '76%', height: '60%', opacity: .8 }}>
          <path d="M20 1 L15 14 L24 20 L13 32 L22 38 L17 51" fill="none" stroke="#FF6A3A" strokeWidth="2.2" strokeLinejoin="round" /><path d="M20 1 L15 14 L24 20 L13 32 L22 38 L17 51" fill="none" stroke="#FFE9B0" strokeWidth=".8" strokeLinejoin="round" />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '38%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.46, lineHeight: 1, color: '#FFE9B0', textShadow: '0 2px 0 #7A1E10' }}>?</div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '19%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.15, letterSpacing: 1.4, color: '#FFD9A0', textShadow: '0 1px 2px #000' }}>STRESS</div>}
      </>
    )
    const metal = kind === 'u0' || kind === 'u5'
    return (
      <>
        {metal && <><Rivet style={{ left: 3, top: 3, transform: 'scale(.8)' }} /><Rivet style={{ right: 3, top: 3, transform: 'scale(.8)' }} /><Rivet style={{ left: 3, bottom: 3, transform: 'scale(.8)' }} /><Rivet style={{ right: 3, bottom: 3, transform: 'scale(.8)' }} /></>}
        <div style={{ position: 'absolute', left: w * 0.08, top: h * 0.05, fontFamily: FD, fontWeight: 800, fontSize: w * 0.26, lineHeight: 1, color: metal ? '#2A2D55' : f.num }}>{num}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '15%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.74, lineHeight: 1, color: metal ? '#2A2D55' : f.num, textShadow: metal ? '0 1px 0 rgba(255,255,255,.7)' : kind === 's4' ? '0 2px 0 rgba(0,0,0,.35)' : '0 2px 0 rgba(255,255,255,.35)', letterSpacing: -1 }}>{num}</div>
        {!metal && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '8%', display: 'flex', justifyContent: 'center', color: f.num, opacity: 0.85 }}><Gauge size={w * 0.26} /></div>}
        {metal && big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '9%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.15, letterSpacing: 1.6, color: '#3A3E70' }}>UPGRADE</div>}
      </>
    )
  })()
  const bg = kind === 'H' ? 'linear-gradient(180deg, #2B2160, #0F0B26)' : kind === 'X' ? 'linear-gradient(180deg, #5A2A3A, #2A1226)' : kind === 'u0' || kind === 'u5' ? `linear-gradient(180deg, ${C.steelLit}, ${C.steel} 60%, ${C.steelDeep})` : `repeating-linear-gradient(0deg, rgba(120,70,20,.09) 0 1px, transparent 1px 3px), linear-gradient(180deg, ${f.top}, ${f.bot})`
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className={still ? undefined : 'dl-card'} aria-label={`card ${kind}`}
      style={{ ['--i' as string]: delay, ['--rot' as string]: `${rot}deg`, ['--ty' as string]: `${selected ? -Math.max(10, w * 0.26) : lift}px`, position: 'relative', width: w, height: h, flex: 'none', padding: 0, border: 0, background: 'none', cursor: onClick ? 'pointer' : 'default', transformOrigin: '50% 100%',
        transform: still ? `translateY(${selected ? -w * 0.26 : lift}px) rotate(${rot}deg)` : undefined, zIndex: selected ? 5 : 1, filter: dim ? 'saturate(.35) brightness(.7)' : undefined }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: r, background: bg, overflow: 'hidden',
        boxShadow: selected ? `0 0 0 2.5px #FFE9A8, 0 0 20px 5px rgba(255,190,80,.75), 0 10px 14px rgba(10,6,40,.5)` : `0 0 0 1.5px ${C.leatherDeep}, 0 4px 6px rgba(10,6,40,.5), inset 0 0 0 1px rgba(255,255,255,.28), inset 0 -8px 12px rgba(80,30,0,.16)` }}>
        {inner}
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 40% at 25% 8%, rgba(255,255,255,.34), transparent 70%)', pointerEvents: 'none' }} />
      </div>
      {selected && order !== undefined && order > 0 && <span style={{ position: 'absolute', top: -7, right: -4, width: 18, height: 18, borderRadius: 18, background: C.gold, color: C.night, fontFamily: FD, fontWeight: 800, fontSize: 12, lineHeight: '18px', textAlign: 'center', boxShadow: '0 2px 0 #9A5E0A, 0 0 8px rgba(255,200,80,.9)', zIndex: 2 }}>{order}</span>}
    </button>
  )
}

/* ------------------------------------------------------------------ buttons */

export function PlateButton({ children, big, tone = 'sun', disabled, onClick, style }: { children: ReactNode; big?: boolean; tone?: 'sun' | 'steel' | 'green' | 'leather'; disabled?: boolean; onClick?: () => void; style?: CSSProperties }) {
  const bg = tone === 'sun' ? 'linear-gradient(180deg, #FFF3C0, #FFC857 45%, #E8903A)' : tone === 'green' ? 'linear-gradient(180deg, #B7F0C0, #4DC58A 50%, #1F8B62)' : tone === 'leather' ? `linear-gradient(180deg, ${C.leatherLit}, ${C.leather})` : `linear-gradient(180deg, ${C.steelLit}, ${C.steel} 60%, ${C.steelDeep})`
  const edge = tone === 'sun' ? '#9A4E0E' : tone === 'green' ? '#0E5A44' : tone === 'leather' ? C.leatherDeep : C.steelDeep
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="dl-btn"
      style={{ position: 'relative', overflow: 'hidden', border: 0, borderRadius: big ? 16 : 12, minHeight: big ? 52 : 44, padding: big ? '0 18px' : '0 12px', fontFamily: FD, fontWeight: 800, fontSize: big ? 21 : 18, letterSpacing: big ? 1.2 : 0.6, textTransform: 'uppercase', cursor: disabled ? 'default' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: tone === 'leather' ? C.sandLit : disabled ? '#6A6585' : tone === 'green' ? '#052A22' : '#3A1606', background: disabled ? 'linear-gradient(180deg, #7C789B, #55517A)' : bg,
        boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.4)' : `0 4px 0 ${edge}, 0 10px 18px rgba(10,6,40,.5), inset 0 1.5px 0 rgba(255,255,255,.8), inset 0 0 0 1px rgba(255,255,255,.2)`, textShadow: disabled || tone === 'leather' ? 'none' : '0 1px 0 rgba(255,255,255,.55)', ...style }}>
      {!disabled && tone === 'sun' && <span className="dl-sheen" />}
      <Rivet style={{ left: 6, top: '50%', marginTop: -3.5, transform: 'scale(.75)' }} /><Rivet style={{ right: 6, top: '50%', marginTop: -3.5, transform: 'scale(.75)' }} />
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>{children}</span>
    </button>
  )
}

/** A rally road sign: a yellow diamond with the corner's Heat-free speed. */
export const Diamond = ({ n, size = 38, hot }: { n: number | string; size?: number; hot?: boolean }) => (
  <span className={hot ? 'dl-flash' : undefined} style={{ position: 'relative', width: size, height: size, flex: 'none', display: 'inline-block' }}>
    <svg width={size} height={size} viewBox="0 0 40 40"><path d="M20 1.5 L38.5 20 L20 38.5 L1.5 20Z" fill="#FFC857" stroke="#2A1B33" strokeWidth="2.4" strokeLinejoin="round" /><path d="M20 6 L34 20 L20 34 L6 20Z" fill="none" stroke="#2A1B33" strokeWidth="1.1" /></svg>
    <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FD, fontWeight: 800, fontSize: size * 0.5, color: '#2A1B33', lineHeight: 1 }}>{n}</span>
  </span>
)

export const sectionLabel: CSSProperties = { fontFamily: FD, fontWeight: 800, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase' }
