// The planner policy (the user's idea, 2026-11-13): play everything and buy the Super-Villain whenever it can, as
// greedy does; but buy the way a person builds a deck. For the first few buys it takes the strongest effect it can
// afford. Once the deck has a shape it takes only what fits the plan (War of Light: the deck's main colour, and the
// keywords already in it: Madness, Mill, Devour, Undying, Resurrect, Delirium…; the base set: its main card type)
// or what is strong enough anyway, and Power when nothing fits. Cards that feed others (draw, discard, surveil) are
// played before the ones that pay off. It answers prompts at random, like greedy.
import { WL_HEROES, type WlOp } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { cardOf } from '../core'
import { pick } from './rng'
import { sensibleAnswer } from './answers'
import { cryptGain } from './crypt'
import { DEFAULT_WEIGHTS, type BotWeights } from './weights'
import { bestCall, heroOfCommander, unlockKw } from './wlb'
import { isConstruct } from '../wolb'
import { WLB_RULES } from '../wolbRules'
import type { Bot, Move, Policy, View } from './types'

/** A plan fixed from the first buy (a kind of bot), instead of one read off the deck. */
export interface PlanSpec {
  /** only this War of Light colour (others lose 2.5) */
  colour?: string
  /** value cards with this tag (madness, mill, devour, resurrect, delirium, undying, discard…) */
  tag?: string
  /** value Attacks */
  attack?: boolean
  /** pure Power: nothing counts but the Power a card gives */
  power?: boolean
}

/** A deck starts at 10 cards. */
const START_DECK = 10

/** What each War of Light hero's commander rewards, as the tags a deck builds toward. */
const HERO_TAGS: Record<string, string[]> = {
  wlhPsychoPirate: ['discard', 'madness'], wlhSinestro: ['madness', 'discard'],
  wlhHawkman: ['undying'], wlhBlackHand: ['undying'],
  wlhBlackRacer: ['devour', 'destroy'], wlhMera: ['devour', 'destroy'],
  wlhDeadEarth: ['resurrect'], wlhKyle: ['resurrect'],
  wlhAtom: ['mill', 'mill'], wlhAquaman: ['mill', 'mill'],
  wlhStarSapphire: ['discard', 'surveil'], wlhWonderWoman: ['delirium'],
}

/** What a hero's commander rewards in this room: War of Light Balanced's unlock keyword when the overlay gives it one
 *  (the commanders are open to all there, so the seat's plan is the commander it builds toward: View.wlb.target), else
 *  HERO_TAGS. */
export function heroTags(hero: string): string[] {
  const cmd = WL_HEROES.find(h => h.id === hero)?.cmd
  const kw = cmd ? unlockKw(cmd) : undefined
  return kw ? [kw, kw] : HERO_TAGS[hero] ?? []
}
/** The hero a seat's plan follows: in War of Light Balanced the hero of the commander it builds toward, else its own. */
export const planHero = (v: View): string => {
  const target = v.wlb?.target
  return (target && heroOfCommander(target)) || (v.players.find(p => p.pid === v.me)?.hero ?? '')
}

const KEYS = new Set(['mill', 'delirium', 'mem', 'evolved', 'tithe', 'cryptMin', 'handEmpty'])
/** What a card is about: its op kinds and the conditions it asks for ('madness', 'undying', 'mill', 'devour'…). */
export function tagsOf(c: DcCard): Set<string> {
  const tags = new Set<string>()
  const w = c.wl
  if (!w) return tags
  if (w.madness) tags.add('madness')
  if (w.undying || w.undyingPlus || w.undyingGrant) tags.add('undying')
  if (w.dredge) tags.add('dredge')
  if (w.deliriumLess) tags.add('delirium')
  // War of Light Balanced's keywords
  if (w.recall || w.recallPlus || w.recallLess) tags.add('recall')
  if (w.delve || w.delvePlus) tags.add('delve')
  if (w.will) tags.add('will')
  if (w.ember) tags.add('ember')
  if (WLB_RULES.constructSlots && c.ongoing && isConstruct(c.id)) tags.add('construct')
  const walk = (x: unknown) => {
    if (Array.isArray(x)) x.forEach(walk)
    else if (x && typeof x === 'object') {
      for (const [k, v] of Object.entries(x)) {
        if (k === 'k' && typeof v === 'string' && ['discard', 'devour', 'resurrect', 'mill', 'surveil', 'destroy', 'take', 'will', 'entomb'].includes(v)) tags.add(v)
        else if (KEYS.has(k)) tags.add(k === 'mem' ? 'discard' : k)
        else walk(v)
      }
    }
  }
  walk([w.fx, w.madness, w.on, w.use, w.defend, w.will?.ops, w.ember, w.delve?.steps.map(s => s.ops)])
  return tags
}

function opValue(ops: WlOp[] | undefined, w: BotWeights, weight = 1): number {
  let v = 0
  for (const o of ops ?? []) {
    switch (o.k) {
      case 'power': v += (o.n ?? 0) + (o.per ? 2 : 0); break
      case 'draw': v += w.draw * (o.n || 1.5); break
      case 'surveil': v += w.surveil; break
      case 'resurrect': v += w.resurrect; break
      case 'gain': v += 1; break
      case 'steal': v += 1; break
      case 'attack': v += w.attack; break
      case 'if': v += 0.6 * opValue(o.then, w); break
      case 'devour': v += 0.6 * opValue(o.then, w); break
      // War of Light Balanced's
      case 'will': v += 0.5 * o.n; break
      case 'entomb': v += 0.8; break
      default: break
    }
  }
  return v * weight
}

/** How strong the card is on its own, whatever the deck. */
export function rawValue(c: DcCard, bw: BotWeights = DEFAULT_WEIGHTS): number {
  const w = c.wl
  if (w) {
    // War of Light Balanced: a Will or Delve card's better way counts at half over its plain one, Ember at half, Recall a little
    const extra = (w.will ? 0.5 * Math.max(0, opValue(w.will.ops, bw) - opValue(w.fx, bw)) : 0)
      + (w.delve ? 0.5 * Math.max(0, ...w.delve.steps.map(s => opValue(s.ops, bw) - opValue(w.fx, bw))) : 0)
      + opValue(w.ember, bw, 0.5) + (w.recall ? 0.5 : 0)
    return opValue(w.fx, bw) + opValue(w.madness, bw, 0.5) + (w.use ? bw.use + opValue(w.use.ops, bw) : 0) + (w.on?.length ? 1.5 : 0) + (w.undying ? bw.undying : 0) + (c.vp ?? 1) * 0.3 + extra
  }
  return c.cost * 0.9 + (c.attack ? 1 : 0) + (c.defense ? 0.5 : 0) + (c.vp ?? 2) * 0.3
}

function ownedCards(v: View): DcCard[] {
  return v.owned.map(cardOf)
}

/** The deck's plan: its main colour (War of Light, with the hero's own colour counted double) or card type. */
export function planOf(v: View, owned: DcCard[], bw: BotWeights = DEFAULT_WEIGHTS): { colour: string | null; type: string | null; tags: Map<string, number> } {
  const colours = new Map<string, number>()
  const types = new Map<string, number>()
  const tags = new Map<string, number>()
  for (const c of owned) {
    if (c.wl) colours.set(c.wl.colour, (colours.get(c.wl.colour) ?? 0) + c.cost)
    types.set(c.type, (types.get(c.type) ?? 0) + (c.cost > 1 ? 1 : 0))
    for (const t of tagsOf(c)) tags.set(t, (tags.get(t) ?? 0) + 1)
  }
  // (War of Light Balanced: the hero of the commander the seat builds toward)
  const heroId = planHero(v)
  const hero = WL_HEROES.find(h => h.id === heroId)
  if (hero) colours.set(hero.wl.colour, (colours.get(hero.wl.colour) ?? 0) + bw.heroColour)
  // the hero's own commander pulls the deck toward what it rewards (the user, 2026-11-14: hero-aware play)
  for (const t of heroTags(heroId)) tags.set(t, (tags.get(t) ?? 0) + bw.heroTag)
  const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  return { colour: top(colours), type: top(types), tags }
}

/** How much the deck wants cards destroyed: Devour and destroy cards, and the Black Lanterns (destroyed, they flip and Evolve). */
export function destroyLean(plan: { colour: string | null; tags: Map<string, number> }): number {
  const n = (plan.tags.get('devour') ?? 0) + (plan.tags.get('destroy') ?? 0) + (plan.tags.get('mill') ?? 0) * 0.5
  return Math.min(4, n) + (plan.colour === 'black' ? 1.5 : 0)
}

/** What a card is worth to this deck. */
export function scoreOf(c: DcCard, v: View, owned: DcCard[], spec?: PlanSpec, bw: BotWeights = DEFAULT_WEIGHTS): number {
  const raw = rawValue(c, bw)
  if (spec) return fixedScore(c, raw, spec)
  // Dredge (the user, 2026-11-13): best in decks that want cards destroyed (Black Lanterns, Devour), and a little of it is
  // good in any deck, above all bought very early, to clear Punches and Vulnerabilities off the top
  const dredges = owned.filter(o => o.wl?.dredge).length
  const early = owned.length < START_DECK + bw.openingBuys
  if (early) return raw + c.cost * 0.01 + (c.wl?.dredge && dredges < 2 ? bw.dredge : 0)
  const plan = planOf(v, owned, bw)
  let s = raw + (c.wl?.dredge ? (dredges < 2 ? bw.dredge * 0.5 : 0) + destroyLean(plan) * bw.dredge * 0.5 : 0)
  if (c.wl) {
    if (c.wl.colour === plan.colour) s += bw.colourOn
    else s -= bw.colourOff
    let fit = 0
    for (const t of tagsOf(c)) fit += Math.min(3, plan.tags.get(t) ?? 0)
    s += fit * bw.tagFit
    // a payoff wants enablers and an enabler wants payoffs
    const role = c.wl.role ?? []
    if (role.includes('payoff')) s += Math.min(2, (plan.tags.get('discard') ?? 0) * bw.payoff + (plan.tags.get('madness') ?? 0) * bw.payoff * 0.7)
  } else if (c.type === plan.type) s += 1.5
  // a deck with too few draws wants one (look-ahead: the next hand needs a way to reach its payoffs)
  const draws = owned.filter(o => JSON.stringify(o.wl?.fx ?? []).includes('"k":"draw"')).length
  if (c.wl && JSON.stringify(c.wl.fx ?? []).includes('"k":"draw"')) s += bw.balance * Math.max(0, Math.min(2, 0.1 * owned.length - draws))
  // late in the game points are what is left to win
  if (v.superVillainsLeft <= 3) s += (c.vp ?? 0) * bw.lateVp * (4 - v.superVillainsLeft) / 3
  return s + c.cost * 0.01
}

/** A kind of bot's score: its plan from the first buy, with the raw value behind it. */
function fixedScore(c: DcCard, raw: number, spec: PlanSpec): number {
  if (spec.power) return powerOf(c) + c.cost * 0.01
  let s = raw
  if (spec.colour && c.wl) s += c.wl.colour === spec.colour ? 3 : -2.5
  if (spec.tag) s += tagsOf(c).has(spec.tag) ? 3 : -0.5
  if (spec.attack) s += c.attack ? 3 : 0
  return s + c.cost * 0.01
}
/** The Power a card brings (Power ops only, a draw counting for 1.5). */
function powerOf(c: DcCard): number {
  const w = c.wl
  if (!w) return c.cost * 0.9
  const p = (ops: WlOp[] | undefined): number => (ops ?? []).reduce((t, o) => t + (o.k === 'power' ? (o.n ?? 0) + (o.per ? 2 : 0) : o.k === 'draw' ? 1.5 : o.k === 'if' ? 0.5 * p(o.then) : 0), 0)
  return p(w.fx) + 0.5 * p(w.madness)
}

const FEEDS = new Set(['draw', 'discard', 'surveil', 'mill'])
/** Feeders first, so the payoffs behind them find what they ask for. */
function playOrder(inst: string): number {
  const c = cardOf(inst)
  const w = c.wl
  if (!w) return c.type === 'location' ? 0 : 1
  const ops = JSON.stringify(w.fx ?? [])
  const feeds = [...FEEDS].some(k => ops.includes(`"k":"${k}"`))
  if (w.role?.includes('enabler') || feeds) return 0
  return 1
}

const undyingInst = (m: Move) => (m as Extract<Move, { kind: 'ability' }>).key.slice('undying:'.length)
const isAbility = (m: Move): m is Extract<Move, { kind: 'ability' }> => m.kind === 'ability'

/** What a card is worth to me, for the answers: the plan score, with the starters and Weaknesses at the bottom. */
export function keepOf(inst: string, view: View, owned: DcCard[], spec?: PlanSpec, bw: BotWeights = DEFAULT_WEIGHTS): number {
  const id = inst.split('#')[0]
  if (id === 'punch' || id === 'vulnerability' || id === 'weakness' || id === 'wlWeakness' || id === 'srRation' || id === 'srDust' || id === 'srThirst' || id === 'srMirage') return -1
  return scoreOf(cardOf(inst), view, owned, spec, bw)
}
/** What it is worth to hold on to when choosing what to discard: a Madness card goes off when discarded, an Undying or
 *  Dredge one works from the pile, so they are cheaper to let go. */
export function holdOf(inst: string, view: View, owned: DcCard[], spec?: PlanSpec, bw: BotWeights = DEFAULT_WEIGHTS): number {
  const w = cardOf(inst).wl
  return keepOf(inst, view, owned, spec, bw) - madnessGain(inst, view, owned, bw) - (w?.undying ? 1 : 0) - (w?.dredge ? 1 : 0)
}

/** What discarding a Madness card gains me: its Madness effect in full, and the keywords it feeds in this deck (a Mill, Delirium,
 *  Devour or discard payoff the discard helps to meet). 0 for a card without Madness. */
export function madnessGain(inst: string, view: View, owned: DcCard[], bw: BotWeights = DEFAULT_WEIGHTS): number {
  const w = cardOf(inst).wl
  if (!w?.madness) return 0
  const plan = planOf(view, owned, bw)
  const feeds = (plan.tags.get('mill') ?? 0) + (plan.tags.get('delirium') ?? 0) + (plan.tags.get('devour') ?? 0) + (plan.tags.get('discard') ?? 0) * 0.5
  return opValue(w.madness, bw) + Math.min(1.5, feeds * 0.25) + 0.3
}
/** Discarding the Madness card beats playing it when this is above 0: what the discard gains less what playing it brings. */
export function madnessEdge(inst: string, view: View, owned: DcCard[], bw: BotWeights = DEFAULT_WEIGHTS): number {
  const w = cardOf(inst).wl
  return w?.madness ? madnessGain(inst, view, owned, bw) - opValue(w.fx, bw) : -99
}

export function plannerMoveFor(spec?: PlanSpec, bw: BotWeights = DEFAULT_WEIGHTS): Policy {
  return (view, moves, rng) => {
    const owned = ownedCards(view)
    const junkInHand = view.hand.some(c => holdOf(c, view, owned, spec, bw) <= bw.junk + bw.useSlack)
    const play = moves.filter(m => m.kind === 'play')
    const abilities = moves.filter(isAbility).filter(m => !m.key.includes('|'))
    // Use a card's ability while the hand still has something to pay with (Blood Altar, Book of Parallax, Precognition,
    // a commander asking for a discard): after the hand is played there is nothing left to pay. Calling the commander
    // is first of all: it is a card for its cost.
    // (War of Light Balanced: of the commanders open to me, the one my deck suits best)
    const call = bestCall(view.owned, abilities.filter(m => m.key.startsWith('call:')))
    if (call) return call
    // Undying is a free card each turn: the best one first, with the hand's feeders (it costs nothing and is never worse than waiting)
    const undyings = abilities.filter(m => m.key.startsWith('undying:'))
    const undyingBest = undyings.length ? undyings.reduce((a, b) => (scoreOf(cardOf(undyingInst(b)), view, owned, spec, bw) >= scoreOf(cardOf(undyingInst(a)), view, owned, spec, bw) ? b : a)) : null
    if (undyingBest && (!play.length || playOrder(undyingInst(undyingBest)) <= Math.min(...play.map(m => playOrder((m as Extract<Move, { kind: 'play' }>).inst))))) return undyingBest
    const uses = abilities.filter(m => m.key.startsWith('use:'))
    if (uses.length && (junkInHand || !play.length)) return pick(rng, uses)
    if (play.length) {
      const order = (m: Move) => playOrder((m as Extract<Move, { kind: 'play' }>).inst)
      const first = Math.min(...play.map(order))
      return pick(rng, play.filter(m => order(m) === first))
    }
    const sv = moves.find(m => m.kind === 'buy' && m.buy.from === 'superVillain')
    if (sv) return sv
    if (abilities.length) return pick(rng, abilities)
    const lineUp = moves.filter((m): m is Extract<Move, { kind: 'buy' }> => m.kind === 'buy' && (m.buy.from === 'lineUp' || m.buy.from === 'reserve'))
    const val = (m: Extract<Move, { kind: 'buy' }>) => scoreOf(cardOf((m.buy as { inst: string }).inst), view, owned, spec, bw)
    const best = lineUp.length ? Math.max(...lineUp.map(val)) : -Infinity
    // a Victory Point (3 Power, 1 VP) when nothing in the Line-Up is worth more than that, or the Super-Villains are nearly gone
    const vp = moves.find(m => m.kind === 'buy' && m.buy.from === 'kick' && view.set === 'wol')
    if (vp && (best < bw.vpBelow || view.superVillainsLeft <= bw.vpLateSv)) return vp
    if (lineUp.length) return pick(rng, lineUp.filter(m => val(m) === best))
    const cycle = moves.find(m => m.kind === 'cycle')
    if (cycle && !lineUp.length) return cycle
    const buy = moves.find(m => m.kind === 'buy')
    if (buy) return buy
    return moves.find(m => m.kind === 'end') ?? moves[moves.length - 1]
  }
}

/** A planner of one kind. Its answers value a card the way it values a buy. */
export function plannerFor(name: string, spec?: PlanSpec, bw: BotWeights = DEFAULT_WEIGHTS): Bot {
  return {
    name,
    move: plannerMoveFor(spec, bw),
    answer: (view, prompt, rng) => {
      const owned = ownedCards(view)
      return sensibleAnswer(view, prompt, rng, { keep: i => keepOf(i, view, owned, spec, bw), hold: i => holdOf(i, view, owned, spec, bw), cryptGain: cards => cryptGain(view, cards), madnessEdge: i => madnessEdge(i, view, owned, bw) }, bw.junk)
    },
  }
}

export const plannerMove = plannerMoveFor()
export const PLANNER: Bot = plannerFor('planner')

const COLOURS = ['yellow', 'black', 'red', 'white', 'blue', 'violet'] as const
const TAGS = ['madness', 'mill', 'devour', 'resurrect', 'delirium', 'undying', 'discard'] as const
/** Every kind: the adaptive planner, one for each colour, each keyword, Attacks and plain Power (--policy plans). */
export const PLAN_KINDS: Bot[] = [
  PLANNER,
  ...COLOURS.map(c => plannerFor(c, { colour: c })),
  ...TAGS.map(t => plannerFor(t, { tag: t })),
  plannerFor('attack', { attack: true }),
  plannerFor('power', { power: true }),
]
