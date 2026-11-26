// The thin-deck bot (the user's idea, 2026-11-17: "buy a Dredge card first and keep the deck small, then draw to find the
// heavy hitters; spare Power into Victory Points, which never enter the deck"). A research bot for the lab's `thin` stage:
// the expert's turn (its play order and search) with every buy and the answers to prompts replaced by the plan below.
//   · Phases by what the seat holds: 0 Open (under two real cards): a Dredge card first, since every card bought before it
//     is collateral for its blade; 1 Clean (two or more starters and Weaknesses left): Dredge cards up to the cap, one
//     aimed destroyer, a commander and Locations that suit a thin deck, one Resurrect as insurance, one Defense at four
//     players or more, else a Victory Point rather than a mediocre card; 2 Engine (junk gone): only cards that beat the
//     weakest card in the deck, or any good card while the cycle is under its target; 3 Score (the cycle at its target with
//     9+ Power a turn, three Super-Villains left or fewer, or its tenth turn): the Super-Villain, then every 3 Power into a
//     Victory Point.
//   · NO colour lean, and nothing is "off plan" because of where its keyword lives (the user's ruling): a card is worth what
//     it does in a deck this size (a draw is worth little once the cycle is short; a card that works from the pile is
//     worth most when the cycle is small, since it will nearly always be there) PLUS its synergy with the shell the deck has
//     now: enablers for a payoff it owns (discard, mill and Surveil for Madness, Undying, Delirium and Mill; destroyers for
//     Devour and the Crypt's payoffs) and payoffs for an enabler it owns. Re-read at every buy: the shell is not a plan.
//   · Never below 6 cards in the cycle; Dredge only when its expected value is positive.
// It reads only what its seat can see. Nothing here draws from the generator (the same game goes the same way).
import { WL_HEROES, type WlCond, type WlOp } from '../../../data/dcWolCards'
import type { DcAnswer, DcCard, DcPrompt, DcState } from '../../../types/dc'
import { cardOf } from '../../../utils/dc/core'
import { expertFor, type BuyCtx, type BuyOption, type ExpertHooks } from '../../../utils/dc/bots/expert'
import { tagsOf } from '../../../utils/dc/bots/planner'
import type { Rng } from '../../../utils/dc/bots/rng'
import { tunedWeights } from '../../../utils/dc/bots/tuned'
import type { Bot, BotSet, View } from '../../../utils/dc/bots/types'

export interface ThinOpts {
  /** Dredge cards to buy (0: none: no thinning by Dredge at all) */
  dredge: number
  /** the cycle's size to aim at (default: 5 + the draws it has, between 7 and 10, one more at five players) */
  target?: number
  /** spend spare Power on Victory Points */
  vp: boolean
  /** Resurrect cards to buy as insurance */
  res: number
  /** Defenses to buy at four players or more */
  def: number
  /** aimed destroyers (Devour and the like) to buy */
  aim: number
  /** the expert buys as it does and only the spare Power goes into Victory Points (no thinning) */
  vponly: boolean
  /** the expert's search node cap */
  nodes: number
}
export const THIN_DEFAULTS: ThinOpts = { dredge: 2, vp: true, res: 1, def: 1, aim: 3, vponly: false, nodes: 12 }

/** What one thin seat did in one game (the worker reads and clears THIN_LOG, like bots.ts's DECISIONS). */
export interface ThinRec {
  pid: string
  /** own turns seen */
  turn: number
  /** the shell the deck had at its fifth turn */
  shell: string
  /** the own turn a Dredge card was first owned, the turn the junk reached 0, the turn the Score phase began (0: never) */
  firstDredge: number
  junk0: number
  phase3: number
  /** Victory Points and Super-Villains owned at the start of each own turn */
  vp: number[]
  sv: number[]
  /** Power made on each own turn (the last is the turn under way) */
  pw: number[]
  /** the cycle's size at the start of each own turn */
  size: number[]
  /** what the Line-Up held for a thinner at each own turn's first buy (see lineBits) */
  ava: number[]
}
export const THIN_LOG: ThinRec[] = []
/** Set to [] to have the bot write what it saw and chose (a diagnostic for one game; null: off). */
export const THIN_TRACE: { on: string[] | null } = { on: null }
type Rec = ThinRec & { tc: number; made: number }
/** This game's record for a seat: THIN_LOG is cleared per game by the pool; a turn count that went back is a new game. */
function recOf(st: DcState, pid: string): Rec | undefined {
  const r = (THIN_LOG as Rec[]).find(x => x.pid === pid)
  if (r && (st.turnCount ?? 0) < r.tc) { THIN_LOG.splice(THIN_LOG.indexOf(r), 1); return undefined }
  return r
}

// ── reading the deck ─────────────────────────────────────────────────────────────────────────────────────────────

const HAND = 5
const hasOp = (x: unknown, k: string) => JSON.stringify(x ?? []).includes(`"k":"${k}"`)
const isJunk = (c: DcCard) => c.type === 'starter' || c.type === 'weakness'
const junkId = (id: string) => isJunk(cardOf(id))
const isAimed = (c: DcCard) => hasOp(c.wl?.fx, 'devour') || hasOp(c.wl?.fx, 'destroy') || ['destroyHand', 'destroyPile'].includes(c.wl?.use?.cost.k ?? '')
const isOutlet = (c: DcCard) => { const t = tagsOf(c); return t.has('discard') || t.has('mill') || t.has('surveil') }
const isDestroyer = (c: DcCard) => { const t = tagsOf(c); return t.has('devour') || t.has('destroy') || !!c.wl?.dredge }
const isCryptPayoff = (c: DcCard) => { const t = tagsOf(c); return t.has('resurrect') || t.has('tithe') || t.has('cryptMin') || t.has('evolved') }
const hasPile = (c: DcCard) => !!c.wl?.undying || !!c.wl?.pile

/** What the seat's cards add up to. `cyc` is the cards that cycle (deck, hand, pile and played); Locations stay in front. */
interface Snap {
  cyc: DcCard[]
  loc: DcCard[]
  D: number
  J: number
  real: DcCard[]
  draws: number
  dredgeN: number
  aimN: number
  defN: number
  resN: number
  undyingN: number
  outlets: number
  destroyers: number
  madnessP: number
  pileP: number
  deliriumP: number
  millP: number
  cryptP: number
  types: number
  cryptLen: number
  cryptCost: number
  cryptReal: number
  svLeft: number
  players: number
  target: number
  /** the chance a card in the cycle is in the hand this turn */
  seen: number
  /** what the weakest card in the cycle is worth (0 with none) */
  brick: number
}

function snapOf(cycIds: readonly string[], locIds: readonly string[], cryptIds: readonly string[], players: number, svLeft: number, o: ThinOpts): Snap {
  const cyc = cycIds.map(cardOf), loc = locIds.map(cardOf)
  const all = [...cyc, ...loc]
  const real = cyc.filter(c => !isJunk(c))
  const realAll = all.filter(c => !isJunk(c))
  const draws = realAll.filter(c => hasOp(c.wl?.fx, 'draw')).length
  const D = cyc.length
  const crypt = cryptIds.map(cardOf)
  const S: Snap = {
    cyc, loc, D, J: D - real.length, real, draws,
    dredgeN: realAll.filter(c => c.wl?.dredge).length, aimN: realAll.filter(isAimed).length, defN: realAll.filter(c => c.defense).length,
    resN: realAll.filter(c => hasOp(c.wl?.fx, 'resurrect')).length, undyingN: realAll.filter(c => c.wl?.undying).length,
    outlets: realAll.filter(isOutlet).length, destroyers: realAll.filter(isDestroyer).length,
    madnessP: realAll.filter(c => c.wl?.madness).length, pileP: realAll.filter(hasPile).length,
    deliriumP: realAll.filter(c => tagsOf(c).has('delirium')).length, millP: realAll.filter(c => tagsOf(c).has('mill')).length,
    cryptP: realAll.filter(isCryptPayoff).length,
    types: new Set(cyc.map(c => c.type)).size, cryptLen: crypt.length, cryptCost: crypt.reduce((n, c) => n + c.cost, 0), cryptReal: crypt.filter(c => !isJunk(c)).length,
    svLeft, players, target: 0, seen: Math.min(1, HAND / Math.max(1, D)), brick: 0,
  }
  S.target = o.target ?? Math.max(7, Math.min(10, 5 + draws)) + (players >= 5 ? 1 : 0)
  S.brick = real.length ? Math.min(...real.map(c => worth(c, S, true))) : 0
  return S
}

/** How likely a card's "if" line is to be met in a deck like this. */
function chance(c: WlCond, S: Snap): number {
  if ('mill' in c) return Math.min(0.9, 0.2 + 0.25 * S.outlets)
  if ('delirium' in c) return S.types >= c.delirium + 1 ? 0.75 : S.types === c.delirium ? 0.5 : Math.min(0.5, 0.15 + 0.15 * S.outlets)
  if ('tithe' in c) return S.cryptCost >= c.tithe ? 0.95 : Math.min(0.7, 0.1 + 0.5 * S.cryptCost / c.tithe + 0.1 * S.destroyers)
  if ('cryptMin' in c) return S.cryptLen >= c.cryptMin ? 1 : Math.min(0.6, 0.1 + 0.1 * S.destroyers + 0.3 * S.cryptLen / c.cryptMin)
  if ('mem' in c) return Math.min(0.8, 0.3 + 0.2 * S.outlets)
  if ('handEmpty' in c) return 0.1
  if ('evolved' in c) return 0.3
  return 0.5
}

/** A card's ops in Power, in a deck this size. A draw is worth a card and a half only while the cycle is longer than the
 *  hand plus the draws it already has; short of that the cards are in hand anyway. */
function opsW(ops: WlOp[] | undefined, S: Snap): number {
  let v = 0
  for (const o of ops ?? []) {
    switch (o.k) {
      case 'power': v += (o.n ?? 0) + (o.per ? 1.5 : 0); break
      case 'draw': v += (o.n + (o.per ? 1 : 0)) * (S.D > HAND + S.draws ? 1.5 : 0.3); break
      case 'surveil': v += 0.25 * o.n; break
      case 'mill': v += 0.15 * o.n; break
      case 'devour': v += 0.3 + 0.55 * opsW(o.then, S) + (S.J > 0 ? 0.5 : 0); break
      case 'destroy': v += 0.3 + 0.5 * opsW(o.then, S) + (S.J > 0 ? 0.6 : 0); break
      case 'resurrect': v += 0.5 + 0.12 * o.n + (S.cryptReal ? 0.5 : 0); break
      case 'if': { const p = chance(o.c, S); v += p * opsW(o.then, S) + (1 - p) * opsW(o.else, S); break }
      case 'discard': v += o.may ? 0.5 * opsW(o.then, S) : -0.4 * o.n; break
      case 'gain': v += 2; break
      case 'take': v += 1.2; break
      case 'play': v += 1.5; break
      case 'undying': v += 1; break
      case 'attack': v += 0.8; break
      default: break
    }
  }
  return v
}

/** What a card is worth to a deck like this one: its effects with the odds of its conditions, a card that works from the
 *  pile at nearly full value when the cycle is short (it will nearly always be there), the first one only (one Undying play a
 *  turn). `owned`: the card is in the cycle already (the others of its kind are counted without it). */
export function worth(c: DcCard, S: Snap, owned = false): number {
  if (!c.wl) return c.type === 'starter' ? (c.id === 'punch' ? 1 : 0) : c.type === 'weakness' ? -0.5 : c.cost * 0.6
  const w = c.wl
  let v = opsW(w.fx, S)
  if (w.madness) v += opsW(w.madness, S) * (S.outlets > 0 ? Math.min(1, 0.45 + 0.25 * S.outlets) : 0.2)
  if (w.use) v += 0.8 + 0.5 * opsW(w.use.ops, S)
  if (w.on?.length) v += 1
  if (w.dredge) v += 0.8
  if (hasPile(c)) {
    const others = S.pileP - (owned ? 1 : 0)
    v *= others >= 1 ? 0.7 : Math.min(1.6, 0.95 / S.seen)
  }
  return v
}
const powerOf = (c: DcCard) => (c.wl?.fx ?? []).reduce((n, o) => n + (o.k === 'power' ? (o.n ?? 0) : 0), 0)

/** What a card adds to the shell the deck has: the other half of a pair, in either direction. */
function synergy(c: DcCard, S: Snap): number {
  let s = 0
  const t = tagsOf(c)
  const feeds = S.madnessP + S.pileP + S.deliriumP + S.millP
  if (c.wl?.madness) s += S.outlets > 0 ? 1.2 + 0.3 * Math.min(2, S.outlets - 1) : -0.8
  if (hasPile(c)) s += S.outlets > 0 ? 0.6 + 0.3 * Math.min(2, S.outlets) : 0.2
  if (t.has('delirium')) s += S.outlets > 0 || S.types >= 3 ? 0.9 : -0.6
  if (t.has('mill')) s += S.outlets > 0 ? 0.9 : -0.6
  if (isCryptPayoff(c)) s += S.destroyers > 0 ? 1.2 : -0.5
  if (isOutlet(c)) s += Math.min(1.2, 0.5 * feeds)
  if (isDestroyer(c)) s += Math.min(1.2, 0.5 * S.cryptP)
  return s
}

/** The shell the deck has, by the cards of each kind it holds, for the thin stage's table. */
export function shellOf(S: Snap): string {
  const n: [string, number][] = [['madness', S.madnessP], ['undying', S.pileP], ['delirium', S.deliriumP], ['mill', S.millP], ['devour', S.real.concat(S.loc).filter(c => tagsOf(c).has('devour')).length],
    ['crypt', S.cryptP], ['discard', S.outlets], ['draw', S.draws]]
  const top = n.filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k)
  return top.length ? top.join('+') : 'power'
}

// ── the buy ──────────────────────────────────────────────────────────────────────────────────────────────────────

const THIN_CMD = new Set(['wlhBlackRacer', 'wlhMera', 'wlhDeadEarth', 'wlhKyle', 'wlhAtom', 'wlhAquaman'])
const HERO_TAGS: Record<string, string[]> = {
  wlhPsychoPirate: ['discard', 'madness'], wlhSinestro: ['madness', 'discard'], wlhHawkman: ['undying'], wlhBlackHand: ['undying'],
  wlhBlackRacer: ['devour', 'destroy'], wlhMera: ['devour', 'destroy'], wlhDeadEarth: ['resurrect'], wlhKyle: ['resurrect'],
  wlhAtom: ['mill', 'mill'], wlhAquaman: ['mill', 'mill'], wlhStarSapphire: ['discard', 'surveil'], wlhWonderWoman: ['delirium'],
}

type Phase = 0 | 1 | 2 | 3
/** What the Line-Up holds for a thinner: 1 a Dredge card, 2 a Devour or destroy of my own, 4 and 8 the same within the Power in hand. */
function lineBits(st: DcState, power: number): number {
  let b = 0
  for (const i of st.lineUp) {
    if (!i) continue
    const c = cardOf(i)
    if (c.wl?.dredge) b |= 1 | (c.cost <= power ? 4 : 0)
    if (isAimed(c)) b |= 2 | (c.cost <= power ? 8 : 0)
  }
  return b
}
const edge = (score: number, bar: number) => (score > bar ? 0.01 + 0.03 * (score - bar) : -0.5)

function cardValue(c: DcCard, S: Snap, ph: Phase, o: ThinOpts): number {
  if (!c.wl) return -0.5
  const w = worth(c, S), score = w + synergy(c, S)
  const front = !!c.blBack
  const stays = c.type === 'location' || !!c.ongoing
  if (ph <= 1) {
    // thinning: only a thinner (a Dredge card, a Devour or a destroy of my own), else nothing (Power is banked: it cannot be
    // carried, but every other card bought now fattens the deck and slows the thinning); one engine that is far above the rest
    if (c.wl.dredge && S.dredgeN < o.dredge) return (S.dredgeN === 0 ? 1 : 0.8) + 0.02 * powerOf(c) + 0.02 * c.wl.dredge
    if (isAimed(c) && S.aimN < o.aim) return (S.aimN === 0 ? 0.9 : 0.8) + 0.02 * powerOf(c)
    return score >= 4.5 ? 0.1 + 0.02 * score : -0.5
  }
  if (ph === 2) {
    const bar = S.D < S.target ? Math.max(2.6, S.brick + 0.6) : S.brick + 1
    if (hasOp(c.wl.fx, 'resurrect') && c.cost >= 4 && S.cryptReal >= 1 && S.resN < o.res) return 0.6
    if (c.defense && c.cost >= 4 && S.players >= 4 && S.defN < o.def) return 0.5
    if (stays && score >= 2.2) return 0.5 + 0.05 * score
    if (front || score >= 3.6) return 0.2 + 0.03 * score
    const extra = (hasOp(c.wl.fx, 'draw') && powerOf(c) > 0 ? 0.6 : 0) + (stays ? 0.5 : 0)
    return edge(score + extra, bar)
  }
  // Score: a dear card only when it beats the weakest, or to eat with a Devour
  return c.cost >= 6 ? edge(score, S.brick + 1) : -0.5
}

function phaseOf(S: Snap, turn: number, pwAvg: number): Phase {
  if (S.J >= 3) return S.real.length < 2 && turn < 14 ? 0 : S.svLeft <= 3 || turn >= 14 ? 3 : 1
  if (S.svLeft <= 3 || turn >= 14 || (S.D >= S.target && pwAvg >= 9 && S.J <= 1)) return 3
  return 2
}

function buyValue(opt: BuyOption, ctx: BuyCtx, S: Snap, ph: Phase, o: ThinOpts, st: DcState): number {
  if (opt.id === 'sv') return ctx.svLosing ? -0.2 : 0.5
  if (opt.id === 'vp') return !o.vp ? -1 : ph === 3 ? 0.2 : 0.002
  if (opt.id === 'cycle') {
    // nothing to thin with in the Line-Up: turn it over (1 Power, once a turn) when the Power left can still buy a thinner
    const bits = lineBits(st, ctx.power)
    return ph <= 1 && (S.dredgeN < o.dredge || S.aimN < o.aim) && !(bits & 12) && ctx.power >= 3 && o.dredge > 0 ? 0.3 : -0.5
  }
  if (opt.id.startsWith('call:')) {
    const tags = HERO_TAGS[ctx.hero] ?? []
    const fit = tags.some(t => S.real.concat(S.loc).some(c => tagsOf(c).has(t)))
    return ph === 0 ? -0.2 : ph === 1 ? (THIN_CMD.has(ctx.hero) || fit ? 0.6 : 0.2) : ph === 2 ? 0.3 : 0.05
  }
  return opt.card ? cardValue(opt.card, S, ph, o) : -0.5
}

// ── the bot ──────────────────────────────────────────────────────────────────────────────────────────────────────

function recFor(st: DcState, pid: string, S: Snap, ph: Phase) {
  let r = recOf(st, pid)
  if (!r) {
    r = { pid, turn: 0, shell: '', firstDredge: 0, junk0: 0, phase3: 0, vp: [], sv: [], pw: [], size: [], ava: [], tc: -1, made: 0 }
    THIN_LOG.push(r)
  }
  const tc = st.turnCount ?? 0
  if (tc !== r.tc) {
    // a new own turn: close the last one's Power, note where the seat stands
    if (r.turn) r.pw.push(r.made)
    r.tc = tc; r.turn += 1; r.made = 0
    const p = st.players[pid]
    r.vp.push((p.wlVp ?? []).length)
    r.sv.push([...p.deck, ...p.hand, ...p.discard].filter(c => c.startsWith('wlSv')).length)
    r.size.push(S.D)
  }
  r.made = Math.max(r.made, (st.turn?.power ?? 0) + (st.turn?.spent ?? 0))
  if (S.dredgeN && !r.firstDredge) r.firstDredge = r.turn
  if (S.J === 0 && !r.junk0) r.junk0 = r.turn
  if (ph === 3 && !r.phase3) r.phase3 = r.turn
  if (r.turn >= 5 && !r.shell) r.shell = shellOf(S)
  return r
}

let memo: { st: DcState; pid: string; S: Snap; ph: Phase } | null = null

/** The multiset `a` less `b`. */
function minus(a: readonly string[], b: readonly string[]): string[] {
  const out = [...a]
  for (const x of b) { const i = out.indexOf(x); if (i >= 0) out.splice(i, 1) }
  return out
}

function viewSnap(view: View, o: ThinOpts): Snap {
  return snapOf(minus(view.owned, view.locations), view.locations, view.crypt, view.players.length, view.superVillainsLeft, o)
}

/** Weakness, then Vulnerability, then Punch; the pile before the hand. */
function junkOrder(cards: readonly string[], view: View): string[] {
  const rank = (c: string) => { const id = c.split('#')[0]; return (id === 'weakness' ? 0 : id === 'vulnerability' ? 1 : 2) * 2 + (view.discard.includes(c) ? 0 : 1) }
  return cards.filter(junkId).sort((a, b) => rank(a) - rank(b))
}

function thinAnswer(view: View, pr: DcPrompt, o: ThinOpts): DcAnswer | undefined {
  if (pr.kind !== 'choose') return undefined
  const verb = (pr.verb ?? '').toUpperCase()
  THIN_TRACE.on?.push(`prompt ${verb} ${pr.text.slice(0, 50)} [${pr.cards.length}]`)
  const text = pr.text
  const allowed = (n: number) => (pr.counts ? pr.counts.includes(n) : n >= pr.min && n <= pr.max)
  const done = (cards: string[]): DcAnswer | undefined => (allowed(cards.length) ? { cards } : undefined)
  const S = viewSnap(view, o)
  const val = (id: string) => worth(cardOf(id), S, true)
  const byWorth = (xs: readonly string[]) => [...xs].sort((a, b) => val(a) - val(b))

  // Dredge: the draw pile's makeup is known (everything I own that is not in hand, pile, play or front of me)
  if (verb === 'DREDGE' || /^Dredge/.test(text)) {
    if (o.dredge <= 0) return done([])
    const pile = minus(view.owned, [...view.hand, ...view.discard, ...view.locations, ...view.played])
    const n = Math.max(1, pile.length)
    const junk = pile.filter(junkId).length / n
    const bl = pile.filter(c => cardOf(c).blBack).length / n
    const realPile = pile.filter(c => !junkId(c) && !cardOf(c).blBack)
    const lossAvg = realPile.length ? realPile.reduce((t, c) => t + val(c), 0) / realPile.length : 2
    // a Resurrect card to go and get what the blade took
    const cover = view.hand.concat(view.discard, pile).some(c => hasOp(cardOf(c).wl?.fx, 'resurrect')) ? 0.4 : 1
    let size = S.D, left = view.myDeckSize
    const picked: string[] = []
    for (const c of [...pr.cards].sort((a, b) => (cardOf(b).wl?.dredge ?? 0) - (cardOf(a).wl?.dredge ?? 0))) {
      const k = cardOf(c).wl?.dredge ?? 0
      const ev = k * (0.9 * junk + 0.8 * bl - 0.35 * (1 - junk - bl) * lossAvg * cover) + 0.2
      if (ev > 0 && picked.length < pr.max && size - k >= 6 && left >= k) { picked.push(c); size -= k; left -= k }
    }
    THIN_TRACE.on?.push(`dredge ask: offered ${pr.cards.join(',')} deck ${view.myDeckSize} size ${S.D} junk ${S.J} -> ${picked.join(',') || 'none'}`)
    return done(picked)
  }

  // Devour and a destroy of my own: junk first (the pile before the hand), the weakest card only when the payoff is met or the
  // cycle is over its target
  if (verb === 'DEVOUR' || (verb === 'DESTROY' && !/Ongoing card or (a )?Location/i.test(text) && pr.cards.some(c => view.hand.includes(c) || view.discard.includes(c)))) {
    const junk = junkOrder(pr.cards, view)
    const rest = byWorth(pr.cards.filter(c => !junkId(c)))
    const need = verb === 'DEVOUR' ? Number(/costs (\d+) or more/.exec(text)?.[1] ?? 99) : 99
    const met = rest.filter(c => cardOf(c).cost >= need)
    const floor = S.D <= 6
    const out: string[] = []
    const want = Math.max(pr.min, 1)
    if (!floor || pr.min > 0) {
      if (met.length && val(met[0]) <= 4) out.push(met[0])
      for (const c of junk) if (out.length < pr.max && !out.includes(c) && (out.length < want || verb === 'DESTROY')) out.push(c)
      if (out.length < pr.min || (!out.length && S.D > S.target && rest.length && pr.min === 0)) for (const c of rest) { if (out.length >= Math.max(pr.min, 1)) break; if (!out.includes(c)) out.push(c) }
    }
    return done(out.slice(0, pr.max))
  }

  // Resurrect: the best card in reach, mine only when it is worth having in the deck
  if (verb === 'RESURRECT') {
    const best = [...pr.cards].sort((a, b) => val(b) - val(a))[0]
    if (!best) return done([])
    const mine = view.crypt.includes(best)
    if (pr.min === 0 && val(best) < (mine ? 2.5 : 1)) return done([])
    return done([best])
  }

  // an Attack: a Weakness or a card of mine: always the card
  if (/gain a Weakness/i.test(text)) return pr.cards.length && pr.max >= 1 ? done([byWorth(pr.cards)[0]]) : undefined

  // Surveil: while Dredge is live the blade takes what is on top, so leave junk there and bin the cards worth keeping
  if (/surveil/i.test(text) && verb !== 'ON TOP') {
    const dredgeLive = o.dredge > 0 && S.dredgeN > 0
    // never bin a Madness card (its own discard can surveil again: the loop of Amon Sur) nor from a one-card deck (the pile shuffles back)
    const bin = view.myDeckSize < 2 ? [] : pr.cards.filter(c => !cardOf(c).wl?.madness && (dredgeLive ? !junkId(c) : junkId(c)))
    return done(bin.slice(0, pr.max))
  }
  return undefined
}

/** The thin bot's buy values and answers, as hooks for an expert (the oracle uses them to look ahead around thin's choices). */
export function thinHooks(opts: Partial<ThinOpts> = {}): ExpertHooks {
  const o: ThinOpts = { ...THIN_DEFAULTS, ...opts }
  return {
    value(opt, ctx, st, pid) {
      if (opt.id === 'stop') return 0
      if (o.vponly) return opt.id === 'vp' && o.vp ? 0.002 : undefined
      if (memo?.st !== st || memo.pid !== pid) {
        const p = st.players[pid]
        const S = snapOf([...p.deck, ...p.hand, ...p.discard, ...(st.turn?.pid === pid ? st.turn.played : [])], p.locations, p.crypt ?? [], st.seatOrder.length, st.superVillains.length, o)
        const rec0 = recOf(st, pid)
        const recent = rec0 ? rec0.pw.slice(-3) : []
        const turn = (rec0?.turn ?? 0) + (rec0 && rec0.tc !== (st.turnCount ?? 0) ? 1 : 0) || 1
        const ph = phaseOf(S, turn, recent.length ? recent.reduce((n, v) => n + v, 0) / recent.length : 0)
        const rr = recFor(st, pid, S, ph)
        while (rr.ava.length < rr.turn) rr.ava.push(lineBits(st, ctx.power))
        THIN_TRACE.on?.push(`T${rr.turn} deck=${st.players[pid].deck.length} hand=${st.players[pid].hand.length} disc=${st.players[pid].discard.length} dredgeAt=${(['deck','hand','discard'] as const).flatMap(z => st.players[pid][z].filter(c => cardOf(c).wl?.dredge).map(c => z[0] + ':' + c)).join(',')} pw=${ctx.power} D=${S.D} J=${S.J} real=${S.real.length} ph=${ph} lineUp=${st.lineUp.filter(Boolean).map(i => { const c = cardOf(i!); return c.id + '/' + c.cost + (c.wl?.dredge ? 'D' + c.wl.dredge : '') + (isAimed(c) ? 'A' : '') }).join(' ')}`)
        memo = { st, pid, S, ph }
      }
      return buyValue(opt, ctx, memo.S, memo.ph, o, st)
    },
    answer: (view: View, pr: DcPrompt, _rng: Rng) => (o.vponly ? undefined : thinAnswer(view, pr, o)),
  }
}

export function thinFor(name: string, set: BotSet, opts: Partial<ThinOpts> = {}): Bot {
  const o: ThinOpts = { ...THIN_DEFAULTS, ...opts }
  const model = { values: {}, slopes: {}, nodes: o.nodes }
  return expertFor(name, set, model, tunedWeights(set), thinHooks(o))
}

export { WL_HEROES }
