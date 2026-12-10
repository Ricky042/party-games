import { describe, expect, it } from 'vitest'
import type { DcLogEntry, DcState } from '../../../types/dc'
import { DC_BUBBLE_MAX, DC_CHAT_MAX, DC_EMOTE_MOODS } from '../../../types/dc'
import { TRASH, fillLine, trashFor, trashMoments, trashTalkers, withName } from './trashTalk'

const room = (log: DcLogEntry[], over: Partial<DcState> = {}): DcState => ({
  gameType: 'dc', roomCode: 'ABCDEF', phase: 'playing', hostId: 'h', createdAt: 1,
  seatOrder: ['h', 'b'],
  players: {
    h: { id: 'h', name: 'Ricky', bot: undefined } as unknown as DcState['players'][string],
    b: { id: 'b', name: 'Bot', bot: 'champion' } as unknown as DcState['players'][string],
  },
  log, logCount: log.length ? log[log.length - 1].n : 0,
  ...over,
}) as unknown as DcState
const step = (before: DcLogEntry[], added: DcLogEntry[], over: Partial<DcState> = {}) =>
  trashMoments(room(before), room([...before, ...added], over))
const always = () => 0

describe('Champion trash talk', () => {
  it('only Champion seats talk', () => {
    expect(trashTalkers(room([]))).toEqual(['b'])
    const quiet = room([], { players: { h: { id: 'h', name: 'R' }, b: { id: 'b', name: 'B', bot: 'master' } } as unknown as DcState['players'] })
    expect(trashMoments(quiet, { ...quiet, log: [{ n: 1, kind: 'buy', by: 'b', card: 'wlHalReborn#0', from: 'lineUp' }], logCount: 1 })).toEqual([])
  })
  it('sees a big buy, a villain beaten, a weakness taken and a small turn', () => {
    expect(step([], [{ n: 1, kind: 'buy', by: 'b', card: 'wlHalReborn#0', from: 'lineUp' }])[0]).toMatchObject({ event: 'botBigBuy', pid: 'b', card: 'Hal Jordan Reborn' })
    expect(step([], [{ n: 1, kind: 'buy', by: 'b', card: 'wlMiri#0', from: 'lineUp' }])).toEqual([])
    expect(step([], [{ n: 1, kind: 'buy', by: 'h', card: 'wlHalReborn#0', from: 'superVillain' }])[0]).toMatchObject({ event: 'humanVillain', name: 'Ricky' })
    expect(step([], [{ n: 1, kind: 'gain', by: 'h', card: 'weakness#3' }])[0]).toMatchObject({ event: 'humanWeakness' })
    const turn: DcLogEntry[] = [{ n: 1, kind: 'turn', by: 'h' }, { n: 2, kind: 'play', by: 'h', card: 'x', power: 2 }]
    expect(step(turn, [{ n: 3, kind: 'end', by: 'h' }])[0]).toMatchObject({ event: 'humanSmallTurn', power: 2 })
    const big: DcLogEntry[] = [{ n: 1, kind: 'turn', by: 'h' }, { n: 2, kind: 'play', by: 'h', card: 'x', power: 7 }, { n: 3, kind: 'play', by: 'h', card: 'y', power: 6 }]
    expect(step(big, [{ n: 4, kind: 'end', by: 'h' }])[0]).toMatchObject({ event: 'humanBigTurn', power: 13 })
    const mine = big.map(e => ({ ...e, by: 'b' }))
    expect(step(mine, [{ n: 4, kind: 'end', by: 'b' }])[0]).toMatchObject({ event: 'botBigTurn', pid: 'b', power: 13, name: 'Ricky' })
  })
  it('gloats when its Attack lands on a human', () => {
    const atk: DcLogEntry[] = [{ n: 5, kind: 'attack', by: 'b', card: 'z#0' }]
    expect(step(atk, [{ n: 6, kind: 'hit', by: 'h', card: 'z#0', atk: 5 }])[0]).toMatchObject({ event: 'botHit', pid: 'b', name: 'Ricky' })
  })
  it('wins loud and loses louder', () => {
    const before = room([])
    const won = trashMoments(before, room([], { phase: 'ended', scores: [{ pid: 'h', vp: 20, superVillains: 0, weaknesses: 0 }, { pid: 'b', vp: 30, superVillains: 0, weaknesses: 0 }] }))
    expect(won[0]).toMatchObject({ event: 'botWins', pid: 'b' })
    const lost = trashMoments(before, room([], { phase: 'ended', scores: [{ pid: 'h', vp: 40, superVillains: 0, weaknesses: 0 }, { pid: 'b', vp: 30, superVillains: 0, weaknesses: 0 }] }))
    expect(lost[0]).toMatchObject({ event: 'botLoses', name: 'Ricky' })
    expect(trashMoments(room([], { phase: 'lobby' }), before)[0]).toMatchObject({ event: 'start' })
  })
  it('picks an emote the server takes and a line that fits chat, without repeating itself', () => {
    const used = new Set<string>()
    const said = new Set<string>()
    for (let i = 0; i < TRASH.botWins.lines.length; i++) {
      const t = trashFor({ event: 'botWins', name: 'Ricky' }, ['b'], Math.random, used)!
      expect(DC_EMOTE_MOODS).toContain(t.mood)
      said.add(t.line!)
    }
    expect(said.size).toBe(TRASH.botWins.lines.length)
    expect(trashFor({ event: 'botHit' }, [], always)).toBeNull()
  })
  it('puts the player\u2019s name on lines some of the time', () => {
    const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length] }
    expect(withName('skill issue', 'Ricky', seq(0.1, 0.2))).toBe('{name}, skill issue')
    expect(withName('skill issue', 'Ricky', seq(0.1, 0.9))).toBe('skill issue {name}')
    expect(withName('skill issue', 'Ricky', seq(0.9))).toBe('skill issue')
    expect(withName('sit down {name}', 'Ricky', seq(0))).toBe('sit down {name}')
    // the bot's own moment, no one named: a human at the table gets it
    const t = trashFor({ event: 'botWins' }, ['b'], seq(0), new Set(), ['Ricky'])!
    expect(t.line).toContain('Ricky')
    expect(Object.values(TRASH).flatMap(x => x.lines).filter(l => l.includes('{name}')).length).toBeGreaterThanOrEqual(15)
  })
  it('every line fills in and fits', () => {
    for (const [ev, t] of Object.entries(TRASH)) {
      for (const m of t.moods) expect(DC_EMOTE_MOODS, ev).toContain(m)
      for (const l of t.lines) {
        const filled = fillLine(l, { name: 'Bartholomew', card: 'Hal Jordan Reborn', power: 12 })
        expect(filled).not.toMatch(/[{}]/)
        expect(filled.length).toBeLessThanOrEqual(DC_CHAT_MAX)
        // most pop as a bubble over the bot's seat; the rest still land in CHAT
        expect(filled.length, filled).toBeLessThanOrEqual(DC_BUBBLE_MAX * 2)
      }
    }
  })
})
