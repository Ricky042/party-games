// Solo challenges: the ladders' rungs, their deals (pinned), the hero rungs' search and the day's deal.
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { buildDcBot, buildDcPlayer, buildInitialDcState, dcPatch, dcToLobby, normalizeDc, setDcBaseOptions } from './core'
import { dcHero, heroesIn } from '../../data/dcCards'
import { levelsFor } from './bots/levels'
import { CHALLENGE_BOT, RUNGS, challengeLobby, challengeResult, dealDaily, dealRung, rungsOf } from './challenge'
import { dailySeed, dailySet } from '../board/daily'

const lobbyOf = (me = 'me') => buildInitialDcState('ABCDEF', me, 'Me')
const rung = (id: string) => RUNGS.find(r => r.id === id)!

describe('the ladders', () => {
  it('has six rungs a set, each at a level the set offers, each hero in its set', () => {
    expect(rungsOf('base')).toHaveLength(6)
    expect(rungsOf('wol')).toHaveLength(6)
    expect(RUNGS.map(r => r.level)).toEqual([...Array(2)].flatMap(() => ['expert', 'expert', 'master', 'master', 'champion', 'champion']))
    for (const r of RUNGS) {
      expect(levelsFor(r.set)).toContain(r.level)
      if (r.hero) expect(heroesIn(r.set === 'wol' ? { wol: true } : {}).map(h => h.id)).toContain(r.hero)
      expect(r.kind).toBe(r.n % 2 ? 'deal' : 'hero')
    }
  })

  // the fixed deals: your hero, the bot's, who goes first, the first Line-Up cards
  const PINNED: Record<string, [string, string, string, string[]]> = {
    'base-1': ['cyborg', 'wonderWoman', CHALLENGE_BOT, ['zatannaZatara#1', 'kingOfAtlantis#0', 'superSpeed#3', 'suicideSquad#2', 'doomsday#0']],
    'base-3': ['flash', 'wonderWoman', 'me', ['harleyQuinn#0', 'aquamansTrident#1', 'swampThing#0', 'zatannaZatara#1', 'doomsday#1']],
    'base-5': ['superman', 'wonderWoman', 'me', ['scarecrow#0', 'scarecrow#1', 'gorillaGrodd#0', 'mera#0', 'superSpeed#2']],
    'wol-1': ['wlhBlackHand', 'wlhBlackRacer', CHALLENGE_BOT, ['wlPredator#0', 'wlKryb#0', 'wlSlushh#0', 'wlHalReborn#0', 'wlWarth#0']],
    'wol-3': ['wlhHawkman', 'wlhKyle', 'me', ['wlWrath#0', 'wlMirrorMaster#0', 'wlFatalDevotion#0', 'wlArkillo#0', 'wlUnrequited#0']],
    'wol-5': ['wlhMera', 'wlhAquaman', 'me', ['wlWilliamHand#0', 'wlYsmault#0', 'wlFearGas#0', 'wlWrath#0', 'wlSoranik#1']],
  }
  for (const [id, [mine, bot, first, line]] of Object.entries(PINNED)) {
    it(`deals ${id} the same every try, whoever you are`, () => {
      const r = rung(id)
      for (const [me, salt] of [['me', 0], ['me', 99], ['someoneElse', 7]] as const) {
        const st = dealRung(challengeLobby(lobbyOf(me), me, r.set, r.level)!, me, r, salt)!
        expect(st.players[me].hero).toBe(mine)
        expect(dcHero(mine).name.startsWith(rung(id).heroName!)).toBe(true)
        expect(st.players[CHALLENGE_BOT].hero).toBe(bot)
        expect(st.turn?.pid).toBe(first === 'me' ? me : CHALLENGE_BOT)
        expect(st.lineUp.slice(0, 5)).toEqual(line)
        expect(st.challenge).toEqual({ kind: 'ladder', id, set: r.set, level: r.level, seed: r.seed })
      }
    })
  }

  it('gives a hero rung its hero (and the bot the first turn where it says), from any salt', () => {
    for (const r of RUNGS.filter(x => x.kind === 'hero')) {
      const lobby = challengeLobby(lobbyOf(), 'me', r.set, r.level)!
      const seeds = new Set<number>()
      for (let salt = 0; salt < 20; salt++) {
        const st = dealRung(lobby, 'me', r, salt * 7919)!
        expect(st, `${r.id} salt ${salt}`).not.toBeNull()
        expect(st.players.me.hero).toBe(r.hero)
        if (r.botFirst) expect(st.turn?.pid).toBe(CHALLENGE_BOT)
        expect(st.challenge).toMatchObject({ kind: 'ladder', id: r.id, hero: r.hero })
        seeds.add(st.challenge!.seed)
      }
      // a fresh salt is a fresh deal
      expect(seeds.size).toBeGreaterThan(10)
    }
  })
})

describe('challengeLobby', () => {
  it('seats you and one bot at the level, and turns off the draft, hints, grades and Blackest Night', () => {
    let gs = lobbyOf()
    gs.players.b1 = buildDcBot('b1', 'Alfred', 'medium', 1)
    gs.players.b2 = buildDcBot('b2', 'Oracle', 'hard', 2)
    gs.seatOrder.push('b1', 'b2')
    gs = setDcBaseOptions(gs, { bn: true, draft: true, hints: true, grades: true })!
    const s = challengeLobby(gs, 'me', 'wol', 'master')!
    expect(s.seatOrder).toEqual(['me', CHALLENGE_BOT])
    expect(Object.keys(s.players).sort()).toEqual([CHALLENGE_BOT, 'me'])
    expect(s.players[CHALLENGE_BOT].bot).toBe('master')
    expect(s.wol).toBe(true)
    for (const k of ['bn', 'draft', 'champHints', 'champGrades', 'set'] as const) expect(s[k]).toBeUndefined()
    const base = challengeLobby(gs, 'me', 'base', 'champion')!
    expect(base.wol).toBeUndefined()
    expect(base.bn).toBeUndefined()
  })
  it('is refused outside a lobby', () => {
    const st = dealRung(challengeLobby(lobbyOf(), 'me', 'base', 'expert')!, 'me', rung('base-1'), 0)!
    expect(challengeLobby(st, 'me', 'base', 'expert')).toBeNull()
  })
})

describe('the day’s deal', () => {
  it('is the same deal with any player and any lobby history', () => {
    const key = '2026-12-03'
    const set = dailySet(key)
    const a = dealDaily(challengeLobby(lobbyOf('alice'), 'alice', set, 'champion')!, key, true)!
    let other = lobbyOf('bob')
    other.players.x = buildDcPlayer('x', 'Xi', false, 1)
    other.seatOrder.push('x')
    other = setDcBaseOptions(other, { draft: true, bn: true })!
    const b = dealDaily(challengeLobby(other, 'bob', set, 'champion')!, key, false)!
    expect(b.players.bob.hand).toEqual(a.players.alice.hand)
    expect(b.players[CHALLENGE_BOT].hand).toEqual(a.players[CHALLENGE_BOT].hand)
    expect(b.players.bob.hero).toBe(a.players.alice.hero)
    expect(b.lineUp).toEqual(a.lineUp)
    expect(b.superVillains).toEqual(a.superVillains)
    expect(b.seatOrder.indexOf(b.turn!.pid)).toBe(a.seatOrder.indexOf(a.turn!.pid))
    expect(a.challenge).toEqual({ kind: 'daily', id: key, set, level: 'champion', seed: dailySeed(key, set), ranked: true })
    expect(b.challenge).toEqual({ kind: 'daily', id: key, set, level: 'champion', seed: dailySeed(key, set) })
  })
})

describe('the stamp in the room', () => {
  const started = (): DcState => dealRung(challengeLobby(lobbyOf(), 'me', 'base', 'expert')!, 'me', rung('base-2'), 3)!
  it('survives normalizeDc, and Play again (dcToLobby) drops it', () => {
    const st = started()
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).challenge).toEqual(st.challenge)
    expect(dcToLobby(st).challenge).toBeUndefined()
    const raw = JSON.parse(JSON.stringify(st))
    delete raw.challenge
    expect('challenge' in normalizeDc(raw)).toBe(false)
  })
  it('keeps only known keys and never writes undefined', () => {
    const raw = { ...JSON.parse(JSON.stringify(started())), challenge: { kind: 'daily', id: 'x', set: 'wol', level: 'champion', seed: 5, junk: 1 } }
    expect(normalizeDc(raw).challenge).toEqual({ kind: 'daily', id: 'x', set: 'wol', level: 'champion', seed: 5 })
  })
  it('the start never writes your connected, and writes no undefined', () => {
    const lobby = normalizeDc(JSON.parse(JSON.stringify(lobbyOf())))
    const next = dealRung(challengeLobby(lobby, 'me', 'wol', 'expert')!, 'me', rung('wol-1'), 0)!
    const patch = dcPatch(lobby, next)
    expect(Object.keys(patch).some(k => k.endsWith('/connected'))).toBe(false)
    expect(JSON.stringify(patch)).not.toContain('undefined')
    expect(Object.values(patch).some(v => v === undefined)).toBe(false)
  })
  it('reads the result for you: a shared win is a draw', () => {
    const st = started()
    const ended = { ...st, phase: 'ended' as const, scores: [{ pid: 'me', vp: 30, superVillains: 2, weaknesses: 0 }, { pid: CHALLENGE_BOT, vp: 24, superVillains: 1, weaknesses: 1 }] }
    expect(challengeResult({ ...ended, winners: ['me'] }, 'me')).toEqual({ res: 'w', vp: 30, opp: 24 })
    expect(challengeResult({ ...ended, winners: ['me', CHALLENGE_BOT] }, 'me')?.res).toBe('d')
    expect(challengeResult({ ...ended, winners: [CHALLENGE_BOT] }, 'me')?.res).toBe('l')
    expect(challengeResult(st, 'me')).toBeNull()
  })
})
