// The Lord of the Rings: Duel for Middle-earth, as a watcher sees the table (docs/rooms.md, "Watching: real boards"):
// what lies face up at a real table goes in the public view. That is the chapter's layout (a face-up card by its id, a
// face-down card as a back, a taken one as a gap), the face-up Landmarks, how many cards lie in the discard, and each
// side: its coins, its place on the Quest, the cards it played, its Landmarks and Alliance tokens, its units and
// Fortresses on the map. Never a face-down card's id, the discard's contents (it is face down), the Landmark stack, the
// Alliance token stacks, the tokens a player is choosing between, any step still to be chosen, the event log, or a
// player id. Built by value (every id passes a known card, Landmark, token or Region, every number is clamped).
// `decodeLotr` never throws and answers null for anything malformed.
import type { Chapter, LotrPlayer, LotrState, Region, Side, TokenPower } from '../../../types/lotr'
import { CARDS, LANDMARKS, REGIONS, TOKENS, UNITS_EACH } from '../../../data/lotrCards'
import { AGE_SHAPES, coverMap } from '../../../components/duel/shapes'

export const GONE = '-'
export const DOWN = '?'

/** What the view carries. */
export interface LotrBoard {
  chapter: Chapter
  /** one entry per place in the chapter's layout: a face-up card's id, '-' (taken) or '?' (face down) */
  slots: string[]
  /** the face-up Landmarks */
  landmarks: string[]
  /** cards in the discard (face down: its contents are not shown) */
  discard: number
  /** by seat key */
  seats: Record<string, LotrSeatBoard>
}

export interface LotrSeatBoard {
  side: Side
  coins: number
  quest: number
  /** card ids played, in order */
  cards: string[]
  landmarks: string[]
  tokens: TokenPower[]
  /** units on the map, by Region (Regions with none are left out) */
  units: Partial<Record<Region, number>>
  /** the Regions with this side's Fortress */
  forts: Region[]
}

const int = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.trunc(v))) : lo)
const has = (o: object, id: unknown): boolean => typeof id === 'string' && Object.prototype.hasOwnProperty.call(o, id)
const knownCard = (id: unknown): id is string => has(CARDS, id)
const knownLandmark = (id: unknown): id is string => has(LANDMARKS, id)
const knownToken = (id: unknown): id is TokenPower => has(TOKENS, id)
const knownRegion = (r: unknown): r is Region => typeof r === 'string' && (REGIONS as string[]).includes(r)
const isSide = (v: unknown): v is Side => v === 'fellowship' || v === 'sauron'
const isChapter = (v: unknown): v is Chapter => v === 1 || v === 2 || v === 3
const list = <T,>(v: unknown, ok: (x: unknown) => x is T, max: number): T[] => (Array.isArray(v) ? v : []).slice(0, max).filter(ok)
const unique = <T,>(xs: T[]): T[] => [...new Set(xs)]

/** The board of a game in play, or null when the layout isn't one the chapter deals (nothing to draw). */
export function encodeLotr(st: LotrState, key: Record<string, string>): LotrBoard | null {
  if (!isChapter(st.chapter) || !Array.isArray(st.layout) || st.layout.length !== AGE_SHAPES[st.chapter].length) return null
  const slots = st.layout.map(s => {
    if (!s || s.taken === true) return GONE
    return s.faceUp === true && knownCard(s.cardId) ? s.cardId : DOWN
  })
  const board: LotrBoard = {
    chapter: st.chapter, slots,
    landmarks: unique(list(st.landmarksOpen, knownLandmark, 3)),
    discard: Array.isArray(st.discard) ? Math.min(99, st.discard.length) : 0,
    seats: {},
  }
  for (const id of Object.keys(key)) {
    const p: LotrPlayer | undefined = st.players?.[id]
    if (!p || !isSide(p.side)) continue
    const units: Partial<Record<Region, number>> = {}
    const forts: Region[] = []
    for (const r of REGIONS) {
      const n = int(st.units?.[r]?.[id], 0, UNITS_EACH)
      if (n > 0) units[r] = n
      const f = st.fortresses?.[r]
      if (Array.isArray(f) && f.includes(id)) forts.push(r)
    }
    board.seats[key[id]] = {
      side: p.side,
      coins: int(p.coins, 0, 999),
      quest: int(p.quest, 0, 14),
      cards: list(p.cards, knownCard, 70),
      landmarks: unique(list(p.landmarks, knownLandmark, 7)),
      tokens: unique(list(p.tokens, knownToken, 18)),
      units, forts,
    }
  }
  return board
}

export interface LotrWatchSeat extends LotrSeatBoard {
  id: string
  name: string
  host: boolean
  away: boolean
  bot: boolean
}

/** What the watch screen draws. */
export interface LotrWatch {
  chapter: Chapter
  slots: string[]
  landmarks: string[]
  discard: number
  turn: string
  order: string[]
  seats: Record<string, LotrWatchSeat>
}

/** The view back as a table the watch screen can draw. Null when anything is missing or wrong. */
export function decodeLotr(view: {
  board?: unknown; order: string[]; seats: Record<string, { name: string; host?: true; away?: true; bot?: true }>; turn?: string; phase: string
}): LotrWatch | null {
  try {
    const b = view.board as LotrBoard | undefined
    if (!b || typeof b !== 'object' || view.phase !== 'playing') return null
    if (!isChapter(b.chapter) || !Array.isArray(b.slots) || b.slots.length !== AGE_SHAPES[b.chapter].length || !b.seats || typeof b.seats !== 'object') return null
    const order = view.order.filter(k => view.seats[k] && b.seats[k])
    if (order.length !== 2 || order.length !== view.order.length) return null
    if (!view.turn || !order.includes(view.turn)) return null
    const slots = b.slots.map(s => (s === GONE || s === DOWN ? s : knownCard(s) ? s : DOWN))
    const seats: Record<string, LotrWatchSeat> = {}
    for (const k of order) {
      const s = b.seats[k]
      if (!s || typeof s !== 'object' || !isSide(s.side)) return null
      const v = view.seats[k]
      const units: Partial<Record<Region, number>> = {}
      const raw = s.units && typeof s.units === 'object' ? s.units : {}
      for (const r of REGIONS) {
        const n = int((raw as Record<string, unknown>)[r], 0, UNITS_EACH)
        if (n > 0) units[r] = n
      }
      seats[k] = {
        id: k, name: String(v.name ?? ''), host: v.host === true, away: v.away === true, bot: v.bot === true,
        side: s.side, coins: int(s.coins, 0, 999), quest: int(s.quest, 0, 14),
        cards: list(s.cards, knownCard, 70),
        landmarks: unique(list(s.landmarks, knownLandmark, 7)),
        tokens: unique(list(s.tokens, knownToken, 18)),
        units, forts: unique(list(s.forts, knownRegion, 7)),
      }
    }
    if (seats[order[0]].side === seats[order[1]].side) return null
    return {
      chapter: b.chapter, slots, landmarks: unique(list(b.landmarks, knownLandmark, 3)), discard: int(b.discard, 0, 99),
      turn: view.turn, order, seats,
    }
  } catch {
    return null
  }
}

/**
 * The table as a rules state, so the game's own pieces (the bars, the braziers, the layout, prices, the map) can be
 * drawn for a watcher. Players are keyed by seat key; a face-down place has a blank card id; the stacks and the discard
 * are empty. Nothing here is real hidden information.
 */
export function lotrStateOf(w: LotrWatch): LotrState {
  const cover = coverMap(w.chapter)
  const players: Record<string, LotrPlayer> = {}
  const units = Object.fromEntries(REGIONS.map(r => [r, {}])) as LotrState['units']
  const fortresses = Object.fromEntries(REGIONS.map(r => [r, []])) as unknown as LotrState['fortresses']
  for (const k of w.order) {
    const s = w.seats[k]
    players[k] = {
      id: k, name: s.name, isHost: s.host, connected: !s.away, side: s.side, coins: s.coins, quest: s.quest,
      cards: [...s.cards], landmarks: [...s.landmarks], tokens: [...s.tokens],
    }
    for (const r of REGIONS) {
      const n = s.units[r]
      if (n) units[r][k] = n
    }
    for (const r of s.forts) fortresses[r].push(k)
  }
  return {
    gameType: 'lotr', roomCode: '', phase: 'playing', hostId: '', createdAt: 0, players, hostSide: 'random',
    seatOrder: [...w.order], turn: w.turn, chapter: w.chapter,
    layout: w.slots.map((c, i) => ({
      cardId: knownCard(c) ? c : '', row: AGE_SHAPES[w.chapter][i].row, x: AGE_SHAPES[w.chapter][i].x,
      faceUp: knownCard(c), taken: c === GONE, coveredBy: cover[i],
    })),
    discard: [], landmarksOpen: [...w.landmarks], landmarkStack: [],
    tokenStacks: { elves: [], ents: [], hobbits: [], humans: [], dwarves: [], wizards: [] },
    units, fortresses, steps: [], events: [], seq: 0,
  }
}
