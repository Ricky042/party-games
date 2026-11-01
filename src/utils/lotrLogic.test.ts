import { describe, it, expect } from 'vitest'
import type { Choice, LotrState, Region } from '../types/lotr'
import {
  buildInitialLotrState, buildLotrPlayer, cardPrice, choose, discardCard, discardValue, isAvailable, landmarkPrice,
  missingSkills, normalizeLotr, opponentOf, playCard, playerOn, regionsHeld, startLotr, stepRegions, takeLandmark,
  unitsIn, unitsOnBoard, waitingFor, lotrPatch,
} from './lotrLogic'
import { CARDS, CARDS_LIST, CHAPTER_CARDS, CONNECTIONS, LANDMARKS, LANDMARKS_LIST, REGIONS, TOKENS_LIST, UNITS_EACH, adjacent } from '../data/lotrCards'

function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function lobby(): LotrState {
  const st = buildInitialLotrState('K7QM2X', 'sam', 'Sam')
  st.players.priya = buildLotrPlayer('priya', 'Priya', false)
  st.seatOrder = ['sam', 'priya']
  return st
}
const started = (seed = 1, hostSide: LotrState['hostSide'] = 'fellowship') => startLotr({ ...lobby(), hostSide }, seeded(seed)) as LotrState

/** Put a given card in an available face-up slot (swapping ids keeps the deck whole). */
function withCardAvailable(st: LotrState, cardId: string): { st: LotrState; i: number } {
  const s: LotrState = JSON.parse(JSON.stringify(st))
  const i = s.layout.findIndex((sl, k) => isAvailable(s, k) && sl.faceUp)
  const j = s.layout.findIndex(sl => sl.cardId === cardId)
  if (j >= 0) s.layout[j].cardId = s.layout[i].cardId
  s.layout[i].cardId = cardId
  return { st: s, i }
}

describe('the cards', () => {
  it('has 23 cards a chapter, 7 Landmarks and 18 Alliance tokens', () => {
    expect(CARDS_LIST).toHaveLength(69)
    expect([1, 2, 3].map(c => CHAPTER_CARDS[c as 1 | 2 | 3].length)).toEqual([23, 23, 23])
    expect(LANDMARKS_LIST).toHaveLength(7)
    expect(TOKENS_LIST).toHaveLength(18)
    expect(new Set(LANDMARKS_LIST.map(l => l.region)).size).toBe(7)
  })
  it('two Green cards for each of the six Races', () => {
    const races = CARDS_LIST.filter(c => c.race).map(c => c.race)
    for (const r of ['elves', 'ents', 'hobbits', 'humans', 'dwarves', 'wizards']) expect(races.filter(x => x === r)).toHaveLength(2)
  })
  it('every chaining symbol given is asked for by exactly one later card', () => {
    const given = CARDS_LIST.filter(c => c.chainTo)
    for (const c of given) {
      const takers = CARDS_LIST.filter(d => d.chainFrom === c.chainTo)
      expect(takers, c.id).toHaveLength(1)
      expect(takers[0].chapter, c.id).toBeGreaterThan(c.chapter)
    }
    for (const c of CARDS_LIST.filter(c => c.chainFrom)) expect(given.some(g => g.chainTo === c.chainFrom), c.id).toBe(true)
  })
  it('purple cards are chapter 3 only, and red cards name two regions', () => {
    expect(CARDS_LIST.filter(c => c.colour === 'purple').every(c => c.chapter === 3)).toBe(true)
    for (const c of CARDS_LIST.filter(c => c.colour === 'red')) expect(new Set(c.regions).size, c.id).toBe(2)
  })
  it('the map is connected', () => {
    const seen = new Set<Region>(['lindon'])
    for (let k = 0; k < 7; k++) for (const [a, b] of CONNECTIONS) { if (seen.has(a)) seen.add(b); if (seen.has(b)) seen.add(a) }
    expect(seen.size).toBe(7)
  })
})

describe('setting up', () => {
  it('sides, coins, first units, three Landmarks, chapter 1; Sauron moves first', () => {
    const st = started()
    const f = playerOn(st, 'fellowship')!, s = playerOn(st, 'sauron')!
    expect(f).toBe('sam')
    expect(st.players[f].coins).toBe(3)
    expect(st.players[s].coins).toBe(2)
    expect(unitsIn(st, 'arnor', f)).toBe(2)
    expect(unitsIn(st, 'mordor', s)).toBe(2)
    expect(st.landmarksOpen).toHaveLength(3)
    expect(st.landmarkStack).toHaveLength(4)
    expect(st.layout).toHaveLength(20)
    expect(st.discard).toHaveLength(3)
    expect(st.turn).toBe(s)
    expect(st.phase).toBe('playing')
  })
  it('a random side for the host by default', () => {
    const sides = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(seed => startLotr(lobby(), seeded(seed))!.players.sam.side))
    expect(sides.size).toBe(2)
  })
  it('only with two players', () => {
    expect(startLotr(buildInitialLotrState('K7QM2X', 'sam', 'Sam'), seeded(1))).toBeNull()
  })
})

describe('paying', () => {
  it('1 coin per missing skill; a one-of card covers whichever is short', () => {
    const st = started()
    const p = st.players.sam
    p.cards = ['c1-ruse-a', 'c2-choice-two']
    expect(missingSkills(p, ['ruse', 'knowledge'])).toBe(0)
    expect(missingSkills(p, ['ruse', 'ruse', 'leadership'])).toBe(1)
    expect(missingSkills(p, ['leadership', 'knowledge'])).toBe(1)
  })
  it('a chaining symbol makes the card free', () => {
    const st = started()
    st.players.sam.cards = ['c1-quest-horse']
    expect(cardPrice(st, 'sam', CARDS['c2-quest-horse'])).toMatchObject({ total: 0, chained: true })
    st.players.sam.cards = []
    expect(cardPrice(st, 'sam', CARDS['c2-quest-horse']).total).toBe(2)
  })
  it('the Landmarks cost what the tiles print, six skills each', () => {
    const printed: Record<string, Record<string, number>> = {
      baradDur: { courage: 3, leadership: 2, knowledge: 1 },
      bree: { strength: 3, courage: 2, leadership: 1 },
      erebor: { ruse: 1, strength: 2, courage: 1, leadership: 1, knowledge: 1 },
      greyHavens: { strength: 3, leadership: 2, knowledge: 1 },
      helmsDeep: { ruse: 3, leadership: 2, knowledge: 1 },
      isengard: { ruse: 2, courage: 3, knowledge: 1 },
      minasTirith: { ruse: 3, strength: 1, knowledge: 2 },
    }
    expect(Object.keys(printed).sort()).toEqual(Object.keys(LANDMARKS).sort())
    for (const [id, want] of Object.entries(printed)) {
      const got: Record<string, number> = {}
      for (const s of LANDMARKS[id].skills) got[s] = (got[s] ?? 0) + 1
      expect(got).toEqual(want)
    }
  })
  it('a Landmark costs 1 more per Fortress already on the board', () => {
    const st = started()
    st.players.sam.cards = ['c1-courage-a', 'c1-courage-b', 'c2-courage', 'c1-leadership', 'c2-leadership', 'c1-knowledge']
    expect(landmarkPrice(st, 'sam', 'baradDur').total).toBe(0)
    st.fortresses.gondor = ['sam']; st.fortresses.rohan = ['sam']
    expect(landmarkPrice(st, 'sam', 'baradDur').total).toBe(2)
    st.players.sam.tokens = ['dwarvesLandmarkNoExtra']
    expect(landmarkPrice(st, 'sam', 'baradDur').total).toBe(0)
  })
  it("can't play what you can't pay for", () => {
    const { st, i } = withCardAvailable(started(), 'c3-quest-three')
    st.players[st.turn].coins = 2
    expect(playCard(st, st.turn, i, seeded(1))).toBeNull()
  })
})

describe('turns', () => {
  it('discarding gives the chapter in coins, and passes the turn', () => {
    const st = started()
    const me = st.turn
    const i = st.layout.findIndex((s, k) => isAvailable(st, k) && s.faceUp)
    const next = discardCard(st, me, i, seeded(1))!
    expect(next.players[me].coins).toBe(st.players[me].coins + discardValue(st, me))
    expect(next.discard).toHaveLength(4)
    expect(next.turn).toBe(opponentOf(st, me))
  })
  it('only the player whose turn it is, on an available card', () => {
    const st = started()
    const other = opponentOf(st, st.turn)
    const i = st.layout.findIndex((s, k) => isAvailable(st, k) && s.faceUp)
    expect(discardCard(st, other, i, seeded(1))).toBeNull()
    const covered = st.layout.findIndex((_, k) => !isAvailable(st, k))
    expect(discardCard(st, st.turn, covered, seeded(1))).toBeNull()
  })
})

describe('units', () => {
  it('a Red card asks for one of its two regions; arriving units fight enemy units one for one', () => {
    let st = started()
    const me = st.turn, enemy = opponentOf(st, me)
    st.units.rohan[enemy] = 1
    const r = withCardAvailable(st, 'c1-units-bow')
    st = r.st
    st.players[me].cards = ['c1-ruse-a']
    st = playCard(st, me, r.i, seeded(1))!
    expect(waitingFor(st, me)?.kind).toBe('units')
    expect(stepRegions(st, st.steps[0])).toEqual(['gondor', 'rohan'])
    expect(choose(st, me, { region: 'mordor' }, seeded(1))).toBeNull()
    st = choose(st, me, { region: 'rohan' }, seeded(1))!
    expect(unitsIn(st, 'rohan', me)).toBe(0)
    expect(unitsIn(st, 'rohan', enemy)).toBe(0)
    expect(st.turn).toBe(enemy)
  })
  it('a movement goes to a connected region only', () => {
    let st = started()
    const me = st.turn
    st.steps = [{ kind: 'move', by: me }]
    const from = REGIONS.find(r => unitsIn(st, r, me) > 0)!
    const far = REGIONS.find(r => r !== from && !adjacent(from, r))!
    expect(choose(st, me, { from, to: far }, seeded(1))).toBeNull()
    const near = REGIONS.find(r => adjacent(from, r))!
    st = choose(st, me, { from, to: near }, seeded(1))!
    expect(unitsIn(st, near, me)).toBe(1)
  })
})

describe('the Quest of the Ring', () => {
  it('a bonus on the way: the third step gives a coin', () => {
    let st = started()
    const me = st.turn
    st.players[me].quest = 2
    const r = withCardAvailable(st, 'c1-quest')
    st = playCard(r.st, me, r.i, seeded(1))!
    expect(st.players[me].quest).toBe(3)
    expect(st.players[me].coins).toBe(r.st.players[me].coins + 1)
  })
  it('the ninth step takes another turn', () => {
    let st = started()
    const me = st.turn
    st.players[me].quest = 8
    const r = withCardAvailable(st, 'c1-quest')
    st = playCard(r.st, me, r.i, seeded(1))!
    expect(st.turn).toBe(me)
  })
  it('fourteen steps win: Frodo and Sam reach Mount Doom, or the Nazgûl catch them', () => {
    let st = started()
    const me = st.turn
    st.players[me].quest = 13
    const r = withCardAvailable(st, 'c1-quest')
    st = playCard(r.st, me, r.i, seeded(1))!
    expect(st.phase).toBe('ended')
    expect(st.winner).toEqual({ id: me, by: 'quest' })
  })
})

describe('alliances', () => {
  it('a second card of a Race offers its top two tokens; the other goes back on top', () => {
    let st = started()
    const me = st.turn
    st.players[me].cards = ['c1-humans']
    st.players[me].coins = 10
    const top = [...st.tokenStacks.humans]
    // the chapter 2 Humans card, played without its chain (cost paid in coins)
    st.layout[0].cardId = 'c2-humans'; st.layout.forEach(s => { s.taken = true }); st.layout[0].taken = false; st.layout[0].faceUp = true; st.layout[0].coveredBy = []
    st = playCard(st, me, 0, seeded(1))!
    const step = waitingFor(st, me)
    expect(step?.kind).toBe('tokens')
    expect(step && 'options' in step && step.options).toEqual(top.slice(0, 2))
    st = choose(st, me, { token: top[1] }, seeded(1))!
    expect(st.players[me].tokens).toContain(top[1])
    expect(st.tokenStacks.humans[0]).toBe(top[0])
  })
  it('three different Races, once a game, offer one token of each', () => {
    let st = started()
    const me = st.turn
    st.players[me].cards = ['c1-humans', 'c1-elves']
    st.players[me].coins = 10
    const r = withCardAvailable(st, 'c1-dwarves')
    st = playCard(r.st, me, r.i, seeded(1))!
    const step = waitingFor(st, me)
    expect(step && 'options' in step && step.options.length).toBe(3)
    expect(st.players[me].usedTriple).toBe(true)
  })
  it('six different Race symbols win (the Eagle counts as one)', () => {
    let st = started()
    const me = st.turn
    st.players[me].cards = ['c1-humans', 'c1-elves', 'c1-dwarves', 'c3-ents', 'c3-wizards']
    st.players[me].usedTriple = true
    st.players[me].tokens = ['hobbitsEagle']
    const i = st.layout.findIndex((s, k) => isAvailable(st, k) && s.faceUp)
    st = discardCard(st, me, i, seeded(1))!
    expect(st.winner).toEqual({ id: me, by: 'races' })
  })
})

describe('the end', () => {
  it('present in all seven regions wins at once', () => {
    let st = started()
    const me = st.turn
    for (const r of REGIONS) st.units[r] = { [me]: 1 }
    const i = st.layout.findIndex((s, k) => isAvailable(st, k) && s.faceUp)
    st = discardCard(st, me, i, seeded(1))!
    expect(st.winner).toEqual({ id: me, by: 'conquest' })
  })
})

describe('Firebase', () => {
  it('normalize puts back what Firebase drops', () => {
    const st = started()
    const raw = JSON.parse(JSON.stringify(st))
    delete raw.steps; delete raw.fortresses; delete raw.players.sam.cards; raw.units.lindon = undefined
    const n = normalizeLotr(raw)
    expect(n.steps).toEqual([])
    expect(n.fortresses.gondor).toEqual([])
    expect(n.players.sam.cards).toEqual([])
    expect(n.units.lindon).toEqual({})
  })
  it('a patch never writes connected', () => {
    const st = started()
    const i = st.layout.findIndex((s, k) => isAvailable(st, k) && s.faceUp)
    const next = discardCard(st, st.turn, i, seeded(1))!
    expect(Object.keys(lotrPatch(st, next)).some(k => k.endsWith('/connected'))).toBe(false)
  })
})

// ── whole games, random but legal ────────────────────────────────────────────────────────────────

function randomChoice(st: LotrState, pid: string, rng: () => number): Choice {
  const step = st.steps[0]
  const pick = <T,>(xs: T[]) => xs[Math.floor(rng() * xs.length)]
  const enemy = opponentOf(st, pid)
  switch (step.kind) {
    case 'units': case 'removeUnit': case 'removeFortress': return { region: pick(stepRegions(st, step)) }
    case 'move': {
      if (rng() < 0.1) return { skip: true }
      const from = pick(stepRegions(st, step))
      return { from, to: pick(REGIONS.filter(r => adjacent(from, r))) }
    }
    case 'tokens': return { token: pick(step.options) }
    case 'raceTokens': return { race: pick((Object.keys(st.tokenStacks) as (keyof LotrState['tokenStacks'])[]).filter(r => st.tokenStacks[r].length)) }
    case 'discardGrey': return { cardId: pick(st.players[enemy].cards.filter(id => CARDS[id].colour === 'grey')) }
    case 'fromDiscard': return { cardId: pick(st.discard) }
    case 'entsAction': return { action: pick(['move', 'loseCoin', 'removeUnit'] as const) }
    default: throw new Error('no choice for ' + step.kind)
  }
}

function playRandomGame(seed: number): LotrState {
  const rng = seeded(seed)
  let st = startLotr(lobby(), rng)!
  for (let guard = 0; guard < 2000 && st.phase === 'playing'; guard++) {
    const pid = st.steps[0]?.by ?? st.turn
    let next: LotrState | null = null
    if (st.steps.length) next = choose(st, pid, randomChoice(st, pid, rng), rng)
    else {
      const lm = st.landmarksOpen.find(id => landmarkPrice(st, pid, id).total <= st.players[pid].coins)
      if (lm && rng() < 0.3) next = takeLandmark(st, pid, lm, rng)
      if (!next) {
        const open = st.layout.map((_, i) => i).filter(i => isAvailable(st, i) && st.layout[i].faceUp)
        const i = open[Math.floor(rng() * open.length)]
        const affordable = cardPrice(st, pid, CARDS[st.layout[i].cardId]).total <= st.players[pid].coins
        next = affordable && rng() < 0.8 ? playCard(st, pid, i, rng) : discardCard(st, pid, i, rng)
      }
    }
    if (!next) throw new Error(`seed ${seed}: a legal move was refused (${JSON.stringify(st.steps[0] ?? 'turn')})`)
    st = next
    for (const id of st.seatOrder) {
      if (unitsOnBoard(st, id) > UNITS_EACH) throw new Error('too many units')
      if (st.players[id].coins < 0) throw new Error('negative coins')
    }
  }
  return st
}

describe('whole games', () => {
  it('60 random games all end, with a winner or a shared win', () => {
    const by: Record<string, number> = {}
    for (let seed = 1; seed <= 60; seed++) {
      const st = playRandomGame(seed)
      expect(st.phase, `seed ${seed}`).toBe('ended')
      expect(st.winner, `seed ${seed}`).toBeTruthy()
      by[st.winner!.by] = (by[st.winner!.by] ?? 0) + 1
      if (st.winner!.by === 'regions' && st.winner!.id) {
        const [a, b] = st.seatOrder
        expect(regionsHeld(st, st.winner!.id).length).toBeGreaterThan(regionsHeld(st, st.winner!.id === a ? b : a).length)
      }
    }
    // random play reaches more than one kind of win
    expect(Object.keys(by).length).toBeGreaterThan(1)
  })
})

describe('events (what each phone replays)', () => {
  it('a discard: the card taken, then its coins', () => {
    const st = started()
    const me = st.turn
    const i = st.layout.findIndex((s, k) => isAvailable(st, k) && s.faceUp)
    const next = discardCard(st, me, i, seeded(1))!
    const kinds = next.events.filter(e => e.n > st.seq).map(e => e.kind)
    expect(kinds[0]).toBe('take')
    expect(kinds).toContain('coins')
    expect(next.seq).toBeGreaterThan(st.seq)
  })
  it('units placed: the units, then the beacon lit', () => {
    let st = started()
    const me = st.turn
    const r = withCardAvailable(st, 'c1-units-helmet')
    st = playCard(r.st, me, r.i, seeded(1))!
    st = choose(st, me, { region: 'rhovanion' }, seeded(1))!
    const evs = st.events.map(e => e.kind)
    expect(evs.indexOf('units')).toBeLessThan(evs.lastIndexOf('lit'))
    expect(st.events.some(e => e.kind === 'lit' && e.key === 'rhovanion' && e.on)).toBe(true)
  })
  it('a Quest step: the walk, then the bonus it passed', () => {
    let st = started()
    const me = st.turn
    st.players[me].quest = 2
    const r = withCardAvailable(st, 'c1-quest')
    st = playCard(r.st, me, r.i, seeded(1))!
    const evs = st.events.map(e => e.kind)
    expect(evs.slice(evs.indexOf('quest'))).toEqual(expect.arrayContaining(['quest', 'bonus', 'coins']))
    expect(evs.indexOf('quest')).toBeLessThan(evs.indexOf('bonus'))
  })
})
