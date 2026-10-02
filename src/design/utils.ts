// Pure helpers for the unified design system (no React, so they're unit-testable).
import { ROOM_CODE_CHARS } from '../utils/roomCode'

/** '#C3AEFF' + .5 → 'rgba(195,174,255,0.5)' */
export function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** 252 → '4:12', 8 → '0:08'. Negative clamps to 0. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** 'K7QM2X' → 'K7Q M2X' (space after the 3rd character, for reading aloud). */
export function chunkCode(code: string): string {
  return code.length > 3 ? `${code.slice(0, 3)} ${code.slice(3)}` : code
}

/** 'K7QM2X' → 'K 7 Q, M 2 X' */
export function spellCode(code: string): string {
  const a = code.slice(0, 3).split('').join(' ')
  const b = code.slice(3).split('').join(' ')
  return b ? `${a}, ${b}` : a
}

/** Uppercases and drops anything that can't appear in a room code (including 0 O 1 I). */
export function sanitizeCode(raw: string, max = 6): string {
  return raw.toUpperCase().split('').filter(c => ROOM_CODE_CHARS.includes(c)).join('').slice(0, max)
}

/**
 * Initials for each name: the first letter, or the first two letters when two players
 * share a first letter.
 */
export function initialsFor(names: string[]): string[] {
  const firsts = names.map(n => n.trim().charAt(0).toUpperCase())
  return names.map((n, i) => {
    const clash = firsts.some((f, j) => j !== i && f === firsts[i])
    const t = n.trim()
    return clash ? t.charAt(0).toUpperCase() + t.charAt(1).toLowerCase() : firsts[i]
  })
}

/** "Waiting for Priya", "Waiting for Priya and 1 other", "Waiting for Priya and 2 others" */
export function waitingLabel(names: string[]): string {
  if (names.length === 0) return 'Waiting'
  const rest = names.length - 1
  if (rest === 0) return `Waiting for ${names[0]}`
  return `Waiting for ${names[0]} and ${rest} ${rest === 1 ? 'other' : 'others'}`
}

/** Font size for the value on a lifted card: 40, stepping to 34 / 28 for long words. */
export function revealFontSize(value: string): number {
  const longest = Math.max(0, ...value.split(/\s+/).map(w => w.length))
  return longest > 10 ? 28 : longest > 8 ? 34 : 40
}

export interface OvalGeometry { cx: number; cy: number; rx: number; ry: number }

/** What `ovalGeometry` returns: the seat ellipse plus the seat sizes and the lamp pool it was built for. */
export interface SeatLayout extends OvalGeometry {
  /** token diameter: 44 up to 12 players, 36 for 13–15 (the tap area stays 44 × 44) */
  tokenSize: number
  /** name label width under the token (ellipsis): 64, or 56 with 36 px tokens */
  labelWidth: number
  /** token bottom to label top: 6, or 4 with 36 px tokens */
  labelGap: number
  /** the lamp pool: an ellipse centred on (cx, cy), radii (rx − 30, ry − 50), never negative */
  poolRx: number
  poolRy: number
}

/** Tap area of a seat, whatever the token size. */
export const SEAT_HIT = 44
/** Clear space between the seating zone and the header above / tray below. */
export const SEAT_ZONE_INSET = 8
/** The circle never gets taller than this times its width ("near-round"). */
export const SEAT_RY_CAP = 1.3

/** Token diameter for a table of n: 44 up to 12 players, 36 for 13–15 (cv3-screens-2, circle geometry). */
export function seatTokenSize(n: number): 44 | 36 {
  return n <= 12 ? 44 : 36
}

/** Name label width for a token size: 64 under a 44 token, 56 under a 36 token. */
export function seatLabelWidth(tokenSize: number): number {
  return tokenSize >= 44 ? 64 : 56
}

/**
 * Seating ellipse for the free zone between the header and the tray (the container), per the final
 * circle rules (cv3-screens-2.md):
 *
 *   S   = seatTokenSize(n)            Lw = 64 | 56           zone = [inset, height − inset]
 *   rx  = W/2 − 16 − Lw/2             (the side labels keep a 16 px gutter)
 *   ry  = min((zone − S − 34) / 2, 1.3·rx)
 *   cy  = (ztop + zbot − 20) / 2      (S/2 + 7 clear above for ring and notch, S/2 + 27 below for the You plate)
 *
 * `opts.tokenSize` overrides S (Lw and the label gap follow it). Everything is clamped at 0, so an
 * unmeasured (0 × 0) container gives a degenerate but valid layout.
 */
export function ovalGeometry(
  width: number,
  height: number,
  seats = 0,
  opts: { tokenSize?: number; labelWidth?: number; inset?: number } = {},
): SeatLayout {
  const tokenSize = opts.tokenSize ?? seatTokenSize(seats)
  const labelWidth = opts.labelWidth ?? seatLabelWidth(tokenSize)
  const labelGap = tokenSize >= 44 ? 6 : 4
  const inset = opts.inset ?? SEAT_ZONE_INSET
  const ztop = inset
  const zbot = height - inset
  const rx = Math.max(0, width / 2 - 16 - labelWidth / 2)
  const ry = Math.max(0, Math.min((zbot - ztop - tokenSize - 34) / 2, SEAT_RY_CAP * rx))
  const cy = (ztop + zbot - 20) / 2
  return {
    cx: width / 2, cy, rx, ry,
    tokenSize, labelWidth, labelGap,
    poolRx: Math.max(0, rx - 30), poolRy: Math.max(0, ry - 50),
  }
}

/** Shortest arc between neighbouring seats that keeps a side label clear of the next token's badge. */
export function minSeatArc(tokenSize: number): number {
  return tokenSize + (tokenSize >= 44 ? 6 : 4) + 14 + 7 // S + gap + label line + ring/notch → 71 | 61
}

/**
 * Places n seats at equal arc length around the ellipse, starting at bottom centre
 * (the viewer's seat) and going clockwise on screen (y grows downward), i.e. up the left side.
 * Equivalent to the spec's point(t) = (cx − rx·sin t, cy + ry·cos t). One function for every
 * screen (day, vote, dawn and night all use equal arc; the night frames' equal angle is not used).
 */
export function ovalSeatPositions(n: number, g: OvalGeometry): { x: number; y: number }[] {
  if (n <= 0) return []
  return ovalPointsAt(Array.from({ length: n }, (_, s) => s / n), g)
}

/**
 * Points on the seat ellipse at fractions of its arc length (0 = bottom centre, then clockwise up the left, as
 * ovalSeatPositions). Fractions wrap, so 1.1 is 0.1. Used to move seats round the table rather than across it.
 */
export function ovalPointsAt(fracs: number[], g: OvalGeometry): { x: number; y: number }[] {
  const STEPS = 720
  const start = Math.PI / 2 // bottom centre with y down
  const pts: { t: number; len: number }[] = [{ t: start, len: 0 }]
  let total = 0
  let px = g.cx + g.rx * Math.cos(start), py = g.cy + g.ry * Math.sin(start)
  for (let i = 1; i <= STEPS; i++) {
    const t = start + (i / STEPS) * Math.PI * 2
    const x = g.cx + g.rx * Math.cos(t), y = g.cy + g.ry * Math.sin(t)
    total += Math.hypot(x - px, y - py)
    pts.push({ t, len: total })
    px = x; py = y
  }
  return fracs.map(fr => {
    const target = (((fr % 1) + 1) % 1) * total
    let lo = 0, hi = pts.length - 1
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pts[mid].len < target) lo = mid; else hi = mid }
    const a = pts[lo], b = pts[hi]
    const f = b.len === a.len ? 0 : (target - a.len) / (b.len - a.len)
    const t = a.t + (b.t - a.t) * f
    return { x: g.cx + g.rx * Math.cos(t), y: g.cy + g.ry * Math.sin(t) }
  })
}

// ── Night and dawn (round 6): the seating plan ──────────────────────────────────────────────────
/** Smallest cell in the seating plan: a 56 px name label under the token. */
export const PLAN_MIN_CELL = 56
/** Row pitch in the seating plan: token + gap + 14 px label + 12 (ring, notch and air). */
export const planRowHeight = (tokenSize: number) => (tokenSize >= 44 ? 76 : 66)

export interface PlanLayout {
  cols: number
  rows: number
  /** width of one cell (the container width / cols) */
  cellWidth: number
  /** name label width: min(64, cell − 4) */
  labelWidth: number
  rowHeight: number
  /** total height of the plan */
  height: number
}

/**
 * The night seating plan (spec/night-screens.md §2): everyone but you, in seat order clockwise from your left,
 * in a grid. As many columns as fit at PLAN_MIN_CELL, then balanced so rows differ by at most one:
 *   maxCols = floor(width / 56); rows = ceil(n / maxCols); cols = ceil(n / rows)
 * 375 wide (343 content): 6 columns; 360 wide (328): 5. The last row is centred.
 */
export function planLayout(width: number, count: number, tokenSize: number): PlanLayout {
  const maxCols = Math.max(1, Math.floor(width / PLAN_MIN_CELL))
  const rows = count > 0 ? Math.ceil(count / maxCols) : 0
  const cols = rows > 0 ? Math.ceil(count / rows) : 1
  const cellWidth = width / cols
  const rowHeight = planRowHeight(tokenSize)
  return { cols, rows, cellWidth, labelWidth: Math.min(64, Math.floor(cellWidth - 4)), rowHeight, height: rows * rowHeight }
}

/** Seat order for the plan: the players after you, clockwise, ending with the player on your right. */
export function clockwiseFromLeft(seatOrder: string[], myId: string): string[] {
  const i = seatOrder.indexOf(myId)
  if (i < 0) return seatOrder.slice()
  return [...seatOrder.slice(i + 1), ...seatOrder.slice(0, i)]
}
