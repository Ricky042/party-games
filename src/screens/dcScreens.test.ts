// The DC screens render every state a game passes through, from every seat, without throwing. Server-side render
// only (effects don't run): it checks the screens can draw what the engine produces, not how they look.
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import type { DcAnswer, DcPrompt, DcState } from '../types/dc'
import { answerDc, buildDcPlayer, buildInitialDcState, buyCard, endTurn, playCard, priceOf, startDc } from '../utils/dcLogic'
import { DcGameScreen } from './DcGameScreen'
import { DcEndScreen } from './DcEndScreen'
import { DcLobbyScreen } from './DcLobbyScreen'

;(globalThis as { window?: unknown }).window ??= { innerWidth: 375, innerHeight: 812 }

function lobby(n: number): DcState {
  const st = buildInitialDcState('BKZW', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return st
}

const fakeGame = (st: DcState, me: string) => ({
  dcGameState: st, myPlayerId: me, dcAmHost: me === 'p0',
  updateRoomPaths: async () => {}, leaveGame: async () => {}, closeRoom: async () => {},
}) as unknown as Parameters<typeof DcGameScreen>[0]['game']

function lcg(seed: number) {
  let s = seed >>> 0
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
}
function randomAnswer(pr: DcPrompt, r: () => number): DcAnswer {
  if (pr.kind === 'option') return { cards: [], option: pr.options![Math.floor(r() * pr.options!.length)].id }
  const counts = pr.counts ?? Array.from({ length: pr.max - pr.min + 1 }, (_, i) => pr.min + i)
  const n = counts[Math.floor(r() * counts.length)]
  const pool = [...pr.cards]
  return { cards: Array.from({ length: n }, () => pool.splice(Math.floor(r() * pool.length), 1)[0]) }
}

describe('DC screens', () => {
  it('render the lobby', () => {
    expect(renderToString(createElement(DcLobbyScreen, { game: fakeGame(lobby(3), 'p0') }))).toContain('BKZW')
  })

  it('render every step of random games from every seat, and the end', () => {
    for (let g = 0; g < 6; g++) {
      const r = lcg(g + 11)
      const n = 2 + (g % 4)
      let st = startDc(lobby(n), g * 104729) as DcState
      let moves = 0
      while (st.phase === 'playing' && moves++ < 3000) {
        if (moves % 3 === 0) for (const id of st.seatOrder) renderToString(createElement(DcGameScreen, { game: fakeGame(st, id) }))
        if (st.pending) {
          const pid = Object.keys(st.pending.prompts).find(id => !st.pending!.answers[id])!
          st = answerDc(st, pid, randomAnswer(st.pending.prompts[pid], r)) ?? st
          continue
        }
        const pid = st.turn!.pid
        const p = st.players[pid]
        let next: DcState | null = null
        if (p.hand.length && r() < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
        else {
          const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
          const ok = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
          if (ok.length && r() < 0.8) next = buyCard(st, pid, ok[Math.floor(r() * ok.length)])
        }
        st = next ?? endTurn(st, pid) ?? st
      }
      expect(st.phase).toBe('ended')
      for (const id of st.seatOrder) expect(renderToString(createElement(DcEndScreen, { game: fakeGame(st, id) }))).toContain('THE END')
    }
  }, 120_000)
})
