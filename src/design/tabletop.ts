// src/design/tabletop.ts: HV4 "The tabletop scene", as data (no React, no DOM).
//
// The Home scene is built from parts placed by rule:
//   FIXED SVG (same for every game, drawn from the path data below): the pendant lamp (cord, collar, shade,
//     rim, highlight, bulb, pull-chain), the table (top trapezoid, grain, front edge, underside, floor; its
//     width follows the screen), the place card (ticket) shape, and the light (cone, pool, lid light).
//   GENERATED PER GAME (from games.ts data only): every box. A box is a lid (the game's PrintedCardBack,
//     squashed into a trapezoid), a front face (lamp.table + a flat light tint, name, players, emblem in
//     accent) and a side strip (a slice of the same printed back). Adding a game = a games.ts entry.
//
// Everything here is pure: `tabletopLayout()` is called by TabletopScene.tsx at runtime and by the design
// boards' generator (gen_boards.tsx), so the boards and the component can't drift.
// Units: CSS px, y down, angles in degrees clockwise (CSS rotate()). Spec: spec/hv4-geometry.md.

import { TABLETOP, HOME_LIGHT, HOME_LIGHT_RGB, homeLight } from './tokens'

export type Pt = [number, number]
export interface Rect { x: number; y: number; w: number; h: number }

// ─────────────────────────────────────────────────────────────────────────────
// 1. Colours: they live in tokens.ts (TABLETOP, HOME_LIGHT); re-exported here so the boards' generator and
//    the component read one source.
// ─────────────────────────────────────────────────────────────────────────────
export { TABLETOP }
export const LIGHT_RGB: readonly [number, number, number] = HOME_LIGHT_RGB
const light = homeLight

/** The three gradients HV4 is allowed, all on Home only: the cone, the lit lid, the pool. Nothing else. */
export const CONE_STOPS = HOME_LIGHT.coneStops
export const coneGradient = () => `linear-gradient(180deg, ${CONE_STOPS.map(([p, a]) => `${light(a)} ${Math.round(p * 100)}%`).join(', ')})`
export const LID_LIGHT = HOME_LIGHT.lid
export const POOL_GRADIENT = HOME_LIGHT.pool
/** Flat light on a box front: the cone's alpha at the front's top edge, capped. Text sits on this flat colour. */
export const FRONT_LIGHT_MAX = HOME_LIGHT.frontMax

// ─────────────────────────────────────────────────────────────────────────────
// 2. Fixed SVG parts (path data)
// ─────────────────────────────────────────────────────────────────────────────
/** The pendant lamp, in local coordinates: origin = top centre of the collar. Bounds x −41…33, y 0…57. */
export const LAMP_PART = {
  collar: { x: -5.5, y: 0, w: 11, h: 9, rx: 1.5 },            // fill collar; the cord ends at y 4
  glow: { cx: 0, cy: 38, rx: 34, ry: 10, blur: 6 },           // fill glow (Home only)
  chain: { x: 30, y1: 34, y2: 52, dash: '1.6 1.6', sw: 1.4, bead: { cx: 30, cy: 54, r: 2.8 } },
  bulb: { cx: 0, cy: 35, rx: 17, ry: 6 },
  shade: 'M-40 36C-38 20 -22 7 -8 6h16c14 1 30 14 32 30z',   // fill brassDark
  highlight: 'M-31 30C-27 19 -18 11 -7 9',                      // stroke brassLight 2, round
  rim: 'M-40 36h80',                                            // stroke brassMid 2.5, round
  rimY: 36,        // the cone starts here
  coneTopW: 56,    // cone width at the rim
  height: 57,      // collar top to the chain bead's bottom
  halfW: 41,
} as const

/** Place card: folded top strip + body with two half-round notches (the body's vertical middle). */
export const TICKET_PART = { fold: 8, foldInset: 6, notchR: 6, radius: 6, padX: 14, padTop: 12, padBottom: 12 } as const
export function ticketFoldPath(w: number): string {
  const { fold, foldInset: i } = TICKET_PART
  return `M${i} 0H${w - i}L${w} ${fold}H0Z`
}
/** Body outline (origin = body top-left): square top, notches at mid-height, rounded bottom corners. */
export function ticketBodyPath(w: number, h: number): string {
  const { notchR: r, radius: q } = TICKET_PART
  const m = h / 2
  return `M0 0H${w}V${m - r}A${r} ${r} 0 0 0 ${w} ${m + r}V${h - q}Q${w} ${h} ${w - q} ${h}H${q}Q0 ${h} 0 ${h - q}V${m + r}A${r} ${r} 0 0 0 0 ${m - r}Z`
}

/** Table: top trapezoid (back edge inset, front edge past the frame), grain, edge band, underside, floor. */
export const TABLE_PART = { backInsetRatio: 0.09, overhang: 24, edge: 10, under: 6, grainStep: 23, grainFirst: 18 } as const
export function tableTopPath(W: number, back: number, front: number): string {
  const bi = Math.round(W * TABLE_PART.backInsetRatio), o = TABLE_PART.overhang
  return `M${bi} ${back}H${W - bi}L${W + o} ${front}H${-o}Z`
}
export function grainPaths(W: number, back: number, front: number): string[] {
  const out: string[] = []
  for (let g = back + TABLE_PART.grainFirst; g < front - 6; g += TABLE_PART.grainStep)
    out.push(`M-10 ${g}C${W * 0.24} ${g - 3} ${W * 0.67} ${g + 4} ${W + 15} ${g - 1}`)
  return out
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. The box generator: tiers and proportions
// ─────────────────────────────────────────────────────────────────────────────
// A box, unrotated, is one column: lid trapezoid (lidH tall, top edge inset by `inset` each side) over the
// front rect (frontH). The side strip is the left `side` px of the front. Its outline is a convex hexagon.
// The lid shows the game's PrintedCardBack rendered at w × lidDepth and squashed to lidH (scaleY), clipped to
// the trapezoid; `lidDepth` picks the back's tier and medallion size exactly as a card of that size would.
export type BoxTier = 'lit' | 'stack' | 'flat' | 'seeAll' | 'hero'
export interface TierSpec {
  lidH: number; lidHCompact: number
  frontH: number; frontHCompact: number
  squash: number          // lidH / lidDepth
  insetRatio: number      // lid trapezoid inset = lidH × insetRatio (perspective)
  side: number            // side strip width (a slice of the printed back)
  sideRender: number      // the strip is the left `side` px of a back rendered this wide (so it gets a rim, no medallion)
  name: { size: number; line: number; weight: number; lines: 1 | 2; field: 'name' | 'shortName' }
  players: 'inline' | 'below'
  emblem: number          // emblem size on the front (0 = only the lid's medallion shows it)
  emblemMinW: number      // the front shows the emblem only when the box is at least this wide
  padL: number; padR: number; gap: number   // padL = the space after the side strip (= gap: flex gap does it)
}
export const BOX_TIERS: Record<BoxTier, TierSpec> = {
  // Clocktower on top of the stack: a big lit lid with its medallion, full name
  lit:    { lidH: 48, lidHCompact: 28, frontH: 54, frontHCompact: 48, squash: 0.5, insetRatio: 0.36, side: 22, sideRender: 72,
            name: { size: 19, line: 22, weight: 700, lines: 1, field: 'name' }, players: 'below', emblem: 30, emblemMinW: 0, padL: 12, padR: 14, gap: 12 },
  // the four under it: a lid sliver (the box above covers the rest), short name
  stack:  { lidH: 8, lidHCompact: 7, frontH: 48, frontHCompact: 46, squash: 0.5, insetRatio: 0.6, side: 18, sideRender: 64,
            name: { size: 18, line: 22, weight: 700, lines: 1, field: 'shortName' }, players: 'inline', emblem: 24, emblemMinW: 0, padL: 10, padR: 14, gap: 10 },
  // extra games lying on the table: more lid (its medallion carries the emblem), name over players
  flat:   { lidH: 26, lidHCompact: 18, frontH: 44, frontHCompact: 44, squash: 0.4, insetRatio: 0.35, side: 10, sideRender: 64,
            name: { size: 18, line: 22, weight: 700, lines: 1, field: 'shortName' }, players: 'below', emblem: 24, emblemMinW: 140, padL: 8, padR: 8, gap: 8 },
  // "See all n": same box, the lid is the extras' backs as strips, front "See all n" + chevron
  seeAll: { lidH: 26, lidHCompact: 18, frontH: 44, frontHCompact: 44, squash: 0.4, insetRatio: 0.35, side: 0, sideRender: 0,
            name: { size: 14, line: 20, weight: 620, lines: 1, field: 'name' }, players: 'inline', emblem: 18, emblemMinW: 0, padL: 6, padR: 6, gap: 2 },
  // Create room: the chosen game's box, beside its name (replaces the 92 × 129 card)
  hero:   { lidH: 40, lidHCompact: 40, frontH: 72, frontHCompact: 72, squash: 0.5, insetRatio: 0.3, side: 16, sideRender: 64,
            name: { size: 0, line: 0, weight: 0, lines: 1, field: 'name' }, players: 'inline', emblem: 32, emblemMinW: 0, padL: 0, padR: 0, gap: 0 },
}
export const HERO_BOX = { w: 116 } as const
/** Flat (table row) names, sized as the stack's boxes (18 px names, 13 px counts, 24 px emblems): shortName at the largest of 18 down to 14 that fits on one line with the player count
 *  beside it; failing that, the count goes under the name; failing that, the name wraps to two lines at 14/16
 *  and the count is dropped (it stays in the aria-label). */
export const FLAT_NAME_STEPS = [18, 17, 16, 15, 14] as const

/** Stack seats (top to bottom). Seat 0 is Clocktower. Offsets are per seat, not per game. */
export const STACK_SEATS = [
  { tier: 'lit' as const,   dw: 0,   dx: 0,  rot: -0.5 },
  { tier: 'stack' as const, dw: -16, dx: -5, rot: 0.6 },
  { tier: 'stack' as const, dw: -6,  dx: 5,  rot: -0.7 },
  { tier: 'stack' as const, dw: -26, dx: 9,  rot: 0.5 },
  { tier: 'stack' as const, dw: -12, dx: -4, rot: -0.4 },
]
export const STACK_MAX_W = 340
/** The table row: k slots at every width. n ≤ k extras: all of them; n > k: k − 1 boxes + "See all n". */
export const ROW = { slots: 3, gap: 12, inset: 3, rot: [-2, 1.6, -1.2], dy: [0, 3, 1] } as const

// ─────────────────────────────────────────────────────────────────────────────
// 4. Vertical rhythm
// ─────────────────────────────────────────────────────────────────────────────
export const V = {
  header: 52,              // "Party Games" T.title 36/40, left 16
  ticketTop: 56,           // from safeTop
  ticketBody: { heading: 28, gap1: 8, code: 58, gap2: 6, helper: 18 },  // + padTop/padBottom
  codeError: 18,           // extra body height when the Home code check fails (error line replaces helper, 2 lines)
  // tall | compact
  lampGap: [6, -14],       // ticket bottom → lamp collar (compact tucks the collar behind the card)
  lampGapError: [-14, -32],// same while the Home code error grows the card (compact also hides "Host a game")
  stackGap: [12, 10],      // shade rim → Clocktower lid top
  headingH: 24,            // "Host a game" 20/24 Bodoni 600, left 16, ends 2 above the stack top
  rowGap: [12, 6],         // stack bottom → row lid tops
  tableBackAbove: [44, 36],// table back edge sits this far above the stack bottom
  frontPad: [10, 6],       // row bottom → table front edge
  linksGap: 4,             // underside bottom → link row
  links: 44,
  // slack is shared out: lampGap (longer cord), then the gap under the lamp (a longer light cone).
  // The lamp keeps its designed share; everything else pushes the stack, table and links to the bottom.
  slackShare: { lamp: 0.4, row: 0, links: 0, stack: 0.6 },
} as const
export const COMPACT_BELOW = 700 // free height (viewport − safe areas) under which the scene is compact
export const isCompact = (height: number, safeTop: number, safeBottom: number) => height - safeTop - safeBottom < COMPACT_BELOW

/** Code boxes on the place card: width min(52, floor((W − 24 − 28 − 44) / 6)), 58 tall, gap 6, +14 after box 3. */
export const codeBoxWidth = (W: number) => Math.min(52, Math.floor((W - 24 - 2 * TICKET_PART.padX - 5 * 6 - 14) / 6))

// ─────────────────────────────────────────────────────────────────────────────
// 5. Geometry helpers (pure)
// ─────────────────────────────────────────────────────────────────────────────
const r1 = (n: number) => Math.round(n * 10) / 10
export function rotatePt([x, y]: Pt, deg: number, [ox, oy]: Pt): Pt {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  return [ox + (x - ox) * c - (y - oy) * s, oy + (x - ox) * s + (y - oy) * c]
}
/** Keep the part of a convex polygon on the left of a→b (for a clockwise polygon in y-down, that's inside). */
export function clipHalf(poly: Pt[], a: Pt, b: Pt, keepSign: 1 | -1): Pt[] {
  const side = (p: Pt) => keepSign * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]))
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q)
    if (sp >= 0) out.push(p)
    if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]) }
  }
  return out
}
export function inConvex(poly: Pt[], [x, y]: Pt, eps = 1e-6): boolean {
  let sign = 0
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length]
    const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax)
    if (Math.abs(c) < eps) continue
    const s = c > 0 ? 1 : -1
    if (sign === 0) sign = s; else if (s !== sign) return false
  }
  return true
}
export const squareIn = (poly: Pt[], x: number, y: number, s: number) =>
  inConvex(poly, [x, y]) && inConvex(poly, [x + s, y]) && inConvex(poly, [x + s, y + s]) && inConvex(poly, [x, y + s])
/** Largest axis-aligned square in a convex polygon (1 px grid, binary search on the side). Design-time helper. */
export function largestSquare(poly: Pt[], step = 1): { s: number; x: number; y: number } {
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const fits = (s: number): [number, number] | null => {
    for (let y = y0; y + s <= y1 + 1e-6; y += step) for (let x = x0; x + s <= x1 + 1e-6; x += step) if (squareIn(poly, x, y, s)) return [x, y]
    return null
  }
  let lo = 0, hi = Math.min(x1 - x0, y1 - y0) + 1, at: [number, number] = [x0, y0]
  while (hi - lo > 0.25) { const m = (lo + hi) / 2; const r = fits(m); if (r) { lo = m; at = r } else hi = m }
  return { s: r1(lo), x: r1(at[0]), y: r1(at[1]) }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. The layout
// ─────────────────────────────────────────────────────────────────────────────
export interface BoxLayout {
  key: string              // 'stack0'…'stack4' | 'row0'… | 'seeAll'
  tier: BoxTier
  z: number                // paint order (higher on top)
  x: number; y: number     // unrotated top-left of the whole box (lid top)
  w: number; lidH: number; frontH: number
  inset: number            // lid trapezoid inset at its back edge (the "skew")
  lidDepth: number         // the printed back is rendered w × lidDepth, then scaleY(squash)
  rot: number              // degrees, about `origin`
  origin: Pt               // absolute rotation centre (the box's centre); CSS: transform-origin 50% 50%
  light: number            // flat light alpha on the front (0 off the cone)
  outline: Pt[]            // rotated hexagon: the box's own hit shape (lid ∪ front)
  tapRegion: Pt[]          // conservative visible part (outline minus the box painted above it), convex
  tap: Rect                // a 44 × 44 square inside tapRegion
  showEmblem: boolean
}
export interface TabletopLayout {
  W: number; H: number; compact: boolean; cx: number; safeTop: number; safeBottom: number
  header: Rect
  ticket: { x: number; y: number; w: number; h: number; bodyY: number; bodyH: number
            heading: Rect; code: Rect & { boxW: number; boxH: number; gap: number; split: number }; helper: Rect }
  hostHeading: Rect | null
  lamp: { x: number; y: number; rimY: number }      // collar top centre (the cord runs from y 0 to y + 4)
  cone: { y0: number; y1: number; topW: number; bottomW: number; poly: Pt[]; closed: Pt[] }
  pool: { cx: number; cy: number; rx: number; ry: number }
  table: { back: number; front: number; edgeY: number; underY: number; floorY: number; top: string; grain: string[] }
  stackShadow: { cx: number; cy: number; rx: number; ry: number }
  stack: BoxLayout[]
  row: BoxLayout[]
  seeAll: number | null    // n shown on the "See all n" box
  links: { more: Rect; dev: Rect }
  slack: number
  focus: string[]
}
export interface LayoutInput { width: number; height: number; safeTop: number; safeBottom: number; extras: number; compact: boolean; codeError?: boolean }

/** Cone alpha at y (0 above the rim / below the base). Used for the fronts' flat light. */
export function coneAlpha(y: number, y0: number, y1: number): number {
  const f = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))
  for (let i = 0; i < CONE_STOPS.length - 1; i++) {
    const [a, va] = CONE_STOPS[i], [b, vb] = CONE_STOPS[i + 1]
    if (f >= a && f <= b) return va + ((vb - va) * (f - a)) / (b - a)
  }
  return 0
}
/** Mix the light into a front colour: the flat hex the text sits on. */
export function litHex(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return '#' + c.map((v, i) => Math.round(v * (1 - a) + LIGHT_RGB[i] * a).toString(16).padStart(2, '0')).join('').toUpperCase()
}

function makeBox(key: string, tier: BoxTier, compact: boolean, x: number, y: number, w: number, rot: number, z: number): BoxLayout {
  const T = BOX_TIERS[tier]
  const lidH = compact ? T.lidHCompact : T.lidH, frontH = compact ? T.frontHCompact : T.frontH
  const inset = Math.round(lidH * T.insetRatio * 10) / 10
  const H = lidH + frontH
  const origin: Pt = [x + w / 2, y + H / 2]
  const raw: Pt[] = [[x + inset, y], [x + w - inset, y], [x + w, y + lidH], [x + w, y + H], [x, y + H], [x, y + lidH]]
  const outline = raw.map(p => rotatePt(p, rot, origin))
  return {
    key, tier, z, x, y, w, lidH, frontH, inset, lidDepth: Math.round(lidH / T.squash), rot, origin, light: 0,
    outline, tapRegion: outline, tap: { x: 0, y: 0, w: 44, h: 44 }, showEmblem: w >= T.emblemMinW,
  }
}

/** The front's rotated corners [TL, TR, BR, BL]. */
export function frontCorners(b: BoxLayout): Pt[] {
  const y = b.y + b.lidH, H = b.lidH + b.frontH
  return ([[b.x, y], [b.x + b.w, y], [b.x + b.w, b.y + H], [b.x, b.y + H]] as Pt[]).map(p => rotatePt(p, b.rot, b.origin))
}

/** 44 square: centred on the front's middle (moved down by `bias`), nudged until it sits in the region. */
function placeTap(region: Pt[], c: Pt): Rect {
  const s = 44
  for (let d = 0; d <= 24; d++) for (const [dx, dy] of [[0, d], [0, -d], [d, 0], [-d, 0], [d, d], [-d, d], [d, -d], [-d, -d]] as Pt[]) {
    const x = Math.round((c[0] - s / 2 + dx) * 10) / 10, y = Math.round((c[1] - s / 2 + dy) * 10) / 10
    if (squareIn(region, x, y, s)) return { x, y, w: s, h: s }
  }
  return { x: NaN, y: NaN, w: s, h: s } // flagged by the checks: never ships
}

export function tabletopLayout(inp: LayoutInput): TabletopLayout {
  const { width: W, height: Hh, safeTop, safeBottom, extras: n, compact } = inp
  const m = compact ? 1 : 0
  const cx = W / 2
  const bottom = Hh - safeBottom

  // natural pass (no slack), then share the slack and lay out again
  const build = (addLamp: number, addRow: number, addStack = 0) => {
    const header: Rect = { x: 16, y: safeTop, w: W - 32, h: V.header }
    const tb = V.ticketBody
    const bodyH = TICKET_PART.padTop + tb.heading + tb.gap1 + tb.code + tb.gap2 + tb.helper + (inp.codeError ? V.codeError : 0) + TICKET_PART.padBottom
    const tx = 12, tw = W - 24, ty = safeTop + V.ticketTop
    const bodyY = ty + TICKET_PART.fold
    const boxW = codeBoxWidth(W)
    const hy = bodyY + TICKET_PART.padTop
    const codeY = hy + tb.heading + tb.gap1
    const ticket = {
      x: tx, y: ty, w: tw, h: TICKET_PART.fold + bodyH, bodyY, bodyH,
      heading: { x: tx + TICKET_PART.padX, y: hy, w: tw - 2 * TICKET_PART.padX, h: tb.heading },
      code: { x: tx + TICKET_PART.padX, y: codeY, w: 6 * boxW + 5 * 6 + 14, h: tb.code, boxW, boxH: tb.code, gap: 6, split: 14 },
      helper: { x: tx + TICKET_PART.padX, y: codeY + tb.code + tb.gap2, w: tw - 2 * TICKET_PART.padX, h: tb.helper + (inp.codeError ? V.codeError : 0) },
    }
    const tBottom = ty + ticket.h
    const lampY = tBottom + (inp.codeError ? V.lampGapError[m] : V.lampGap[m]) + addLamp
    const rimY = lampY + LAMP_PART.rimY
    // "Host a game" is not shown on Home (the boxes carry "Host a game" in their labels for screen readers)
    const showHeading = false
    const stackTop = Math.max(rimY + V.stackGap[m] + addStack, showHeading ? tBottom + 4 + V.headingH + 2 : 0)
    const hostHeading: Rect | null = showHeading ? { x: 16, y: stackTop - 2 - V.headingH, w: 120, h: V.headingH } : null

    // the stack
    const stackW = Math.min(W - 40, STACK_MAX_W)
    const stack: BoxLayout[] = []
    let y = stackTop
    STACK_SEATS.forEach((s, i) => {
      const T = BOX_TIERS[s.tier]
      const w = stackW + s.dw
      const lidH = compact ? T.lidHCompact : T.lidH
      const top = i === 0 ? y : y - lidH           // lower boxes: the lid sliver tucks under the box above
      const b = makeBox(`stack${i}`, s.tier, compact, cx - w / 2 + s.dx, top, w, s.rot, 10 - i)
      stack.push(b)
      y = top + b.lidH + b.frontH
    })
    const stackBottom = y
    const coneY1 = stackBottom + 6
    for (const b of stack) b.light = Math.round(Math.min(FRONT_LIGHT_MAX, coneAlpha(b.y + b.lidH + 6, rimY, coneY1)) * 1000) / 1000
    // tap regions: minus the bottom edge of the box painted directly above (conservative, convex)
    stack.forEach((b, i) => {
      if (i > 0) { const up = frontCorners(stack[i - 1]); b.tapRegion = clipHalf(b.outline, up[3], up[2], 1) }
      const f = frontCorners(b)
      b.tap = placeTap(b.tapRegion, [(f[0][0] + f[2][0]) / 2, (f[0][1] + f[2][1]) / 2])
    })

    // the row on the table
    const count = Math.min(n, ROW.slots)
    const seeAll = n > ROW.slots ? n : null
    const rowTop = stackBottom + V.rowGap[m] + addRow
    const row: BoxLayout[] = []
    if (count > 0) {
      const rowW = W - 32
      const slotW = (rowW - (count - 1) * ROW.gap) / count
      for (let i = 0; i < count; i++) {
        const isSee = seeAll !== null && i === count - 1
        const w = Math.floor(slotW - 2 * ROW.inset)
        const x = 16 + i * (slotW + ROW.gap) + ROW.inset
        const b = makeBox(isSee ? 'seeAll' : `row${i}`, isSee ? 'seeAll' : 'flat', compact, x, rowTop + ROW.dy[i], w, ROW.rot[i], 1)
        b.tap = placeTap(b.outline, b.origin)
        row.push(b)
      }
    }
    const rowBottom = row.length ? Math.max(...row.map(b => Math.max(...b.outline.map(p => p[1])))) : stackBottom
    const front = Math.round(rowBottom + V.frontPad[m])
    const back = stackBottom - V.tableBackAbove[m]
    const edgeY = front, underY = front + TABLE_PART.edge, floorY = underY + TABLE_PART.under
    const linksY = floorY + V.linksGap
    const links = { more: { x: 16, y: linksY, w: 104, h: V.links }, dev: { x: W - 16 - 148, y: linksY, w: 148, h: V.links } }
    const bottomBW = stackW + 24
    const cone = {
      y0: rimY, y1: coneY1, topW: LAMP_PART.coneTopW, bottomW: bottomBW,
      poly: [[cx - LAMP_PART.coneTopW / 2, rimY], [cx + LAMP_PART.coneTopW / 2, rimY], [cx + bottomBW / 2, coneY1], [cx - bottomBW / 2, coneY1]] as Pt[],
      closed: [[cx - LAMP_PART.coneTopW / 2, rimY], [cx + LAMP_PART.coneTopW / 2, rimY], [cx + LAMP_PART.coneTopW / 2, rimY], [cx - LAMP_PART.coneTopW / 2, rimY]] as Pt[],
    }
    return {
      header, ticket, hostHeading, lamp: { x: cx, y: lampY, rimY }, cone,
      pool: { cx, cy: stackBottom + 2, rx: Math.min(W / 2 - 4, stackW / 2 + 20), ry: compact ? 24 : 30 },
      table: { back, front, edgeY, underY, floorY, top: tableTopPath(W, back, front), grain: grainPaths(W, back, front) },
      stackShadow: { cx, cy: stackBottom + 2, rx: stackW / 2 - 10, ry: 9 },
      stack, row, seeAll, links, end: linksY + V.links,
    }
  }
  const first = build(0, 0)
  const slack = Math.floor(bottom - first.end)
  const s = Math.max(0, slack)
  const L = build(Math.floor(s * V.slackShare.lamp), Math.floor(s * V.slackShare.row), s - Math.floor(s * V.slackShare.lamp) - Math.floor(s * V.slackShare.row))
  // extra slack below the links is just floor
  const focus = ['code', ...L.stack.map(b => b.key), ...L.row.map(b => b.key), 'more', 'dev']
  const { end: _end, ...rest } = L
  return { W, H: Hh, compact, cx, safeTop, safeBottom, ...rest, slack, focus }
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. More games (the set-aside pile): same parts, flat light (no gradients off Home)
// ─────────────────────────────────────────────────────────────────────────────
export const MORE = { header: 52, filterLabel: 20, filterGap: 4, chips: 44, chipH: 36, chipGap: 3, hintGap: 6, hint: 18, lampGap: 8, stackGap: 10, tableBelow: 10 } as const
export interface MoreLayout {
  W: number; compact: boolean; cx: number
  header: Rect; filter: Rect; chips: Rect; hint: Rect
  lamp: { x: number; y: number; rimY: number }
  stack: BoxLayout[]
  pool: { cx: number; cy: number; rx: number; ry: number }
  table: { back: number; front: number; edgeY: number; underY: number; floorY: number; top: string; grain: string[] }
  stackShadow: { cx: number; cy: number; rx: number; ry: number }
  contentBottom: number     // scrolls inside the frame when this passes H − safeBottom
}
export function moreLayout(inp: { width: number; height: number; safeTop: number; safeBottom: number; count: number; compact: boolean }): MoreLayout {
  const { width: W, safeTop, count, compact } = inp
  const cx = W / 2
  const header: Rect = { x: 4, y: safeTop, w: W - 12, h: MORE.header }
  const filter: Rect = { x: 16, y: safeTop + MORE.header + 4, w: W - 32, h: MORE.filterLabel }
  const chips: Rect = { x: 16, y: filter.y + filter.h + MORE.filterGap, w: W - 32, h: MORE.chips }
  const hint: Rect = { x: 16, y: chips.y + chips.h + MORE.hintGap, w: W - 32, h: MORE.hint }
  const lampY = hint.y + hint.h + MORE.lampGap
  const rimY = lampY + LAMP_PART.rimY
  const stackW = Math.min(W - 40, STACK_MAX_W)
  const stack: BoxLayout[] = []
  let y = rimY + MORE.stackGap
  for (let i = 0; i < count; i++) {
    const seat = STACK_SEATS[i === 0 ? 0 : 1 + ((i - 1) % 4)]
    const tier = i === 0 ? 'lit' : 'stack'
    const T = BOX_TIERS[tier]
    const w = stackW + seat.dw
    const lidH = compact ? T.lidHCompact : T.lidH
    const top = i === 0 ? y : y - lidH
    const b = makeBox(`more${i}`, tier, compact, cx - w / 2 + seat.dx, top, w, seat.rot, 100 - i)
    stack.push(b)
    y = top + b.lidH + b.frontH
  }
  stack.forEach((b, i) => {
    if (i > 0) { const up = frontCorners(stack[i - 1]); b.tapRegion = clipHalf(b.outline, up[3], up[2], 1) }
    const f = frontCorners(b)
    b.tap = placeTap(b.tapRegion, [(f[0][0] + f[2][0]) / 2, (f[0][1] + f[2][1]) / 2])
  })
  const back = y - 40, front = y + MORE.tableBelow + 14
  return {
    W, compact, cx, header, filter, chips, hint, lamp: { x: cx, y: lampY, rimY }, stack,
    pool: { cx, cy: y + 2, rx: Math.min(W / 2 - 4, stackW / 2 + 20), ry: 26 },
    table: { back, front, edgeY: front, underY: front + TABLE_PART.edge, floorY: front + TABLE_PART.edge + TABLE_PART.under, top: tableTopPath(W, back, front), grain: grainPaths(W, back, front) },
    stackShadow: { cx, cy: y + 2, rx: stackW / 2 - 10, ry: 9 },
    contentBottom: front + TABLE_PART.edge + TABLE_PART.under,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. Motion (ms). motion-hv4.css implements these; the geometry spec tabulates them.
// ─────────────────────────────────────────────────────────────────────────────
export const ENTRANCE = {
  chain: { at: 0, dur: 180, pull: 6 },             // pull-chain down 6 px and back (the click)
  bulb: { at: 140, warm: 220, on: 420 },           // bulbOff → bulbWarm at +220 → bulbOn at +420; glow fades in with it
  cone: { at: 300, dur: 560 },                     // clip-path from `closed` to `poly` (top down), opacity 0 → 1
  pool: { at: 700, dur: 500 },                     // opacity 0 → 1, scale .7 → 1
  boxes: { at: 640, stagger: 110, dur: 260 },      // each box's dim veil rgba(12,9,7,.74) fades out, top to bottom (seat 0…4)
  row: { at: 1200, stagger: 80, dur: 260 },        // then the table row, left to right
  total: 1640,
  storageKey: 'pg-home-lit',                       // sessionStorage; replaces 'pg-home-dealt'
} as const
export const TAP_LIFT = {
  press: { dur: 90, y: 2, scale: 0.98 },           // translateY(2px) scale(.98), linear
  slide: { dur: 260, x: 14, y: -8, scale: 1.02 },  // slides out (toward the open side of the row: +x for the stack) and lifts, EASE_OUT
  shadow: '0 14px 16px -6px rgba(10,8,6,.7)',
  navigateAt: 350,
  reduced: 120,                                    // reduced motion: focus ring 120 ms, then navigate
} as const
