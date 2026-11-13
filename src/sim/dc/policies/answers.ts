// Sensible answers to a prompt (the planner's; random's are in random.ts). A prompt that costs the bot cards (discard,
// destroy, put on top, add to the Line-Up) gets the worst cards it owns, and an optional one only the junk (Punches,
// Vulnerabilities, Weaknesses, anything worth next to nothing); a prompt that gives it cards (gain, take, play, put
// into your hand) gets the best, as many as allowed; a Defense is used when the bot has one. Option prompts are
// random: what an option means is in the card's text only.
import type { DcAnswer, DcPrompt } from '../../../types/dc'
import { baseId, cardOf } from '../../../utils/dcLogic'
import type { Rng } from '../rng'
import { randomAnswer } from './random'
import type { View } from '../types'

const COSTS_CARDS = /destroy|discard|on top of your deck|bottom of your deck|add to the Line-Up|dealt back/i
/** at or below this a card is junk: it can go without a thought */
export const JUNK = 1.2

export type Valuer = (inst: string) => number

export function sensibleAnswer(_view: View, pr: DcPrompt, rng: Rng, value: Valuer): DcAnswer {
  if (pr.kind === 'option') return randomAnswer(pr, rng)
  const asc = [...pr.cards].sort((a, b) => value(a) - value(b))
  const allowed = (n: number) => (pr.counts ? pr.counts.includes(n) : n >= pr.min && n <= pr.max)
  const nearest = (n: number) => {
    const all = pr.counts ?? Array.from({ length: pr.max - pr.min + 1 }, (_, i) => pr.min + i)
    return all.reduce((best, c) => (Math.abs(c - n) < Math.abs(best - n) ? c : best), all[0])
  }
  const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
  const take = (order: string[], n: number): string[] => {
    const out: string[] = []
    for (const c of order) {
      if (out.length >= n) break
      if (pr.distinct && out.some(x => key(x) === key(c))) continue
      out.push(c)
    }
    return out
  }
  const done = (cards: string[]): DcAnswer => (allowed(cards.length) ? { cards } : randomAnswer(pr, rng))

  if (pr.kind === 'defend') return { cards: asc.length ? [asc[0]] : [] }
  if (/^Dredge/.test(pr.text)) return done([])
  if (COSTS_CARDS.test(`${pr.verb ?? ''} ${pr.text}`)) {
    // worst first; an optional one only while the cards are junk
    const junk = asc.filter(c => value(c) <= JUNK)
    const want = pr.min > 0 ? nearest(pr.min) : nearest(Math.min(pr.max, junk.length))
    return done(take(pr.min > 0 ? asc : junk, want))
  }
  // gives me cards: the best, as many as allowed. Never the card asking: X-Ray Vision playing the X-Ray Vision it just
  // revealed on a foe's deck reveals it again, for ever (a stall the first tournament found)
  const desc = [...asc].reverse().filter(c => baseId(c) !== pr.cardId)
  return done(take(desc, nearest(pr.max)))
}
