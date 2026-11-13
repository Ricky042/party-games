// 7 Wonders Duel, as a watcher sees the table (docs/rooms.md, "Watching: real boards"): what lies face up at a real
// table goes in the public view. That is the Age's structure (a card that is face up and still there by its id, a
// face-down card as a back, a taken one as a gap), each city (the cards built, the Wonders and whether each is built,
// the progress tokens held), the coins, the conflict pawn and the military tokens, the progress tokens on the board,
// and how many cards lie on the discard pile. Never a face-down card's id (a Guild's back is told from the others, as
// on the table), the card tucked under a built Wonder, the tokens and Wonders left in the box, the Wonders still to
// draft, the discard pile's contents, Agora's conspiracies or Pantheon's hidden pieces, or a player id. Built by value
// (every id passes a known card, Wonder or token id, every number is clamped). The structure's shape comes from the
// Age, so the view carries one entry per place and no positions. `decodeDuel` never throws and answers null for
// anything malformed.
import type { Age, DuelPlayer, DuelState } from '../../../types/duel'
import { CARDS, PROGRESS, WONDERS } from '../../../data/duelCards'
import { AGE_SHAPES, coverMap } from '../../../components/duel/shapes'

export const GONE = '-'
export const DOWN = '?'
export const GUILD = '!'

/** What the view carries. */
export interface DuelBoard {
  age: Age
  /** one entry per place in the Age's structure: a face-up card's id, '-' (taken), '?' (face down) or '!' (a Guild's back) */
  slots: string[]
  pawn: number
  tokens: { at: number; coins: 2 | 5 }[]
  /** the progress tokens on the board */
  progress: string[]
  /** cards on the discard pile (its contents are not shown) */
  discard: number
  /** by seat key */
  seats: Record<string, DuelSeatBoard>
}

export interface DuelSeatBoard {
  coins: number
  /** card ids built, in order */
  city: string[]
  /** each Wonder: its id; `built` when a card is tucked under it (which card is not carried); `out` when it was left out */
  wonders: { id: string; built?: true; out?: true }[]
  progress: string[]
}

const int = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.trunc(v))) : lo)
const has = (o: object, id: unknown): boolean => typeof id === 'string' && Object.prototype.hasOwnProperty.call(o, id)
const knownCard = (id: unknown): id is string => has(CARDS, id)
const knownWonder = (id: unknown): id is string => has(WONDERS, id)
const knownToken = (id: unknown): id is string => has(PROGRESS, id)
const list = <T,>(v: unknown, ok: (x: unknown) => x is T, max: number): T[] => (Array.isArray(v) ? v : []).slice(0, max).filter(ok)
const isAge = (v: unknown): v is Age => v === 1 || v === 2 || v === 3
const coinsOf = (v: unknown): 2 | 5 => (v === 5 ? 5 : 2)

/** The board of a game in play, or null when the structure isn't one the Age deals (nothing to draw). */
export function encodeDuel(st: DuelState, key: Record<string, string>): DuelBoard | null {
  if (!isAge(st.age) || !Array.isArray(st.structure) || st.structure.length !== AGE_SHAPES[st.age].length) return null
  const slots = st.structure.map(s => {
    if (!s || s.taken === true) return GONE
    if (s.faceUp === true) return knownCard(s.cardId) ? s.cardId : DOWN
    return knownCard(s.cardId) && CARDS[s.cardId].colour === 'purple' ? GUILD : DOWN
  })
  const board: DuelBoard = {
    age: st.age, slots,
    pawn: int(st.pawn, -9, 9),
    tokens: (Array.isArray(st.militaryTokens) ? st.militaryTokens : []).slice(0, 8).map(t => ({ at: int(t?.at, -9, 9), coins: coinsOf(t?.coins) })),
    progress: list(st.progressOnBoard, knownToken, 10),
    discard: Array.isArray(st.discard) ? Math.min(100, st.discard.length) : 0,
    seats: {},
  }
  for (const id of Object.keys(key)) {
    const p: DuelPlayer | undefined = st.players[id]
    if (!p) continue
    board.seats[key[id]] = {
      coins: int(p.coins, 0, 999),
      city: list(p.city, knownCard, 60),
      wonders: (Array.isArray(p.wonders) ? p.wonders : []).slice(0, 4).filter(w => w && knownWonder(w.wonderId)).map(w => ({
        id: w.wonderId, ...(w.builtWith ? { built: true as const } : {}), ...(w.out ? { out: true as const } : {}),
      })),
      progress: list(p.progress, knownToken, 10),
    }
  }
  return board
}

export interface DuelWatchSeat {
  id: string
  name: string
  host: boolean
  away: boolean
  bot: boolean
  coins: number
  city: string[]
  wonders: { id: string; built: boolean; out: boolean }[]
  progress: string[]
}

/** What the watch screen draws. */
export interface DuelWatch {
  age: Age
  slots: string[]
  pawn: number
  tokens: { at: number; coins: 2 | 5 }[]
  progress: string[]
  discard: number
  turn: string
  round: number
  order: string[]
  seats: Record<string, DuelWatchSeat>
}

/** The view back as a table the watch screen can draw. Null when anything is missing or wrong. */
export function decodeDuel(view: {
  board?: unknown; order: string[]; seats: Record<string, { name: string; host?: true; away?: true; bot?: true }>; turn?: string; phase: string; round?: number
}): DuelWatch | null {
  try {
    const b = view.board as DuelBoard | undefined
    if (!b || typeof b !== 'object' || view.phase !== 'playing') return null
    if (!isAge(b.age) || !Array.isArray(b.slots) || b.slots.length !== AGE_SHAPES[b.age].length || !b.seats || typeof b.seats !== 'object') return null
    const order = view.order.filter(k => view.seats[k] && b.seats[k])
    if (order.length !== 2 || order.length !== view.order.length) return null
    if (!view.turn || !order.includes(view.turn)) return null
    const slots = b.slots.map(s => (s === GONE || s === DOWN || s === GUILD ? s : knownCard(s) ? s : DOWN))
    const seats: Record<string, DuelWatchSeat> = {}
    for (const k of order) {
      const s = b.seats[k]
      if (!s || typeof s !== 'object') return null
      const v = view.seats[k]
      seats[k] = {
        id: k, name: String(v.name ?? ''), host: v.host === true, away: v.away === true, bot: v.bot === true,
        coins: int(s.coins, 0, 999),
        city: list(s.city, knownCard, 60),
        wonders: (Array.isArray(s.wonders) ? s.wonders : []).slice(0, 4)
          .filter(w => w && typeof w === 'object' && knownWonder(w.id)).map(w => ({ id: w.id, built: w.built === true, out: w.out === true })),
        progress: list(s.progress, knownToken, 10),
      }
    }
    return {
      age: b.age, slots, pawn: int(b.pawn, -9, 9),
      tokens: (Array.isArray(b.tokens) ? b.tokens : []).slice(0, 8).filter(t => t && typeof t === 'object').map(t => ({ at: int(t.at, -9, 9), coins: coinsOf(t.coins) })),
      progress: list(b.progress, knownToken, 10), discard: int(b.discard, 0, 100),
      turn: view.turn, round: Math.max(1, int(view.round, 0, 3)), order, seats,
    }
  } catch {
    return null
  }
}

/**
 * The table as a rules state, so the game's own summaries (production, science, shields, points) can be drawn for a
 * watcher. A face-down place has a blank card id and a built Wonder a placeholder under it; nothing here is real
 * hidden information. The base game's counts only: Agora's and Pantheon's pieces aren't in the view.
 */
export function duelStateOf(w: DuelWatch): DuelState {
  const cover = coverMap(w.age)
  const players: Record<string, DuelPlayer> = {}
  for (const k of w.order) {
    const s = w.seats[k]
    players[k] = {
      id: k, name: s.name, isHost: s.host, connected: !s.away, coins: s.coins, city: [...s.city], progress: [...s.progress],
      wonders: s.wonders.map(x => ({ wonderId: x.id, ...(x.built ? { builtWith: '?' } : {}), ...(x.out ? { out: true as const } : {}) })),
    }
  }
  return {
    gameType: 'duel', roomCode: '', phase: 'playing', hostId: '', createdAt: 0, players,
    expansions: { pantheon: false, agora: false }, draftStarts: 'random', age: w.age,
    seatOrder: [w.order[0], w.order[1]], turn: w.turn,
    structure: w.slots.map((c, i) => ({
      cardId: knownCard(c) ? c : '', row: AGE_SHAPES[w.age][i].row, x: AGE_SHAPES[w.age][i].x,
      faceUp: knownCard(c), taken: c === GONE, coveredBy: cover[i],
    })),
    discard: [], pawn: w.pawn, militaryTokens: w.tokens, progressOnBoard: w.progress,
  }
}
