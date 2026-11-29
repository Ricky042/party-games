// War of Light ML bot (docs/ml.md): what the winning seats did differently, from eval rows (pool.ts, detail 1 or more).
// An early warning, not a verdict: a card a winning seat owns may be there because it was winning. Pure, tested.
import type { Row, SeatRow } from '../pool'

export interface Lift {
  id: string
  /** seats that ended the game owning it */
  seats: number
  /** their mean win share in fair shares (a fair seat takes 1), less that of all the seats picked */
  lift: number
}

/** A seat's win share in fair shares, so the player counts add up. */
export const winIndex = (row: Row, seat: SeatRow) => seat.w * row.n

/** Cards a seat is dealt or handed, not ones it chose. */
const chosen = (id: string) => id !== 'weakness' && !id.startsWith('wlSv')

/** Card → how the picked seats that ended owning it did beside all the picked seats, best first. Cards fewer than
 *  `minSeats` of them owned are left out, and games with a problem. */
export function cardLifts(rows: readonly Row[], pick: (s: SeatRow) => boolean, minSeats = 40): Lift[] {
  const cards = new Map<string, { seats: number; sum: number }>()
  let seats = 0, sum = 0
  for (const r of rows) {
    if (r.issue) continue
    for (const s of r.s) {
      if (!pick(s)) continue
      const w = winIndex(r, s)
      seats += 1; sum += w
      for (const id of new Set(s.own ?? [])) {
        if (!chosen(id)) continue
        const c = cards.get(id) ?? { seats: 0, sum: 0 }
        c.seats += 1; c.sum += w
        cards.set(id, c)
      }
    }
  }
  return [...cards].filter(([, c]) => c.seats >= minSeats).map(([id, c]) => ({ id, seats: c.seats, lift: c.sum / c.seats - sum / seats }))
    .sort((a, b) => b.lift - a.lift || a.id.localeCompare(b.id))
}
