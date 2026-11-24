// Answers to a prompt (the user, 2026-11-13: "weight the option prompts correctly because there's usually a good or bad
// choice": surveil should bin the cheap and shitty cards (Punches, Weaknesses, Vulnerabilities) and cards with Madness,
// but keep dear things). Each prompt is read for what it is for, by its text and verb, then answered by one rule:
//   · costs me cards (discard, destroy, put on top for a foe's attack): the cards worth least to me, Madness ones first
//     when discarding (discarding a Madness card plays it); an optional one only while a card is junk;
//   · surveil / dredge / devour: their own rules below;
//   · gives me cards (gain, take, play, resurrect): the best, as many as allowed, never the card asking.
// `keep` is what a card is worth to my deck; `bin` what it is worth to leave in my hand or deck while discarding.
// Option prompts are weighed by what their label says (`optionScore`), not drawn at random.
import type { DcAnswer, DcPrompt } from '../../../types/dc'
import { baseId, cardOf } from '../../dcLogic'
import type { Rng } from './rng'
import { randomAnswer } from './random'
import type { View } from './types'

/** at or below this a card is junk: it can go without a thought */
export const DEFAULT_JUNK = 1.2

export type Valuer = (inst: string) => number

/** The thresholds the answers use, as numbers the simulator's champion loop can tune (climb). Every default is the
 *  behaviour before they were numbers, so a bot given none plays exactly as it did. */
export interface AnswerParams {
  /** most Dredge cards taken back at one prompt */
  dredgeMax: number
  /** take only while my deck holds at least this many cards */
  dredgeDeck: number
  /** the least a card is worth taking back by Dredge while the deck is young */
  dredgeOpen: number
  /** "young": I own fewer than 10 + this many cards */
  dredgeOpenBuys: number
  /** the least a card is worth taking back by Dredge after that */
  dredgeLate: number
  /** Devour eats a card costing the need or more only if it is worth at most this to me */
  devourFodder: number
  /** added to the junk line everywhere */
  junkShift: number
  /** added on top of the junk line for what surveil bins */
  surveilShift: number
  /** an optional discard takes a Madness card when its edge is above this */
  madnessEdge: number
  /** an attack giving a Weakness or a card: give the card when it is worth at most this */
  weaknessTake: number
}
export const DEFAULT_ANSWER_PARAMS: AnswerParams = { dredgeMax: 1, dredgeDeck: 8, dredgeOpen: 0.8, dredgeOpenBuys: 8, dredgeLate: 2.2, devourFodder: 3.4, junkShift: 0, surveilShift: 0, madnessEdge: 0, weaknessTake: 3.6 }
/** [least, most, one step] */
export const ANSWER_RANGES: Record<keyof AnswerParams, [number, number, number]> = {
  dredgeMax: [0, 3, 1], dredgeDeck: [0, 16, 2], dredgeOpen: [-1, 3, 0.4], dredgeOpenBuys: [0, 16, 2], dredgeLate: [0, 4, 0.4],
  devourFodder: [1.5, 6, 0.4], junkShift: [-1, 2, 0.3], surveilShift: [-1, 2, 0.3], madnessEdge: [-1.5, 1.5, 0.3], weaknessTake: [1.5, 6, 0.4],
}
export const ANSWER_KEYS = Object.keys(DEFAULT_ANSWER_PARAMS) as (keyof AnswerParams)[]
export const ANSWER_INT: (keyof AnswerParams)[] = ['dredgeMax', 'dredgeDeck', 'dredgeOpenBuys']
/** Defaults filled in, each kept in its range, the counts whole. */
export function clampAnswers(p?: Partial<AnswerParams>): AnswerParams {
  const out = { ...DEFAULT_ANSWER_PARAMS }
  for (const k of ANSWER_KEYS) {
    const v = p?.[k]
    if (typeof v !== 'number' || !Number.isFinite(v)) continue
    const [lo, hi] = ANSWER_RANGES[k]
    const c = Math.min(hi, Math.max(lo, v))
    out[k] = ANSWER_INT.includes(k) ? Math.round(c) : +c.toFixed(4)
  }
  return out
}

export interface AnswerValues {
  /** what the card is worth in my deck */
  keep: Valuer
  /** what it is worth to hold on to when I am choosing what to discard (a Madness card is cheaper to discard) */
  hold: Valuer
  /** the least a card is worth taking back by Dredge (default 2.2) */
  dredgeMin?: number
  /** discarding a Madness card gains this much more than playing it would bring (above 0: discard it; absent: not weighed) */
  madnessEdge?: Valuer
  /** the thresholds (absent: DEFAULT_ANSWER_PARAMS) */
  p?: AnswerParams
}

/** Words in an option's label that say it is good for me (+) or for a foe (-). */
const GOOD = [/draw/i, /\+\d+ power|power/i, /gain/i, /destroy a weakness|destroy .* in your/i, /play/i, /extra/i]
const BAD = [/discard (a|your|two)/i, /weakness/i, /lose/i, /skip/i, /to a foe|a foe gains|each foe gains/i]
export function optionScore(label: string): number {
  return GOOD.reduce((t, r) => t + (r.test(label) ? 1 : 0), 0) - BAD.reduce((t, r) => t + (r.test(label) ? 1.5 : 0), 0)
}

export function sensibleAnswer(_view: View, pr: DcPrompt, rng: Rng, v: AnswerValues, junkLine = DEFAULT_JUNK): DcAnswer {
  const P = v.p ?? DEFAULT_ANSWER_PARAMS
  const JUNK = junkLine + P.junkShift
  if (pr.kind === 'option') {
    const opts = pr.options ?? []
    if (!opts.length) return randomAnswer(pr, rng)
    // the best by label; ties by a coin, so a symmetric choice (even or odd) is not always the first
    const top = Math.max(...opts.map(o => optionScore(o.label)))
    const best = opts.filter(o => optionScore(o.label) === top)
    return { cards: [], option: best[Math.floor(rng() * best.length)].id }
  }
  const allowed = (n: number) => (pr.counts ? pr.counts.includes(n) : n >= pr.min && n <= pr.max)
  const sizes = pr.counts ?? Array.from({ length: pr.max - pr.min + 1 }, (_, i) => pr.min + i)
  const nearest = (n: number) => sizes.reduce((best, c) => (Math.abs(c - n) < Math.abs(best - n) ? c : best), sizes[0])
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
  const byKeep = [...pr.cards].sort((a, b) => v.keep(a) - v.keep(b))
  const byHold = [...pr.cards].sort((a, b) => v.hold(a) - v.hold(b))
  const verb = (pr.verb ?? '').toUpperCase()
  const text = pr.text

  if (pr.kind === 'defend') return { cards: byKeep.length ? [byKeep[0]] : [] }

  // a card in play to take out (Relic, The Anti-Monitor, an aimed Attack; discarded since 2026-11-25, destroyed before): a
  // foe's, the dearest; never my own. Every level, so a "discard" here is never read as discarding my own worst card.
  if (pr.kind === 'choose' && /Ongoing card or (a )?Location/i.test(text) && /destroy|discard|put on top/i.test(text) && pr.cards.length) {
    const mine = new Set(_view.locations)
    const foes = pr.cards.filter(c => !mine.has(c))
    const pool = foes.length ? foes : pr.cards
    const worth = (c: string) => (baseId(c).startsWith('wlc') ? 5 : cardOf(c).cost)
    if (foes.length || pr.min > 0) return { cards: [pool.reduce((a, b) => (worth(b) > worth(a) ? b : a))] }
    return { cards: [] }
  }

  // Dredge: instead of a draw, take a card back from the pile, at the price of the deck's top cards. Only for a card worth
  // more than an average draw, and only while the deck is not nearly gone.
  if (verb === 'DREDGE' || /^Dredge/.test(text)) {
    const worth = [...byKeep].reverse().filter(c => v.keep(c) >= (v.dredgeMin ?? 2.2) && !/^(punch|vulnerability|weakness)/.test(baseId(c)))
    return done(take(worth, Math.min(P.dredgeMax, pr.max, _view.myDeckSize >= P.dredgeDeck ? P.dredgeMax : 0)))
  }

  // Devour: destroy a card worth the payoff. Fodder costing the need or more, the least valuable, if it is not a card I want;
  // otherwise only a junk card (a thinner deck is its own reward); otherwise nothing.
  if (verb === 'DEVOUR') {
    const need = Number(/costs (\d+) or more/.exec(text)?.[1] ?? 99)
    const fodder = byKeep.filter(c => cardOf(c).cost >= need && v.keep(c) <= P.devourFodder)
    if (fodder.length) return done([fodder[0]])
    const junk = byKeep.filter(c => v.keep(c) <= JUNK)
    return done(junk.length ? [junk[0]] : [])
  }

  // Surveil: bin what I do not want to draw (junk, a cheap Madness card whose payoff is cheap to get later, an Undying card
  // that works from the pile); the rest go back on top.
  if (/surveil/i.test(text)) {
    const bin = byHold.filter(c => v.hold(c) <= JUNK + P.surveilShift)
    return done(take(bin, nearest(Math.min(pr.max, bin.length))))
  }

  // An attack on me: discard or gain a Weakness, put a card on top, destroy my dearest. A Weakness costs more than a card
  // I would barely miss.
  if (/gain a Weakness/i.test(text)) {
    return done(byHold.length && v.keep(byHold[0]) <= P.weaknessTake ? [byHold[0]] : [])
  }
  if (verb === 'ON TOP' && /put a card from your hand on top/i.test(text)) return done(take(byKeep, nearest(pr.min)))
  if (verb === 'ON TOP' && /Punch or a Vulnerability/i.test(text)) return done(take(byKeep, nearest(pr.min)))

  // Costs me cards: the worst first (discarding prefers Madness cards), an optional one only for junk.
  const gives = ['GAIN', 'PLAY', 'TAKE', 'RESURRECT'].includes(verb) || /into your hand|gain a|choose .* to play|you may play/i.test(text)
  const costs = verb === 'DISCARD' || verb === 'DESTROY' || (!gives && (/to discard|discard (a|two|one)|destroy/i.test(text) || /bottom of your deck|add to the Line-Up|dealt back/i.test(text)))
  if (costs) {
    const order = verb === 'DESTROY' || /destroy/i.test(text) ? byKeep : byHold
    const val = verb === 'DESTROY' || /destroy/i.test(text) ? v.keep : v.hold
    // a Madness card goes off when discarded, so an optional discard takes one even if it is worth a fair amount
    const mad = (c: string) => !!cardOf(c).wl?.madness
    const junk = order.filter(c => val(c) <= JUNK || (verb === 'DISCARD' && mad(c) && (v.madnessEdge ? v.madnessEdge(c) > P.madnessEdge : val(c) <= JUNK + 2.2)))
    const want = pr.min > 0 ? nearest(pr.min) : nearest(Math.min(pr.max, junk.length))
    return done(take(pr.min > 0 ? order : junk, want))
  }

  // Gives me cards: the best, as many as allowed. Never the card asking: X-Ray Vision playing the X-Ray Vision it just
  // revealed on a foe's deck reveals it again, for ever (a stall the first tournament found).
  const best = [...byKeep].reverse().filter(c => baseId(c) !== pr.cardId)
  // an optional gain (Agent Orange's pick of the foes' piles): never a Weakness or a card I would destroy anyway
  if (verb === 'GAIN' && pr.min === 0 && /foes' discard piles/i.test(text)) return done(best.filter(c => v.keep(c) > JUNK).slice(0, pr.max))
  return done(take(best, nearest(pr.max)))
}
