// Harmonies: the bot (decisions #94 and #97). It plays by the same rules as everyone else: every action it takes
// goes through the engine's moves, one at a time, so its turn can be watched as it happens and picked up again if
// the host's phone reloads mid-turn.
//
// How it thinks: it values a board (points it would score now, plus credit for things half built: a trunk waiting
// for its foliage, a lone field, a habitat that's part way there) and takes whichever action leaves the best board.
//   easy    picks a dish at random, places with a lot of noise, and rarely takes a card on purpose
//   medium  picks the dish whose three tokens it can place best, one token at a time
//   hard    plans the whole turn (which dish, and each token with a look at where the others then go), keeps
//           spaces free so its game lasts longer, values every cube its cards could still take rather than just
//           the next one, picks cards by what they add to its board, and takes one before choosing its dish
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

/** Where a card's habitat stands on a board: how many animals it could take now, and how far along the best
 *  unfinished placement is (0 to 1). */
export function habitatState(side: BoardSide, board: Space[], card: AnimalCard): { ready: number; partial: number } {
  const animalAt = card.pattern.findIndex(p => p.animal)
  const readyAt = new Set<number>()
  let partial = 0
  for (let anchor = 0; anchor < board.length; anchor++) {
    for (let turns = 0; turns < 6; turns++) {
      const spaces = patternSpaces(side, anchor, card.pattern, turns)
      if (!spaces || board[spaces[animalAt]].cube) continue
      let sum = 0, possible = true, complete = true
      for (let k = 0; k < spaces.length && possible; k++) {
        const have = board[spaces[k]].stack, want = card.pattern[k].stack
        if (stackMatches(have, want)) sum += 1
        // part built (or still empty) and not spoken for by an animal: it can still become what's needed
        else if (isPrefix(have, want) && !board[spaces[k]].cube) { sum += 0.25 + 0.5 * (have.length / want.length); complete = false }
        else possible = false
      }
      if (!possible) continue
      if (complete) readyAt.add(spaces[animalAt])
      else partial = Math.max(partial, sum / spaces.length)
    }
  }
  return { ready: readyAt.size, partial }
}

/** How far along the best placement of a card's habitat is, 0 to 1 (1 = it's on the board, ready for its animal). */
export function habitatProgress(side: BoardSide, board: Space[], card: AnimalCard): number {
  const s = habitatState(side, board, card)
  return s.ready > 0 ? 1 : s.partial
}

/** What the k-th next cube of a held card is worth: the step up the ladder it would uncover. */
function cubeGain(card: AnimalCard, held: HeldCard, k = 0): number {
  if (isSpirit(card.id)) return k === 0 ? 7 : 0   // a spirit's one cube scores nothing itself: about what its bonus brings
  const placed = card.scores.length - held.cubesLeft + k
  if (placed >= card.scores.length) return 0
  return card.scores[placed] - (placed > 0 ? card.scores[placed - 1] : 0)
}

/** How a level weighs a board. */
export interface BotTuning {
  /** random noise added to each placement's value (points) */
  noise: number
  /** how much a part-built habitat counts, against the cube it would earn */
  cardWeight: number
  /** count every cube a card could take now, and the next one after those (not just the next cube) */
  allCubes: boolean
  /** what an empty space is worth: room for points still to come */
  emptyValue: number
  /** how much half-built things count (1 = the credit below as written) */
  potential: number
  /** look at where the other tokens in hand would go before placing one: how many first moves to try (0 = none) */
  beam: number
}
export const BOT_TUNING: Record<BotLevel, BotTuning> = {
  easy: { noise: 6, cardWeight: 0.3, allCubes: false, emptyValue: 0, potential: 1, beam: 0 },
  medium: { noise: 0.6, cardWeight: 0.6, allCubes: false, emptyValue: 0, potential: 1, beam: 0 },
  hard: { noise: 0, cardWeight: 0.75, allCubes: true, emptyValue: 2.2, potential: 1, beam: 6 },
}

/** The bot's opinion of a board: points now, plus credit for what's half built. Higher is better.
 *  `late` (0 to 1) fades the credit for unfinished things as the game runs out. */
export function boardValue(side: BoardSide, board: Space[], cards: HeldCard[], tune: BotTuning = BOT_TUNING.medium, late = 1): number {
  const t = tune
  const s = scoreBoard(side, board)
  let v = s.trees + s.mountains + s.fields + s.buildings + s.water
  let credit = 0
  let empty = 0
  board.forEach((sp, i) => {
    const colour = top(sp), n = sp.stack.length
    if (!colour) { empty++; return }
    if (sp.cube) return
    const around = neighbours(side, i)
    const emptyNear = around.some(j => board[j].stack.length === 0)
    if (colour === 'trunk') credit += n === 1 ? 1.2 : 3                       // a tree waiting for its foliage
    else if (colour === 'field' && !around.some(j => top(board[j]) === 'field') && emptyNear) credit += 2   // half a field
    else if (colour === 'mountain') {
      const lone = !around.some(j => top(board[j]) === 'mountain')
      if (lone && emptyNear) credit += 0.4 * n                           // could still get a neighbour
      if (n < 3) credit += 0.5                                           // could still grow
    } else if (colour === 'building') {
      if (n === 1) credit += 0.8                                         // a base waiting for its roof
      else if (!s.labels.buildings[i]) credit += 1.5 * Math.min(3, new Set(around.map(j => top(board[j])).filter(Boolean)).size) / 3
    }
  })
  // a river that can still grow
  if (side === 'A' && s.river.length > 0) {
    const ends = [s.river[0], s.river[s.river.length - 1]]
    if (ends.some(e => neighbours(side, e).some(j => board[j].stack.length === 0))) credit += 1
  }
  v += credit * t.potential * late + empty * t.emptyValue * late

  for (const held of cards) {
    const card = CARD_BY_ID[held.cardId]
    if (!card || held.cubesLeft <= 0) continue
    const state = habitatState(side, board, card)
    if (!t.allCubes) {
      const f = state.ready > 0 ? 1 : state.partial
      v += cubeGain(card, held) * (f >= 1 ? 0.95 : f * f * t.cardWeight * late)
      continue
    }
    // every cube it could take right now is as good as scored; the one after those is on its way
    const now = Math.min(state.ready, held.cubesLeft)
    for (let k = 0; k < now; k++) v += cubeGain(card, held, k) * 0.95
    if (now < held.cubesLeft) v += cubeGain(card, held, now) * state.partial * state.partial * t.cardWeight * late
  }
  return v
}

/** How much of the game is left for this player, 0 to 1: the credit for unfinished things fades with it. */
function lateness(st: HarmoniesState, pid: string): number {
  const turnsByBag = st.bagCount / 3 / Math.max(1, st.seatOrder.length)
  const board = st.players[pid].board
  const empty = board.filter(sp => sp.stack.length === 0).length
  const turnsLeft = st.endTrigger ? 0 : Math.min(turnsByBag, Math.max(0, empty - 2) * 1.2)
  return Math.max(0.15, Math.min(1, turnsLeft / 4))
}

interface Placement { slot: number; space: number; value: number }

/** Every token still in hand on every space it may go, with how good the board is afterwards. Best first. */
function placements(st: HarmoniesState, pid: string, tune: BotTuning, late: number, rng: Rng): Placement[] {
  const hand = st.hand!
  const me = st.players[pid]
  const out: Placement[] = []
  const tried = new Set<string>()
  hand.tokens.forEach((colour, slot) => {
    if (hand.placedFrom.includes(slot)) return
    me.board.forEach((sp, space) => {
      if (!canPlace(sp, colour) || tried.has(`${colour}@${space}`)) return
      tried.add(`${colour}@${space}`)   // two tokens of a colour are the same move
      const board = me.board.map((b, i) => (i === space ? { ...b, stack: [...b.stack, colour] } : b))
      out.push({ slot, space, value: boardValue(st.side, board, me.cards, tune, late) + (tune.noise ? rng() * tune.noise : 0) })
    })
  })
  return out.sort((a, b) => b.value - a.value)
}

/** Place every token in hand, the best single one each time, and say how good the board ends up. */
function playOut(st: HarmoniesState, pid: string, tune: BotTuning, late: number, rng: Rng): number {
  let now = st
  for (let guard = 0; guard < 4 && now.hand && now.hand.placed.length < now.hand.tokens.length; guard++) {
    const pick = placements(now, pid, tune, late, rng)[0]
    const firstLeft = now.hand.tokens.findIndex((_, i) => !now.hand!.placedFrom.includes(i))
    const next = pick ? placeToken(now, pid, pick.slot, pick.space) : discardToken(now, pid, firstLeft)
    if (!next) break
    now = next
  }
  const me = now.players[pid]
  return boardValue(now.side, me.board, me.cards, tune, late)
}

/** The token to place now. With a beam, the few best first moves are each played out to the end of the hand. */
function choosePlacement(st: HarmoniesState, pid: string, tune: BotTuning, late: number, rng: Rng): { pick: Placement | null; value: number } {
  const options = placements(st, pid, tune, late, rng)
  if (options.length === 0) return { pick: null, value: -Infinity }
  if (tune.beam <= 0) return { pick: options[0], value: options[0].value }
  let best = options[0], bestValue = -Infinity
  for (const o of options.slice(0, tune.beam)) {
    const after = placeToken(st, pid, o.slot, o.space)
    if (!after) continue
    const value = playOut(after, pid, tune, late, rng)
    if (value > bestValue) { bestValue = value; best = o }
  }
  return { pick: best, value: bestValue }
}

/** Which dish to take: the one whose tokens leave the best board. */
function chooseDish(st: HarmoniesState, pid: string, level: BotLevel, tune: BotTuning, late: number, rng: Rng): number {
  const dishes = st.supply.map((d, i) => (d.length > 0 ? i : -1)).filter(i => i >= 0)
  if (level === 'easy') return dishes[Math.floor(rng() * dishes.length)]
  let best = dishes[0], bestValue = -Infinity
  const seen = new Map<string, number>()
  for (const spot of dishes) {
    const key = [...st.supply[spot]].sort().join(',')   // two dishes with the same tokens are the same choice
    let value = seen.get(key)
    if (value === undefined) {
      const taken = takeDish(st, pid, spot)
      if (!taken) continue
      value = tune.beam > 0 ? choosePlacement(taken, pid, tune, late, rng).value : playOut(taken, pid, tune, late, rng)
      if (!Number.isFinite(value)) value = playOut(taken, pid, tune, late, rng)
      seen.set(key, value)
    }
    if (value > bestValue) { bestValue = value; best = spot }
  }
  return best
}

/** Which face-up card to take, if any. */
function chooseCard(st: HarmoniesState, pid: string, level: BotLevel, tune: BotTuning, late: number, rng: Rng): string | null {
  const me = st.players[pid]
  if (st.hand?.tookCard || heldCount(me) >= MAX_HELD_CARDS) return null
  const row = st.row.filter(Boolean)
  if (row.length === 0) return null
  if (level === 'easy') return rng() < 0.4 ? row[Math.floor(rng() * row.length)] : null
  const held = heldCount(me)

  if (level === 'hard') {
    // what each card adds to this board (its cubes ready now, and the next on its way), plus a little for a tall ladder
    const before = boardValue(st.side, me.board, me.cards, tune, late)
    let best: string | null = null, bestWorth = -Infinity
    for (const id of row) {
      const card = CARD_BY_ID[id]
      if (!card) continue
      const withIt = [...me.cards, { cardId: id, cubesLeft: card.scores.length }]
      const worth = boardValue(st.side, me.board, withIt, tune, late) - before + card.scores[card.scores.length - 1] * 0.06 * late
      if (worth > bestWorth) { bestWorth = worth; best = id }
    }
    // an empty hand takes the best on offer; the last slot is kept for a card that's really wanted
    const bar = held <= 1 ? 0.3 : held === 2 ? 1 : 3
    return bestWorth >= bar ? best : null
  }

  let best: string | null = null, bestWorth = 0
  for (const id of row) {
    const card = CARD_BY_ID[id]
    if (!card) continue
    const f = habitatProgress(st.side, me.board, card)
    const worth = card.scores[0] * (0.35 + f) + (f >= 1 ? 4 : 0)
    if (worth > bestWorth) { bestWorth = worth; best = id }
  }
  // with few cards any decent one is worth holding; with three, only one that's well on its way
  const bar = held === 0 ? 0 : held === 1 ? 1.5 : held === 2 ? 2.5 : 4
  return bestWorth >= bar ? best : null
}

/**
 * The bot's next single action for the player whose turn it is: take a dish, place one token, place one animal,
 * take a card, or end the turn. Returns the next state (never null while it's a live turn: if nothing else is
 * possible the turn is passed). `tuning` overrides how the level weighs a board (for tuning and tests).
 */
export function botStep(st: HarmoniesState, rng: Rng = Math.random, tuning?: Partial<Record<BotLevel, BotTuning>>): HarmoniesState | null {
  if (st.phase !== 'playing' && st.phase !== 'lastRound') return null
  const pid = st.turn
  const me = st.players[pid]
  if (!me) return null
  const level: BotLevel = me.bot ?? 'medium'
  const tune = tuning?.[level] ?? BOT_TUNING[level]
  const late = level === 'hard' ? lateness(st, pid) : 1

  // 1. an animal that's ready goes down as soon as it can (it only ever adds points)
  for (const held of me.cards) {
    const card = CARD_BY_ID[held.cardId]
    if (!card || held.cubesLeft <= 0) continue
    const match = habitatMatches(st.side, me.board, card)[0]
    if (match) { const next = placeCube(st, pid, card.id, match.animal); if (next) return next }
  }

  // 2. take a dish (hard looks at the cards first, so the dish it picks suits the card it takes)
  if (st.hand?.spot == null) {
    if (level === 'hard') {
      const cardId = chooseCard(st, pid, level, tune, late, rng)
      if (cardId) { const next = takeCard(st, pid, cardId); if (next) return next }
    }
    if (st.supply.every(d => d.length === 0)) return skipTurn(st)
    return takeDish(st, pid, chooseDish(st, pid, level, tune, late, rng)) ?? skipTurn(st)
  }

  // 3. place the tokens, one at a time
  const hand = st.hand
  if (hand.placed.length < hand.tokens.length) {
    const { pick } = choosePlacement(st, pid, tune, late, rng)
    if (pick) return placeToken(st, pid, pick.slot, pick.space) ?? skipTurn(st)
    const slot = hand.tokens.findIndex((_, i) => !hand.placedFrom.includes(i))
    return discardToken(st, pid, slot) ?? skipTurn(st)
  }

  // 4. maybe take a card (step 1 places its animal next time round, if the board already has its habitat)
  const cardId = chooseCard(st, pid, level, tune, late, rng)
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
