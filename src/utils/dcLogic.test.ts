import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../types/dc'
import {
  answerDc, answerNext, baseId, buildDcPlayer, buildInitialDcState, buyCard, canAct, cardOf, dcPatch, defaultAnswer, endTurn, fivesOf, liveLog, normalizeDc, ownedCards, settleDc, undoTo, undoable, vpGroups, waitingOn,
  passAway, playAll, playCard, priceOf, promptOf, riddlerGain, startDc, vpOf,
} from './dcLogic'
import { MAIN_DECK } from '../data/dcCards'
import { attack as coreAttack, run as coreRun } from './dc/core'
import { happenedTo, newsHead, ownBanners, ownTurnNews, scratchItem, shownItem, unmovedBy, untouchedBy, zonesHash, zonesSig } from '../components/dc/view'

function lobby(n: number): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return st
}

/** A started game with the turn on p0 and these hands; everything else as dealt. */
function table(n: number, hands: Record<string, string[]>, seed = 7): DcState {
  const st = startDc(lobby(n), seed) as DcState
  st.turn!.pid = 'p0'
  for (const [pid, hand] of Object.entries(hands)) st.players[pid].hand = hand
  return st
}

/** Every card in the room, wherever it is: none may appear twice or go missing. */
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

describe('DC: setting up', () => {
  it('deals heroes, starting decks, the Line-Up and the Super-Villains', () => {
    const st = startDc(lobby(4), 42) as DcState
    expect(st.phase).toBe('playing')
    expect(new Set(st.seatOrder.map(id => st.players[id].hero)).size).toBe(4)
    for (const id of st.seatOrder) {
      const p = st.players[id]
      expect(p.hand).toHaveLength(5)
      expect(p.deck).toHaveLength(5)
      expect(ownedCards(p).filter(c => baseId(c) === 'punch')).toHaveLength(7)
    }
    expect(st.lineUp.filter(Boolean)).toHaveLength(5)
    expect(st.superVillains).toHaveLength(8)
    expect(st.superVillains[0]).toBe('rasAlGhul#0')
    expect(st.mainDeck).toHaveLength(109)
    expect(allCards(st)).toHaveLength(new Set(allCards(st)).size)
  })

  it('The Flash goes first', () => {
    for (let seed = 1; seed < 30; seed++) {
      const st = startDc(lobby(5), seed) as DcState
      const flash = st.seatOrder.find(id => st.players[id].hero === 'flash')
      if (flash) expect(st.turn!.pid).toBe(flash)
    }
  })

  it('needs two to five players', () => {
    expect(startDc(lobby(1), 1)).toBeNull()
    expect(startDc(lobby(5), 1)).not.toBeNull()
  })
})

describe('DC: a turn', () => {
  it('plays for Power, buys, and ends with a new hand and a full Line-Up', () => {
    let st = table(2, { p0: ['punch#0', 'punch#1', 'punch#2', 'vulnerability#0', 'punch#3'] })
    st.players.p0.hero = 'cyborg'
    st = playAll(st, 'p0')!
    expect(st.turn!.power).toBe(4)
    st = buyCard(st, 'p0', { from: 'kick' })!
    expect(st.turn!.power).toBe(1)
    expect(st.players.p0.discard.some(c => baseId(c) === 'kick')).toBe(true)
    expect(buyCard(st, 'p0', { from: 'kick' })).toBeNull()
    st = endTurn(st, 'p0')!
    expect(st.turn!.pid).toBe('p1')
    expect(st.players.p0.hand).toHaveLength(5)
    expect(st.lineUp.filter(Boolean)).toHaveLength(5)
  })

  it('refills the Line-Up only at the end of the turn', () => {
    let st = table(2, { p0: ['superStrength#0', 'punch#0'] })
    const target = st.lineUp.find(c => c && cardOf(c).cost <= 6)!
    if (!target) return
    st = playAll(st, 'p0')!
    st = buyCard(st, 'p0', { from: 'lineUp', inst: target })!
    expect(st.lineUp.filter(Boolean)).toHaveLength(4)
    st = endTurn(st, 'p0')!
    expect(st.lineUp.filter(Boolean)).toHaveLength(5)
  })

  it('defeating a Super-Villain flips the next at the end of the turn, and Ra\'s al Ghul goes to the bottom of the deck', () => {
    let st = table(2, { p0: ['superStrength#0', 'superStrength#1'] })
    st.players.p1.hand = []
    st = playAll(st, 'p0')!
    expect(priceOf(st, { from: 'superVillain' })).toBe(8)
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    expect(st.svFaceUp).toBe(false)
    expect(priceOf(st, { from: 'superVillain' })).toBeNull()
    st.superVillains[0] = 'lexLuthor#0' // a First Appearance with no choices
    st.lineUp[0] = 'bane#0'
    st = endTurn(st, 'p0')!
    expect(st.svFaceUp).toBe(true)
    expect(st.players.p1.discard.filter(c => baseId(c) === 'weakness').length).toBeGreaterThanOrEqual(1)
  })

  it('Brainiac appears: each swapped card is logged with whose it was, and the news says so even for your own picks', () => {
    let st = table(2, { p0: ['superStrength#0', 'superStrength#1'] })
    st = playAll(st, 'p0')!
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    st.superVillains[0] = 'brainiac#0'
    st.players.p0.hand = []
    st = endTurn(st, 'p0')!
    const hands = { p0: [...st.players.p0.hand], p1: [...st.players.p1.hand] }
    const put = { p0: hands.p0.slice(0, 2), p1: hands.p1.slice(0, 2) }
    const from = st.logCount
    st = answerDc(st, 'p0', { cards: put.p0 })!
    st = answerDc(st, 'p1', { cards: put.p1 })!
    const swaps = st.log.filter(x => x.kind === 'swap')
    expect(swaps).toHaveLength(4)
    for (const x of swaps) expect(put[x.victim as 'p0' | 'p1']).toContain(x.card)
    const news = happenedTo(st, 'p0', from, new Set(put.p0))
    expect(news.filter(x => /swap/.test(x.line)).length).toBeGreaterThanOrEqual(2)
  })

  it('Atrocitus appears: a random card from each hand goes under the hero (logged); defeated, back on top of the deck', () => {
    let st = table(2, { p0: ['superStrength#0', 'superStrength#1'] })
    st.players.p1.hand = ['punch#9', 'vulnerability#9']
    st = playAll(st, 'p0')!
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    st.superVillains[0] = 'atrocitus#0'
    st = endTurn(st, 'p0')!
    const tucks = st.log.filter(x => x.kind === 'tuck')
    expect(tucks.map(x => x.by).sort()).toEqual(['p0', 'p1'])
    for (const x of tucks) expect(st.players[x.by].underHero).toEqual([x.card])
    st.turn!.power = 20
    st = buyCard(st, st.turn!.pid, { from: 'superVillain' })!
    const untucks = st.log.filter(x => x.kind === 'untuck')
    expect(untucks).toHaveLength(2)
    for (const x of untucks) {
      expect(st.players[x.by].underHero).toEqual([])
      expect(st.players[x.by].deck[0]).toBe(x.card)
    }
  })

  it('cards turned over from a deck are logged for everyone: Power Ring, X-Ray Vision, Poison Ivy', () => {
    let st = table(3, { p0: ['powerRing#0'] })
    st.players.p0.deck.unshift('kick#0')
    st = playCard(st, 'p0', 'powerRing#0')!
    expect(st.log.find(x => x.kind === 'show')).toMatchObject({ by: 'p0', card: 'kick#0', source: 'powerRing', note: 'Costs 1 or more: +3 Power' })

    st = table(3, { p0: ['xRayVision#0'], p1: [], p2: [] })
    st = playCard(st, 'p0', 'xRayVision#0')!
    expect(st.log.filter(x => x.kind === 'show').map(x => x.by)).toEqual(['p1', 'p2'])

    st = table(2, { p0: ['poisonIvy#0'], p1: [] })
    st.players.p1.deck.unshift('robin#0')
    st = playCard(st, 'p0', 'poisonIvy#0')!
    expect(st.log.find(x => x.kind === 'show')).toMatchObject({ by: 'p1', card: 'robin#0', note: 'Discarded · gains a Weakness' })
  })

  it('Ra\'s al Ghul played goes to the bottom of its owner\'s deck', () => {
    let st = table(2, { p0: ['rasAlGhul#0'] })
    st = playCard(st, 'p0', 'rasAlGhul#0')!
    expect(st.turn!.power).toBe(3)
    st = endTurn(st, 'p0')!
    const p = st.players.p0
    expect(p.hand.includes('rasAlGhul#0') || p.deck[p.deck.length - 1] === 'rasAlGhul#0').toBe(true)
    expect(p.discard).not.toContain('rasAlGhul#0')
  })
})

describe('DC: attacks and defences', () => {
  it('Bane: a Defense avoids it; the others choose a card to discard', () => {
    let st = table(3, { p0: ['bane#0'], p1: ['lassoOfTruth#0', 'punch#20'], p2: ['punch#21', 'kidFlash#0'] })
    st = playCard(st, 'p0', 'bane#0')!
    expect(st.bg!.pending!.prompts.p1.kind).toBe('defend')
    expect(st.bg!.pending!.prompts.p2).toBeUndefined()
    st = answerDc(st, 'p1', { cards: ['lassoOfTruth#0'] })!
    st = settleDc(st)!
    expect(st.players.p1.discard).toContain('lassoOfTruth#0')
    expect(st.bg!.pending!.prompts.p2.kind).toBe('choose')
    expect(st.bg!.pending!.prompts.p1).toBeUndefined()
    expect(answerDc(st, 'p2', { cards: ['punch#0'] })).toBeNull()
    st = answerDc(st, 'p2', { cards: ['kidFlash#0'] })!
    st = settleDc(st)!
    expect(st.players.p2.discard).toContain('kidFlash#0')
    expect(st.bg).toBeUndefined()
    expect(st.turn!.power).toBe(2)
  })

  it('Blue Beetle stays in hand; taking it is choosing no Defense', () => {
    let st = table(3, { p0: ['scarecrow#0'], p1: ['blueBeetle#0'], p2: ['superSpeed#0'] })
    st = playCard(st, 'p0', 'scarecrow#0')!
    st = answerDc(st, 'p1', { cards: ['blueBeetle#0'] })!
    expect(st.bg!.pending).toBeDefined()
    expect(settleDc(st)).toBeNull()
    st = answerDc(st, 'p2', { cards: [] })!
    st = settleDc(st)!
    expect(st.players.p1.hand).toContain('blueBeetle#0')
    expect(st.players.p1.discard.some(c => baseId(c) === 'weakness')).toBe(false)
    expect(st.players.p2.discard.some(c => baseId(c) === 'weakness')).toBe(true)
  })

  it('two players answering at once each write only their own answer', () => {
    let st = table(3, { p0: ['scarecrow#0'], p1: ['blueBeetle#0'], p2: ['superSpeed#0'] })
    st = playCard(st, 'p0', 'scarecrow#0')!
    const a = answerDc(st, 'p1', { cards: [] })!
    const b = answerDc(st, 'p2', { cards: [] })!
    expect(Object.keys(dcPatch(st, a))).toEqual(['bg/pending/answers/p1'])
    expect(Object.keys(dcPatch(st, b))).toEqual(['bg/pending/answers/p2'])
  })

  it('the attacker keeps playing and buying while the players attacked answer; End turn waits', () => {
    let st = table(3, { p0: ['scarecrow#0', 'superStrength#0'], p1: ['blueBeetle#0'], p2: ['superSpeed#0'] })
    st = playCard(st, 'p0', 'scarecrow#0')!
    expect(canAct(st, 'p0')).toBe(true)
    expect(waitingOn(st).sort()).toEqual(['p1', 'p2'])
    expect(endTurn(st, 'p0')).toBeNull()
    st = playCard(st, 'p0', 'superStrength#0')!
    expect(st.turn!.power).toBe(7)
    // an answer written meanwhile survives the attacker's next move, and the move touches nothing of the track
    const moved = buyCard(st, 'p0', { from: 'kick' })!
    expect(Object.keys(dcPatch(st, moved)).filter(k => k.startsWith('bg'))).toEqual([])
    st = moved
    st = answerDc(st, 'p1', { cards: ['blueBeetle#0'] })!
    expect(endTurn(st, 'p0')).toBeNull()
    st = answerDc(st, 'p2', { cards: [] })!
    st = settleDc(st)!
    expect(st.bg).toBeUndefined()
    expect(st.players.p2.discard.some(c => baseId(c) === 'weakness')).toBe(true)
    expect(endTurn(st, 'p0')).not.toBeNull()
  })

  it('a second attack waits behind the first, in the order played', () => {
    let st = table(2, { p0: ['scarecrow#0', 'bane#0'], p1: ['blueBeetle#0', 'punch#20'] })
    st = playCard(st, 'p0', 'scarecrow#0')!
    st = playCard(st, 'p0', 'bane#0')!
    expect(st.bg!.pending!.cont.data?.cardId).toBe('scarecrow')
    st = answerDc(st, 'p1', { cards: ['blueBeetle#0'] })!
    st = settleDc(st)!
    expect(st.bg!.pending!.cont.data?.cardId).toBe('bane')
    st = answerDc(st, 'p1', { cards: ['blueBeetle#0'] })!
    st = settleDc(st)!
    expect(st.bg).toBeUndefined()
  })

  it('no undo across an attack that is still being answered', () => {
    let st = table(2, { p0: ['punch#30', 'scarecrow#0', 'punch#31'], p1: ['blueBeetle#0'] })
    const before = st
    st = playCard(st, 'p0', 'punch#30')!
    expect(undoable(before, st, 'p0')).toBe(true)
    st = playCard(st, 'p0', 'scarecrow#0')!
    const during = playCard(st, 'p0', 'punch#31')!
    expect(undoable(st, during, 'p0')).toBe(false)
    expect(undoTo(before, during, 'p0')).toBeNull()
  })

  it('the attack track survives Firebase dropping its empty lists', () => {
    let st = table(2, { p0: ['scarecrow#0'], p1: ['blueBeetle#0'] })
    st = playCard(st, 'p0', 'scarecrow#0')!
    const back = normalizeDc(JSON.parse(JSON.stringify({ ...st, bg: { pending: st.bg!.pending } })))
    expect(back.bg!.queue).toEqual([])
    expect(back.bg!.pending!.answers).toEqual({})
    const answered = answerDc(back, 'p1', { cards: [] })!
    expect(settleDc(answered)!.bg).toBeUndefined()
  })

  it('an answer of nothing (TAKE IT, Skip) written by another phone reaches the room', () => {
    let st = table(3, { p0: ['scarecrow#0'], p1: ['blueBeetle#0'], p2: [] })
    st = playCard(st, 'p0', 'scarecrow#0')!
    st = throughFirebase(st, answerDc(st, 'p1', { cards: [] })!)
    expect(waitingOn(st)).toEqual([])
    expect(settleDc(st)!.bg).toBeUndefined()
  })

  it('Bulletproof: skipping the destroy carries on', () => {
    let st = table(2, { p0: ['bane#0'], p1: ['bulletproof#0', 'punch#20'] })
    st.players.p1.discard = ['vulnerability#20']
    st = playCard(st, 'p0', 'bane#0')!
    st = throughFirebase(st, answerDc(st, 'p1', { cards: ['bulletproof#0'] })!)
    st = settleDc(st)!
    expect(st.bg!.pending!.prompts.p1.text).toMatch(/^Bulletproof/)
    st = throughFirebase(st, answerDc(st, 'p1', { cards: [] })!)
    st = settleDc(st)!
    expect(st.bg).toBeUndefined()
    expect(st.players.p1.discard).toContain('vulnerability#20')
    expect(endTurn(st, 'p0')).not.toBeNull()
  })
})

describe('DC: away players', () => {
  it('the host\'s Skip answers what an away player is asked on their turn, then ends it', () => {
    let st = table(2, { p0: ['scarecrow#0'], p1: ['blueBeetle#0'] })
    st = playCard(st, 'p0', 'scarecrow#0')!
    // their attack still waits on p1: nothing to pass yet
    expect(passAway(st, 'p0')).toBeNull()
    st = settleDc(answerDc(st, 'p1', { cards: [] })!)!
    st = passAway(st, 'p0', 'p1')!
    expect(st.turn!.pid).toBe('p1')
    // the log says who skipped whom, so a turn that passed by itself can be told from one skipped
    expect(st.log.find(e => e.kind === 'skip')).toMatchObject({ by: 'p0', to: 'p1' })
    expect(passAway(st, 'p0')).toBeNull()
  })
})

/** A write by one phone as the others read it back: the patch applied to the room, Firebase dropping empty lists and
 *  objects, then normalised. */
function throughFirebase(prev: DcState, next: DcState): DcState {
  const room = JSON.parse(JSON.stringify(prev)) as Record<string, unknown>
  for (const [path, v] of Object.entries(dcPatch(prev, next))) {
    const keys = path.split('/')
    let at = room
    for (const k of keys.slice(0, -1)) at = (at[k] ??= {}) as Record<string, unknown>
    at[keys[keys.length - 1]] = v === null ? undefined : JSON.parse(JSON.stringify(v))
  }
  const prune = (x: unknown): unknown => {
    if (!x || typeof x !== 'object') return x
    const out = Object.entries(x).map(([k, c]) => [k, prune(c)] as const).filter(([, c]) => c !== undefined && c !== null)
    return out.length ? Object.fromEntries(out) : undefined
  }
  return normalizeDc(prune(room))
}

describe('DC: cards', () => {
  it('a Location draws on the first card of its type each turn, from the next one played', () => {
    let st = table(2, { p0: ['watchtower#0', 'kidFlash#0', 'kidFlash#1'] })
    st.players.p0.hero = 'cyborg'
    st.players.p0.deck = ['punch#0', 'punch#1', 'punch#2', 'punch#3']
    st = playCard(st, 'p0', 'watchtower#0')!
    expect(st.players.p0.locations).toEqual(['watchtower#0'])
    st = playCard(st, 'p0', 'kidFlash#0')!
    expect(st.players.p0.hand).toHaveLength(3) // Kid Flash's card and the Watchtower's
    st = playCard(st, 'p0', 'kidFlash#1')!
    expect(st.players.p0.hand).toHaveLength(3) // only Kid Flash's
  })

  it('The Flash draws one extra card the first time a card says draw', () => {
    let st = table(2, { p0: ['kidFlash#0', 'kidFlash#1'] })
    st.players.p0.hero = 'flash'
    st.players.p0.deck = ['punch#0', 'punch#1', 'punch#2', 'punch#3']
    st = playCard(st, 'p0', 'kidFlash#0')!
    expect(st.players.p0.hand).toHaveLength(3)
    st = playCard(st, 'p0', 'kidFlash#1')!
    expect(st.players.p0.hand).toHaveLength(3)
  })

  it('High-Tech Hero counts a Super Power played after it', () => {
    let st = table(2, { p0: ['highTechHero#0', 'kick#0'] })
    st.players.p0.hero = 'wonderWoman'
    st = playCard(st, 'p0', 'highTechHero#0')!
    expect(st.turn!.power).toBe(1)
    st = playCard(st, 'p0', 'kick#0')!
    expect(st.turn!.power).toBe(5)
  })

  it('The Riddler: pay 3 for the top of the main deck', () => {
    let st = table(2, { p0: ['riddler#0', 'superStrength#0'] })
    st = playCard(st, 'p0', 'riddler#0')!
    st = answerDc(st, 'p0', { cards: [], option: 'ability' })!
    st = playCard(st, 'p0', 'superStrength#0')!
    const top = st.mainDeck[0]
    st = riddlerGain(st, 'p0')!
    expect(st.turn!.power).toBe(2)
    expect(st.players.p0.discard).toContain(top)
    expect(riddlerGain(st, 'p0')).toBeNull()
  })

  it('Darkseid: none or two', () => {
    let st = table(2, { p0: ['darkseid#0', 'punch#0', 'vulnerability#0'] })
    st = playCard(st, 'p0', 'darkseid#0')!
    expect(answerDc(st, 'p0', { cards: ['punch#0'] })).toBeNull()
    st = answerDc(st, 'p0', { cards: ['punch#0', 'vulnerability#0'] })!
    expect(st.turn!.power).toBe(5)
    expect(st.destroyed).toEqual(['punch#0', 'vulnerability#0'])
  })

  it('end-of-game VP: Suicide Squad, Bizarro, Green Arrow, Weaknesses', () => {
    expect(vpOf(['suicideSquad#0', 'suicideSquad#1', 'suicideSquad#2'])).toBe(9)
    expect(vpOf(['bizarro#0', 'weakness#0', 'weakness#1'])).toBe(2)
    expect(vpOf(['greenArrow#0', 'kidFlash#0', 'kidFlash#1', 'robin#0'])).toBe(3)
    expect(vpOf(['greenArrow#0', 'kidFlash#0', 'kidFlash#1', 'robin#0', 'mera#0'])).toBe(5 + 4)
  })

  it('the +5 cards: met or not, with how many of the type count beside them', () => {
    expect(fivesOf(['punch#0'])).toEqual([])
    expect(fivesOf(['greenArrow#0', 'kidFlash#0', 'kidFlash#1', 'robin#0'])).toEqual([{ id: 'greenArrow', copies: 1, others: 3, need: 4, met: false }])
    expect(fivesOf(['greenArrow#0', 'greenArrow#1', 'kidFlash#0', 'kidFlash#1', 'robin#0', 'utilityBelt#0'])).toEqual([
      { id: 'greenArrow', copies: 2, others: 4, need: 4, met: true },
      { id: 'utilityBelt', copies: 1, others: 0, need: 4, met: false },
    ])
  })
})

describe('DC: Firebase', () => {
  it('survives Firebase dropping empty lists and objects', () => {
    let st = table(3, { p0: ['bane#0'], p1: ['lassoOfTruth#0'], p2: [] })
    st = playCard(st, 'p0', 'bane#0')!
    const strip = (v: unknown): unknown => {
      if (Array.isArray(v)) { const a = v.map(strip).filter(x => x !== undefined); return a.length ? a : undefined }
      if (v && typeof v === 'object') {
        const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, strip(x)]).filter(([, x]) => x !== undefined))
        return Object.keys(o).length ? o : undefined
      }
      return v
    }
    const back = normalizeDc(strip(JSON.parse(JSON.stringify(st))))
    expect(back.players.p2.hand).toEqual([])
    expect(back.bg!.pending!.prompts.p1.cards).toEqual(['lassoOfTruth#0'])
    expect(answerDc(back, 'p1', { cards: [] })).not.toBeNull()
  })
})

describe('DC: whole games', () => {
  it('random games always end, and no card is ever lost or copied', () => {
    const cardCount = (n: number) => MAIN_DECK.reduce((t, c) => t + c.copies, 0) + 16 + 20 + 8 + n * 10
    for (let g = 0; g < 60; g++) {
      const r = lcg(g + 1)
      const n = 2 + (g % 4)
      let st = startDc(lobby(n), g * 7919) as DcState
      let moves = 0
      const stack: DcState[] = []
      while (st.phase === 'playing') {
        if (++moves > 6000) throw new Error(`game ${g} did not end`)
        // an attack being answered: sometimes its target answers, sometimes the attacker plays on meanwhile
        if (waitingOn(st).length && (!canAct(st, st.turn!.pid) || r() < 0.5)) {
          const next = answerNext(st, pr => randomAnswer(pr, r))
          if (!next) throw new Error(`game ${g}: a random answer was refused`)
          st = next
        } else {
          const pid = st.turn!.pid
          const p = st.players[pid]
          const roll = r()
          let next: DcState | null = null
          if (roll > 0.9 && stack.length && !st.pending) next = undoTo(stack.pop()!, st, pid)
          else if (p.hand.length && roll < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
          else if (roll < 0.95) {
            const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
            const affordable = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
            if (affordable.length) next = buyCard(st, pid, affordable[Math.floor(r() * affordable.length)])
            else if (st.turn!.riddler) next = riddlerGain(st, pid)
          }
          const after = next ?? endTurn(st, pid) ?? st
          // keep the earlier states as the phone does: push before an undoable move, forget them otherwise
          if (next && after.turn?.pid === pid && !(roll > 0.9) && undoable(st, after, pid)) stack.push(st)
          else if (!(next && roll > 0.9)) stack.length = 0
          st = after
        }
        const all = allCards(st)
        if (new Set(all).size !== all.length) throw new Error(`game ${g}: a card is in two places`)
        if (all.length !== cardCount(n)) throw new Error(`game ${g}: ${all.length} cards, expected ${cardCount(n)}`)
      }
      expect(st.winners!.length).toBeGreaterThan(0)
      expect(st.scores).toHaveLength(n)
    }
  }, 120_000)
})

describe('DC: the log the motion reads', () => {
  it('play carries its Power; a Line-Up buy its slot; a defeat no buy; the end of a turn cleanup and refill', () => {
    let st = table(2, { p0: ['superStrength#0', 'superStrength#1', 'kick#0'] })
    st.players.p1.hand = []
    st = playCard(st, 'p0', 'superStrength#0')!
    expect(st.log.find(e => e.kind === 'play' && e.card === 'superStrength#0')?.power).toBe(5)
    st = playAll(st, 'p0')!
    const target = st.lineUp[2]
    st = buyCard(st, 'p0', { from: 'lineUp', inst: target })!
    expect(st.log.find(e => e.kind === 'buy' && e.card === target)).toMatchObject({ from: 'lineUp', slot: 2 })
    st.turn!.power = 20
    const sv = st.superVillains[0]
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    expect(st.log.some(e => e.kind === 'buy' && e.card === sv)).toBe(false)
    expect(st.log.find(e => e.kind === 'defeat')).toMatchObject({ card: sv, from: 'superVillain' })
    st.superVillains[0] = 'lexLuthor#0'
    st = endTurn(st, 'p0')!
    const kinds = st.log.map(e => e.kind)
    expect(kinds.indexOf('cleanup')).toBeLessThan(kinds.indexOf('refill'))
    expect(st.log.find(e => e.kind === 'refill')?.slots).toContain(2)
  })

  it('only a Super-Villain is logged as a reveal', () => {
    for (let g = 0; g < 10; g++) {
      let st = startDc(lobby(3), g * 31) as DcState
      for (let i = 0; i < 400 && st.phase === 'playing'; i++) {
        if (waitingOn(st).length) { st = answerNext(st, defaultAnswer)!; continue }
        const pid = st.turn!.pid
        st = (st.players[pid].hand.length ? playCard(st, pid, st.players[pid].hand[0]) : null) ?? endTurn(st, pid) ?? st
        for (const e of st.log) if (e.kind === 'reveal') expect(e.by).toBe('')
      }
    }
  })
})

describe('DC: undo', () => {
  it('takes plays and a buy back to an earlier state, the log running on', () => {
    const start = table(2, { p0: ['punch#0', 'superStrength#0', 'kick#0'] })
    let st = playCard(start, 'p0', 'superStrength#0')!
    expect(undoable(start, st, 'p0')).toBe(true)
    const mid = st
    st = playCard(st, 'p0', 'punch#0')!
    const target = st.lineUp.find(c => c && cardOf(c).cost <= 6)!
    st = buyCard(st, 'p0', { from: 'lineUp', inst: target })!
    expect(undoable(mid, st, 'p0')).toBe(true)
    const n = st.logCount
    const back = undoTo(mid, st, 'p0')!
    expect(back.turn!.power).toBe(5)
    expect(back.lineUp).toEqual(start.lineUp)
    expect(back.logCount).toBe(n + 1)
    expect(back.log[back.log.length - 1].kind).toBe('undo')
    const first = undoTo(start, back, 'p0')!
    expect(first.turn!.power).toBe(0)
    expect(first.players.p0.hand.sort()).toEqual(['kick#0', 'punch#0', 'superStrength#0'])
  })

  it('not after a draw, a peek or an attack; never once the turn is over', () => {
    const a = table(2, { p0: ['kidFlash#0'] }); expect(undoable(a, playCard(a, 'p0', 'kidFlash#0')!, 'p0')).toBe(false)
    const b = table(2, { p0: ['powerRing#0'] }); expect(undoable(b, playCard(b, 'p0', 'powerRing#0')!, 'p0')).toBe(false)
    const c = table(2, { p0: ['scarecrow#0'], p1: [] }); expect(undoable(c, playCard(c, 'p0', 'scarecrow#0')!, 'p0')).toBe(false)
    const d = table(2, { p0: ['punch#0'] })
    const ended = endTurn(playCard(d, 'p0', 'punch#0')!, 'p0')!
    expect(undoTo(d, ended, 'p0')).toBeNull()
  })

  it('a play that asks you something can be taken back once answered', () => {
    const start = table(2, { p0: ['heatVision#0', 'vulnerability#0'] })
    let st = playCard(start, 'p0', 'heatVision#0')!
    expect(undoable(start, st, 'p0')).toBe(true)
    st = answerDc(st, 'p0', { cards: ['vulnerability#0'] })!
    expect(undoable(start, st, 'p0')).toBe(true)
    st = undoTo(start, st, 'p0')!
    expect(st.players.p0.hand.sort()).toEqual(['heatVision#0', 'vulnerability#0'])
    expect(st.destroyed).not.toContain('vulnerability#0')
  })
})

describe('DC: reading the log', () => {
  it('what an undo took back is gone from the log read, and the rest stays', () => {
    let st = table(2, { p0: ['punch#30', 'superStrength#0'] })
    st = playCard(st, 'p0', 'punch#30')!
    const before = st
    st = playCard(st, 'p0', 'superStrength#0')!
    st = buyCard(st, 'p0', { from: 'kick' })!
    st = undoTo(before, st, 'p0')!
    const live = liveLog(st.log).filter(e => e.kind === 'play' || e.kind === 'buy').map(e => e.card)
    expect(live).toEqual(['punch#30'])
  })

  it('the final count\'s groups add up to the VP, whatever the set', () => {
    for (let g = 0; g < 6; g++) {
      const r = lcg(g + 77)
      let st = startDc(lobby(3), g * 13) as DcState
      for (let i = 0; i < 800 && st.phase === 'playing'; i++) {
        if (waitingOn(st).length) { st = answerNext(st, pr => randomAnswer(pr, r)) ?? st; continue }
        const pid = st.turn!.pid
        const hand = st.players[pid].hand
        const opts = [{ from: 'superVillain' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
        const ok = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
        st = (hand.length ? playCard(st, pid, hand[0]) : ok.length ? buyCard(st, pid, ok[0]) : null) ?? endTurn(st, pid) ?? st
      }
      for (const pid of st.seatOrder) {
        const sum = vpGroups(st.players[pid], false).reduce((n, x) => n + x.vp, 0)
        expect(sum).toBe(vpOf(ownedCards(st.players[pid])))
      }
    }
  })

  it('the final count says what Bizarro, Green Arrow and Suicide Squad earned, Bizarro with the Weaknesses', () => {
    const st = table(2, {})
    const p = st.players.p0
    p.deck = ['bizarro#0', 'weakness#0', 'weakness#1', 'weakness#2', 'suicideSquad#0', 'suicideSquad#1', 'greenArrow#0', 'greenArrow#1']
    p.hand = []; p.discard = []; p.locations = []
    const groups = vpGroups(p, false)
    const weak = groups.find(g => g.id === 'weak')!
    expect(weak.paid).toEqual([{ card: 'bizarro#0', vp: 6, why: '+2 for each Weakness' }])
    expect(weak.vp).toBe(3)
    expect(groups.find(g => g.id === 'sv')!.vp).toBe(0)
    expect(groups.find(g => g.id === 'villains')!.paid).toEqual([{ card: 'suicideSquad#0', vp: 4, why: '2 Suicide Squads' }])
    // two Green Arrows and no other heroes: they earned nothing, so they aren't named
    expect(groups.find(g => g.id === 'heroes')!.paid).toEqual([])
    expect(groups.reduce((n, g) => n + g.vp, 0)).toBe(vpOf(ownedCards(p)))
  })
})

describe('DC: an attack that did nothing to you', () => {
  it('says so once it has finished, and not when it did something', () => {
    // Bane: each foe discards a card from their hand. An empty hand: nothing to discard
    let st = table(2, { p0: ['bane#0'], p1: [] })
    st = playCard(st, 'p0', 'bane#0')!
    st = settleDc(st) ?? st
    const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    const atk = st.log.find(e => e.kind === 'attack')!
    expect(untouchedBy(st, 'p1', hit.n)).toEqual({ card: 'bane', source: 'Ann’s Bane', atkN: atk.n, by: 'p0' })
    // the screen says what the Attack was meant to do, why it did nothing, and is keyed by the Attack (not the hit)
    const sc = scratchItem(st, 'p1', { attack: 'bane', by: 'p0', atkN: atk.n, n: hit.n })
    expect(sc.scratch!.meant).toMatch(/discard/i)
    expect(sc.scratch!.why).toMatch(/no cards in your hand/i)
    expect(sc.scratch!.atkN).toBe(atk.n)
    // one card: it's discarded
    let st2 = table(2, { p0: ['bane#0'], p1: ['punch#9'] })
    st2 = playCard(st2, 'p0', 'bane#0')!
    st2 = settleDc(st2) ?? st2
    const hit2 = st2.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    expect(untouchedBy(st2, 'p1', hit2.n)).toBe('touched')
  })

  it('is touched when the top card of your deck was discarded, whatever came of it', () => {
    for (const [card, top] of [['poisonIvy#0', 'punch#9'], ['poisonIvy#0', 'robin#0']] as const) {
      let st = table(2, { p0: [card], p1: [] })
      st.players.p1.deck.unshift(top)
      st = playCard(st, 'p0', card)!
      st = settleDc(st) ?? st
      const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
      expect(st.log.some(e => e.kind === 'discard' && e.by === 'p1' && e.from === 'deck'), card + top).toBe(true)
      expect(untouchedBy(st, 'p1', hit.n), card + ' ' + top).toBe('touched')
    }
  })

  it('news from an Attack says what it was meant to do, once for each log entry, under a headline for what it did', () => {
    let st = table(2, { p0: ['poisonIvy#0'], p1: ['punch#9'] })
    for (const e of st.log) if (e.kind === 'turn') e.by = 'p0'
    st.players.p1.deck.unshift('vulnerability#9')
    const from = st.logCount
    st = playCard(st, 'p0', 'poisonIvy#0')!
    st = settleDc(st) ?? st
    const news = happenedTo(st, 'p1', from, new Set())
    expect(news.length).toBeGreaterThan(0)
    expect(new Set(news.map(x => x.n)).size).toBe(news.length)
    expect(news.every(x => x.srcCard === 'poisonIvy#0' || baseId(x.srcCard ?? '') === 'poisonIvy')).toBe(true)
    expect(news[0].meant).toMatch(/top card/i)
    expect(news.find(x => x.fx === 'topdiscard')).toBeTruthy()
    // all one kind of thing: its own headline; a mix of them is a hit
    expect(newsHead([{ fx: 'topdiscard' }]).title).toBe('TOP CARD DISCARDED!')
    expect(newsHead([{ fx: 'topdiscard' }, { fx: 'weakness' }]).title).toBe('YOU WERE HIT!')
    expect(newsHead([{ fx: 'dredge' }, { fx: 'resurrect' }]).own).toBe(true)
  })

  it('waits while it is still going', () => {
    // two cards: p1 is still choosing which to discard
    let st = table(2, { p0: ['bane#0'], p1: ['punch#9', 'kick#9'] })
    st = playCard(st, 'p0', 'bane#0')!
    st = settleDc(st) ?? st
    const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    expect(untouchedBy(st, 'p1', hit.n)).toBe('going')
  })
})

describe('DC: two Attacks landing in one update are each judged on their own', () => {
  /** What TableNews makes of p1's hits when its last look was `before` and its next is `st` (everything between unseen):
   *  for each Attack, 'scratch' (NOT A SCRATCH!), 'news' (it did something) or 'going'. */
  function judged(before: DcState, st: DcState): Record<string, string> {
    const base = zonesHash(before, 'p1')
    const out: Record<string, string> = {}
    for (const hit of st.log.filter(e => e.n > before.logCount && e.kind === 'hit' && e.by === 'p1')) {
      const what = untouchedBy(st, 'p1', hit.n)
      out[baseId(hit.card!)] = what === 'going' ? 'going' : typeof what === 'object' && unmovedBy(st, 'p1', hit.n, base, true) ? 'scratch' : 'news'
    }
    return out
  }
  const clone = (s: DcState): DcState => JSON.parse(JSON.stringify(s))
  const run = (st: DcState, card: string) => { const s = playCard(st, 'p0', card)!; return settleDc(s) ?? s }

  it('the first gives a Weakness, the second does nothing: the second is NOT A SCRATCH!, the first has its news', () => {
    // Scarecrow: each foe gains a Weakness. Bane: each foe discards a card (an empty hand: nothing)
    const before = table(2, { p0: ['scarecrow#0', 'bane#0'], p1: [] })
    for (const e of before.log) if (e.kind === 'turn') e.by = 'p0'
    const st = run(run(clone(before), 'scarecrow#0'), 'bane#0')
    expect(st.log.filter(e => e.kind === 'hit' && e.by === 'p1').every(e => typeof e.sig === 'number')).toBe(true)
    expect(judged(before, st)).toEqual({ scarecrow: 'news', bane: 'scratch' })
    expect(happenedTo(st, 'p1', before.logCount, new Set()).map(x => [x.fx, baseId(x.srcCard ?? '')])).toEqual([['weakness', 'scarecrow']])
    // Firebase: the hit's `sig` is a plain number and survives the round trip
    const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    expect(Object.values(hit).every(v => v !== undefined)).toBe(true)
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).log.find(e => e.n === hit.n)).toEqual(hit)
  })

  it('the first does nothing, the second gives a Weakness: the first is NOT A SCRATCH!, the second has its news', () => {
    const before = table(2, { p0: ['scarecrow#0', 'bane#0'], p1: [] })
    for (const e of before.log) if (e.kind === 'turn') e.by = 'p0'
    const st = run(run(clone(before), 'bane#0'), 'scarecrow#0')
    expect(judged(before, st)).toEqual({ bane: 'scratch', scarecrow: 'news' })
    expect(happenedTo(st, 'p1', before.logCount, new Set()).map(x => [x.fx, baseId(x.srcCard ?? '')])).toEqual([['weakness', 'scarecrow']])
  })

  it('a change the log doesn’t say counts against the Attack it came under, not the other (hits from before the engine closed them)', () => {
    // two Banes on an empty hand: the log has nothing for either. A card of p1's moved with no entry, under one of them
    const before = table(2, { p0: ['bane#0', 'bane#1'], p1: [] })
    // (a room from before hits said `moved` themselves: the signatures are all there is)
    const move = (s: DcState) => { for (const e of s.log) delete e.moved; s.players.p1.discard.push(s.players.p1.deck.shift()!); return s }
    const hitsOf = (s: DcState) => s.log.filter(e => e.kind === 'hit' && e.by === 'p1').map(e => e.n)
    const base = zonesHash(before, 'p1')
    // under the first
    let st = run(move(run(clone(before), 'bane#0')), 'bane#1')
    let [h1, h2] = hitsOf(st)
    expect(typeof untouchedBy(st, 'p1', h1)).toBe('object')
    expect([unmovedBy(st, 'p1', h1, base, true), unmovedBy(st, 'p1', h2, base, true)]).toEqual([false, true])
    // under the second
    st = move(run(run(clone(before), 'bane#0'), 'bane#1'))
    ;[h1, h2] = hitsOf(st)
    expect([unmovedBy(st, 'p1', h1, base, true), unmovedBy(st, 'p1', h2, base, true)]).toEqual([true, false])
    // an Attack that was still going at the last look is judged against now, whatever landed after it
    expect(unmovedBy(st, 'p1', h1, base, false)).toBe(false)
    // neither moved anything: both NOT A SCRATCH!
    st = run(run(clone(before), 'bane#0'), 'bane#1')
    ;[h1, h2] = hitsOf(st)
    // (the engine closed both hits: nothing of p1's moved in either Attack)
    expect(st.log.filter(e => e.kind === 'hit' && e.by === 'p1').map(e => e.moved)).toEqual([false, false])
    expect([unmovedBy(st, 'p1', h1, base, true), unmovedBy(st, 'p1', h2, base, true)]).toEqual([true, true])
    for (const e of st.log) delete e.moved
    expect([unmovedBy(st, 'p1', h1, base, true), unmovedBy(st, 'p1', h2, base, true)]).toEqual([true, true])
  })

  it('a hit written without its own signature falls back on the phone’s last look (it may under-show, never wrongly show)', () => {
    const before = table(2, { p0: ['scarecrow#0', 'bane#0'], p1: [] })
    const st = run(run(clone(before), 'scarecrow#0'), 'bane#0')
    for (const e of st.log) { delete e.sig; delete e.moved; delete e.atk }
    expect(judged(before, st)).toEqual({ scarecrow: 'news', bane: 'news' })
    // one Attack alone, nothing moved: still NOT A SCRATCH!
    const one = run(clone(table(2, { p0: ['bane#0'], p1: [] })), 'bane#0')
    for (const e of one.log) { delete e.sig; delete e.moved; delete e.atk }
    const hit = one.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    expect(unmovedBy(one, 'p1', hit.n, zonesHash(table(2, { p0: ['bane#0'], p1: [] }), 'p1'), true)).toBe(true)
  })
})

describe('DC: two Attacks open at once are told apart by the Attack each log entry was written under', () => {
  const wire = (s: DcState): DcState => normalizeDc(JSON.parse(JSON.stringify(s)))
  /** Bane (Ann's, on the attack track) has hit Ben and Cat and waits on Cat, who has two cards to choose from; Ben's
   *  one card is already his answer. Ben's deck and discard pile are empty. */
  function baneOpen(): DcState {
    let st = table(3, { p0: ['bane#0'], p1: ['punch#9'], p2: ['punch#8', 'kick#9'] })
    for (const e of st.log) if (e.kind === 'turn') e.by = 'p0'
    st.players.p1.deck = []
    st.players.p1.discard = []
    st = playCard(st, 'p0', 'bane#0')!
    return settleDc(st) ?? st
  }
  /** ... then an Attack of Cat's lands on Ben from the main track (as a Madness card would): Poison Ivy, which finds no
   *  top card on his deck and does nothing. */
  function ivyLands(st: DcState): DcState {
    const s = wire(st)
    coreAttack(s, 'p2', 'poisonIvy', ['p1'], 'hit')
    coreRun(s)
    return s
  }
  /** ... then Cat answers Bane, and it finishes: Ben's one card is discarded, after Poison Ivy's entries in the log. */
  function baneEnds(st: DcState): DcState {
    const s = answerDc(wire(st), 'p2', { cards: ['punch#8'] })!
    return settleDc(s) ?? s
  }
  const hitsOn = (s: DcState) => s.log.filter(e => e.kind === 'hit' && e.by === 'p1')

  it('every entry of an Attack carries its id, through Firebase and a prompt, and the hit says whether it moved your cards', () => {
    const open = baneOpen()
    expect(waitingOn(open)).toEqual(['p2'])
    const atk = open.log.find(e => e.kind === 'attack')!
    expect(atk.atk).toBe(atk.n)
    expect(hitsOn(open)[0]).toMatchObject({ card: 'bane', atk: atk.n })
    expect(hitsOn(open)[0].moved).toBeUndefined()
    expect(wire(open).bg?.pending?.atk).toBe(atk.n)
    const st = baneEnds(ivyLands(open))
    const [a, b] = hitsOn(st)
    expect([baseId(a.card!), baseId(b.card!)]).toEqual(['bane', 'poisonIvy'])
    expect(b.atk).not.toBe(a.atk)
    expect([a.moved, b.moved]).toEqual([true, false])
    const gone = st.log.find(e => e.kind === 'discard' && e.by === 'p1')!
    expect(gone.atk).toBe(a.atk)
    expect(gone.n).toBeGreaterThan(b.n)
    // nothing undefined goes to Firebase, and what isn't an Attack's has no id
    for (const e of st.log) expect(Object.values(e).every(v => v !== undefined)).toBe(true)
    expect(st.log.filter(e => e.kind === 'turn' || e.kind === 'play').every(e => e.atk === undefined)).toBe(true)
    expect(wire(st).log).toEqual(st.log)
  })

  it('the second did nothing and says so, though the first’s effect is logged after it; the first has its news, under its own name', () => {
    const before = baneOpen()
    const base = zonesHash(before, 'p1')
    const mid = ivyLands(before)
    const [a0, b0] = hitsOn(mid)
    // while Bane still waits on Cat: it is going; Poison Ivy has finished, having done nothing
    expect(untouchedBy(mid, 'p1', a0.n)).toBe('going')
    expect(untouchedBy(mid, 'p1', b0.n)).toMatchObject({ card: 'poisonIvy', by: 'p2' })
    expect(unmovedBy(mid, 'p1', b0.n, base, true)).toBe(true)
    const st = baneEnds(mid)
    const [a, b] = hitsOn(st)
    expect(untouchedBy(st, 'p1', a.n)).toBe('touched')
    expect(untouchedBy(st, 'p1', b.n)).toMatchObject({ card: 'poisonIvy', by: 'p2' })
    expect(unmovedBy(st, 'p1', b.n, base, true)).toBe(true)
    expect(unmovedBy(st, 'p1', b.n, base, false)).toBe(true)
    // the discard is Bane's, not the Attack whose entry comes last before it
    expect(happenedTo(st, 'p1', before.logCount - 1, new Set()).map(x => [x.fx, baseId(x.srcCard ?? ''), x.by, x.source])).toEqual([['discard', 'bane', 'p0', 'Ann’s Bane']])
  })

  it('the first moved a card with nothing in the log to say so: it is not NOT A SCRATCH!, and the second still is', () => {
    const before = baneOpen()
    const base = zonesHash(before, 'p1')
    const st = baneEnds(ivyLands(before))
    // (as if Bane's discard had been written nowhere)
    st.log = st.log.filter(e => !(e.kind === 'discard' && e.by === 'p1'))
    const [a, b] = hitsOn(st)
    // by position and signature alone the first looked unmoved: its cards stood the same when the second reached them
    expect(a.sig).toBe(b.sig)
    expect(typeof untouchedBy(st, 'p1', a.n)).toBe('object')
    expect(unmovedBy(st, 'p1', a.n, base, true)).toBe(false)
    expect(unmovedBy(st, 'p1', a.n, base, false)).toBe(false)
    expect(typeof untouchedBy(st, 'p1', b.n)).toBe('object')
    expect(unmovedBy(st, 'p1', b.n, base, true)).toBe(true)
  })
})

describe('DC: a foe who plays a card of yours without taking it is news', () => {
  it('X-Ray Vision: the top card of your deck was played and is still there; shown and not played is no news', () => {
    let st = table(2, { p0: ['xRayVision#0'], p1: [] })
    for (const e of st.log) if (e.kind === 'turn') e.by = 'p0'
    st.players.p1.deck.unshift('kick#9')
    const from = st.logCount
    st = playCard(st, 'p0', 'xRayVision#0')!
    const pass = answerDc(st, 'p0', { cards: [] })!
    expect(happenedTo(settleDc(pass) ?? pass, 'p1', from, new Set())).toEqual([])
    st = answerDc(st, 'p0', { cards: ['kick#9'] })!
    st = settleDc(st) ?? st
    expect(st.players.p1.deck[0]).toBe('kick#9')
    const news = happenedTo(st, 'p1', from, new Set())
    expect(news).toHaveLength(1)
    expect(news[0]).toMatchObject({ fx: 'borrowed', card: 'kick#9', by: 'p0', source: 'Ann’s X-Ray Vision', srcCard: 'xRayVision', tag: ['▶ PLAYED', 'n'],
      line: 'Ann played your Kick, the top card of your deck. It is back on top of your deck.' })
    expect(newsHead(news).title).toBe('YOUR CARD PLAYED!')
    // Ann herself hears nothing of it
    expect(happenedTo(st, 'p0', from, new Set())).toEqual([])
    expect(ownTurnNews(st, 'p0', from)).toEqual([])
  })
})

describe('DC: Clayface can\'t play again a card still resolving (the official ruling, 2026-12-02)', () => {
  it('X-Ray Vision playing a foe\'s Clayface: Clayface can\'t choose that X-Ray Vision', () => {
    let st = table(2, { p0: ['punch#0', 'catwoman#0', 'xRayVision#0'], p1: [] })
    st.players.p1.deck.unshift('clayface#9')
    st = playCard(st, 'p0', 'punch#0')!
    st = playCard(st, 'p0', 'catwoman#0')!
    st = playCard(st, 'p0', 'xRayVision#0')!
    st = answerDc(st, 'p0', { cards: ['clayface#9'] })!
    st = settleDc(st) ?? st
    const pr = promptOf(st, 'p0')!.prompt
    expect(pr.cardId).toBe('clayface')
    expect(pr.cards).toEqual(['punch#0', 'catwoman#0'])
    expect(st.turn!.resolving).toEqual(['xRayVision#0'])
    st = answerDc(st, 'p0', { cards: ['catwoman#0'] })!
    st = settleDc(st) ?? st
    // the X-Ray Vision has finished resolving once the borrowed Clayface is done
    expect(st.turn!.resolving).toBeUndefined()
  })
  it('a borrowed X-Ray Vision has left its owner\'s deck: it reveals the card under it, not itself', () => {
    let st = table(2, { p0: ['xRayVision#0'], p1: [] })
    st.players.p1.deck.unshift('xRayVision#9', 'catwoman#9')
    st = playCard(st, 'p0', 'xRayVision#0')!
    st = answerDc(st, 'p0', { cards: ['xRayVision#9'] })!
    st = settleDc(st) ?? st
    const pr = promptOf(st, 'p0')!.prompt
    expect(pr.cardId).toBe('xRayVision')
    expect(pr.cards).toEqual(['catwoman#9'])
  })
})

describe('DC: The Joker’s First Appearance skips a player who avoided it', () => {
  /** The Joker on top, face down; p0 ends their turn and he appears. */
  function jokerAppears(n: number, hands: Record<string, string[]>): DcState {
    let st = table(n, hands)
    st.superVillains = ['joker#0', ...st.superVillains.filter(c => baseId(c) !== 'joker')]
    st.svFaceUp = false
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 4 && st.pending?.cont.card === '_turn'; i++) st = answerNext(st, defaultAnswer)!
    return st
  }
  const defend = (st: DcState, pid: string, cards: string[]) => settleDc(answerDc(st, pid, { cards })!) ?? answerDc(st, pid, { cards })!

  it('four players, one blocks: they pass nothing and are given nothing; the player on their right passes round them', () => {
    // seats p0 → p1 → p2 → p3 → p0 (each passes to their left, the next seat); p1 blocks
    let st = jokerAppears(4, { p0: ['punch#30'], p1: ['superSpeed#0', 'kick#30'], p2: ['kick#31', 'punch#32'], p3: ['punch#33', 'vulnerability#34'] })
    expect(st.pending!.prompts.p1.kind).toBe('defend')
    st = defend(st, 'p1', ['superSpeed#0'])
    for (let i = 0; i < 4 && st.pending?.cont.card === '_attack'; i++) st = answerNext(st, () => ({ cards: [] }))!
    st = settleDc(st) ?? st
    // the choice: not for p1; p0, on p1's right, is told they pass to p2
    const pr = st.pending!.prompts
    expect(Object.keys(pr).sort()).toEqual(['p0', 'p2', 'p3'])
    expect(pr.p0.text).toContain('Cat')
    const p1Before = zonesSig(st, 'p1')
    // p0 keeps the new hand they drew: pass its first card
    const p0Card = st.players.p0.hand[0]
    st = answerDc(st, 'p0', { cards: [p0Card] })!
    st = answerDc(st, 'p2', { cards: ['kick#31'] })!
    st = answerDc(st, 'p3', { cards: ['punch#33'] })!
    st = settleDc(st) ?? st
    const passes = st.log.filter(e => e.kind === 'pass').map(e => [e.by, e.card, e.to])
    expect(passes).toEqual([['p0', p0Card, 'p2'], ['p2', 'kick#31', 'p3'], ['p3', 'punch#33', 'p0']])
    expect(st.players.p2.discard).toContain(p0Card)
    expect(st.players.p3.discard).toContain('kick#31')
    // the blocked player: nothing passed, nothing received, no Weakness
    expect(zonesSig(st, 'p1')).toBe(p1Before)
    expect(st.log.some(e => (e.kind === 'pass' && (e.by === 'p1' || e.to === 'p1')) || (e.kind === 'gain' && e.by === 'p1'))).toBe(false)
    // a card costing 1 or more gives the player who got it a Weakness (p3 got the Kick)
    expect(st.players.p3.deck[0].startsWith('weakness') || st.players.p3.discard.some(c => c.startsWith('weakness'))).toBe(true)
  })

  it('everyone takes it: each passes to the player on their left, as before', () => {
    let st = jokerAppears(3, { p0: ['punch#30'], p1: ['punch#31', 'vulnerability#41'], p2: ['punch#32', 'vulnerability#42'] })
    for (let i = 0; i < 4 && st.pending?.cont.card === '_attack'; i++) st = answerNext(st, () => ({ cards: [] }))!
    st = settleDc(st) ?? st
    expect(Object.keys(st.pending!.prompts).sort()).toEqual(['p0', 'p1', 'p2'])
    const p0Card = st.players.p0.hand[0]
    st = answerDc(st, 'p0', { cards: [p0Card] })!
    st = answerDc(st, 'p1', { cards: ['punch#31'] })!
    st = answerDc(st, 'p2', { cards: ['punch#32'] })!
    st = settleDc(st) ?? st
    expect(st.log.filter(e => e.kind === 'pass').map(e => [e.by, e.to])).toEqual([['p0', 'p1'], ['p1', 'p2'], ['p2', 'p0']])
  })

  it('only one player left in it: nobody to pass to, so nothing happens', () => {
    let st = jokerAppears(2, { p0: ['punch#30'], p1: ['superSpeed#0', 'kick#30'] })
    st = defend(st, 'p1', ['superSpeed#0'])
    for (let i = 0; i < 4 && st.pending?.cont.card === '_attack'; i++) st = answerNext(st, () => ({ cards: [] }))!
    st = settleDc(st) ?? st
    expect(st.pending).toBeUndefined()
    expect(st.log.some(e => e.kind === 'pass')).toBe(false)
    expect(st.turn!.pid).toBe('p1')
  })
})

describe('DC: news for an Attack that only showed your cards, and for your own turn', () => {
  it('Sinestro appears and you hold no Hero: YOU REVEALED!, once for the Attack, nothing came of it', () => {
    let st = table(2, { p0: ['punch#30'], p1: ['punch#31', 'kick#31'] })
    st.superVillains = ['sinestro#0', ...st.superVillains.filter(c => baseId(c) !== 'sinestro')]
    st.svFaceUp = false
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 6 && waitingOn(st).length; i++) st = settleDc(answerNext(st, pr => (pr.kind === 'defend' ? { cards: [] } : defaultAnswer(pr)))!) ?? st
    const hit = st.log.find(e => e.kind === 'hit' && e.by === 'p1')!
    const what = untouchedBy(st, 'p1', hit.n)
    if (typeof what !== 'object') throw new Error('expected it finished: ' + what)
    expect(what.shown?.map(c => c.card)).toEqual(['punch#31', 'kick#31'])
    const item = shownItem(st, 'p1', what, hit.n)
    expect(item.fx).toBe('revealed')
    expect(item.line).toBe('You showed your hand: 2 cards, none that it was looking for. Nothing came of it.')
    expect(item.meant).toMatch(/reveals their hand/i)
    expect(newsHead([item]).title).toBe('YOU REVEALED!')
  })

  it('your own turn: a card back from your discard pile and a card under your deck are banners; a play, a buy and a draw are not', () => {
    let st = table(2, { p0: ['robin#0', 'zatannaZatara#0', 'kidFlash#0', 'punch#30'], p1: [] })
    for (const e of st.log) if (e.kind === 'turn') e.by = 'p0'
    st.players.p0.discard = ['utilityBelt#0', 'batmobile#0', 'punch#40', 'kick#40']
    const from = st.logCount
    st = playCard(st, 'p0', 'robin#0')!
    st = answerDc(st, 'p0', { cards: ['utilityBelt#0'] })!
    st = settleDc(st) ?? st
    st = playCard(st, 'p0', 'zatannaZatara#0')!
    st = answerDc(st, 'p0', { cards: ['punch#40', 'kick#40'] })!
    st = settleDc(st) ?? st
    st = playCard(st, 'p0', 'kidFlash#0')!
    st = playCard(st, 'p0', 'punch#30')!
    st = buyCard(st, 'p0', { from: 'kick' })!
    expect(st.players.p0.deck.slice(-2)).toEqual(['punch#40', 'kick#40'])
    const items = ownTurnNews(st, 'p0', from)
    expect(items.map(x => x.fx)).toEqual(['retrieve', 'bottom', 'bottom'])
    expect(items[0].source).toBe('Your Robin')
    const banners = ownBanners(items)
    expect(banners.map(b => [b.title, b.name])).toEqual([['BACK IN YOUR HAND!', 'Utility Belt'], ['UNDER YOUR DECK!', 'Punch and Kick']])
    expect(banners[0].card).toBe('utilityBelt#0')
    expect(new Set(banners.map(b => b.key)).size).toBe(2)
    // the full news still leaves your own turn out, and the other player hears nothing of it
    expect(happenedTo(st, 'p0', from, new Set())).toEqual([])
    expect(ownTurnNews(st, 'p1', from)).toEqual([])
    // nothing new since: nothing again
    expect(ownTurnNews(st, 'p0', st.logCount)).toEqual([])
  })
})

describe('DC: Play All', () => {
  it('plays a Location first, and only the cards it was given', () => {
    const loc = MAIN_DECK.find(c => c.type === 'location')!.id
    const st = table(2, { p0: ['punch#0', 'punch#1', `${loc}#0`, 'vulnerability#0'] })
    const after = playAll(st, 'p0', ['punch#0', `${loc}#0`])!
    const plays = after.log.filter(e => e.kind === 'play').map(e => e.card)
    expect(plays.slice(0, 2)).toEqual([`${loc}#0`, 'punch#0'])
    expect(after.players.p0.hand).toEqual(expect.arrayContaining(['punch#1', 'vulnerability#0']))
  })

  it('asked to, leaves a card that asks something for a round of its own', () => {
    const st = table(2, { p0: ['penguin#0', 'punch#0', 'punch#1'] })
    // what The Penguin draws, so that which two to discard is a real question
    st.players.p0.deck = ['kick#0', 'superStrength#0', ...st.players.p0.deck]
    const first = playAll(st, 'p0', undefined, true)!
    expect(first.log.filter(e => e.kind === 'play').map(e => e.card)).toEqual(['punch#0', 'punch#1'])
    expect(canAct(first, 'p0')).toBe(true)
    const second = playAll(first, 'p0', undefined, true)!
    expect(second.log.filter(e => e.kind === 'play').map(e => e.card)).toEqual(['punch#0', 'punch#1', 'penguin#0'])
  })
})
