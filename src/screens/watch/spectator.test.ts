// A watcher of a DC game writes nothing (decision 637). The screens are drawn server side (effects don't run in node), so
// this checks what can be checked there: the game object's shape, that drawing every watching situation from every seat
// calls no write, and that the one place the screen writes (save) and its other write (settling a prompt) stay guarded.
// The lab's "Writes by the watcher" counter (/#/dc-lab, situations 85-87) is the live check: it stays 0 through an attack
// prompt and a bot's turn.
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import type { DcState } from '../../types/dc'
import { SCENARIOS } from '../dcLabScenarios'
import { DcGameScreen } from '../DcGameScreen'
import { DcEndScreen } from '../DcEndScreen'
import { DcLiveWatchView, followSeat } from './DcLiveWatch'
import { spectatorGame, watchedState } from './spectatorGame'
import { dcPatch, answerDc, defaultAnswer, promptOf } from '../../utils/dcLogic'

;(globalThis as { window?: unknown }).window ??= { innerWidth: 375, innerHeight: 812 }

const WATCHING = SCENARIOS.filter(s => s.watching)

describe('spectatorGame', () => {
  it('is a seat of the room with no way to write, host or talk', () => {
    const gs = WATCHING[0].build()
    const write = vi.fn(async () => {})
    const left = vi.fn()
    const game = spectatorGame(gs, 'p2', left, write)
    expect(game.myPlayerId).toBe('p2')
    expect(game.dcAmHost).toBe(false)
    expect(game.isSoloMode).toBe(false)
    expect((game as unknown as { dcTalk?: unknown }).dcTalk).toBeUndefined()
    void game.leaveGame()
    expect(left).toHaveBeenCalledTimes(1)
    expect(write).not.toHaveBeenCalled()
  })

  it('turns the Champion hints and grades off for the room it reads, without touching the room', () => {
    const gs = { ...WATCHING[0].build(), champHints: true as const, champGrades: true as const }
    const seen = watchedState(gs)
    expect(seen.champHints).toBeUndefined()
    expect(seen.champGrades).toBeUndefined()
    expect(gs.champHints).toBe(true)
  })

  it('follows the turn seat, or the one asked, or the first', () => {
    const gs = WATCHING[1].build()
    expect(followSeat(gs)).toBe('p1')
    const asked = followSeat({ ...gs, turn: undefined as unknown as DcState['turn'] })
    expect(gs.seatOrder).toContain(asked)
  })
})

describe('a watcher draws every watching situation and writes nothing', () => {
  for (const sc of WATCHING) {
    it(sc.title, () => {
      let st = sc.build()
      const write = vi.fn(async () => {})
      const frames = [st]
      for (const step of sc.steps) {
        // the lab's others answer an attack for themselves
        for (let i = 0; i < 10 && st.pending; i++) {
          const pid = Object.keys(st.pending.prompts).find(p => p !== sc.me && !st.pending!.answers[p])
          if (!pid) break
          const pr = promptOf(st, pid)!.prompt
          st = answerDc(st, pid, pr.kind === 'defend' && pr.cards.length ? { cards: [pr.cards[0]] } : defaultAnswer(pr)) ?? st
        }
        st = step.run(st)!
        frames.push(st)
      }
      for (const f of frames) {
        for (const seat of f.seatOrder) {
          const html = renderToString(createElement(DcGameScreen, { game: spectatorGame(f, seat, () => {}, write), spectator: true }))
          expect(html.length).toBeGreaterThan(200)
        }
        expect(renderToString(createElement(DcLiveWatchView, { gs: f, onLeave: () => {}, write }))).toContain('Stop watching')
      }
      expect(write).not.toHaveBeenCalled()
    })
  }

  it('the end screen too', () => {
    const gs = { ...WATCHING[0].build(), phase: 'ended' as const }
    const write = vi.fn(async () => {})
    const html = renderToString(createElement(DcEndScreen, { game: spectatorGame(gs, 'p1', () => {}, write), spectator: true }))
    expect(html.length).toBeGreaterThan(200)
    expect(write).not.toHaveBeenCalled()
  })
})

describe('DcGameScreen keeps its writes behind the watcher guard', () => {
  const src = readFileSync(new URL('../DcGameScreen.tsx', import.meta.url), 'utf8')
  it('save returns at once for a watcher, before it reads the room', () => {
    const at = src.indexOf('async function save(')
    expect(at).toBeGreaterThan(0)
    const head = src.slice(at, at + 400)
    expect(head.indexOf('if (spectator) return')).toBeGreaterThan(0)
    expect(head.indexOf('if (spectator) return')).toBeLessThan(head.indexOf('const cur'))
  })
  it('the only direct write besides save (settling a prompt) skips a watcher, and the host flag is never true for one', () => {
    const calls = [...src.matchAll(/updateRoomPaths\(/g)].map(m => m.index!)
    expect(calls.length).toBe(2)
    expect(src).toContain('if (spectator || !gs || !pend || settling.current === pend.id) return')
    expect(src).toContain('const dcAmHost = hostSeat && !spectator')
  })
  it('an answer from a watcher is dropped, so the question stays on screen', () => {
    expect(src).toContain('if (spectator) return Promise.resolve()')
  })
  it('dcPatch of an unchanged room is empty (a settle would have nothing to send)', () => {
    const gs = WATCHING[0].build()
    expect(Object.keys(dcPatch(gs, gs)).length).toBe(0)
  })
})
