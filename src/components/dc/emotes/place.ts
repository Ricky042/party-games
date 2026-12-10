// Where emotes and bubbles go (final_A/dc-chat §2–3, `place()` in design/parts.js, ported): under the sender's seat,
// 16 below the strip, 12 from the edges. A new emote tries row 1, sliding up to 60% of its width off its seat to fit;
// failing that, row 2, 0.9 × its size lower. Never further down than strip + 2.2 × size, clear of a takeover's buttons.
// A bubble hangs 14 under its own seat's emote, or steps under any emote it would overlap.

export interface SeatPoint { cx: number; cy: number; r: number }
/** `size` is the width (rows and sliding go by it, §7b); `h` the height (a taunt tile is 120 × 100) */
export interface PlacedEmote { from: string; row: number; left: number; top: number; size: number; h: number; tail: number }
export interface PlacedBubble { from: string; left: number; top: number; tail: number }

/** The handoff's size, min(40% of the width, 20% of the height), made smaller (EMOTE_SCALE, the user's call, #239), and
 *  80% of that from 3 on screen at once. */
export const EMOTE_SCALE = 0.75
export function emoteSize(w: number, h: number, onScreen: number) {
  const e = Math.round(Math.min(w * 0.4, h * 0.2) * EMOTE_SCALE)
  return onScreen >= 3 ? Math.round(e * 0.8) : e
}

/** A taunt or meme tile's width (§7b: 132 at 390 wide, 144 at 430, 116 at 375 × 667, about 85% of an emote's), at
 *  the same EMOTE_SCALE, and 80% from 3 on screen at once; its height is 100/120 of that. */
export function tauntSize(w: number, h: number, onScreen: number) {
  const e = Math.round(Math.min(w * 0.4, h * 0.2) * 0.85 * EMOTE_SCALE)
  return onScreen >= 3 ? Math.round(e * 0.8) : e
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** A new emote among those up (`placed`): its row, box and where its tail meets the seat. `stripBottom` is the strip's. */
export function placeEmote(from: string, seat: SeatPoint, size: number, placed: PlacedEmote[], w: number, stripBottom: number, h = size): PlacedEmote {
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
  return { from, row, left, top: stripBottom + 16 + row * Math.round(z * 0.9), size: z, h, tail: seat.cx - left }
}

/** The emotes still up, placed again in the order they arrived, each at its own size, so one pushed to row 2 goes back
 *  up to the top once the one above it has gone (the user's call). */
export function replaceEmotes(items: { from: string; seat: SeatPoint; size: number; h: number }[], w: number, stripBottom: number): PlacedEmote[] {
  const out: PlacedEmote[] = []
  for (const it of items) out.push(placeEmote(it.from, it.seat, it.size, out, w, stripBottom, it.h))
  return out
}

/** A bubble `width` wide, given the emotes up. */
export function placeBubble(from: string, seat: SeatPoint, width: number, emotes: PlacedEmote[], w: number, stripBottom: number): PlacedBubble {
  const cx = clamp(seat.cx, 12 + width / 2, w - 12 - width / 2)
  const left = cx - width / 2
  let top = stripBottom + 16
  const own = emotes.find(p => p.from === from)
  if (own) top = own.top + own.h + 14
  else for (const p of emotes) if (left < p.left + p.size && left + width > p.left && top < p.top + p.h) top = Math.max(top, p.top + p.h + 14)
  return { from, left, top, tail: clamp(seat.cx - left, 14, width - 14) }
}
