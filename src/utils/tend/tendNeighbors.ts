// Tend: neighbor cards. Pure moves on the room (state in, next state or null out), like tendLogic.ts.
//
// Each player holds up to two neighbor cards, one beside each track (hand[0] left, hand[1] right). Giving a card away
// (when you would gain a good it shows) crosses `bonus` boxes of that track at once and puts 'cardId@round' in your own
// `gifted[side]`. The neighbor on that side redeems it in a later round's neighbor phase: they read your `gifted` and
// record what they took in their own `taken`, so every phone still writes only its own paths. After giving, you draw 2
// replacements in the next neighbor phase and keep 1. (Rulebook p. 14, 21.)
import { NEIGHBOR_CARDS } from '../../data/tend/neighbors'
import type { TendNeighborCard } from '../../types/tendData'
import type { TendPlayer, TendState } from '../../types/tend'
import { FINAL_NEIGHBOR_ROUND, discardNeighbor, drawNeighborPair, drawNeighborCards } from './tendRound'
import { giftNeighbor } from './tendSheet'

export type NeighborSide = 'left' | 'right'
export const SIDE_INDEX: Record<NeighborSide, 0 | 1> = { left: 0, right: 1 }
export const NEIGHBOR_CARD_BY_ID: Record<string, TendNeighborCard> = Object.fromEntries(NEIGHBOR_CARDS.map((c) => [c.id, c]))

type Rng = () => number
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export const giftSerial = (card: string, round: number) => `${card}@${round}`
export const serialCard = (serial: string) => serial.split('@')[0]
const serialRound = (serial: string) => Number(serial.split('@')[1] ?? 0)

/** The seat to a player's left (the one before) or right (the one after); null when playing alone. */
export function neighborOf(st: TendState, pid: string, side: NeighborSide): string | null {
  const seats = st.seatOrder
  const i = seats.indexOf(pid)
  if (i < 0 || seats.length < 2) return null
  return seats[(i + (side === 'left' ? seats.length - 1 : 1)) % seats.length]
}

export interface PendingGift { side: NeighborSide; serial: string; card: string; from: string }

/** Cards neighbors have given this player that they have not redeemed yet (given in an earlier round than now). */
export function pendingGifts(st: TendState, pid: string): PendingGift[] {
  const me = st.players[pid]
  if (!me || !st.table) return []
  const out: PendingGift[] = []
  for (const side of ['left', 'right'] as const) {
    const from = neighborOf(st, pid, side)
    if (!from) continue
    // My left neighbor gave it to *their* right; my right neighbor gave it to their left.
    const serial = st.players[from]?.gifted[side === 'left' ? 1 : 0] ?? ''
    if (serial && serial !== me.taken[SIDE_INDEX[side]] && serialRound(serial) < st.table.round) {
      out.push({ side, serial, card: serialCard(serial), from })
    }
  }
  return out
}

/** Which empty place a player still has to fill with a new card (0 = left, 1 = right), or -1. */
export const emptyPlace = (p: TendPlayer) => p.hand.findIndex((c) => !c)

/** Does this player still have neighbor-phase work to do this round (round 13 has only the claiming). */
export function neighborPhaseOpen(st: TendState, pid: string): boolean {
  const p = st.players[pid]
  return !!st.table && !!p && st.phase === 'playing' && p.nbRound < st.table.round
}

function mine(st: TendState, pid: string): TendPlayer | null {
  const p = st.players[pid]
  return st.phase === 'playing' && st.table && p ? p : null
}

/**
 * Give the card beside a track to that neighbor: cross its bonus in boxes of the track, and say which goods were
 * printed there (the caller adds them to the tray). Any time from the neighbor phase on, until the round is finished.
 */
export function giftCard(st: TendState, pid: string, side: NeighborSide): { state: TendState; goods: string[] } | null {
  const p = mine(st, pid)
  const idx = SIDE_INDEX[side]
  const card = p && NEIGHBOR_CARD_BY_ID[p.hand[idx]]
  if (!p || !card || !st.table || p.offer.length) return null
  const r = giftNeighbor(p.sheet, side, card.bonus)
  const next = clone(st)
  const q = next.players[pid]
  q.sheet = r.sheet
  q.tray = [...q.tray, ...r.goods]
  q.hand[idx] = ''
  q.gifted[idx] = giftSerial(card.id, st.table.round)
  return { state: next, goods: r.goods }
}

/** Redeem every pending gift: one chosen good per card (either side of an "or" card), and the cards are discarded. */
export function claimGifts(st: TendState, pid: string, choices: Partial<Record<NeighborSide, string>>): { state: TendState; goods: string[] } | null {
  const p = mine(st, pid)
  if (!p || !st.table || !neighborPhaseOpen(st, pid)) return null
  const pending = pendingGifts(st, pid)
  const goods: string[] = []
  const next = clone(st)
  for (const g of pending) {
    const card = NEIGHBOR_CARD_BY_ID[g.card]
    const pick = choices[g.side] ?? card?.items[0]
    if (!card || !pick || !card.items.includes(pick)) return null
    goods.push(pick)
    next.players[pid].taken[SIDE_INDEX[g.side]] = g.serial
    next.players[pid].tray = [...next.players[pid].tray, pick]
    next.table = discardNeighbor(next.table!, [g.card])
  }
  return { state: next, goods }
}

/** Draw two cards for the first empty place; the player keeps one of them (`pickOffer`). */
export function drawOffer(st: TendState, pid: string, rand: Rng = Math.random): TendState | null {
  const p = mine(st, pid)
  if (!p || !st.table || !neighborPhaseOpen(st, pid) || st.table.round >= FINAL_NEIGHBOR_ROUND || p.offer.length || emptyPlace(p) < 0) return null
  const d = drawNeighborPair(st.table, rand)
  if (!d.pair.length) return null
  const next = clone(st)
  next.table = d.game
  next.players[pid].offer = d.pair
  return next
}

/** Keep one of the two drawn cards beside the empty track; the other is discarded. */
export function pickOffer(st: TendState, pid: string, card: string): TendState | null {
  const p = mine(st, pid)
  if (!p || !st.table || !p.offer.includes(card) || emptyPlace(p) < 0) return null
  const next = clone(st)
  const q = next.players[pid]
  q.hand[emptyPlace(p)] = card
  const rest = [...q.offer]
  rest.splice(rest.indexOf(card), 1)
  next.table = discardNeighbor(st.table, rest)
  q.offer = []
  return next
}

/** Discard a card you don't want and draw one replacement (no choice), before you finish the neighbor phase. */
export function swapCard(st: TendState, pid: string, side: NeighborSide, rand: Rng = Math.random): TendState | null {
  const p = mine(st, pid)
  const idx = SIDE_INDEX[side]
  if (!p || !st.table || !neighborPhaseOpen(st, pid) || st.table.round >= FINAL_NEIGHBOR_ROUND || p.offer.length || !p.hand[idx]) return null
  const d = drawNeighborCards(discardNeighbor(st.table, [p.hand[idx]]), 1, rand)
  if (!d.cards.length) return null
  const next = clone(st)
  next.table = d.game
  next.players[pid].hand[idx] = d.cards[0]
  return next
}

/** Neighbor phase done: gifts redeemed and both places filled (round 13 has no refills). Round 13 also ends the player's round. */
export function finishNeighbor(st: TendState, pid: string): TendState | null {
  const p = mine(st, pid)
  if (!p || !st.table || !neighborPhaseOpen(st, pid) || pendingGifts(st, pid).length || p.offer.length) return null
  const final = st.table.round >= FINAL_NEIGHBOR_ROUND
  if (!final && emptyPlace(p) >= 0 && st.table.neighborDeck.length + st.table.neighborDiscard.length > 0) return null
  const next = clone(st)
  next.players[pid].nbRound = st.table.round
  if (final) { next.players[pid].doneRound = st.table.round; Object.assign(next.players[pid], { tray: [], work: null, free: [] }) }
  return next
}
