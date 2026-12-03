// The Champion hint's "Why?" (ChampionHint.tsx): a row tapped, set against another. The first row against the second;
// any other row against the first ("vs first choice"). A turn's rows by the Power each leads to, a question's by the
// net's percent. No win chance (#540).
import type { Advice } from '../../utils/dc/ml/advice'

export interface WhyOf {
  lead: { label: string; value: string }
  /** what it is set against: the second row for the first, the first for any other */
  vs: { label: string; value: string; first: boolean }
  /** the lead's edge over it, signed: "+1.3 Power", "−12%" */
  gap: string
  turn: boolean
}

const MINUS = '−'
const signed = (n: number, text: string) => (n > 0 ? '+' : n < 0 ? MINUS : '±') + text
const power1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1)
const pct = (p: number) => (p > 0 && p < 0.01 ? '<1%' : Math.round(p * 100) + '%')

/** Row `i` of `a` set against another, or null: one row only, an only move, or no values to set side by side. */
export function whyOf(a: Advice | null | undefined, i: number): WhyOf | null {
  if (!a || a.forced || a.rows.length < 2 || i < 0 || i >= a.rows.length) return null
  const r = a.rows[i]
  const o = i === 0 ? a.rows[1] : a.rows[0]
  const turn = a.rows.some(x => x.move.kind === 'move')
  if (turn) {
    if (r.power === undefined || o.power === undefined) return null
    const d = Math.round((r.power - o.power) * 10) / 10
    return { lead: { label: r.label, value: power1(r.power) }, vs: { label: o.label, value: power1(o.power), first: i > 0 }, gap: signed(d, power1(Math.abs(d)) + ' Power'), turn }
  }
  const d = Math.round((r.p - o.p) * 100)
  return { lead: { label: r.label, value: pct(r.p) }, vs: { label: o.label, value: pct(o.p), first: i > 0 }, gap: signed(d, Math.abs(d) + '%'), turn }
}
