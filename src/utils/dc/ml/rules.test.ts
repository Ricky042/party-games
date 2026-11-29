import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { answerDc, answerNext, buildDcPlayer, buildInitialDcState, playCard, promptOf, setDcBaseOptions, startDc } from '../../dcLogic'
import { applyMove, legalMoves } from '../bots/moves'
import { netBot } from './netBot'
import { adviseAnswer, adviseTurn } from './advice'
import { Net, randomWeights } from './net'
import { HABITS, heldBack, passiveAnswer, passiveMove, withPassiveRules, type PassiveRules } from './rules'
import { thinkingBot } from './search'
import { mulberry32 } from '../bots/rng'

const ALL: PassiveRules = { feed: true, dodge: true }
const weakness = 'weakness#w'

/** A War of Light game on p0's turn against `top`, p0 holding `hand`. */
function table(top: string, hand: string[]): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < 3; i++) {
    lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat'][i], false, i)
    lobby.seatOrder.push(`p${i}`)
  }
  let st = startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, 11) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  st.turn!.pid = 'p0'
  st.turn!.mem = {}
  st.superVillains = [top, 'wlSvKrona#0']
  st.svFaceUp = true
  const p = st.players.p0
  p.hand = hand
  p.discard = []
  p.locations = []
  p.hero = ''
  return st
}
const move = (st: DcState, r: PassiveRules = ALL) => passiveMove(st, 'p0', legalMoves(st, 'p0'), r)

describe('War of Light ML passive rules: the Butcher', () => {
  it('feeds him the Weakness before a Vulnerability', () => {
    let st = table('wlSvButcher#0', ['punch#a', 'vulnerability#v', weakness])
    const m = move(st)!
    expect(m).toMatchObject({ kind: 'ability', key: 'pv:feed' })
    st = applyMove(st, m)!
    const pr = promptOf(st, 'p0')!.prompt
    const a = passiveAnswer(st, 'p0', pr, ALL)!
    expect(a).toEqual({ cards: [weakness] })
    st = answerDc(st, 'p0', a) as DcState
    expect(st.players.p0.hand).toEqual(['punch#a', 'vulnerability#v'])
    expect(move(st)).toBeNull()
  })
  it('keeps a Punch unless told to feed it', () => {
    const st = table('wlSvButcher#0', ['punch#a'])
    expect(move(st)).toBeNull()
    expect(move(st, { feed: 'punch' })).toMatchObject({ kind: 'ability', key: 'pv:feed' })
  })
  it('leaves the question to the bot when the rule is off or nothing is junk', () => {
    const st = applyMove(table('wlSvButcher#0', ['punch#a', 'kick#k']), { kind: 'ability', pid: 'p0', key: 'pv:feed' })!
    const pr = promptOf(st, 'p0')!.prompt
    expect(passiveAnswer(st, 'p0', pr, ALL)).toBeNull()
    expect(passiveAnswer(st, 'p0', pr, { feed: 'punch' })).toEqual({ cards: ['punch#a'] })
    expect(passiveAnswer(st, 'p0', pr, { dodge: true })).toBeNull()
  })
})

describe('War of Light ML passive rules: Parallax', () => {
  const possessed = (hand: string[]) => { const st = table('wlSvParallax#0', hand); st.turn!.wlRedirect = 'p2'; return st }
  it('leads with a card that makes no Power, then leaves the turn to the bot', () => {
    let st = possessed(['punch#a', 'vulnerability#v'])
    const m = move(st)!
    expect(m).toMatchObject({ kind: 'play', inst: 'vulnerability#v' })
    st = applyMove(st, m)!
    expect(st.turn!.wlRedirect).toBeUndefined()
    expect(move(st)).toBeNull()
  })
  it('does nothing once a card has been played, without a dud, or unpossessed', () => {
    expect(move(playCard(possessed(['punch#a', 'vulnerability#v']), 'p0', 'punch#a') as DcState)).toBeNull()
    expect(move(possessed(['punch#a']))).toBeNull()
    expect(move(table('wlSvParallax#0', ['punch#a', 'vulnerability#v']))).toBeNull()
  })
})

describe('War of Light ML passive rules: junk', () => {
  const plays = (st: DcState) => heldBack(legalMoves(st, 'p0'), HABITS).flatMap(m => (m.kind === 'play' ? [m.inst] : []))
  it('holds a Weakness and a Vulnerability, and leaves everything else', () => {
    const st = table('wlSvKrona#0', ['punch#a', 'vulnerability#v', weakness])
    expect(plays(st)).toEqual(['punch#a'])
    expect(heldBack(legalMoves(st, 'p0'), HABITS).some(m => m.kind === 'end')).toBe(true)
    expect(move(st, HABITS)).toBeNull()
  })
  it('plays the Weakness under Atrocitus, never the Vulnerability', () => {
    const st = table('wlSvAtrocitus#0', ['vulnerability#v', weakness])
    expect(move(st, HABITS)).toMatchObject({ kind: 'play', inst: weakness })
    expect(move(table('wlSvAtrocitus#0', ['vulnerability#v']), HABITS)).toBeNull()
  })
  it('still leads with junk when possessed', () => {
    const st = table('wlSvParallax#0', ['punch#a', 'vulnerability#v'])
    st.turn!.wlRedirect = 'p2'
    expect(move(st, HABITS)).toMatchObject({ kind: 'play', inst: 'vulnerability#v' })
  })
  it('keeps the thinking bot to them', () => {
    const bot = thinkingBot(new Net(randomWeights(3)), { rules: HABITS, worlds: 2 })
    const st = table('wlSvKrona#0', ['vulnerability#v', weakness])
    expect(bot.plan!(st, 'p0', legalMoves(st, 'p0'), mulberry32(1))).not.toMatchObject({ kind: 'play' })
  })
  it('never advises holding junk be played, and puts the rule first', () => {
    const net = new Net(randomWeights(5))
    const held = adviseTurn(net, table('wlSvKrona#0', ['punch#a', 'vulnerability#v', weakness]), 'p0')!
    expect(held.rows.flatMap(r => r.spots)).not.toContainEqual({ at: 'hand', inst: weakness })
    expect(held.ruled).toBeUndefined()
    let st = table('wlSvButcher#0', ['punch#a', weakness])
    const fed = adviseTurn(net, st, 'p0')!
    expect(fed).toMatchObject({ ruled: true, rows: [{ label: 'Feed the Beast' }, ...fed.rows.slice(1)] })
    st = applyMove(st, move(st, HABITS)!)!
    expect(adviseAnswer(net, st, 'p0', [])!.rows[0].spots).toContainEqual({ at: 'pick', inst: weakness })
  })
})

describe('War of Light ML passive rules: games', () => {
  it('runs clean games with every rule on', () => {
    const net = new Net(randomWeights(7))
    const bots = [0, 1, 2, 3].map(() => withPassiveRules(netBot(net), HABITS))
    for (let g = 0; g < 6; g++) {
      const rec = runGame({ set: 'wol', players: 4, seed: 41, game: g, bots, roundTripEvery: 0, keepLog: false, moveCap: 1500 })
      expect(rec.issues.filter(i => i.kind !== 'moveCap')).toEqual([])
    }
  }, 60_000)
})
