// Round 8, round 9: the pure part of the Clocktower lobby's seating circle (SeatRing.tsx, Seance.tsx). Tested in
// design/lobbySquare.test.ts.
import { getSetup } from '../../data/setup'
export interface SquareSeat {
  id: string
  name: string
  you?: boolean
  away?: boolean
  /** round 9: a player who has just left, kept for a moment so their seat can withdraw (not interactive) */
  leaving?: boolean
}
export type CircleSlot = { kind: 'player'; seat: SquareSeat; order: number } | { kind: 'open'; key: string }

/**
 * Which seats to draw, going round the circle from the bottom centre clockwise:
 * the players in seat order starting with you (or with the first player if you're not seated), then the open
 * chairs, which sit where the next arrivals will: after the last player and before the first.
 * `open` is openSeatCount(n, 5, 15): the chairs fill in fives (5, 10, 15).
 */
export function circleSeats(seats: SquareSeat[], open: number): CircleSlot[] {
  const me = seats.findIndex(s => s.you)
  const k = me > 0 ? me : 0
  const players: CircleSlot[] = seats.map((seat, order) => ({ kind: 'player' as const, seat, order }))
  const rotated = [...players.slice(k), ...players.slice(0, k)]
  // the open chairs go between the last player (seat order) and the first: i.e. just before seat 0 in the rotation
  const firstAt = rotated.findIndex(s => s.kind === 'player' && s.order === 0)
  const opens: CircleSlot[] = Array.from({ length: open }, (_, i) => ({ kind: 'open' as const, key: `open-${i}` }))
  if (firstAt <= 0) return [...rotated, ...opens]
  return [...rotated.slice(0, firstAt), ...opens, ...rotated.slice(firstAt)]
}

/** Round 9. Players who have just left, put back where they sat (after the player who was before them) and marked
 *  `leaving`, so their seat can withdraw before the circle closes up. `after` null: they were first. */
export function withLeavers(seats: SquareSeat[], leavers: { seat: SquareSeat; after: string | null }[]): SquareSeat[] {
  const shown = [...seats]
  for (const g of leavers) {
    const at = g.after === null ? 0 : shown.findIndex(s => s.id === g.after) + 1
    shown.splice(at <= 0 && g.after !== null ? shown.length : at, 0, { ...g.seat, leaving: true, you: false })
  }
  return shown
}

/** Round 9. Where the planchette goes for a newcomer: their initial (A–Z), or YES when it isn't a letter. */
export function planchetteLetter(name: string): string {
  const ch = name.trim().charAt(0).toUpperCase()
  return /^[A-Z]$/.test(ch) ? ch : 'YES'
}

// ── The role counts (getSetup, live) ─────────────────────────────────────────────────────────────

export type RoleType = 'townsfolk' | 'outsider' | 'minion' | 'demon'
export interface RoleCount { type: RoleType; n: number; one: string; many: string }
export const LOBBY_MIN = 5
export const LOBBY_MAX = 15

/** The four counts for n players, or null outside 5–15 (roles aren't dealt yet). */
export function roleCounts(n: number): RoleCount[] | null {
  if (n < LOBBY_MIN || n > LOBBY_MAX) return null
  const s = getSetup(n)
  return [
    { type: 'townsfolk', n: s.townsfolk, one: 'Townsfolk', many: 'Townsfolk' },
    { type: 'outsider', n: s.outsiders, one: 'Outsider', many: 'Outsiders' },
    { type: 'minion', n: s.minions, one: 'Minion', many: 'Minions' },
    { type: 'demon', n: 1, one: 'Demon', many: 'Demons' },
  ]
}

/** The role-type frames (A's plain icons, 32 grid): the shape carries the type. */
export const TYPE_FRAME: Record<RoleType, string> = {
  townsfolk: 'M16 3a13 13 0 1 1 0 26a13 13 0 1 1 0-26z',
  outsider: 'M20.3 3.7A13 13 0 1 0 28.3 11.7',
  minion: 'M4.5 4h23v13.5L16 29.5 4.5 17.5z',
  demon: 'M16 30.5L4 20V5l5.3 4L16 4.5 22.7 9 28 5v15z',
}
