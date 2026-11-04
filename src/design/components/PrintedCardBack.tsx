// Printed card back, inline SVG. Final, design round 4.
// Home: src/design/components/PrintedCardBack.tsx   (data: src/design/cardBacks.ts)
// Exported as PrintedCardBack (not CardBack): components/index.ts already exports the old SecretCard `CardBack`.
//
//   <PrintedCardBack id="lattice" lamp={lamp} width={240} height={336} />            // reveal card
//   <PrintedCardBack id="lattice" lamp={lamp} width={124} height={180} />            // HV3 Clocktower deck
//   <PrintedCardBack id="grid"    lamp={lamp} width={36}  height={36} variant="token" />  // dead token disc
//   <PrintedCardBack id="rules"   lamp={werewolfLamp} width={92} height={132} emblem={EXTRA_BACKS.werewolf.emblem} />
//
// Drawn back to front, all inside one <svg viewBox="0 0 width height"> (1 unit = 1 CSS px):
//   1. ground     `deep`, clipped to the card (rounded rect, BACK_TIERS[tier].radius) or, for a token, a circle
//   2. pattern    PATTERNS[id] in accent at `alpha` (0.5 card, 0.35 token), anchored at the centre,
//                 scaled by patternScale(width, density)
//   3. aura       print + deck only: orbit rings (rays) or a foil dot halo (dots)          [token: stop here]
//   4. rim        foil rounded rect at tier.rim; print adds the accent rule at tier.rule
//   5. border     BORDERS[id] decoration in the band between them (print + deck)
//   6. index      print + deck: the emblem on a deep plate, top-left and (turned 180) bottom-right
//   7. medallion  MEDALLIONS[id], size medallionSize(w, h), full detail at >= 80 px
// No text anywhere: the Roman numerals are strokes.

import { useId } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import type { CardBackId } from '../games'
import {
  AURAS, BACK_EMBLEM, BACK_TIERS, BORDERS, EMBLEM_PATHS, MEDALLIONS, PATTERNS,
  backTier, circleD, lampFoil, medallionDetail, medallionSize, patternScale, romanPath,
} from '../cardBacks'
import type { BackLamp, Ink, MedLayer, PatternDef, PrintedBackId, TierSpec } from '../cardBacks'
import { MARKS } from '../../components/lotr/marks'
import { hexA } from '../utils'

export interface PrintedCardBackProps {
  id: PrintedBackId
  lamp: BackLamp
  width: number
  height: number
  /** pattern pitch multiplier (1 = default for the size) */
  density?: number
  /** 'token' = dead-token disc: circle-clipped pattern only, accent at 35 % */
  variant?: 'card' | 'token'
  /** accent alpha override (0.5 card, 0.35 token) */
  alpha?: number
  /** 24-grid emblem path for the extra games' fallback backs (ids outside the seven) */
  emblem?: string
  /** accessible name; without it the back is decorative */
  label?: string
  style?: CSSProperties
  className?: string
}

const SEVEN = new Set<string>(['lattice', 'grid', 'dots', 'rays', 'pinstripe', 'chevron', 'rings', 'meadow', 'horizon', 'flock', 'newsstand', 'rework'])
const n2 = (v: number) => Math.round(v * 100) / 100

export function PrintedCardBack({ id, lamp, width: W, height: H, density = 1, variant = 'card', alpha, emblem, label, style, className }: PrintedCardBackProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  // Duel for Middle-earth's back is design's own drawing (final_A/lotr/svg/card/back.svg), not a printed pattern
  if (id === 'nightfall' && variant !== 'token') return <DrawnBack width={W} height={H} label={label} style={style} className={className} />
  const token = variant === 'token'
  const a = alpha ?? (token ? 0.35 : 0.5)
  const foil = lampFoil(lamp)
  const ink = (k: Ink, mul = 1) =>
    k === 'accent' ? hexA(lamp.accent, n2(a * mul)) : k === 'foil' ? (mul >= 1 && !token ? foil : hexA(foil, n2(Math.min(1, mul * (a / 0.5))))) : lamp.deep
  const cx = W / 2, cy = H / 2
  const s = patternScale(Math.min(W, token ? W : W), density)
  const tier = backTier(W)
  const T = BACK_TIERS[tier]
  const R = Math.hypot(W, H) / 2 + 2
  const clip = `${uid}c`

  const pattern = (def: PatternDef, key: string, force?: Ink, mul = 1) => {
    if (def.kind === 'tile') {
      const pid = `${uid}${key}`
      return {
        defs: (
          <pattern key={pid} id={pid} patternUnits="userSpaceOnUse" width={def.w} height={def.h}
            patternTransform={`translate(${n2(cx)} ${n2(cy)}) rotate(${def.rotate ?? 0}) scale(${n2(s)})`}>
            {def.layers.map((l, i) => {
              const c = ink(force ?? l.ink, (l.alpha ?? 1) * mul)
              return l.sw
                ? <path key={i} d={l.d} fill="none" stroke={c} strokeWidth={l.sw} strokeLinejoin={l.join ?? 'round'} strokeMiterlimit={4} />
                : <path key={i} d={l.d} fill={c} />
            })}
          </pattern>
        ),
        body: <rect width={W} height={H} fill={`url(#${pid})`} />,
      }
    }
    if (def.kind === 'burst') {
      const step = 360 / def.rays
      const pt = (deg: number) => `${n2(cx + R * Math.sin((deg * Math.PI) / 180))} ${n2(cy - R * Math.cos((deg * Math.PI) / 180))}`
      const d = Array.from({ length: def.rays }, (_, i) => `M${n2(cx)} ${n2(cy)}L${pt(i * step)}L${pt(i * step + def.wedge)}Z`).join('')
      return { defs: null, body: <path d={d} fill={ink(force ?? 'accent', mul)} /> }
    }
    const P = def.period * s, sw = def.sw * s
    const rings = Array.from({ length: Math.ceil(R / P) }, (_, k) => circleD(n2(cx), n2(cy), n2((k + 1) * P + sw / 2))).join('')
    return {
      defs: null,
      body: <g fill="none"><path d={rings} stroke={ink(force ?? 'accent', mul)} strokeWidth={n2(sw)} /><circle cx={cx} cy={cy} r={n2(sw)} fill={ink(force ?? 'accent', mul)} /></g>,
    }
  }

  const main = pattern(PATTERNS[id], 'p')

  if (token) {
    const r = Math.min(W, H) / 2
    return (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className={className} style={style}
        {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
        <defs><clipPath id={clip}><circle cx={cx} cy={cy} r={r} /></clipPath>{main.defs}</defs>
        <g clipPath={`url(#${clip})`}><rect width={W} height={H} fill={lamp.deep} />{main.body}</g>
      </svg>
    )
  }

  const D = medallionSize(W, H)
  const { detail, weight } = medallionDetail(D)

  // 3. aura
  let aura: ReactElement | null = null
  const auraDefs: ReactElement[] = []
  if (T.aura && AURAS[id] === 'orbits') {
    const rx = Math.min(D * 0.74, W * 0.44), ry = rx * 0.27
    const t = (200 * Math.PI) / 180, rot = (-18 * Math.PI) / 180
    const px = rx * Math.cos(t), py = ry * Math.sin(t)
    aura = (
      <g fill="none">
        <ellipse cx={cx} cy={cy} rx={n2(rx)} ry={n2(ry)} transform={`rotate(-18 ${n2(cx)} ${n2(cy)})`} stroke={hexA(foil, 0.65)} strokeWidth={1.2} />
        <ellipse cx={cx} cy={cy} rx={n2(rx * 0.84)} ry={n2(ry * 0.7)} transform={`rotate(24 ${n2(cx)} ${n2(cy)})`} stroke={hexA(foil, 0.45)} strokeWidth={1} strokeDasharray="3 3" />
        <circle cx={n2(cx + px * Math.cos(rot) - py * Math.sin(rot))} cy={n2(cy + px * Math.sin(rot) + py * Math.cos(rot))} r={n2(Math.max(2, D * 0.035))} fill={foil} />
      </g>
    )
  }
  if (T.aura && AURAS[id] === 'halo') {
    const outer = pattern(PATTERNS[id], 'h1', 'foil', 0.3), inner = pattern(PATTERNS[id], 'h2', 'foil', 0.6)
    if (outer.defs) auraDefs.push(outer.defs)
    if (inner.defs) auraDefs.push(inner.defs)
    auraDefs.push(<clipPath key="a1" id={`${uid}a1`}><circle cx={cx} cy={cy} r={n2(D * 0.78)} /></clipPath>)
    auraDefs.push(<clipPath key="a2" id={`${uid}a2`}><circle cx={cx} cy={cy} r={n2(D * 0.64)} /></clipPath>)
    aura = <g><g clipPath={`url(#${uid}a1)`}>{outer.body}</g><g clipPath={`url(#${uid}a2)`}>{inner.body}</g></g>
  }

  // 4. rim + rule
  const rr = (o: number, r: number, stroke: string, sw: number, extra: Record<string, unknown> = {}) =>
    <rect x={o} y={o} width={W - 2 * o} height={H - 2 * o} rx={r} fill="none" stroke={stroke} strokeWidth={sw} {...extra} />
  const rim = rr(T.rim.inset, T.rim.radius, hexA(foil, T.rim.alpha), T.rim.width)
  const rule = T.rule ? rr(T.rule.inset, T.rule.radius, hexA(lamp.accent, T.rule.alpha), T.rule.width) : null
  // print: the band between rim and rule is solid ground, so the border decoration reads
  const rrD = (o: number, r: number) =>
    `M${o + r} ${o}H${W - o - r}A${r} ${r} 0 0 1 ${W - o} ${o + r}V${H - o - r}A${r} ${r} 0 0 1 ${W - o - r} ${H - o}H${o + r}A${r} ${r} 0 0 1 ${o} ${H - o - r}V${o + r}A${r} ${r} 0 0 1 ${o + r} ${o}Z`
  const bandFill = T.rule ? <path d={rrD(T.rim.inset, T.rim.radius) + rrD(T.rule.inset, T.rule.radius)} fill={lamp.deep} fillRule="evenodd" /> : null

  // 5. border decoration
  const border = T.band ? drawBorder(BORDERS[id], T, W, H, foil, lamp.deep, tier === 'print') : null

  // 6. corner index
  const emb = SEVEN.has(id) ? EMBLEM_PATHS[BACK_EMBLEM[id as CardBackId]] : emblem
  let index: ReactElement | null = null
  if (T.index && emb) {
    const { inset: o, plate: p, emblem: e, stroke } = T.index
    const one = (
      <g>
        <rect x={o} y={o} width={p} height={p} rx={3.5} fill={lamp.deep} stroke={hexA(foil, 0.4)} strokeWidth={0.75} />
        <path d={emb} transform={`translate(${n2(o + (p - e) / 2)} ${n2(o + (p - e) / 2)}) scale(${n2(e / 24)})`}
          fill="none" stroke={foil} strokeWidth={n2((stroke * 24) / e)} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    )
    index = <g>{one}<g transform={`rotate(180 ${n2(cx)} ${n2(cy)})`}>{one}</g></g>
  }

  // 7. medallion
  const def = SEVEN.has(id) ? MEDALLIONS[id as CardBackId] : MEDALLIONS.fallback
  const layers: MedLayer[] = SEVEN.has(id) || !emblem ? def.layers : [...def.layers, { d: emblem, ink: 'foil', sw: 2.6, t: [26, 26, 2] }]
  const med = (
    <g transform={`translate(${n2(cx - D / 2)} ${n2(cy - D / 2)}) scale(${n2(D / 100)})`} strokeLinecap="round" strokeLinejoin="round">
      {layers.filter(l => !l.only || l.only === detail).map((l, i) => {
        const k = l.t ? l.t[2] : 1
        const col = (x: Ink) => (x === 'deep' ? lamp.deep : l.alpha != null && l.alpha < 1 ? hexA(x === 'foil' ? foil : lamp.accent, l.alpha) : x === 'foil' ? foil : lamp.accent)
        return (
          <path key={i} d={l.d} transform={l.t ? `translate(${l.t[0]} ${l.t[1]}) scale(${l.t[2]})` : undefined}
            fill={l.fill ? col(l.fill) : 'none'}
            stroke={l.ink ? col(l.ink) : undefined}
            strokeWidth={l.ink && l.sw ? n2((l.sw * weight) / k) : undefined}
            strokeDasharray={l.dash ? l.dash.split(' ').map(v => n2(+v / k)).join(' ') : undefined} />
        )
      })}
    </g>
  )

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className={className} style={style}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <defs>
        <clipPath id={clip}><rect width={W} height={H} rx={T.radius} /></clipPath>
        {main.defs}{auraDefs}
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect width={W} height={H} fill={lamp.deep} />
        {main.body}
        {aura}
      </g>
      {bandFill}{rim}{rule}{border}{index}{med}
    </svg>
  )
}

// ── border decorations ────────────────────────────────────────────────────
function drawBorder(kind: string, T: TierSpec, W: number, H: number, foil: string, deep: string, print: boolean): ReactElement | null {
  const { outer, inner } = T.band!
  const m = (outer + inner) / 2
  const cx = W / 2, cy = H / 2
  const rMid = Math.max(2, T.rim.radius - (m - T.rim.inset))
  const loop = (o: number, r: number, stroke: string, sw: number, dash?: string) =>
    <rect x={o} y={o} width={W - 2 * o} height={H - 2 * o} rx={r} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" />

  switch (kind) {
    case 'numerals': {
      // minute track: ticks every `step` from each side's midpoint; majors every 5th; the midpoint holds the numeral
      const step = print ? 8 : 7, t0 = outer + 1.5
      const minor = print ? 2.5 : 2, major = print ? 4.5 : 3.5
      const numH = 5.5, clear = print ? 9 : 0
      let d = '', dm = ''
      const side = (len: number, at: (u: number, depth: number) => string) => {
        const lim = len / 2 - T.rim.radius - T.rim.inset - 2
        for (let k = -Math.floor(lim / step); k <= Math.floor(lim / step); k++) {
          const u = k * step
          if (print && Math.abs(u) < clear) continue
          if (!print && k === 0) { dm += at(-1.2, major) + at(1.2, major); continue }
          if (k % 5 === 0) dm += at(u, major); else d += at(u, minor)
        }
      }
      side(W, (u, L) => `M${n2(cx + u)} ${t0}v${L}M${n2(cx + u)} ${n2(H - t0)}v${-L}`)
      side(H, (u, L) => `M${t0} ${n2(cy + u)}h${L}M${n2(W - t0)} ${n2(cy + u)}h${-L}`)
      const nums = print
        ? romanPath('XII', cx, m, numH) + romanPath('VI', cx, H - m, numH) + romanPath('III', W - m, cy, numH) + romanPath('IX', m, cy, numH)
        : ''
      return (
        <g fill="none" stroke={foil} strokeLinecap="round">
          <path d={d} strokeWidth={0.9} stroke={hexA(foil, 0.75)} />
          <path d={dm} strokeWidth={1.2} />
          {nums && <path d={nums} strokeWidth={1} strokeLinejoin="round" />}
        </g>
      )
    }
    case 'reticle': {
      const L = print ? 20 : 12, sw = print ? 1.6 : 1.4
      const c = (x: number, y: number, sx: number, sy: number) => `M${n2(x)} ${n2(y + sy * L)}V${n2(y)}H${n2(x + sx * L)}`
      const b = m
      const mid = print ? 3.5 : 2.5
      const d = c(b, b, 1, 1) + c(W - b, b, -1, 1) + c(W - b, H - b, -1, -1) + c(b, H - b, 1, -1)
      const x = `M${n2(cx)} ${outer + 1}V${inner - 1}M${n2(cx)} ${n2(H - outer - 1)}V${n2(H - inner + 1)}M${outer + 1} ${n2(cy)}H${inner - 1}M${n2(W - outer - 1)} ${n2(cy)}H${n2(W - inner + 1)}` +
        `M${n2(cx - mid - 3)} ${m}h3M${n2(cx + mid)} ${m}h3M${n2(cx - mid - 3)} ${n2(H - m)}h3M${n2(cx + mid)} ${n2(H - m)}h3`
      return (
        <g fill="none" stroke={foil} strokeLinecap="square">
          <path d={d} strokeWidth={sw} />
          <path d={x} strokeWidth={1} stroke={hexA(foil, 0.8)} strokeLinecap="round" />
        </g>
      )
    }
    case 'dotted':
      return loop(m, rMid, hexA(foil, 0.85), print ? 1.8 : 1.5, print ? '0 5' : '0 4')
    case 'stars': {
      const z = print ? 5.5 : 3.5
      const star = (x: number, y: number, k: number) =>
        `M${n2(x)} ${n2(y - k)}Q${n2(x)} ${n2(y)} ${n2(x + k)} ${n2(y)}Q${n2(x)} ${n2(y)} ${n2(x)} ${n2(y + k)}Q${n2(x)} ${n2(y)} ${n2(x - k)} ${n2(y)}Q${n2(x)} ${n2(y)} ${n2(x)} ${n2(y - k)}Z`
      const b = print ? inner + 7 : inner + 3
      let d = star(b, b, z) + star(W - b, b, z) + star(W - b, H - b, z) + star(b, H - b, z)
      if (print) d += star(cx, m, 3) + star(cx, H - m, 3) + star(m, cy, 3) + star(W - m, cy, 3)
      return <path d={d} fill={foil} />
    }
    case 'hairline': {
      const pip = print ? 3 : 2.2
      return (
        <g>
          {loop(m, rMid, hexA(foil, 0.5), 0.8)}
          <rect x={n2(cx - pip * 1.6)} y={outer + 0.5} width={n2(pip * 3.2)} height={inner - outer - 1} fill={deep} />
          <path d={`M${n2(cx)} ${outer + 1}L${n2(cx + pip)} ${inner - 1}H${n2(cx - pip)}Z`} fill={foil} />
        </g>
      )
    }
    case 'fuse': {
      const sx = W - m, sy = m, r1 = print ? 1.6 : 1, r2 = print ? 5 : 3.4
      const rays = Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 * Math.PI) / 180, k = i % 2 ? 0.65 : 1
        return `M${n2(sx + r1 * Math.cos(a))} ${n2(sy + r1 * Math.sin(a))}L${n2(sx + r2 * k * Math.cos(a))} ${n2(sy + r2 * k * Math.sin(a))}`
      }).join('')
      return (
        <g>
          {loop(m, rMid, hexA(foil, 0.9), print ? 1.4 : 1.2, print ? '5 2.5' : '3.5 2')}
          <circle cx={n2(sx)} cy={n2(sy)} r={n2(r2 + 1)} fill={deep} />
          <path d={rays} stroke={foil} strokeWidth={print ? 1.2 : 1} strokeLinecap="round" />
          <circle cx={n2(sx)} cy={n2(sy)} r={n2(r1 * 0.8)} fill={foil} />
        </g>
      )
    }
    case 'leaves': {
      // Harmonies: two leaves in each corner of the band (print: one more at each side's middle)
      const k = print ? 1 : 0.7
      const leaf = (x: number, y: number, rot: number) =>
        `<g transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${k})"><path d="M0 0c0-3.6 2.3-5.8 5.8-5.8 0 3.6-2.3 5.8-5.8 5.8z"/><path d="M0 0c-3.6 0-5.8-2.3-5.8-5.8 3.6 0 5.8 2.3 5.8 5.8z"/></g>`
      const b = m
      let g = leaf(b + 3, b + 3, 135) + leaf(W - b - 3, b + 3, 225) + leaf(W - b - 3, H - b - 3, 315) + leaf(b + 3, H - b - 3, 45)
      if (print) g += leaf(cx, m + 2, 180) + leaf(cx, H - m - 2, 0) + leaf(m + 2, cy, 90) + leaf(W - m - 2, cy, 270)
      return <g fill={foil} dangerouslySetInnerHTML={{ __html: g }} />
    }
    case 'keys': {
      // 7 Wonders Duel: a Greek key turning in from each corner of the band (print: a small column at each side's middle)
      const k = print ? 1 : 0.7
      const key = (x: number, y: number, rot: number) =>
        `<path transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${k})" d="M0 9V0h9v6H3V3h3"/>`
      const col = (x: number, y: number, rot: number) =>
        `<path transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${k})" d="M-3 -4h6M-1.4 -4v8M1.4 -4v8M-3 4h6"/>`
      const b = m + 1
      let g = key(b, b, 0) + key(W - b, b, 90) + key(W - b, H - b, 180) + key(b, H - b, 270)
      if (print) g += col(cx, m + 2, 0) + col(cx, H - m - 2, 0) + col(m + 2, cy, 90) + col(W - m - 2, cy, 90)
      return <g fill="none" stroke={foil} strokeWidth={1.3} strokeLinecap="square" dangerouslySetInnerHTML={{ __html: g }} />
    }
    case 'groove':
      return (
        <g>
          {loop(m - (print ? 1.5 : 1), rMid + (print ? 1.5 : 1), hexA(foil, 0.5), 0.8)}
          {loop(m + (print ? 1.5 : 1), Math.max(1.5, rMid - (print ? 1.5 : 1)), hexA(foil, 0.5), 0.8)}
        </g>
      )
    default:
      return null
  }
}

/** A back drawn whole by design (Duel for Middle-earth), filling the card and cropped to its shape. */
function DrawnBack({ width, height, label, style, className }: { width: number; height: number; label?: string; style?: React.CSSProperties; className?: string }) {
  const svg = MARKS['card/back'].replace('width="160" height="224"', 'width="100%" height="100%" preserveAspectRatio="xMidYMid slice"')
  return <span role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={className}
    style={{ display: 'block', width, height, overflow: 'hidden', borderRadius: Math.max(4, width * 0.06), ...style }} dangerouslySetInnerHTML={{ __html: svg }} />
}
