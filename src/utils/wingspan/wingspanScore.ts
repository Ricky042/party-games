// Wingspan Pocket: the scorer (docs/games/wingspan.md, "End"). Pure.
//
//   printed points of each Pokémon + 1 per egg (Day Care's too) + 1 per trained card + (advanced) each goal: 1 per
//   egg on the Pokémon it names (one egg can count for both goals)
//   winner: most points; a tie goes to the most cards left in the Bag; a further tie is shared
//
// The goals are WINGSPAN_GOALS by index. In the Pokémon version "beak pointing left / right" is type group A (Water,
// Flying or Bug) / B (any other), and every "wingspan" is the Pokémon's height (cardHeight).
import { WINGSPAN_GOALS } from '../../data/wingspanCards'
import type { WingspanPartyMember, WingspanPlayer, WingspanState } from '../../types/wingspan'
import { birdOf, cardGroup, cardHeight } from './cards'

type GoalTest = (party: WingspanPartyMember[], i: number) => boolean

const cost = (m: WingspanPartyMember) => birdOf(m.card).cost
const pts = (m: WingspanPartyMember) => birdOf(m.card).points

/** Each goal's test of the Pokémon at place i in a Party, in WINGSPAN_GOALS order. */
export const GOAL_TESTS: GoalTest[] = [
  /* 0  type group A        */ (p, i) => cardGroup(p[i].card) === 'A',
  /* 1  type group B        */ (p, i) => cardGroup(p[i].card) === 'B',
  /* 2  even points         */ (p, i) => pts(p[i]) % 2 === 0,
  /* 3  odd points          */ (p, i) => pts(p[i]) % 2 === 1,
  /* 4  Lure or any in cost */ (p, i) => (cost(p[i]).fish ?? 0) > 0 || (cost(p[i]).any ?? 0) > 0,
  /* 5  Berry or any        */ (p, i) => (cost(p[i]).fruit ?? 0) > 0 || (cost(p[i]).any ?? 0) > 0,
  /* 6  Honey in cost       */ (p, i) => (cost(p[i]).invertebrate ?? 0) > 0,
  /* 7  egg room left       */ (p, i) => p[i].eggs < birdOf(p[i].card).eggLimit,
  /* 8  egg limit exactly 1 */ (p, i) => birdOf(p[i].card).eggLimit === 1,
  /* 9  Rare Candy or any   */ (p, i) => (cost(p[i]).rodent ?? 0) > 0 || (cost(p[i]).any ?? 0) > 0,
  /* 10 Apricorn or any     */ (p, i) => (cost(p[i]).seed ?? 0) > 0 || (cost(p[i]).any ?? 0) > 0,
  /* 11 more points than all to its left (the leftmost has none to beat) */
  (p, i) => p.slice(0, i).every(m => pts(m) < pts(p[i])),
  /* 12 taller than all to its left */
  (p, i) => p.slice(0, i).every(m => cardHeight(m.card) < cardHeight(p[i].card)),
  /* 13 at least 1 trained  */ (p, i) => p[i].xp.length > 0,
  /* 14 height ≤ 50 cm      */ (p, i) => cardHeight(p[i].card) <= 50,
  /* 15 height ≥ 66 cm      */ (p, i) => cardHeight(p[i].card) >= 66,
  /* 16 worth ≤ 3           */ (p, i) => pts(p[i]) <= 3,
  /* 17 worth ≥ 4           */ (p, i) => pts(p[i]) >= 4,
]

if (GOAL_TESTS.length !== WINGSPAN_GOALS.length) throw new Error('wingspan: a goal has no test')

/** The Party places a goal counts. */
export const goalPokemon = (party: WingspanPartyMember[], goal: number): number[] =>
  party.map((_, i) => i).filter(i => GOAL_TESTS[goal]?.(party, i))

/** A goal's points for a Party: 1 per egg on each Pokémon it names. */
export const goalPoints = (party: WingspanPartyMember[], goal: number) =>
  goalPokemon(party, goal).reduce((t, i) => t + party[i].eggs, 0)

export interface WingspanScore {
  printed: number
  eggs: number
  /** trained (tucked) cards */
  xp: number
  /** one entry per goal on the display, in its order */
  goals: number[]
  total: number
  /** cards left in the Bag (the tie-break) */
  bag: number
}

export function scoreWingspanPlayer(st: Pick<WingspanState, 'goals' | 'settings'>, p: WingspanPlayer): WingspanScore {
  const printed = p.party.reduce((t, m) => t + pts(m), 0)
  const eggs = p.dayCareEggs + p.party.reduce((t, m) => t + m.eggs, 0)
  const xp = p.party.reduce((t, m) => t + m.xp.length, 0)
  const goals = st.settings.goals ? st.goals.map(g => goalPoints(p.party, g)) : []
  return { printed, eggs, xp, goals, total: printed + eggs + xp + goals.reduce((t, n) => t + n, 0), bag: p.bag.length }
}

/** Everyone's score, and the winners: most points, then most cards in the Bag; a tie after that is shared. */
export function wingspanWinners(st: WingspanState): { scores: Record<string, WingspanScore>; totals: Record<string, number>; winners: string[] } {
  const scores: Record<string, WingspanScore> = {}
  const totals: Record<string, number> = {}
  const ids = st.seatOrder.filter(id => st.players[id])
  for (const id of ids) { scores[id] = scoreWingspanPlayer(st, st.players[id]); totals[id] = scores[id].total }
  if (ids.length === 0) return { scores, totals, winners: [] }
  const best = Math.max(...ids.map(id => totals[id]))
  const top = ids.filter(id => totals[id] === best)
  const most = Math.max(...top.map(id => scores[id].bag))
  return { scores, totals, winners: top.filter(id => scores[id].bag === most) }
}
