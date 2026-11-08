import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, buyCard, canAct, dcAbilities, endTurn, normalizeDc,
  ownedCards, playCard, priceOf, scoresOf, setDcBaseOptions, setDcOptions, startDc, threshold, waitingOn,
} from '../dcLogic'
import { dcCard, heroesIn } from '../../data/dcCards'
import { WL_BACKS, WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS } from '../../data/dcWolCards'

function lobby(n: number, o: { wol?: boolean; bn?: boolean; draft?: boolean } = { wol: true }): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return setDcBaseOptions(st, o) as DcState
}

const drafted = (st: DcState): DcState => {
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  return st
}

/** A War of Light game after the draft, the turn on p0 with these hands, empty piles, no heroes unless named. */
function table(n: number, hands: Record<string, string[]>, heroes: Record<string, string> = {}, seed = 7): DcState {
  const st = drafted(startDc(lobby(n), seed) as DcState)
  st.turn!.pid = 'p0'
  st.turn!.mem = {}
  for (const pid of st.seatOrder) {
    const p = st.players[pid]
    p.discard = []
    p.hand = hands[pid] ?? []
    p.crypt = []
    p.locations = []
    p.hero = heroes[pid] ?? ''
    p.deck = Array.from({ length: 10 }, (_, i) => `punch#${pid}d${i}`)
  }
  return st
}

const answer = (st: DcState, pid: string, a: Partial<DcAnswer>) => answerDc(st, pid, { cards: [], ...a }) as DcState
const power = (st: DcState) => st.turn!.power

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

describe('War of Light: the cards', () => {
  it('ids start with wl and never repeat; 8 Super-Villains, 12 heroes, 9 Black Lantern backs (one front in each colour) naming their fronts', () => {
    const all = [...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS]
    expect(new Set(all.map(c => c.id)).size).toBe(all.length)
    for (const c of all) expect(c.id.startsWith('wl')).toBe(true)
    expect(WL_SUPER_VILLAINS).toHaveLength(8)
    expect(WL_HEROES).toHaveLength(12)
    expect(WL_BACKS).toHaveLength(9)
    expect(new Set(WL_BACKS.map(b => dcCard(b.blFront!).wl!.colour)).size).toBe(9)
    for (const b of WL_BACKS) expect(dcCard(b.blFront!).blBack).toBe(b.id)
    expect(WL_MAIN_DECK.reduce((n, c) => n + c.copies, 0)).toBeLessThanOrEqual(200)
  })
  it('every card that stays says so, and every keyword in the data is in the text', () => {
    for (const c of WL_MAIN_DECK) {
      if (c.ongoing || c.type === 'location') expect(c.text).toMatch(/leave it in front of you/)
      if (c.wl?.madness) expect(c.text).toMatch(/Madness —/)
      if (c.wl?.fallen) expect(c.text).toMatch(/Fallen —/)
      if (c.wl?.reborn) expect(c.text).toMatch(/Reborn —/)
      if (c.wl?.linger) expect(c.text).toMatch(/Linger\./)
      if (c.rise) expect(c.text).toMatch(/Rise\./)
      if (c.defense) expect(c.text).toMatch(/Defense:/)
      if (c.attack) expect(c.text).toMatch(/Attack:/)
    }
  })
})

describe('War of Light: the lobby and the deal', () => {
  it('War of Light and Blackest Night take each other out; adding either turns the draft on', () => {
    let st = lobby(2, { wol: true })
    expect(st.wol).toBe(true)
    expect(st.draft).toBe(true)
    st = setDcBaseOptions(st, { bn: true })!
    expect(st.bn).toBe(true)
    expect(st.wol).toBeUndefined()
    st = setDcBaseOptions(st, { wol: true })!
    expect(st.wol).toBe(true)
    expect(st.bn).toBeUndefined()
    expect(setDcOptions(st, 'jld')!.wol).toBeUndefined()
  })
  it('the deal: its main deck alone, Black Hand on top of its eight Super-Villains, its heroes drafted, a Crypt each', () => {
    const st = drafted(startDc(lobby(3), 11) as DcState)
    expect(st.superVillains[0]).toBe('wlSvBlackHand#0')
    expect(st.superVillains).toHaveLength(8)
    for (const c of [...st.mainDeck, ...st.lineUp]) expect(c.startsWith('wl')).toBe(true)
    const heroes = new Set(WL_HEROES.map(h => h.id))
    for (const id of st.seatOrder) { expect(heroes.has(st.players[id].hero)).toBe(true); expect(st.players[id].crypt).toEqual([]) }
    expect(heroesIn(st)).toBe(WL_HEROES)
  })
  it('the flag and the Crypts survive a save and a reload', () => {
    const st = drafted(startDc(lobby(2), 3) as DcState)
    st.players.p0.crypt = ['wlDexStarr#0']
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect(back.wol).toBe(true)
    expect(back.players.p0.crypt).toEqual(['wlDexStarr#0'])
  })
})

describe('War of Light: the keywords', () => {
  it('Madness: discarded from your hand on your turn, Fear Gas gives +3; the Yellow Battery and Psycho-Pirate are paid', () => {
    let st = table(2, { p0: ['wlScarecrow#0', 'wlFearGas#0'] }, { p0: 'wlhPsychoPirate' })
    st.players.p0.locations = ['wlYellowBattery#0']
    st = playCard(st, 'p0', 'wlScarecrow#0')!
    st = answer(st, 'p0', { cards: ['wlFearGas#0', st.players.p0.hand.find(c => c !== 'wlFearGas#0')!] })
    // Scarecrow 0, Fear Gas's Madness 3, the Battery 1, Psycho-Pirate 1 and a card
    expect(power(st)).toBe(5)
    // one left of Scarecrow's two, and Psycho-Pirate's
    expect(st.players.p0.hand).toHaveLength(2)
  })
  it('Madness: a card surveiled off the deck does not go off (from the hand only)', () => {
    let st = table(2, { p0: ['wlBlueRing#0'] })
    st.players.p0.deck = ['wlFearGas#0', 'punch#a', 'punch#b']
    st = playCard(st, 'p0', 'wlBlueRing#0')!
    st = answer(st, 'p0', { cards: ['wlFearGas#0', 'punch#a'] })
    // Tide 2: +2; no Madness
    expect(power(st)).toBe(2)
    expect(st.players.p0.discard).toContain('wlFearGas#0')
  })
  it('Fallen: Blood Rage destroys Dex-Starr from the hand: +1, +2 for the destroy, +3 for Dex-Starr; it goes to the Crypt', () => {
    let st = table(2, { p0: ['wlBloodRage#0', 'wlDexStarr#0'] })
    st = playCard(st, 'p0', 'wlBloodRage#0')!
    st = answer(st, 'p0', { cards: ['wlDexStarr#0'] })
    expect(power(st)).toBe(6)
    expect(st.players.p0.crypt).toEqual(['wlDexStarr#0'])
  })
  it('a Black Lantern front destroyed flips into the hand; White Light brings the back from the Crypt as its Hero side', () => {
    let st = table(2, { p0: ['wlHawk#0', 'wlFirestorm#0', 'wlWhiteLight#0'] })
    st = playCard(st, 'p0', 'wlHawk#0')!
    st = answer(st, 'p0', { cards: ['wlFirestorm#0'] })
    expect(st.players.p0.hand).toContain('wlBlFirestorm#0')
    st.players.p0.hand = ['wlWhiteLight#0']
    st.players.p0.crypt = ['wlBlFirestorm#0']
    st = playCard(st, 'p0', 'wlWhiteLight#0')!
    expect(st.players.p0.hand).toEqual(['wlFirestorm#0'])
    expect(st.players.p0.crypt).toEqual([])
  })
  it('Reborn: Jason Todd back from the Crypt draws two; Kyle Rayner is paid and draws once', () => {
    let st = table(2, { p0: ['wlWhiteLight#0'] }, { p0: 'wlhKyle' })
    st.players.p0.crypt = ['wlJasonTodd#0']
    st = playCard(st, 'p0', 'wlWhiteLight#0')!
    // White Light 1, Kyle 1
    expect(power(st)).toBe(2)
    // Jason Todd, two from Reborn, one from Kyle
    expect(st.players.p0.hand).toHaveLength(4)
  })
  it('Rise: discard a card to play it from the pile; then it is destroyed into the Crypt', () => {
    let st = table(2, { p0: ['punch#x'] })
    st.players.p0.discard = ['wlUndyingWill#0']
    const rise = dcAbilities(st, 'p0').find(a => a.key === 'rise:wlUndyingWill#0')!
    expect(rise.ready).toBe(true)
    st = activateDcAbility(st, 'p0', rise.key)!
    expect(st.players.p0.crypt).toEqual(['wlUndyingWill#0'])
    expect(st.players.p0.discard).toEqual(['punch#x'])
    expect(st.players.p0.hand).toHaveLength(1)
  })
  it('Talia pays off a card played from the pile; Gentleman Ghost rises with no discard', () => {
    let st = table(2, { p0: ['wlTalia#0'] })
    st.players.p0.discard = ['wlGentlemanGhost#0']
    st = activateDcAbility(st, 'p0', 'rise:wlGentlemanGhost#0')!
    st = playCard(st, 'p0', 'wlTalia#0')!
    expect(power(st)).toBe(2 + 4)
  })
  it('Tide: Saint Walker mills two; Tide 3 is met with one more, The Atom is paid for each', () => {
    let st = table(2, { p0: ['wlHopeFlare#0', 'wlSaintWalker#0'] }, { p0: 'wlhAtom' })
    st = playCard(st, 'p0', 'wlHopeFlare#0')!
    st = playCard(st, 'p0', 'wlSaintWalker#0')!
    // Hope Flare 1, Saint Walker 1, the Atom 3; Tide 3 draws (Hope Flare's Tide 2 wasn't met when it was played)
    expect(power(st)).toBe(5)
    expect(st.players.p0.hand).toHaveLength(1)
  })
  it('Threshold: more cards in the pile than in the deck; Love\'s Embrace +4 then, +1 otherwise', () => {
    let st = table(2, { p0: ['wlEmbrace#0'] })
    st.players.p0.discard = Array.from({ length: 6 }, (_, i) => `punch#t${i}`)
    st.players.p0.deck = ['punch#d0', 'punch#d1', 'punch#d2', 'punch#d3', 'punch#d4']
    expect(threshold(st, 'p0')).toBe(true)
    st = playCard(st, 'p0', 'wlEmbrace#0')!
    expect(power(st)).toBe(4)
  })
  it('Linger: a Linger card stays in the pile when it is shuffled into a new deck', () => {
    let st = table(2, { p0: ['wlCarol#0'] })
    st.players.p0.deck = []
    st.players.p0.discard = ['wlSapphireRing#0', 'punch#l0', 'punch#l1']
    st = playCard(st, 'p0', 'wlCarol#0')!
    // Carol draws with Threshold (3 > 0): the shuffle leaves the Ring behind
    expect(st.players.p0.discard).toEqual(['wlSapphireRing#0'])
    expect(st.players.p0.hand).toHaveLength(1)
  })
  it('Linger: a pile of nothing but Linger cards is shuffled whole (or there would be nothing to draw)', () => {
    let st = table(2, { p0: ['wlCarol#0'] })
    st.players.p0.deck = []
    st.players.p0.discard = ['wlSapphireRing#0', 'wlSapphireRing#1']
    st = playCard(st, 'p0', 'wlCarol#0')!
    expect(st.players.p0.hand).toHaveLength(1)
  })
})

describe('War of Light: Ongoing cards, Attacks, Defenses, Super-Villains', () => {
  it('Book of Parallax stays and discards a card for +1 as often as you like', () => {
    let st = table(2, { p0: ['wlBookOfParallax#0', 'punch#a', 'punch#b'] })
    st = playCard(st, 'p0', 'wlBookOfParallax#0')!
    expect(st.players.p0.locations).toEqual(['wlBookOfParallax#0'])
    for (let i = 0; i < 2; i++) {
      st = activateDcAbility(st, 'p0', 'use:wlBookOfParallax#0')!
      if (st.pending) st = answer(st, 'p0', { cards: [st.players.p0.hand[0]] })
    }
    expect(power(st)).toBe(2)
    expect(dcAbilities(st, 'p0').find(a => a.key === 'use:wlBookOfParallax#0')!.ready).toBe(false)
  })
  it('Blood Altar: destroy a card in your hand for Power equal to its cost, once a turn', () => {
    let st = table(2, { p0: ['wlBloodAltar#0', 'wlArkillo#0'] })
    st = playCard(st, 'p0', 'wlBloodAltar#0')!
    st = activateDcAbility(st, 'p0', 'use:wlBloodAltar#0')!
    expect(power(st)).toBe(4)
    expect(st.players.p0.crypt).toEqual(['wlArkillo#0'])
    expect(dcAbilities(st, 'p0').find(a => a.key === 'use:wlBloodAltar#0')!.ready).toBe(false)
  })
  it('Atrocitus destroys an Ongoing card a foe has in play; it goes to their Crypt', () => {
    let st = table(2, { p0: ['wlAtrocitus#0'] })
    st.players.p1.locations = ['wlQward#0']
    st = playCard(st, 'p0', 'wlAtrocitus#0')!
    for (let i = 0; i < 4 && waitingOn(st).length; i++) st = answerNext(st, pr => ({ cards: pr.kind === 'defend' ? [] : [pr.cards[0]] }))!
    expect(st.players.p1.locations).toEqual([])
    expect(st.players.p1.crypt).toEqual(['wlQward#0'])
    expect(power(st)).toBe(3)
  })
  it('Red Lantern Oath avoids an Attack, is destroyed, and its Fallen draws a card', () => {
    let st = table(2, { p0: ['wlArkillo#0'], p1: ['wlRedOath#0', 'punch#h'] })
    st = playCard(st, 'p0', 'wlArkillo#0')!
    st = answerNext(st, () => ({ cards: ['wlRedOath#0'] }))!
    expect(st.players.p1.crypt).toEqual(['wlRedOath#0'])
    expect(st.players.p1.hand).toHaveLength(2)
  })
  it('the line-up moves on: nothing taken, the oldest card goes to the bottom of the main deck and a new one comes in', () => {
    let st = table(2, {})
    const [oldest, ...rest] = st.wlOrder!
    const top = st.mainDeck[0]
    st = endTurn(st, 'p0')!
    expect(st.lineUp).not.toContain(oldest)
    expect(st.lineUp).toContain(top)
    expect(st.mainDeck[st.mainDeck.length - 1]).toBe(oldest)
    expect(st.wlOrder).toEqual([...rest, top])
    expect(st.log.some(e => e.kind === 'sweep' && e.card === oldest)).toBe(true)
  })
  it('the line-up moves on only when nothing left it: a card bought, the rest stay', () => {
    let st = table(2, {})
    const bought = st.lineUp[2]
    const stay = st.lineUp.filter(c => c !== bought)
    st.turn!.power = 20
    st = buyCard(st, 'p0', { from: 'lineUp', inst: bought })!
    st = endTurn(st, 'p0')!
    for (const c of stay) expect(st.lineUp).toContain(c)
    expect(st.log.some(e => e.kind === 'sweep')).toBe(false)
    expect(st.wlOrder!.slice(0, 4)).toEqual(stay)
  })
  it('the line-up moves on through a save and a reload', () => {
    const st = table(2, {})
    expect(normalizeDc(JSON.parse(JSON.stringify(st)))!.wlOrder).toEqual(st.wlOrder)
  })
  it('Fallen on a White card: Martyr\'s Light destroyed brings a card back from the Crypt', () => {
    let st = table(2, { p0: ['wlBloodRage#0', 'wlMartyrsLight#0'] })
    st.players.p0.crypt = ['wlJasonTodd#0']
    st = playCard(st, 'p0', 'wlBloodRage#0')!
    st = answer(st, 'p0', { cards: ['wlMartyrsLight#0'] })
    for (let i = 0; i < 3 && st.pending?.prompts.p0; i++) st = answer(st, 'p0', { cards: ['wlJasonTodd#0'] })
    expect(st.players.p0.hand).toContain('wlJasonTodd#0')
  })
  it('a First Appearance: Agent Orange gives everyone a Weakness', () => {
    let st = table(2, {})
    st.superVillains = ['wlSvAgentOrange#0', ...st.superVillains.filter(c => c !== 'wlSvAgentOrange#0')]
    st.svFaceUp = false
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 4 && waitingOn(st).length; i++) st = answerNext(st, () => ({ cards: [] }))!
    for (const id of st.seatOrder) expect(st.players[id].discard.some(c => c.startsWith('weakness'))).toBe(true)
  })
  it('end of the game: Fear Incarnate is worth 1 VP for each card with Madness owned, up to 5', () => {
    const st = table(2, { p0: ['wlFearIncarnate#0', 'wlFearGas#0', 'wlFearGas#1', 'wlWhisper#0'] })
    const vp = scoresOf(st).find(s => s.pid === 'p0')!.vp
    // the cards' own VP (1 + 1 + 1) and 3 for Fear Incarnate
    expect(vp).toBe(3 + 3)
  })
})

describe('War of Light: whole games', () => {
  it('random games always end, and no card is ever lost or copied (Rise and abilities used too)', () => {
    const cardCount = (n: number) => WL_MAIN_DECK.reduce((t, c) => t + c.copies, 0) + 16 + 20 + 8 + n * 10
    for (let g = 0; g < 60; g++) {
      const r = lcg(g + 303)
      const n = 2 + (g % 4)
      let st = startDc(lobby(n), g * 7919) as DcState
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
          if (abilities.length && roll < 0.2) next = activateDcAbility(st, pid, abilities[Math.floor(r() * abilities.length)].key)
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
  }, 240_000)
})
