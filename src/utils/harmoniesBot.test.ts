import { describe, it, expect } from 'vitest'
import { buildInitialHarmoniesState, buildHarmoniesBot, startHarmonies, emptyBoard } from './harmoniesLogic'
import { botStep, botFinishTurn, boardValue, habitatProgress } from './harmoniesBot'
import { harmoniesWinners, scorePlayer } from './harmoniesScore'
import { CARD_BY_ID } from '../data/harmoniesCards'
import { indexAt } from '../components/harmonies/hexGrid'
import type { BotLevel, HarmoniesState } from '../types/harmonies'

function rng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}

/** A table of bots only (the first seat is "the host", played by a bot too for the test). */
function table(levels: BotLevel[], seed = 3, side: 'A' | 'B' = 'A'): HarmoniesState {
  const st = buildInitialHarmoniesState('ABCDEF', 'b0', 'B0')
  st.players.b0.bot = levels[0]
  levels.slice(1).forEach((level, i) => { st.players[`b${i + 1}`] = buildHarmoniesBot(`b${i + 1}`, `B${i + 1}`, level, i + 1); st.seatOrder.push(`b${i + 1}`) })
  st.side = side
  return startHarmonies(st, rng(seed), 0)!
}

function playToEnd(st: HarmoniesState, seed = 11): { end: HarmoniesState; steps: number } {
  const r = rng(seed)
  let now = st, steps = 0
  while (now.phase !== 'ended' && steps < 3000) {
    const next = botStep(now, r)
    if (!next) throw new Error(`the bot had no move at step ${steps}`)
    now = next
    steps++
  }
  return { end: now, steps }
}

describe('the Harmonies bot', () => {
  it('plays a six-player game with the bigger bag and the extra cards to the end (#127)', () => {
    const { end } = playToEnd(table(['easy', 'medium', 'hard', 'easy', 'medium', 'hard'], 5), 13)
    expect(end.phase).toBe('ended')
    expect(end.seatOrder).toHaveLength(6)
    expect(harmoniesWinners(end).winners.length).toBeGreaterThan(0)
  }, 60_000)

  it('plays whole games to the end by the rules, at every level and on both sides', () => {
    for (const side of ['A', 'B'] as const) {
      for (const levels of [['easy'], ['medium', 'medium'], ['hard', 'easy', 'medium'], ['easy', 'medium', 'hard', 'hard']] as BotLevel[][]) {
        const { end } = playToEnd(table(levels, 5, side))
        expect(end.phase).toBe('ended')
        const { totals } = harmoniesWinners(end)
        for (const id of end.seatOrder) {
          expect(totals[id]).toBeGreaterThan(0)
          // never more than four unfinished cards, and every animal on the board belongs to one of its cards
          const p = end.players[id]
          expect(p.cards.length).toBeLessThanOrEqual(4)
          const owned = new Set([...p.cards.map(c => c.cardId), ...p.finished])
          for (const sp of p.board) if (sp.cube) expect(owned.has(sp.cube)).toBe(true)
        }
      }
    }
  }, 120000)

  it('takes one action a step: a dish, then three tokens, then the turn passes', () => {
    let st = table(['medium', 'medium'])
    st.row = st.row.map(() => '')   // no cards about, so the turn is just the dish and the tokens
    st.deck = []
    const r = rng(2)
    st = botStep(st, r)!
    expect(st.hand?.spot).not.toBeUndefined()
    for (let k = 1; k <= 3; k++) { st = botStep(st, r)!; expect(st.hand!.placed).toHaveLength(k) }
    st = botStep(st, r)!
    expect(st.turn).toBe('b1')
    expect(st.hand).toBeUndefined()
  })

  it('finishes its turn at once for "Skip ahead"', () => {
    const st = table(['hard', 'medium'])
    const after = botFinishTurn(st, rng(4))
    expect(after.turn).toBe('b1')
    expect(after.players.b0.board.filter(sp => sp.stack.length).length).toBeGreaterThan(0)
  })

  it('places an animal as soon as its habitat is on the board', () => {
    const st = table(['medium', 'medium'])
    const field = indexAt('A', 2, 1), tree = indexAt('A', 3, 1)
    st.players.b0.board = emptyBoard('A')
    st.players.b0.board[field] = { stack: ['field'] }
    st.players.b0.board[tree] = { stack: ['foliage'] }
    st.players.b0.cards = [{ cardId: 'ladybug', cubesLeft: 5 }]
    const next = botStep(st, rng(1))!
    expect(next.players.b0.board[field].cube).toBe('ladybug')
    expect(scorePlayer(next, 'b0').scores.animals).toBe(2)
  })

  it('sees a habitat coming together, and values a finished tree over a bare trunk', () => {
    const fox = CARD_BY_ID.koala   // a tree (the animal) next to a bush
    const field = indexAt('A', 2, 1), tree = indexAt('A', 3, 1)
    const none = emptyBoard('A')
    const half = emptyBoard('A'); half[field] = { stack: ['trunk'] }; half[tree] = { stack: ['foliage'] }
    const full = emptyBoard('A'); full[field] = { stack: ['trunk', 'foliage'] }; full[tree] = { stack: ['foliage'] }
    expect(habitatProgress('A', full, fox)).toBe(1)
    expect(habitatProgress('A', half, fox)).toBeGreaterThan(habitatProgress('A', none, fox))
    expect(habitatProgress('A', half, fox)).toBeLessThan(1)
    expect(boardValue('A', full, [])).toBeGreaterThan(boardValue('A', half, []))
  })

  it('plays better at higher levels, on average', () => {
    const average = (level: BotLevel) => {
      let total = 0
      for (let g = 0; g < 6; g++) {
        const { end } = playToEnd(table([level], 20 + g), 40 + g)
        total += scorePlayer(end, 'b0').total
      }
      return total / 6
    }
    const easy = average('easy'), medium = average('medium'), hard = average('hard')
    expect(medium).toBeGreaterThan(easy)
    expect(hard).toBeGreaterThan(easy)
  }, 120000)
})
