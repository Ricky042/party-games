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

// Seats are placed by their token's centre. Above it the token needs ~22 px; below it the token
// plus its name label need ~42 px — so the top and bottom padding differ.
const SEAT_TOP = 30
const SEAT_BOTTOM = 48

/**
 * Seating ellipse for a container: as big as the space allows, but kept close to round
 * (it only stretches taller for big tables, so 13–15 names don't collide), and padded so the
 * bottom seat's name never spills out of the box onto whatever sits below.
 */
export function ovalGeometry(width: number, height: number, seats = 0): OvalGeometry {
  const rxMax = Math.max(0, (width - 32) / 2 - 32)
  const ryMax = (height - SEAT_TOP - SEAT_BOTTOM) / 2
  const stretch = seats > 12 ? 1.4 : seats > 9 ? 1.2 : 1.05
  const ry = Math.max(110, Math.min(ryMax, rxMax * stretch))
  const rx = Math.min(rxMax, ry * 1.1)
  return { cx: width / 2, cy: height / 2 + (SEAT_TOP - SEAT_BOTTOM) / 2, rx, ry }
}

/**
 * Places n seats at equal arc length around the ellipse, starting at bottom centre
 * (the viewer's seat) and going clockwise on screen (y grows downward).
 */
export function ovalSeatPositions(n: number, g: OvalGeometry): { x: number; y: number }[] {
  if (n <= 0) return []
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
  const out: { x: number; y: number }[] = []
  let k = 0
  for (let s = 0; s < n; s++) {
    const target = (s / n) * total
    while (k < pts.length - 1 && pts[k + 1].len < target) k++
    const a = pts[k], b = pts[Math.min(k + 1, pts.length - 1)]
    const f = b.len === a.len ? 0 : (target - a.len) / (b.len - a.len)
    const t = a.t + (b.t - a.t) * f
    out.push({ x: g.cx + g.rx * Math.cos(t), y: g.cy + g.ry * Math.sin(t) })
  }
  return out
}
