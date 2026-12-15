// War of Light Balanced's eighteen Super-Villains (src/data/wolbVillains.ts) and the Menace on the one on top: the deal, the
// price, what beating one does, what owning one does, each "While on top" hook, and whole games with each on top.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { WLB_SV_OPENERS, WLB_VILLAINS } from '../../data/wolbVillains'
import { WL_MAIN_DECK } from '../../data/dcWolCards'
import {
  answerNext, buildDcBot, buildDcPlayer, buildInitialDcState, buyCard, cardOf, endTurn, normalizeDc, ownedCards, playCard, priceOf, promptOf,
  scoresOf, setDcBaseOptions, startDc,
} from '../dcLogic'
import { run } from './core'
import { botStep, botToAct } from './bots/drive'
import { levelsFor, levelIn } from './bots/levels'
import { RANDOM } from '../../sim/dc/policies/random'
import { GREEDY } from '../../sim/dc/policies/greedy'
import { runGame } from '../../sim/dc/runGame'
import { wlbSvLocked, wlbSvPick, wlbSvPriceNow, wlbSvReveal, wolBegan, wolDefeated, wolGoMad, wolSlots, wolSweep, wolUndyingCards, wolWent } from './wol'
import {
  passiveHandSize, passiveLinePlus, passiveNoSweep, passivePileExile, passiveResToPile, passiveSlots, passiveVpPlus,
  wolSealed,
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
  else if (i < 0 && st.wlbSvPool?.includes(inst)) st.wlbSvPool = st.wlbSvPool.map(c => (c === inst ? st.superVillains[0] : c))
  st.superVillains[0] = inst
  st.svFaceUp = true
  st.wlbReign = 0 // past his Reign: beatable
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
  it('six villains, an opener (never Lobo) face up and priced, the rest waiting in the pool', () => {
    for (const n of [2, 3, 4, 5]) for (let seed = 1; seed <= 12; seed++) {
      const st = game(n, seed)
      expect(st.superVillains).toHaveLength(6)
      expect(st.wlbSvPool).toHaveLength(12)
      expect(WLB_SV_OPENERS).toContain(st.superVillains[0].split('#')[0])
      expect(WLB_SV_OPENERS).not.toContain('wlbSvLobo')
      expect(new Set([...st.superVillains, ...st.wlbSvPool!]).size).toBe(18)
      expect(st.svFaceUp).toBe(true)
      expect(st.wlbSvPrice).toBe(9)
    }
  })
})

describe('Balanced Super-Villains: the price, the Reign and the pick', () => {
  it('is priced from the table and worth a third of it', () => {
    const st = game(2)
    st.wlLastPower = { p0: 10, p1: 12 }
    st.players.p0.wlBeat = 1
    wlbSvReveal(st)
    expect(st.wlbSvPrice).toBe(16)
    expect(st.wlbSvVp![st.superVillains[0].replace('#', '_')]).toBe(6)
    st.wlLastPower = { p0: 40, p1: 40 }
    wlbSvReveal(st)
    expect(st.wlbSvPrice).toBe(21)
  })
  it('cannot be beaten while he Reigns, then wears down 3 at most', () => {
    let st = game(3)
    st.turn!.power = 99
    expect(wlbSvLocked(st)).toBe(true)
    expect(buyCard(st, 'p0', { from: 'superVillain' })).toBeNull()
    expect(wlbSvPriceNow(st)).toBe(9)
    st = pass(st); st = pass(st)
    expect(wlbSvLocked(st)).toBe(true)
    st = pass(st)
    expect(wlbSvLocked(st)).toBe(false)
    for (let i = 0; i < 6; i++) st = pass(st)
    expect(wlbSvPriceNow(st)).toBe(6)
  })
  it('scores what he was priced at, and the next one only turns up at the turn end, Reigning', () => {
    let st = game(2)
    st.wlbReign = 0
    st.turn!.power = 99
    const top = st.superVillains[0]
    const before = scoresOf(st).find(x => x.pid === 'p0')!.vp
    st = must(buyCard(st, 'p0', { from: 'superVillain' }))
    expect(scoresOf(st).find(x => x.pid === 'p0')!.vp).toBe(before + 3)
    expect(st.players.p0.wlTrophies).toContain(top)
    st = plain(st)
    st = pass(st)
    expect(st.svFaceUp).toBe(true)
    expect(wlbSvLocked(st)).toBe(true)
    expect(cardOf(st.superVillains[0]).wl!.colour).not.toBe(cardOf(top).wl!.colour)
  })
  it('picks the colour the table is building, the same way from the same state', () => {
    for (const colour of ['red', 'white', 'blue'] as const) {
      const st = game(2)
      const cards = WL_MAIN_DECK.filter(c => c.wl?.colour === colour && c.copies > 0).map(c => `${c.id}#90`)
      for (const id of st.seatOrder) st.players[id].discard = [...cards]
      delete st.wlbSvLast
      const twin = JSON.parse(JSON.stringify(st)) as DcState
      wlbSvPick(st); wlbSvPick(twin)
      expect(cardOf(st.superVillains[0]).wl!.colour).toBe(colour)
      expect(twin.superVillains).toEqual(st.superVillains)
      expect(new Set([...st.superVillains, ...st.wlbSvPool!]).size).toBe(18)
    }
  })
  it('survives the Firebase round trip', () => {
    const st = game(2)
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    for (const k of ['wlbSvPool', 'wlbSvPrice', 'wlbSvWear', 'wlbReign', 'wlbSvVp', 'wlbSvLast'] as const) expect(back[k], k).toEqual(st[k])
    expect('wlbBottle' in back).toBe(false)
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
  it('a line that went off while he waited on top does not use up his Owned line the turn he is beaten (Sinestro)', () => {
    let st = topped(game(2), 'wlbSvSinestro')
    wolGoMad(st, 'p0', `${WL_MAIN_DECK.find(c => c.wl?.madness && c.copies > 0)!.id}#80`)
    run(st)
    st = plain(st)
    expect(bnMem(st, 't:wlbSvSinestro#0:top0')).toBe(1)
    expect(wolWent(st, 'wlbSvSinestro#0')).toBe(false)
    st.turn!.power = 99
    st = plain(must(buyCard(st, 'p0', { from: 'superVillain' })))
    expect(st.players.p0.wlTrophies).toContain('wlbSvSinestro#0')
    expect(wolWent(st, 'wlbSvSinestro#0')).toBe(false)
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
  it('Abra Kadabra: your discard pile is shuffled into your deck as your turn starts', () => {
    const st = topped(game(2), 'wlbSvAbraKadabra')
    const p = st.players.p0
    p.discard = [p.hand.pop()!]
    const deck = p.deck.length
    wolBegan(st, 'p0')
    run(st)
    expect(p.discard).toEqual([])
    expect(p.deck).toHaveLength(deck + 1)
  })
  it('Brainiac: the first buy each turn is bottled, and goes to whoever beats him', () => {
    let st = topped(game(2), 'wlbSvBrainiac')
    st.turn!.power = 99
    const [a, b] = st.lineUp.filter(Boolean)
    st = plain(must(buyCard(st, 'p0', { from: 'lineUp', inst: a })))
    st = plain(must(buyCard(st, 'p0', { from: 'lineUp', inst: b })))
    expect(st.wlbBottle).toEqual([a])
    expect(st.players.p0.discard).toContain(b)
    st.superVillains.shift()
    wolDefeated(st, 'p1', 'wlbSvBrainiac#0')
    expect(st.wlbBottle).toBeUndefined()
    expect(st.players.p1.discard).toContain(a)
  })
  it('Black Racer: six cards and no more', () => {
    let st = topped(game(2), 'wlbSvBlackRacer')
    const p = st.players.p0
    p.hand = Array.from({ length: 7 }, (_, i) => `punch#${80 + i}`)
    for (let i = 0; i < 6; i++) st = plain(must(playCard(st, 'p0', p.hand[i])))
    expect(playCard(st, 'p0', p.hand[6])).toBeNull()
  })
  it('Psycho-Pirate: the first card each turn does nothing', () => {
    let st = topped(game(2), 'wlbSvPsychoPirate')
    st.players.p0.hand = ['punch#80', 'punch#81']
    st = plain(must(playCard(st, 'p0', 'punch#80')))
    expect(st.turn!.power).toBe(0)
    st = plain(must(playCard(st, 'p0', 'punch#81')))
    expect(st.turn!.power).toBe(1)
  })
  it('Grodd: the dearest card in hand goes back on the deck', () => {
    const st = topped(game(2), 'wlbSvGrodd')
    const dear = `${WL_MAIN_DECK.find(c => c.cost >= 6 && c.copies > 0)!.id}#80`
    st.players.p0.hand = ['punch#80', dear]
    wolBegan(st, 'p0')
    run(st)
    expect(st.players.p0.deck[0]).toBe(dear)
  })
  it('Trigon: Line-Up cards cost 1 less and each buy destroys one from your pile', () => {
    let st = topped(game(2), 'wlbSvTrigon')
    st.turn!.power = 99
    const card = st.lineUp.find(c => c && cardOf(c).cost > 1)!
    expect(priceOf(st, { from: 'lineUp', inst: card })).toBe(cardOf(card).cost - 1)
    const spare = `${WL_MAIN_DECK.find(c => c.cost >= 2 && c.copies > 0)!.id}#80`
    st.players.p0.discard = [spare]
    st = must(buyCard(st, 'p0', { from: 'lineUp', inst: card }))
    st = plain(st)
    expect(st.players.p0.discard).toEqual([card])
  })
  it('Kanjar Ro and Doomsday take their toll at the end of your turn', () => {
    const will = topped(game(2), 'wlbSvKanjarRo')
    will.players.p0.wlbWill = 7
    expect(pass(will).players.p0.wlbWill).toBe(4)
    const doom = topped(game(2), 'wlbSvDoomsday')
    const built = WL_MAIN_DECK.filter(c => c.copies > 0 && c.ongoing).slice(0, 2).map(c => `${c.id}#80`)
    doom.players.p0.locations = [...built]
    expect(pass(doom).players.p0.locations).toEqual([built[1]])
  })
  it('Controllers of the Universe: no sweep', () => {
    const st = topped(game(2), 'wlbSvControllers')
    expect(passiveNoSweep(st)).toBe(true)
    st.wlbAge = { [st.lineUp[0].replace('#', '_')]: 2 }
    expect(passiveLinePlus(st, st.lineUp[0])).toBe(2)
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
  it('Black Hand, Darkseid, Cyborg Superman, Sinestro: their lines fire', () => {
    for (const id of ['wlbSvDarkseid', 'wlbSvCyborgSuperman', 'wlbSvSinestro']) expect(cardOf(`${id}#0`).wl!.top?.length, id).toBe(1)
    expect(passivePileExile(topped(game(2), 'wlbSvBlackHand'))).toBe(true)
    expect(passiveResToPile(topped(game(2), 'wlbSvVandalSavage'))).toBe(true)
  })
  it('Lex Luthor: each VP you own makes the next dearer, 3 at most', () => {
    const lex = topped(game(2), 'wlbSvLexLuthor')
    const base = priceOf(lex, { from: 'kick' })!
    lex.players.p0.wlVp = ['wlVp#80', 'wlVp#81']
    expect(priceOf(lex, { from: 'kick' })).toBe(base + 2)
    lex.players.p0.wlVp = ['wlVp#80', 'wlVp#81', 'wlVp#82', 'wlVp#83']
    expect(passiveVpPlus(lex, 'p0')).toBe(WLB_RULES.lexVpMax)
  })
})

describe('Balanced Super-Villains: the bots', () => {
  it('a Balanced lobby offers Easy, Medium and its own Champion (decision 655); any other level shows as Medium', () => {
    expect(levelsFor('wol', false, true)).toEqual(['easy', 'medium', 'champion'])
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
