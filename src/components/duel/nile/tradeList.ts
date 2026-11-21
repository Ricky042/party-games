// 7 Wonders Duel, Nile: what a city's production means for trade. The prices come from the game's own `tradePrice`
// (base 2, plus 1 for each of that resource the seller's brown and grey cards make, or 1 with a matching trading post).
import type { DuelState, Resource } from '../../../types/duel'
import { opponentOf, productionOf, tradePrice } from '../../../utils/duelLogic'

export const TRADE_RESOURCES: Resource[] = ['wood', 'stone', 'clay', 'glass', 'papyrus']

export interface TradeList {
  /** what the OTHER player pays the bank for one of each resource, because of this city's production */
  prices: Record<Resource, number>
  /** what this city's owner pays for one of each resource (1 where a trading post fixes it) */
  ownPrices: Record<Resource, number>
  /** the resources this city's owner buys at a fixed 1 (yellow trading posts) */
  fixed: Resource[]
}

/** The trade facts of `ownerId`'s city. Returns null when the game has no second player yet. */
export function tradeList(st: DuelState, ownerId: string): TradeList | null {
  const other = opponentOf(st, ownerId)
  if (!st.players[ownerId] || !other || !st.players[other]) return null
  const prices = {} as Record<Resource, number>, ownPrices = {} as Record<Resource, number>
  for (const r of TRADE_RESOURCES) { prices[r] = tradePrice(st, other, r); ownPrices[r] = tradePrice(st, ownerId, r) }
  const fixed = TRADE_RESOURCES.filter(r => productionOf(st.players[ownerId]).trade.includes(r))
  return { prices, ownPrices, fixed }
}
