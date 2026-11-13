// Wingspan Pocket: helpers shared by the engine's tests (not used by the app). A seeded table, Firebase's way of
// storing a write, and a driver that plays random legal moves.
import type { WingspanState } from '../../types/wingspan'
import { DECK_KEYS } from '../../types/wingspan'
import { birdOf } from './cards'
import { eggSources, effectiveCost, findFoodPayment } from './cost'
import {
  activatePower, buildInitialWingspanState, buildWingspanPlayer, chooseCopiedGreen, chooseStartingPokemon, currentPowerAt,
  discardMatchingFood, drawCards, drawPicks, eggTargets, endTurn, greensFor, layEggs, legalAnswers, matchingFoodDecks,
  passAction, playPokemon, resolveChoice, skipPower, startWingspan,
} from './wingspanLogic'
import { copyableGreens, playableBag } from './wingspanView'

export function seededRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6D2B79F5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const PIDS = ['a', 'b', 'c', 'd', 'e']

/** A lobby of n players (a hosting), started with a seed, the first seat first. */
export function table(n: number, seed = 1, goals = false): WingspanState {
  const st = buildInitialWingspanState('ABCDEF', 'a', 'Ana')
  for (let i = 1; i < n; i++) {
    st.players[PIDS[i]] = buildWingspanPlayer(PIDS[i], `P${i}`, false, i)
    st.seatOrder.push(PIDS[i])
  }
  st.settings.goals = goals
  return startWingspan(st, seededRng(seed), 0)!
}

/** What Firebase gives back for a value: undefined, empty lists and empty objects gone. */
export function firebaseStored(v: unknown): unknown {
  if (v === undefined || v === null) return undefined
  if (Array.isArray(v)) {
    const out = v.map(firebaseStored)
    if (out.every(x => x === undefined)) return undefined
    // a gap in a list comes back as an object keyed by index
    if (out.some(x => x === undefined)) return Object.fromEntries(out.map((x, i) => [i, x]).filter(([, x]) => x !== undefined))
    return out
  }
  if (typeof v === 'object') {
    const entries = Object.entries(v as object).map(([k, x]) => [k, firebaseStored(x)] as const).filter(([, x]) => x !== undefined)
    return entries.length ? Object.fromEntries(entries) : undefined
  }
  return v
}

/** A path update as Firebase applies it to the stored room. */
export function applyPaths(stored: unknown, paths: Record<string, unknown>): unknown {
  const root = JSON.parse(JSON.stringify(stored ?? {})) as Record<string, unknown>
  for (const [path, value] of Object.entries(paths)) {
    const keys = path.split('/')
    let node = root
    for (const k of keys.slice(0, -1)) {
      if (typeof node[k] !== 'object' || node[k] === null) node[k] = {}
      node = node[k] as Record<string, unknown>
    }
    const last = keys[keys.length - 1]
    if (value === null) delete node[last]
    else node[last] = JSON.parse(JSON.stringify(value))
  }
  return firebaseStored(root)
}

/** Every card id wherever it is: decks, the Tall Grass, the discard, Bags, starting hands, Parties and trained cards. */
export function everyCard(st: WingspanState): string[] {
  const out: string[] = []
  for (const k of DECK_KEYS) out.push(...st.decks[k])
  out.push(...st.faceUp.filter(Boolean), ...st.discard)
  for (const p of Object.values(st.players)) {
    out.push(...p.bag.map(c => c.card), ...(p.starting ?? []))
    for (const m of p.party) out.push(m.card, ...m.xp)
  }
  return out
}

/** Any undefined anywhere in a value (Firebase refuses a write with one). */
export function findUndefined(v: unknown, path = ''): string | null {
  if (v === undefined) return path || '(root)'
  if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) { const f = findUndefined(x, `${path}/${k}`); if (f) return f }
  }
  return null
}

const pick = <T,>(rng: () => number, items: T[]): T => items[Math.floor(rng() * items.length)]

/** One random legal move for whoever has to move; null when nobody can. */
export function randomMove(st: WingspanState, rng: () => number): WingspanState | null {
  if (st.phase !== 'playing' || !st.turn) return null
  const starting = st.seatOrder.find(id => st.players[id].starting?.length)
  if (starting) {
    const cards = st.players[starting].starting!
    const i = Math.floor(rng() * cards.length)
    const j = (i + 1 + Math.floor(rng() * (cards.length - 1))) % cards.length
    return chooseStartingPokemon(st, starting, [cards[i], cards[j]])
  }
  const t = st.turn
  const me = t.player
  if (t.pending) {
    const answers = legalAnswers(st, t.pending.who)
    const real = answers.filter(a => a.kind !== 'skip')
    const a = real.length && rng() < 0.85 ? pick(rng, real) : { kind: 'skip' as const }
    return resolveChoice(st, t.pending.who, a)
  }
  if (rng() < 0.05 && copyableGreens(st, me).length) {
    const c = pick(rng, copyableGreens(st, me))
    return chooseCopiedGreen(st, me, c.owner, c.at)
  }
  if (t.step === 'action') {
    const p = st.players[me]
    if (t.action === 'draw') {
      if (rng() < 0.2 && matchingFoodDecks(st).length >= 3) return discardMatchingFood(st, me)
      return drawCards(st, me, pick(rng, drawPicks(st)))
    }
    const playable = playableBag(st, me)
    const roll = rng()
    if (playable.length && roll < 0.5) {
      const i = pick(rng, playable)
      const greens = greensFor(st, me)
      const food = findFoodPayment(p, i, greens)!
      const egg = effectiveCost(p.bag[i].card, greens).egg
      const sources = eggSources(p)
      const eggs: number[] = []
      for (let k = 0; k < egg; k++) eggs.push(sources.splice(Math.floor(rng() * sources.length), 1)[0])
      return playPokemon(st, me, i, { food, eggs })
    }
    const room = eggTargets(p)
    if (room.length && (roll < 0.75 || drawPicks(st).length === 0)) {
      const n = 1 + Math.floor(rng() * Math.min(3, room.length))
      const targets = [...room].sort(() => rng() - 0.5).slice(0, n)
      return layEggs(st, me, targets)
    }
    if (drawPicks(st).length) {
      if (rng() < 0.1 && matchingFoodDecks(st).length >= 3) return discardMatchingFood(st, me)
      return drawCards(st, me, pick(rng, drawPicks(st)))
    }
    return passAction(st, me)
  }
  if (currentPowerAt(st) >= 0) return rng() < 0.85 ? activatePower(st, me) : skipPower(st, me)
  return endTurn(st, me)
}

/** The rules every state must keep. Returns the first one broken, or null. */
export function brokenInvariant(st: WingspanState): string | null {
  const cards = everyCard(st)
  if (cards.length !== 106) return `${cards.length} cards on the table, not 106`
  if (new Set(cards).size !== 106) return 'a card is in two places'
  if (st.faceUp.length !== 4 && st.phase !== 'lobby') return 'the Tall Grass is not 4 places'
  for (const p of Object.values(st.players)) {
    if (p.dayCareEggs < 0 || p.dayCareEggs > 3) return `${p.id}: Day Care holds ${p.dayCareEggs} eggs`
    if (p.party.length > 6) return `${p.id}: ${p.party.length} Pokémon`
    for (const m of p.party) if (m.eggs < 0 || m.eggs > birdOf(m.card).eggLimit) return `${p.id}: ${m.card} holds ${m.eggs} eggs`
  }
  const undef = findUndefined(st)
  if (undef) return `undefined at ${undef}`
  return null
}
