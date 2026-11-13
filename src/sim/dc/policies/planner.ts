// The planner policy (the user's idea, 2026-11-13): play everything and buy the Super-Villain whenever it can, as
// greedy does; but buy the way a person builds a deck. For the first few buys it takes the strongest effect it can
// afford. Once the deck has a shape it takes only what fits the plan (War of Light: the deck's main colour, and the
// keywords already in it: Madness, Tide, Devour, Undying, Resurrect, Delirium…; the base set: its main card type)
// or what is strong enough anyway, and Power when nothing fits. Cards that feed others (draw, discard, surveil) are
// played before the ones that pay off. It answers prompts at random, like greedy.
import { WL_HEROES, type WlOp } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { cardOf } from '../../../utils/dc/core'
import { pick } from '../rng'
import { randomAnswer } from './random'
import type { Bot, Move, Policy, View } from '../types'

/** Buys made before the deck is judged to have a plan (a deck starts at 10 cards). */
const OPENING_BUYS = 4
const START_DECK = 10

const KEYS = new Set(['tide', 'delirium', 'mem', 'evolved', 'tithe', 'cryptMin', 'handEmpty'])
/** What a card is about: its op kinds and the conditions it asks for ('madness', 'undying', 'tide', 'devour'…). */
export function tagsOf(c: DcCard): Set<string> {
  const tags = new Set<string>()
  const w = c.wl
  if (!w) return tags
  if (w.madness) tags.add('madness')
  if (w.undying || w.undyingPlus || w.undyingGrant) tags.add('undying')
  if (w.dredge) tags.add('dredge')
  const walk = (x: unknown) => {
    if (Array.isArray(x)) x.forEach(walk)
    else if (x && typeof x === 'object') {
      for (const [k, v] of Object.entries(x)) {
        if (k === 'k' && typeof v === 'string' && ['discard', 'devour', 'resurrect', 'mill', 'surveil', 'destroy', 'take'].includes(v)) tags.add(v)
        else if (KEYS.has(k)) tags.add(k === 'mem' ? 'discard' : k)
        else walk(v)
      }
    }
  }
  walk([w.fx, w.madness, w.on, w.use, w.defend])
  return tags
}

function opValue(ops: WlOp[] | undefined, weight = 1): number {
  let v = 0
  for (const o of ops ?? []) {
    switch (o.k) {
      case 'power': v += (o.n ?? 0) + (o.per ? 2 : 0); break
      case 'draw': v += 1.4 * (o.n || 1.5); break
      case 'surveil': v += 0.4; break
      case 'resurrect': v += 1.2; break
      case 'gain': v += 1; break
      case 'attack': v += 1.5; break
      case 'if': v += 0.6 * opValue(o.then); break
      case 'devour': v += 0.6 * opValue(o.then); break
      default: break
    }
  }
  return v * weight
}

/** How strong the card is on its own, whatever the deck. */
export function rawValue(c: DcCard): number {
  const w = c.wl
  if (w) {
    return opValue(w.fx) + opValue(w.madness, 0.5) + (w.use ? 2 + opValue(w.use.ops) : 0) + (w.on?.length ? 1.5 : 0) + (w.undying ? 0.8 : 0) + (c.vp ?? 1) * 0.3
  }
  return c.cost * 0.9 + (c.attack ? 1 : 0) + (c.defense ? 0.5 : 0) + (c.vp ?? 2) * 0.3
}

function ownedCards(v: View): DcCard[] {
  return v.owned.map(cardOf)
}

/** The deck's plan: its main colour (War of Light, with the hero's own colour counted double) or card type. */
export function planOf(v: View, owned: DcCard[]): { colour: string | null; type: string | null; tags: Map<string, number> } {
  const colours = new Map<string, number>()
  const types = new Map<string, number>()
  const tags = new Map<string, number>()
  for (const c of owned) {
    if (c.wl) colours.set(c.wl.colour, (colours.get(c.wl.colour) ?? 0) + c.cost)
    types.set(c.type, (types.get(c.type) ?? 0) + (c.cost > 1 ? 1 : 0))
    for (const t of tagsOf(c)) tags.set(t, (tags.get(t) ?? 0) + 1)
  }
  const hero = WL_HEROES.find(h => h.id === v.players.find(p => p.pid === v.me)?.hero)
  if (hero) colours.set(hero.wl.colour, (colours.get(hero.wl.colour) ?? 0) + 6)
  const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  return { colour: top(colours), type: top(types), tags }
}

/** What a card is worth to this deck. */
export function scoreOf(c: DcCard, v: View, owned: DcCard[]): number {
  const raw = rawValue(c)
  if (owned.length < START_DECK + OPENING_BUYS) return raw + c.cost * 0.01
  const plan = planOf(v, owned)
  let s = raw
  if (c.wl) {
    if (c.wl.colour === plan.colour) s += 2.5
    else s -= 1.5
    let fit = 0
    for (const t of tagsOf(c)) fit += Math.min(3, plan.tags.get(t) ?? 0)
    s += fit * 0.4
    // a payoff wants enablers and an enabler wants payoffs
    const role = c.wl.role ?? []
    if (role.includes('payoff')) s += Math.min(2, (plan.tags.get('discard') ?? 0) * 0.15 + (plan.tags.get('madness') ?? 0) * 0.1)
  } else if (c.type === plan.type) s += 1.5
  return s + c.cost * 0.01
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

export const plannerMove: Policy = (view, moves, rng) => {
  const play = moves.filter(m => m.kind === 'play')
  if (play.length) {
    const first = Math.min(...play.map(m => playOrder((m as Extract<Move, { kind: 'play' }>).inst)))
    return pick(rng, play.filter(m => playOrder((m as Extract<Move, { kind: 'play' }>).inst) === first))
  }
  const sv = moves.find(m => m.kind === 'buy' && m.buy.from === 'superVillain')
  if (sv) return sv
  const ab = moves.filter(m => m.kind === 'ability' && !m.key.includes('|'))
  if (ab.length) return pick(rng, ab)
  const lineUp = moves.filter((m): m is Extract<Move, { kind: 'buy' }> => m.kind === 'buy' && m.buy.from === 'lineUp')
  if (lineUp.length) {
    const owned = ownedCards(view)
    const val = (m: Extract<Move, { kind: 'buy' }>) => scoreOf(cardOf((m.buy as { inst: string }).inst), view, owned)
    const top = Math.max(...lineUp.map(val))
    return pick(rng, lineUp.filter(m => val(m) === top))
  }
  const buy = moves.find(m => m.kind === 'buy')
  if (buy) return buy
  return moves.find(m => m.kind === 'end') ?? moves[moves.length - 1]
}

export const PLANNER: Bot = { name: 'planner', move: plannerMove, answer: (_v, prompt, rng) => randomAnswer(prompt, rng) }
