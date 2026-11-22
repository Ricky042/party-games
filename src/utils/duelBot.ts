// 7 Wonders Duel: the bot (a medium-strength opponent). It plays by the same rules as everyone else: `duelBotStep`
// makes ONE move for the seat through the engine's own functions (pickWonder, constructCard, discardCard,
// buildWonder, chooseProgress, destroyCard, buildFromDiscard, chooseStarter), so a bot's turn is saved and watched
// exactly like a player's, and can be picked up again if the host's phone reloads in the middle of it.
//
// How it thinks: every legal move gets a rough value in points (a card's points, what its production will save,
// shields by how close the pawn is, a science symbol by what it pairs with) less the coins it costs; the best one
// is played, with a little noise so games differ. With nothing worth building it discards for coins. If every
// choice somehow fails, it falls back to discarding the cheapest open card.
import type { Card, DuelState, Effect, Wonder } from '../types/duel'
import { CARDS, PROGRESS, WONDERS } from '../data/duelCards'
import {
  buildFromDiscard, buildWonder, cardPrice, chooseProgress, chooseStarter, constructCard, destroyCard, discardCard, discardValue,
  isAccessible, opponentOf, pickWonder, revealsIfTaken, symbolsOf, wonderOpen, wonderPrice, CAPITAL,
} from './duelLogic'

type Rng = () => number

/** The names a bot sits down under. */
export const DUEL_BOT_NAMES = ['Nefertari', 'Imhotep', 'Hatshepsut', 'Khufu', 'Cleopatra', 'Ramses']

/** The seat (draft picker, pending chooser or the player on turn) the state is waiting on, if any. */
export function seatToAct(st: DuelState): string | null {
  if (st.phase === 'draft') return st.draft?.picker ?? null
  if (st.phase !== 'playing') return null
  return st.pending ? st.pending.for : st.turn
}

// ── valuing things ─────────────────────────────────────────────────────────────────────────────────

/** Roughly what an effect is worth to `pid` now, in points. */
function effectValue(st: DuelState, pid: string, e: Effect, colour?: Card['colour']): number {
  const me = st.players[pid]
  const age = st.age
  const early = age === 1 ? 1 : age === 2 ? 0.6 : 0.2
  const have = (c: string) => me.city.filter(id => CARDS[id]?.colour === c).length
  switch (e.kind) {
    case 'points': return e.n * (colour === 'blue' ? 1.25 : 1)
    case 'coins': return e.n / 3 + (e.n >= 6 ? 0.8 : 0)
    case 'coinsPer': {
      const n = e.per === 'wonder' ? me.wonders.filter(w => w.builtWith).length : have(e.per)
      return (e.n * (n + 1)) / 3
    }
    case 'shields': {
      const dir = pid === st.seatOrder[0] ? 1 : -1
      const ahead = dir * st.pawn
      const closeToWin = ahead + e.n >= CAPITAL - 3 ? 3 : 0
      const token = st.militaryTokens.some(t => (dir > 0 ? t.at > 0 && ahead < t.at && ahead + e.n >= t.at : t.at < 0 && ahead < -t.at && ahead + e.n >= -t.at)) ? 2 : 0
      return e.n * 1.6 + closeToWin + token
    }
    case 'science': {
      const syms = symbolsOf(me)
      const pair = syms.includes(e.symbol) && st.progressOnBoard.length > 0
      const distinct = new Set(syms).size
      return 2 + (pair ? 5 : 0) + (syms.includes(e.symbol) ? 0 : 1 + distinct * 0.4)
    }
    case 'produce': return e.resources.length * 1.6 * early + 0.4
    case 'choice': return 2.2 * early + 0.6
    case 'trade': return 1.2 * early
    case 'guild': return e.points * 2 + (e.coins ? 1 : 0)
    case 'playAgain': return 4
    case 'destroy': return 4
    case 'opponentLoses': return e.n / 3
    case 'fromDiscard': return st.discard.length ? 3.5 : 0.5
    case 'progressFromBox': return 4
    default: return 0
  }
}

const sumEffects = (st: DuelState, pid: string, es: Effect[], colour?: Card['colour']) => es.reduce((n, e) => n + effectValue(st, pid, e, colour), 0)

const cardValue = (st: DuelState, pid: string, c: Card) => sumEffects(st, pid, c.effects, c.colour)
const wonderValue = (st: DuelState, pid: string, w: Wonder) => 2 + sumEffects(st, pid, w.effects)

/** A progress token's worth to `pid`. */
function tokenValue(st: DuelState, pid: string, id: string): number {
  const me = st.players[pid]
  const greens = me.city.filter(c => CARDS[c]?.colour === 'green').length
  const reds = me.city.filter(c => CARDS[c]?.colour === 'red').length
  const open = me.wonders.filter(w => wonderOpen(st, pid, w.wonderId)).length
  const blues = me.city.filter(c => CARDS[c]?.colour === 'blue').length
  switch (id) {
    case 'philosophy': return 7
    case 'agriculture': return 4 + 2
    case 'urbanism': return 2 + 2
    case 'mathematics': return 3 * (me.progress.length + 1)
    case 'law': return 5 + greens * 0.2
    case 'strategy': return 2 + reds
    case 'theology': return 3 + open
    case 'architecture': return open >= 2 ? 4 : 2
    case 'masonry': return 1 + blues
    case 'economy': return 3
    default: return PROGRESS[id] ? 2 : 0
  }
}

const jitter = (rng: Rng) => rng() * 0.3

// ── the moves ──────────────────────────────────────────────────────────────────────────────────────

/** Every legal turn move, best first. */
function turnMoves(st: DuelState, pid: string, rng: Rng): { score: number; run: () => DuelState | null }[] {
  const me = st.players[pid]
  const out: { score: number; run: () => DuelState | null }[] = []
  const open = st.structure.map((_, i) => i).filter(i => isAccessible(st, i) && st.structure[i].faceUp)
  const gain = discardValue(st, pid)
  const openWonders = me.wonders.filter(w => wonderOpen(st, pid, w.wonderId))
  // what the opponent might do with the cards left behind: crude, a card that uncovers more is a little worse to take
  for (const i of open) {
    const card = CARDS[st.structure[i].cardId]
    const price = cardPrice(st, pid, card)
    const uncover = revealsIfTaken(st, i) * 0.1
    const value = cardValue(st, pid, card)
    // a card for nothing in particular is worth about what discarding it gives
    if (price.coins <= me.coins) {
      const chainBonus = price.chain ? 1 : 0
      out.push({ score: value + chainBonus + 0.5 - price.coins * 0.85 - uncover + jitter(rng), run: () => constructCard(st, pid, i) })
    }
    // discard: the coins, and a card the opponent might want is not left to them
    out.push({ score: gain * 0.9 - Math.min(value, 3) * 0.25 + (me.coins < 3 ? 1.5 : 0) - 0.2 + jitter(rng), run: () => discardCard(st, pid, i) })
    for (const w of openWonders) {
      const wp = wonderPrice(st, pid, w.wonderId)
      if (wp.coins > me.coins) continue
      const lost = Math.min(value, 4) * 0.4   // the card tucked under the Wonder is the card not built
      const urgent = st.age === 3 ? 0.5 : 0
      out.push({ score: wonderValue(st, pid, WONDERS[w.wonderId]) - wp.coins * 0.85 - lost + urgent + jitter(rng), run: () => buildWonder(st, pid, i, w.wonderId, rng) })
    }
  }
  return out.sort((a, b) => b.score - a.score)
}

/**
 * One legal move for `botId`, or null when the state isn't waiting on that seat (or nothing at all can be done).
 * Never writes anything the engine would refuse: each candidate goes through the engine, and the first one it
 * accepts is returned.
 */
export function duelBotStep(st: DuelState, botId: string, rng: Rng): DuelState | null {
  if (!st.players[botId] || seatToAct(st) !== botId) return null

  // the Wonder draft
  if (st.phase === 'draft' && st.draft) {
    const offer = [...st.draft.offer].sort((a, b) => wonderValue(st, botId, WONDERS[b]) + rng() * 0.3 - (wonderValue(st, botId, WONDERS[a]) + rng() * 0.3))
    for (const id of offer) { const n = pickWonder(st, botId, id, rng); if (n) return n }
    return null
  }
  if (st.phase !== 'playing') return null

  // a choice a move called for
  const p = st.pending
  if (p) {
    const opts = [...p.options]
    const ranked = (score: (id: string) => number) => [...opts].sort((a, b) => score(b) - score(a))
    if (p.kind === 'progress' || p.kind === 'progressFromBox') {
      for (const id of ranked(id => tokenValue(st, botId, id))) { const n = chooseProgress(st, botId, id); if (n) return n }
    } else if (p.kind === 'destroy') {
      // take the card that does the most for them
      const theirs = st.players[opponentOf(st, botId)]
      for (const id of ranked(id => cardValue({ ...st, age: 1 }, theirs.id, CARDS[id]))) { const n = destroyCard(st, botId, id); if (n) return n }
    } else if (p.kind === 'fromDiscard') {
      for (const id of ranked(id => cardValue(st, botId, CARDS[id]))) { const n = buildFromDiscard(st, botId, id); if (n) return n }
    } else if (p.kind === 'chooseStarter') {
      // the player who starts moves first in a fresh Age: mostly us
      const order = rng() < 0.85 ? [botId, opponentOf(st, botId)] : [opponentOf(st, botId), botId]
      for (const id of order) { const n = chooseStarter(st, botId, id, rng); if (n) return n }
    }
    return null
  }

  // a turn
  for (const m of turnMoves(st, botId, rng)) { const n = m.run(); if (n) return n }
  // fall back: discard the cheapest open card (whatever it is), the first one the engine takes
  const open = st.structure.map((_, i) => i).filter(i => isAccessible(st, i) && st.structure[i].faceUp)
  open.sort((a, b) => cardCoinCost(st, botId, a) - cardCoinCost(st, botId, b))
  for (const i of open) { const n = discardCard(st, botId, i); if (n) return n }
  return null
}

const cardCoinCost = (st: DuelState, pid: string, i: number) => cardPrice(st, pid, CARDS[st.structure[i].cardId]).coins

/** True if this seat is a bot (the flag on its player). */
export const isBot = (st: DuelState, id: string) => !!st.players[id]?.bot
