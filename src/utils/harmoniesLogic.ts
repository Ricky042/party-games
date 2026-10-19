// Harmonies: the rules engine (final_A/harmonies/HANDOFF_HARMONIES.md §9, §11 step 3). Pure: every move takes
// the room's state and returns the next one, or null when the move isn't allowed. The screens send the
// difference to Firebase with harmoniesPatch.
//
// The rules are the published game's:
//   a turn  = take the three tokens of one dish and place them all; optionally take one animal card (holding at
//             most four unfinished); optionally place animal cubes wherever a held card's habitat is on your board.
//   the end = the bag can't refill a dish, or a player has two or fewer empty spaces; play goes on until everyone
//             has had the same number of turns.
import type { AnimalCard, BoardSide, BotLevel, HarmoniesPlayer, HarmoniesState, Space, TokenColour, TurnInProgress } from '../types/harmonies'
import {
  ANIMAL_CARDS, CARD_BY_ID, EXTRA_ANIMAL_CARDS, EXTRA_SPIRIT_CARDS, FIVE_PLAYER_ANIMALS, FIVE_PLAYER_SPIRITS, SPIRIT_CARDS, SPIRIT_BY_ID,
} from '../data/harmoniesCards'
import { SPACE_COUNT, patternSpaces } from '../components/harmonies/hexGrid'

export const HARMONIES_MIN_PLAYERS = 1
export const HARMONIES_MAX_PLAYERS = 6
/** One to four players is the published game. Five and six are our own (#127, #130): a bigger bag and extra cards,
 *  scaled × 1.25 for five and × 1.5 for six. */
export const BIG_TABLE = 5
export const MAX_HELD_CARDS = 4
export const DISHES = 5
export const ROW_SIZE = 5

/** The bag: 120 tokens. */
export const BAG_COUNTS: Record<TokenColour, number> = { water: 23, mountain: 23, trunk: 21, foliage: 19, field: 19, building: 15 }
/** Five players: each colour × 1.25, 150 in all. */
export const FIVE_BAG_COUNTS: Record<TokenColour, number> = { water: 29, mountain: 29, trunk: 26, foliage: 24, field: 24, building: 18 }
/** Six players: each colour × 1.5, 180 in all. Either way a game lasts about as many turns each as with four. */
export const BIG_BAG_COUNTS: Record<TokenColour, number> = { water: 35, mountain: 35, trunk: 32, foliage: 28, field: 28, building: 22 }
export const bagCountsFor = (players: number) => (players >= 6 ? BIG_BAG_COUNTS : players === 5 ? FIVE_BAG_COUNTS : BAG_COUNTS)
/** Our own animals and spirits in play: none up to four players, part of them at five, all of them at six. */
export const extraAnimalsFor = (players: number) =>
  players >= 6 ? EXTRA_ANIMAL_CARDS : players === 5 ? EXTRA_ANIMAL_CARDS.filter(c => FIVE_PLAYER_ANIMALS.has(c.id)) : []
export const extraSpiritsFor = (players: number) =>
  players >= 6 ? EXTRA_SPIRIT_CARDS : players === 5 ? EXTRA_SPIRIT_CARDS.filter(c => FIVE_PLAYER_SPIRITS.has(c.id)) : []
export const bagSizeFor = (players: number) => Object.values(bagCountsFor(players)).reduce((t, n) => t + n, 0)

type Rng = () => number

export function shuffled<T>(items: T[], rng: Rng = Math.random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export function emptyBoard(side: BoardSide): Space[] {
  return Array.from({ length: SPACE_COUNT[side] }, () => ({ stack: [] }))
}

// ── the room ──────────────────────────────────────────────────────────────────────────────────────

export function buildHarmoniesPlayer(id: string, name: string, isHost: boolean, seatIndex: number): HarmoniesPlayer {
  return { id, name, isHost, connected: true, seatIndex, board: [], cards: [], finished: [] }
}

/** A bot's seat. The host's phone plays its turns (utils/harmoniesBot.ts). */
export function buildHarmoniesBot(id: string, name: string, level: BotLevel, seatIndex: number): HarmoniesPlayer {
  return { ...buildHarmoniesPlayer(id, name, false, seatIndex), bot: level }
}

/** A seat carried into a new deal or back to the lobby: who they are, with nothing on the table. */
const reseat = (p: HarmoniesPlayer, seatIndex: number, board: Space[]): HarmoniesPlayer => ({
  id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, seatIndex, board, cards: [], finished: [],
  ...(p.bot ? { bot: p.bot } : {}),
})

export function buildInitialHarmoniesState(roomCode: string, hostId: string, hostName: string): HarmoniesState {
  return {
    gameType: 'harmonies', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildHarmoniesPlayer(hostId, hostName, true, 0) },
    seatOrder: [hostId],
    side: 'A', spirits: false, runningScores: true,
    turn: hostId, round: 0,
    supply: [], bagCount: 0, bag: [], row: [], deckCount: 0, deck: [],
  }
}

/** Deal a new game: fresh boards, the bag shuffled into five dishes of three, the deck into a row of five. */
/** `first`: which seat starts (for tests); left out, it's random. */
export function startHarmonies(st: HarmoniesState, rng: Rng = Math.random, first?: number): HarmoniesState | null {
  const seats = st.seatOrder.filter(id => st.players[id])
  if (seats.length < HARMONIES_MIN_PLAYERS || seats.length > HARMONIES_MAX_PLAYERS) return null
  const counts = bagCountsFor(seats.length)
  const bag = shuffled((Object.keys(counts) as TokenColour[]).flatMap(c => Array.from({ length: counts[c] }, () => c)), rng)
  const supply = Array.from({ length: DISHES }, () => bag.splice(0, 3))
  const deck = shuffled([...ANIMAL_CARDS, ...extraAnimalsFor(seats.length)].map(c => c.id), rng)
  const row = deck.splice(0, ROW_SIZE)
  // A random first player (#129). The seat order turns so they sit first (the order round the table is kept), since
  // the turn order and the last round both count from the first seat.
  const starter = first ?? Math.floor(rng() * seats.length)
  const order = [...seats.slice(starter), ...seats.slice(0, starter)]
  const players: Record<string, HarmoniesPlayer> = {}
  order.forEach((id, seatIndex) => {
    players[id] = reseat(st.players[id], seatIndex, emptyBoard(st.side))
  })
  // Nature's Spirits: everyone is dealt two and keeps one before the first turn (a bot keeps one at once)
  if (st.spirits) {
    const spirits = shuffled([...SPIRIT_CARDS, ...extraSpiritsFor(seats.length)].map(c => c.id), rng)
    for (const id of order) {
      const pair: [string, string] = [spirits.shift()!, spirits.shift()!]
      if (players[id].bot) { players[id].spiritId = pair[0]; players[id].cards = [{ cardId: pair[0], cubesLeft: 1 }] }
      else players[id].spiritChoice = pair
    }
  }
  const choosing = order.some(id => players[id].spiritChoice)
  return {
    gameType: 'harmonies', roomCode: st.roomCode, hostId: st.hostId, createdAt: st.createdAt,
    side: st.side, spirits: st.spirits, runningScores: st.runningScores,
    phase: choosing ? 'spirits' : 'playing', players, seatOrder: order, turn: order[0], round: 0,
    supply, bag, bagCount: bag.length, row, deck, deckCount: deck.length,
  }
}

/** Keep one of the two Nature's Spirits you were dealt. The game starts when everyone has. */
export function pickSpirit(st: HarmoniesState, pid: string, spiritId: string): HarmoniesState | null {
  const p = st.players[pid]
  if (st.phase !== 'spirits' || !p?.spiritChoice?.includes(spiritId) || !SPIRIT_BY_ID[spiritId]) return null
  const next = clone(st)
  const me = next.players[pid]
  delete me.spiritChoice
  me.spiritId = spiritId
  me.cards.push({ cardId: spiritId, cubesLeft: 1 })
  if (!next.seatOrder.some(id => next.players[id].spiritChoice)) next.phase = 'playing'
  return next
}

/** Back to the lobby with the same players and settings. */
export function harmoniesToLobby(st: HarmoniesState): HarmoniesState {
  const players: Record<string, HarmoniesPlayer> = {}
  st.seatOrder.filter(id => st.players[id]).forEach((id, seatIndex) => {
    players[id] = reseat(st.players[id], seatIndex, [])
  })
  return {
    gameType: 'harmonies', roomCode: st.roomCode, hostId: st.hostId, createdAt: st.createdAt,
    side: st.side, spirits: st.spirits, runningScores: st.runningScores,
    phase: 'lobby', players, seatOrder: Object.keys(players).sort((a, b) => players[a].seatIndex - players[b].seatIndex),
    turn: st.hostId, round: 0, supply: [], bag: [], bagCount: 0, row: [], deck: [], deckCount: 0,
  }
}

// ── placing tokens ────────────────────────────────────────────────────────────────────────────────

/**
 * May this token go on this space? Nothing goes on a space with an animal, on water, on a field or on foliage.
 *   water, field : an empty space only
 *   mountain     : empty, or on mountains, up to three high
 *   trunk        : empty, or on one trunk
 *   foliage      : empty, or on one or two trunks
 *   building     : empty, or on a single mountain, trunk or building (a building is the red one on top)
 */
export function canPlace(space: Space, colour: TokenColour): boolean {
  if (space.cube) return false
  const n = space.stack.length
  if (n === 0) return true
  const top = space.stack[n - 1]
  switch (colour) {
    case 'water':
    case 'field': return false
    case 'mountain': return top === 'mountain' && n < 3
    case 'trunk': return top === 'trunk' && n < 2
    case 'foliage': return top === 'trunk' && n < 3
    case 'building': return n === 1 && (top === 'mountain' || top === 'trunk' || top === 'building')
  }
}

export function legalSpaces(board: Space[], colour: TokenColour): number[] {
  return board.map((sp, i) => (canPlace(sp, colour) ? i : -1)).filter(i => i >= 0)
}

const playing = (st: HarmoniesState, pid: string) => (st.phase === 'playing' || st.phase === 'lastRound') && st.turn === pid && !!st.players[pid]
const newHand = (): TurnInProgress => ({ tokens: [], placed: [], placedFrom: [], cubes: [], log: [] })

/** Take the tokens of one dish (once a turn). */
export function takeDish(st: HarmoniesState, pid: string, spot: number): HarmoniesState | null {
  if (!playing(st, pid) || st.hand?.spot != null) return null
  const tokens = st.supply[spot]
  if (!tokens || tokens.length === 0) return null
  const next = clone(st)
  next.hand = { ...(next.hand ?? newHand()), spot, tokens: [...tokens] }
  next.supply[spot] = []
  return next
}

/** Put the token in hand slot `slot` on a space. */
export function placeToken(st: HarmoniesState, pid: string, slot: number, space: number): HarmoniesState | null {
  const hand = st.hand
  if (!playing(st, pid) || !hand || hand.spot == null) return null
  const colour = hand.tokens[slot]
  if (!colour || hand.placedFrom.includes(slot)) return null
  const sp = st.players[pid].board[space]
  if (!sp || !canPlace(sp, colour)) return null
  const next = clone(st)
  next.players[pid].board[space].stack.push(colour)
  next.hand!.placed.push(space)
  next.hand!.placedFrom.push(slot)
  next.hand!.log.push('token')
  return next
}

/** A token with no legal space anywhere on your board goes back in the box. */
export function discardToken(st: HarmoniesState, pid: string, slot: number): HarmoniesState | null {
  const hand = st.hand
  if (!playing(st, pid) || !hand || hand.spot == null) return null
  const colour = hand.tokens[slot]
  if (!colour || hand.placedFrom.includes(slot)) return null
  if (legalSpaces(st.players[pid].board, colour).length > 0) return null
  const next = clone(st)
  next.hand!.placed.push(-1)
  next.hand!.placedFrom.push(slot)
  next.hand!.log.push('token')
  return next
}

// ── animal cards ──────────────────────────────────────────────────────────────────────────────────

/** Unfinished cards in hand (a card whose last cube went down this turn has already freed its slot). */
export const heldCount = (p: HarmoniesPlayer) => p.cards.filter(c => c.cubesLeft > 0).length

/** Take one face-up card (once a turn, holding at most four). */
export function takeCard(st: HarmoniesState, pid: string, cardId: string): HarmoniesState | null {
  if (!playing(st, pid) || st.hand?.tookCard) return null
  const slot = st.row.indexOf(cardId)
  const card = CARD_BY_ID[cardId]
  if (slot < 0 || !card || heldCount(st.players[pid]) >= MAX_HELD_CARDS) return null
  const next = clone(st)
  next.row[slot] = ''
  next.players[pid].cards.push({ cardId, cubesLeft: card.scores.length })
  next.hand = { ...(next.hand ?? newHand()), tookCard: cardId, tookFrom: slot }
  next.hand.log.push('card')
  return next
}

/** It's your turn, you haven't taken a card yet, and you could: room in your hand and a card in the row. */
export const couldTakeCard = (st: HarmoniesState, pid: string) =>
  playing(st, pid) && !st.hand?.tookCard && heldCount(st.players[pid]) < MAX_HELD_CARDS && st.row.some(Boolean)

const sameStack = (a: TokenColour[], b: TokenColour[]) => a.length === b.length && a.every((x, i) => x === b[i])

/**
 * Does a stack on the board satisfy the stack a card asks for? It has to be the same, except for a building: a
 * card that shows a building is met by a building on any base (a mountain, a trunk or another building),
 * whichever one the card happens to draw.
 */
export function stackMatches(have: TokenColour[], want: TokenColour[]): boolean {
  if (want.length === 2 && want[1] === 'building') return have.length === 2 && have[1] === 'building'
  return sameStack(have, want)
}

export interface HabitatMatch { spaces: number[]; animal: number }

/** Every place a card's habitat sits on a board, in any of its six turns, where the animal's space is still free. */
export function habitatMatches(side: BoardSide, board: Space[], card: AnimalCard): HabitatMatch[] {
  const out: HabitatMatch[] = []
  const seen = new Set<string>()
  const animalAt = card.pattern.findIndex(p => p.animal)
  for (let anchor = 0; anchor < board.length; anchor++) {
    for (let turns = 0; turns < 6; turns++) {
      const spaces = patternSpaces(side, anchor, card.pattern, turns)
      if (!spaces) continue
      if (!spaces.every((i, k) => stackMatches(board[i].stack, card.pattern[k].stack))) continue
      const animal = spaces[animalAt]
      if (board[animal].cube) continue
      const key = `${[...spaces].sort((a, b) => a - b).join(',')}@${animal}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ spaces, animal })
    }
  }
  return out
}

/** Put the next cube of a held card on a space where its habitat's animal goes. */
export function placeCube(st: HarmoniesState, pid: string, cardId: string, space: number): HarmoniesState | null {
  if (!playing(st, pid)) return null
  const p = st.players[pid]
  const held = p.cards.find(c => c.cardId === cardId)
  const card = CARD_BY_ID[cardId]
  if (!held || !card || held.cubesLeft <= 0) return null
  if (!habitatMatches(st.side, p.board, card).some(m => m.animal === space)) return null
  const next = clone(st)
  next.players[pid].board[space].cube = cardId
  next.players[pid].cards.find(c => c.cardId === cardId)!.cubesLeft--
  next.hand = next.hand ?? newHand()
  next.hand.cubes.push({ cardId, space })
  next.hand.log.push('cube')
  return next
}

// ── undo, and the end of a turn ───────────────────────────────────────────────────────────────────

/** Is there anything this turn to take back? */
export const canUndo = (st: HarmoniesState, pid: string) => playing(st, pid) && !!st.hand && (st.hand.log.length > 0 || st.hand.spot != null)

/** Step back one thing this turn: a token, a cube, the card, and last of all the dish itself. */
export function undo(st: HarmoniesState, pid: string): HarmoniesState | null {
  if (!canUndo(st, pid)) return null
  const next = clone(st)
  const hand = next.hand!
  const me = next.players[pid]
  const last = hand.log.pop()
  if (last === 'token') {
    const space = hand.placed.pop()!
    hand.placedFrom.pop()
    if (space >= 0) me.board[space].stack.pop()
  } else if (last === 'cube') {
    const { cardId, space } = hand.cubes.pop()!
    delete me.board[space].cube
    const held = me.cards.find(c => c.cardId === cardId)
    if (held) held.cubesLeft++
  } else if (last === 'card') {
    const cardId = hand.tookCard!
    me.cards = me.cards.filter(c => c.cardId !== cardId)
    if (hand.tookFrom != null) next.row[hand.tookFrom] = cardId
    delete hand.tookCard
    delete hand.tookFrom
  } else if (hand.spot != null) {
    next.supply[hand.spot] = hand.tokens
    delete hand.spot
    hand.tokens = []
  }
  if (hand.spot == null && hand.log.length === 0) delete next.hand
  return next
}

/** All the tokens taken this turn are down (or back in the box). */
export const canEndTurn = (st: HarmoniesState, pid: string) =>
  playing(st, pid) && !!st.hand && st.hand.spot != null && st.hand.placed.length === st.hand.tokens.length

export const emptySpaces = (board: Space[]) => board.filter(sp => sp.stack.length === 0).length

/** End the turn: finished cards leave your hand, the dish and the row refill, the end may trigger, the turn passes. */
export function endTurn(st: HarmoniesState, pid: string): HarmoniesState | null {
  if (!canEndTurn(st, pid)) return null
  const next = clone(st)
  const hand = next.hand!
  const me = next.players[pid]

  for (const c of me.cards) if (c.cubesLeft === 0) me.finished.push(c.cardId)
  me.cards = me.cards.filter(c => c.cubesLeft > 0)

  // the dish refills from the bag; if the bag can't fill it, this is the last round
  const drawn = next.bag.splice(0, 3)
  next.supply[hand.spot!] = drawn
  next.bagCount = next.bag.length
  if (drawn.length < 3 && !next.endTrigger) next.endTrigger = { by: pid, why: 'bag' }
  next.row = next.row.map(id => id || next.deck.shift() || '')
  next.deckCount = next.deck.length
  if (emptySpaces(me.board) <= 2 && !next.endTrigger) next.endTrigger = { by: pid, why: 'board' }

  next.lastMove = {
    by: pid, spot: hand.spot!, spaces: hand.placed.filter(i => i >= 0), cubes: hand.cubes.length,
    ...(hand.tookCard ? { tookCard: hand.tookCard } : {}),
  }
  delete next.hand

  const at = next.seatOrder.indexOf(pid)
  const nextAt = (at + 1) % next.seatOrder.length
  if (nextAt === 0) next.round++
  next.turn = next.seatOrder[nextAt]
  const nothingLeft = next.supply.every(d => d.length === 0)
  // the game is over once everyone has had the same number of turns (or there's nothing left to take)
  next.phase = (next.endTrigger && nextAt === 0) || nothingLeft ? 'ended' : next.endTrigger ? 'lastRound' : 'playing'
  return next
}

/**
 * The host passes over a player who is away on their turn (there are no bots to play for them): whatever they
 * had done this turn is taken back, and the turn moves on. They miss that turn.
 */
export function skipTurn(st: HarmoniesState): HarmoniesState | null {
  if (st.phase !== 'playing' && st.phase !== 'lastRound') return null
  const pid = st.turn
  let next = clone(st)
  for (let guard = 0; guard < 12 && next.hand; guard++) next = undo(next, pid) ?? { ...next, hand: undefined }
  delete next.hand
  const at = next.seatOrder.indexOf(pid)
  const nextAt = (at + 1) % next.seatOrder.length
  if (nextAt === 0) next.round++
  next.turn = next.seatOrder[nextAt]
  next.phase = next.endTrigger && nextAt === 0 ? 'ended' : next.endTrigger ? 'lastRound' : 'playing'
  return next
}

/** In the last round: the players who still have a turn to take, in order. */
export function turnsLeft(st: HarmoniesState): string[] {
  if (st.phase !== 'lastRound') return []
  return st.seatOrder.slice(st.seatOrder.indexOf(st.turn))
}

// ── Firebase ──────────────────────────────────────────────────────────────────────────────────────

const PLAYER_FIELDS: (keyof HarmoniesPlayer)[] = ['name', 'isHost', 'seatIndex', 'board', 'cards', 'finished', 'bot', 'spiritId', 'spiritChoice']
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * What changed between two states, as Firebase update paths. Each player's `connected` is left alone (presence
 * writes it), and a key that's gone is written as null. Whole arrays are written, never single elements.
 */
export function harmoniesPatch(prev: HarmoniesState, next: HarmoniesState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof HarmoniesState>
  for (const k of keys) {
    if (k === 'players') continue
    if (!same(prev[k], next[k])) patch[k] = next[k] === undefined ? null : clone(next[k])
  }
  const ids = new Set([...Object.keys(prev.players), ...Object.keys(next.players)])
  for (const id of ids) {
    const a = prev.players[id], b = next.players[id]
    if (!b) { patch[`players/${id}`] = null; continue }
    if (!a) { patch[`players/${id}`] = clone(b); continue }
    for (const f of PLAYER_FIELDS) if (!same(a[f], b[f])) patch[`players/${id}/${f}`] = b[f] === undefined ? null : clone(b[f])
  }
  return patch
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])
/** Read index i of something Firebase may have stored as an array or, with gaps, as an object. */
const at = (v: unknown, i: number): unknown => (v == null ? undefined : (v as Record<number, unknown>)[i])

/** Firebase drops empty arrays and empty objects (an empty space, an empty dish): put every list back. */
export function normalizeHarmonies(raw: unknown): HarmoniesState {
  const g = raw as HarmoniesState
  const side: BoardSide = g.side === 'B' ? 'B' : 'A'
  const inGame = g.phase !== 'lobby'
  const players: Record<string, HarmoniesPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    const board: Space[] = inGame
      ? Array.from({ length: SPACE_COUNT[side] }, (_, i) => {
          const sp = at(p.board, i) as Space | undefined
          return { stack: arr<TokenColour>(sp?.stack), ...(sp?.cube ? { cube: sp.cube } : {}) }
        })
      : []
    players[id] = {
      id, name: p.name, isHost: !!p.isHost, connected: p.connected !== false, seatIndex: p.seatIndex ?? 0,
      board, cards: arr(p.cards), finished: arr(p.finished),
      ...(p.bot === 'easy' || p.bot === 'medium' || p.bot === 'hard' ? { bot: p.bot } : {}),
      ...(p.spiritId ? { spiritId: p.spiritId } : {}),
      ...(arr<string>(p.spiritChoice).length === 2 ? { spiritChoice: arr<string>(p.spiritChoice) as [string, string] } : {}),
    }
  }
  const hand = g.hand
    ? {
        tokens: arr<TokenColour>(g.hand.tokens), placed: arr<number>(g.hand.placed), placedFrom: arr<number>(g.hand.placedFrom),
        cubes: arr<{ cardId: string; space: number }>(g.hand.cubes), log: arr<'token' | 'cube' | 'card'>(g.hand.log),
        ...(g.hand.spot != null ? { spot: g.hand.spot } : {}),
        ...(g.hand.tookCard ? { tookCard: g.hand.tookCard } : {}),
        ...(g.hand.tookFrom != null ? { tookFrom: g.hand.tookFrom } : {}),
      }
    : undefined
  return {
    gameType: 'harmonies', roomCode: g.roomCode, phase: g.phase ?? 'lobby', hostId: g.hostId, createdAt: g.createdAt ?? 0,
    players, seatOrder: arr<string>(g.seatOrder).filter(id => players[id]),
    side, spirits: g.spirits === true, runningScores: g.runningScores !== false,
    turn: g.turn, round: g.round ?? 0,
    supply: inGame ? Array.from({ length: DISHES }, (_, i) => arr<TokenColour>(at(g.supply, i))) : [],
    bag: arr<TokenColour>(g.bag), bagCount: g.bagCount ?? 0,
    row: inGame ? Array.from({ length: ROW_SIZE }, (_, i) => (at(g.row, i) as string | undefined) ?? '') : [],
    deck: arr<string>(g.deck), deckCount: g.deckCount ?? 0,
    ...(hand ? { hand } : {}),
    ...(g.endTrigger ? { endTrigger: g.endTrigger } : {}),
    ...(g.lastMove ? { lastMove: { ...g.lastMove, spaces: arr<number>(g.lastMove.spaces) } } : {}),
  }
}
