import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, buyCard, canAct, dcAbilities, dcPatch, endTurn, normalizeDc,
  ownedCards, playCard, priceOf, setDcBaseOptions, setDcOptions, startDc, waitingOn,
} from '../dcLogic'
import { MAIN_DECK } from '../../data/dcCards'
import { BN_HEROES, BN_MAIN_DECK, BN_SUPER_VILLAINS } from '../../data/dcBnCards'

function lobby(n: number, o: { bn?: boolean; draft?: boolean } = { bn: true }): DcState {
  let st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  st = setDcBaseOptions(st, o) as DcState
  return st
}

/** Every pick in the draft made: each picks the first hero left. */
const drafted = (st: DcState): DcState => {
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  return st
}

/** A Blackest Night game after the draft, the turn on p0 with these hands and heroes. */
function table(n: number, hands: Record<string, string[]>, heroes: Record<string, string> = {}, seed = 7): DcState {
  const st = drafted(startDc(lobby(n), seed) as DcState)
  st.turn!.pid = 'p0'
  for (const [pid, hand] of Object.entries(hands)) st.players[pid].hand = hand
  // Aquaman's ability adds nothing while playing, so the counts below are the cards' own
  for (const pid of st.seatOrder) st.players[pid].hero = heroes[pid] ?? 'aquaman'
  return st
}

/** Answer pid's prompt with these cards (or this option), and carry on. */
const answer = (st: DcState, pid: string, a: Partial<DcAnswer>) => answerDc(st, pid, { cards: [], ...a }) as DcState

function allCards(st: DcState): string[] {
  const out = [...st.mainDeck, ...st.lineUp.filter(Boolean), ...st.kicks, ...st.weaknesses, ...st.superVillains, ...st.destroyed]
  for (const id of st.seatOrder) out.push(...ownedCards(st.players[id]))
  if (st.turn) out.push(...st.turn.played, ...st.turn.borrowed.map(b => b.inst))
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
  for (let i = 0; i < n; i++) cards.push(pool.splice(Math.floor(r() * pool.length), 1)[0])
  return { cards }
}

describe('Blackest Night: the cards', () => {
  it('46 main-deck cards of 24, 3 Super-Villains, 2 heroes, every id its own', () => {
    expect(BN_MAIN_DECK).toHaveLength(24)
    expect(BN_MAIN_DECK.reduce((n, c) => n + c.copies, 0)).toBe(46)
    expect(BN_SUPER_VILLAINS).toHaveLength(3)
    expect(BN_HEROES.map(h => h.id)).toEqual(['firestorm', 'hawkman'])
    for (const c of [...BN_MAIN_DECK, ...BN_SUPER_VILLAINS]) expect(c.id.startsWith('bn')).toBe(true)
    const base = new Set(MAIN_DECK.map(c => c.name))
    for (const c of BN_MAIN_DECK) expect(base.has(c.name)).toBe(false)
  })
  it('each keyword flag matches the printed text', () => {
    for (const c of BN_MAIN_DECK) {
      expect(!!c.madness).toBe(/\bMadness \(/.test(c.text))
      expect(c.cycling).toBe(/Cycling (\d)/.exec(c.text)?.[1] ? Number(/Cycling (\d)/.exec(c.text)![1]) : undefined)
      expect(c.flashback).toBe(/Flashback (\d)/.exec(c.text)?.[1] ? Number(/Flashback (\d)/.exec(c.text)![1]) : undefined)
      expect(!!c.defense).toBe(/Defense:/.test(c.text))
      expect(!!c.attack).toBe(/Attack:/.test(c.text))
    }
  })
})

describe('Blackest Night: the deal and the draft', () => {
  it('shuffles its cards in, all three Super-Villains under Ra\'s al Ghul, and drafts the heroes', () => {
    const st = startDc(lobby(3), 11) as DcState
    expect(st.mainDeck.length + st.lineUp.filter(Boolean).length).toBe(MAIN_DECK.reduce((n, c) => n + c.copies, 0) + 46)
    expect(st.superVillains).toHaveLength(8)
    expect(st.superVillains[0]).toBe('rasAlGhul#0')
    for (const sv of BN_SUPER_VILLAINS) expect(st.superVillains).toContain(`${sv.id}#0`)
    expect(st.turn).toBeUndefined()
    expect(st.seatOrder.every(id => st.players[id].hero === '')).toBe(true)
    const pr = Object.values(st.pending!.prompts)[0]
    expect(pr.options).toHaveLength(9)
  })
  it('the first to pick plays last; every hero picked is gone from the next pick', () => {
    let st = startDc(lobby(4), 5) as DcState
    const order: string[] = []
    const seen: string[] = []
    while (st.pending?.cont.card === '_draft') {
      const [pid, pr] = Object.entries(st.pending.prompts)[0]
      order.push(pid)
      for (const h of seen) expect(pr.options!.map(o => o.id)).not.toContain(h)
      seen.push(pr.options![0].id)
      st = answer(st, pid, { option: pr.options![0].id })
    }
    expect(new Set(order).size).toBe(4)
    // turn order: the last to pick first, then round the table to the first to pick
    expect(st.turn!.pid).toBe(order[3])
    let s = st
    const turns = [s.turn!.pid]
    for (let i = 0; i < 3; i++) { s = endTurn(s, s.turn!.pid)!; while (waitingOn(s).length) s = answerNext(s, pr => ({ cards: pr.cards.slice(0, pr.min), ...(pr.options ? { option: pr.options[0].id } : {}) }))!; turns.push(s.turn!.pid) }
    expect(turns).toEqual([...order].reverse())
    expect(new Set(st.seatOrder.map(id => st.players[id].hero)).size).toBe(4)
  })
  it('the base set alone can draft from its seven; the Flash doesn\'t go first then', () => {
    let st = startDc(lobby(2, { draft: true }), 3) as DcState
    const first = Object.entries(st.pending!.prompts)[0]
    expect(first[1].options).toHaveLength(7)
    st = answer(st, first[0], { option: 'flash' })
    st = drafted(st)
    expect(st.turn!.pid).not.toBe(first[0])
    expect(st.mainDeck.some(c => c.startsWith('bn'))).toBe(false)
  })
  it('the lobby\'s options: on and off, and gone with another set', () => {
    let st = lobby(2, {})
    expect(st.bn).toBeUndefined()
    st = setDcBaseOptions(st, { bn: true })!
    expect(st.bn).toBe(true)
    st = setDcBaseOptions(st, { draft: true })!
    expect(st.draft).toBe(true)
    const jld = setDcOptions(st, 'jld')!
    expect(jld.bn).toBeUndefined()
    expect(jld.draft).toBeUndefined()
    expect(setDcBaseOptions(jld, { bn: true })).toBeNull()
  })
  it('the options and the draft come back through Firebase', () => {
    const st = startDc(lobby(3), 9) as DcState
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect(back.bn).toBe(true)
    expect(back.pending!.cont.card).toBe('_draft')
    expect(Object.keys(dcPatch(st, back))).toEqual([])
  })
})

describe('Blackest Night: Madness', () => {
  it('discarded on your turn, it\'s played', () => {
    let st = table(2, { p0: ['bnSizeChangingBelt#0', 'bnMadHatter#0', 'punch#0'] })
    st = playCard(st, 'p0', 'bnSizeChangingBelt#0')!
    st = answer(st, 'p0', { cards: ['bnMadHatter#0'] })
    expect(st.turn!.played).toContain('bnMadHatter#0')
    expect(st.players.p0.discard).not.toContain('bnMadHatter#0')
    expect(st.turn!.power).toBe(4)
    expect(st.log.some(e => e.kind === 'madness' && e.card === 'bnMadHatter#0')).toBe(true)
  })
  it('discarded on a foe\'s turn, it goes back to the hand', () => {
    let st = table(2, { p0: ['bnVentriloquist#0'], p1: ['bnMadHatter#0'] })
    st = playCard(st, 'p0', 'bnVentriloquist#0')!
    while (waitingOn(st).length) st = answerNext(st, pr => ({ cards: pr.kind === 'defend' ? [] : pr.cards.slice(0, 1) }))!
    expect(st.players.p1.hand).toContain('bnMadHatter#0')
    expect(st.log.some(e => e.kind === 'madnessBack')).toBe(true)
  })
  it('Killer Croc played by Madness makes 4; from the hand, 2', () => {
    let st = table(2, { p0: ['bnSizeChangingBelt#0', 'bnKillerCroc#0', 'bnKillerCroc#1'] })
    st = playCard(st, 'p0', 'bnKillerCroc#1')!
    expect(st.turn!.power).toBe(2)
    st = playCard(st, 'p0', 'bnSizeChangingBelt#0')!
    st = answer(st, 'p0', { cards: ['bnKillerCroc#0'] })
    expect(st.turn!.power).toBe(2 + 2 + 4)
  })
  it('the end of the turn putting the hand away is not a discard', () => {
    let st = table(2, { p0: ['bnMadHatter#0'] })
    st = endTurn(st, 'p0')!
    expect(st.log.some(e => e.kind === 'madness')).toBe(false)
  })
})

describe('Blackest Night: Cycling and Flashback', () => {
  it('Cycling: pay, discard it, draw a card', () => {
    let st = table(2, { p0: ['punch#0', 'bnBlackCanary#0'] })
    expect(dcAbilities(st, 'p0').find(a => a.key === 'cycle:bnBlackCanary#0')?.ready).toBe(false)
    st = playCard(st, 'p0', 'punch#0')!
    const deck = st.players.p0.deck.length
    st = activateDcAbility(st, 'p0', 'cycle:bnBlackCanary#0')!
    expect(st.turn!.power).toBe(0)
    expect(st.players.p0.discard).toContain('bnBlackCanary#0')
    expect(st.players.p0.hand).toHaveLength(1)
    expect(st.players.p0.deck.length).toBe(deck - 1)
  })
  it('Flashback: pay, play it from the discard pile, then it\'s destroyed (and Hawkman counts it)', () => {
    let st = table(2, { p0: ['punch#0'] }, { p0: 'hawkman' })
    st.players.p0.discard.push('bnGentlemanGhost#0')
    st = playCard(st, 'p0', 'punch#0')!
    st = activateDcAbility(st, 'p0', 'flashback:bnGentlemanGhost#0')!
    expect(st.turn!.power).toBe(1 - 1 + 2 + 1)
    expect(st.destroyed).toContain('bnGentlemanGhost#0')
    expect(st.turn!.played).not.toContain('bnGentlemanGhost#0')
    expect(st.log.some(e => e.kind === 'flashback')).toBe(true)
  })
  it('no abilities without the expansion, nor on a foe\'s turn', () => {
    const st = table(2, { p0: ['bnBlackCanary#0'], p1: ['bnBatarang#0'] })
    expect(dcAbilities(st, 'p1')).toEqual([])
    expect(dcAbilities({ ...st, bn: undefined }, 'p0')).toEqual([])
  })
})

describe('Blackest Night: destroying, Morbid and the heroes', () => {
  it('Firefly destroys, then Doctor Mid-Nite\'s Morbid draws', () => {
    let st = table(2, { p0: ['bnFirefly#0', 'bnDoctorMidNite#0', 'vulnerability#0'] })
    st = playCard(st, 'p0', 'bnDoctorMidNite#0')!
    expect(st.players.p0.hand).toHaveLength(2)
    st = playCard(st, 'p0', 'bnFirefly#0')!
    st = answer(st, 'p0', { cards: ['vulnerability#0'] })
    expect(st.destroyed).toContain('vulnerability#0')
    st.players.p0.hand.push('bnDoctorMidNite#1')
    st = playCard(st, 'p0', 'bnDoctorMidNite#1')!
    expect(st.players.p0.hand).toHaveLength(1)
  })
  it('Hawkman: +1 for each card you destroy', () => {
    let st = table(2, { p0: ['bnCyborgSuperman#0', 'vulnerability#0', 'punch#0'] }, { p0: 'hawkman' })
    st = playCard(st, 'p0', 'bnCyborgSuperman#0')!
    st = answer(st, 'p0', { cards: ['vulnerability#0', 'punch#0'] })
    expect(st.turn!.power).toBe(2 + 2)
    expect(st.players.p0.hand).toHaveLength(2)
  })
  it('Firestorm: +1 for each card with cost 1 or more you discard on your turn', () => {
    let st = table(2, { p0: ['bnMeltdown#0', 'vulnerability#0', 'kick#0', 'bnBatarang#0'] }, { p0: 'firestorm' })
    st = playCard(st, 'p0', 'bnMeltdown#0')!
    expect(st.turn!.power).toBe(3 * 2 + 2)
  })
  it('The Lazarus Pit and Belle Reve draw once a turn', () => {
    let st = table(2, { p0: ['bnFirefly#0', 'bnFirefly#1', 'vulnerability#0', 'vulnerability#1'] })
    st.players.p0.locations.push('bnLazarusPit#0')
    st = playCard(st, 'p0', 'bnFirefly#0')!
    st = answer(st, 'p0', { cards: ['vulnerability#0'] })
    expect(st.players.p0.hand).toHaveLength(3)
    st = playCard(st, 'p0', 'bnFirefly#1')!
    st = answer(st, 'p0', { cards: ['vulnerability#1'] })
    // only the card the Pit drew the first time is left: no second draw
    expect(st.players.p0.hand).toHaveLength(1)

    let b = table(2, { p0: ['bnNightwing#0', 'punch#0', 'punch#1'] })
    b.players.p0.locations.push('bnBelleReve#0')
    b = playCard(b, 'p0', 'bnNightwing#0')!
    b = answer(b, 'p0', { cards: ['punch#0', 'punch#1'] })
    expect(b.players.p0.hand).toHaveLength(3)
  })
  it('Psycho-Pirate counts the cards discarded this turn', () => {
    let st = table(2, { p0: ['bnNightwing#0', 'punch#0', 'punch#1', 'bnPsychoPirate#0'] })
    st = playCard(st, 'p0', 'bnNightwing#0')!
    st = answer(st, 'p0', { cards: ['punch#0', 'punch#1'] })
    st = playCard(st, 'p0', 'bnPsychoPirate#0')!
    expect(st.turn!.power).toBe(1 + 2 + 2)
  })
  it('Smoke Pellets avoids an Attack and draws a card', () => {
    let st = table(2, { p0: ['bane#0'], p1: ['bnSmokePellets#0'] })
    st = playCard(st, 'p0', 'bane#0')!
    st = answerNext(st, () => ({ cards: ['bnSmokePellets#0'] }))!
    expect(st.players.p1.discard).toContain('bnSmokePellets#0')
    expect(st.players.p1.hand).toHaveLength(1)
  })
  it('Nekron plays cards from the destroyed pile and leaves them there', () => {
    let st = table(2, { p0: ['bnNekron#0'] })
    st.destroyed.push('superStrength#0')
    st = playCard(st, 'p0', 'bnNekron#0')!
    st = answer(st, 'p0', { cards: ['superStrength#0'] })
    expect(st.turn!.power).toBe(5)
    expect(st.destroyed).toContain('superStrength#0')
  })
})

describe('Blackest Night: whole games', () => {
  it('random games always end, and no card is ever lost or copied (Cycling and Flashback used too)', () => {
    const cardCount = (n: number) => MAIN_DECK.reduce((t, c) => t + c.copies, 0) + 46 + 16 + 20 + 8 + n * 10
    for (let g = 0; g < 60; g++) {
      const r = lcg(g + 101)
      const n = 2 + (g % 4)
      let st = startDc(lobby(n), g * 7907) as DcState
      let moves = 0
      while (st.phase === 'playing') {
        if (++moves > 8000) throw new Error(`game ${g} did not end`)
        if (waitingOn(st).length && (!st.turn || !canAct(st, st.turn.pid) || r() < 0.5)) {
          const next = answerNext(st, pr => randomAnswer(pr, r))
          if (!next) throw new Error(`game ${g}: a random answer was refused`)
          st = next
        } else {
          const pid = st.turn!.pid
          const p = st.players[pid]
          const roll = r()
          let next: DcState | null = null
          const abilities = dcAbilities(st, pid).filter(a => a.ready)
          if (abilities.length && roll < 0.15) next = activateDcAbility(st, pid, abilities[Math.floor(r() * abilities.length)].key)
          else if (p.hand.length && roll < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
          else if (roll < 0.95) {
            const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
            const affordable = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
            if (affordable.length) next = buyCard(st, pid, affordable[Math.floor(r() * affordable.length)])
          }
          st = next ?? endTurn(st, pid) ?? st
        }
        const all = allCards(st)
        if (new Set(all).size !== all.length) throw new Error(`game ${g}: a card is in two places`)
        if (all.length !== cardCount(n)) throw new Error(`game ${g}: ${all.length} cards, expected ${cardCount(n)}`)
      }
      expect(st.winners!.length).toBeGreaterThan(0)
    }
  }, 180_000)
})
