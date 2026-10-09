// Harmonies: how a stack is drawn (final_A/harmonies/HANDOFF_HARMONIES.md §7.2, spec/harmonies-geometry.md §3).
//
// BOARD and DIAGRAM size (hex size s ≥ 13 px): the stack is seen slightly from above, as painted wooden discs.
//   - Each token is an ellipse face (rx .62s, ry .36s) on a side band .24s thick.
//   - A stack rises from a fixed ground line, so a taller stack literally stands taller in its hex.
//   - Only the TOP token shows its face and mark; the tokens under it show as bands of their colour, each with a
//     seam, so height = the number of bands (1, 2 or 3) and a tree's trunk shows under its foliage.
//   - The animal cube sits on the top face.
// MINI size (s < 13, other players' boards in the strip): the hex is filled with the top colour, its mark on top
//   (from s ≥ 9), one ink pip per token above the first, and a bone square for a cube.
// Flat fills only (no gradients): a single translucent highlight crescent on the top face is the "lit" cue.

import type { CSSProperties, ReactElement } from 'react'
import type { TokenColour } from '../../types/harmonies'
import { TOKENS, MARK_INK, MARK_ALPHA, BASE_MARK, CUBE, stackName } from './art'
import { hexPath } from './hexGrid'

export interface StackGeometry { rx: number; ry: number; t: number; ground: number }
/** Disc and band sizes for hex size s. `ground` is the bottom of the lowest band, below the hex centre. */
export function stackGeometry(s: number): StackGeometry {
  return { rx: 0.62 * s, ry: 0.36 * s, t: 0.24 * s, ground: 0.6 * s }
}
/** Centre of the k-th token's face (0 = bottom), relative to the hex centre. */
export const faceY = (g: StackGeometry, k: number) => g.ground - g.t - g.ry - k * g.t
/** Centre of the top face of a stack of height n (n ≥ 1), relative to the hex centre. */
export const topY = (g: StackGeometry, n: number) => faceY(g, Math.max(0, n - 1))

const f2 = (n: number) => Math.round(n * 100) / 100

/** A mark (24 grid) drawn into a box w × h centred on (cx, cy); the stroke stays `sw` px on screen. */
export function Mark({ d, cx, cy, w, h, sw, color = MARK_INK, alpha = MARK_ALPHA, dash }: {
  d: string; cx: number; cy: number; w: number; h: number; sw: number; color?: string; alpha?: number; dash?: string
}) {
  return (
    <path d={d} transform={`translate(${f2(cx - w / 2)} ${f2(cy - h / 2)}) scale(${f2(w / 24)} ${f2(h / 24)})`}
      fill="none" stroke={color} strokeOpacity={alpha} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
      vectorEffect="non-scaling-stroke" strokeDasharray={dash} />
  )
}

/** The mark on a token's face: a building alone is a base (dashed roof). */
function faceMark(colour: TokenColour, alone: boolean, cx: number, cy: number, w: number, h: number, sw: number): ReactElement {
  if (colour === 'building' && alone) {
    const dashPx = BASE_MARK.dash.split(' ').map(v => f2((+v * w) / 24)).join(' ')
    return <g><Mark d={BASE_MARK.solid} cx={cx} cy={cy} w={w} h={h} sw={sw} /><Mark d={BASE_MARK.dashed} cx={cx} cy={cy} w={w} h={h} sw={sw} dash={dashPx} /></g>
  }
  return <Mark d={TOKENS[colour].mark} cx={cx} cy={cy} w={w} h={h} sw={sw} />
}

/** The animal cube, isometric, centred at (cx, cy) with edge length e. `ghost`: dashed outline only (a card's
 *  "the animal goes here"). */
export function Cube({ cx, cy, e, ghost }: { cx: number; cy: number; e: number; ghost?: boolean }) {
  const hx = e * 0.87, hy = e * 0.5
  const top = `M${f2(cx)} ${f2(cy - hy - e * 0.5)}L${f2(cx + hx)} ${f2(cy - e * 0.5)}L${f2(cx)} ${f2(cy + hy - e * 0.5)}L${f2(cx - hx)} ${f2(cy - e * 0.5)}Z`
  const left = `M${f2(cx - hx)} ${f2(cy - e * 0.5)}L${f2(cx)} ${f2(cy + hy - e * 0.5)}L${f2(cx)} ${f2(cy + hy + e * 0.5)}L${f2(cx - hx)} ${f2(cy + e * 0.5)}Z`
  const right = `M${f2(cx + hx)} ${f2(cy - e * 0.5)}L${f2(cx)} ${f2(cy + hy - e * 0.5)}L${f2(cx)} ${f2(cy + hy + e * 0.5)}L${f2(cx + hx)} ${f2(cy + e * 0.5)}Z`
  const sw = Math.max(0.8, e * 0.09)
  if (ghost) {
    const d = Math.max(1.4, e * 0.22)
    return <g fill="none" stroke={MARK_INK} strokeOpacity={0.75} strokeWidth={sw} strokeDasharray={`${f2(d)} ${f2(d * 0.8)}`} strokeLinejoin="round"><path d={top} /><path d={left} /><path d={right} /></g>
  }
  return (
    <g stroke={CUBE.edge} strokeWidth={sw} strokeLinejoin="round">
      <ellipse cx={f2(cx)} cy={f2(cy + hy + e * 0.5)} rx={f2(hx * 1.05)} ry={f2(e * 0.22)} fill="rgba(0,0,0,.3)" stroke="none" />
      <path d={left} fill={CUBE.left} /><path d={right} fill={CUBE.right} /><path d={top} fill={CUBE.top} />
    </g>
  )
}

export interface StackProps {
  stack: TokenColour[]
  /** hex size (centre to corner), px */
  s: number
  /** hex centre */
  x?: number
  y?: number
  cube?: boolean
  /** the animal-goes-here outline (pattern diagrams) */
  ghostCube?: boolean
  /** ink rim on every disc: on Bone (diagrams) it holds the shape; on the dark board it's barely there */
  rim?: number
  /** draw the 3D stack down to s = 10 (pattern diagrams on cards); otherwise it switches to MiniStack under 13 */
  full?: boolean
  /** the stack's top token only, faded (a placement preview) */
  preview?: TokenColour
  className?: string
  style?: CSSProperties
}

/** One stack, as an SVG <g>, centred on the hex centre (x, y). Board/diagram size; see MiniStack below 13 px. */
export function StackGlyph({ stack, s, x = 0, y = 0, cube, ghostCube, rim = 0.5, preview, full, className, style }: StackProps) {
  // `full` (the habitats on cards): keep the stacked look down to a 7 px hex, so a small card reads like the large one
  if (s < (full ? 7 : 13)) return <MiniStack stack={stack} s={s} x={x} y={y} cube={cube} className={className} style={style} />
  const g = stackGeometry(s)
  const all: { c: TokenColour; ghost?: boolean }[] = [...stack.map(c => ({ c })), ...(preview ? [{ c: preview, ghost: true }] : [])]
  const n = all.length
  const rimW = Math.max(0.8, s * 0.035)
  // On a card (`full`), a building may stand on any base, so its base is drawn in all three colours at once
  const anyBase = !!full && !preview && n === 2 && all[1].c === 'building'
  const parts: ReactElement[] = []
  if (n > 0) parts.push(<ellipse key="sh" cx={0} cy={f2(g.ground - g.ry * 0.85)} rx={f2(g.rx * 1.1)} ry={f2(g.ry * 1.05)} fill="rgba(0,0,0,.42)" />)
  all.forEach((tok, k) => {
    const a = TOKENS[tok.c]
    const cy = faceY(g, k)
    const band = `M${f2(-g.rx)} ${f2(cy)}L${f2(-g.rx)} ${f2(cy + g.t)}A${f2(g.rx)} ${f2(g.ry)} 0 0 0 ${f2(g.rx)} ${f2(cy + g.t)}L${f2(g.rx)} ${f2(cy)}A${f2(g.rx)} ${f2(g.ry)} 0 0 1 ${f2(-g.rx)} ${f2(cy)}Z`
    const seam = `M${f2(-g.rx)} ${f2(cy + g.t)}A${f2(g.rx)} ${f2(g.ry)} 0 0 0 ${f2(g.rx)} ${f2(cy + g.t)}`
    const op = tok.ghost ? 0.55 : 1
    parts.push(
      <g key={k} opacity={op}>
        {anyBase && k === 0 ? (
          // a building on a card: its base is drawn in thirds (mountain, trunk, building), because any of them will do
          <>
            {(['mountain', 'trunk', 'building'] as TokenColour[]).map((c, i) => {
              const x1 = -g.rx + (2 * g.rx * i) / 3, x2 = -g.rx + (2 * g.rx * (i + 1)) / 3
              // the band's top and bottom edges follow the front of the token's rim
              const dip = (x: number) => g.ry * Math.sqrt(Math.max(0, 1 - (x / g.rx) ** 2))
              const d = `M${f2(x1)} ${f2(cy + dip(x1))}L${f2(x1)} ${f2(cy + g.t + dip(x1))}A${f2(g.rx)} ${f2(g.ry)} 0 0 0 ${f2(x2)} ${f2(cy + g.t + dip(x2))}L${f2(x2)} ${f2(cy + dip(x2))}A${f2(g.rx)} ${f2(g.ry)} 0 0 1 ${f2(x1)} ${f2(cy + dip(x1))}Z`
              return <path key={c} d={d} fill={TOKENS[c].side} />
            })}
            <path d={band} fill="none" stroke={MARK_INK} strokeOpacity={rim} strokeWidth={rimW} />
          </>
        ) : (
          <path d={band} fill={a.side} stroke={MARK_INK} strokeOpacity={rim} strokeWidth={rimW} />
        )}
        <path d={seam} fill="none" stroke={anyBase && k === 0 ? MARK_INK : a.seam} strokeOpacity={anyBase && k === 0 ? 0.55 : 1} strokeWidth={Math.max(1, s * 0.05)} />
        {k < n - 1 && (
          // the light edge just under the next token: dark seam + light edge mark every boundary (≥3 : 1, spec §3)
          <path d={`M${f2(-g.rx * 0.98)} ${f2(cy + Math.max(1.2, s * 0.05))}A${f2(g.rx)} ${f2(g.ry)} 0 0 0 ${f2(g.rx * 0.98)} ${f2(cy + Math.max(1.2, s * 0.05))}`}
            fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={Math.max(0.8, s * 0.035)} />
        )}
        {k === n - 1 && (
          <>
            <ellipse cx={0} cy={f2(cy)} rx={f2(g.rx)} ry={f2(g.ry)} fill={a.top} stroke={MARK_INK} strokeOpacity={rim} strokeWidth={rimW} />
            <path d={`M${f2(-g.rx * 0.72)} ${f2(cy - g.ry * 0.18)}A${f2(g.rx * 0.8)} ${f2(g.ry * 0.62)} 0 0 1 ${f2(g.rx * 0.5)} ${f2(cy - g.ry * 0.62)}`}
              fill="none" stroke="#fff" strokeOpacity={0.28} strokeWidth={Math.max(1, s * 0.06)} strokeLinecap="round" />
            {faceMark(tok.c, k === 0, 0, cy, g.rx * 1.25, g.ry * 1.42, Math.max(1.1, s * 0.055))}
          </>
        )}
      </g>,
    )
  })
  if (cube && n > 0) parts.push(<Cube key="cube" cx={0} cy={f2(topY(g, n) - g.ry * 0.15)} e={s * 0.27} />)
  if (ghostCube) parts.push(<Cube key="ghost" cx={0} cy={f2((n ? topY(g, n) : faceY(g, 0)) - g.ry * 0.15)} e={s * 0.27} ghost />)
  return (
    <g transform={`translate(${f2(x)} ${f2(y)})`} className={className} style={style} aria-hidden>
      {parts}
    </g>
  )
}

/** Mini size: a filled hex, the top token's mark, a pip per token above the first, a cube square. */
export function MiniStack({ stack, s, x = 0, y = 0, cube, className, style }: Pick<StackProps, 'stack' | 's' | 'x' | 'y' | 'cube' | 'className' | 'style'>) {
  const n = stack.length
  const top = n ? stack[n - 1] : null
  const pipR = Math.max(0.9, s * 0.11)
  return (
    <g transform={`translate(${f2(x)} ${f2(y)})`} className={className} style={style} aria-hidden>
      <path d={hexPath(s, Math.max(0.6, s * 0.08))} fill={top ? TOKENS[top].top : 'rgba(243,240,231,.08)'} stroke={top ? TOKENS[top].seam : 'rgba(243,240,231,.18)'} strokeWidth={0.8} />
      {top && s >= 9 && (top === 'building' && n === 1
        ? <Mark d={BASE_MARK.solid} cx={0} cy={-s * 0.08} w={s * 1.05} h={s * 1.05} sw={1} />
        : <Mark d={TOKENS[top].mark} cx={0} cy={-s * 0.08} w={s * 1.05} h={s * 1.05} sw={1} />)}
      {Array.from({ length: Math.max(0, n - 1) }, (_, k) => (
        <circle key={k} cx={f2((k - (n - 2) / 2) * pipR * 2.6)} cy={f2(s * 0.62)} r={f2(pipR)} fill={MARK_INK} fillOpacity={0.85} />
      ))}
      {cube && <rect x={f2(-s * 0.28)} y={f2(-s * 0.36)} width={f2(s * 0.56)} height={f2(s * 0.56)} rx={1} fill={CUBE.top} stroke={CUBE.edge} strokeWidth={0.8} />}
    </g>
  )
}

/** A stack on its own (legends, the hand, the help sheets): an <svg> just big enough for one hex. */
export function StackIcon({ stack, s, cube, socket = true, label, style }: { stack: TokenColour[]; s: number; cube?: boolean; socket?: boolean; label?: string; style?: CSSProperties }) {
  const w = 2 * s, h = Math.sqrt(3) * s
  return (
    <svg width={f2(w)} height={f2(h)} viewBox={`${f2(-s)} ${f2(-h / 2)} ${f2(w)} ${f2(h)}`} style={{ display: 'block', overflow: 'visible', ...style }}
      role={label !== undefined ? 'img' : undefined} aria-label={label ?? stackName(stack)} aria-hidden={label === '' ? true : undefined}>
      {socket && <path d={hexPath(s, 1)} fill="#2C3218" stroke="rgba(243,240,231,.13)" strokeWidth={1} />}
      <StackGlyph stack={stack} s={s} cube={cube} />
    </svg>
  )
}

/** One loose token seen from above (the supply, the hand): a disc with its band showing below, and its mark. */
export function TokenDisc({ colour, d, lifted, faded, style }: { colour: TokenColour; d: number; lifted?: boolean; faded?: boolean; style?: CSSProperties }) {
  const a = TOKENS[colour]
  const r = d / 2, band = Math.max(2, d * 0.14)
  return (
    <svg width={d} height={d + band} viewBox={`0 0 ${d} ${f2(d + band)}`} aria-hidden
      style={{ display: 'block', overflow: 'visible', opacity: faded ? 0.4 : 1, ...style }}>
      {lifted && <ellipse cx={r} cy={f2(d + band + 3)} rx={f2(r * 0.85)} ry={f2(r * 0.22)} fill="rgba(0,0,0,.35)" />}
      <circle cx={r} cy={f2(r + band)} r={f2(r - 0.5)} fill={a.side} stroke={MARK_INK} strokeOpacity={0.45} strokeWidth={1} />
      <circle cx={r} cy={r} r={f2(r - 0.5)} fill={a.top} stroke={MARK_INK} strokeOpacity={0.45} strokeWidth={1} />
      <path d={`M${f2(r * 0.42)} ${f2(r * 0.85)}A${f2(r * 0.62)} ${f2(r * 0.62)} 0 0 1 ${f2(r * 1.2)} ${f2(r * 0.36)}`} fill="none" stroke="#fff" strokeOpacity={0.3} strokeWidth={f2(Math.max(1, d * 0.05))} strokeLinecap="round" />
      <Mark d={TOKENS[colour].mark} cx={r} cy={r} w={d * 0.64} h={d * 0.64} sw={Math.max(1.2, d * 0.055)} />
    </svg>
  )
}
