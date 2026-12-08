import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { botOf } from '../../../sim/dc/bots'
import { practiceStart } from '../../../sim/dc/ml/practice'
import { runGame } from '../../../sim/dc/runGame'
import type { DcLogEntry, DcState } from '../../../types/dc'
import { baseId, ownedCards } from '../core'
import { wlCommander } from '../../../data/dcWolCards'
import type { Bot } from '../bots/types'
import { TapeRecorder, tapeWorthy } from './tape'

const META = { build: 'abc1234', champ: 'shipped' }

/** A game watched as a phone sees it: seat 0 the Champion, seat 1 another bot, the rest humans. */
function taped(players: number, game: number) {
  const bot = botOf('expert', 'wol')
  const rec = new TapeRecorder()
  const feeds: Record<string, number> = {}
  // the expert, but it feeds the Butcher whenever it can
  const watched: Bot = {
    ...bot,
    plan(st, pid, legal, rng) {
      const feed = legal.find(m => m.kind === 'ability' && m.key === 'pv:feed')
      if (!feed) return bot.plan?.(st, pid, legal, rng) ?? null
      feeds[pid] = (feeds[pid] ?? 0) + 1
      return feed
    },
  }
  const butcher = practiceStart({ kind: 'passive', sv: 'butcher', p: 0 }, 0)
  const out = runGame({ set: 'wol', players, seed: 5150, game, bots: watched, setup: { draft: false }, roundTripEvery: 0, keepEnd: true, stats: true,
    prepare: dealt => {
      const st = butcher(dealt)
      st.roomCode = 'ZZTOPQ'
      st.hostId = 'uid-of-the-host'
      st.seatOrder.forEach((id, i) => { st.players[id].name = `Somebody${i}`; if (i < 2) st.players[id].bot = i === 0 ? 'champion' : 'expert' })
      return st
    },
    onState: st => rec.feed(st) })
  return { out, rec, feeds }
}

describe('TapeRecorder on real games', () => {
  it('records the buys, calls, feeds and cards the simulator counts, and nothing about who played', () => {
    let fed = 0, bought = 0
    for (const [players, game] of [[2, 0], [3, 1], [4, 2], [5, 3], [5, 4], [4, 5]]) {
      const { out, rec, feeds } = taped(players, game)
      expect(out.issues).toEqual([])
      const end = out.end!
      const tape = rec.finish(end, META)!
      expect(tape).toMatchObject({ v: 1, n: players, build: 'abc1234', champ: 'shipped', partial: false })
      expect(tape.seats.map(s => s.k)).toEqual(out.seats.map((_, i) => (i === 0 ? 'c' : i === 1 ? 'b' : 'h')))
      tape.seats.forEach((seat, i) => {
        const pid = end.seatOrder[i]
        const at = out.seats.indexOf(pid)
        const st = out.stats![at]
        expect(seat.hero).toBe(end.players[pid].hero)
        expect(seat.buys).toEqual(st.buys.map(b => [b[0], b[1]]))
        expect(seat.called).toBe(st.called)
        expect(seat.fed).toBe(feeds[pid] ?? 0)
        expect(seat.vp).toBe(end.scores!.find(s => s.pid === pid)!.vp)
        expect(seat.w).toBe(end.winners!.includes(pid))
        const cards = ownedCards(end.players[pid]).filter(c => !wlCommander(baseId(c)))
        expect(Object.values(seat.own).reduce((a, b) => a + b, 0)).toBe(cards.length)
        fed += seat.fed
        bought += seat.buys.length
      })
      const text = JSON.stringify(tape)
      for (const secret of ['Somebody', 'ZZTOPQ', 'uid-of-the-host', '#', ...end.seatOrder.map(id => `"${id}"`)]) expect(text).not.toContain(secret)
      expect(text.length).toBeLessThan(20_000)
    }
    expect(bought).toBeGreaterThan(50)
    expect(fed).toBeGreaterThan(0)
  }, 240_000) // six whole games with the shipped net: about two minutes on this machine
})

const entry = (n: number, kind: DcLogEntry['kind'], by: string, extra: Partial<DcLogEntry> = {}): DcLogEntry => ({ n, kind, by, ...extra })
const player = (bot?: string) => ({ hero: 'h', deck: [], hand: [], discard: [], locations: [], underHero: [], scorePile: [], ...(bot ? { bot } : {}) })
const room = (log: DcLogEntry[], extra: object = {}) => ({
  wol: true, phase: 'playing', seatOrder: ['a', 'b'], players: { a: player(), b: player('champion') }, log, logCount: log[log.length - 1]?.n ?? 0, turn: { pid: 'a' }, ...extra,
}) as unknown as DcState
const ended = (log: DcLogEntry[], extra: object = {}) => room(log, { phase: 'ended', scores: [{ pid: 'a', vp: 9 }, { pid: 'b', vp: 4 }], winners: ['a'], ...extra })

describe('TapeRecorder', () => {
  const start = [entry(1, 'turn', 'a'), entry(2, 'buy', 'a', { card: 'first#1', from: 'lineUp' })]

  it('takes back what an undo took back', () => {
    const rec = new TapeRecorder()
    rec.feed(room(start))
    const more = [...start, entry(3, 'buy', 'a', { card: 'second#1', from: 'lineUp' }), entry(4, 'buy', 'a', { card: 'kick#1', from: 'kick' })]
    rec.feed(room(more, { wlFed: 1 }))
    // back to the room as it was after entry 2
    const undone = [...more, entry(5, 'undo', 'a', { count: 2 }), entry(6, 'buy', 'a', { card: 'third#1', from: 'lineUp' })]
    const seat = rec.finish(ended(undone), META)!.seats[0]
    expect(seat.buys).toEqual([[1, 'first'], [1, 'third']])
    expect(seat.fed).toBe(0)
  })

  it('is partial once entries have gone by unseen, and says which games to keep', () => {
    const late = new TapeRecorder()
    expect(late.finish(ended([entry(40, 'turn', 'a')]), META)!.partial).toBe(true)
    const gap = new TapeRecorder()
    gap.feed(room(start))
    expect(gap.finish(ended([entry(9, 'turn', 'b')]), META)!.partial).toBe(true)
    const fedBefore = new TapeRecorder()
    fedBefore.feed(room(start, { wlFed: 2 }))
    expect(fedBefore.finish(ended(start), META)!.partial).toBe(true)
    const whole = new TapeRecorder()
    whole.feed(room(start))
    expect(whole.finish(room(start), META)).toBeNull()
    expect(whole.stale(room([]))).toBe(true)
    expect(whole.finish(ended(start, { kicked: ['a'] }), META)).toMatchObject({ partial: false, seats: [{ k: 'h', x: true }, { k: 'c' }] })

    expect(tapeWorthy(room([]))).toBe(true)
    expect(tapeWorthy(room([], { wol: undefined }))).toBe(false)
    expect(tapeWorthy(room([], { players: { a: player(), b: player('master') } }))).toBe(false)
    expect(tapeWorthy(room([], { players: { a: player('champion'), b: player('champion') } }))).toBe(false)
  })

  it('the database takes a tape as the app sends it, and nothing longer', () => {
    const rules = JSON.parse(readFileSync('database.rules.json', 'utf8')).rules.wolTapes
    expect(rules['.read']).toContain('admins')
    expect(rules.$id['.write']).toContain('!data.exists()')
    expect(rules.$id.t['.validate']).toContain('<= 20000')
    expect(rules.$id.$other['.validate']).toBe(false)
    expect(readFileSync('src/components/dc/WolTape.tsx', 'utf8')).toContain('MAX_TAPE = 20_000')
  })
})
