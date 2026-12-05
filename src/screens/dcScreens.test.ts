// The DC screens render every state a game passes through, from every seat, without throwing. Server-side render
// only (effects don't run): it checks the screens can draw what the engine produces, not how they look.
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import type { DcAnswer, DcPrompt, DcState } from '../types/dc'
import {
  activateDcAbility, answerNext, buildDcPlayer, buildInitialDcState, buyCard, canAct, dcAbilities, endTurn, playCard, priceOf, setDcBaseOptions, startDc, waitingOn,
} from '../utils/dcLogic'
import { DcGameScreen } from './DcGameScreen'
import { DcEndScreen } from './DcEndScreen'
import { DcLobbyScreen } from './DcLobbyScreen'
import { CHALLENGE_BOT, RUNGS, challengeLobby, dealDaily, dealRung } from '../utils/dc/challenge'
import { dailySet } from '../utils/board/daily'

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
        if (waitingOn(st).length && (!canAct(st, st.turn?.pid ?? '') || r() < 0.5)) {
          st = answerNext(st, pr => randomAnswer(pr, r)) ?? st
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

describe('DC screens: Lantern Ages', () => {
  it('render its lobby, the draft, and every step of random games with Salvage, from every seat', () => {
    const agesLobby = (n: number) => setDcBaseOptions(lobby(n), { wol: true, ages: true }) as DcState
    const html = renderToString(createElement(DcLobbyScreen, { game: fakeGame(agesLobby(3), 'p0') }))
    expect(html).toContain('LANTERN AGES')
    for (let g = 0; g < 4; g++) {
      const r = lcg(g + 57)
      const n = 2 + (g % 4)
      let st = startDc(agesLobby(n), g * 6151) as DcState
      let moves = 0
      while (st.phase === 'playing' && moves++ < 3000) {
        if (moves % 3 === 0 || !st.turn) for (const id of st.seatOrder) renderToString(createElement(DcGameScreen, { game: fakeGame(st, id) }))
        if (waitingOn(st).length && (!canAct(st, st.turn?.pid ?? '') || r() < 0.5)) {
          st = answerNext(st, pr => randomAnswer(pr, r)) ?? st
          continue
        }
        const pid = st.turn!.pid
        const p = st.players[pid]
        let next: DcState | null = null
        const abilities = dcAbilities(st, pid).filter(a => a.ready)
        if (abilities.length && r() < 0.15) next = activateDcAbility(st, pid, abilities[Math.floor(r() * abilities.length)].key)
        else if (p.hand.length && r() < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
        else {
          const opts = [{ from: 'superVillain' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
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

describe('DC screens: Blackest Night', () => {
  it('render its lobby, the draft from every seat, and every step of random games with Cycling and Flashback', () => {
    const bnLobby = (n: number) => setDcBaseOptions(lobby(n), { bn: true }) as DcState
    const html = renderToString(createElement(DcLobbyScreen, { game: fakeGame(bnLobby(3), 'p0') }))
    expect(html).toContain('BLACKEST NIGHT')
    expect(html).toContain('Heroes are drafted at Start')
    for (let g = 0; g < 4; g++) {
      const r = lcg(g + 31)
      const n = 2 + (g % 4)
      let st = startDc(bnLobby(n), g * 7919) as DcState
      for (const id of st.seatOrder) expect(renderToString(createElement(DcGameScreen, { game: fakeGame(st, id) }))).toContain('HERO DRAFT')
      let moves = 0
      while (st.phase === 'playing' && moves++ < 3000) {
        if (moves % 3 === 0 || !st.turn) for (const id of st.seatOrder) renderToString(createElement(DcGameScreen, { game: fakeGame(st, id) }))
        if (waitingOn(st).length && (!canAct(st, st.turn?.pid ?? '') || r() < 0.5)) {
          st = answerNext(st, pr => randomAnswer(pr, r)) ?? st
          continue
        }
        const pid = st.turn!.pid
        const p = st.players[pid]
        let next: DcState | null = null
        const abilities = dcAbilities(st, pid).filter(a => a.ready)
        if (abilities.length && r() < 0.15) next = activateDcAbility(st, pid, abilities[0].key)
        else if (p.hand.length && r() < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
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

  it('offer SOLO CHALLENGES to a host alone, and draw a finished challenge', () => {
    const html = (st: DcState, me = 'p0') => renderToString(createElement(st.phase === 'lobby' ? DcLobbyScreen : DcEndScreen, { game: fakeGame(st, me) }))
    expect(html(lobby(1))).toContain('SOLO CHALLENGES')
    expect(html(lobby(2))).not.toContain('SOLO CHALLENGES')
    expect(html(lobby(2), 'p1')).not.toContain('SOLO CHALLENGES')
    const end = (st: DcState, winners: string[]): DcState => ({ ...st, phase: 'ended', turn: undefined, winners,
      scores: [{ pid: 'p0', vp: 31, superVillains: 2, weaknesses: 0 }, { pid: CHALLENGE_BOT, vp: 24, superVillains: 1, weaknesses: 1 }] })
    const rung3 = RUNGS.find(r => r.id === 'base-3')!
    const ladder = dealRung(challengeLobby(lobby(1), 'p0', 'base', 'master')!, 'p0', rung3, 0)!
    expect(html(end(ladder, ['p0']))).toContain('RUNG 3 CLEARED')
    expect(html(end(ladder, ['p0']))).toContain('NEXT RUNG')
    expect(html(end(ladder, [CHALLENGE_BOT]))).toContain('TRY AGAIN')
    const key = '2026-12-03'
    const daily = dealDaily(challengeLobby(lobby(1), 'p0', dailySet(key), 'champion')!, key, true)!
    expect(html(end(daily, ['p0']))).toContain('WON BY 7')
    expect(html(end(daily, ['p0']))).toContain('BACK TO LOBBY')
  })
})

describe('Saltroad screens', () => {
  it('render the Saltroad lab situations after their steps, from every seat (the full Caravan’s SEND AWAY too)', async () => {
    const { SCENARIOS } = await import('./dcLabScenarios')
    const { setDcSkin } = await import('../components/dc/tokens')
    setDcSkin('salt')
    try {
      for (const sc of SCENARIOS.filter(s => s.id.startsWith('sr-') && s.id !== 'sr-lobby')) {
        let st = sc.build()
        for (const step of sc.steps) st = step.run(st) ?? st
        for (const id of st.seatOrder) expect(() => renderToString(createElement(DcGameScreen, { game: fakeGame(st, id) })), sc.id + ' ' + id).not.toThrow()
      }
    } finally { setDcSkin('dc') }
  })
})
