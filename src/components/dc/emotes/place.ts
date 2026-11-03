// Where emotes and bubbles go (final_A/dc-chat §2–3, `place()` in design/parts.js, ported): under the sender's seat,
// 16 below the strip, 12 from the edges. A new emote tries row 1, sliding up to 60% of its width off its seat to fit;
// failing that, row 2, 0.9 × its size lower. Never further down than strip + 2.2 × size, clear of a takeover's buttons.
// A bubble hangs 14 under its own seat's emote, or steps under any emote it would overlap.

export interface SeatPoint { cx: number; cy: number; r: number }
export interface PlacedEmote { from: string; row: number; left: number; top: number; size: number; tail: number }
export interface PlacedBubble { from: string; left: number; top: number; tail: number }

/** The emote's size: min(40% of the width, 20% of the height), and 80% of that from 3 on screen at once. */
export function emoteSize(w: number, h: number, onScreen: number) {
  const e = Math.round(Math.min(w * 0.4, h * 0.2))
  return onScreen >= 3 ? Math.round(e * 0.8) : e
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** A new emote among those up (`placed`): its row, box and where its tail meets the seat. `stripBottom` is the strip's. */
export function placeEmote(from: string, seat: SeatPoint, size: number, placed: PlacedEmote[], w: number, stripBottom: number): PlacedEmote {
  const z = size
  const c0 = clamp(seat.cx, 12 + z / 2, w - 12 - z / 2)
  let cx = c0, row = 0, ok = false
  // two rows: a third would reach past strip + 2.2 × size
  for (row = 0; row < 2 && !ok; row++) {
    const inRow = placed.filter(p => p.row === row)
    for (const cand of [c0, ...inRow.flatMap(p => [p.left + p.size + 4 + z / 2, p.left - 4 - z / 2])]) {
      const c = clamp(cand, 12 + z / 2, w - 12 - z / 2)
      if (Math.abs(c - seat.cx) > z * 0.6) continue
      if (inRow.every(p => c - z / 2 >= p.left + p.size + 2 || c + z / 2 <= p.left - 2)) { cx = c; ok = true; break }
    }
    if (ok) break
  }
  if (!ok) { row = 1; cx = c0 }
  const left = cx - z / 2
  return { from, row, left, top: stripBottom + 16 + row * Math.round(z * 0.9), size: z, tail: seat.cx - left }
}

/** A bubble `width` wide, given the emotes up. */
export function placeBubble(from: string, seat: SeatPoint, width: number, emotes: PlacedEmote[], w: number, stripBottom: number): PlacedBubble {
  const cx = clamp(seat.cx, 12 + width / 2, w - 12 - width / 2)
  const left = cx - width / 2
  let top = stripBottom + 16
  const own = emotes.find(p => p.from === from)
  if (own) top = own.top + own.size + 14
  else for (const p of emotes) if (left < p.left + p.size && left + width > p.left && top < p.top + p.size) top = Math.max(top, p.top + p.size + 14)
  return { from, left, top, tail: clamp(seat.cx - left, 14, width - 14) }
}
