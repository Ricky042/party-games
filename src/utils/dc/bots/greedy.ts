// The greedy policy (#113): the simplest player who still plays to win. Play every card, use every ability, buy the
// Super-Villain whenever it can be bought, otherwise the dearest Line-Up card it can afford (a Kick last), then end
// the turn. It never stalls the way random play can, so it is the policy to read win rates from.
import { cardOf } from '../core'
import { pick } from './rng'
import { randomAnswer } from './random'
import type { Bot, Move, Policy } from './types'

const worth = (m: Move) => (m.kind === 'buy' && (m.buy.from === 'lineUp' || m.buy.from === 'reserve') ? cardOf(m.buy.inst).cost : 0)

export const greedyMove: Policy = (_view, moves, rng) => {
  const play = moves.filter(m => m.kind === 'play')
  if (play.length) return pick(rng, play)
  const sv = moves.find(m => m.kind === 'buy' && m.buy.from === 'superVillain')
  if (sv) return sv
  // an ability once ready (a Rise's pay step is named in the key; the plain one is enough)
  const ab = moves.filter(m => m.kind === 'ability' && !m.key.includes('|') && m.key !== 'pv:strike')
  if (ab.length) return pick(rng, ab)
  const buys = moves.filter(m => m.kind === 'buy')
  // (Saltroad's Reserve is bought like the Line-Up)
  const lineUp = buys.filter(m => m.kind === 'buy' && (m.buy.from === 'lineUp' || m.buy.from === 'reserve'))
  if (lineUp.length) {
    const top = Math.max(...lineUp.map(worth))
    return pick(rng, lineUp.filter(m => worth(m) === top))
  }
  if (buys.length) return buys[0]
  return moves.find(m => m.kind === 'end') ?? moves[moves.length - 1]
}

export const GREEDY: Bot = { name: 'greedy', move: greedyMove, answer: (_v, prompt, rng) => randomAnswer(prompt, rng) }
