// Harmonies: the bot (decision #94). It plays by the same rules as everyone else: every action it takes goes
// through the engine's moves, one at a time, so its turn can be watched as it happens and picked up again if the
// host's phone reloads mid-turn.
//
// How it thinks: it values a board (points it would score now, plus credit for things half built: a trunk waiting
// for its foliage, a lone field, a habitat that's part way there) and takes whichever action leaves the best board.
//   easy    picks a dish at random, places with a lot of noise, and rarely takes a card on purpose
//   medium  picks the dish whose three tokens it can place best, one token at a time
//   hard    as medium, but compares the dishes by trying their tokens in every order, and weighs its cards more
import type { AnimalCard, BoardSide, BotLevel, HarmoniesState, HeldCard, Space, TokenColour } from '../types/harmonies'
import { CARD_BY_ID, isSpirit } from '../data/harmoniesCards'
import { neighbours, patternSpaces } from '../components/harmonies/hexGrid'
import {
  takeDish, placeToken, discardToken, takeCard, placeCube, endTurn, canEndTurn, canPlace, habitatMatches, heldCount,
  stackMatches, MAX_HELD_CARDS, skipTurn,
} from './harmoniesLogic'
import { scoreBoard } from './harmoniesScore'

type Rng = () => number

const top = (sp: Space): TokenColour | undefined => sp.stack[sp.stack.length - 1]
/** Part built (or empty) and still able to become what the card wants. A building takes any base. */
const isPrefix = (have: TokenColour[], want: TokenColour[]) => {
  if (have.length >= want.length) return false
  if (want.length === 2 && want[1] === 'building') return have.length === 0 || have[0] === 'mountain' || have[0] === 'trunk' || have[0] === 'building'
  return have.every((c, i) => c === want[i])
}

/** How far along the best placement of a card's habitat is, 0 to 1 (1 = it's on the board, ready for its animal). */
export function habitatProgress(side: BoardSide, board: Space[], card: AnimalCard): number {
  const animalAt = card.pattern.findIndex(p => p.animal)
  let best = 0
  for (let anchor = 0; anchor < board.length; anchor++) {
    for (let turns = 0; turns < 6; turns++) {
      const spaces = patternSpaces(side, anchor, card.pattern, turns)
      if (!spaces || board[spaces[animalAt]].cube) continue
      let sum = 0, possible = true
      for (let k = 0; k < spaces.length && possible; k++) {
        const have = board[spaces[k]].stack, want = card.pattern[k].stack
        if (stackMatches(have, want)) sum += 1
        // part built (or still empty) and not spoken for by an animal: it can still become what's needed
        else if (isPrefix(have, want) && !board[spaces[k]].cube) sum += 0.25 + 0.5 * (have.length / want.length)
        else possible = false
      }
      if (possible) best = Math.max(best, sum / spaces.length)
    }
  }
  return best
}

/** What the next cube of a held card is worth: the step up the ladder it would uncover. */
const nextGain = (card: AnimalCard, held: HeldCard) => {
  if (isSpirit(card.id)) return 6   // a spirit's cube scores nothing itself: it's worth about what its bonus brings
  const placed = card.scores.length - held.cubesLeft
  return card.scores[placed] - (placed > 0 ? card.scores[placed - 1] : 0)
}

/** The bot's opinion of a board: points now, plus credit for what's half built. Higher is better. */
export function boardValue(side: BoardSide, board: Space[], cards: HeldCard[], cardWeight = 0.6): number {
  const s = scoreBoard(side, board)
  let v = s.trees + s.mountains + s.fields + s.buildings + s.water
  board.forEach((sp, i) => {
    const t = top(sp), n = sp.stack.length
    if (!t || sp.cube) return
    const around = neighbours(side, i)
    const emptyNear = around.some(j => board[j].stack.length === 0)
    if (t === 'trunk') v += n === 1 ? 1.2 : 3                       // a tree waiting for its foliage
    else if (t === 'field' && !around.some(j => top(board[j]) === 'field') && emptyNear) v += 2   // half a field
    else if (t === 'mountain') {
      const lone = !around.some(j => top(board[j]) === 'mountain')
      if (lone && emptyNear) v += 0.4 * n                           // could still get a neighbour
      if (n < 3) v += 0.5                                           // could still grow
    } else if (t === 'building') {
      if (n === 1) v += 0.8                                         // a base waiting for its roof
      else if (!s.labels.buildings[i]) v += 1.5 * Math.min(3, new Set(around.map(j => top(board[j])).filter(Boolean)).size) / 3
    }
  })
  // a river that can still grow
  if (side === 'A' && s.river.length > 0) {
    const ends = [s.river[0], s.river[s.river.length - 1]]
    if (ends.some(e => neighbours(side, e).some(j => board[j].stack.length === 0))) v += 1
  }
  for (const held of cards) {
    const card = CARD_BY_ID[held.cardId]
    if (!card || held.cubesLeft <= 0) continue
    const f = habitatProgress(side, board, card)
    v += nextGain(card, held) * (f >= 1 ? 0.95 : f * f * cardWeight)
  }
  return v
}

const NOISE: Record<BotLevel, number> = { easy: 6, medium: 0.6, hard: 0.05 }
const CARD_WEIGHT: Record<BotLevel, number> = { easy: 0.3, medium: 0.6, hard: 0.8 }

interface Placement { slot: number; space: number; value: number }

/** The best single token to put down now, or null when none of the tokens left has anywhere to go. */
function bestPlacement(st: HarmoniesState, pid: string, level: BotLevel, rng: Rng): Placement | null {
  const hand = st.hand!
  const me = st.players[pid]
  let best: Placement | null = null
  hand.tokens.forEach((colour, slot) => {
    if (hand.placedFrom.includes(slot)) return
    me.board.forEach((sp, space) => {
      if (!canPlace(sp, colour)) return
      const board = me.board.map((b, i) => (i === space ? { ...b, stack: [...b.stack, colour] } : b))
      const value = boardValue(st.side, board, me.cards, CARD_WEIGHT[level]) + rng() * NOISE[level]
      if (!best || value > best.value) best = { slot, space, value }
    })
  })
  return best
}

/** Place every token in hand, greedily, and say how good the board ends up (to compare the dishes). */
function playOut(st: HarmoniesState, pid: string, level: BotLevel, rng: Rng, order?: number[]): { state: HarmoniesState; value: number } {
  let now = st
  for (let guard = 0; guard < 4 && now.hand && now.hand.placed.length < now.hand.tokens.length; guard++) {
    let next: HarmoniesState | null = null
    if (order) {
      // hard: this token next, wherever it sits best
      const slot = order.find(s => !now.hand!.placedFrom.includes(s))!
      const colour = now.hand!.tokens[slot]
      let best: Placement | null = null
      now.players[pid].board.forEach((sp, space) => {
        if (!canPlace(sp, colour)) return
        const board = now.players[pid].board.map((b, i) => (i === space ? { ...b, stack: [...b.stack, colour] } : b))
        const value = boardValue(now.side, board, now.players[pid].cards, CARD_WEIGHT[level])
        if (!best || value > best.value) best = { slot, space, value }
      })
      const pick = best as Placement | null
      next = pick ? placeToken(now, pid, pick.slot, pick.space) : discardToken(now, pid, slot)
    } else {
      const pick = bestPlacement(now, pid, level, rng)
      const firstLeft = now.hand!.tokens.findIndex((_, i) => !now.hand!.placedFrom.includes(i))
      next = pick ? placeToken(now, pid, pick.slot, pick.space) : discardToken(now, pid, firstLeft)
    }
    if (!next) break
    now = next
  }
  const me = now.players[pid]
  return { state: now, value: boardValue(now.side, me.board, me.cards, CARD_WEIGHT[level]) }
}

const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]

/** Which dish to take. */
function chooseDish(st: HarmoniesState, pid: string, level: BotLevel, rng: Rng): number {
  const dishes = st.supply.map((d, i) => (d.length > 0 ? i : -1)).filter(i => i >= 0)
  if (level === 'easy') return dishes[Math.floor(rng() * dishes.length)]
  let best = dishes[0], bestValue = -Infinity
  for (const spot of dishes) {
    const taken = takeDish(st, pid, spot)
    if (!taken) continue
    const value = level === 'hard'
      ? Math.max(...ORDERS.map(o => playOut(taken, pid, level, rng, o).value))
      : playOut(taken, pid, level, rng).value
    if (value > bestValue) { bestValue = value; best = spot }
  }
  return best
}

/** Which face-up card to take, if any. */
function chooseCard(st: HarmoniesState, pid: string, level: BotLevel, rng: Rng): string | null {
  const me = st.players[pid]
  if (st.hand?.tookCard || heldCount(me) >= MAX_HELD_CARDS) return null
  const row = st.row.filter(Boolean)
  if (row.length === 0) return null
  if (level === 'easy') return rng() < 0.4 ? row[Math.floor(rng() * row.length)] : null
  let best: string | null = null, bestWorth = 0
  for (const id of row) {
    const card = CARD_BY_ID[id]
    if (!card) continue
    const f = habitatProgress(st.side, me.board, card)
    const worth = card.scores[0] * (0.35 + f) + (f >= 1 ? 4 : 0)
    if (worth > bestWorth) { bestWorth = worth; best = id }
  }
  // with few cards any decent one is worth holding; with three, only one that's well on its way
  const held = heldCount(me)
  const bar = held === 0 ? 0 : held === 1 ? 1.5 : held === 2 ? 2.5 : 4
  return bestWorth >= bar ? best : null
}

/**
 * The bot's next single action for the player whose turn it is: take a dish, place one token, place one animal,
 * take a card, or end the turn. Returns the next state (never null while it's a live turn: if nothing else is
 * possible the turn is passed).
 */
export function botStep(st: HarmoniesState, rng: Rng = Math.random): HarmoniesState | null {
  if (st.phase !== 'playing' && st.phase !== 'lastRound') return null
  const pid = st.turn
  const me = st.players[pid]
  if (!me) return null
  const level: BotLevel = me.bot ?? 'medium'

  // 1. an animal that's ready goes down as soon as it can (it only ever adds points)
  for (const held of me.cards) {
    const card = CARD_BY_ID[held.cardId]
    if (!card || held.cubesLeft <= 0) continue
    const match = habitatMatches(st.side, me.board, card)[0]
    if (match) { const next = placeCube(st, pid, card.id, match.animal); if (next) return next }
  }

  // 2. take a dish
  if (st.hand?.spot == null) {
    if (st.supply.every(d => d.length === 0)) return skipTurn(st)
    return takeDish(st, pid, chooseDish(st, pid, level, rng)) ?? skipTurn(st)
  }

  // 3. place the tokens, one at a time
  const hand = st.hand
  if (hand.placed.length < hand.tokens.length) {
    const pick = bestPlacement(st, pid, level, rng)
    if (pick) return placeToken(st, pid, pick.slot, pick.space) ?? skipTurn(st)
    const slot = hand.tokens.findIndex((_, i) => !hand.placedFrom.includes(i))
    return discardToken(st, pid, slot) ?? skipTurn(st)
  }

  // 4. maybe take a card (step 1 places its animal next time round, if the board already has its habitat)
  const cardId = chooseCard(st, pid, level, rng)
  if (cardId) { const next = takeCard(st, pid, cardId); if (next) return next }

  // 5. done
  return canEndTurn(st, pid) ? endTurn(st, pid) : skipTurn(st)
}

/** The rest of the current player's turn, all at once ("Skip ahead"). */
export function botFinishTurn(st: HarmoniesState, rng: Rng = Math.random): HarmoniesState {
  const pid = st.turn, round = st.round
  let now = st
  for (let guard = 0; guard < 24; guard++) {
    if (now.phase === 'ended' || now.turn !== pid || now.round !== round) break
    const next = botStep(now, rng)
    if (!next) break
    now = next
  }
  return now
}
