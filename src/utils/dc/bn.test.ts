import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, buyCard, canAct, dcAbilities, dcPatch, endTurn, normalizeDc,
  draftOf, draftPool, ownedCards, playCard, playsNth, priceOf, scoresOf, setDcBaseOptions, setDcOptions, startDc, undoTo, undoable, waitingOn,
} from '../dcLogic'
import { MAIN_DECK, dcCard, heroesIn } from '../../data/dcCards'
import { BN_BACKS, BN_HEROES, BN_MAIN_DECK, BN_SUPER_VILLAINS } from '../../data/dcBnCards'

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

/** A Blackest Night game after the draft, the turn on p0 with these hands, empty discard piles and these heroes. */
function table(n: number, hands: Record<string, string[]>, heroes: Record<string, string> = {}, seed = 7): DcState {
  const st = drafted(startDc(lobby(n), seed) as DcState)
  st.turn!.pid = 'p0'
  for (const pid of st.seatOrder) { st.players[pid].discard = []; st.players[pid].hand = hands[pid] ?? [] }
  // Wonder Woman's ability adds nothing while playing (Aquaman's surveils now do, #279), so the counts below are the cards' own
  for (const pid of st.seatOrder) st.players[pid].hero = heroes[pid] ?? 'wonderWoman'
  return st
}

/** Answer pid's prompt with these cards (or this option), and carry on. */
const answer = (st: DcState, pid: string, a: Partial<DcAnswer>) => answerDc(st, pid, { cards: [], ...a }) as DcState
const seven = (tag: string) => Array.from({ length: 7 }, (_, i) => `punch#${tag}${i}`)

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
  it('the main deck, 5 Black Lantern backs, 4 Super-Villains, 7 heroes, every id its own (#279)', () => {
    expect(BN_MAIN_DECK.length).toBeGreaterThan(46)
    expect(new Set(BN_MAIN_DECK.map(c => c.id)).size).toBe(BN_MAIN_DECK.length)
    expect(BN_BACKS).toHaveLength(5)
    expect(BN_SUPER_VILLAINS).toHaveLength(4)
    expect(BN_HEROES.map(h => h.id)).toEqual(['bnAtom', 'bnHawkman', 'bnStarSapphire', 'bnBlackRacer', 'bnCreeper', 'bnPsychoPirate', 'bnNightshade'])
    for (const c of [...BN_MAIN_DECK, ...BN_BACKS, ...BN_SUPER_VILLAINS]) expect(c.id.startsWith('bn')).toBe(true)
    const base = new Set(MAIN_DECK.map(c => c.id))
    for (const c of BN_MAIN_DECK) expect(base.has(c.id)).toBe(false)
    // an Ongoing card says it stays
    for (const c of BN_MAIN_DECK.filter(x => x.ongoing)) expect(c.text).toMatch(/leave it in front of you/)
  })
  it('the Rise flag matches the text, and every Black Lantern front and back name each other', () => {
    // "Rise." opening a line or after a sentence; Central Power Battery's "have Rise." grants it, it doesn't have it
    for (const c of [...BN_MAIN_DECK, ...BN_SUPER_VILLAINS]) expect(!!c.rise).toBe(/(^|\n|\. )Rise\./.test(c.text))
    const fronts = BN_MAIN_DECK.filter(c => c.blBack)
    expect(fronts).toHaveLength(5)
    for (const f of fronts) {
      expect(f.type).toBe('hero')
      const back = dcCard(f.blBack!)
      expect(back.blFront).toBe(f.id)
      expect(back.type).toBe('villain')
    }
  })
})

describe('Blackest Night: the deal and the draft', () => {
  it('puts its four Super-Villains under Ra\'s al Ghul with three of the base set\'s, and gives everyone a Crypt', () => {
    const st = startDc(lobby(3), 11) as DcState
    expect(st.superVillains).toHaveLength(8)
    expect(st.superVillains[0]).toBe('rasAlGhul#0')
    for (const sv of BN_SUPER_VILLAINS) expect(st.superVillains).toContain(`${sv.id}#0`)
    for (const id of st.seatOrder) expect(st.players[id].crypt).toEqual([])
    expect(st.pending?.cont.card).toBe('_draft')
  })
  it('the draft lays out players + 1 heroes from the base set and the expansion; the first to pick plays last', () => {
    let st = startDc(lobby(3), 11) as DcState
    const pool = draftPool(st)
    expect(pool).toHaveLength(4)
    for (const h of pool) expect(heroesIn(st).some(x => x.id === h)).toBe(true)
    const order = draftOf(st)!.order
    st = drafted(st)
    expect(st.turn!.pid).toBe(order[order.length - 1])
    const heroes = st.seatOrder.map(id => st.players[id].hero)
    expect(new Set(heroes).size).toBe(3)
    for (const h of heroes) expect(pool).toContain(h)
  })
  it('says where each plays from the first turn taken, however far round the table has moved since', () => {
    let st = startDc(lobby(3), 11) as DcState
    const order = draftOf(st)!.order
    st = drafted(st)
    const places = () => order.map(id => playsNth(st, id))
    expect(places()).toEqual(['3RD', '2ND', '1ST'])
    st.turn!.pid = order[0]
    st.turnCount = 3
    expect(places()).toEqual(['3RD', '2ND', '1ST'])
    st.log = st.log.filter(e => e.kind !== 'turn')
    expect(playsNth(st, order[0])).toBeUndefined()
  })
  it('the expansion can be dealt too: HERO DRAFT off deals from the base set and its heroes', () => {
    const lob = setDcBaseOptions(lobby(3), { draft: false }) as DcState
    expect(lob.bn).toBe(true)
    const st = startDc(lob, 5) as DcState
    expect(st.pending?.cont.card).not.toBe('_draft')
    for (const id of st.seatOrder) expect(st.players[id].hero).not.toBe('')
  })
  it('a base-set game alone deals as before: no Crypts, no expansion cards', () => {
    const st = startDc(lobby(3, {}), 11) as DcState
    for (const id of st.seatOrder) expect(st.players[id].crypt).toBeUndefined()
    expect(st.mainDeck.some(c => c.startsWith('bn'))).toBe(false)
  })
  it('the Crypt survives a save and a reload, and leaves with another set', () => {
    const st = table(2, {})
    st.players.p0.crypt = ['punch#99']
    const back = normalizeDc(JSON.parse(JSON.stringify({ ...st, gameType: 'dc' })))
    expect(back.players.p0.crypt).toEqual(['punch#99'])
    expect(Object.keys(dcPatch(st, st))).toHaveLength(0)
    const other = setDcOptions(lobby(2), 'jld')!
    expect(other.bn).toBeUndefined()
  })
})

describe('Blackest Night: the Crypt and the Black Lantern backs', () => {
  it('a destroyed card goes to its owner\'s Crypt and still scores; a Weakness goes back to its stack', () => {
    let st = table(2, { p0: ['bnBlackPowerBattery#0', 'superStrength#0', 'punch#0'] })
    st = playCard(st, 'p0', 'bnBlackPowerBattery#0')!
    st = answer(st, 'p0', { cards: ['superStrength#0'] })
    expect(st.players.p0.crypt).toEqual(['superStrength#0'])
    expect(st.destroyed).not.toContain('superStrength#0')
    expect(scoresOf(st).find(s => s.pid === 'p0')!.vp).toBeGreaterThanOrEqual(dcCard('superStrength').vp!)
  })
  it('Hawk destroys Martian Manhunter in hand: he flips to his Black Lantern side, into the hand', () => {
    let st = table(2, { p0: ['bnHawk#0', 'bnMartianManhunter#0'] })
    st = playCard(st, 'p0', 'bnHawk#0')!
    st = answer(st, 'p0', { cards: ['bnMartianManhunter#0'] })
    expect(st.players.p0.hand).toEqual(['bnBlMartianManhunter#0'])
    expect(st.players.p0.crypt).toEqual([])
    st = playCard(st, 'p0', 'bnBlMartianManhunter#0')!
    expect(st.turn!.power).toBe(2 + 3)
  })
  it('a Weakness destroyed goes back to the Weakness stack', () => {
    let st = table(2, { p0: ['bnHawk#0', 'weakness#0'] })
    st.weaknesses = st.weaknesses.filter(w => w !== 'weakness#0')
    const before = st.weaknesses.length
    st = playCard(st, 'p0', 'bnHawk#0')!
    st = answer(st, 'p0', { cards: ['weakness#0'] })
    expect(st.weaknesses).toHaveLength(before + 1)
    expect(st.players.p0.crypt).toEqual([])
  })
})

describe('Blackest Night: the keywords', () => {
  it('Rise: discard a card to play it from the discard pile; it ends in the Crypt; Hawkman and the Pit count it', () => {
    let st = table(2, { p0: ['punch#0', 'kick#1'] }, { p0: 'bnHawkman' })
    st.players.p0.discard = ['bnVandalSavage#0']
    st.players.p0.deck = ['punch#10', 'punch#11', 'punch#12']
    st.players.p0.locations = ['bnLazarusPit#0']
    expect(dcAbilities(st, 'p0').find(a => a.key === 'rise:bnVandalSavage#0')?.ready).toBe(true)
    st = activateDcAbility(st, 'p0', 'rise:bnVandalSavage#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    // Vandal Savage +2, Hawkman +1 (and his card), the Pit +2; no question after: a risen card is destroyed (#279)
    expect(st.turn!.power).toBe(2 + 1 + 2)
    expect(st.pending).toBeFalsy()
    expect(st.players.p0.crypt).toEqual(['bnVandalSavage#0'])
    expect(st.players.p0.discard).toEqual(['punch#0', 'punch#10', 'punch#11'])
    expect(st.players.p0.hand).toEqual(['kick#1', 'punch#12'])
  })
  it('Central Power Battery: a card costing 3 or less in your pile has Rise (#279)', () => {
    let st = table(2, { p0: ['punch#0', 'kick#1'] })
    st.players.p0.discard = ['bnTalia#0', 'bnHush#0']
    expect(dcAbilities(st, 'p0').some(a => a.key.startsWith('rise:'))).toBe(false)
    st.players.p0.locations = ['bnCentralBattery#0']
    const keys = dcAbilities(st, 'p0').filter(a => a.key.startsWith('rise:')).map(a => a.key)
    expect(keys).toEqual(['rise:bnTalia#0'])
    st = activateDcAbility(st, 'p0', 'rise:bnTalia#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    // Talia played from the pile: her own condition holds, +1 +3
    expect(st.turn!.power).toBe(4)
    expect(st.players.p0.crypt).toEqual(['bnTalia#0'])
  })
  it('Rise needs a card in hand to discard; Gentleman Ghost rises free, and so does everything after The Rising Dead', () => {
    let st = table(2, { p0: [] }, { p0: 'bnHawkman' })
    st.players.p0.discard = ['bnVandalSavage#0', 'bnGentlemanGhost#0']
    st.players.p0.deck = ['punch#10', 'punch#11', 'punch#12']
    const ab = dcAbilities(st, 'p0')
    expect(ab.find(a => a.source === 'bnVandalSavage#0')!.ready).toBe(false)
    expect(ab.find(a => a.source === 'bnGentlemanGhost#0')!.ready).toBe(true)
    st = activateDcAbility(st, 'p0', 'rise:bnGentlemanGhost#0')!
    expect(st.turn!.power).toBe(2 + 1)
    expect(st.players.p0.hand).toEqual(['punch#10'])
    expect(st.players.p0.crypt).toEqual(['bnGentlemanGhost#0'])
    st.players.p0.hand = []
    st.players.p0.locations = ['bnRisingDead#0']
    st = activateDcAbility(st, 'p0', 'use:bnRisingDead#0')!
    expect(st.players.p0.crypt).toContain('bnRisingDead#0')
    expect(dcAbilities(st, 'p0').find(a => a.source === 'bnVandalSavage#0')!.ready).toBe(true)
    st = activateDcAbility(st, 'p0', 'rise:bnVandalSavage#0')!
    expect(st.players.p0.crypt).toContain('bnVandalSavage#0')
  })
  it('Hawkman draws only for the first card played from the pile each turn; Gentleman Ghost haunts the next', () => {
    let st = table(2, { p0: ['punch#0', 'punch#1'] }, { p0: 'bnHawkman' })
    st.players.p0.discard = ['bnGentlemanGhost#0', 'bnBlackLanternRing#0']
    st.players.p0.deck = ['kick#10', 'kick#11', 'kick#12']
    st = activateDcAbility(st, 'p0', 'rise:bnGentlemanGhost#0')!
    st = activateDcAbility(st, 'p0', 'rise:bnBlackLanternRing#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    // Ghost 2 + 1; the Ring 1 + 1, and the Ghost now in the Crypt haunts it: +1. One card drawn.
    expect(st.turn!.power).toBe(2 + 1 + 1 + 1 + 1)
    expect(st.players.p0.hand).toEqual(['punch#1', 'kick#10'])
  })
  it('Martian Manhunter rises, is destroyed, and comes back to the hand as a Black Lantern', () => {
    let st = table(2, { p0: ['punch#0', 'kick#1'] })
    st.players.p0.discard = ['bnMartianManhunter#0']
    st = activateDcAbility(st, 'p0', 'rise:bnMartianManhunter#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    expect(st.players.p0.hand).toContain('bnBlMartianManhunter#0')
    expect(st.players.p0.crypt).toEqual([])
  })
  it('Resurrection: +2, and a Rise card from your own Crypt, which goes back there', () => {
    let st = table(2, { p0: ['bnResurrection#0'] })
    st.players.p0.crypt = ['bnVandalSavage#0', 'bnDove#3']
    st.players.p1.crypt = ['bnSuperboy#9']
    st.players.p0.deck = ['punch#10', 'punch#11']
    st = playCard(st, 'p0', 'bnResurrection#0')!
    expect(st.pending?.prompts.p0?.cards).toEqual(['bnVandalSavage#0'])
    st = answer(st, 'p0', { cards: ['bnVandalSavage#0'] })
    expect(st.turn!.power).toBe(2 + 2)
    expect(st.players.p0.crypt).toEqual(['bnVandalSavage#0', 'bnDove#3'])
    expect(st.players.p0.discard).toEqual(['punch#10', 'punch#11'])
  })
  it('Surveil: the chosen cards go to the discard pile and The Atom is paid for each', () => {
    let st = table(2, { p0: ['bnSoulSight#0'] }, { p0: 'bnAtom' })
    st.players.p0.deck = ['vulnerability#10', 'punch#10', 'kick#10']
    st = playCard(st, 'p0', 'bnSoulSight#0')!
    st = answer(st, 'p0', { cards: ['vulnerability#10'] })
    expect(st.players.p0.discard).toEqual(['vulnerability#10'])
    expect(st.players.p0.deck).toEqual(['punch#10', 'kick#10'])
    expect(st.turn!.power).toBe(1 + 1)
  })
  it('Surveil: the rest go back on top in the order picked, the first picked on top', () => {
    let st = table(2, { p0: ['bnReverseFlash#0'] })
    st.players.p0.deck = ['vulnerability#10', 'punch#10', 'kick#10', 'punch#11']
    st = playCard(st, 'p0', 'bnReverseFlash#0')!
    st = answer(st, 'p0', { cards: ['vulnerability#10'] })
    st = answer(st, 'p0', { cards: ['kick#10', 'punch#10'] })
    expect(st.players.p0.deck).toEqual(['kick#10', 'punch#10', 'punch#11'])
    expect(st.turn!.power).toBe(2)
  })
  it('Undo: a card that only asks can be taken back; Surveil, which looked at the deck, cannot', () => {
    const st = table(2, { p0: ['bnJasonTodd#0', 'bnSoulSight#0'] })
    st.players.p0.discard = ['punch#20', 'kick#20']
    st.players.p0.deck = ['vulnerability#10', 'punch#10', 'kick#10']
    const asked = playCard(st, 'p0', 'bnJasonTodd#0')!
    expect(asked.pending?.prompts.p0).toBeTruthy()
    expect(undoable(st, asked, 'p0')).toBe(true)
    // backing out of the question takes the card back to the hand, the question gone
    const undone = undoTo(st, asked, 'p0')!
    expect(undone.pending).toBeFalsy()
    expect(undone.players.p0.hand).toEqual(['bnJasonTodd#0', 'bnSoulSight#0'])
    expect(undoTo(st, asked, 'p1')).toBeNull()
    const looked = playCard(st, 'p0', 'bnSoulSight#0')!
    expect(looked.pending?.prompts.p0).toBeTruthy()
    expect(undoable(st, looked, 'p0')).toBe(false)
    // nothing put in the pile, all back in the same order: still seen
    const back = answer(answer(looked, 'p0', { cards: [] }), 'p0', { cards: ['vulnerability#10', 'punch#10'] })
    expect(back.players.p0.deck).toEqual(st.players.p0.deck)
    expect(undoable(st, back, 'p0')).toBe(false)
  })
  it('Threshold: Life Drain is +1, or +4 with 7 cards in the discard pile (5 with Sector 666)', () => {
    const st = table(2, { p0: ['bnLifeDrain#0'] })
    st.players.p0.discard = seven('a').slice(0, 6)
    expect(playCard(st, 'p0', 'bnLifeDrain#0')!.turn!.power).toBe(1)
    st.players.p0.discard = seven('a')
    expect(playCard(st, 'p0', 'bnLifeDrain#0')!.turn!.power).toBe(4)
    st.players.p0.discard = seven('a').slice(0, 5)
    st.players.p0.locations = ['bnSector666#0']
    expect(playCard(st, 'p0', 'bnLifeDrain#0')!.turn!.power).toBe(4)
  })
})

describe('Blackest Night: the cards that want to be there, and the heroes', () => {
  it('Madness: discarded from the hand or surveilled off the deck on your turn, it goes off (#279)', () => {
    let st = table(2, { p0: ['bnResurrectionMan#0', 'bnBlackMask#0'] }, { p0: 'bnPsychoPirate' })
    st.players.p0.deck = ['punch#10', 'punch#11', 'bnSpectralChill#0', 'kick#10', 'kick#11', 'kick#12']
    st = playCard(st, 'p0', 'bnResurrectionMan#0')!
    st = answer(st, 'p0', { cards: ['bnBlackMask#0'] })
    // Black Mask's Madness +3, Psycho-Pirate +1
    expect(st.turn!.power).toBe(3 + 1)
    st.players.p0.hand = ['bnSoulSight#0']
    st = playCard(st, 'p0', 'bnSoulSight#0')!
    st = answer(st, 'p0', { cards: ['bnSpectralChill#0'] })
    // Soul Sight +1; Spectral Chill surveilled away: its Madness draws two, Psycho-Pirate +1
    expect(st.turn!.power).toBe(4 + 1 + 1)
    expect(st.players.p0.hand.length).toBe(2)
  })
  it('Madness on a foe\'s turn does nothing', () => {
    let st = table(2, { p0: ['bane#0'], p1: ['bnBlackMask#0'] })
    st = playCard(st, 'p0', 'bane#0')!
    if (st.pending) st = answerNext(st, () => ({ cards: [] }))!
    expect(st.players.p1.discard).toEqual(['bnBlackMask#0'])
    expect(st.log.some(e => e.kind === 'madness')).toBe(false)
  })
  it('Haunt: a Black Lantern Ring in your Crypt mills a card at the start of your turn; Vandal Savage pays your first Villain', () => {
    let st = table(2, { p0: ['bnBlackMask#0'] })
    st.players.p0.crypt = ['bnVandalSavage#0']
    st = playCard(st, 'p0', 'bnBlackMask#0')!
    expect(st.turn!.power).toBe(1 + 1)
    const s2 = table(2, {})
    s2.players.p1.crypt = ['bnBlackLanternRing#0']
    s2.players.p1.deck = ['punch#30', 'kick#30', 'kick#31', 'kick#32', 'kick#33', 'kick#34']
    const after = endTurn(s2, 'p0')!
    expect(after.turn!.pid).toBe('p1')
    expect(after.players.p1.discard).toContain('punch#30')
  })
  it('Ongoing: Victor Zsasz stays, and discards a card for +1 Power as often as you like; Eclipso once a turn', () => {
    let st = table(2, { p0: ['bnZsasz#0', 'bnEclipso#0', 'punch#0', 'punch#1', 'vulnerability#0', 'kick#5'] })
    st = playCard(st, 'p0', 'bnZsasz#0')!
    st = playCard(st, 'p0', 'bnEclipso#0')!
    expect(st.players.p0.locations).toEqual(['bnZsasz#0', 'bnEclipso#0'])
    st = activateDcAbility(st, 'p0', 'use:bnZsasz#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    st = activateDcAbility(st, 'p0', 'use:bnZsasz#0')!
    st = answer(st, 'p0', { cards: ['punch#1'] })
    st = activateDcAbility(st, 'p0', 'use:bnEclipso#0')!
    st = answer(st, 'p0', { cards: ['vulnerability#0'] })
    expect(st.turn!.power).toBe(1 + 1 + 2)
    expect(st.players.p0.crypt).toEqual(['vulnerability#0'])
    expect(dcAbilities(st, 'p0').find(a => a.key === 'use:bnEclipso#0')?.ready).toBe(false)
  })
  it('the "this turn" payoffs: Kyle Rayner after a surveil, Talia after a pile play, Gravedigger after a destroy, Hush per discard', () => {
    let st = table(2, { p0: ['bnKyleRayner#0', 'bnSoulSight#0'] })
    st.players.p0.deck = ['punch#10', 'punch#11', 'punch#12']
    expect(playCard(st, 'p0', 'bnKyleRayner#0')!.turn!.power).toBe(1)
    st = playCard(st, 'p0', 'bnSoulSight#0')!
    st = answer(st, 'p0', { cards: ['punch#10'] })
    st = playCard(st, 'p0', 'bnKyleRayner#0')!
    expect(st.turn!.power).toBe(1 + 1 + 2)
    st = table(2, { p0: ['bnHawk#0', 'bnGravedigger#0', 'punch#0'] })
    st = playCard(st, 'p0', 'bnHawk#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    st = playCard(st, 'p0', 'bnGravedigger#0')!
    expect(st.turn!.power).toBe(2 + 4)
    st = table(2, { p0: ['bnJericho#0', 'bnHush#0', 'punch#0'] })
    st.players.p0.deck = ['punch#10', 'punch#11']
    st = playCard(st, 'p0', 'bnJericho#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    st = playCard(st, 'p0', 'bnHush#0')!
    expect(st.turn!.power).toBe(1 + 1)
  })
  it('Tomar-Re: surveilled cards count as discarded from your hand (The Creeper is paid)', () => {
    let st = table(2, { p0: ['bnSoulSight#0'] }, { p0: 'bnCreeper' })
    st.players.p0.locations = ['bnTomarRe#0']
    st.players.p0.deck = ['punch#10', 'punch#11', 'kick#10', 'kick#11']
    st = playCard(st, 'p0', 'bnSoulSight#0')!
    st = answer(st, 'p0', { cards: ['punch#10', 'punch#11'] })
    // Soul Sight +1, The Creeper +1 for each, and his first draws
    expect(st.turn!.power).toBe(1 + 2)
    expect(st.players.p0.hand).toHaveLength(1)
  })
  it('The Unburied comes back from the pile for a discard, and surveils 2', () => {
    let st = table(2, { p0: ['punch#0', 'kick#5'] })
    st.players.p0.discard = ['bnUnburied#0']
    st.players.p0.deck = ['kick#10', 'kick#11', 'kick#12']
    st = activateDcAbility(st, 'p0', 'dredge:bnUnburied#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    expect(st.players.p0.hand).toEqual(['kick#5', 'bnUnburied#0'])
    expect(st.pending?.prompts.p0?.cards).toEqual(['kick#10', 'kick#11'])
  })
  it('Star Sapphire: +2 the first card played while the pile holds 7, once a turn', () => {
    let st = table(2, { p0: ['punch#0', 'punch#1'] }, { p0: 'bnStarSapphire' })
    st.players.p0.discard = seven('a')
    st = playCard(st, 'p0', 'punch#0')!
    st = playCard(st, 'p0', 'punch#1')!
    expect(st.turn!.power).toBe(1 + 2 + 1)
  })
  it('The Black Racer: +1 each time a card its player owns is destroyed on their turn, and the first draws', () => {
    let st = table(2, { p0: ['bnHawk#0', 'bnBlackPowerBattery#0', 'punch#0', 'punch#1'] }, { p0: 'bnBlackRacer' })
    st.players.p0.deck = ['kick#10', 'kick#11']
    st = playCard(st, 'p0', 'bnHawk#0')!
    st = answer(st, 'p0', { cards: ['punch#0'] })
    expect(st.players.p0.hand).toEqual(['bnBlackPowerBattery#0', 'punch#1', 'kick#10'])
    st = playCard(st, 'p0', 'bnBlackPowerBattery#0')!
    st = answer(st, 'p0', { cards: ['punch#1'] })
    // Hawk 2 + 1, the Battery 1 + 1; the Battery's own card, no second from The Black Racer
    expect(st.turn!.power).toBe(5)
    expect(st.players.p0.hand).toEqual(['kick#10', 'kick#11'])
  })
  it('Kid Eternity plays a Hero from a foe\'s Crypt, which stays there', () => {
    let st = table(2, { p0: ['bnKidEternity#0'] })
    st.players.p1.crypt = ['bnDove#9']
    st = playCard(st, 'p0', 'bnKidEternity#0')!
    st = answer(st, 'p0', { cards: ['bnDove#9'] })
    expect(st.turn!.power).toBe(2)
    expect(st.players.p1.crypt).toEqual(['bnDove#9'])
  })
  it('Grave Chill avoids an Attack and surveils 2', () => {
    let st = table(2, { p0: ['bane#0'], p1: ['bnGraveChill#0'] })
    st.players.p1.deck = ['punch#20', 'punch#21', 'punch#22']
    st = playCard(st, 'p0', 'bane#0')!
    st = answerNext(st, () => ({ cards: ['bnGraveChill#0'] }))!
    st = answerNext(st, () => ({ cards: ['punch#20', 'punch#21'] }))!
    expect(st.players.p1.discard).toEqual(['bnGraveChill#0', 'punch#20', 'punch#21'])
  })
})

describe('Blackest Night: whole games', () => {
  it('random games always end, and no card is ever lost or copied (Rise used too)', () => {
    const cardCount = (n: number) => MAIN_DECK.reduce((t, c) => t + c.copies, 0) + BN_MAIN_DECK.reduce((t, c) => t + c.copies, 0) + 16 + 20 + 8 + n * 10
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
  }, 180_000)
})
