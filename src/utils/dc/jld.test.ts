import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  answerDc, answerNext, baseId, buildDcPlayer, buildInitialDcState, buyCard, canAct, cardOf, dcAbilities, endTurn, normalizeDc, settleDc, waitingOn,
  ownedCards, playCard, priceOf, setDcOptions, startDc, undoTo, undoable, activateDcAbility,
} from '../dcLogic'
import { JLD_MAIN_DECK, JLD_TRANSFORMED } from '../../data/dcJldCards'
import * as cardsMod from '../../data/dcJldCards'
import { moveOwn, nemesisCounts } from './jld'
import { happenedTo, logLine, newsHead, shownItem, untouchedBy } from '../../components/dc/view'

function lobby(n: number, length: DcState['length'] = 'standard'): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return setDcOptions(st, 'jld', length)!
}

/** Everyone keeps their first character; the turn is p0's. */
function started(n: number, seed = 7, length: DcState['length'] = 'standard'): DcState {
  let st = startDc(lobby(n, length), seed)!
  for (const pid of st.seatOrder) st = answerDc(st, pid, { cards: [], option: st.pending!.prompts[pid].options![0].id }) ?? st
  st.turn!.pid = 'p0'
  // a character whose ability is only used by choice, so it doesn't change what a test expects
  for (const pid of st.seatOrder) st.players[pid].hero = 'madameXanaduCharacter'
  return st
}

/** A started game with these hands. */
function table(hands: Record<string, string[]>, n = 2): DcState {
  const st = started(n)
  for (const [pid, hand] of Object.entries(hands)) st.players[pid].hand = hand
  return st
}

function allCards(st: DcState): string[] {
  const out = [...st.mainDeck, ...st.lineUp.filter(Boolean), ...st.kicks, ...st.weaknesses, ...st.superVillains, ...st.destroyed, ...(st.transformZone ?? [])]
  for (const id of st.seatOrder) out.push(...ownedCards(st.players[id]))
  if (st.turn) out.push(...st.turn.played, ...st.turn.borrowed.filter(b => !b.control).map(b => b.inst))
  return out
}

function lcg(seed: number) {
  let s = seed >>> 0
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
}

function randomAnswer(pr: DcPrompt, r: () => number): DcAnswer {
  if (pr.kind === 'option') return { cards: [], option: pr.options![Math.floor(r() * pr.options!.length)].id }
  const counts = pr.counts ?? Array.from({ length: pr.max - pr.min + 1 }, (_, i) => pr.min + i)
  const n = counts[Math.floor(r() * counts.length)]
  const pool = [...pr.cards]
  const cards: string[] = []
  const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
  while (cards.length < n && pool.length) {
    const c = pool.splice(Math.floor(r() * pool.length), 1)[0]
    if (pr.distinct && cards.some(x => key(x) === key(c))) continue
    cards.push(c)
  }
  // a distinct prompt can't always reach n: top up isn't possible, so fall back to the fewest allowed
  if (cards.length < pr.min) return { cards: cards.slice(0, pr.min) }
  return { cards }
}

const answerSomeone = (st: DcState, r: () => number) => {
  const next = answerNext(st, pr => randomAnswer(pr, r))
  if (!next) throw new Error(`a random answer was refused: ${JSON.stringify(st.pending ?? st.bg?.pending).slice(0, 300)}`)
  return next
}

describe('Justice League Dark: setting up', () => {
  it('deals two characters each, starting decks, the stacks, the Line-Up and the Nemeses by level', () => {
    let st = startDc(lobby(4), 42)!
    expect(st.set).toBe('jld')
    expect(st.turn).toBeUndefined()
    for (const id of st.seatOrder) {
      const p = st.players[id]
      expect(p.dealt).toHaveLength(2)
      expect(p.hand).toHaveLength(5)
      expect(ownedCards(p).map(baseId).sort()).toEqual(['incantation', ...Array(6).fill('punchJld'), 'sealedDefense', 'vulnerabilityJld', 'vulnerabilityJld'].sort())
    }
    expect(st.lineUp.filter(Boolean)).toHaveLength(5)
    expect(st.kicks).toHaveLength(12)
    expect(st.transformZone).toHaveLength(32)
    expect(st.superVillains.map(c => cardOf(c).level)).toEqual([1, 2, 2, 2, 3, 3, 4])
    expect(st.pending!.cont.card).toBe('_setup')
    for (const id of st.seatOrder) st = answerDc(st, id, { cards: [], option: st.players[id].dealt![1] })!
    expect(st.turn).toBeDefined()
    for (const id of st.seatOrder) { expect(st.players[id].hero).toBeTruthy(); expect(st.players[id].dealt).toBeUndefined() }
  })

  it('sizes the Nemesis stack by length and players (rulebook pp. 5, 12)', () => {
    expect(nemesisCounts('standard', 4)).toEqual([1, 3, 2, 1])
    expect(nemesisCounts('short', 4)).toEqual([1, 3, 2, 0])
    expect(nemesisCounts('extended', 4)).toEqual([1, 4, 3, 1])
    expect(nemesisCounts('standard', 5)).toEqual([1, 3, 1, 1])
    expect(startDc(lobby(5, 'extended'), 3)!.superVillains).toHaveLength(8)
    expect(startDc(lobby(3, 'short'), 3)!.superVillains).toHaveLength(6)
  })
})

describe('Justice League Dark: the rulebook examples', () => {
  it('Billy Batson Transforms into Shazam! from the Transformation Zone, into the hand (p. 11)', () => {
    let st = table({ p0: ['billyBatsonChosen#0', 'wordOfPower#0'] })
    st = playCard(st, 'p0', 'billyBatsonChosen#0')!
    expect(st.pending!.prompts.p0.options!.map(o => o.id)).toEqual(['transform', 'otherwise'])
    st = answerDc(st, 'p0', { cards: [], option: 'transform' })!
    // the only Super Power is discarded without asking; Word of Power's blue banner draws a card
    const p = st.players.p0
    expect(p.scorePile).toContain('billyBatsonChosen#0')
    expect(p.hand.some(c => baseId(c) === 'shazamChampionOfMagic')).toBe(true)
    expect(p.discard).toContain('wordOfPower#0')
    expect(st.log.some(e => e.kind === 'draw' && e.source === 'wordOfPower#0')).toBe(true)
  })

  it('not Transforming gives the Otherwise text', () => {
    let st = table({ p0: ['billyBatsonChosen#0', 'wordOfPower#0'] })
    st = answerDc(playCard(st, 'p0', 'billyBatsonChosen#0')!, 'p0', { cards: [], option: 'otherwise' })!
    expect(st.turn!.power).toBe(1)
    const without = playCard(table({ p0: ['billyBatsonChosen#0'] }), 'p0', 'billyBatsonChosen#0')!
    expect(without.pending).toBeUndefined()
    expect(without.turn!.power).toBe(1)
  })

  it('Shazam! Reverts with no Super Power in the discard pile, keeping his Power; Billy comes back from the score pile (p. 11)', () => {
    let st = table({ p0: ['shazamChampionOfMagic#0'] })
    st.transformZone = st.transformZone!.filter(c => c !== 'shazamChampionOfMagic#0')
    st.players.p0.scorePile = ['billyBatsonChosen#0']
    st.players.p0.discard = []
    st = playCard(st, 'p0', 'shazamChampionOfMagic#0')!
    expect(st.turn!.power).toBe(3)
    expect(st.players.p0.scorePile).toEqual(['shazamChampionOfMagic#0'])
    expect(st.players.p0.discard).toEqual(['billyBatsonChosen#0'])
  })

  it('Word of Power: played it makes Power; Sealed it draws (p. 10)', () => {
    let st = table({ p0: ['wordOfPower#0', 'papaMidnite#0'] })
    st = playCard(st, 'p0', 'wordOfPower#0')!
    expect(st.turn!.power).toBe(2)
    expect(st.log.some(e => e.kind === 'draw')).toBe(false)
    st = table({ p0: ['papaMidnite#0', 'wordOfPower#0'] })
    st = answerDc(playCard(st, 'p0', 'papaMidnite#0')!, 'p0', { cards: ['wordOfPower#0'] })!
    expect(st.players.p0.scorePile).toContain('wordOfPower#0')
    // Word of Power drew one, Papa Midnite one more (it cost 4)
    expect(st.players.p0.hand).toHaveLength(2)
  })

  it('Mordru\'s Reward Transforms without the condition, into the discard pile (p. 13)', () => {
    let st = table({ p0: [] })
    st.superVillains = ['mordru#0', ...st.superVillains.slice(1)]
    st.players.p0.discard = ['heartOfDarkness#0']
    st.turn!.power = 20
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    expect(st.players.p0.scorePile).toContain('mordru#0')
    st = answerDc(st, 'p0', { cards: ['heartOfDarkness#0'] })!
    expect(st.players.p0.scorePile).toContain('heartOfDarkness#0')
    expect(st.players.p0.discard.some(c => baseId(c) === 'eclipsoPossessor')).toBe(true)
  })

  it('Enchantress Transforms as a Defense and the attacker Seals the Attack card (p. 13)', () => {
    let st = table({ p0: ['dreamstone#0'], p1: ['enchantressDzamor#0'] })
    st = playCard(st, 'p0', 'dreamstone#0')!
    st = settleDc(answerDc(st, 'p1', { cards: ['enchantressDzamor#0'] })!)!
    expect(st.players.p1.scorePile).toContain('enchantressDzamor#0')
    expect(st.players.p1.hand.some(c => baseId(c) === 'juneMooneFreelancer')).toBe(true)
    expect(st.players.p0.scorePile).toContain('dreamstone#0')
    expect(st.players.p1.discard.some(c => baseId(c) === 'weaknessJld')).toBe(false)
  })

  it('Black Adam takes cards of different types only; Mystic Ritual and Weakness have none (p. 13)', () => {
    let st = table({ p0: ['blackAdamCorrupted#0'] })
    st.players.p0.discard = ['ankhPortal#0', 'ankhPortal#1', 'mysticRitual#0', 'weaknessJld#0', 'ember#0']
    st = playCard(st, 'p0', 'blackAdamCorrupted#0')!
    const pr = st.pending!.prompts.p0
    expect([...pr.cards].sort()).toEqual(['ankhPortal#0', 'ankhPortal#1', 'ember#0'])
    expect(answerDc(st, 'p0', { cards: ['ankhPortal#0', 'ankhPortal#1'] })).toBeNull()
    st = answerDc(st, 'p0', { cards: ['ankhPortal#0', 'ember#0'] })!
    expect([...st.players.p0.hand].sort()).toEqual(['ankhPortal#0', 'ember#0'])
    expect(st.turn!.power).toBe(0)
  })

  it('Zatanna Zatara plays the bottom card twice, but not if it left play (p. 14)', () => {
    let st = table({ p0: ['zatannaZataraJld#0'] })
    st.players.p0.deck = ['punchJld#90', 'nickNecro#0']
    st = playCard(st, 'p0', 'zatannaZataraJld#0')!
    expect(st.turn!.power).toBe(2 + 1 + 1)
    st = table({ p0: ['zatannaZataraJld#0'] })
    st.players.p0.deck = ['witchmarkedManitouDawn#0']
    st = playCard(st, 'p0', 'zatannaZataraJld#0')!
    st = answerDc(st, 'p0', { cards: [], option: 'yes' })!
    expect(st.players.p0.scorePile).toContain('witchmarkedManitouDawn#0')
    expect(st.pending).toBeUndefined()
    expect(st.turn!.power).toBe(4)
  })

  it('Nergal counts negative VP as none (p. 14)', () => {
    let st = table({ p0: ['nergal#0'], p1: [] })
    st.players.p1.deck = ['darkRaven#0']
    const w = st.weaknesses.length
    st = playCard(st, 'p0', 'nergal#0')!
    expect(st.weaknesses.length).toBe(w)
  })

  it('Ragman Seals one card a turn, cheaper than the Hero or Equipment played (p. 14)', () => {
    let st = table({ p0: ['khalidNassour#0'] })
    st.players.p0.hero = 'ragman'
    st.lineUp = ['ember#0', 'nickNecro#0', 'kentNelson#0', 'ankhPortal#0', 'dreamstone#0']
    st = playCard(st, 'p0', 'khalidNassour#0')!
    expect(dcAbilities(st, 'p0').find(x => x.key === 'ragman')!.ready).toBe(true)
    st = activateDcAbility(st, 'p0', 'ragman')!
    expect([...st.pending!.prompts.p0.cards].sort()).toEqual(['ember#0', 'nickNecro#0'])
    st = answerDc(st, 'p0', { cards: ['ember#0'] })!
    expect(st.players.p0.scorePile).toEqual(['ember#0'])
    expect(st.turn!.power).toBe(2 + 1) // Ragman: +1 for Sealing a Villain
    expect(dcAbilities(st, 'p0').find(x => x.key === 'ragman')!.ready).toBe(false)
  })

  it('a Weakness is played to return it, discarding two other cards', () => {
    expect(playCard(table({ p0: ['weaknessJld#0', 'punchJld#90'] }), 'p0', 'weaknessJld#0')).toBeNull()
    let st = table({ p0: ['weaknessJld#0', 'punchJld#90', 'punchJld#91'] })
    const w = st.weaknesses.length
    st = playCard(st, 'p0', 'weaknessJld#0')!
    expect(st.players.p0.hand).toEqual([])
    expect(st.weaknesses.length).toBe(w + 1)
    expect(st.players.p0.discard).toEqual(expect.arrayContaining(['punchJld#90', 'punchJld#91']))
  })

  it('Surge grows the Line-Up past five; the end of the turn only tops it up to five', () => {
    let st = table({ p0: ['soulSiphon#0'] })
    st = playCard(st, 'p0', 'soulSiphon#0')!
    st = answerDc(st, 'p0', { cards: [] })!
    expect(st.lineUp.filter(Boolean)).toHaveLength(6)
    st.turn!.power = 30
    st = buyCard(st, 'p0', { from: 'lineUp', inst: st.lineUp[0] })!
    st = endTurn(st, 'p0')!
    expect(st.lineUp).toHaveLength(5)
    expect(st.lineUp.every(Boolean)).toBe(true)
  })

  it('a defeated Nemesis goes to the score pile, and its Reward follows', () => {
    let st = table({ p0: [] })
    st.superVillains = ['enchantress#0', ...st.superVillains.slice(1)]
    st.turn!.power = 8
    const before = ownedCards(st.players.p1).length
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    expect(st.players.p0.scorePile).toEqual(['enchantress#0'])
    expect(ownedCards(st.players.p1).length).toBe(before + 1)
    expect(priceOf(st, { from: 'superVillain' })).toBeNull()
  })

  it('an unavoidable First Appearance asks for no Defense', () => {
    let st = table({ p0: [], p1: ['defend#0', 'traci13#0'] })
    st.superVillains = ['upsideDownMan#0']
    st.svFaceUp = false
    st.players.p1.scorePile = ['ember#0']
    st = endTurn(st, 'p0')!
    const pr = st.pending?.prompts.p1
    expect(pr?.kind).toBe('choose')
    expect(pr?.cardId).toBe('upsideDownMan')
  })

  it('the end counts the score pile, and splits it out', () => {
    let st = table({ p0: [] })
    st.players.p0.scorePile = ['hecate#0', 'weaknessJld#3']
    st.superVillains = []
    st.svFaceUp = false
    st = endTurn(st, 'p0')!
    expect(st.phase).toBe('ended')
    const s = st.scores!.find(x => x.pid === 'p0')!
    expect(s.pileVp).toBe(4 - 2)
    expect(s.superVillains).toBe(1)
  })

  it('a borrowed Location that is Sealed goes back to its owner at the end of the turn (p. 13, Floronic Man)', () => {
    let st = table({ p0: ['houdiniKey#60', 'floronicManWoodrue#60', 'punchJld#60'] })
    st.players.p1.locations = ['myrra#60']
    st = playCard(st, 'p0', 'houdiniKey#60')!
    st = answerDc(st, 'p0', { cards: ['myrra#60'] })!
    st = playCard(st, 'p0', 'floronicManWoodrue#60')!
    st = answerDc(st, 'p0', { cards: [], option: 'transform' })!
    expect(st.players.p0.scorePile).toContain('myrra#60')
    expect(st.players.p1.locations).not.toContain('myrra#60')
    st = endTurn(st, 'p0')!
    expect(st.players.p0.scorePile).not.toContain('myrra#60')
    expect(st.players.p1.locations).toContain('myrra#60')
  })

  it('a card Incorporeal plays goes back to the Line-Up when it leaves play, instead of being Sealed', () => {
    let st = table({ p0: ['incorporeal#60', 'punchJld#60'] })
    st.lineUp = ['witchmarkedManitouDawn#60', 'ember#60', 'nickNecro#60', 'ankhPortal#60', 'dreamstone#60']
    const w = st.weaknesses.length
    st = playCard(st, 'p0', 'incorporeal#60')!
    st = answerDc(st, 'p0', { cards: ['witchmarkedManitouDawn#60'] })!
    st = answerDc(st, 'p0', { cards: [], option: 'yes' })!
    expect(st.players.p0.scorePile).not.toContain('witchmarkedManitouDawn#60')
    expect(st.lineUp[0]).toBe('witchmarkedManitouDawn#60')
    expect(st.weaknesses.length).toBe(w)   // not Sealed, so no Weakness for anyone
  })

  it('survives a trip through Firebase', () => {
    const st = started(3)
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect(back.set).toBe('jld')
    expect(back.transformZone).toEqual(st.transformZone)
  })
})

describe('Justice League Dark: whole games', () => {
  it('random games always end, and no card is ever lost or copied', () => {
    const lengths: DcState['length'][] = ['standard', 'short', 'extended']
    let abilitiesUsed = 0
    for (let g = 0; g < 60; g++) {
      const r = lcg(g + 101)
      const n = 2 + (g % 4)
      let st = startDc(lobby(n, lengths[g % 3]), g * 7919 + 5)!
      const count = JLD_MAIN_DECK.reduce((t, c) => t + c.copies, 0) + JLD_TRANSFORMED.reduce((t, c) => t + c.copies, 0) + 12 + 16
        + st.superVillains.length + n * 10
      let moves = 0
      const stack: DcState[] = []
      while (st.phase === 'playing') {
        if (++moves > 8000) throw new Error(`game ${g} did not end`)
        // an attack being answered: sometimes its target answers, sometimes the attacker plays on meanwhile
        if (waitingOn(st).length && (!canAct(st, st.turn?.pid ?? '') || r() < 0.5)) st = answerSomeone(st, r)
        else {
          const pid = st.turn!.pid
          const p = st.players[pid]
          const roll = r()
          let next: DcState | null = null
          const ready = dcAbilities(st, pid).filter(a => a.ready)
          if (roll > 0.93 && stack.length) next = undoTo(stack.pop()!, st, pid)
          else if (ready.length && roll < 0.1) { next = activateDcAbility(st, pid, ready[Math.floor(r() * ready.length)].key); if (next) abilitiesUsed++ }
          else if (p.hand.length && roll < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
          else if (roll < 0.93) {
            const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
            const ok = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
            if (ok.length) next = buyCard(st, pid, ok[Math.floor(r() * ok.length)])
          }
          const after = next ?? (canAct(st, pid) ? endTurn(st, pid) : null) ?? st
          if (next && after.turn?.pid === pid && !(roll > 0.93) && undoable(st, after, pid)) stack.push(st)
          else if (!(next && roll > 0.93)) stack.length = 0
          st = after
        }
        const all = allCards(st)
        if (new Set(all).size !== all.length) throw new Error(`game ${g}, move ${moves}: a card is in two places: ${all.filter((c, i) => all.indexOf(c) !== i)}`)
        if (all.length !== count) throw new Error(`game ${g}, move ${moves}: ${all.length} cards, expected ${count}; last log ${JSON.stringify(st.log.slice(-4))}`)
      }
      expect(st.winners!.length).toBeGreaterThan(0)
      expect(st.scores).toHaveLength(n)
    }
    expect(abilitiesUsed).toBeGreaterThan(20)
  }, 300_000)
})

describe('Justice League Dark: every card', () => {
  it('each card, played on a busy table with random answers, settles and loses or copies nothing', () => {
    const { JLD_STARTERS, MYSTIC_RITUAL, JLD_NEMESES, JLD_CHARACTERS } = cardsMod
    const ids = [...JLD_MAIN_DECK, ...JLD_TRANSFORMED, ...JLD_STARTERS, MYSTIC_RITUAL].map(c => c.id)
    for (const id of ids) {
      for (let k = 0; k < 6; k++) {
        const r = lcg(k * 31 + id.length)
        let st = started(3, 11 + k)
        st.players.p0.hero = JLD_CHARACTERS[k % JLD_CHARACTERS.length].id
        // a busy table: every pile has something of each kind
        const pool = shuffleWith(r, [...st.mainDeck])
        const take = (n: number) => pool.splice(0, n).map(c => { st.mainDeck.splice(st.mainDeck.indexOf(c), 1); return c })
        const inst = `${id}#88`
        st.players.p0.hand = [inst, ...take(4)]
        st.players.p0.discard = take(6)
        st.players.p0.scorePile = [...take(6), 'hecate#9']
        st.players.p0.locations = take(1)
        st.players.p1.hand = [...take(3), 'defend#77', 'magicalShield#77']
        st.players.p1.locations = ['myrra#77']
        st.players.p2.discard = take(3)
        st.turn!.power = 6
        const count = allCards(st).length
        let next = playCard(st, 'p0', inst)
        if (!next) continue // e.g. a Weakness without two other cards
        st = next
        for (let i = 0; i < 60 && waitingOn(st).length; i++) st = answerSomeone(st, r)
        expect(waitingOn(st), `${id}: still asking`).toEqual([])
        const all = allCards(st)
        expect(new Set(all).size, `${id}: a card in two places`).toBe(all.length)
        expect(all.length, `${id}: cards lost or copied`).toBe(count)
        next = endTurn(st, 'p0')
        if (next) st = next
        for (let i = 0; i < 60 && waitingOn(st).length; i++) st = answerSomeone(st, r)
        expect(allCards(st).length, `${id}: after the turn`).toBe(count)
      }
    }
    // every Nemesis's Reward and First Appearance
    for (const nem of JLD_NEMESES) {
      for (let k = 0; k < 4; k++) {
        const r = lcg(k * 7 + nem.id.length)
        let st = started(3, 21 + k)
        st.superVillains = [`${nem.id}#0`, ...st.superVillains.filter(c => c !== `${nem.id}#0`)]
        for (const pid of st.seatOrder) { st.players[pid].discard = st.mainDeck.splice(0, 5); st.players[pid].scorePile = st.mainDeck.splice(0, 6) }
        st.turn!.power = 20
        const count = allCards(st).length
        st = buyCard(st, 'p0', { from: 'superVillain' })!
        for (let i = 0; i < 60 && waitingOn(st).length; i++) st = answerSomeone(st, r)
        // the next one up is this Nemesis again, face down: its First Appearance at the end of the turn
        st.superVillains.unshift(st.players.p0.scorePile.splice(st.players.p0.scorePile.indexOf(`${nem.id}#0`), 1)[0])
        st = endTurn(st, 'p0')!
        for (let i = 0; i < 60 && waitingOn(st).length; i++) st = answerSomeone(st, r)
        expect(waitingOn(st), `${nem.id}: still asking`).toEqual([])
        const all = allCards(st)
        expect(new Set(all).size, `${nem.id}: a card in two places`).toBe(all.length)
        expect(all.length, `${nem.id}: cards lost or copied`).toBe(count)
      }
    }
  })
})

function shuffleWith<T>(r: () => number, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

describe('Justice League Dark: attacks on every phone at once', () => {
  it('two Defenses that ask something ask together, and each player carries on with their own', () => {
    let st = started(3, 9)
    st.players.p0.hand = ['dreamstone#0']
    st.players.p1.hand = ['raeppasid#0']
    st.players.p2.hand = ['khalidNassour#0']
    st.players.p1.discard = ['ember#0']
    st.players.p2.discard = ['nickNecro#0']
    st = playCard(st, 'p0', 'dreamstone#0')!
    expect(canAct(st, 'p0')).toBe(true)
    st = answerDc(st, 'p1', { cards: ['raeppasid#0'] })!
    st = settleDc(answerDc(st, 'p2', { cards: ['khalidNassour#0'] })!)!
    expect(waitingOn(st).sort()).toEqual(['p1', 'p2'])
    st = answerDc(st, 'p1', { cards: ['ember#0'] })!
    st = settleDc(answerDc(st, 'p2', { cards: ['nickNecro#0'] })!)!
    expect(st.players.p1.deck[st.players.p1.deck.length - 1]).toBe('ember#0')
    expect(st.players.p2.scorePile).toContain('nickNecro#0')
    expect(st.bg).toBeUndefined()
  })
})

describe('Justice League Dark: an Attack that did something to you is never NOT A SCRATCH!', () => {
  it('Possession: the card you revealed counts, though the attacker played another card before you answered', () => {
    let st = table({ p0: ['possession#0', 'punchJld#90'], p1: ['deadman#0', 'nergal#0'] })
    st = playCard(st, 'p0', 'possession#0')!
    st = settleDc(st) ?? st
    const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    expect(untouchedBy(st, 'p1', hit.n)).toBe('going')
    // attacks run on their own track: the attacker plays on while p1 chooses what to reveal
    st = playCard(st, 'p0', 'punchJld#90')!
    st = answerDc(st, 'p1', { cards: ['deadman#0'] })!
    st = settleDc(st) ?? st
    for (let i = 0; i < 3 && waitingOn(st).includes('p0'); i++) st = answerDc(st, 'p0', { cards: [], none: true })!
    const play = st.log.find(e => e.kind === 'play' && e.card === 'punchJld#90')!
    const shown = st.log.find(e => e.kind === 'show' && e.by === 'p1' && e.card === 'deadman#0')!
    expect(shown.n).toBeGreaterThan(play.n)
    expect(play.n).toBeGreaterThan(hit.n)
    // ... and a card only shown is its own news (YOU REVEALED!), never NOT A SCRATCH!
    const what = untouchedBy(st, 'p1', hit.n)
    expect(typeof what).toBe('object')
    expect((what as { shown?: { card: string }[] }).shown?.map(c => c.card)).toEqual(['deadman#0'])
  })
  it('Possession with nothing to reveal did nothing', () => {
    let st = table({ p0: ['possession#0'], p1: ['punchJld#91'] })
    st = playCard(st, 'p0', 'possession#0')!
    st = settleDc(st) ?? st
    for (let i = 0; i < 3 && waitingOn(st).length; i++) st = answerNext(st, () => ({ cards: [], none: true }))!
    const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    expect(typeof untouchedBy(st, 'p1', hit.n)).toBe('object')
    expect((untouchedBy(st, 'p1', hit.n) as { shown?: unknown }).shown).toBeUndefined()
  })
})

describe('Justice League Dark: a card taken back says where it came from', () => {
  it('from play, from the score pile, from the discard pile', () => {
    for (const [from, words, logWords] of [['played', 'from play', 'their cards in play'], ['scorePile', 'from your score pile', 'their score pile'], ['discard', 'from your discard pile', 'their discard pile']] as const) {
      const st = table({ p0: [], p1: [] })
      // Ben's card, taken back on Ann's turn (a First Appearance or an Attack made him): in play it is one he played
      for (const e of st.log) if (e.kind === 'turn') e.by = 'p0'
      if (from === 'played') { st.turn!.pid = 'p1'; st.turn!.played.push('punchJld#90') } else st.players.p1[from].push('punchJld#90')
      const at = st.logCount
      expect(moveOwn(st, 'p1', 'punchJld#90', 'hand')).toBe(true)
      const e = st.log.find(x => x.n > at && x.kind === 'take')!
      expect(e.from).toBe(from)
      const news = happenedTo(st, 'p1', at, new Set())
      expect(news.map(x => x.line), from).toEqual([`Punch came back into your hand ${words}.`])
      expect(logLine(st, e), from).toBe(`Ben took Punch from ${logWords}.`)
    }
  })
})

describe('Justice League Dark: Deadman plays the top card of your deck', () => {
  it('says who played which card, and that it comes back: after the turn it is back on your deck', () => {
    let st = table({ p0: ['nergal#0'], p1: [] })
    for (const e of st.log) if (e.kind === 'turn') e.by = 'p0'
    st.players.p0.hero = 'deadmanCharacter'
    st.players.p1.deck.unshift('punchJld#90')
    const from = st.logCount
    st = activateDcAbility(st, 'p0', 'deadmanCharacter')!
    for (let i = 0; i < 4 && waitingOn(st).includes('p0'); i++) st = answerNext(st, pr => (pr.kind === 'option' ? { cards: [], option: 'p1' } : { cards: [pr.cards[0]] }))!
    st = settleDc(st) ?? st
    expect(st.log.some(e => e.kind === 'play' && e.by === 'p0' && e.card === 'punchJld#90')).toBe(true)
    expect(st.players.p1.deck).not.toContain('punchJld#90')
    let news = happenedTo(st, 'p1', from, new Set())
    expect(news).toHaveLength(1)
    expect(news[0]).toMatchObject({ fx: 'borrowed', card: 'punchJld#90', by: 'p0', source: 'Ann’s Deadman', srcCard: 'deadmanCharacter',
      line: 'Ann played your Punch, the top card of your deck. It goes back on top of your deck when Ann’s turn ends.' })
    expect(newsHead(news).title).toBe('YOUR CARD PLAYED!')
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 6 && waitingOn(st).length; i++) st = answerNext(st, () => ({ cards: [], none: true }))!
    expect(st.players.p1.deck[0] === 'punchJld#90' || st.players.p1.hand.includes('punchJld#90')).toBe(true)
    news = happenedTo(st, 'p1', from, new Set()).filter(x => x.fx === 'borrowed')
    if (st.players.p1.deck.includes('punchJld#90')) expect(news[0].line).toBe('Ann played your Punch, the top card of your deck. It is back on top of your deck.')
  })
})

describe('Justice League Dark: an Attack that only showed your card has its own news', () => {
  it('Nergal on a card with no VP: CARD SHOWN!, the card named, nothing came of it; with VP it is a hit', () => {
    let st = table({ p0: ['nergal#0'], p1: [] })
    st.players.p1.deck.unshift('punchJld#90')
    st = playCard(st, 'p0', 'nergal#0')!
    st = settleDc(st) ?? st
    const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    const atk = st.log.find(e => e.kind === 'attack')!
    const what = untouchedBy(st, 'p1', hit.n)
    if (typeof what !== 'object') throw new Error('expected the Attack to have finished: ' + what)
    expect(what.shown).toEqual([{ card: 'punchJld#90', note: 'No VP: no Weakness' }])
    const item = shownItem(st, 'p1', what, hit.n)
    expect(item.fx).toBe('shown')
    expect(item.atkN).toBe(atk.n)
    expect(item.line).toMatch(/Nergal turned over Punch.*Nothing else happened/)
    expect(item.meant).toMatch(/reveals the top card/i)
    expect(item.scratch).toBeUndefined()
    expect(newsHead([item]).title).toBe('CARD SHOWN!')
    // a card with VP: Weaknesses, so it's touched and the ordinary news
    let st2 = table({ p0: ['nergal#0'], p1: [] })
    st2.players.p1.deck.unshift('nergal#1')
    st2 = playCard(st2, 'p0', 'nergal#0')!
    st2 = settleDc(st2) ?? st2
    expect(untouchedBy(st2, 'p1', st2.log.find(e => e.kind === 'hit' && e.by === 'p1')!.n)).toBe('touched')
  })
})

describe('Justice League Dark: moves that had no news are logged and said', () => {
  it('Doctor Mist: the card you put under your deck', () => {
    let st = table({ p0: ['doctorMist#0'], p1: [] })
    for (const e of st.log) if (e.kind === 'turn') e.by = 'p0'
    st.players.p1.discard = ['punchJld#90', 'vulnerabilityJld#90']
    const from = st.logCount
    st = playCard(st, 'p0', 'doctorMist#0')!
    st = settleDc(st) ?? st
    const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    st = answerDc(st, 'p1', { cards: ['punchJld#90'] })!
    st = settleDc(st) ?? st
    expect(st.players.p1.deck[st.players.p1.deck.length - 1]).toBe('punchJld#90')
    const e = st.log.find(x => x.kind === 'bottom')!
    expect(e).toMatchObject({ by: 'p1', card: 'punchJld#90', from: 'discard' })
    expect(untouchedBy(st, 'p1', hit.n)).toBe('touched')
    // you picked it, but their card made you: it's news all the same
    const news = happenedTo(st, 'p1', from, new Set(['punchJld#90']))
    expect(news.map(x => x.fx)).toEqual(['bottom'])
    expect(news[0].line).toBe('Punch went from your discard pile to the bottom of your deck.')
    expect(news[0].tag?.[0]).toBe('■ UNDER DECK')
    expect(newsHead(news).title).toBe('UNDER YOUR DECK!')
    expect(logLine(st, e)).toBe('Ben put Punch on the bottom of their deck.')
    // Firebase: no undefined anywhere in the entry
    expect(Object.values(e).every(v => v !== undefined)).toBe(true)
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).log.find(x => x.kind === 'bottom')).toEqual(e)
  })

  it('Zatanna Zatara appears: two cards from your hand under your deck (the log keeps them private)', () => {
    let st = table({ p0: ['punchJld#80'], p1: ['punchJld#90', 'punchJld#91', 'vulnerabilityJld#90'] })
    st.players.p0.hand = ['punchJld#80', 'punchJld#81']
    st.superVillains = ['hecate#0', 'zatannaZataraNemesis#0']
    st.svFaceUp = true
    st.turn!.power = 30
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    for (let i = 0; i < 6 && waitingOn(st).includes('p0') && !st.turn!.ending; i++) st = answerNext(st, () => ({ cards: [], none: true })) ?? st
    const from = st.logCount
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 12 && waitingOn(st).length; i++) {
      st = answerNext(st, pr => (pr.kind === 'defend' ? { cards: [] } : pr.verb === 'BOTTOM' ? { cards: pr.cards.slice(0, pr.min) } : { cards: pr.cards.slice(0, pr.min), ...(pr.options ? { option: pr.options[0].id } : {}) })) ?? st
      st = settleDc(st) ?? st
    }
    const mine = st.log.filter(e => e.kind === 'bottom' && e.by === 'p1')
    expect(mine.length).toBe(2)
    expect(mine.every(e => e.from === 'hand')).toBe(true)
    const news = happenedTo(st, 'p1', from, new Set(mine.map(e => e.card!))).filter(x => x.fx === 'bottom')
    expect(news.length).toBe(2)
    expect(news[0].line).toMatch(/went from your hand to the bottom of your deck/)
    expect(logLine(st, mine[0])).toBe('Ben put a card from their hand on the bottom of their deck.')
  })

  it('Lord Satanus: Sealed Villains to the main deck; Polymorph: the card taken back; Doctor Destiny: shuffled in', () => {
    // Lord Satanus's own step, on a player it hit
    let st = table({ p0: [], p1: [] })
    for (const e of st.log) if (e.kind === 'turn') e.by = 'p0'
    st.players.p1.scorePile = ['ember#90', 'nickNecro#90']
    st.pending = { id: 1, prompts: {}, answers: { p1: { cards: ['ember#90', 'nickNecro#90'] } }, cont: { card: 'lordSatanus', step: 'fa2', by: '', data: { hits: ['p1'] } } }
    const from = st.logCount
    st = settleDc(st)!
    expect(st.mainDeck.slice(-2)).toEqual(['ember#90', 'nickNecro#90'])
    const gone = st.log.filter(e => e.kind === 'bottom')
    expect(gone).toMatchObject([{ by: 'p1', card: 'ember#90', to: 'mainDeck', from: 'scorePile' }, { by: 'p1', card: 'nickNecro#90', to: 'mainDeck', from: 'scorePile' }])
    const news = happenedTo(st, 'p1', from, new Set(['ember#90']))
    expect(news.map(x => x.fx)).toEqual(['unseal', 'unseal'])
    expect(news[0].line).toBe('Ember left your score pile for the bottom of the main deck.')
    expect(news[0].tag?.[0]).toBe('✕ LOST')
    expect(newsHead(news).title).toBe('SEALED CARD LOST!')

    // Polymorph: discard a card costing 4 or more, take a cost-0 card back
    let pm = table({ p0: ['polymorph#0'], p1: ['nergal#1'] })
    for (const e of pm.log) if (e.kind === 'turn') e.by = 'p0'
    pm.players.p1.discard = ['punchJld#90']
    const pmFrom = pm.logCount
    pm = playCard(pm, 'p0', 'polymorph#0')!
    pm = settleDc(pm) ?? pm
    // (a choice with one card to pick may answer itself)
    for (let i = 0; i < 4 && waitingOn(pm).includes('p1'); i++) pm = settleDc(answerNext(pm, pr => ({ cards: pr.cards.slice(0, pr.min) }))!) ?? pm
    expect(pm.players.p1.hand).toEqual(['punchJld#90'])
    expect(pm.log.find(e => e.kind === 'take')).toMatchObject({ by: 'p1', card: 'punchJld#90', from: 'discard' })
    const pmNews = happenedTo(pm, 'p1', pmFrom, new Set(['nergal#1', 'punchJld#90']))
    expect(pmNews.map(x => x.fx)).toEqual(['retrieve']) // (the discard you chose yourself is not news)
    expect(pmNews[0].line).toBe('Punch came back into your hand from your discard pile.')

    // Doctor Destiny's own step
    let dd = table({ p0: [], p1: [] })
    for (const e of dd.log) if (e.kind === 'turn') e.by = 'p0'
    dd.players.p1.discard = ['punchJld#90', 'vulnerabilityJld#90', 'incantation#90']
    dd.pending = { id: 1, prompts: {}, answers: { p1: { cards: ['punchJld#90', 'vulnerabilityJld#90', 'incantation#90'] } }, cont: { card: 'doctorDestiny', step: 'fa2', by: '', data: { hits: ['p1'] } } }
    const ddFrom = dd.logCount
    dd = settleDc(dd)!
    expect(dd.players.p1.discard).toEqual([])
    expect(dd.log.filter(e => e.kind === 'shuffleIn').map(e => e.card)).toEqual(['punchJld#90', 'vulnerabilityJld#90', 'incantation#90'])
    const ddNews = happenedTo(dd, 'p1', ddFrom, new Set(['punchJld#90']))
    expect(ddNews.map(x => x.fx)).toEqual(['shuffleIn', 'shuffleIn', 'shuffleIn'])
    expect(ddNews[0].line).toBe('Punch was shuffled from your discard pile into your deck.')
    expect(newsHead(ddNews).title).toBe('SHUFFLED IN!')
  })
})
