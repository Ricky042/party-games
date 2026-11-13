// Wingspan Pocket: what a Pokémon costs to catch and which payments cover it. Pure.
//
//   - green Abilities first: "ignore 1 [food]" takes one of that food off the cost (only if the cost has it);
//     "use [food] as any" lets a card showing that food pay for any food
//   - each food card pays one food it shows (a two-food card pays as either, never both), or any "any food" icon
//   - 2 food cards of any kind stand in for 1 food you lack (never for an egg)
//   - eggs come from Day Care or any of your Pokémon
//   - every card handed over pays for something (one icon alone, or half of a pair): at most 2 cards an icon
import type { WingspanFood } from '../../data/wingspanCards'
import { WINGSPAN_FOODS } from '../../data/wingspanCards'
import type { WingspanPlayer } from '../../types/wingspan'
import { birdOf, foodsOf } from './cards'

/** The green Abilities working for a player this turn. */
export interface GreenSet {
  ignore: WingspanFood[]
  useAsAny: WingspanFood[]
  powersAny: WingspanFood[]
}

export const NO_GREENS: GreenSet = { ignore: [], useAsAny: [], powersAny: [] }

export interface EffectiveCost {
  /** one entry per food icon to pay: a food, or 'any' */
  slots: (WingspanFood | 'any')[]
  egg: number
}

/** The cost of a Pokémon once the green Abilities are applied. */
export function effectiveCost(cardId: string, greens: GreenSet = NO_GREENS): EffectiveCost {
  const cost = birdOf(cardId).cost
  const counts: Record<string, number> = {}
  for (const f of WINGSPAN_FOODS) counts[f] = cost[f] ?? 0
  for (const f of greens.ignore) if (counts[f] > 0) counts[f]--
  const slots: (WingspanFood | 'any')[] = []
  for (const f of WINGSPAN_FOODS) for (let i = 0; i < counts[f]; i++) slots.push(f)
  for (let i = 0; i < (cost.any ?? 0); i++) slots.push('any')
  return { slots, egg: cost.egg ?? 0 }
}

/** What a payment hands over: food cards by their place in the Bag, and an egg from each source named
 *  (-1 = Day Care, otherwise the Pokémon's place in the Party; the same source may appear more than once). */
export interface Payment {
  food: number[]
  eggs: number[]
}

/** Can this food card pay this food icon on its own? */
export function cardPays(cardId: string, slot: WingspanFood | 'any', greens: GreenSet = NO_GREENS): boolean {
  if (slot === 'any') return true
  const foods = foodsOf(cardId)
  return foods.includes(slot) || foods.some(f => greens.useAsAny.includes(f))
}

/** The largest number of icons the cards can each pay on their own, one card per icon. */
function maxMatching(cards: string[], slots: (WingspanFood | 'any')[], greens: GreenSet): number {
  const slotOf: number[] = Array(slots.length).fill(-1)
  const tryCard = (c: number, seen: boolean[]): boolean => {
    for (let s = 0; s < slots.length; s++) {
      if (seen[s] || !cardPays(cards[c], slots[s], greens)) continue
      seen[s] = true
      if (slotOf[s] < 0 || tryCard(slotOf[s], seen)) { slotOf[s] = c; return true }
    }
    return false
  }
  let n = 0
  for (let c = 0; c < cards.length; c++) if (tryCard(c, Array(slots.length).fill(false))) n++
  return n
}

/** Do exactly these food cards pay exactly these icons? Some icons each take one matching card, the rest two cards
 *  of any kind each: with n cards for m icons, 2m − n of them must be paid one card each. */
export function foodCovers(cards: string[], slots: (WingspanFood | 'any')[], greens: GreenSet = NO_GREENS): boolean {
  const m = slots.length, n = cards.length
  if (n < m || n > 2 * m) return false
  const singles = 2 * m - n
  return maxMatching(cards, slots, greens) >= singles
}

/** The food cards in a player's Bag, by their place in it (the Pokémon being caught never counts). */
export const bagFood = (p: WingspanPlayer) => p.bag.map((c, i) => (c.side === 'food' ? i : -1)).filter(i => i >= 0)

/** Eggs a player can pay with: Day Care's and each Pokémon's. */
export const eggsHeld = (p: WingspanPlayer) => p.dayCareEggs + p.party.reduce((t, m) => t + m.eggs, 0)

/** Why this payment doesn't pay for the Pokémon at bagIndex, or null when it does. */
export function validatePayment(p: WingspanPlayer, bagIndex: number, pay: Payment, greens: GreenSet = NO_GREENS): string | null {
  const card = p.bag[bagIndex]
  if (!card || card.side !== 'bird') return 'That card is not a Pokémon in your Bag.'
  const cost = effectiveCost(card.card, greens)
  const food = [...new Set(pay.food)]
  if (food.length !== pay.food.length) return 'A card was named twice.'
  if (food.some(i => i === bagIndex || p.bag[i]?.side !== 'food')) return 'Only item cards from your Bag pay for a Pokémon.'
  if (!foodCovers(food.map(i => p.bag[i].card), cost.slots, greens)) {
    return food.length > cost.slots.length * 2 || (food.length > cost.slots.length && cost.slots.length === 0)
      ? 'That is more items than the cost needs.'
      : 'Those items don\'t pay the cost.'
  }
  if (pay.eggs.length !== cost.egg) return cost.egg === 1 ? 'The cost needs 1 egg.' : `The cost needs ${cost.egg} eggs.`
  const taken: Record<number, number> = {}
  for (const src of pay.eggs) {
    taken[src] = (taken[src] ?? 0) + 1
    const have = src === -1 ? p.dayCareEggs : p.party[src]?.eggs ?? 0
    if (taken[src] > have) return 'There aren\'t that many eggs there.'
  }
  return null
}

/** Could the player catch the Pokémon at bagIndex at all? */
export function canAfford(p: WingspanPlayer, bagIndex: number, greens: GreenSet = NO_GREENS): boolean {
  const card = p.bag[bagIndex]
  if (!card || card.side !== 'bird') return false
  const cost = effectiveCost(card.card, greens)
  if (eggsHeld(p) < cost.egg) return false
  const cards = bagFood(p).map(i => p.bag[i].card)
  const m = cost.slots.length
  const singles = Math.min(maxMatching(cards, cost.slots, greens), m)
  return cards.length >= singles + 2 * (m - singles)
}

/** Ways to pay the food: sets of Bag places, fewest cards first, at most `limit` of them. */
export function legalFoodPayments(p: WingspanPlayer, bagIndex: number, greens: GreenSet = NO_GREENS, limit = 60): number[][] {
  const card = p.bag[bagIndex]
  if (!card || card.side !== 'bird') return []
  const { slots } = effectiveCost(card.card, greens)
  const pool = bagFood(p)
  const out: number[][] = []
  const seen = new Set<string>()
  let work = 0
  for (let size = slots.length; size <= Math.min(2 * slots.length, pool.length) && out.length < limit; size++) {
    const pick: number[] = []
    const walk = (from: number) => {
      if (out.length >= limit || ++work > 20000) return
      if (pick.length === size) {
        // cards that are the same card face count once: two identical sets are one payment
        const key = pick.map(i => p.bag[i].card).sort().join(',')
        if (!seen.has(key) && foodCovers(pick.map(i => p.bag[i].card), slots, greens)) { seen.add(key); out.push([...pick]) }
        return
      }
      for (let k = from; k < pool.length; k++) { pick.push(pool[k]); walk(k + 1); pick.pop() }
    }
    walk(0)
  }
  return out
}

/** One way to pay the food with the fewest cards, found directly (for a big Bag), or null. */
export function findFoodPayment(p: WingspanPlayer, bagIndex: number, greens: GreenSet = NO_GREENS): number[] | null {
  const card = p.bag[bagIndex]
  if (!card || card.side !== 'bird') return null
  const { slots } = effectiveCost(card.card, greens)
  const pool = bagFood(p)
  const slotOf: number[] = Array(slots.length).fill(-1)
  const tryCard = (c: number, seen: boolean[]): boolean => {
    for (let s = 0; s < slots.length; s++) {
      if (seen[s] || !cardPays(p.bag[pool[c]].card, slots[s], greens)) continue
      seen[s] = true
      if (slotOf[s] < 0 || tryCard(slotOf[s], seen)) { slotOf[s] = c; return true }
    }
    return false
  }
  for (let c = 0; c < pool.length; c++) tryCard(c, Array(slots.length).fill(false))
  const singles = slotOf.filter(c => c >= 0)
  const spare = pool.map((_, c) => c).filter(c => !singles.includes(c))
  const need = 2 * (slots.length - singles.length)
  if (spare.length < need) return null
  return [...singles, ...spare.slice(0, need)].map(c => pool[c]).sort((a, b) => a - b)
}

/** Where eggs can be paid from, one entry per egg (Day Care first, then the Party left to right). */
export function eggSources(p: WingspanPlayer): number[] {
  const out: number[] = []
  for (let i = 0; i < p.dayCareEggs; i++) out.push(-1)
  p.party.forEach((m, k) => { for (let i = 0; i < m.eggs; i++) out.push(k) })
  return out
}

/** Every complete way to pay (food sets × the first eggs held), at most `limit` of them: for hints and tests. */
export function legalPayments(p: WingspanPlayer, bagIndex: number, greens: GreenSet = NO_GREENS, limit = 60): Payment[] {
  const card = p.bag[bagIndex]
  if (!card || card.side !== 'bird') return []
  const { egg } = effectiveCost(card.card, greens)
  const sources = eggSources(p)
  if (sources.length < egg) return []
  return legalFoodPayments(p, bagIndex, greens, limit).map(food => ({ food, eggs: sources.slice(0, egg) }))
}
