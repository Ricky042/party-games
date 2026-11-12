// The heuristic policy (#113): greedy's second opinion. It plays and uses everything, buys the Super-Villain whenever it
// can, and otherwise values a Line-Up card by its printed VP and price (a cheap weak card is worth less than a dear
// strong one), taking a Kick only when nothing else is affordable. Different enough from greedy that a card or hero both
// agree is strong or weak is worth a look.
import { cardOf } from '../../../utils/dc/core'
import { pick } from '../rng'
import { randomAnswer } from './random'
import type { Bot, Move, Policy } from '../types'

const worth = (m: Move) => {
  if (m.kind !== 'buy' || m.buy.from !== 'lineUp') return -1
  const c = cardOf(m.buy.inst)
  return (c.vp ?? 2) + c.cost * 0.6 + (c.attack ? 0.5 : 0) + (c.defense ? 0.3 : 0)
}

export const heuristicMove: Policy = (_view, moves, rng) => {
  const play = moves.filter(m => m.kind === 'play')
  if (play.length) return pick(rng, play)
  const sv = moves.find(m => m.kind === 'buy' && m.buy.from === 'superVillain')
  if (sv) return sv
  const ab = moves.filter(m => m.kind === 'ability' && !m.key.includes('|'))
  if (ab.length) return pick(rng, ab)
  const lineUp = moves.filter(m => m.kind === 'buy' && m.buy.from === 'lineUp')
  if (lineUp.length) {
    const top = Math.max(...lineUp.map(worth))
    return pick(rng, lineUp.filter(m => worth(m) === top))
  }
  const kick = moves.find(m => m.kind === 'buy')
  if (kick) return kick
  return moves.find(m => m.kind === 'end') ?? moves[moves.length - 1]
}

export const HEURISTIC: Bot = { name: 'heuristic', move: heuristicMove, answer: (_v, prompt, rng) => randomAnswer(prompt, rng) }
