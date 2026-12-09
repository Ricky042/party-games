import { wlbSvReigns } from '../../dc/wol'
// The DC Deck-Building Game, as a watcher sees the table (docs/spectate-leaderboards-plan.md, step 6): what lies face up
// at a real table goes in the public view. That is the Line-Up, the Super-Villain on top once it is turned over, the
// size of each stack, and for each seat its hero, its Locations, how many cards are in the hand, deck and discard pile,
// and the cards played this turn. Never a hand's or a pile's contents or order, the prompts, the queue, the seed, the
// heroes still being chosen, or what lies under a hero. Built by value (every string passes a known card or hero id,
// every number is clamped), so a field added to the room later cannot ride along. Instance numbers (`kick#3`) are
// dropped: a watcher draws cards by id. `decodeDc` never throws and answers null for anything malformed.
import type { DcState } from '../../../types/dc'
import { dcCard, dcHero } from '../../../data/dcCards'
import { superVillainCost } from '../../dc/core'
import { wolSvExtra } from '../../dc/wol'
import { wlbOn } from '../../dc/wolPatch'
import { PASSIVES, wolPassive } from '../../dc/wolPassives'

/** What the view carries. Lists that can be empty are left out (Firebase drops them) and rebuilt on decode. */
export interface DcBoard {
  jld?: true
  bn?: true
  wol?: true
  /** Blackest Night with the base set as printed, not revised */
  printed?: true
  /** card ids, or '-' for an empty place (Surges can make more than five) */
  lineUp: string[]
  /** the top Super-Villain, once it is face up */
  sv?: string
  /** War of Light: its price to the player whose turn it is (the surcharge makes it differ from the printed one) */
  svCost?: number
  /** War of Light: the surcharge in that price (a discount can hide it in the price) */
  svExtra?: number
  /** War of Light Balanced: its Super-Villains are kept in the Battery (no weapon), and the turns of his Reign */
  balanced?: true
  svReigns?: number
  /** War of Light: the Super-Villains taken as weapons, by card id (there is one copy of each) */
  weapons?: string[]
  /** War of Light: the top Super-Villain's passive, with what it counts (the hoard's size, the damage by seat, the cards fed) */
  passive?: { id: string; hoard?: number; damage?: [string, number][]; fed?: number; clock?: number; possessed?: string; dark?: string[] }
  svLeft: number
  kicks: number
  weaknesses: number
  mainDeck: number
  /** Justice League Dark: the Transformation Zone's size */
  zone?: number
  /** the Power the player whose turn it is has left */
  power?: number
  /** by seat key */
  seats: Record<string, DcSeatBoard>
}

export interface DcSeatBoard {
  hero?: string
  hero2?: string
  /** the hero is turned face down (Captain Cold) */
  down?: true
  hand: number
  deck: number
  discard: number
  /** Locations and other cards that stay in play, by card id */
  locations?: string[]
  /** the cards played this turn (the seat whose turn it is), by card id */
  played?: string[]
  /** Justice League Dark: the score pile's size */
  sealed?: number
  /** Blackest Night, War of Light: the Crypt's size */
  crypt?: number
  /** War of Light: VP from a Super-Villain's passive */
  passVp?: number
  /** the seat was voted out */
  out?: true
}

const MAX_LINE = 12
const int = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.trunc(v))) : lo)
const size = (v: unknown, hi = 200): number => (Array.isArray(v) ? Math.min(hi, v.length) : 0)
const knownCard = (id: unknown): boolean => { try { dcCard(String(id)); return true } catch { return false } }
const knownHero = (id: unknown): boolean => { try { dcHero(String(id)); return true } catch { return false } }
/** An instance (`kick#3`) as a known card id, or '' */
const cardId = (v: unknown): string => {
  if (typeof v !== 'string') return ''
  const id = v.split('#')[0]
  return knownCard(id) ? id : ''
}
const heroId = (v: unknown): string => (typeof v === 'string' && knownHero(v) ? v : '')
const ids = (list: unknown, max: number): string[] => (Array.isArray(list) ? list : []).slice(0, max).map(cardId).filter(Boolean)

export function encodeDc(st: DcState, key: Record<string, string>): DcBoard {
  const top = st.svFaceUp === true ? cardId((st.superVillains ?? [])[0]) : ''
  const board: DcBoard = {
    // Lantern Ages: the structure's uncovered cards only (the watch page shows them as the Line-Up's rows)
    lineUp: (Array.isArray(st.lineUp) ? st.lineUp : []).filter(c => !st.wlAges || !!c).slice(0, MAX_LINE).map(c => cardId(c) || '-'),
    svLeft: size(st.superVillains, 50),
    kicks: size(st.kicks), weaknesses: size(st.weaknesses), mainDeck: size(st.mainDeck, 400),
    seats: {},
  }
  if (st.set === 'jld') board.jld = true
  if (st.bn === true) board.bn = true
  if (st.wol === true) board.wol = true
  if (st.bnPrinted === true) board.printed = true
  if (top) board.sv = top
  if (top && st.wol === true && st.turn && key[st.turn.pid]) {
    const cost = superVillainCost(st)
    if (cost !== null) board.svCost = int(cost, 0, 99)
    const extra = wolSvExtra(st, st.turn.pid).n
    if (extra) board.svExtra = int(extra, 0, 99)
    if (wlbOn(st)) { board.balanced = true; const m = wlbSvReigns(st); if (m) board.svReigns = int(m, 0, 99) }
  }
  const pv = st.wol === true ? wolPassive(st) : undefined
  if (pv) {
    const passive: NonNullable<DcBoard['passive']> = { id: pv }
    const hoard = size(st.wlHoard, 100)
    if (hoard) passive.hoard = hoard
    const damage = Object.entries(st.wlDamage ?? {}).filter(([id, n]) => key[id] && typeof n === 'number' && n > 0).map(([id, n]): [string, number] => [key[id], int(n, 0, 99)])
    if (damage.length) passive.damage = damage
    if (st.wlFed) passive.fed = int(st.wlFed, 0, 99)
    // Krona's clock; Parallax's possessed seat (until its first card is played)
    if (st.wlClock) passive.clock = int(st.wlClock, 0, 99)
    if (st.turn?.wlRedirect && key[st.turn.pid]) passive.possessed = key[st.turn.pid]
    // Relic: the colours gone dark
    if (st.wlDark?.length) passive.dark = st.wlDark.slice(0, 8).map(c => String(c).slice(0, 12))
    board.passive = passive
  }
  if (st.wol === true) { const weapons = ids(st.wlWeapons, 20); if (weapons.length) board.weapons = weapons }
  const zone = size(st.transformZone, 100)
  if (zone) board.zone = zone
  if (st.turn && key[st.turn.pid]) board.power = int(st.turn.power, 0, 99)
  const kicked = Array.isArray(st.kicked) ? st.kicked : []
  for (const id of Object.keys(key)) {
    const p = st.players[id]
    if (!p) continue
    const seat: DcSeatBoard = { hand: size(p.hand), deck: size(p.deck), discard: size(p.discard) }
    if (heroId(p.hero)) seat.hero = p.hero
    if (heroId(p.hero2)) seat.hero2 = p.hero2
    if (p.heroDown === true) seat.down = true
    const locations = ids(p.locations, 20)
    if (locations.length) seat.locations = locations
    if (st.turn?.pid === id) {
      // every card played this turn, borrowed ones too (Emerald Knight, a foe's card, Houdini Key's Location), face up
      const all = ids(st.turn.playedIds, 40)
      const played = all.length ? all : ids(st.turn.played, 40)
      for (const b of Array.isArray(st.turn.borrowed) ? st.turn.borrowed : []) {
        const c = cardId(b?.inst)
        if (c && !played.includes(c) && played.length < 40) played.push(c)
      }
      if (played.length) seat.played = played
    }
    if (st.set === 'jld') { const n = size(p.scorePile, 100); if (n) seat.sealed = n }
    if (st.bn === true || st.wol === true) { const n = size(p.crypt, 200); if (n) seat.crypt = n }
    if (st.wol === true && p.wlPassVp) seat.passVp = int(p.wlPassVp, 0, 99)
    if (kicked.includes(id)) seat.out = true
    board.seats[key[id]] = seat
  }
  return board
}

/** One seat, decoded. */
export interface DcWatchSeat {
  id: string
  name: string
  host: boolean
  away: boolean
  bot: boolean
  hero?: string
  hero2?: string
  heroDown: boolean
  hand: number
  deck: number
  discard: number
  locations: string[]
  played: string[]
  sealed?: number
  crypt?: number
  passVp?: number
  out: boolean
}

/** What the watch screen draws. */
export interface DcWatch {
  jld: boolean
  bn: boolean
  wol: boolean
  printed: boolean
  lineUp: string[]
  sv?: string
  svCost?: number
  svExtra: number
  /** Balanced: no weapons, and the turns of his Reign */
  balanced: boolean
  svReigns: number
  weapons: string[]
  passive?: { id: string; hoard: number; damage: [string, number][]; fed: number; clock?: number; possessed?: string; dark?: string[] }
  svLeft: number
  kicks: number
  weaknesses: number
  mainDeck: number
  zone: number
  power: number
  turn: string
  round: number
  order: string[]
  seats: Record<string, DcWatchSeat>
}

const idList = (list: unknown, max: number): string[] => (Array.isArray(list) ? list : []).slice(0, max).map(x => (typeof x === 'string' && knownCard(x) ? x : '')).filter(Boolean)

/** The view back as a table the watch screen can draw. Null when anything is missing or wrong. */
export function decodeDc(view: {
  board?: unknown; order: string[]; seats: Record<string, { name: string; host?: true; away?: true; bot?: true }>; turn?: string; phase: string; round?: number
}): DcWatch | null {
  try {
    const b = view.board as DcBoard | undefined
    if (!b || typeof b !== 'object' || view.phase !== 'playing') return null
    if (!Array.isArray(b.lineUp) || b.lineUp.length === 0 || b.lineUp.length > MAX_LINE || !b.seats || typeof b.seats !== 'object') return null
    const order = view.order.filter(k => view.seats[k] && b.seats[k])
    if (order.length === 0 || order.length !== view.order.length) return null
    if (!view.turn || !order.includes(view.turn)) return null
    const seats: Record<string, DcWatchSeat> = {}
    for (const k of order) {
      const s = b.seats[k]
      if (!s || typeof s !== 'object') return null
      const v = view.seats[k]
      const seat: DcWatchSeat = {
        id: k, name: String(v.name ?? ''), host: v.host === true, away: v.away === true, bot: v.bot === true,
        heroDown: s.down === true, hand: int(s.hand, 0, 200), deck: int(s.deck, 0, 200), discard: int(s.discard, 0, 200),
        locations: idList(s.locations, 20), played: idList(s.played, 40), out: s.out === true,
      }
      if (typeof s.hero === 'string' && knownHero(s.hero)) seat.hero = s.hero
      if (typeof s.hero2 === 'string' && knownHero(s.hero2)) seat.hero2 = s.hero2
      if (typeof s.sealed === 'number') seat.sealed = int(s.sealed, 0, 100)
      if (typeof s.crypt === 'number') seat.crypt = int(s.crypt, 0, 200)
      if (typeof s.passVp === 'number' && s.passVp > 0) seat.passVp = int(s.passVp, 0, 99)
      seats[k] = seat
    }
    const w: DcWatch = {
      jld: b.jld === true, bn: b.bn === true, wol: b.wol === true, printed: b.printed === true,
      lineUp: b.lineUp.map(c => (typeof c === 'string' && knownCard(c) ? c : '')),
      svLeft: int(b.svLeft, 0, 50), kicks: int(b.kicks, 0, 200), weaknesses: int(b.weaknesses, 0, 200), mainDeck: int(b.mainDeck, 0, 400),
      zone: int(b.zone, 0, 100), power: int(b.power, 0, 99), turn: view.turn, round: Math.max(1, int(view.round, 0, 999)), order, seats,
      svExtra: int(b.svExtra, 0, 99), balanced: b.balanced === true, svReigns: int(b.svReigns, 0, 99), weapons: idList(b.weapons, 20),
    }
    if (typeof b.sv === 'string' && knownCard(b.sv)) w.sv = b.sv
    if (typeof b.svCost === 'number') w.svCost = int(b.svCost, 0, 99)
    const pv = b.passive
    if (pv && typeof pv === 'object' && typeof pv.id === 'string' && Object.prototype.hasOwnProperty.call(PASSIVES, pv.id)) {
      const damage = (Array.isArray(pv.damage) ? pv.damage : []).filter((d): d is [string, number] => Array.isArray(d) && typeof d[0] === 'string' && order.includes(d[0]) && typeof d[1] === 'number').slice(0, 8).map((d): [string, number] => [d[0], int(d[1], 0, 99)])
      w.passive = { id: pv.id, hoard: int(pv.hoard, 0, 100), damage, fed: int(pv.fed, 0, 99), ...(pv.clock ? { clock: int(pv.clock, 0, 99) } : {}), ...(typeof pv.possessed === 'string' && order.includes(pv.possessed) ? { possessed: pv.possessed } : {}),
        ...(Array.isArray(pv.dark) && pv.dark.length ? { dark: pv.dark.filter((c): c is string => typeof c === 'string').slice(0, 8).map((c: string) => c.slice(0, 12)) } : {}) }
    }
    return w
  } catch {
    return null
  }
}
