// Duel for Middle-earth, round 3: the road (final_A/lotr/v3/ui3.js U.road, motion/beats4.js M52 and M58, beats3.js
// M53 and M54, frames-v3.js RD1). The road shows only what is still ahead of the Nazgûl: the spaces behind them fall
// away and the rest stretches to fill the width, down to the last 14 (Frodo and Sam's start to Mount Doom). Plain spaces
// are small dots ahead of Frodo and Sam; between the two tokens the gap line stands for them. Each character's bonus
// spaces are diamonds with a mark above saying what they pay.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { T, an } from './motion'
import { Roll } from './Roll'
import { AMB, BG, EMB, INK, MUT, Tok } from './Card'
import { Coin, Mark } from './Parts'
import { Icon } from './icons'
import { Head, Lead, Panel, footY } from './Sheet'
import type { Frame } from './frame'

/** The road's last space (Mount Doom); Frodo and Sam start at 14. */
export const ROAD_N = 28
const HALF = 14
/** each character's bonus steps, counted from its own start */
export const BONUS_STEPS = [3, 6, 9, 12] as const
/** where the road begins: the Nazgûl's space, until 14 spaces are left */
export const roadStart = (nz: number) => Math.min(Math.max(0, nz), ROAD_N - HALF)

/** The road's spaces in the phone's px: x from 30 to W − 50, a 9 px arch. j < 0 lies off the left end (M58). */
export function roadPoints(W: number, y0: number, start: number): [number, number][] {
  const x1 = 30, x2 = W - 50, n = ROAD_N - start
  return Array.from({ length: ROAD_N + 1 }, (_, i) => {
    const j = i - start
    return [x1 + j * (x2 - x1) / n, y0 - 9 * Math.sin(Math.PI * Math.max(0, j) / n)] as [number, number]
  })
}

/** A bonus space's mark (U.bonusMark): a coin, a unit, another turn, a struck-out fortress. */
export function BonusMark({ step, s = 12, col, fellowship }: { step: number; s?: number; col: string; fellowship: boolean }) {
  if (step === 3) return <Coin n={1} size={s} />
  if (step === 6) return <Mark name={fellowship ? 'parts/unitFellowship' : 'parts/unitSauron'} size={s + 1} />
  if (step === 9) return <span style={{ display: 'flex', color: col }}><Icon name="turn" size={s} /></span>
  return (
    <span style={{ position: 'relative', display: 'flex', color: col }}>
      <Mark name="parts/fortress" size={s} color={col} />
      <svg style={{ position: 'absolute', inset: -1 }} width={s + 2} height={s + 2} viewBox="0 0 24 24" stroke={INK} strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M5 5l14 14" /></svg>
    </span>
  )
}

const PER = 170, HOLD = 50, STEP = PER + HOLD
const STRIDE = 'cubic-bezier(.6,0,.25,1)'
/** how long a walk of n steps takes (M52: 3 steps 610 ms, 6 steps 1,270) */
export const walkMs = (n: number) => (n > 0 ? n * STEP - HOLD : 0)
/** M58: after the walk, a 240 beat, then the road stretches (480 settle) */
export const SHRINK_AT = 240, SHRINK_MS = 480

/** Stride keyframes for something carried from space a0 to a0 + n, drawn at its end (translate offsets from it). */
function strideKf(P: [number, number][], a0: number, n: number, dur: number): Keyframe[] {
  const end = P[a0 + n], kf: Keyframe[] = []
  const tr = (i: number) => `translate(${(P[i][0] - end[0]).toFixed(1)}px,${(P[i][1] - end[1]).toFixed(1)}px)`
  for (let s = 0; s < n; s++) {
    kf.push({ transform: tr(a0 + s), offset: (s * STEP) / dur, easing: STRIDE })
    kf.push({ transform: tr(a0 + s + 1), offset: Math.min(1, (s * STEP + PER) / dur), easing: 'linear' })
  }
  if ((kf[kf.length - 1].offset as number) < 1) kf.push({ transform: 'none', offset: 1 })
  return kf
}

interface Walk { at0: number; nz0: number; fr0: number; sq0: number; key: number }

export function Road({ F, y0, fr, gap, danger, labels = true, glyphs, full, onTap, style }: {
  F: Frame; y0: number
  /** Frodo and Sam's steps, 0 to 14 */
  fr: number
  /** how far behind them the Nazgûl are (14 less the Nazgûl's steps) */
  gap: number
  danger?: boolean; labels?: boolean
  /** the bonus marks above the diamonds (430 and 390; dropped at 375 where the braziers sit too close) */
  glyphs?: boolean
  /** the whole track, every diamond (RD1) */
  full?: boolean
  /** M54: tapping the road opens its read */
  onTap?: () => void
  style?: CSSProperties
}) {
  const N = ROAD_N
  const at = Math.min(N, HALF + fr)
  const nz = Math.max(0, at - gap)
  const sq = HALF - gap
  const target = full ? 0 : roadStart(nz)
  // the layout's start lags behind the Nazgûl while they walk, then the road stretches to its new length (M58)
  const [st, setSt] = useState(target)
  const [walk, setWalk] = useState<Walk | null>(null)
  const [shrink, setShrink] = useState<{ st0: number; key: number } | null>(null)
  const last = useRef({ at, nz, fr, sq })
  const root = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, T(ms))) }

  // a step forward walks (M52); anything else (a new game, a reload) just shows the road as it is
  useLayoutEffect(() => {
    const was = last.current
    last.current = { at, nz, fr, sq }
    if (was.at === at && was.nz === nz) return
    const fwd = at >= was.at && nz >= was.nz && at - was.at <= HALF && nz - was.nz <= HALF
    timers.current.forEach(clearTimeout)
    timers.current = []
    if (!fwd || full) { setWalk(null); setShrink(null); setSt(target); return }
    const n = Math.max(at - was.at, nz - was.nz)
    setWalk({ at0: was.at, nz0: was.nz, fr0: was.fr, sq0: was.sq, key: Date.now() })
    later(walkMs(n), () => setWalk(null))
    if (target !== st) later(walkMs(n) + SHRINK_AT, () => { setShrink({ st0: st, key: Date.now() }); setSt(target); later(SHRINK_MS, () => setShrink(null)) })
  }, [at, nz]) // eslint-disable-line react-hooks/exhaustive-deps
  // the walk's clip on the gap line ends with it (the line is redrawn at its new length)
  useLayoutEffect(() => { if (!walk) root.current?.querySelector('[data-gapsvg]')?.getAnimations().forEach(a => a.cancel()) }, [walk])

  const P = roadPoints(F.W, y0, st)
  const x1 = 30, x2 = F.W - 50
  const from = shrink ? shrink.st0 : st
  const seg = (a: number, b: number) => P.slice(Math.max(0, a), b + 1).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const col = danger ? EMB : AMB
  const ts = F.c ? 26 : 28
  const showGlyphs = glyphs ?? !F.c
  // during a walk the diamonds, dots and fills show the road as it was until each is reached
  const frShown = walk ? walk.fr0 : fr, sqShown = walk ? walk.sq0 : sq
  const lo = walk ? Math.min(walk.nz0, nz) : nz, hi = walk ? Math.max(walk.at0, at) : at
  const dotsFrom = walk ? walk.at0 : at
  const diamonds: { who: 'nz' | 'fr'; k: number; i: number; done: boolean }[] = []
  for (const k of BONUS_STEPS) {
    diamonds.push({ who: 'fr', k, i: HALF + k, done: frShown >= k })
    // the Nazgûl's bonus spaces lie ahead of them by the steps they still need: Frodo and Sam carry them along
    const i = nz + (k - sq), done = sqShown >= k
    if (i <= N && (!done || full)) diamonds.push({ who: 'nz', k, i: full && done ? nz - (sq - k) : i, done })
  }

  // M52: the token (and whatever it carries) strides space by space; the gap line grows with it; a dot it steps onto is
  // eaten; a diamond it reaches flashes; it pulses on the last stride
  useLayoutEffect(() => {
    const el = root.current
    if (!walk || !el) return
    const dAt = at - walk.at0, dNz = nz - walk.nz0, n = Math.max(dAt, dNz), dur = walkMs(n)
    if (dAt) an(el.querySelector('[data-tok="fr"]'), strideKf(P, walk.at0, dAt, walkMs(dAt)), walkMs(dAt), 0, 'linear')
    if (dNz) {
      an(el.querySelector('[data-tok="naz"]'), strideKf(P, walk.nz0, dNz, walkMs(dNz)), walkMs(dNz), 0, 'linear')
      // the Nazgûl's diamonds are carried with them when Frodo and Sam walk
      if (dAt) el.querySelectorAll<HTMLElement>('[data-carry]').forEach(d => { const i = Number(d.dataset.carry); an(d, strideKf(P, i - dNz, dNz, walkMs(dNz)), walkMs(dNz), 0, 'linear') })
    }
    const tok = el.querySelector(dAt ? '[data-tok="fr"] > span' : '[data-tok="naz"] > span')
    an(tok, [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], 220, dur - 40, 'land')
    const gl = el.querySelector('[data-gapsvg]')
    if (gl) {
      const clip = (a: number, b: number) => `inset(-2000px ${(F.W - P[b][0] - 2).toFixed(1)}px -2000px ${(P[a][0] - 2).toFixed(1)}px)`
      const kf: Keyframe[] = []
      for (let s = 0; s < n; s++) {
        const a = (k: number) => walk.nz0 + Math.min(dNz, k), b = (k: number) => walk.at0 + Math.min(dAt, k)
        kf.push({ clipPath: clip(a(s), b(s)), offset: (s * STEP) / dur, easing: STRIDE })
        kf.push({ clipPath: clip(a(s + 1), b(s + 1)), offset: Math.min(1, (s * STEP + PER) / dur), easing: 'linear' })
      }
      if ((kf[kf.length - 1].offset as number) < 1) kf.push({ ...kf[kf.length - 1], offset: 1 })
      an(gl, kf, dur, 0, 'linear')
    }
    for (let s = 0; s < dAt; s++) {
      const sp = el.querySelector(`[data-sp="${walk.at0 + s + 1}"]`) as SVGElement | null
      if (sp) { sp.style.transformBox = 'fill-box'; sp.style.transformOrigin = '50% 50%'; an(sp, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], 120, s * STEP + PER * 0.6, 'in') }
    }
    const flash = (who: 'fr' | 'nz', i: number, t: number) => {
      const f = el.querySelector(`[data-flash="${who}-${i}"]`)
      an(f, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.4)', opacity: 1, offset: 0.3 }, { transform: 'scale(1.8)', opacity: 0 }], 420, t, 'settle')
    }
    for (let s = 0; s < dAt; s++) flash('fr', walk.at0 + s + 1, s * STEP + PER * 0.7)
    if (!dAt) for (let s = 0; s < dNz; s++) flash('nz', walk.nz0 + s + 1, s * STEP + PER * 0.7)
  }, [walk?.key]) // eslint-disable-line react-hooks/exhaustive-deps

  // M58: the track behind the Nazgûl slides off the left edge and the rest stretches out from Mount Doom (one scaleX);
  // the Nazgûl slide back to the left end, and Frodo and Sam, the diamonds, the marks and "n apart" ride along
  useLayoutEffect(() => {
    const el = root.current
    if (!shrink || !el) return
    const P0 = roadPoints(F.W, y0, shrink.st0)
    const k = (N - shrink.st0) / (N - st)
    const sv = el.querySelector('[data-roadsvg]') as SVGElement | null
    if (sv) {
      sv.style.transformOrigin = `${x2}px 0`
      const l0 = x2 - (x2 - (x1 - 20)) * k
      an(sv, [{ transform: `scaleX(${1 / k})`, clipPath: `inset(-2000px -60px -2000px ${l0.toFixed(1)}px)` }, { transform: 'none', clipPath: `inset(-2000px -60px -2000px ${x1 - 7}px)` }], SHRINK_MS, 0, 'settle')
    }
    const move = (sel: string, i: number) => {
      const d = el.querySelector(sel)
      an(d, [{ transform: `translate(${(P0[i][0] - P[i][0]).toFixed(1)}px,${(P0[i][1] - P[i][1]).toFixed(1)}px)` }, { transform: 'none' }], SHRINK_MS, 0, 'settle')
    }
    const gl = el.querySelector('[data-gapsvg]') as SVGElement | null
    if (gl) { gl.style.transformOrigin = `${x2}px 0`; an(gl, [{ transform: `scaleX(${1 / k})` }, { transform: 'none' }], SHRINK_MS, 0, 'settle') }
    move('[data-tok="naz"]', nz)
    move('[data-tok="fr"]', at)
    el.querySelectorAll<HTMLElement>('[data-bglyph]').forEach(g => { const i = Number(g.dataset.at); move(`[data-bglyph="${g.dataset.bglyph}"]`, i) })
    const gp = el.querySelector('[data-gap]')
    if (gp) { const o = labelX(P0, nz, at), n2 = labelX(P, nz, at); an(gp, [{ transform: `translateX(${(o - n2).toFixed(1)}px)` }, { transform: 'none' }], SHRINK_MS, 0, 'settle') }
  }, [shrink?.key]) // eslint-disable-line react-hooks/exhaustive-deps

  // the counts roll once, on landing
  const [lab, setLab] = useState({ fr, gap })
  useEffect(() => {
    if (lab.fr === fr && lab.gap === gap) return
    const n = Math.max(Math.abs(fr - lab.fr), Math.abs(gap - lab.gap))
    const t = window.setTimeout(() => setLab({ fr, gap }), T(walkMs(Math.min(n, HALF))))
    return () => clearTimeout(t)
  }, [fr, gap]) // eslint-disable-line react-hooks/exhaustive-deps

  // M33: the gap closing to 3, 2 or 1 (motion only: the road turns ember)
  const pulse = useRef<SVGPathElement>(null)
  const lastGap = useRef(gap)
  useLayoutEffect(() => {
    const was = lastGap.current
    lastGap.current = gap
    if (!(gap < was && gap <= 3 && gap >= 1)) return
    const n = gap === 3 ? 1 : 2
    const kf: Keyframe[] = [{ opacity: 0 }]
    for (let i = 0; i < n; i++) kf.push({ opacity: 0.6 }, { opacity: 0 })
    an(pulse.current, kf, gap === 3 ? 400 : 800, walkMs(was - gap), 'sine')
  }, [gap])

  const labelX = (Q: [number, number][], a: number, b: number) => Math.min((Q[a][0] + Q[b][0]) / 2 - 50, F.W - 30 - 112 - 100 - 6)
  const near = P[at][0] - P[nz][0] < ts * 0.8
  const gs = F.c ? 10 : 12
  return (
    <div ref={root} className="abs" style={{ left: 0, top: 0, width: F.W, height: 0, ...style }} data-road data-start={st}>
      <svg data-roadsvg className="abs" style={{ left: 0, top: 0, overflow: 'visible' }} width={F.W} height={10} aria-hidden>
        <path d={seg(from, N)} stroke={INK} strokeOpacity=".35" strokeWidth="1.5" fill="none" />
        {P.map((p, i) => (i > dotsFrom && i < N && i >= from && !diamonds.some(d => d.i === i)
          ? <circle key={i} data-sp={i} cx={p[0]} cy={p[1]} r="1.9" fill={INK} fillOpacity=".6" /> : null))}
        {diamonds.map(d => {
          const p = P[d.i], c = d.who === 'nz' ? EMB : AMB
          if (!p || d.i < from) return null
          return (
            <g key={`${d.who}${d.k}`} {...(d.who === 'nz' && !d.done ? { 'data-carry': d.i } : {})}>
              <rect data-bonus={`${d.who}-${d.i}`} x={p[0] - 5} y={p[1] - 5} width="10" height="10" transform={`rotate(45 ${p[0]} ${p[1]})`}
                fill={d.done ? c : BG} fillOpacity={d.done ? 0.35 : 1} stroke={c} strokeWidth="1.6" style={{ transition: 'fill-opacity 200ms cubic-bezier(.2,.8,.2,1)' }} />
            </g>
          )
        })}
      </svg>
      <svg data-gapsvg className="abs" style={{ left: 0, top: 0, overflow: 'visible' }} width={F.W} height={10} aria-hidden>
        <path data-gapline d={seg(lo, hi)} stroke={col} strokeWidth={danger ? 5 : 3.5} strokeLinecap="round" fill="none" />
        {danger && <path d={seg(nz, at)} stroke={EMB} strokeWidth="14" strokeOpacity=".25" strokeLinecap="round" fill="none" />}
        <path ref={pulse} d={seg(nz, at)} stroke={EMB} strokeWidth="10" strokeLinecap="round" fill="none" opacity="0" />
      </svg>
      {/* a diamond reached flashes in its side's colour */}
      {P.map((p, i) => i >= from && (
        <span key={i} style={{ display: 'contents' }}>
          <i data-flash={`fr-${i}`} aria-hidden className="abs" style={{ left: p[0] - 14, top: p[1] - 14, width: 28, height: 28, borderRadius: '50%', opacity: 0, pointerEvents: 'none', background: 'radial-gradient(rgba(255,181,71,.85),rgba(0,0,0,0) 70%)' }} />
          <i data-flash={`nz-${i}`} aria-hidden className="abs" style={{ left: p[0] - 14, top: p[1] - 14, width: 28, height: 28, borderRadius: '50%', opacity: 0, pointerEvents: 'none', background: 'radial-gradient(rgba(229,102,74,.85),rgba(0,0,0,0) 70%)' }} />
        </span>
      ))}
      {showGlyphs && diamonds.map(d => {
        const p = P[d.i]
        if (!p || d.i < from) return null
        const c = d.who === 'nz' ? EMB : AMB
        return (
          <div key={`g${d.who}${d.k}`} className="abs" data-bglyph={`${d.who}-${d.k}`} data-at={d.i} {...(d.who === 'nz' && !d.done ? { 'data-carry': d.i } : {})}
            style={{ left: p[0] - gs / 2 - 1, top: p[1] - gs - 11, width: gs + 2, display: 'flex', justifyContent: 'center', opacity: d.done ? 0.3 : 1, transition: 'opacity 200ms linear' }}>
            <BonusMark step={d.k} s={gs} col={c} fellowship={d.who === 'fr'} />
          </div>
        )
      })}
      <div className="abs" style={{ left: F.W - 44, top: P[N][1] - 24 }}><Mark name="parts/mountDoom" size={22} color={EMB} /></div>
      <div className="abs" data-tok="naz" style={{ left: P[nz][0] - ts / 2, top: P[nz][1] - ts / 2 + (near ? 6 : 0) }}><span style={{ display: 'flex' }}><Tok side="sauron" s={ts} /></span></div>
      <div className="abs" data-tok="fr" style={{ left: P[at][0] - ts / 2, top: P[at][1] - ts / 2, zIndex: 1 }}><span style={{ display: 'flex' }}><Tok side="fellowship" s={ts} /></span></div>
      {labels && <>
        <div className="abs" data-gap style={{ left: labelX(P, nz, at), top: P[nz][1] + (F.c ? 15 : 18), width: 100, textAlign: 'center', font: `800 ${danger ? 16 : 14}px/1 'Work Sans'`, color: col }}><Roll value={lab.gap} /> apart</div>
        <div className="abs" data-togo style={{ left: F.W - 30 - 150, top: P[N - 1][1] + (F.c ? 15 : 18), width: 150, textAlign: 'right', font: "700 13px/1 'Work Sans'", color: INK }}><Roll value={HALF - lab.fr} /> to Mount Doom</div>
      </>}
      {onTap && <button className="abs" aria-label="The Quest of the Ring: read the road" onClick={onTap} style={{ left: 0, top: y0 - 34, width: F.W, height: 56, zIndex: 2 }} />}
    </div>
  )
}

// ── RD1: the road, read (M54) ─────────────────────────────────────────────────────────────────────────────────
const REWARDS: [number, string][] = [[3, '1 coin'], [6, '1 unit, in any Region'], [9, 'Another turn'], [12, 'Remove an enemy fortress']]

export function RoadRead({ F, fr, gap, onClose }: { F: Frame; fr: number; gap: number; onClose: () => void }) {
  const top = F.c ? 150 : Math.round(F.H * 0.3)
  const ry = (F.c ? 112 : 126)
  const sq = HALF - gap
  const cols = '28px minmax(0,1fr) 62px 62px'
  const status = (who: 'nz' | 'fr', k: number, steps: number): ReactNode => steps >= k
    ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, color: who === 'nz' ? EMB : AMB, opacity: 0.55, font: "700 13px 'Work Sans'" }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 13l4 4L19 7" /></svg>taken</span>
    : <span style={{ font: "700 13px 'Work Sans'", color: INK }}>in {k - steps}</span>
  const sheet = useRef<HTMLDivElement>(null)
  // M54: the dimmer fades in (200), the sheet rises (320 settle); the road draws left to right (420 slide at 160), its
  // tokens pop (260 land at 500, 80 apart); the reward rows fade up 40 apart (240 settle at 300)
  useLayoutEffect(() => {
    const el = sheet.current
    if (!el) return
    an(el.querySelector('[data-roadsvg]'), [{ clipPath: `inset(-2000px ${F.W}px -2000px 0)` }, { clipPath: 'inset(-2000px -40px -2000px 0)' }], 420, 160, 'slide')
    el.querySelectorAll('[data-tok] > span').forEach((t, i) => an(t, [{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: 0.6 }, { transform: 'scale(1)' }], 260, 500 + i * 80, 'land'))
    el.querySelectorAll('[data-reward]').forEach((r, i) => an(r, [{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240, 300 + i * 40, 'settle'))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Panel F={F} top={top} onDim={onClose}>
        <div ref={sheet}>
          <div style={{ position: 'absolute', left: 16, right: 16, top: 22 }}>
            <Head F={F} lead={<Lead><Mark name="parts/ring" size={18} /></Lead>} title="The Quest of the Ring" sub={`${gap} apart · ${HALF - fr} to Mount Doom`} />
          </div>
          <Road F={F} y0={ry} fr={fr} gap={gap} labels={false} glyphs full />
          <div style={{ position: 'absolute', left: 16, right: 16, top: ry + (F.c ? 22 : 30) }}>
            <div style={{ display: 'grid', gridTemplateColumns: cols, gap: '0 10px', alignItems: 'center', padding: '0 0 8px', font: "600 12px 'Work Sans'", color: MUT }}>
              <span /><span className="fl">At its own step</span>
              <span style={{ display: 'flex', justifyContent: 'center' }}><Tok side="sauron" s={22} /></span>
              <span style={{ display: 'flex', justifyContent: 'center' }}><Tok side="fellowship" s={22} /></span>
            </div>
            {REWARDS.map(([k, t]) => (
              <div key={k} data-reward style={{ display: 'grid', gridTemplateColumns: cols, gap: '0 10px', alignItems: 'center', minHeight: F.c ? 40 : 46, borderTop: '1px solid rgba(243,238,228,.1)', font: "500 15px/20px 'Work Sans'" }}>
                <span style={{ display: 'flex', justifyContent: 'center' }}><BonusMark step={k} s={18} col={INK} fellowship /></span>
                <span><b style={{ color: MUT, fontWeight: 700 }}>{k} ·</b> {t}</span>
                <span style={{ textAlign: 'center' }}>{status('nz', k, sq)}</span>
                <span style={{ textAlign: 'center' }}>{status('fr', k, fr)}</span>
              </div>
            ))}
          </div>
        </div>
      </Panel>
      <div className="abs" style={{ left: 16, top: footY(F), width: F.W - 32, display: 'flex', zIndex: 12, animation: 'lotr-fade-in 200ms linear 200ms both' }}><button className="bt p" onClick={onClose}>Close</button></div>
    </>
  )
}
