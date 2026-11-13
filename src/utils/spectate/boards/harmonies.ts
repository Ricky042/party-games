// Harmonies, as a watcher sees the table (docs/spectate-leaderboards-plan.md, step 6): every board, every held card, the
// dishes and the animal row are open at a real table, so they go in the public view; the bag's and the deck's order and
// the two spirits a player is still choosing between never do. Built by value: every string passes a token letter or a
// known card id, every number is clamped, so a field added to the room later cannot ride along. `decodeHarmonies` turns
// the view back into a HarmoniesState (bag and deck empty) so the real table components draw it unchanged; it never
// throws, and answers null for anything malformed (the watcher then gets the generic table).
import type { BoardSide, HarmoniesState, HarmoniesPlayer, HeldCard, Space, TokenColour, TurnInProgress } from '../../../types/harmonies'
import { CARD_BY_ID, SPIRIT_BY_ID } from '../../../data/harmoniesCards'

/** What the view carries. Strings throughout, so Firebase keeps every list (it drops empty ones, so a list that can be
 *  empty is left out and rebuilt on decode). */
export interface HarmoniesBoard {
  side: BoardSide
  spirits?: true
  runningScores?: true
  /** five dishes, each a string of token letters ('-' = empty) */
  supply: string[]
  bagCount: number
  /** five slots: a card id, or '-' */
  row: string[]
  deckCount: number
  hand?: { spot?: number; tokens?: string; placed?: number[]; placedFrom?: number[]; tookCard?: string }
  /** by seat key */
  seats: Record<string, HarmoniesSeatBoard>
  end?: { by: string; why: 'bag' | 'board' }
}

export interface HarmoniesSeatBoard {
  /** one string per space: token letters bottom first ('-' = none), then `|cardId` when a cube sits there */
  spaces: string[]
  /** `cardId:cubesLeft` */
  cards?: string[]
  finished?: string[]
  spirit?: string
}

const LETTER: Record<TokenColour, string> = { water: 'w', mountain: 'm', trunk: 't', foliage: 'l', field: 'f', building: 'b' }
const COLOUR: Record<string, TokenColour> = Object.fromEntries(Object.entries(LETTER).map(([c, l]) => [l, c as TokenColour]))

const int = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.trunc(v))) : lo)
const cardId = (v: unknown): string => (typeof v === 'string' && v in CARD_BY_ID ? v : '')
const letters = (list: unknown, max: number): string =>
  (Array.isArray(list) ? list : []).slice(0, max).map(c => LETTER[c as TokenColour] ?? '').join('')

export function encodeHarmonies(st: HarmoniesState, key: Record<string, string>): HarmoniesBoard {
  const board: HarmoniesBoard = {
    side: st.side === 'B' ? 'B' : 'A',
    supply: [0, 1, 2, 3, 4].map(i => letters(st.supply?.[i], 3) || '-'),
    bagCount: int(st.bagCount, 0, 200),
    row: [0, 1, 2, 3, 4].map(i => cardId(st.row?.[i]) || '-'),
    deckCount: int(st.deckCount, 0, 200),
    seats: {},
  }
  if (st.spirits === true) board.spirits = true
  if (st.runningScores === true) board.runningScores = true
  const h = st.hand
  if (h) {
    const hand: NonNullable<HarmoniesBoard['hand']> = {}
    if (typeof h.spot === 'number') hand.spot = int(h.spot, 0, 4)
    const tokens = letters(h.tokens, 3)
    if (tokens) hand.tokens = tokens
    const placed = (Array.isArray(h.placed) ? h.placed : []).slice(0, 3).map(n => int(n + 1, 0, 40) - 1)
    if (placed.length) hand.placed = placed
    const from = (Array.isArray(h.placedFrom) ? h.placedFrom : []).slice(0, 3).map(n => int(n, 0, 2))
    if (from.length) hand.placedFrom = from
    if (cardId(h.tookCard)) hand.tookCard = cardId(h.tookCard)
    board.hand = hand
  }
  if (st.endTrigger && key[st.endTrigger.by]) board.end = { by: key[st.endTrigger.by], why: st.endTrigger.why === 'bag' ? 'bag' : 'board' }
  for (const id of Object.keys(key)) {
    const p = st.players[id]
    if (!p) continue
    const seat: HarmoniesSeatBoard = {
      spaces: (Array.isArray(p.board) ? p.board : []).slice(0, 25).map(sp => {
        const cube = cardId(sp?.cube)
        return `${letters(sp?.stack, 6) || '-'}${cube ? `|${cube}` : ''}`
      }),
    }
    const cards = (Array.isArray(p.cards) ? p.cards : []).filter(c => cardId(c?.cardId)).slice(0, 8).map(c => `${c.cardId}:${int(c.cubesLeft, 0, 9)}`)
    if (cards.length) seat.cards = cards
    const finished = (Array.isArray(p.finished) ? p.finished : []).filter(c => cardId(c)).slice(0, 40)
    if (finished.length) seat.finished = finished
    if (typeof p.spiritId === 'string' && p.spiritId in SPIRIT_BY_ID) seat.spirit = p.spiritId
    board.seats[key[id]] = seat
  }
  return board
}

const toTokens = (s: unknown): TokenColour[] => (typeof s === 'string' ? [...s].map(l => COLOUR[l]).filter(Boolean) : [])

/** The view back as a state the table components can draw. Null when anything is missing or wrong. */
export function decodeHarmonies(view: {
  board?: unknown; order: string[]; seats: Record<string, { name: string; host?: true; away?: true; bot?: true }>; turn?: string; phase: string; round?: number
}): HarmoniesState | null {
  try {
    const b = view.board as HarmoniesBoard | undefined
    if (!b || typeof b !== 'object' || (b.side !== 'A' && b.side !== 'B')) return null
    if (view.phase !== 'playing' && view.phase !== 'lastRound' && view.phase !== 'ended') return null
    if (!Array.isArray(b.supply) || b.supply.length !== 5 || !Array.isArray(b.row) || b.row.length !== 5 || !b.seats) return null
    const want = b.side === 'A' ? 23 : 25
    const order = view.order.filter(k => view.seats[k] && b.seats[k])
    if (order.length === 0 || order.length !== view.order.length) return null
    const players: Record<string, HarmoniesPlayer> = {}
    order.forEach((k, i) => {
      const sb = b.seats[k]
      if (!Array.isArray(sb.spaces) || sb.spaces.length !== want) throw new Error('board')
      const board: Space[] = sb.spaces.map(s => {
        const [stack, cube] = String(s).split('|')
        const sp: Space = { stack: stack === '-' ? [] : toTokens(stack) }
        if (cube && cube in CARD_BY_ID) sp.cube = cube
        return sp
      })
      const cards: HeldCard[] = (sb.cards ?? []).map(c => { const [id, n] = String(c).split(':'); return { cardId: id, cubesLeft: int(Number(n), 0, 9) } }).filter(c => c.cardId in CARD_BY_ID)
      const p: HarmoniesPlayer = {
        id: k, name: view.seats[k].name, isHost: view.seats[k].host === true, connected: view.seats[k].away !== true, seatIndex: i,
        board, cards, finished: (sb.finished ?? []).filter(c => c in CARD_BY_ID),
      }
      if (view.seats[k].bot) p.bot = 'medium'
      if (sb.spirit && sb.spirit in SPIRIT_BY_ID) p.spiritId = sb.spirit
      players[k] = p
    })
    const turn = view.turn && players[view.turn] ? view.turn : order[0]
    const st: HarmoniesState = {
      gameType: 'harmonies', roomCode: '', phase: view.phase, hostId: '', createdAt: 0, players, seatOrder: order,
      side: b.side, spirits: b.spirits === true, runningScores: b.runningScores === true,
      turn, round: Math.max(0, (view.round ?? 1) - 1),
      supply: b.supply.map(d => (d === '-' ? [] : toTokens(d))), bagCount: int(b.bagCount, 0, 200), bag: [], deck: [],
      row: b.row.map(id => (id in CARD_BY_ID ? id : '')), deckCount: int(b.deckCount, 0, 200),
    }
    const h = b.hand
    if (h && typeof h === 'object') {
      const hand: TurnInProgress = {
        tokens: toTokens(h.tokens), placed: (h.placed ?? []).map(n => int(n + 1, 0, 40) - 1), placedFrom: (h.placedFrom ?? []).map(n => int(n, 0, 2)),
        cubes: [], log: [],
      }
      if (typeof h.spot === 'number') hand.spot = int(h.spot, 0, 4)
      if (h.tookCard && h.tookCard in CARD_BY_ID) hand.tookCard = h.tookCard
      st.hand = hand
    }
    if (b.end && players[b.end.by]) st.endTrigger = { by: b.end.by, why: b.end.why === 'bag' ? 'bag' : 'board' }
    return st
  } catch {
    return null
  }
}
