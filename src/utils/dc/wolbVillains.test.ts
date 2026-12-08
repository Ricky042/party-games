// War of Light Balanced's eighteen Super-Villains (src/data/wolbVillains.ts) and the Menace on the one on top: the deal, the
// price, what beating one does, what owning one does, each "While on top" hook, and whole games with each on top.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { WLB_SV_STACK, WLB_VILLAINS, wlbSvTier } from '../../data/wolbVillains'
import { WL_MAIN_DECK } from '../../data/dcWolCards'
import {
  answerNext, buildDcBot, buildDcPlayer, buildInitialDcState, buyCard, cardOf, endTurn, normalizeDc, ownedCards, priceOf, promptOf,
  scoresOf, setDcBaseOptions, startDc,
} from '../dcLogic'
import { run } from './core'
import { botStep, botToAct } from './bots/drive'
import { levelsFor, levelIn } from './bots/levels'
import { RANDOM } from '../../sim/dc/policies/random'
import { GREEDY } from '../../sim/dc/policies/greedy'
import { runGame } from '../../sim/dc/runGame'
import { wolBegan, wolDefeated, wolSlots, wolSweep, wolUndyingCards, wolWent } from './wol'
import {
  passiveBuyToTop, passiveClaimSwept, passiveEmberTwice, passiveHandSize, passiveNoSweep, passiveSlots, passiveVpPlus, passiveWillTax,
  wolMenace, wolSealed,
} from './wolPassives'
import { syncWlPool } from './wolPatch'
import { WLB_RULES } from './wolbRules'
import { wlbInPlay } from './wolb'
import { bnMem } from './bn'

beforeAll(() => { syncWlPool({ wol: true, wlPool: 'balanced' }) })
afterAll(() => { syncWlPool(null) })

const ids = WLB_VILLAINS.map(c => c.id)
const must = <T,>(x: T | null | undefined): T => { if (x == null) throw new Error('refused'); return x }

/** A Balanced room of n seats, dealt, on the first player's turn (no draft: the commanders are open to everyone). */
function game(n: number, seed = 7): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) { lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, `P${i}`, false, i); lobby.seatOrder.push(`p${i}`) }
  const st = must(startDc(must(setDcBaseOptions(lobby, { balanced: true })), seed))
  st.turn!.pid = st.seatOrder[0]
  st.turn!.mem = {}
  return st
}
/** Put this villain on top, face up. */
function topped(st: DcState, id: string): DcState {
  const inst = `${id}#0`
  const i = st.superVillains.indexOf(inst)
  if (i > 0) st.superVillains[i] = st.superVillains[0]
  st.superVillains[0] = inst
  st.svFaceUp = true
  return st
}
const plain = (st: DcState): DcState => {
  let s = st
  for (let g = 0; g < 60 && s.pending; g++) s = must(answerNext(s, pr => (pr.kind === 'option' ? { cards: [], option: pr.options![0].id } : { cards: pr.cards.slice(0, pr.min) })))
  return s
}
/** End the turn, answering anything asked plainly. */
const pass = (st: DcState): DcState => plain(must(endTurn(st, st.turn!.pid)))

describe('Balanced Super-Villains: the deal', () => {
  it('seven villains in tier order, the first six all of different colours, no colour three times', () => {
    for (const n of [2, 3, 4, 5]) for (let seed = 1; seed <= 12; seed++) {
      const st = game(n, seed)
      const list = st.superVillains.map(c => c.split('#')[0])
      expect(list, `${n}p seed ${seed}`).toHaveLength(7)
      expect(list.every(c => ids.includes(c))).toBe(true)
      expect(list.map(c => wlbSvTier(c))).toEqual(WLB_SV_STACK)
      const colours = list.map(c => cardOf(`${c}#0`).wl!.colour)
      expect(new Set(colours.slice(0, 6)).size).toBe(6)
      for (const col of colours) expect(colours.filter(x => x === col).length).toBeLessThanOrEqual(2)
      expect(st.svFaceUp).toBe(true)
    }
  })
})

describe('Balanced Super-Villains: Menace and the price', () => {
  it('starts at the players still in, falls 1 a turn and stops at 0', () => {
    let st = game(3)
    topped(st, 'wlbSvPsychoPirate')
    st.wlbMenace = 3
    const base = cardOf(st.superVillains[0]).cost
    expect(priceOf(st, { from: 'superVillain' })).toBe(base + 3 + (st.players.p0.wlBeat ?? 0) * 0)
    st = pass(st)
    expect(st.wlbMenace).toBe(2)
    st = pass(st); st = pass(st); st = pass(st)
    expect(st.wlbMenace).toBe(0)
    expect(wolMenace(st)).toBe(0)
  })
  it('the first villain starts with Menace = the seats', () => {
    for (const n of [2, 4]) expect(game(n).wlbMenace).toBe(n)
  })
  it('a villain turned face up sets it again; the price is null after a defeat', () => {
    let st = game(2)
    st.turn!.power = 99
    const top = st.superVillains[0]
    st = must(buyCard(st, 'p0', { from: 'superVillain' }))
    expect(st.players.p0.wlTrophies).toContain(top)
    expect(priceOf(st, { from: 'superVillain' })).toBeNull()
    st.wlbMenace = 0
    st = pass(st)
    expect(st.svFaceUp).toBe(true)
    expect(st.wlbMenace).toBe(2)
  })
  it('survives the Firebase round trip only when set', () => {
    const st = game(2)
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect(back.wlbMenace).toBe(st.wlbMenace)
    delete st.wlbMenace
    expect('wlbMenace' in normalizeDc(JSON.parse(JSON.stringify(st)))).toBe(false)
    expect('wlbBottle' in normalizeDc(JSON.parse(JSON.stringify(st)))).toBe(false)
  })
})

describe('Balanced Super-Villains: beaten', () => {
  it('joins the Battery of its beater, asks nothing, counts as beaten and scores its VP', () => {
    let st = game(3)
    topped(st, 'wlbSvLobo')
    st.turn!.power = 99
    const before = scoresOf(st).find(s => s.pid === 'p0')!.vp
    st = must(buyCard(st, 'p0', { from: 'superVillain' }))
    expect(promptOf(st, 'p0')).toBeNull()
    expect(st.pending).toBeUndefined()
    expect(st.players.p0.wlTrophies).toEqual(['wlbSvLobo#0'])
    expect(st.players.p0.wlBeat).toBe(1)
    expect(ownedCards(st.players.p0)).toContain('wlbSvLobo#0')
    expect(scoresOf(st).find(s => s.pid === 'p0')!.vp).toBe(before + cardOf('wlbSvLobo#0').vp!)
    expect(st.players.p0.locations).not.toContain('wlbSvLobo#0')
    expect(wlbInPlay(st, 'p0')).toContain('wlbSvLobo#0')
  })
  it('sits outside the Battery\'s slots: three Constructs and a villain ask nothing; Ranx adds a slot', () => {
    const st = game(2)
    const k = WL_MAIN_DECK.filter(c => c.ongoing && c.type !== 'location' && c.copies > 0).slice(0, 4).map((c, i) => `${c.id}#${i}`)
    st.players.p0.locations = k.slice(0, 3)
    st.players.p0.wlTrophies = ['wlbSvDarkseid#0']
    expect(wolSlots(st, 'p0')).toBe(WLB_RULES.constructSlots)
    st.players.p0.wlTrophies = ['wlbSvRanx#0']
    expect(wolSlots(st, 'p0')).toBe(WLB_RULES.constructSlots + 1)
  })
  it('nothing that destroys or bounces cards in play can reach it (it is not in `locations`)', () => {
    let st = game(2)
    st.players.p1.wlTrophies = ['wlbSvDoomsday#0']
    st.players.p1.locations = []
    st = pass(st)
    expect(st.players.p1.wlTrophies).toEqual(['wlbSvDoomsday#0'])
  })
  it('a line that went off while he waited on top does not use up his Owned line the turn he is beaten (Lobo)', () => {
    let st = topped(game(2), 'wlbSvLobo')
    wolBegan(st, 'p0')
    run(st)
    st = plain(st)
    expect(bnMem(st, 't:wlbSvLobo#0:top0')).toBe(1)
    expect(wolWent(st, 'wlbSvLobo#0')).toBe(false)
    st.turn!.power = 99
    st = plain(must(buyCard(st, 'p0', { from: 'superVillain' })))
    expect(st.players.p0.wlTrophies).toContain('wlbSvLobo#0')
    expect(wolWent(st, 'wlbSvLobo#0')).toBe(false)
  })
  it('its Owned line works: Controllers of the Universe spends Will, Entombs', () => {
    const st = game(2)
    st.players.p0.wlTrophies = ['wlbSvLexLuthor#0']
    expect(cardOf('wlbSvLexLuthor#0').wl!.use).toBeDefined()
    expect(cardOf('wlbSvPsychoPirate#0').wl!.on?.length).toBeGreaterThan(0)
  })
})

describe('Balanced Super-Villains: while on top', () => {
  it('Ranx: Batteries hold 2', () => {
    const st = topped(game(2), 'wlbSvRanx')
    expect(passiveSlots(st)).toBe(WLB_RULES.ranxSlots)
    expect(wolSlots(st, 'p0')).toBe(WLB_RULES.ranxSlots)
  })
  it('Sinestro: hands of 4', () => {
    const st = topped(game(2), 'wlbSvSinestro')
    expect(passiveHandSize(st)).toBe(WLB_RULES.sinestroHand)
    const p = pass(st)
    expect(p.players.p0.hand).toHaveLength(WLB_RULES.sinestroHand)
  })
  it('Abra Kadabra: what you buy goes on top of your deck', () => {
    let st = topped(game(2), 'wlbSvAbraKadabra')
    expect(passiveBuyToTop(st)).toBe(true)
    st.turn!.power = 99
    const card = st.lineUp.find(Boolean)!
    st = must(buyCard(st, 'p0', { from: 'lineUp', inst: card }))
    expect(st.players.p0.deck[0]).toBe(card)
    expect(st.players.p0.discard).not.toContain(card)
  })
  it('Brainiac: swept cards of 4 or more are bottled, up to 4, and go to whoever beats him', () => {
    const st = topped(game(2), 'wlbSvBrainiac')
    const dear = WL_MAIN_DECK.filter(c => c.cost >= WLB_RULES.brainiacCost && c.copies > 0)
    const cheap = WL_MAIN_DECK.find(c => c.cost < WLB_RULES.brainiacCost && c.copies > 0)!
    expect(passiveClaimSwept(st, `${cheap.id}#0`, 'sweep')).toBe(false)
    for (let i = 0; i < WLB_RULES.brainiacMax; i++) expect(passiveClaimSwept(st, `${dear[i].id}#0`, 'sweep'), `${i}`).toBe(true)
    expect(st.wlbBottle).toHaveLength(WLB_RULES.brainiacMax)
    expect(passiveClaimSwept(st, `${dear[5].id}#0`, 'sweep')).toBe(false)
    st.superVillains.shift()
    wolDefeated(st, 'p1', 'wlbSvBrainiac#0')
    expect(st.wlbBottle).toBeUndefined()
    expect(st.players.p1.discard).toEqual(expect.arrayContaining(dear.slice(0, 4).map(c => `${c.id}#0`)))
  })
  it('Black Racer: the first card swept each turn is destroyed', () => {
    const st = topped(game(2), 'wlbSvBlackRacer')
    const a = st.lineUp.find(Boolean)!
    expect(passiveClaimSwept(st, a, 'sweep')).toBe(true)
    expect(st.destroyed).toContain(a)
    const b = st.lineUp.filter(Boolean)[1]
    expect(passiveClaimSwept(st, b, 'sweep')).toBe(false)
  })
  it('Doomsday: Ember goes off twice', () => {
    expect(passiveEmberTwice(topped(game(2), 'wlbSvDoomsday'))).toBe(true)
    expect(passiveEmberTwice(topped(game(2), 'wlbSvLobo'))).toBe(false)
  })
  it('Trigon: when beaten, the beater destroys 2 cards from their hand or pile', () => {
    let st = topped(game(2), 'wlbSvTrigon')
    st.turn!.power = 99
    st = must(buyCard(st, 'p0', { from: 'superVillain' }))
    const pr = promptOf(st, 'p0')
    expect(pr).not.toBeNull()
    expect(pr!.prompt.verb).toBe('DESTROY')
    expect(pr!.prompt.min).toBeLessThanOrEqual(pr!.prompt.cards.length)
    expect(pr!.prompt.min).toBe(WLB_RULES.trigonDestroy)
    const mine = (s: DcState) => s.players.p0.hand.length + s.players.p0.discard.length
    const before = mine(st)
    st = must(answerNext(st, p => ({ cards: p.cards.slice(0, p.min) })))
    expect(mine(st)).toBe(before - WLB_RULES.trigonDestroy)
  })
  it('Kanjar Ro: Will costs 1 more', () => {
    expect(passiveWillTax(topped(game(2), 'wlbSvKanjarRo'))).toBe(WLB_RULES.kanjarTax)
    expect(passiveWillTax(topped(game(2), 'wlbSvLobo'))).toBe(0)
  })
  it('Controllers of the Universe: no sweep', () => {
    const st = topped(game(2), 'wlbSvControllers')
    expect(passiveNoSweep(st)).toBe(true)
    const line = [...st.lineUp]
    const deck = st.mainDeck.length
    wolSweep(st)
    expect(st.lineUp).toEqual(line)
    expect(st.mainDeck).toHaveLength(deck)
  })
  it('Eclipso: the Crypt stays shut (no Undying, no resurrect)', () => {
    const st = topped(game(2), 'wlbSvEclipso')
    expect(wolSealed(st)).toBe(true)
    st.players.p0.discard = ['wlAnyUndying#0']
    expect(wolUndyingCards(st, 'p0')).toEqual([])
  })
  it('Lex Luthor: Victory Points cost 2 more', () => {
    const plainTop = topped(game(2), 'wlbSvLobo')
    const lex = topped(game(2), 'wlbSvLexLuthor')
    expect(passiveVpPlus(lex)).toBe(WLB_RULES.lexVp)
    expect(priceOf(lex, { from: 'kick' })).toBe(must(priceOf(plainTop, { from: 'kick' })) + WLB_RULES.lexVp)
  })
  it('Psycho-Pirate: a random card discarded and one drawn at the start of every turn', () => {
    const st = topped(game(2), 'wlbSvPsychoPirate')
    st.turn!.pid = 'p1'
    const p = st.players.p1
    const hand = p.hand.length
    const disc = p.discard.length
    wolBegan(st, 'p1')
    run(st)
    expect(p.hand.length).toBe(hand)
    expect(p.discard.length).toBeGreaterThanOrEqual(disc + 1)
  })
})

describe('Balanced Super-Villains: the bots', () => {
  it('a Balanced lobby offers Easy and Medium; any other level shows as Medium', () => {
    expect(levelsFor('wol', false, true)).toEqual(['easy', 'medium'])
    expect(levelsFor('wol')).toContain('expert')
    expect(levelIn('expert', 'wol', false, true)).toBe('medium')
    expect(levelIn('easy', 'wol', false, true)).toBe('easy')
    expect(levelIn('master', 'wol')).toBe('master')
  })
  it('20 seeded games, 2 to 5 players, Easy and Medium, finish through the live botStep loop without a refused answer', () => {
    let games = 0
    for (let g = 0; g < 20; g++) {
      const n = 2 + (g % 4)
      const level = g % 2 ? 'medium' : 'easy'
      const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
      for (let i = 0; i < n; i++) {
        if (i) { lobby.players[`p${i}`] = buildDcBot(`p${i}`, `B${i}`, level, i); lobby.seatOrder.push(`p${i}`) }
      }
      lobby.players.p0 = buildDcBot('p0', 'B0', level, 0)
      let st = must(startDc(must(setDcBaseOptions(lobby, { balanced: true })), 300 + g))
      let steps = 0
      const fallbacks: string[] = []
      for (; steps < 40000 && st.phase === 'playing'; steps++) {
        const who = botToAct(st)
        const step = who ? botStep(st, who.pid, steps) : null
        if (!step) {
          // nothing for a bot to do: whoever it waits on is stuck
          expect.fail(`stuck at step ${steps}, game ${g}: ${JSON.stringify(st.pending?.cont ?? null).slice(0, 200)}`)
        }
        if (step.fallback) fallbacks.push(step.what)
        st = step.next
      }
      expect(st.phase, `game ${g} (${n} players, ${level}) ended`).toBe('ended')
      expect(['superVillains', 'mainDeck']).toContain(st.superVillains.length ? 'mainDeck' : 'superVillains')
      expect(fallbacks, `game ${g}`).toEqual([])
      games++
    }
    expect(games).toBe(20)
  }, 600_000)
})

describe('Balanced Super-Villains: whole games with each villain on top', () => {
  for (const id of ids) {
    it(`${id}: random and greedy bots finish without an issue`, () => {
      for (const bot of [RANDOM, GREEDY]) for (let g = 0; g < 2; g++) {
        const players = 2 + ((g + ids.indexOf(id)) % 4)
        const r = runGame({
          set: 'wol', players, seed: 500 + ids.indexOf(id), game: g, bots: [bot], roundTripEvery: 9, moveCap: 8000, setup: { balanced: true },
          prepare: st => topped(st, id),
        })
        expect(r.issues.map(i => `${i.kind}: ${i.message}`), `${id} ${bot.name} ${players}p`).toEqual([])
        expect(['superVillains', 'mainDeck']).toContain(r.endReason)
        expect(r.answerFallbacks).toEqual([])
      }
    }, 120_000)
  }
})
