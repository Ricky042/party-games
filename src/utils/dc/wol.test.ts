import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, buyCard, canAct, dcAbilities, endTurn, normalizeDc,
  ownedCards, playCard, priceOf, promptOf, scoresOf, wolPileTypeList, setDcBaseOptions, setDcOptions, startDc, waitingOn, wolCycle,
  dcPatch, dcToLobby, gradesOn, hintsOn,
} from '../dcLogic'
import { dcCard, heroesIn } from '../../data/dcCards'
import { happenedTo, logLine, logTurns, newsHead, untouchedBy, zonesSig } from '../../components/dc/view'
import { botFor } from './bots/drive'
import { viewOf } from './bots/view'
import { mulberry32 } from './bots/rng'
import { WL_BACKS, WL_COMMANDERS, WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS } from '../../data/dcWolCards'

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
  const out = [...st.mainDeck, ...st.lineUp.filter(Boolean), ...st.kicks, ...st.weaknesses, ...st.superVillains, ...st.destroyed, ...(st.wlHoard ?? [])]
  for (const id of st.seatOrder) out.push(...ownedCards(st.players[id]))
  if (st.turn) out.push(...st.turn.played, ...st.turn.borrowed.map(b => b.inst))
  // a commander's card is beside its player, not one of the cards
  return out.filter(c => !c.startsWith('wlc'))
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
  it('ids start with wl and never repeat; 177 cards, 10 Super-Villains, 12 heroes each a commander, 18 Black Lantern sides (three fronts in each colour, #310)', () => {
    const all = [...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS]
    expect(new Set(all.map(c => c.id)).size).toBe(all.length)
    for (const c of all) expect(c.id.startsWith('wl')).toBe(true)
    expect(WL_SUPER_VILLAINS).toHaveLength(10)
    expect(WL_HEROES).toHaveLength(12)
    for (const h of WL_HEROES) expect(WL_COMMANDERS.some(c => c.id === h.cmd)).toBe(true)
    expect(WL_BACKS).toHaveLength(18)
    for (const col of ['yellow', 'black', 'red', 'white', 'blue', 'violet']) {
      expect(WL_BACKS.filter(b => b.wl!.colour === col)).toHaveLength(3)
      expect(WL_BACKS.filter(b => dcCard(b.blFront!).wl!.colour === col)).toHaveLength(3)
    }
    for (const b of WL_BACKS) expect(dcCard(b.blFront!).blBack).toBe(b.id)
    expect(WL_MAIN_DECK.filter(c => c.blBack)).toHaveLength(18)
    expect(WL_MAIN_DECK.reduce((n, c) => n + c.copies, 0)).toBe(177)
    expect(WL_MAIN_DECK.filter(c => ['orange', 'indigo', 'green'].includes(c.wl!.colour))).toEqual([])
  })
  it('every card that stays says so, and every keyword in the data is in the text (and the other way round)', () => {
    const has = (c: { wl?: unknown }, k: string) => JSON.stringify(c.wl).includes(k)
    for (const c of [...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS]) {
      if (c.ongoing || c.type === 'location') expect(c.text).toMatch(/leave it in front of you|Commander:/)
      expect(!!c.wl?.madness, c.id).toBe(/Madness —/.test(c.text))
      expect(!!c.wl?.undying, c.id).toBe(/\nUndying\.$/.test(c.text))
      expect(!!c.wl?.dredge, c.id).toBe(/Dredge \d\./.test(c.text))
      if (c.wl?.dredge) expect(c.text).toContain(`Dredge ${c.wl.dredge}.`)
      expect(has(c, '"k":"devour"'), c.id).toBe(/Devour \d —/.test(c.text))
      expect(has(c, '"k":"resurrect"'), c.id).toBe(/Resurrect (\d|X)/.test(c.text))
      expect(has(c, '"tithe"'), c.id).toBe(/Tithe \d+ —/.test(c.text))
      expect(has(c, '"delirium') || has(c, 'deliriumLess'), c.id).toBe(/Delirium/.test(c.text))
      expect(has(c, '"evol'), c.id).toBe(/Evolve/.test(c.text))
      expect(c.text).not.toMatch(/Fallen|Reborn —|At the end of the game/)
      if (c.defense) expect(c.text).toMatch(/Defense:/)
      if (c.attack) expect(c.text).toMatch(/Attack:/)
    }
  })
  it('each colour keyword is on 13 to 17 copies; Dredge and Tithe only on Black, Red and White', () => {
    const copies = (re: RegExp) => WL_MAIN_DECK.filter(c => re.test(c.text)).reduce((n, c) => n + c.copies, 0)
    for (const re of [/Madness —/, /\nUndying\.$/,/Devour \d —/, /Resurrect \d/, /Mill \d —/, /Delirium \d —/]) {
      expect(copies(re), String(re)).toBeGreaterThanOrEqual(13)
      expect(copies(re), String(re)).toBeLessThanOrEqual(17)
    }
    for (const c of WL_MAIN_DECK) if (/Dredge \d|Tithe \d/.test(c.text)) expect(['black', 'red', 'white']).toContain(c.wl!.colour)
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
  it('Champion hints: the host’s switch, read with War of Light or the plain base set, kept back to the lobby and gone with the set', () => {
    const st = lobby(3, { wol: true })
    expect(hintsOn(st)).toBe(false)
    const on = setDcBaseOptions(st, { hints: true })!
    expect(hintsOn(on)).toBe(true)
    expect(dcPatch(st, on)).toEqual({ champHints: true })
    expect(dcPatch(on, setDcBaseOptions(on, { hints: false })!)).toEqual({ champHints: null })
    // another option leaves it; with War of Light out the base set's own Champion gives them; with Blackest Night in it
    // is remembered but off
    const out = setDcBaseOptions(on, { wol: false })!
    expect(out.champHints).toBe(true)
    expect(hintsOn(out)).toBe(true)
    expect(hintsOn(setDcBaseOptions(out, { bn: true })!)).toBe(false)
    expect(hintsOn(setDcBaseOptions(setDcBaseOptions(out, { bn: true })!, { bn: false })!)).toBe(true)
    expect(hintsOn(setDcBaseOptions(out, { wol: true })!)).toBe(true)
    expect(setDcOptions(on, 'jld')!.champHints).toBeUndefined()
    const playing = startDc(on, 3) as DcState
    expect(hintsOn(normalizeDc(JSON.parse(JSON.stringify(playing))))).toBe(true)
    expect(hintsOn(dcToLobby(playing))).toBe(true)
  })
  it('Move grades: their own switch beside the hints, read with War of Light or the plain base set, kept back to the lobby and gone with the set', () => {
    const st = lobby(3, { wol: true })
    expect(gradesOn(st)).toBe(false)
    const on = setDcBaseOptions(st, { grades: true })!
    expect(gradesOn(on)).toBe(true)
    expect(hintsOn(on)).toBe(false)
    expect(dcPatch(st, on)).toEqual({ champGrades: true })
    expect(dcPatch(on, setDcBaseOptions(on, { grades: false })!)).toEqual({ champGrades: null })
    const both = setDcBaseOptions(on, { hints: true })!
    expect(gradesOn(both) && hintsOn(both)).toBe(true)
    expect(gradesOn(setDcBaseOptions(both, { hints: false })!)).toBe(true)
    const out = setDcBaseOptions(on, { wol: false })!
    expect(out.champGrades).toBe(true)
    expect(gradesOn(out)).toBe(true)
    expect(gradesOn(setDcBaseOptions(out, { bn: true })!)).toBe(false)
    expect(gradesOn(setDcBaseOptions(out, { wol: true })!)).toBe(true)
    expect(setDcOptions(on, 'jld')!.champGrades).toBeUndefined()
    const playing = startDc(on, 3) as DcState
    expect(gradesOn(normalizeDc(JSON.parse(JSON.stringify(playing))))).toBe(true)
    expect(gradesOn(dcToLobby(playing))).toBe(true)
  })
  it('Champion hints and move grades in the plain base set: on with or without the hero draft, never with Blackest Night or Justice League Dark', () => {
    const st = setDcBaseOptions(lobby(3, {}), { hints: true, grades: true })!
    expect(st.wol).toBeUndefined()
    expect(hintsOn(st) && gradesOn(st)).toBe(true)
    const drafting = setDcBaseOptions(st, { draft: true })!
    expect(hintsOn(drafting) && gradesOn(drafting)).toBe(true)
    const playing = startDc(drafting, 5) as DcState
    expect(hintsOn(playing) && gradesOn(playing)).toBe(true)
    const bn = setDcBaseOptions(st, { bn: true })!
    expect(hintsOn(bn) || gradesOn(bn)).toBe(false)
    const jld: DcState = { ...st, set: 'jld' }
    expect(hintsOn(jld) || gradesOn(jld)).toBe(false)
  })
  it('the deal: its main deck alone, Nekron on top of eight Super-Villains, Victory Points for Kicks, its heroes drafted, a Crypt each', () => {
    const st = drafted(startDc(lobby(3), 11) as DcState)
    expect(st.superVillains[0]).toBe('wlSvNekron#0')
    expect(st.kicks.every(k => k.startsWith('wlVp#'))).toBe(true)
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
  it('Madness: discarded from your hand on your turn, Fear Gas gives +3; the Yellow Battery and Psycho-Pirate in play are paid', () => {
    let st = table(2, { p0: ['wlScarecrow#0', 'wlFearGas#0'] }, { p0: 'wlhPsychoPirate' })
    st.players.p0.locations = ['wlYellowBattery#0', 'wlcPsychoPirate#p0']
    st = playCard(st, 'p0', 'wlScarecrow#0')!
    st = answer(st, 'p0', { cards: ['wlFearGas#0', st.players.p0.hand.find(c => c !== 'wlFearGas#0')!] })
    // Fear Gas's Madness 3, Psycho-Pirate 1 for each card (a Super Power, a Punch); the Battery no longer pays Madness (2026-11-25)
    expect(power(st)).toBe(5)
    expect(st.players.p0.hand).toHaveLength(1)
  })
  it('Madness: a card surveiled off the deck on your turn goes off too, the same effect (#306)', () => {
    let st = table(2, { p0: ['wlBlueRing#0'] })
    st.players.p0.deck = ['wlFearGas#0', 'punch#a', 'punch#b']
    st = playCard(st, 'p0', 'wlBlueRing#0')!
    st = answer(st, 'p0', { cards: ['wlFearGas#0', 'punch#a'] })
    // two cards moved: Mill 3 not met; Fear Gas's Madness +3
    expect(power(st)).toBe(3)
    expect(st.players.p0.discard).toContain('wlFearGas#0')
  })
  it('Sinestro doubles the first three Madness cards a turn, not the fourth; a new turn starts the count again', () => {
    let st = table(2, { p0: ['wlScarecrow#0', 'wlScarecrow#1', 'wlFearGas#0', 'wlFearGas#1', 'wlFearGas#2', 'wlFearGas#3'] })
    st.players.p0.locations = ['wlcSinestro#p0']
    st = playCard(st, 'p0', 'wlScarecrow#0')!
    st = answer(st, 'p0', { cards: ['wlFearGas#0', 'wlFearGas#1'] })
    expect(power(st)).toBe(12)
    st = playCard(st, 'p0', 'wlScarecrow#1')!
    st = answer(st, 'p0', { cards: ['wlFearGas#2', 'wlFearGas#3'] })
    // the third doubled (+6), the fourth once (+3)
    expect(power(st)).toBe(21)
    st.turn!.mem = {}
    st.players.p0.hand = ['wlScarecrow#2', 'wlFearGas#4', 'punch#x']
    st = playCard(st, 'p0', 'wlScarecrow#2')!
    st = answer(st, 'p0', { cards: ['wlFearGas#4', 'punch#x'] })
    expect(power(st)).toBe(27)
  })
  it('Amon Sur\'s Madness (+1 Power, draw a card) cannot loop on itself', () => {
    let st = table(2, { p0: ['wlBlueRing#0'] })
    st.players.p0.deck = ['wlAmonSur#0']
    st = playCard(st, 'p0', 'wlBlueRing#0')!
    let guard = 0
    while (st.pending && guard++ < 50) st = answer(st, 'p0', { cards: ['wlAmonSur#0'] })
    expect(guard).toBeLessThan(50)
    expect(st.turn!.mem!.madness).toBe(1)
  })
  it('Madness: milled by a foe\'s Attack on their turn, it does not go off', () => {
    let st = table(2, { p0: ['wlCaptainCold#0'] })
    st.players.p1.deck = ['wlFearGas#1', 'wlDespotellis#1', 'punch#b']
    st.players.p1.hand = []
    st = playCard(st, 'p0', 'wlCaptainCold#0')!
    expect(st.players.p1.discard).toEqual(expect.arrayContaining(['wlFearGas#1', 'wlDespotellis#1']))
    expect(st.players.p1.hand).toHaveLength(0)
  })
  it('Devour: Blood Rage eats a card; only one costing 3 or more gives the +3; Mera makes it 2 less', () => {
    let st = table(2, { p0: ['wlBloodRage#0', 'wlDexStarr#0'] })
    st = playCard(st, 'p0', 'wlBloodRage#0')!
    st = answer(st, 'p0', { cards: ['wlDexStarr#0'] })
    expect(power(st)).toBe(1)
    expect(st.players.p0.crypt).toEqual(['wlDexStarr#0'])

    st = table(2, { p0: ['wlBloodRage#0'] })
    st.players.p0.discard = ['wlArkillo#0']
    st = playCard(st, 'p0', 'wlBloodRage#0')!
    st = answer(st, 'p0', { cards: ['wlArkillo#0'] })
    expect(power(st)).toBe(4)
    expect(st.players.p0.crypt).toEqual(['wlArkillo#0'])

    st = table(2, { p0: ['wlBloodRage#0', 'wlDexStarr#0'] }, { p0: 'wlhMera' })
    st.players.p0.locations = ['wlcMera#p0']
    st = playCard(st, 'p0', 'wlBloodRage#0')!
    st = answer(st, 'p0', { cards: ['wlDexStarr#0'] })
    expect(power(st)).toBe(4)

    // eating nothing is allowed
    st = table(2, { p0: ['wlBloodRage#0', 'wlDexStarr#0'] })
    st = playCard(st, 'p0', 'wlBloodRage#0')!
    st = answer(st, 'p0', {})
    expect(power(st)).toBe(1)
    expect(st.players.p0.hand).toEqual(['wlDexStarr#0'])
  })
  it('a Black Lantern front destroyed flips into the discard pile; its Black Lantern side destroyed goes to the Crypt with an Evolve, and reads it once Resurrected', () => {
    let st = table(2, { p0: ['wlHawk#0', 'wlFirestorm#0', 'wlHawk#1', 'wlBrightestDay#0'] })
    st = playCard(st, 'p0', 'wlHawk#0')!
    st = answer(st, 'p0', { cards: ['wlFirestorm#0'] })
    // Hawk +2, and Firestorm cost 4: Devour 2's +1
    expect(power(st)).toBe(3)
    expect(st.players.p0.discard).toEqual(['wlBlFirestorm#0'])
    expect(st.players.p0.crypt).toEqual([])
    expect(st.wlEvolve).toEqual({ wlBlFirestorm_0: 1 })   // the first flip is its first Evolve
    st = playCard(st, 'p0', 'wlHawk#1')!
    st = answer(st, 'p0', { cards: ['wlBlFirestorm#0'] })
    expect(st.players.p0.crypt).toEqual(['wlBlFirestorm#0'])
    expect(st.wlEvolve).toEqual({ wlBlFirestorm_0: 2 })
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).wlEvolve).toEqual({ wlBlFirestorm_0: 2 })
    st = playCard(st, 'p0', 'wlBrightestDay#0')!
    st = answer(st, 'p0', { cards: ['wlBlFirestorm#0'] })
    expect(st.players.p0.hand).toEqual(['wlBlFirestorm#0'])
    const before = power(st)
    st = playCard(st, 'p0', 'wlBlFirestorm#0')!
    expect(power(st)).toBe(before + 2 + 2)
  })
  it('Resurrect: your own card comes back for good; The Life Entity draws once', () => {
    let st = table(2, { p0: ['wlWhiteLight#0'] })
    st.players.p0.locations = ['wlLifeEntity#0']
    st.players.p0.crypt = ['wlJasonTodd#0', 'wlArkillo#0']
    st = playCard(st, 'p0', 'wlWhiteLight#0')!
    // Resurrect 3: Arkillo costs 4
    expect(st.pending!.prompts.p0.cards).toEqual(['wlJasonTodd#0'])
    st = answer(st, 'p0', { cards: ['wlJasonTodd#0'] })
    expect(st.players.p0.hand).toHaveLength(2)
    expect(st.players.p0.hand).toContain('wlJasonTodd#0')
    expect(st.players.p0.crypt).toEqual(['wlArkillo#0'])
    st = endTurn(st, 'p0')!
    expect(ownedCards(st.players.p0)).toContain('wlJasonTodd#0')
  })
  it('Resurrect: a foe\'s card is borrowed, back to their Crypt at the end of the turn, played or not; Hal Jordan Reborn keeps it', () => {
    let st = table(2, { p0: ['wlWhiteLight#0', 'wlWhiteLight#1'] })
    st.players.p1.crypt = ['wlFearGas#1', 'wlRazer#1', 'wlQward#1']
    st = playCard(st, 'p0', 'wlWhiteLight#0')!
    // never a foe's card that stays in play
    expect(st.pending!.prompts.p0.cards).toEqual(['wlFearGas#1', 'wlRazer#1'])
    st = answer(st, 'p0', { cards: ['wlFearGas#1'] })
    st = playCard(st, 'p0', 'wlWhiteLight#1')!
    st = answer(st, 'p0', { cards: ['wlRazer#1'] })
    st = playCard(st, 'p0', 'wlFearGas#1')!
    expect(power(st)).toBe(1)
    expect(st.players.p0.hand).toEqual(['wlRazer#1'])
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).turn!.wlBorrowed).toEqual(['wlFearGas#1|p1', 'wlRazer#1|p1'])
    // #347: the log names the foe (its `to` is a player id, not a card); reading it used to throw and break the screen
    const takes = st.log.filter(e => e.kind === 'take')
    expect(takes.map(e => logLine(st, e))).toEqual(['Ann Resurrected Fear Gas from Ben’s Crypt.', 'Ann Resurrected Razer from Ben’s Crypt.'].map(l => l.replace('Fear Gas', dcCard('wlFearGas').name).replace('Razer', dcCard('wlRazer').name)))
    expect(() => logTurns(st, 'p1')).not.toThrow()
    st = endTurn(st, 'p0')!
    expect(st.players.p1.crypt).toEqual(expect.arrayContaining(['wlFearGas#1', 'wlRazer#1', 'wlQward#1']))
    expect(ownedCards(st.players.p0)).not.toContain('wlFearGas#1')
    expect(ownedCards(st.players.p0)).not.toContain('wlRazer#1')

    st = table(2, { p0: ['wlHalReborn#0'] })
    st.players.p1.crypt = ['wlQward#1']
    st = playCard(st, 'p0', 'wlHalReborn#0')!
    st = answer(st, 'p0', { cards: ['wlQward#1'] })
    st = endTurn(st, 'p0')!
    expect(st.players.p1.crypt).toEqual([])
    expect(ownedCards(st.players.p0)).toContain('wlQward#1')
  })
  it('Resurrect: a borrowed card eaten goes back to its owner\'s Crypt; Ghostly Possession takes only from a foe', () => {
    let st = table(2, { p0: ['wlPossession#0', 'wlBloodRage#0'] })
    st.players.p0.crypt = ['wlFearGas#0']
    st.players.p1.crypt = ['wlArkillo#1']
    st = playCard(st, 'p0', 'wlPossession#0')!
    expect(st.pending!.prompts.p0.cards).toEqual(['wlArkillo#1'])
    st = answer(st, 'p0', { cards: ['wlArkillo#1'] })
    st = playCard(st, 'p0', 'wlBloodRage#0')!
    st = answer(st, 'p0', { cards: ['wlArkillo#1'] })
    expect(power(st)).toBe(2 + 1 + 3)
    expect(st.players.p1.crypt).toEqual(['wlArkillo#1'])
    expect(st.players.p0.crypt).toEqual(['wlFearGas#0'])
  })
  it('Kyle Rayner pays each Resurrect; The Entity\'s Champion Resurrects 3 once a turn', () => {
    let st = table(2, { p0: ['wlRestoration#0'] }, { p0: 'wlhKyle' })
    st.players.p0.locations = ['wlcKyle#p0']
    st.players.p0.crypt = ['wlFearGas#0', 'wlArkillo#0']
    st = playCard(st, 'p0', 'wlRestoration#0')!
    const first = st.pending!.id
    st = answer(st, 'p0', { cards: ['wlFearGas#0'] })
    // #348: the second Resurrect is a question of its own (a new id: the screen's picker is keyed by it), offering what's left
    expect(st.pending!.id).not.toBe(first)
    expect(st.pending!.cont.step).toBe('resurrected')
    expect(st.pending!.prompts.p0.cards).toEqual(['wlArkillo#0'])
    st = answer(st, 'p0', { cards: ['wlArkillo#0'] })
    // Kyle +1 and a card, twice
    expect(power(st)).toBe(2)
    expect(st.players.p0.hand).toHaveLength(4)

    st = table(2, {}, { p0: 'wlhDeadEarth' })
    st.players.p0.locations = ['wlcChampion#p0']
    expect(dcAbilities(st, 'p0').find(a => a.key === 'use:wlcChampion#p0')!.ready).toBe(false)
    st.players.p0.crypt = ['wlYellowRing#0']
    st = activateDcAbility(st, 'p0', 'use:wlcChampion#p0')!
    st = answer(st, 'p0', { cards: ['wlYellowRing#0'] })
    expect(st.players.p0.hand).toEqual(['wlYellowRing#0'])
    expect(dcAbilities(st, 'p0').find(a => a.key === 'use:wlcChampion#p0')!.ready).toBe(false)
  })
  it('Dredge: in a draw\'s place, the top N cards of the deck are destroyed and the card comes back from the pile', () => {
    let st = table(2, { p0: ['wlMartianManhunter#0'] })
    st.players.p0.discard = ['wlVeon#0', 'punch#y']
    st = playCard(st, 'p0', 'wlMartianManhunter#0')!
    expect(st.pending!.prompts.p0.cards).toEqual(['wlVeon#0'])
    st = answer(st, 'p0', { cards: ['wlVeon#0'] })
    expect(st.players.p0.hand).toEqual(['wlVeon#0'])
    expect(st.players.p0.deck).toHaveLength(8)
    expect(st.players.p0.crypt).toEqual(['punch#p0d0', 'punch#p0d1'])

    // saying no draws the card
    st = table(2, { p0: ['wlMartianManhunter#0'] })
    st.players.p0.discard = ['wlVeon#0']
    st = playCard(st, 'p0', 'wlMartianManhunter#0')!
    st = answer(st, 'p0', {})
    expect(st.players.p0.hand).toEqual(['punch#p0d0'])
    expect(st.players.p0.crypt).toEqual([])

    // a deck too small to pay is never asked (and never reshuffled for it)
    st = table(2, { p0: ['wlMartianManhunter#0'] })
    st.players.p0.discard = ['wlVeon#0']
    st.players.p0.deck = ['punch#only']
    st = playCard(st, 'p0', 'wlMartianManhunter#0')!
    expect(st.pending).toBeUndefined()
    expect(st.players.p0.hand).toEqual(['punch#only'])
  })
  it('Dredge at the end of the turn: the card just played comes back in place of one of the five', () => {
    let st = table(2, { p0: ['wlVeon#0', 'wlLastRites#0'] })
    st = playCard(st, 'p0', 'wlVeon#0')!
    st = playCard(st, 'p0', 'wlLastRites#0')!
    st = endTurn(st, 'p0')!
    expect(st.turn!.pid).toBe('p0')
    expect(st.pending!.prompts.p0.cards).toEqual(['wlVeon#0', 'wlLastRites#0'])
    st = answer(st, 'p0', { cards: ['wlVeon#0', 'wlLastRites#0'] })
    expect(st.turn!.pid).toBe('p1')
    const p = st.players.p0
    expect(p.hand).toHaveLength(5)
    expect(p.hand).toEqual(expect.arrayContaining(['wlVeon#0', 'wlLastRites#0']))
    expect(p.crypt).toHaveLength(4)
    expect(p.deck).toHaveLength(10 - 4 - 3)
    // the news names the Dredge card as the source, never the last card played, and reads as a Dredge, not a hit
    const news = happenedTo(st, 'p0', 0, new Set(['wlVeon#0', 'wlLastRites#0']))
    expect(news.length).toBeGreaterThan(0)
    for (const x of news) {
      expect(x.fx).toBe('dredge')
      expect(x.source).toMatch(/^Your /)
      expect(['wlVeon#0', 'wlLastRites#0']).toContain(x.srcCard)
    }
    expect(newsHead(news).title).toBe('YOU DREDGED!')
    expect(news.some(x => /dredged/i.test(x.line))).toBe(true)
  })
  it('Tithe: the Crypt\'s cards cost 8 or more in all (starters cost nothing)', () => {
    let st = table(2, { p0: ['wlSkallox#0', 'wlSkallox#1'] })
    st.players.p0.crypt = ['wlArkillo#0', 'punch#c0', 'punch#c1']
    st = playCard(st, 'p0', 'wlSkallox#0')!
    expect(power(st)).toBe(1)
    st.players.p0.crypt!.push('wlFearGas#0')
    st = playCard(st, 'p0', 'wlSkallox#1')!
    expect(power(st)).toBe(1 + 1 + 3)
  })
  it('Undying: one a turn from the pile, free, as if from the hand; it stays played, nothing is destroyed (#306)', () => {
    let st = table(2, { p0: ['punch#x'] })
    st.players.p0.discard = ['wlScar#0', 'wlBlackRing#0', 'punch#y']
    const keys = dcAbilities(st, 'p0').map(a => a.key).filter(k => k.startsWith('undying:'))
    expect(keys).toEqual(['undying:wlScar#0', 'undying:wlBlackRing#0'])
    st = activateDcAbility(st, 'p0', 'undying:wlScar#0')!
    expect(power(st)).toBe(3)
    expect(st.turn!.played).toContain('wlScar#0')
    expect(st.players.p0.discard).toEqual(['wlBlackRing#0', 'punch#y'])
    expect(st.players.p0.crypt ?? []).toEqual([])
    expect(st.players.p0.hand).toEqual(['punch#x'])
    // one a turn
    expect(dcAbilities(st, 'p0').some(a => a.key.startsWith('undying:'))).toBe(false)
    expect(activateDcAbility(st, 'p0', 'undying:wlBlackRing#0')).toBeNull()
  })
  it('Talia pays off a card played from the pile', () => {
    let st = table(2, { p0: ['wlTalia#0'] })
    st.players.p0.discard = ['wlBlackRing#0']
    st = activateDcAbility(st, 'p0', 'undying:wlBlackRing#0')!
    st = playCard(st, 'p0', 'wlTalia#0')!
    expect(power(st)).toBe(2 + 4)
  })
  it('Aquaman: Mill counts two more cards', () => {
    let st = table(2, { p0: ['wlWarth#0'] }, { p0: 'wlhAquaman' })
    st.players.p0.locations = ['wlcAquaman#p0']
    st.turn!.mem = { milled: 2 }
    st = playCard(st, 'p0', 'wlWarth#0')!
    expect(power(st)).toBe(5)
  })
  it('Undying: Kid Eternity gives a second; Necromancy and Black Hand no limit; Scythe one more each turn', () => {
    // Kid Eternity (2026-11-25): +1, then plays a card costing 3 or less from the pile, which goes to the bottom of the deck
    let st = table(2, { p0: ['wlKidEternity#0'] })
    st.players.p0.discard = ['wlScar#0', 'wlBlackRing#0']
    st = playCard(st, 'p0', 'wlKidEternity#0')!
    expect(st.pending!.prompts.p0.cards).toEqual(['wlBlackRing#0'])
    st = answer(st, 'p0', { cards: ['wlBlackRing#0'] })
    expect(power(st)).toBe(1 + 2)
    expect(st.players.p0.deck[st.players.p0.deck.length - 1]).toBe('wlBlackRing#0')
    expect(st.players.p0.discard).toEqual(['wlScar#0'])

    st = table(2, { p0: ['wlNecromancy#0'] })
    st.players.p0.discard = ['wlScar#0', 'wlBlackRing#0', 'wlBlackRing#1']
    st = playCard(st, 'p0', 'wlNecromancy#0')!
    for (const c of ['wlScar#0', 'wlBlackRing#0', 'wlBlackRing#1']) st = activateDcAbility(st, 'p0', 'undying:' + c)!
    expect(power(st)).toBe(1 + 3 + 2 + 2)

    st = table(2, {}, { p0: 'wlhBlackHand' })
    st.players.p0.locations = ['wlcBlackHand#p0']
    st.players.p0.discard = ['wlScar#0', 'wlBlackRing#0']
    st = activateDcAbility(st, 'p0', 'undying:wlScar#0')!
    st = activateDcAbility(st, 'p0', 'undying:wlBlackRing#0')!
    expect(power(st)).toBe(5)

    st = table(2, {})
    st.players.p0.locations = ['wlScythe#0']
    st.players.p0.discard = ['wlScar#0', 'wlBlackRing#0', 'wlBlackRing#1']
    st = activateDcAbility(st, 'p0', 'undying:wlScar#0')!
    st = activateDcAbility(st, 'p0', 'undying:wlBlackRing#0')!
    expect(dcAbilities(st, 'p0').some(a => a.key.startsWith('undying:'))).toBe(false)
  })
  it('Undying: Black Central Battery gives it to cards costing 3 or less; William Hand counts them; Lazarus Pit and Hawkman pay', () => {
    let st = table(2, { p0: ['wlWilliamHand#0'] }, { p0: 'wlhHawkman' })
    st.players.p0.locations = ['wlBlackBattery#0', 'wlLazarusPit#0', 'wlcHawkman#p0']
    st.players.p0.discard = ['wlFearGas#0', 'punch#y', 'wlScar#0', 'wlArkillo#0']
    const keys = dcAbilities(st, 'p0').map(a => a.key).filter(k => k.startsWith('undying:'))
    expect(keys).toEqual(['undying:wlFearGas#0', 'undying:punch#y', 'undying:wlScar#0'])
    // William Hand (2026-11-25): +2, and nothing to take until a card has been played from the pile
    st = playCard(st, 'p0', 'wlWilliamHand#0')!
    expect(power(st)).toBe(2)
    expect(st.pending).toBeUndefined()
    // Scar from the pile: +3, Lazarus Pit +2, Hawkman +2 (the first)
    st = activateDcAbility(st, 'p0', 'undying:wlScar#0')!
    expect(power(st)).toBe(2 + 3 + 2 + 2)
  })
  it('William Hand: after a card played from the pile, you may take a card from the pile into your hand', () => {
    let st = table(2, { p0: ['wlWilliamHand#0'] })
    st.players.p0.discard = ['wlBlackRing#0', 'punch#y']
    st = activateDcAbility(st, 'p0', 'undying:wlBlackRing#0')!
    st = playCard(st, 'p0', 'wlWilliamHand#0')!
    expect(st.pending!.prompts.p0.cards).toEqual(['punch#y'])
    st = answer(st, 'p0', { cards: ['punch#y'] })
    expect(st.players.p0.hand).toEqual(['punch#y'])
    expect(power(st)).toBe(2 + 2)
  })
  it('Queen Aga\'po, Precognition, Ysmault, Resurrection and Gentleman Ghost (2026-11-25)', () => {
    // Aga'po: discard up to three, draw that many, +1 Power
    let st = table(2, { p0: ['wlAgapo#0', 'wlKryb#0', 'wlFearGas#0'] })
    st = playCard(st, 'p0', 'wlAgapo#0')!
    st = answer(st, 'p0', { cards: ['wlKryb#0', 'wlFearGas#0'] })
    expect(st.players.p0.hand).toHaveLength(2)
    expect(st.players.p0.discard).toEqual(expect.arrayContaining(['wlKryb#0', 'wlFearGas#0']))
    // Aga'po, discarding nothing: no draw, no Power
    st = table(2, { p0: ['wlAgapo#0', 'wlKryb#0'] })
    st = answer(playCard(st, 'p0', 'wlAgapo#0')!, 'p0', { cards: [] })
    expect(st.players.p0.hand).toEqual(['wlKryb#0'])
    expect(power(st)).toBe(0)
    // Precognition: each surveil is +1 Power, at most +2 a turn
    st = table(2, { p0: ['wlTrickster#0', 'wlForesight#0'] })
    st.players.p0.locations = ['wlPrecognition#0']
    st = playCard(st, 'p0', 'wlTrickster#0')!
    for (let i = 0; i < 3 && st.pending; i++) st = answer(st, 'p0', { cards: [] })
    expect(power(st)).toBe(1 + 1)
    // Gentleman Ghost: may put a card from the pile on top of the deck
    st = table(2, { p0: ['wlGentlemanGhost#0'] })
    st.players.p0.discard = ['wlKryb#0']
    st = playCard(st, 'p0', 'wlGentlemanGhost#0')!
    st = answer(st, 'p0', { cards: ['wlKryb#0'] })
    expect(st.players.p0.deck[0]).toBe('wlKryb#0')
    // Ysmault: destroy a card in hand, gain a card costing up to 2 more
    st = table(2, { p0: ['wlKryb#0'] })
    st.players.p0.locations = ['wlYsmault#0']
    st = activateDcAbility(st, 'p0', 'use:wlYsmault#0')!
    expect(st.players.p0.crypt).toEqual(['wlKryb#0'])
    expect(st.pending).toBeTruthy()
  })
  it('Kid Eternity, Soranik and the new Black, Yellow and White cards (2026-11-25)', () => {
    // Soranik: draw, discard; the second discard from the hand in a turn is +2
    let st = table(2, { p0: ['wlSoranik#0', 'wlKryb#0'] })
    st = playCard(st, 'p0', 'wlSoranik#0')!
    st = answer(st, 'p0', { cards: ['wlKryb#0'] })
    expect(power(st)).toBe(1) // Kryb's Madness, not the two-discard bonus
    // Light of Life: +2, and +1 for every 2 cards in the Crypt (up to +4)
    st = table(2, { p0: ['wlLightOfLife#0'] })
    st.players.p0.crypt = ['punch#a', 'punch#b', 'punch#c']
    st = playCard(st, 'p0', 'wlLightOfLife#0')!
    expect(power(st)).toBe(2 + 1)
    // The Zamarons count types in the pile and the Crypt together
    st = table(2, { p0: ['wlZamarons#0'] })
    st.players.p0.discard = ['punch#a']
    st.players.p0.crypt = ['wlKryb#0']
    st = playCard(st, 'p0', 'wlZamarons#0')!
    expect(power(st)).toBe(2)
    // Violet Central Battery: Delirium needs one fewer type
    st = table(2, { p0: ['wlEmbrace#0'] })
    st.players.p0.locations = ['wlVioletBattery#0']
    st.players.p0.discard = ['punch#t0', 'wlKryb#0']
    st = playCard(st, 'p0', 'wlEmbrace#0')!
    expect(power(st)).toBe(2 + 3)
  })
  it('Mill: a card discarded from the hand counts with the cards milled; Kryb discards one, Rising Hope mills two, Mill 3 +3', () => {
    let st = table(2, { p0: ['wlKryb#0', 'wlRisingHope#0'] })
    st = playCard(st, 'p0', 'wlKryb#0')!
    st = answer(st, 'p0', { cards: [st.players.p0.hand.find(c => c !== 'wlRisingHope#0')!] })
    st = playCard(st, 'p0', 'wlRisingHope#0')!
    expect(power(st)).toBe(3)
  })
  it('a keyword going off writes a keyword entry, so every phone hears it; one not met writes none', () => {
    const kws = (s: DcState) => s.log.filter(e => e.kind === 'keyword').map(e => e.note + ':' + e.card + (e.count !== undefined ? ':' + e.count : ''))
    let st = table(2, { p0: ['wlBloodRage#0'] })
    st.players.p0.discard = ['wlArkillo#0']
    st = answer(playCard(st, 'p0', 'wlBloodRage#0')!, 'p0', { cards: ['wlArkillo#0'] })
    expect(kws(st)).toEqual(['devour:wlBloodRage#0:1'])

    st = table(2, { p0: ['wlKryb#0', 'wlRisingHope#0'] })
    st = playCard(st, 'p0', 'wlKryb#0')!
    st = answer(st, 'p0', { cards: [st.players.p0.hand.find(c => c !== 'wlRisingHope#0')!] })
    st = playCard(st, 'p0', 'wlRisingHope#0')!
    expect(kws(st)).toContain('mill:wlRisingHope#0')

    st = table(2, { p0: ['wlEmbrace#0', 'wlEmbrace#1'] })
    st.players.p0.discard = ['punch#t0', 'wlKryb#0']
    st = playCard(st, 'p0', 'wlEmbrace#0')!
    expect(kws(st)).toEqual([])
    st.players.p0.discard.push('weakness#t0')
    st = playCard(st, 'p0', 'wlEmbrace#1')!
    expect(kws(st)).toEqual(['delirium:wlEmbrace#1'])

    st = table(2, { p0: ['wlMartianManhunter#0'] })
    st.players.p0.discard = ['wlVeon#0', 'punch#y']
    st = answer(playCard(st, 'p0', 'wlMartianManhunter#0')!, 'p0', { cards: ['wlVeon#0'] })
    expect(kws(st)).toEqual(['dredge:wlVeon#0'])

    st = table(2, { p0: ['punch#x'] })
    st.players.p0.discard = ['wlScar#0']
    st = activateDcAbility(st, 'p0', 'undying:wlScar#0')!
    expect(kws(st)).toEqual(['undying:wlScar#0'])

    st = table(2, {}, { p0: 'wlhDeadEarth' })
    st.players.p0.locations = ['wlcChampion#p0']
    st.players.p0.crypt = ['wlYellowRing#0']
    st = answer(activateDcAbility(st, 'p0', 'use:wlcChampion#p0')!, 'p0', { cards: ['wlYellowRing#0'] })
    expect(kws(st)).toEqual(['resurrect:wlYellowRing#0'])
  })
  it('Delirium: three card types in the pile (starters and Weaknesses count); Love\'s Embrace +3 more then', () => {
    let st = table(2, { p0: ['wlEmbrace#0', 'wlEmbrace#1'] })
    st.players.p0.discard = ['punch#t0', 'wlKryb#0']
    st = playCard(st, 'p0', 'wlEmbrace#0')!
    expect(power(st)).toBe(2)
    st.players.p0.discard.push('weakness#t0')
    st = playCard(st, 'p0', 'wlEmbrace#1')!
    expect(power(st)).toBe(2 + 2 + 3)
  })
  it('Delirium X: each card names its own number (Dove asks for 3 types)', () => {
    const kws = (s: DcState) => s.log.filter(e => e.kind === 'keyword').map(e => e.note + ':' + e.card + (e.count !== undefined ? ':' + e.count : ''))
    let st = table(2, { p0: ['wlDove#0'] })
    st.players.p0.discard = ['punch#t0', 'wlKryb#0']
    st = playCard(st, 'p0', 'wlDove#0')!
    expect(kws(st)).toEqual([])
    st = table(2, { p0: ['wlDove#0'] })
    st.players.p0.discard = ['punch#t0', 'wlKryb#0']
    st.players.p0.crypt = ['weakness#t0']
    st = playCard(st, 'p0', 'wlDove#0')!
    expect(kws(st)).toEqual(['delirium:wlDove#0'])
  })
  it('Delirium counts the Crypt too, so it survives a reshuffle (the user, 2026-11-24)', () => {
    let st = table(2, { p0: ['wlEmbrace#0'] })
    st.players.p0.discard = ['punch#t0', 'wlKryb#0']
    st.players.p0.crypt = ['wlFearGas#0', 'weakness#t0']
    st = playCard(st, 'p0', 'wlEmbrace#0')!
    expect(power(st)).toBe(2 + 3)
    expect(wolPileTypeList(st, 'p0')).toHaveLength(4)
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
  it('Relic discards an Ongoing card a foe has in play; it goes to their discard pile, not the Crypt (2026-11-25)', () => {
    let st = table(2, { p0: ['wlSvRelic#0'] })
    st.players.p1.locations = ['wlQward#0']
    st = playCard(st, 'p0', 'wlSvRelic#0')!
    for (let i = 0; i < 4 && waitingOn(st).length; i++) st = answerNext(st, pr => ({ cards: pr.kind === 'defend' ? [] : [pr.cards[0]] }))!
    expect(st.players.p1.locations).toEqual([])
    expect(st.players.p1.discard).toContain('wlQward#0')
    expect(st.players.p1.crypt).toEqual([])
    expect(power(st)).toBe(3)
  })
  it('Warth\'s Staff (2026-11-10): each foe puts a card of their choice from their hand on top of their deck', () => {
    let st = table(3, { p0: ['wlWarthStaff#0'], p1: ['punch#a', 'wlKryb#0'], p2: ['vulnerability#b'] })
    st = playCard(st, 'p0', 'wlWarthStaff#0')!
    for (let i = 0; i < 8 && waitingOn(st).length; i++) {
      st = answerNext(st, (pr, pid) => ({ cards: pr.kind === 'defend' ? [] : pr.text?.includes('top of your deck') ? [pid === 'p1' ? 'wlKryb#0' : pr.cards[0]] : [] }))!
    }
    expect(st.players.p1.hand).toEqual(['punch#a'])
    expect(st.players.p1.deck[0]).toBe('wlKryb#0')
    expect(st.players.p2.hand).toEqual([])
    expect(st.players.p2.deck[0]).toBe('vulnerability#b')
  })
  it('Mongul (2026-11-10): an empty hand no longer pays; two discards give +1', () => {
    let st = table(2, { p0: ['wlMongul#0'] })
    st = playCard(st, 'p0', 'wlMongul#0')!
    for (let i = 0; i < 4 && waitingOn(st).length; i++) st = answerNext(st, () => ({ cards: [] }))!
    expect(power(st)).toBe(3)
    expect(st.players.p1.discard.some(c => c.startsWith('weakness'))).toBe(true)
  })
  it('Terror Wave: each foe discards a card of their choice, or gains a Weakness', () => {
    let st = table(3, { p0: ['wlTerrorWave#0'], p1: ['punch#a', 'wlKryb#0'], p2: ['punch#b'] })
    st = playCard(st, 'p0', 'wlTerrorWave#0')!
    for (let i = 0; i < 8 && waitingOn(st).length; i++) {
      st = answerNext(st, (pr, pid) => ({ cards: pr.kind !== 'defend' && pid === 'p1' ? ['punch#a'] : [] }))!
    }
    expect(st.players.p1.hand).toEqual(['wlKryb#0'])
    expect(st.players.p1.discard).toEqual(['punch#a'])
    expect(st.players.p2.hand).toEqual(['punch#b'])
    expect(st.players.p2.discard.some(c => c.startsWith('weakness'))).toBe(true)
  })
  it('Red Lantern Oath avoids an Attack, is destroyed, and draws a card', () => {
    let st = table(2, { p0: ['wlArkillo#0'], p1: ['wlRedOath#0', 'punch#h'] })
    st = playCard(st, 'p0', 'wlArkillo#0')!
    st = answerNext(st, () => ({ cards: ['wlRedOath#0'] }))!
    expect(st.players.p1.crypt).toEqual(['wlRedOath#0'])
    expect(st.players.p1.hand).toHaveLength(2)
  })
  // a Line-Up and a main deck set by hand: n cards of a colour, each its own instance
  const ofColour = (col: string, n: number, tag = 't') => WL_MAIN_DECK.filter(c => c.wl!.colour === col).slice(0, n).map((c, i) => `${c.id}#${tag}${i}`)
  function lined(lineUp: string[], mainDeck: string[]): DcState {
    const st = table(2, {})
    st.lineUp = [...lineUp]
    st.wlOrder = [...lineUp]
    st.mainDeck = [...mainDeck]
    return st
  }
  it('the line-up moves on (2026-11-10): nothing taken, the two oldest go to the bottom of the main deck and two new come in', () => {
    const [y, k, r, w, u] = [ofColour('yellow', 1)[0], ofColour('black', 1)[0], ofColour('red', 1)[0], ofColour('white', 1)[0], ofColour('blue', 1)[0]]
    const deck = [...ofColour('violet', 2), ...ofColour('blue', 3, 'd').slice(1)]
    let st = lined([y, k, r, w, u], deck)
    st = endTurn(st, 'p0')!
    expect(st.lineUp).not.toContain(y)
    expect(st.lineUp).not.toContain(k)
    expect(st.lineUp).toEqual(expect.arrayContaining([r, w, u, deck[0], deck[1]]))
    expect(st.mainDeck.slice(-2)).toEqual([y, k])
    expect(st.wlOrder).toEqual([r, w, u, deck[0], deck[1]])
    expect(st.log.filter(e => e.kind === 'sweep').map(e => e.card)).toEqual([y, k])
  })
  it('the line-up moves on every turn, whatever was bought: the two oldest of the rest go too', () => {
    const [y, k, r, w, u] = [ofColour('yellow', 1)[0], ofColour('black', 1)[0], ofColour('red', 1)[0], ofColour('white', 1)[0], ofColour('blue', 1)[0]]
    let st = lined([y, k, r, w, u], [...ofColour('violet', 2), ...ofColour('red', 2, 'd')])
    st.turn!.power = 20
    st = buyCard(st, 'p0', { from: 'lineUp', inst: y })!
    st = endTurn(st, 'p0')!
    expect(st.lineUp).not.toContain(k)
    expect(st.lineUp).not.toContain(r)
    expect(st.lineUp).toEqual(expect.arrayContaining([w, u]))
    expect(st.lineUp.filter(Boolean)).toHaveLength(5)
  })
  it('at most two cards of one colour in the Line-Up: a third is passed over to the bottom of the main deck', () => {
    const ys = ofColour('yellow', 4)
    const [k, r, w] = [ofColour('black', 1)[0], ofColour('red', 1)[0], ofColour('white', 1)[0]]
    const u = ofColour('blue', 2)
    // the two oldest (Black, Red) go; Yellow is there twice, so the yellow on top is passed over
    let st = lined([k, r, ys[0], ys[1], w], [ys[2], u[0], ys[3], u[1]])
    st = endTurn(st, 'p0')!
    expect(st.lineUp.filter(Boolean).sort()).toEqual([ys[0], ys[1], w, u[0], u[1]].sort())
    expect(st.mainDeck.indexOf(ys[2])).toBeGreaterThan(-1)
    expect(st.mainDeck.indexOf(ys[3])).toBeGreaterThan(-1)
    const colours = st.lineUp.filter(Boolean).map(c => dcCard(c.split('#')[0]).wl!.colour)
    for (const col of new Set(colours)) expect(colours.filter(x => x === col).length).toBeLessThanOrEqual(2)
  })
  it('the colour limit gives way when every card left would break it', () => {
    const ys = ofColour('yellow', 4)
    const [k, r, w] = [ofColour('black', 1)[0], ofColour('red', 1)[0], ofColour('white', 1)[0]]
    let st = lined([k, r, ys[0], ys[1], w], [ys[2], ys[3]])
    st = endTurn(st, 'p0')!
    // the main deck held only Yellow (and the two swept, at the bottom): those come in rather than leave a gap
    expect(st.lineUp.filter(Boolean)).toHaveLength(5)
  })
  it('cycling the Line-Up (2026-11-10): 1 Power, all five to the bottom of the main deck, five new, once a turn', () => {
    const line = ['yellow', 'black', 'red', 'white', 'blue'].map(c => ofColour(c, 1)[0])
    const next = ['violet', 'yellow', 'black', 'red', 'white'].map(c => ofColour(c, 1, 'n')[0])
    let st = lined(line, [...next, ...ofColour('blue', 3, 'd')])
    expect(wolCycle(st, 'p0')).toBeNull()
    st.turn!.power = 3
    const size = st.mainDeck.length
    st = wolCycle(st, 'p0')!
    expect(power(st)).toBe(2)
    expect(st.lineUp.filter(Boolean).sort()).toEqual([...next].sort())
    expect(st.mainDeck.slice(-5)).toEqual(line)
    expect(st.mainDeck).toHaveLength(size)
    expect(wolCycle(st, 'p0')).toBeNull()
    expect(wolCycle(st, 'p1')).toBeNull()
  })
  it('Victory Points (2026-11-10): 3 Power each, as many as you like, in front of you, never in the deck, 1 VP each', () => {
    let st = table(2, {})
    const before = scoresOf(st).find(s => s.pid === 'p0')!.vp
    expect(priceOf(st, { from: 'kick' })).toBe(3)
    st.turn!.power = 7
    st = buyCard(st, 'p0', { from: 'kick' })!
    st = buyCard(st, 'p0', { from: 'kick' })!
    expect(buyCard(st, 'p0', { from: 'kick' })).toBeNull()
    expect(power(st)).toBe(1)
    const p = st.players.p0
    expect(p.wlVp).toHaveLength(2)
    expect(p.wlVp!.every(c => c.startsWith('wlVp#'))).toBe(true)
    expect([...p.discard, ...p.deck, ...p.hand].some(c => c.startsWith('wlVp'))).toBe(false)
    expect(st.turn!.gained).toHaveLength(2)
    expect(scoresOf(st).find(s => s.pid === 'p0')!.vp).toBe(before + 2)
    expect(normalizeDc(JSON.parse(JSON.stringify(st)))!.players.p0.wlVp).toEqual(p.wlVp)
  })
  it('the line-up moves on through a save and a reload', () => {
    const st = table(2, {})
    expect(normalizeDc(JSON.parse(JSON.stringify(st)))!.wlOrder).toEqual(st.wlOrder)
  })
  it('a First Appearance: Agent Orange steals a random card from each hand and puts it under him', () => {
    let st = table(2, { p1: ['vulnerability#a', 'punch#a'] })
    st.superVillains = ['wlSvAgentOrange#0', ...st.superVillains.filter(c => c !== 'wlSvAgentOrange#0')]
    st.svFaceUp = false
    const from = st.logCount
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 4 && waitingOn(st).length; i++) st = answerNext(st, () => ({ cards: [] }))!
    expect(st.wlHoard).toHaveLength(2)
    expect([...st.wlHoardFrom!].sort()).toEqual(['p0', 'p1'])
    for (const [i, c] of st.wlHoard!.entries()) {
      const from = st.wlHoardFrom![i]
      expect(ownedCards(st.players[from])).not.toContain(c)
      expect(st.log.some(e => e.kind === 'keyword' && e.note === 'stolen' && e.by === from)).toBe(true)
    }
    for (const id of st.seatOrder) expect(st.players[id].discard.some(c => c.startsWith('weakness'))).toBe(false)
    expect(st.players.p1.hand).toHaveLength(1)
    // p1's news says which card went
    const news = happenedTo(st, 'p1', from, new Set()).filter(x => x.tag?.[0] === '✕ STOLEN')
    expect(news).toHaveLength(1)
    expect(news[0].line).toMatch(/^Agent Orange stole (Vulnerability|Punch) from your hand/)
  })
  it('a First Appearance: Atrocitus gives everyone two Weaknesses', () => {
    let st = table(2, {})
    st.superVillains = ['wlSvAtrocitus#0', ...st.superVillains.filter(c => c !== 'wlSvAtrocitus#0')]
    st.svFaceUp = false
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 4 && waitingOn(st).length; i++) st = answerNext(st, () => ({ cards: [] }))!
    for (const id of st.seatOrder) expect(ownedCards(st.players[id]).filter(c => c.startsWith('weakness'))).toHaveLength(2)
  })
  it('Volthoom appears: no card of yours moves and nothing else is logged, yet it is news of its own, never NOT A SCRATCH!', () => {
    let st = table(2, {}, { p1: WL_HEROES[0].id })
    st.superVillains = ['wlSvVolthoom#0', ...st.superVillains.filter(c => c !== 'wlSvVolthoom#0')]
    st.svFaceUp = false
    const from = st.logCount
    const before = { p1: zonesSig(st, 'p1') }
    const cost = dcCard(WL_HEROES[0].cmd).cost
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 4 && waitingOn(st).length; i++) st = answerNext(st, () => ({ cards: [] }))!
    for (const pid of ['p0', 'p1'] as const) {
      expect(st.players[pid].cmdTax).toBe(2)
      const hit = st.log.find(e => e.kind === 'hit' && e.by === pid && e.card === 'wlSvVolthoom')!
      // nothing in the log but the hit names them
      expect(st.log.filter(e => e.n > hit.n && e.kind !== 'hit' && (e.by === pid || e.to === pid || e.victim === pid) && e.kind !== 'turn' && e.kind !== 'draw')).toEqual([])
      expect(untouchedBy(st, pid, hit.n)).toBe('touched')
      const news = happenedTo(st, pid, from, new Set()).filter(x => x.fx === 'tax')
      expect(news).toHaveLength(1)
      expect(news[0].n).toBe(hit.n)
      expect(news[0].source).toBe('Volthoom appeared')
      expect(news[0].tag).toEqual(['▲ COSTS 2 MORE', 'loss'])
      expect(newsHead(news).title).toBe('COMMANDER COSTS MORE!')
    }
    // with a commander it says the new price; without one, the rule
    // (Volthoom is on top now, so p0 uses p1's commander and p1 has none to use: p0's left)
    expect(happenedTo(st, 'p0', from, new Set()).find(x => x.fx === 'tax')!.line).toBe(`Calling ${dcCard(WL_HEROES[0].cmd).name} now costs ${cost + 2}: 2 more, for the rest of the game.`)
    expect(happenedTo(st, 'p1', from, new Set()).find(x => x.fx === 'tax')!.line).toMatch(/costs you 2 more/)
    // and the snapshot of what's yours sees it too
    expect(zonesSig(st, 'p1')).not.toBe(before.p1)
    expect(zonesSig({ ...st, players: { ...st.players, p1: { ...st.players.p1, cmdTax: 0 } } }, 'p1')).toBe(before.p1)
  })
  it('the snapshot of what is yours changes when a card moves inside your deck', () => {
    const st = table(2, {})
    const sig = zonesSig(st, 'p1')
    const d = st.players.p1.deck
    ;[d[3], d[4]] = [d[4], d[3]]
    expect(zonesSig(st, 'p1')).not.toBe(sig)
  })
  it('Agent Orange gains any of the top cards of the foes\' discard piles; the bots leave a Weakness', () => {
    let st = table(3, { p0: ['wlSvAgentOrange#0'] })
    st.players.p1.discard = ['punch#a', 'wlFearGas#1']
    st.players.p2.discard = ['weakness#w']
    st = playCard(st, 'p0', 'wlSvAgentOrange#0')!
    const pr = promptOf(st, 'p0')!.prompt
    expect(pr.kind === 'choose' && [...pr.cards].sort()).toEqual(['weakness#w', 'wlFearGas#1'])
    const bot = botFor('expert', 'wol').answer(viewOf(st, 'p0', 'wol'), pr, mulberry32(1))
    expect(bot.cards).toEqual(['wlFearGas#1'])
    st = answer(st, 'p0', { cards: ['wlFearGas#1'] })
    expect(st.players.p0.discard).toContain('wlFearGas#1')
    expect(st.players.p1.discard).toEqual(['punch#a'])
    expect(st.players.p2.discard).toEqual(['weakness#w'])
    expect(Object.values(st.log ?? {}).some(e => e.kind === 'gain' && e.victim === 'p1' && e.card === 'wlFearGas#1')).toBe(true)
  })
  it('an ordinary hit is no news by itself', () => {
    let st = table(2, {})
    st.superVillains = ['wlSvAgentOrange#0', ...st.superVillains.filter(c => c !== 'wlSvAgentOrange#0')]
    st.svFaceUp = false
    const from = st.logCount
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 4 && waitingOn(st).length; i++) st = answerNext(st, () => ({ cards: [] }))!
    expect(happenedTo(st, 'p1', from, new Set()).some(x => x.fx === 'tax')).toBe(false)
  })
})

describe('War of Light: whole games', () => {
  it('random games always end, and no card is ever lost or copied (Rise and abilities used too)', () => {
    const cardCount = (n: number) => WL_MAIN_DECK.reduce((t, c) => t + c.copies, 0) + 60 + 20 + 8 + n * 10 // 60 Victory Points in the Kicks' place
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

describe('Vote kick (2026-11-08)', () => {
  it('a majority of the others puts a player out; a vote can be taken back; the host passes their turn', async () => {
    const { voteKick, kickNeed, passAway } = await import('../dcLogic')
    let st = table(2, {})
    expect(kickNeed(st, 'p0')).toBe(1)
    expect(voteKick(st, 'p0', 'p0')).toBeNull()
    const once = voteKick(st, 'p1', 'p0')!
    expect(once.kicked).toEqual(['p0'])
    expect(once.log.some(e => e.kind === 'kick' && e.by === 'p0')).toBe(true)
    // the kicked player's turn passes
    st = passAway(once, 'p0', 'p1')!
    expect(st.turn?.pid).toBe('p1')
  })
})

describe('Evolve cap', () => {
  it('counts every destruction up to five, then stops', async () => {
    const { wolEvolve, WL_EVOLVE_MAX } = await import('./wol')
    expect(WL_EVOLVE_MAX).toBe(5)
    const at = (n: number) => wolEvolve({ wlEvolve: { wlBlHawk_0: n } } as unknown as DcState, 'wlBlHawk#0')
    expect([1, 2, 3, 4, 5, 6, 9].map(at)).toEqual([1, 2, 3, 4, 5, 5, 5])
  })
})
