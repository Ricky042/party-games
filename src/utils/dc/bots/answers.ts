// Answers to a prompt (the user, 2026-11-13: "weight the option prompts correctly because there's usually a good or bad
// choice": surveil should bin the cheap and shitty cards (Punches, Weaknesses, Vulnerabilities) and cards with Madness,
// but keep dear things). Each prompt is read for what it is for, by its text and verb, then answered by one rule:
//   · costs me cards (discard, destroy, put on top for a foe's attack): the cards worth least to me, Madness ones first
//     when discarding (discarding a Madness card plays it); an optional one only while a card is junk;
//   · surveil / dredge / devour: their own rules below;
//   · gives me cards (gain, take, play, resurrect): the best, as many as allowed, never the card asking;
//   · War of Light's beaten Super-Villain: trophy or weapon (`spoilsAnswer`).
// `keep` is what a card is worth to my deck; `bin` what it is worth to leave in my hand or deck while discarding.
// Option prompts are weighed by what their label says (`optionScore`), not drawn at random.
import { SR_MASTERS } from '../../../data/dcSaltroadCards'
import type { DcAnswer, DcPrompt } from '../../../types/dc'
import { WL_RULES, baseId, cardOf } from '../../dcLogic'
import type { Rng } from './rng'
import { randomAnswer } from './random'
import { millGap } from './crypt'
import { forgeLineBase } from '../forge'
import { passiveKindOf } from '../wolPassives'
import { deckOf, nextCards } from './deck'
import type { View } from './types'
import { RECALL_COST, RECALL_EDGE, WILL_WORTH, delvePlan, delvePlusOf, emberPower, willSpendWorth } from './wlb'
/** at or below this a card is junk: it can go without a thought */
export const DEFAULT_JUNK = 1.2
/** what a Black Lantern front is worth keeping in the deck when Dredge would destroy it: less than junk, as it flips
 *  into the pile as its back */
const BL_FRONT = -1.5
/** the seeded N-card draws from the deck that Dredge averages its Crypt gain over, when the top is not known */
const DREDGE_WINDOWS = 40

export type Valuer = (inst: string) => number

/** The thresholds the answers use, as numbers the simulator's champion loop can tune (climb). Every default is the
 *  behaviour before they were numbers, so a bot given none plays exactly as it did. */
export interface AnswerParams {
  /** most Dredge cards taken back at one prompt */
  dredgeMax: number
  /** Dredge takes a card back when what it gains (the card over an average draw, plus what the cards it destroys are
   *  worth losing) is at least this */
  dredgeEdge: number
  /** how much a card destroyed off the deck is worth per point it falls below my deck's average (thinning) */
  dredgeThin: number
  /** how much of what destroying a card does for my Crypt lines (Tithe, Delirium, Crypt counts: bots/crypt.ts) counts
   *  against its keep value, when Dredge, Devour or a destroy cost chooses */
  cryptPay: number
  /** Devour eats a card costing the need or more only if it is worth at most this to me */
  devourFodder: number
  /** added to the junk line everywhere */
  junkShift: number
  /** added on top of the junk line for what surveil bins */
  surveilShift: number
  /** added to the junk line when the cards put back on top are ordered with a Dredge card in my pile (junk goes on top, to be destroyed) */
  topJunk: number
  /** the expert plays its mills before its draws when the top card it knows of its deck is worse than the rest by this much (draws first when better by it) */
  millEdge: number
  /** an optional discard takes a Madness card when its edge is above this */
  madnessEdge: number
  /** an attack giving a Weakness or a card: give the card when it is worth at most this */
  weaknessTake: number
  /** a foe's card I choose to hit or take is worth this much more for each 10 VP its owner leads the field by (decision 463; 0: as before) */
  aimLead: number
  /** a beaten Super-Villain is always a trophy once this many or fewer are left (a weapon would hardly be drawn) */
  weaponLate: number
  /** how much each Super-Villain left counts a weapon's edge over my average card */
  weaponPace: number
  /** what each VP given up by taking the weapon costs against that */
  weaponEdge: number
}
export const DEFAULT_ANSWER_PARAMS: AnswerParams = { dredgeMax: 1, dredgeEdge: 0.5, dredgeThin: 1, cryptPay: 0.6, devourFodder: 3.4, junkShift: 0, surveilShift: 0, topJunk: 0, millEdge: 0.3, madnessEdge: 0, weaknessTake: 3.6, aimLead: 0, weaponLate: 2, weaponPace: 0.35, weaponEdge: 1 }
/** [least, most, one step] */
export const ANSWER_RANGES: Record<keyof AnswerParams, [number, number, number]> = {
  dredgeMax: [0, 3, 1], dredgeEdge: [-4, 3, 0.3], dredgeThin: [0, 2.5, 0.2], cryptPay: [0, 2, 0.15],
  devourFodder: [1.5, 6, 0.4], junkShift: [-1, 2, 0.3], surveilShift: [-1, 2, 0.3], topJunk: [-1, 2, 0.3], millEdge: [-2, 2, 0.25], madnessEdge: [-1.5, 1.5, 0.3], weaknessTake: [1.5, 6, 0.4], aimLead: [0, 3, 0.5],
  weaponLate: [0, 7, 1], weaponPace: [0, 1.5, 0.05], weaponEdge: [0, 4, 0.25],
}
export const ANSWER_KEYS = Object.keys(DEFAULT_ANSWER_PARAMS) as (keyof AnswerParams)[]
export const ANSWER_INT: (keyof AnswerParams)[] = ['dredgeMax', 'weaponLate']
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
  /** what these cards, destroyed into my Crypt now, bring my deck's Crypt lines (Tithe, Delirium, Crypt counts), in Power (absent: nothing) */
  cryptGain?: (cards: string[]) => number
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

/** War of Light: a beaten Super-Villain kept as a trophy (its printed VP) or taken as a weapon (into the deck, worth
 *  `weaponVp`). The weapon when what it adds over my average card, across the turns left (Super-Villains left), is worth
 *  the VP it gives up. */
function spoilsAnswer(view: View, sv: string, v: AnswerValues): 'trophy' | 'weapon' {
  const P = v.p ?? DEFAULT_ANSWER_PARAMS
  const left = view.superVillainsLeft
  if (left <= P.weaponLate) return 'trophy'
  const owned = view.owned ?? []
  const average = owned.length ? owned.reduce((t, c) => t + v.keep(c), 0) / owned.length : 0
  const gain = (v.keep(sv) - average) * left * P.weaponPace
  return gain >= ((cardOf(sv).vp ?? 0) - WL_RULES.weaponVp) * P.weaponEdge ? 'weapon' : 'trophy'
}

export function sensibleAnswer(_view: View, pr: DcPrompt, rng: Rng, v: AnswerValues, junkLine = DEFAULT_JUNK): DcAnswer {
  const P = v.p ?? DEFAULT_ANSWER_PARAMS
  const JUNK = junkLine + P.junkShift
  if (pr.kind === 'option') {
    const opts = pr.options ?? []
    if (!opts.length) return randomAnswer(pr, rng)
    if (pr.show?.length && opts.some(o => o.id === 'trophy') && opts.some(o => o.id === 'weapon')) return { cards: [], option: spoilsAnswer(_view, pr.show[0], v) }
    // The Anti-Monitor's Raid Boss (decision 470): strike with all of it
    if (passiveKindOf(pr.cardId ?? '') === 'antiMonitor' && opts.some(o => o.id === 'all')) return { cards: [], option: 'all' }
    // Two-Face: the parity whose cards are worth drawing, by the top card when I know it, else by what my deck holds
    if (pr.cardId === 'twoFace' && opts.some(o => o.id === 'even') && opts.some(o => o.id === 'odd')) {
      const known = nextCards(_view, 1)[0]
      const pool = known ? [known] : deckOf(_view)
      if (pool.length) {
        const worth = (c: string) => { const k = cardOf(c); return k.type === 'weakness' || k.id === 'vulnerability' ? 0 : k.type === 'starter' ? 1 : 1 + 0.4 * k.cost }
        let even = 0, odd = 0
        for (const c of pool) { if (cardOf(c).cost % 2 === 0) even += worth(c); else odd += worth(c) }
        if (even !== odd) return { cards: [], option: even > odd ? 'even' : 'odd' }
      }
    }
    // War of Light Balanced, a Construct: build it while a slot is free, else play it once and keep what's built
    if (opts.some(o => o.id === 'build') && opts.some(o => o.id === 'playit')) return { cards: [], option: pr.text.includes('(full') ? 'playit' : 'build' }
    // War of Light Balanced: how a Delve or Will card is played (bots/wlb.ts). Spending Will when what it adds pays for the
    // Will (or the Will would be wasted at the top); Delve when cards I'd give up (worth at most the Devour line, an Ember
    // card cheaper: it goes off) reach a step worth more than they are; else plain (a Delve meeting no step is wasted)
    if (opts.some(o => o.id === 'plain') && opts.some(o => o.id === 'delve' || o.id === 'will')) {
      const id = pr.cardId
      const will = id && opts.some(o => o.id === 'will') ? willSpendWorth(id, _view.wlb?.will ?? cardOf(id).wl?.will?.n ?? 0) : null
      const dv = id && opts.some(o => o.id === 'delve') ? delvePlan(id, _view.discard ?? [], c => v.keep(c), delvePlusOf(_view.locations ?? []), P.devourFodder) : null
      const w = will ?? -Infinity, d = dv?.gain ?? -Infinity
      if (w >= 0 && w >= d) return { cards: [], option: 'will' }
      if (d > 0) return { cards: [], option: 'delve' }
      return { cards: [], option: 'plain' }
    }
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
    const base = (c: string) => (baseId(c).startsWith('wlc') ? 5 : cardOf(c).cost)
    // decision 463: hurt the leader. A card is worth more the further its owner leads the rest of the table (aimLead 0: as before)
    const lead = (c: string) => {
      const ps = _view.players ?? [], o = ps.find(q => q.locations.includes(c))
      if (!o) return 0
      return Math.max(0, o.vp - Math.max(0, ...ps.filter(q => q.pid !== o.pid).map(q => q.vp)))
    }
    const worth = (c: string) => (P.aimLead ? base(c) * (1 + P.aimLead * lead(c) / 10) : base(c))
    if (foes.length || pr.min > 0) return { cards: [pool.reduce((a, b) => (worth(b) > worth(a) ? b : a))] }
    return { cards: [] }
  }

  // What destroying cards is worth to me: a card's keep value less what its going to the Crypt does for my Crypt lines (Tithe,
  // Delirium, Crypt counts), greedily, so a second card is weighed after the first (the last to cross a line is worth the most).
  const pay = v.cryptGain && P.cryptPay ? P.cryptPay : 0
  const gainOf = (chosen: readonly string[], c: string) => (pay ? v.cryptGain!([...chosen, c]) - (chosen.length ? v.cryptGain!([...chosen]) : 0) : 0)
  const effOf = (chosen: readonly string[], c: string) => v.keep(c) - pay * gainOf(chosen, c)
  const rankDestroy = (steps: number): { order: string[]; val: (c: string) => number } => {
    const left = [...byKeep], order: string[] = [], val = new Map<string, number>()
    for (let k = 0; k < steps && left.length; k++) {
      let bi = 0, bv = Infinity
      left.forEach((c, i) => { const e = effOf(order, c); if (e < bv) { bv = e; bi = i } })
      const [c] = left.splice(bi, 1)
      order.push(c); val.set(c, bv)
    }
    const rest = left.map((c, i) => ({ c, e: effOf(order, c), i })).sort((a, b) => a.e - b.e || a.i - b.i)
    for (const r of rest) { order.push(r.c); val.set(r.c, r.e) }
    return { order, val: c => val.get(c) ?? v.keep(c) }
  }

  // Dredge N: instead of a draw, take a card back from the pile and destroy the top N cards of the deck. The user
  // (2026-11-25): weigh what is likely to be destroyed, not how many cards are left. What is in the deck is known from
  // what I own (everything not in hand, pile, play or Locations); its top is known for the cards I saw go there (a
  // surveil I kept, a card I put on top: view.deckTop). The gain is the card over the draw it replaces (the known top
  // card, else an average one), plus what the destroyed cards are worth losing: junk (Punches, Vulnerabilities,
  // Weaknesses) and Black Lantern fronts (they flip into the pile) gain, good cards cost; plus, for a deck with Crypt
  // lines, what they bring them (the actual top cards when known, else the average of some N-card draws from the deck).
  if (verb === 'DREDGE' || /^Dredge/.test(text)) {
    const owned = _view.owned ?? []
    const deck = deckOf(_view)
    const known = _view.deckTop ?? []
    const lost = (c: string) => (cardOf(c).blBack ? BL_FRONT : v.keep(c))
    const mean = (xs: readonly string[], f: Valuer) => xs.reduce((t, c) => t + f(c), 0) / xs.length
    const meanOwned = owned.length ? mean(owned, lost) : 0
    const meanDeck = deck.length ? mean(deck, lost) : meanOwned
    const draw = known.length ? v.keep(known[0]) : deck.length ? mean(deck, v.keep) : owned.length ? mean(owned, v.keep) : 0
    const windows = new Map<number, number>()
    // the Crypt lines' gain for N destroyed cards: the known ones, the rest averaged over seeded draws from what is left
    const cryptTerm = (slots: (string | null)[]): number => {
      if (!pay) return 0
      const kn = slots.filter((s): s is string => s !== null)
      const u = slots.length - kn.length
      if (!u) return pay * v.cryptGain!(kn)
      const key = slots.length
      let avg = windows.get(key)
      if (avg === undefined) {
        const pool = deck.filter(d => !kn.includes(d)).sort()
        if (pool.length <= u) avg = v.cryptGain!([...kn, ...pool])
        else {
          let s = (pool.length * 131 + u * 17 + kn.length) >>> 0, tot = 0
          const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
          for (let w = 0; w < DREDGE_WINDOWS; w++) {
            const idx = new Set<number>()
            while (idx.size < u) idx.add(Math.floor(rand() * pool.length))
            tot += v.cryptGain!([...kn, ...[...idx].sort((a, b) => a - b).map(i => pool[i])])
          }
          avg = tot / DREDGE_WINDOWS
        }
        windows.set(key, avg)
      }
      return pay * avg
    }
    // `from`: the cards already destroyed by the Dredge cards picked before this one (each destroys the next N in turn)
    const gain = (c: string, from = 0) => {
      const n = cardOf(c).wl?.dredge ?? 1
      const slots = nextCards(_view, from + n).slice(from)
      const thin = slots.reduce((t, s) => t + P.dredgeThin * (meanOwned - (s === null ? meanDeck : lost(s))), 0)
      return v.keep(c) - draw + (deck.length || known.length ? thin : 0) + (from ? 0 : cryptTerm(slots))
    }
    const cands = [...new Set(pr.cards)].filter(c => !/^(punch|vulnerability|weakness)/.test(baseId(c)))
    const picked: string[] = []
    let from = 0
    while (picked.length < Math.min(P.dredgeMax, pr.max)) {
      const left = cands.filter(c => !picked.includes(c)).map(c => [c, gain(c, from)] as const).filter(([, g]) => g >= P.dredgeEdge).sort((a, b) => b[1] - a[1])
      if (!left.length) break
      picked.push(left[0][0])
      from += cardOf(left[0][0]).wl?.dredge ?? 1
    }
    return done(picked)
  }

  // Devour: destroy a card worth the payoff. Fodder costing the need or more, the least valuable, if it is not a card I want
  // (what it does for my Crypt lines counts against its value); otherwise only a junk card (a thinner deck is its own reward);
  // otherwise nothing.
  // Saltroad: Stash keeps the best card in hand for the next turn (none if they are all junk); a full Caravan sends its
  // least valued card away; Cache goes on the first card offered.
  if (verb === 'KEEP') { const top = [...byKeep].reverse().filter(c => v.keep(c) > JUNK); return done(top.slice(0, Math.min(1, pr.max))) }
  if (verb === 'SEND AWAY') return done(take(byKeep, nearest(pr.min)))
  // Lantern Forge: a full Battery discharges the card whose line is worth least, never the one just charged (the last:
  // the bot charged it because it beat the weakest, by its deck's own count)
  if (verb === 'DISCHARGE') return done([...(pr.cards.length > 1 ? pr.cards.slice(0, -1) : pr.cards)].sort((a, b) => forgeLineBase(a) - forgeLineBase(b)).slice(0, Math.max(1, pr.min)))
  if (verb === 'CACHE') return done(pr.cards.slice(0, Math.max(1, pr.min)))
  if (verb === 'HITCH') return done(pr.cards.slice(0, 1))

  // (Saltroad's Offer is War of Light's Devour)
  // Sethakar's Rising, Offer 0 (on anyone's turn, nothing comes of it): only a Thirst or a Dust goes
  if (verb === 'OFFER' && /Nothing comes of it/.test(text)) {
    const junk = pr.cards.find(c => baseId(c) === 'srThirst') ?? pr.cards.find(c => baseId(c) === 'srDust')
    return done(junk ? [junk] : [])
  }
  // Funeral Procession: a card a full Caravan sent away is Offered when an Offer pays me (a "When you Offer" line in my
  // Caravan or Boon, or an unkept Ember Vow it moves on); otherwise it goes to the discard pile, to come round again
  if (verb === 'OFFER' && /leaves your Caravan/.test(text)) {
    const c = pr.cards[0]
    const meP = _view.players?.find(x => x.pid === _view.me)
    const m = SR_MASTERS.find(x => x.id === meP?.hero)
    const kept = !!m && !!meP?.locations.some(l => baseId(l) === m.cmd)
    // off my turn (a Ward hitched against a Raid) an Offer sets off nothing: only the Tomb count moves
    const mine = !!_view.myTurn
    const vow = !!m && !kept && (m.vow.kind === 'tombAt' || (mine && (m.vow.kind === 'offerTurn' || (m.vow.kind === 'offerCost' && cardOf(c).cost >= m.vow.n))))
    const pays = mine && !!meP?.locations.some(l => (cardOf(l).wl?.on ?? []).some(t => t.when === 'offer'))
    return done(c && (vow || pays) ? [c] : [])
  }
  if (verb === 'DEVOUR' || verb === 'OFFER') {
    const need = Number(/costs (\d+) or more/.exec(text)?.[1] ?? 99)
    const { order, val } = rankDestroy(1)
    // Saltroad: an Ember Master whose Vow counts Offers or the Tomb gives up a little more to keep it
    const meP = verb === 'OFFER' ? _view.players?.find(x => x.pid === _view.me) : undefined
    const m = verb === 'OFFER' ? SR_MASTERS.find(x => x.id === meP?.hero) : undefined
    const vowOpen = !!m && (m.vow.kind === 'offerCost' || m.vow.kind === 'offerTurn' || m.vow.kind === 'tombAt') && !meP!.locations.some(l => baseId(l) === m.cmd)
    const fodder = order.filter(c => cardOf(c).cost >= need && val(c) <= P.devourFodder + (vowOpen ? 1 : 0))
    // Ombe's Vow counts the card's cost: one that meets it goes first
    if (vowOpen && m!.vow.kind === 'offerCost') { const meets = fodder.find(c => cardOf(c).cost >= m!.vow.n); if (meets) return done([meets]) }
    if (fodder.length) return done([fodder[0]])
    const junk = order.filter(c => val(c) <= JUNK)
    return done(junk.length ? [junk[0]] : [])
  }

  // War of Light Balanced (bots/wlb.ts). Delve: the step worth most over the cards it takes, reached with the cards worth
  // least to me (at most the Devour line; an Ember card counted cheaper: it goes off); none reached, the one card worth least.
  const lessEmber = (c: string) => v.keep(c) - emberPower(c)
  if (verb === 'DELVE') {
    const plan = pr.cardId ? delvePlan(pr.cardId, pr.cards, c => v.keep(c), delvePlusOf(_view.locations ?? []), P.devourFodder) : null
    if (plan) return done(plan.cards)
    return done(take([...pr.cards].sort((a, b) => lessEmber(a) - lessEmber(b)), nearest(pr.min)))
  }
  // Entomb: an Ember card first (it goes off for me), else the dearest (kept from the foes), never one I'd buy with this
  // turn's Power; nothing when even the Will doesn't pay for it
  if (verb === 'ENTOMB') {
    const power = _view.power ?? 0
    const score = (c: string) => emberPower(c) + 0.15 * cardOf(c).cost - (cardOf(c).cost <= power && v.keep(c) > JUNK + 1.5 ? 3 : 0)
    const best = [...pr.cards].sort((a, b) => score(b) - score(a))[0]
    return done(best && score(best) + WILL_WORTH >= 0 ? [best] : take(byKeep, pr.min))
  }
  // Recall: a card worth more than the draw it replaces (the known top card, else my deck's average) and the cards it
  // discards off the top
  if (verb === 'RECALL') {
    const deck = deckOf(_view)
    const known = _view.deckTop ?? []
    const draw = known.length ? v.keep(known[0]) : deck.length ? deck.reduce((t, c) => t + v.keep(c), 0) / deck.length : 0
    const less = (_view.locations ?? []).reduce((t, l) => t + (cardOf(l).wl?.recallLess ?? 0), 0)
    const gain = (c: string) => v.keep(c) - draw - RECALL_COST * Math.max(1, (cardOf(c).wl?.recall ?? 1) - less)
    return done([...pr.cards].filter(c => gain(c) >= RECALL_EDGE).sort((a, b) => gain(b) - gain(a)).slice(0, pr.max))
  }
  // the return at a reshuffle: the Ember cards and Black Lantern sides that raise my deck's average (an Ember card counts
  // what it does when destroyed again, at half)
  if (verb === 'RETURN') {
    const owned = _view.owned ?? []
    const mean = owned.length ? owned.reduce((t, c) => t + v.keep(c), 0) / owned.length : 0
    return done(pr.cards.filter(c => v.keep(c) + 0.5 * emberPower(c) >= mean).slice(0, pr.max))
  }
  // a full Battery: the Construct worth least to me goes, an Ember one counted cheaper (it goes off when destroyed)
  if (/Battery is full/i.test(text)) return done(take([...pr.cards].sort((a, b) => lessEmber(a) - lessEmber(b)), nearest(Math.max(1, pr.min))))

  // Surveil: bin what I do not want to draw (junk, a cheap Madness card whose payoff is cheap to get later, an Undying card
  // that works from the pile); the rest go back on top. A Mill N line in my hand (or on the card resolving) that is short by
  // g cards bins up to g more, the cheapest, when I can reach it.
  if (/surveil/i.test(text)) {
    const bin = byHold.filter(c => v.hold(c) <= JUNK + P.surveilShift)
    const g = millGap(_view, pr.cardId)
    if (g > 0) {
      const reach = byHold.filter(c => v.hold(c) <= JUNK + P.surveilShift + 1)
      if (reach.length >= g) for (const c of reach.slice(0, g)) if (!bin.includes(c)) bin.push(c)
    }
    return done(take(bin, nearest(Math.min(pr.max, bin.length))))
  }

  // The cards put back on top of the deck, in order (the first picked ends up on top): with a Dredge card in my pile the
  // junk goes first, where Dredge destroys it, and the rest best first; else the best first, to be drawn.
  if (verb === 'ON TOP' && pr.ordered && /back on top/i.test(text)) {
    const dredger = (_view.discard ?? []).some(c => cardOf(c).wl?.dredge)
    const best = [...byKeep].reverse()
    if (dredger) {
      const junk = byKeep.filter(c => v.keep(c) <= JUNK + P.topJunk)
      return done(take([...junk, ...best.filter(c => !junk.includes(c))], pr.max))
    }
    return done(take(best, nearest(pr.max)))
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
    const destroying = verb === 'DESTROY' || /destroy/i.test(text)
    const ranked = destroying ? rankDestroy(Math.min(pr.max, 4)) : null
    const order = ranked ? ranked.order : byHold
    const val = ranked ? ranked.val : v.hold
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
