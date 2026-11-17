// Designs U and V: the painted world behind every screen. One component, two places: Maple Pass at dusk (red maples, an
// orange sky, a roadside arch, stone lanterns, embers) and Ginkgo Valley at dawn (golden ginkgo, cold blue mist, a temple
// village with a pagoda, rice terraces, cranes, slow rays of light). Parallax ridges drift, leaves fall, lanterns breathe.
import { useId, useMemo, useRef, type ReactNode } from 'react'
import { Leaf, seeded, useSize } from './base'
import { type Theme } from './theme'
import './autumn.css'
import './u.css'

const TILE = 600

function ridge(seed: number, vbH: number, base: number, amp: number, n: number): string {
  const r = seeded(seed)
  const ys: number[] = []
  for (let i = 0; i < n; i++) ys.push(base - amp * (0.2 + 0.8 * r()))
  ys.push(ys[0])
  let d = `M0 ${vbH}L0 ${ys[0]}`
  for (let i = 1; i <= n; i++) {
    const x0 = ((i - 1) / n) * TILE, x1 = (i / n) * TILE
    const peak = Math.min(ys[i - 1], ys[i]) - amp * (0.15 + 0.35 * r())
    d += `Q${x0 + (x1 - x0) * 0.45} ${peak} ${x1} ${ys[i]}`
  }
  return `${d}L${TILE} ${vbH}Z`
}

function trees(t: Theme, seed: number, baseY: number, rMin: number, rMax: number, count: number, far: boolean, trunk = true): ReactNode[] {
  const r = seeded(seed)
  const out: ReactNode[] = []
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.3 + r() * 0.5) / count) * TILE
    const R = rMin + r() * (rMax - rMin)
    const y = baseY - R * (0.7 + r() * 0.5)
    const c1 = t.leaves[Math.floor(r() * t.leaves.length)], c2 = t.leaves[Math.floor(r() * t.leaves.length)]
    if (t.id === 'usa') {
      out.push(
        <g key={i} opacity={far ? 0.85 : 1}>
          {trunk && <path d={`M${x - R * 0.06} ${baseY + R * 0.4} L${x - R * 0.04} ${y + R * 0.4} L${x + R * 0.04} ${y + R * 0.4} L${x + R * 0.07} ${baseY + R * 0.4}Z`} fill={far ? '#4B2A3E' : '#2A1418'} />}
          <circle cx={x} cy={y + R * 0.12} r={R * 0.95} fill={far ? '#6B2C46' : '#5A1818'} />
          <circle cx={x - R * 0.5} cy={y + R * 0.2} r={R * 0.62} fill={c1} />
          <circle cx={x + R * 0.5} cy={y + R * 0.15} r={R * 0.66} fill={c2} />
          <circle cx={x} cy={y - R * 0.22} r={R * 0.7} fill={c1} />
          <circle cx={x + R * 0.3} cy={y - R * 0.38} r={R * 0.42} fill={far ? '#FFB86E' : '#FFD46A'} opacity=".78" />
          <circle cx={x - R * 0.35} cy={y - R * 0.05} r={R * 0.2} fill="#FFB070" opacity=".5" />
          <circle cx={x + R * 0.12} cy={y + R * 0.1} r={R * 0.28} fill="rgba(255,236,170,.35)" />
        </g>,
      )
    } else {
      out.push(
        <g key={i} opacity={far ? 0.82 : 1}>
          {trunk && <path d={`M${x - R * 0.07} ${baseY + R * 0.5} L${x - R * 0.05} ${y + R * 0.5} L${x + R * 0.05} ${y + R * 0.5} L${x + R * 0.08} ${baseY + R * 0.5}Z`} fill={far ? '#7E8C8A' : '#6B5A48'} />}
          <ellipse cx={x} cy={y + R * 0.1} rx={R * 0.82} ry={R * 1.12} fill={far ? '#C9A646' : '#B07F1E'} />
          <ellipse cx={x - R * 0.3} cy={y + R * 0.2} rx={R * 0.5} ry={R * 0.78} fill={c1} />
          <ellipse cx={x + R * 0.34} cy={y + R * 0.1} rx={R * 0.5} ry={R * 0.8} fill={c2} />
          <ellipse cx={x - R * 0.05} cy={y - R * 0.3} rx={R * 0.46} ry={R * 0.6} fill={c1} />
          <ellipse cx={x - R * 0.22} cy={y - R * 0.45} rx={R * 0.2} ry={R * 0.3} fill="#FFFBD0" opacity=".7" />
          <circle cx={x + R * 0.25} cy={y + R * 0.3} r={R * 0.16} fill="#FFF0A0" opacity=".45" />
        </g>,
      )
    }
  }
  return out
}

export function Pagoda({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-22" y="-3" width="44" height="6" fill="#3B4A62" />
      {[0, 1, 2, 3, 4].map((i) => {
        const w = 30 - i * 4.4, yb = -i * 14 - 3
        return (
          <g key={i}>
            <rect x={-w * 0.36} y={yb - 8} width={w * 0.72} height="8" fill="#6A3430" />
            <rect x={-w * 0.12} y={yb - 6.5} width={w * 0.24} height="4.5" fill="#FFD27A" opacity=".92" />
            <path d={`M${-w / 2 - 7} ${yb - 7} Q${-w / 2 + 1} ${yb - 8.5} ${-w * 0.36} ${yb - 11} L${w * 0.36} ${yb - 11} Q${w / 2 - 1} ${yb - 8.5} ${w / 2 + 7} ${yb - 7} Q0 ${yb - 6.5} ${-w / 2 - 7} ${yb - 7}Z`} fill="#2C3A52" />
          </g>
        )
      })}
      <path d="M0 -76 V-92" stroke="#2C3A52" strokeWidth="1.6" />
      <circle cx="0" cy="-86" r="2" fill="#E8B64A" />
    </g>
  )
}
function House({ x, y, w = 22, h = 12 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-h} width={w} height={h} fill="#46586C" />
      <path d={`M${-w / 2 - 4} ${-h} Q0 ${-h - 4} ${w / 2 + 4} ${-h} L${w / 2 - 2} ${-h - 8} L${-w / 2 + 2} ${-h - 8}Z`} fill="#2A3850" />
      <rect x={-w * 0.2} y={-h * 0.7} width={w * 0.16} height={h * 0.4} fill="#FFD27A" />
      <rect x={w * 0.08} y={-h * 0.7} width={w * 0.16} height={h * 0.4} fill="#FFC866" opacity=".85" />
    </g>
  )
}

/** A tile of rice terraces: stacked bands in greens, each with a pale strip of sky caught in the water. */
function terraces(): ReactNode {
  const cols = ['#4C7A5A', '#86A860', '#3F6E58', '#9DB06A', '#2F5F54', '#7FA163']
  const bands: ReactNode[] = []
  for (let k = 0; k < 6; k++) {
    const y0 = 12 + k * 15
    let d = `M0 100L0 ${y0}`
    for (let i = 1; i <= 6; i++) d += `Q${(i - 0.5) * 100} ${y0 - 7 - (k % 2) * 3} ${i * 100} ${y0 + (i % 2 ? 2 : -2) * (k % 3 ? 1 : -1)}`
    d += 'L600 100Z'
    bands.push(<path key={k} d={d} fill={cols[k]} />)
    bands.push(<path key={`h${k}`} d={`M0 ${y0 + 1.5}Q100 ${y0 - 5} 200 ${y0 + 1.5}T400 ${y0 + 1.5}T600 ${y0 + 1.5}`} stroke="#FFE9C8" strokeOpacity=".5" strokeWidth="1.3" fill="none" className="au-shimmer" style={{ ['--ox' as string]: '300px', ['--oy' as string]: `${y0}px`, ['--dl' as string]: `${-k * 0.7}s`, ['--d' as string]: `${3 + k * 0.4}s` }} />)
  }
  return <g>{bands}</g>
}

export interface WorldProps { t: Theme; horizon?: number; dim?: number }

export function World({ t, horizon = 0.3, dim = 0.3 }: WorldProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const uid = useId().replace(/:/g, '')
  const usa = t.id === 'usa'
  const far = useMemo(() => ridge(usa ? 5 : 9, 120, 118, usa ? 78 : 70, 7), [usa])
  const mid = useMemo(() => ridge(usa ? 17 : 21, 150, 148, usa ? 86 : 70, 6), [usa])
  const hills = useMemo(() => ridge(31, 100, 98, 40, 5), [])
  const farTrees = useMemo(() => trees(t, 7, 70, 9, 15, 15, true, false), [t])
  const nearTrees = useMemo(() => trees(t, 23, 74, 13, 22, 16, false), [t])
  const grove = useMemo(() => trees(t, 58, 150, 28, 44, 8, false), [t])
  const front = useMemo(() => trees(t, 41, 150, 26, 42, 7, false), [t])
  const stars = useMemo(() => { const r = seeded(3); return Array.from({ length: 22 }, () => ({ x: r(), y: r() * 0.55, d: 2.5 + r() * 4, dl: -r() * 5 })) }, [])
  const hz = h * horizon
  const sunX = usa ? 0.72 : 0.26
  const sunR = Math.max(32, Math.min(w * 0.15, hz * 0.5))
  const farH = Math.min(hz * 0.62, 130), midH = Math.min(hz * 0.78, 168)
  const tile = (inner: ReactNode, vbH: number, height: number, top: number, dur: number, opacity = 1) => {
    const tw = (TILE * height) / vbH
    const n = Math.ceil(w / tw) + 1
    return (
      <div className="ao-drift" style={{ top, height, opacity, ['--d' as string]: `${dur}s`, ['--tw' as string]: `${tw}px` }}>
        {Array.from({ length: n }, (_, i) => <svg key={i} width={tw} height={height} viewBox={`0 0 ${TILE} ${vbH}`} style={{ flex: 'none', display: 'block' }}>{inner}</svg>)}
      </div>
    )
  }
  const treeH = Math.min(h * 0.17, 150), farTreeH = Math.min(hz * 0.4, 70)
  const m = t.mistRGB
  const k = usa ? 1 : 0.5
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: t.night, pointerEvents: 'none' }} aria-hidden>
      {w > 0 && (
        <>
          <svg width="0" height="0" style={{ position: 'absolute' }}><defs>
            <linearGradient id={`fm${uid}`} x1="0" y1="0" x2="0" y2="1">{usa ? <><stop offset="0" stopColor="#3C4F87" /><stop offset=".7" stopColor="#B86A98" /><stop offset="1" stopColor="#F2A58E" /></> : <><stop offset="0" stopColor="#7C9CC0" /><stop offset=".65" stopColor="#C2D0DE" /><stop offset="1" stopColor="#F3DCD0" /></>}</linearGradient>
            <linearGradient id={`mm${uid}`} x1="0" y1="0" x2="0" y2="1">{usa ? <><stop offset="0" stopColor="#1F4660" /><stop offset=".6" stopColor="#58588A" /><stop offset="1" stopColor="#C77A98" /></> : <><stop offset="0" stopColor="#3E6E7E" /><stop offset=".6" stopColor="#7FA5A6" /><stop offset="1" stopColor="#D3DDD0" /></>}</linearGradient>
            <linearGradient id={`fh${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F2A58E" stopOpacity="0" /><stop offset="1" stopColor="#F2A58E" stopOpacity=".75" /></linearGradient>
            <linearGradient id={`hl${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A3C4C" /><stop offset="1" stopColor="#4A3A66" /></linearGradient>
          </defs></svg>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hz + 4, background: t.sky }} />
          {usa && stars.map((s, i) => <i key={i} className="ao-star" style={{ left: `${s.x * 100}%`, top: s.y * hz, ['--d' as string]: `${s.d}s`, ['--dl' as string]: `${s.dl}s` }} />)}
          <div className="ao-glow" style={{ left: w * sunX, top: hz * 0.9, width: sunR * 5.2, height: sunR * 5.2, background: usa ? 'radial-gradient(circle, rgba(255,214,150,.8) 0%, rgba(255,140,120,.36) 30%, rgba(240,100,140,0) 66%)' : 'radial-gradient(circle, rgba(255,246,210,.95) 0%, rgba(255,214,160,.5) 28%, rgba(255,200,190,0) 66%)' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hz + 4, overflow: 'hidden' }}>
            {!usa && <i className="au-rays" style={{ left: w * sunX, top: hz * 0.9, width: Math.max(w, hz) * 2.4, height: Math.max(w, hz) * 2.4, background: 'repeating-conic-gradient(from 0deg, rgba(255,244,210,0) 0deg 9deg, rgba(255,244,210,.2) 11deg 14deg, rgba(255,244,210,0) 16deg 28deg)', WebkitMaskImage: 'radial-gradient(circle, #000 4%, transparent 60%)', maskImage: 'radial-gradient(circle, #000 4%, transparent 60%)' }} />}
            <div style={{ position: 'absolute', left: w * sunX - sunR, top: hz * 0.9 - sunR, width: sunR * 2, height: sunR * 2, borderRadius: '50%', background: usa ? 'radial-gradient(circle at 42% 38%, #FFF4D0 0%, #FFD39A 40%, #FF9A78 80%, #F0707E 100%)' : 'radial-gradient(circle at 42% 38%, #FFFDF0 0%, #FFF0C0 45%, #FFD9A0 85%, #FFC4A0 100%)', boxShadow: usa ? '0 0 34px 10px rgba(255,170,130,.6)' : '0 0 40px 14px rgba(255,232,180,.7)' }} />
            {[0, 1, 2].map((i) => <i key={i} className="ao-cloud" style={{ left: `${-10 + i * 38}%`, top: hz * (0.28 + i * 0.17), width: w * (0.62 - i * 0.08), height: usa ? 8 + i * 3 : 11 + i * 4, background: usa ? `linear-gradient(90deg, transparent, rgba(255,${170 + i * 20},${170 + i * 10},${0.42 - i * 0.07}), transparent)` : `linear-gradient(90deg, transparent, rgba(255,${240 - i * 12},${230 - i * 20},${0.55 - i * 0.08}), transparent)`, filter: 'blur(2px)', ['--d' as string]: `${70 + i * 25}s`, ['--dl' as string]: `${-i * 17}s` }} />)}
            {!usa && [0, 1].map((k) => (
              <div key={k} className="au-fly" style={{ top: hz * (0.2 + k * 0.16), ['--d' as string]: `${58 + k * 22}s`, ['--dl' as string]: `${-k * 31 - 14}s`, ['--tw' as string]: `${w + 90}px` }}>
                <div className="au-bob" style={{ ['--dl' as string]: `${-k}s` }}>
                  <svg width={70 - k * 16} height="26" viewBox="-40 -14 80 26">
                    {[[0, 0, 1], [-16, 7, 0.8], [15, 8, 0.75], [-30, 14, 0.6], [30, 15, 0.55]].map(([x, y, s], i) => (
                      <path key={i} className="au-flap" style={{ ['--ox' as string]: `${x}px`, ['--oy' as string]: `${y - 2}px`, ['--dl' as string]: `${-i * 0.2}s` }} d={`M${x - 8 * s} ${y + 1} Q${x - 3 * s} ${y - 6 * s} ${x} ${y} Q${x + 3 * s} ${y - 6 * s} ${x + 8 * s} ${y + 1}`} fill="none" stroke="#FFFFFF" strokeOpacity=".92" strokeWidth={1.7 * s} strokeLinecap="round" />
                    ))}
                  </svg>
                </div>
              </div>
            ))}
          </div>
          {tile(<g><path d={far} fill={`url(#fm${uid})`} />{usa && (<g><path d="M214 120 L252 66 L268 74 L300 14 L322 36 L336 28 L372 84 L392 76 L440 120Z" fill={`url(#fm${uid})`} /><path d="M300 14 L322 36 L336 28 L346 44 L336 40 L328 50 L318 42 L308 54 L302 44 L292 50 L286 36Z" fill="#FFD9DC" fillOpacity=".7" /><path d="M300 14 L286 36 L270 72 L252 66 L214 120 L300 120Z" fill="#2A3A78" fillOpacity=".3" /><path d="M210 120 L210 84 L450 84 L450 120Z" fill={`url(#fh${uid})`} /></g>)}</g>, 120, farH, hz - farH + 1, 320)}
          {tile(<g>{farTrees}</g>, 70, farTreeH, hz - farTreeH * 0.55, 260, 0.9)}
          {tile(
            <g>
              <path d={mid} fill={`url(#mm${uid})`} />
              {usa ? (
                <g transform="translate(402 86)">
                  <ellipse cx="0" cy="62" rx="70" ry="64" fill="#244A60" />
                  <g fill="#D03A2A" stroke="#5A0F0A" strokeWidth=".8">
                    <rect x="-26" y="-6" width="5.5" height="58" /><rect x="20.5" y="-6" width="5.5" height="58" />
                    <path d="M-36 -10 Q0 -2 36 -10 L38 -17 Q0 -9 -38 -17Z" /><rect x="-28" y="3" width="56" height="4.5" />
                  </g>
                  <path d="M-36 -10 Q0 -2 36 -10" stroke="#FFC48A" strokeOpacity=".5" fill="none" strokeWidth="1" />
                  {[-44, 44].map((x) => <g key={x} transform={`translate(${x} 34)`}><rect x="-3" y="0" width="6" height="18" fill="#3A3A58" /><rect x="-6" y="-9" width="12" height="9" fill="#FFC66A" /><path d="M-8 -9 L0 -15 L8 -9Z" fill="#3A3A58" /></g>)}
                  <circle cx="-44" cy="25" r="16" fill="rgba(255,190,100,.3)" /><circle cx="44" cy="25" r="16" fill="rgba(255,190,100,.3)" />
                </g>
              ) : (
                <g transform="translate(360 98)">
                  <ellipse cx="0" cy="52" rx="150" ry="52" fill="#5C8886" />
                  <ellipse cx="-4" cy="58" rx="120" ry="40" fill="#6C9A92" />
                  <House x={-86} y={44} w={24} h={12} /><House x={-52} y={40} w={20} h={10} /><House x={62} y={42} w={22} h={11} /><House x={98} y={46} w={26} h={13} />
                  <Pagoda x={4} y={36} s={0.9} />
                  <circle cx="4" cy="-6" r="22" fill="rgba(255,206,120,.2)" />
                </g>
              )}
            </g>,
            150, midH, hz - midH + 2, 210,
          )}
          <div style={{ position: 'absolute', left: 0, right: 0, top: hz, bottom: 0, background: t.ground }} />
          {[0, 1, 2].map((i) => <i key={i} className="ao-mist" style={{ top: hz - 14 + i * 12, height: usa ? 30 - i * 4 : 44 - i * 6, background: `radial-gradient(ellipse at 50% 50%, rgba(${m},${usa ? 0.55 : 0.7}), rgba(${m},0) 70%)`, ['--d' as string]: `${22 + i * 7}s`, ['--dl' as string]: `${-i * 6}s` }} />)}
          {usa
            ? tile(<path d={hills} fill={`url(#hl${uid})`} />, 100, Math.min(h * 0.12, 100), hz + 2, 150)
            : tile(terraces(), 100, Math.min(h * 0.16, 130), hz + 4, 190)}
          {tile(<g>{nearTrees}</g>, 100, Math.min(h * 0.13, 110), hz - Math.min(h * 0.13, 110) * 0.38, 100, 1)}
          <div style={{ position: 'absolute', left: 0, right: 0, top: h * 0.5, height: h * 0.3, background: usa ? 'radial-gradient(ellipse at 50% 60%, rgba(240,140,160,.3), rgba(240,140,160,0) 70%)' : 'radial-gradient(ellipse at 50% 60%, rgba(255,226,160,.3), rgba(255,226,160,0) 70%)' }} />
          {tile(<g>{grove}</g>, 150, Math.min(h * 0.2, 200), h * 0.7 - Math.min(h * 0.2, 200), 120, 0.95)}
          <Road t={t} w={w} y0={hz + treeH * 0.55} h={h} uid={uid} />
          {tile(<g>{front}</g>, 150, treeH * 1.1, h - treeH * 0.95, 70, 0.95)}
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: hz + treeH * 0.4, background: `linear-gradient(180deg, rgba(8,16,28,0), rgba(8,16,28,${dim * 0.5 * k}) 55%, rgba(8,16,28,${(dim + 0.1) * k}))` }} />
          {[0, 1].map((i) => <i key={i} className="ao-mist" style={{ top: hz + treeH * (0.3 + i * 0.9), height: usa ? 34 : 46, background: `radial-gradient(ellipse at 50% 50%, rgba(${usa ? '255,200,220' : '226,238,248'},.5), rgba(${m},0) 70%)`, ['--d' as string]: `${30 + i * 9}s`, ['--dl' as string]: `${-i * 8}s` }} />)}
          <Motes t={t} w={w} h={h} />
          <Leaves t={t} w={w} h={h} count={usa ? 10 : 8} seed={11} />
          <div style={{ position: 'absolute', inset: 0, background: usa ? 'radial-gradient(120% 90% at 50% 40%, rgba(0,0,0,0) 55%, rgba(5,8,24,.55) 100%)' : 'radial-gradient(120% 90% at 50% 40%, rgba(0,0,0,0) 58%, rgba(6,20,34,.5) 100%)' }} />
        </>
      )}
    </div>
  )
}

/** Embers from the lanterns (USA) or motes of morning light (Great Britain), rising. */
export function Motes({ t, w, h }: { t: Theme; w: number; h: number }) {
  const items = useMemo(() => { const r = seeded(t.id === 'usa' ? 71 : 72); return Array.from({ length: 16 }, () => ({ x: r() * w, y: h * (0.45 + r() * 0.5), s: 2 + r() * 3, d: 6 + r() * 7, dl: -r() * 12, mx: (r() - 0.4) * 60, mh: 90 + r() * 190 })) }, [t.id, w, h])
  const usa = t.id === 'usa'
  return (
    <>
      {items.map((m, i) => <i key={i} className="au-mote" style={{ left: m.x, top: m.y, width: m.s, height: m.s, background: usa ? '#FFB45E' : '#FFF1B0', boxShadow: `0 0 ${m.s * 3}px ${m.s}px ${usa ? 'rgba(255,150,60,.7)' : 'rgba(255,236,160,.8)'}`, ['--d' as string]: `${m.d}s`, ['--dl' as string]: `${m.dl}s`, ['--mx' as string]: `${m.mx}px`, ['--mh' as string]: `${m.mh}px` }} />)}
    </>
  )
}

/** Leaves swirling down. USA: red maple, quick and tumbling. Great Britain: gold ginkgo fans, slow and wide-swaying. */
export function Leaves({ t, w, h, count, seed, front }: { t: Theme; w: number; h: number; count: number; seed: number; front?: boolean }) {
  const usa = t.id === 'usa'
  const items = useMemo(() => {
    const r = seeded(seed)
    return Array.from({ length: count }, (_, i) => ({
      x: r() * w, d: (front ? 11 + r() * 8 : 9 + r() * 12) * (usa ? 1 : 1.35), dl: -r() * 20, sw: (usa ? 14 : 24) + r() * 34, sd: (usa ? 2.2 : 3.2) + r() * 2.6, td: (usa ? 3 : 4.5) + r() * 4,
      dx: -(60 + r() * 220) * (usa ? 1 : 0.6), size: front ? 18 + r() * 12 : 9 + r() * 12, c: t.leaves[i % t.leaves.length], k: t.leafKinds[i % t.leafKinds.length], r0: r() * 360, y: r() * h,
    }))
  }, [w, h, count, seed, front, t, usa])
  return (
    <>
      {items.map((l, i) => (
        <div key={i} className="ao-leaf" style={{ left: l.x, ['--H' as string]: `${h + 60}px`, ['--dx' as string]: `${l.dx}px`, ['--d' as string]: `${l.d}s`, ['--dl' as string]: `${l.dl}s`, ['--y' as string]: `${l.y}px`, ['--r0' as string]: `${l.r0}deg`, ['--sw' as string]: `${l.sw}px`, ['--sd' as string]: `${l.sd}s`, ['--td' as string]: `${l.td}s`, opacity: front ? 0.9 : 0.8, pointerEvents: 'none' }}>
          <i><Leaf kind={l.k} color={l.c} size={l.size} /></i>
        </div>
      ))}
    </>
  )
}

/** A road winding down the pass (USA: slate, guard rail, amber line) or the valley (GB: pale gravel, a rope fence, a white line). */
function Road({ t, w, y0, h, uid }: { t: Theme; w: number; y0: number; h: number; uid: string }) {
  const H = h - y0
  if (H < 40) return null
  const usa = t.id === 'usa'
  const N = 28
  const cx = usa ? (u: number) => w * (0.5 + 0.34 * Math.sin(u * 6.3 + 0.9) * (0.25 + u)) : (u: number) => w * (0.5 + 0.3 * Math.sin(u * 4.6 + 2.2) * (0.3 + u * 0.9))
  const hw = (u: number) => 4 + u * w * 0.2
  const py = (u: number) => y0 + H * u ** 1.4
  const L: string[] = [], R: string[] = [], Cn: string[] = [], GL: string[] = [], GR: string[] = [], posts: ReactNode[] = []
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = cx(u), y = py(u), q = hw(u)
    L.push(`${x - q},${y}`); R.push(`${x + q},${y}`); Cn.push(`${x},${y}`)
    GL.push(`${x - q * 1.18 - 2},${y - 2 - u * 5}`); GR.push(`${x + q * 1.18 + 2},${y - 2 - u * 5}`)
    if (i % 4 === 2) for (const s of [-1, 1]) posts.push(<g key={`l${i}${s}`}><circle cx={x + s * (q * 1.18 + 2)} cy={y - 6 - u * 8} r={4 + u * 6} fill={usa ? 'rgba(255,176,90,.18)' : 'rgba(255,230,160,.2)'} /><circle cx={x + s * (q * 1.18 + 2)} cy={y - 6 - u * 8} r={1.6 + u * 2.4} fill={usa ? '#FFD27A' : '#FFF0B8'} /></g>)
    if (i % 2 === 0 && i > 1) for (const s of [-1, 1]) posts.push(<line key={`${i}${s}`} x1={x + s * (q * 1.18 + 2)} y1={y - 2 - u * 5} x2={x + s * (q * 1.18 + 2)} y2={y + 2 + u * 5} stroke={usa ? '#C9D3DC' : '#7A5E40'} strokeWidth={(usa ? 1 : 1.4) + u * 2} strokeOpacity={usa ? 0.7 : 0.9} />)
  }
  const rail = usa ? '#DCE4EA' : '#D8C09A'
  return (
    <>
    <svg style={{ position: 'absolute', left: 0, top: 0 }} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <defs><linearGradient id={`rd${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={y0} x2="0" y2={h}>{usa ? <><stop offset="0" stopColor="#6C5C86" /><stop offset=".35" stopColor="#34405C" /><stop offset="1" stopColor="#1B2638" /></> : <><stop offset="0" stopColor="#DAD6C8" /><stop offset=".35" stopColor="#A4A8A0" /><stop offset="1" stopColor="#5E6C72" /></>}</linearGradient></defs>
      <polygon points={`${L.join(' ')} ${R.slice().reverse().join(' ')}`} fill={`url(#rd${uid})`} />
      <polyline points={L.join(' ')} fill="none" stroke="#E9D9B0" strokeOpacity={usa ? 0.55 : 0.7} strokeWidth="1.4" />
      <polyline points={R.join(' ')} fill="none" stroke="#E9D9B0" strokeOpacity={usa ? 0.55 : 0.7} strokeWidth="1.4" />
      {posts}
      <polyline points={GL.join(' ')} fill="none" stroke={rail} strokeOpacity={usa ? 0.6 : 0.85} strokeWidth={usa ? 2.2 : 1.5} strokeDasharray={usa ? undefined : '6 2'} />
      <polyline points={GR.join(' ')} fill="none" stroke={rail} strokeOpacity={usa ? 0.6 : 0.85} strokeWidth={usa ? 2.2 : 1.5} strokeDasharray={usa ? undefined : '6 2'} />
    </svg>
    {/* the moving centre line is its own svg, so the guard rail and the posts are not repainted every frame */}
    <svg style={{ position: 'absolute', left: 0, top: 0 }} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <polyline className="ao-roadline" points={Cn.join(' ')} fill="none" stroke={usa ? '#FFC866' : '#FFFFFF'} strokeOpacity={usa ? 0.7 : 0.8} strokeWidth="2" strokeDasharray="14 16" />
    </svg>
    </>
  )
}
