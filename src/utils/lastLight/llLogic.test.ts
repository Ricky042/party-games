import { describe, expect, it } from 'vitest'
import type { LlState } from '../../types/lastLight'
import { llFoe } from '../../data/llFoes'
import {
  applyReactions, beginRun, buildInitialLlState, buildLlPlayer, llBuy, llEndRound, llHostStep, llPatch, llPickReward, llPlay, llReact,
  llRespiteDone, llThin, llUndoEnd, llWeapon, nextFight, nextOut, normalizeLl, pickCommander, resolveRound, startLl,
} from './llLogic'
import { botMove } from './llBot'
import { seated } from './bonds'
import { cardOf } from './ops'

function lobby(n: number): LlState {
  const st = buildInitialLlState('LLTT', 'p0', 'Ana')
  st.seed = 12345
  for (let i = 1; i < n; i++) { st.players[`p${i}`] = buildLlPlayer(`p${i}`, `P${i}`, false, i); st.seatOrder.push(`p${i}`) }
  return st
}
function started(n: number): LlState {
  let st = startLl(lobby(n))!
  for (const id of st.seatOrder) st = pickCommander(st, id, st.players[id].offer[0])!
  return beginRun(st)!
}
/** Every player ends the round with nothing played. */
function allEnd(st: LlState): LlState {
  for (const id of st.seatOrder) st = llEndRound(st, id)!
  return st
}

describe('Last Light: the room', () => {
  it('normalize restores what Firebase drops', () => {
    const raw = JSON.parse(JSON.stringify(started(2))) as Record<string, unknown>
    const ps = raw.players as Record<string, Record<string, unknown>>
    for (const p of Object.values(ps)) { delete p.discard; delete p.crypt; delete p.mem; delete p.stack; delete p.buys; (p.tally as Record<string, unknown>).colours = undefined }
    delete raw.escaped; delete raw.beaten; delete raw.dark; delete raw.log
    const st = normalizeLl(raw)
    for (const p of Object.values(st.players)) {
      expect(p.discard).toEqual([]); expect(p.crypt).toEqual([]); expect(p.mem).toEqual({}); expect(p.stack).toEqual([]); expect(p.buys).toEqual([])
      expect(p.tally.colours).toEqual({})
    }
    expect(st.escaped).toEqual([]); expect(st.dark).toEqual([]); expect(st.log).toEqual([])
    expect(normalizeLl(null).phase).toBe('lobby')
  })
  it('starts: two commanders each, a three-fight Ascent ending in Krona or Relic, ten-card decks, five in hand', () => {
    const st = started(3)
    expect(st.phase).toBe('play')
    expect(st.ascent).toHaveLength(3)
    expect(st.ascent.slice(0, 2).every(a => llFoe(a.foe).tier === 1)).toBe(true)
    expect(['wlSvKrona', 'wlSvRelic']).toContain(st.ascent[2].foe)
    expect(st.battery).toBe(6)
    for (const p of seated(st)) {
      expect(p.offer).toHaveLength(2)
      expect(p.deck.length + p.hand.length).toBe(10)
      expect(p.hand).toHaveLength(5)
    }
    expect(st.lineUp).toHaveLength(5)
    expect(st.fight?.clock).toBe(5)
  })
  it('a move during play changes only the player who made it', () => {
    const st = started(3)
    const me = st.seatOrder[1]
    const card = st.players[me].hand.find(c => c.startsWith('punch#'))!
    const next = llPlay(st, me, card)!
    const keys = Object.keys(llPatch(st, next))
    expect(keys.length).toBeGreaterThan(0)
    expect(keys.every(k => k.startsWith(`players/${me}/`))).toBe(true)
    const ended = llEndRound(next, me)!
    expect(Object.keys(llPatch(next, ended)).every(k => k.startsWith(`players/${me}/`))).toBe(true)
    // the patch never sends undefined
    expect(JSON.stringify(llPatch(st, next))).not.toContain('undefined')
  })
})

describe('Last Light: rounds', () => {
  it('two claims on one Line-Up card: the earlier wins, the later comes back as Charge', () => {
    let st = started(2)
    const card = st.lineUp[0]
    const cost = cardOf(card).cost
    for (const id of st.seatOrder) st.players[id].power = 10
    st = llBuy(st, 'p1', card, 100)!
    // p0 saw nothing yet: its own claim, made earlier, lands in the same state from its phone
    const p0 = llBuy({ ...st, players: { ...st.players, p1: { ...st.players.p1, buys: [] } } }, 'p0', card, 50)!
    st = { ...st, players: { ...st.players, p0: p0.players.p0 } }
    const battery = st.battery
    st = resolveRound(allEnd(st))!
    expect(seated(st).find(p => p.id === 'p0')!.discard).toContain(card)
    expect(st.players.p1.discard).not.toContain(card)
    expect(st.reveal?.refunds).toBe(Math.floor(cost / 2))
    expect(st.battery).toBeGreaterThanOrEqual(battery + Math.floor(cost / 2) - 2)
  })
  it('a foe beaten: every Bond broken, the Respite', () => {
    let st = started(1)
    const foe = llFoe(st.fight!.foe)
    // give the round what every Bond asks
    const p = st.players.p0
    p.tally = { ...p.tally, power: 99, madness: 9, devour: 9, undying: 9, colours: { yellow: 9, red: 9, black: 9 } }
    st = resolveRound(allEnd(st))!
    expect(st.reveal?.broke).toEqual(foe.bonds.map((_, i) => i))
    expect(st.reveal?.outcome).toBe('beaten')
    expect(st.phase).toBe('respite')
    expect(st.spoils).toBe(foe.id)
    expect(st.players.p0.rewards).toHaveLength(3)
    expect(st.players.p0.rewards.every(c => cardOf(c).cost >= 4)).toBe(true)
  })
  it('Bonds broken stay broken; the clock ticks; the Reaction lands', () => {
    let st = started(1)
    st.fight!.foe = 'wlArkillo'
    st.players.p0.tally = { ...st.players.p0.tally, power: 99 }
    st = resolveRound(allEnd(st))!
    expect(st.fight!.broken).toEqual([0])
    expect(st.fight!.clock).toBe(4)
    if (st.phase === 'react') st = llHostStep(llReact(st, 'p0', 'take')!)!
    expect(st.phase).toBe('play')
    // Arkillo's Reaction: a Weakness
    expect(st.players.p0.discard.some(c => c.startsWith('weakness#'))).toBe(true)
  })
  it('a Shield costs a Charge and stops the Reaction', () => {
    let st = started(1)
    st.fight!.foe = 'wlArkillo'
    st.players.p0.hand = st.players.p0.hand.filter(c => !cardOf(c).defense)
    st = resolveRound(allEnd(st))!
    expect(st.phase).toBe('react')
    const b = st.battery
    st = applyReactions(llReact(st, 'p0', 'shield')!)!
    expect(st.battery).toBe(b - 1)
    expect(st.players.p0.discard.some(c => c.startsWith('weakness#'))).toBe(false)
  })
  it('a villain that outlasts its clock gets away and rides with the Super-Villain', () => {
    let st = started(2)
    st.fight!.clock = 1
    const runaway = st.fight!.foe
    st = resolveRound(allEnd(st))!
    expect(st.reveal?.outcome).toBe('escaped')
    expect(st.escaped).toEqual([runaway])
    expect(st.phase).toBe('respite')
    expect(st.spoils).toBe('')
    // through the next fight (beaten), to the Super-Villain
    for (const id of st.seatOrder) st = llRespiteDone(st, id)!
    st = nextFight(st)!
    expect(st.at).toBe(1)
    st.players.p0.tally = { ...st.players.p0.tally, power: 99, madness: 9, devour: 9, undying: 9, colours: { yellow: 9, red: 9, black: 9 } }
    st = resolveRound(allEnd(st))!
    for (const id of st.seatOrder) st = llRespiteDone(st, id)!
    st = nextFight(st)!
    expect(llFoe(st.fight!.foe).tier).toBe(3)
    expect(st.fight!.riders).toEqual([runaway])
  })
  it("a Super-Villain who outlasts his clock ends the run", () => {
    let st = started(1)
    st.at = 2
    st.fight = { foe: st.ascent[2].foe, round: 6, clock: 1, broken: [], raid: 0, riders: [], overcharged: false }
    st = resolveRound(allEnd(st))!
    expect(st.reveal?.outcome).toBe('lost')
    expect(st.phase).toBe('lost')
  })
})

describe('Last Light: the Respite', () => {
  function respite(): LlState {
    let st = started(2)
    st.players.p0.tally = { ...st.players.p0.tally, power: 99, madness: 9, devour: 9, undying: 9, colours: { yellow: 9, red: 9, black: 9 } }
    st = resolveRound(allEnd(st))!
    expect(st.phase).toBe('respite')
    return st
  }
  it('thin: a card into your Crypt; one free', () => {
    let st = respite()
    const [a, b] = st.players.p0.deck
    st = llThin(st, 'p0', a)!
    expect(st.players.p0.crypt).toContain(a)
    expect(st.players.p0.deck).not.toContain(a)
    expect(llThin(st, 'p0', b)).toBeNull()
  })
  it('a Weapon goes into the deck of whoever claims it; the reward card too', () => {
    let st = respite()
    const foe = st.spoils
    st = llWeapon(st, 'p1', true)!
    const pick = st.players.p1.rewards[1]
    st = llPickReward(st, 'p1', pick)!
    for (const id of st.seatOrder) st = llRespiteDone(st, id)!
    const battery = st.battery
    st = nextFight(st)!
    const all = (id: string) => [...st.players[id].deck, ...st.players[id].hand]
    expect(all('p1').some(c => c.startsWith(foe + '#'))).toBe(true)
    expect(all('p1')).toContain(pick)
    expect(st.battery).toBe(battery)
  })
  it('unclaimed, the foe is a Trophy: its VP in Charge', () => {
    let st = respite()
    const vp = cardOf(st.spoils).vp ?? 1
    for (const id of st.seatOrder) st = llRespiteDone(st, id)!
    const battery = st.battery
    st = nextFight(st)!
    expect(st.battery).toBe(battery + vp)
  })
})

describe('Last Light: whole runs, played by the bot', () => {
  function playOut(n: number, seed: number) {
    let st = lobby(n)
    st.seed = seed
    st = startLl(st)!
    const mainInsts = new Set(st.mainDeck)
    let guard = 0
    while (st.phase !== 'won' && st.phase !== 'lost' && guard++ < 5000) {
      let moved = false
      for (const id of st.seatOrder) {
        const next = botMove(st, id)
        if (next) { st = next; moved = true }
      }
      if (!moved) {
        const host = llHostStep(st)
        if (!host) throw new Error('stuck in ' + st.phase)
        st = host
      }
      // no card lost or copied: every main-deck card is in exactly one place
      const where = [...st.mainDeck, ...st.lineUp, ...seated(st).flatMap(p => [...p.deck, ...p.hand, ...p.discard, ...p.crypt, ...p.inPlay, ...p.rewards, ...p.reserve])]
      expect(new Set(where).size).toBe(where.length)
      for (const c of mainInsts) if (!where.includes(c)) throw new Error('lost ' + c)
    }
    expect(['won', 'lost']).toContain(st.phase)
    return st
  }
  it('solo, to the end', () => { for (const seed of [1, 2, 3]) playOut(1, seed) })
  it('four players, to the end', () => { for (const seed of [4, 5]) playOut(4, seed) })
})

describe('Last Light: review fixes', () => {
  /** Play the solo run with the bot, calling `at` at the start of every fight's first round. */
  function soloRun(at: (st: LlState) => void) {
    let st = started(1)
    let seen = -1
    for (let k = 0; k < 600 && st.phase !== 'won' && st.phase !== 'lost'; k++) {
      if (st.phase === 'play' && st.fight?.round === 1 && st.at !== seen) { seen = st.at; at(st) }
      const next = llHostStep(st) ?? botMove(st, 'p0')
      if (!next) break
      st = next
    }
    return seen
  }
  it('every fight starts with a full Line-Up, the carried-over cards next out', () => {
    let fights = 0
    soloRun(st => {
      fights++
      expect(st.lineUp).toHaveLength(5)
      const out = nextOut(st)
      // the oldest are the cards carried over from the last fight (age 0), never this fight's newest
      const ages = out.map(c => st.lineAge[st.lineUp.indexOf(c)])
      expect(Math.max(...ages)).toBeLessThanOrEqual(Math.min(...st.lineAge.filter((_, i) => !out.includes(st.lineUp[i]))))
    })
    expect(fights).toBeGreaterThan(1)
  })
  it('Relic: a colour played while dark stays dark, and earns no Bond credit', () => {
    let st = started(1)
    st.fight!.foe = 'wlSvRelic'
    st.fight!.clock = 9
    st.players.p0.tally.seen = { red: 1 }
    st.players.p0.tally.colours = { red: 1 }
    st = resolveRound(allEnd(st))!
    if (st.phase === 'react') st = applyReactions(llReact(st, 'p0', 'take')!)!
    expect(st.dark).toContain('red')
    // next round red is played again, dark: no credit, but still dark after
    const p = st.players.p0
    p.tally.seen = { red: 1 }
    expect(p.tally.colours.red ?? 0).toBe(0)
    st = resolveRound(allEnd(st))!
    expect(st.dark).toContain('red')
  })
  it('four players: no commander is dealt twice', () => {
    const st = startLl(lobby(4))!
    const all = seated(st).flatMap(p => p.offer)
    expect(all.length).toBeGreaterThanOrEqual(4)
    expect(new Set(all).size).toBe(all.length)
    const three = seated(startLl(lobby(3))!).flatMap(p => p.offer)
    expect(three).toHaveLength(6)
    expect(new Set(three).size).toBe(6)
  })
  it('a player away past the grace period is stood in for at every gate; a connected one is not', () => {
    // muster: the first commander
    let st = startLl(lobby(2))!
    st = pickCommander(st, 'p0', st.players.p0.offer[0])!
    expect(llHostStep(st)).toBeNull()
    expect(llHostStep(st, ['p1'])).toBeNull()               // still connected: no stand-in
    st.players.p1.connected = false
    st = llHostStep(st, ['p1'])!
    expect(st.phase).toBe('play')
    expect(st.players.p1.commander).toBe(startLl(lobby(2))!.players.p1.offer[0])
    // play: done
    st = llEndRound(st, 'p0')!
    expect(llHostStep(st)).toBeNull()
    st.fight!.foe = 'wlArkillo'
    st.fight!.clock = 9
    st = llHostStep(st, ['p1'])!
    expect(st.fight!.round).toBe(2)
    // react: take it
    if (st.phase === 'react') {
      st = llReact(st, 'p0', 'take') ?? st
      if (st.phase === 'react') {
        expect(applyReactions(st)).toBeNull()
        st = llHostStep(st, ['p1'])!
      }
    }
    expect(st.phase).toBe('play')
    // respite: ready with no pick
    st.fight!.clock = 1
    st.players.p0.tally = { ...st.players.p0.tally, power: 99 }
    st = llHostStep(llEndRound(st, 'p0')!, ['p1'])!
    expect(st.phase).toBe('respite')
    st = llRespiteDone(st, 'p0')!
    expect(llHostStep(st)).toBeNull()
    const deckBefore = st.players.p1.deck.length
    st = llHostStep(st, ['p1'])!
    expect(st.phase).toBe('play')
    expect(st.players.p1.deck.length + st.players.p1.hand.length).toBe(deckBefore)
  })
  it('END ROUND cannot be taken back once every seat is done', () => {
    let st = started(2)
    st = llEndRound(st, 'p0')!
    expect(llUndoEnd(st, 'p0')).not.toBeNull()
    st = llEndRound(st, 'p1')!
    expect(llUndoEnd(st, 'p0')).toBeNull()
  })
})
