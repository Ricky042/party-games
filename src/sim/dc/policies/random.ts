// The random policy (#113): any legal move, weighted the way the engine's whole-game tests weigh them (mostly
// playing, then buying, an ability now and then, ending the turn when nothing else is wanted), and any valid answer.
import type { DcAnswer, DcPrompt } from '../../../types/dc'
import { cardOf } from '../../../utils/dcLogic'
import { pick, type Rng } from '../rng'
import type { AnswerPolicy, Bot, Move, Policy } from '../types'

const WEIGHT: Record<Move['kind'], number> = { play: 60, buy: 20, ability: 12, riddler: 4, cycle: 3, end: 6, answer: 0 }

export const randomMove: Policy = (_view, moves, rng) => {
  const kinds = [...new Set(moves.map(m => m.kind))]
  const total = kinds.reduce((t, k) => t + WEIGHT[k], 0)
  let roll = rng() * total
  for (const k of kinds) {
    roll -= WEIGHT[k]
    if (roll < 0) return pick(rng, moves.filter(m => m.kind === k))
  }
  return moves[moves.length - 1]
}

/** Any answer the prompt allows: an option, or a number of cards it accepts (all different in name or type when it
 *  asks for that). */
export function randomAnswer(pr: DcPrompt, rng: Rng): DcAnswer {
  if (pr.kind === 'option') return { cards: [], option: pick(rng, pr.options ?? [{ id: '', label: '' }]).id }
  const counts = pr.counts ?? Array.from({ length: pr.max - pr.min + 1 }, (_, i) => pr.min + i)
  const n = pick(rng, counts)
  const pool = [...pr.cards]
  const cards: string[] = []
  const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
  while (cards.length < n && pool.length) {
    const c = pool.splice(Math.floor(rng() * pool.length), 1)[0]
    if (pr.distinct && cards.some(x => key(x) === key(c))) continue
    cards.push(c)
  }
  // a distinct prompt can't always reach n: fall back to the fewest it allows
  if (pr.counts && !pr.counts.includes(cards.length)) return { cards: cards.slice(0, Math.min(...pr.counts)) }
  return { cards: cards.length < pr.min ? cards.slice(0, pr.min) : cards }
}

export const randomAnswerPolicy: AnswerPolicy = (_view, prompt, rng) => randomAnswer(prompt, rng)

export const RANDOM: Bot = { name: 'random', move: randomMove, answer: randomAnswerPolicy }
