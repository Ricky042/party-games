// Lantern Ages (docs/games/wol-ages.md): War of Light drafted from three Ages' structures.
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import {
  activateDcAbility, answerNext, buildDcBot, buildDcPlayer, buildInitialDcState, buyCard, cardOf, dcPatch, endTurn, normalizeDc,
  priceOf, setDcBaseOptions, startDc, undoable,
} from '../dcLogic'
import { AGES_RULES, AGES_SHAPES, agesAim, agesBotSalvage, agesOpen, agesShape, agesSize, agesSlots } from './wolAges'
import { botStep } from './bots/drive'
import { levelsFor } from './bots/levels'
import { runGame } from '../../sim/dc/runGame'
import { RANDOM } from '../../sim/dc/policies/random'
import { GREEDY } from '../../sim/dc/policies/greedy'
import { botFor } from './bots/drive'

/** A Lantern Ages game of n, the draft answered, on the first player's turn. */
function game(n: number, seed = 7): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, `P${i}`, false, i)
    lobby.seatOrder.push(`p${i}`)
  }
  let st = startDc(setDcBaseOptions(lobby, { wol: true, ages: true }) as DcState, seed) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  return st
}

/** End pid's turn, answering anything asked plainly. */
function pass(st: DcState): DcState {
  let s = endTurn(st, st.turn!.pid)!
  for (let g = 0; g < 40 && s.pending; g++) s = answerNext(s, pr => pr.kind === 'option' ? { cards: [], option: pr.options![0].id } : { cards: pr.cards.slice(0, pr.min) })!
  return s
}

/** A clean turn: nothing in hand, lots of Power. */
function rich(st: DcState, power = 40): DcState {
  const s: DcState = JSON.parse(JSON.stringify(st))
  s.turn!.power = power
  return s
}

const bottom = (st: DcState) => st.wlPyr!.map((x, i) => ({ ...x, i })).filter(x => x.row === Math.max(...st.wlPyr!.map(y => y.row)))

describe('Lantern Ages: the structures', () => {
  it('every shape: rows differ by one, no row wider than 6 or more than 6 rows, the sizes the plan sets', () => {
    const sizes: Record<number, number> = { 2: 12, 3: 18, 4: 25, 5: 29 }
    for (const n of [2, 3, 4, 5] as const) {
      for (const rows of AGES_SHAPES[n]) {
        expect(rows.length).toBeLessThanOrEqual(6)
        expect(Math.max(...rows)).toBeLessThanOrEqual(6)
        for (let r = 1; r < rows.length; r++) expect(Math.abs(rows[r] - rows[r - 1])).toBe(1)
        expect(rows.reduce((a, b) => a + b, 0)).toBe(sizes[n])
      }
    }
  })

  it('the bottom row is face up and uncovered; every other card is covered', () => {
    for (const n of [2, 3, 4, 5]) for (const age of [1, 2, 3] as const) {
      const rows = agesShape(n, age)
      const slots = agesSlots(rows).map(s => ({ ...s, card: 'x' }))
      const last = rows.length - 1
      slots.forEach((s, i) => {
        expect(agesOpen(slots, i)).toBe(s.row === last)
        expect(!!s.up).toBe((last - s.row) % 2 === 0)
        if (s.row !== last) expect(s.cover.length).toBeGreaterThan(0)
      })
    }
  })

  it('deals each Age from its own pool, no card twice, the rest the main deck', () => {
    for (const n of [2, 3, 4, 5]) {
      const st = game(n, 3 + n)
      const age1 = st.wlPyr!.map(x => x.card)
      const [age2, age3] = st.wlAgeNext!
      expect(age1.length).toBe(agesSize(n, 1))
      expect(age2.length).toBe(agesSize(n, 2))
      expect(age3.length).toBe(agesSize(n, 3))
      expect(age1.every(c => cardOf(c).cost <= 3)).toBe(true)
      expect(age2.every(c => cardOf(c).cost === 4 || cardOf(c).cost === 5)).toBe(true)
      expect(age3.every(c => cardOf(c).cost >= 5)).toBe(true)
      const all = [...age1, ...age2, ...age3, ...st.mainDeck]
      expect(new Set(all).size).toBe(all.length)
      expect(all.length).toBe(177)
      expect(st.kicks.length).toBeGreaterThan(0)
      expect(st.superVillains.length).toBe(AGES_RULES.svInGame)
    }
  })

  it('after setup the Line-Up is the bottom row, slot for slot', () => {
    const st = game(3)
    const b = bottom(st)
    expect(st.lineUp.filter(Boolean)).toEqual(b.map(x => x.card))
    for (const x of b) expect(st.lineUp[x.i]).toBe(x.card)
    expect(st.wlAge).toBe(1)
  })
})

describe('Lantern Ages: taking from the structure', () => {
  it('a buy uncovers cards, turns face-down ones up and logs the flip; undo stops there', () => {
    let st = rich(game(2))
    // 2 players, Age I 3-4-5: buy the two leftmost cards of the bottom row, uncovering the face-down row's first card
    const b = bottom(st)
    const before = st
    st = buyCard(st, st.turn!.pid, { from: 'lineUp', inst: b[0].card })!
    expect(undoable(before, st, st.turn!.pid)).toBe(true)
    const mid = st
    st = buyCard(st, st.turn!.pid, { from: 'lineUp', inst: b[1].card })!
    const over = st.wlPyr!.findIndex(x => x.row === b[0].row - 1 && x.x === b[0].x + 0.5)
    expect(st.wlPyr![over].up).toBe(true)
    expect(st.lineUp[over]).toBe(st.wlPyr![over].card)
    expect(st.log.some(e => e.kind === 'flip' && e.slot === over)).toBe(true)
    expect(undoable(mid, st, st.turn!.pid)).toBe(false)
  })

  it('a third take is priced null; the Victory Point is never for sale', () => {
    let st = rich(game(3))
    expect(priceOf(st, { from: 'kick' })).toBeNull()
    const b = bottom(st)
    st = buyCard(st, st.turn!.pid, { from: 'lineUp', inst: b[0].card })!
    st = buyCard(st, st.turn!.pid, { from: 'lineUp', inst: b[5].card })!
    const open = st.lineUp.filter(Boolean)
    expect(open.length).toBeGreaterThan(0)
    for (const c of open) expect(priceOf(st, { from: 'lineUp', inst: c })).toBeNull()
  })

  it('Salvage: +2 Power, a take used, the card to the destroyed pile', () => {
    let st = rich(game(3), 0)
    const pid = st.turn!.pid
    const c = bottom(st)[2].card
    st = activateDcAbility(st, pid, `salvage:${c}`)!
    expect(st.turn!.power).toBe(AGES_RULES.salvage)
    expect(st.destroyed).toContain(c)
    expect(st.lineUp).not.toContain(c)
    const d = bottom(st)[3].card
    st = activateDcAbility(st, pid, `salvage:${d}`)!
    expect(st.turn!.power).toBe(2 * AGES_RULES.salvage)
    expect(activateDcAbility(st, pid, `salvage:${bottom(st)[4].card}`)).toBeNull()
  })

  it('erodes the longest-uncovered card only when nothing left the structure', () => {
    let st = game(3)
    const first = st.wlOrder![0]
    st = pass(st)
    expect(st.destroyed).toContain(first)
    expect(st.log.some(e => e.kind === 'sweep' && e.note === 'erode' && e.card === first)).toBe(true)
    st = rich(st)
    const buy = st.lineUp.filter(Boolean)[0]
    const destroyed = st.destroyed.length
    st = buyCard(st, st.turn!.pid, { from: 'lineUp', inst: buy })!
    st = pass(st)
    expect(st.destroyed.length).toBe(destroyed)
  })

  it('Age I, then II, then III, then the last round, equal turns for everyone', () => {
    let st = game(2)
    const ages: number[] = []
    const turns: Record<string, number> = {}
    for (let g = 0; g < 200 && st.phase === 'playing'; g++) {
      st = rich(st)
      ages.push(st.wlAge!)
      turns[st.turn!.pid] = (turns[st.turn!.pid] ?? 0) + 1
      for (let k = 0; k < 2; k++) {
        const c = st.lineUp.find(Boolean)
        if (!c) break
        st = buyCard(st, st.turn!.pid, { from: 'lineUp', inst: c })!
      }
      st = pass(st)
    }
    expect(st.phase).toBe('ended')
    expect([...new Set(ages)]).toEqual([1, 2, 3])
    expect(new Set(Object.values(turns)).size).toBe(1)
    expect(st.log.length).toBeGreaterThan(0)
  })

  it('two Attacks reach each foe only once a turn', () => {
    const st = rich(game(3))
    const pid = st.turn!.pid
    const foes = st.seatOrder.filter(id => id !== pid)
    expect(agesAim(st, pid, foes)).toEqual(foes)
    expect(agesAim(st, pid, foes)).toEqual([])
  })

  it('survives Firebase: the structure and the later Ages', () => {
    let st = rich(game(4))
    st = buyCard(st, st.turn!.pid, { from: 'lineUp', inst: bottom(st)[0].card })!
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect(back.wlPyr).toEqual(st.wlPyr)
    expect(back.wlAgeNext).toEqual(st.wlAgeNext)
    expect(back.lineUp).toEqual(st.lineUp)
    expect(back.wlAges).toBe(true)
    expect(Object.keys(dcPatch(st, back))).toEqual([])
  })
})

describe('Lantern Ages: the bots', () => {
  it('no Champion in the lobby; a Champion seat plays as Master', () => {
    expect(levelsFor('wol', true)).not.toContain('champion')
    const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
    lobby.players.p1 = buildDcBot('p1', 'Bot', 'champion', 1)
    lobby.seatOrder.push('p1')
    let st = startDc(setDcBaseOptions(lobby, { wol: true, ages: true }) as DcState, 5) as DcState
    for (let g = 0; g < 200 && st.phase === 'playing' && !(st.turn?.pid === 'p1' && !st.pending); g++) {
      const step = botStep(st, 'p1') ?? null
      if (step) { st = step.next; continue }
      st = st.pending ? answerNext(st, pr => pr.kind === 'option' ? { cards: [], option: pr.options![0].id } : { cards: pr.cards.slice(0, pr.min) })! : pass(st)
    }
    expect(botStep(st, 'p1')).not.toBeNull()
  })

  it('salvages to reach the Super-Villain', () => {
    const st = rich(game(3), 5)
    expect(agesBotSalvage(st, st.turn!.pid, 7)).toMatch(/^salvage:/)
    expect(agesBotSalvage(st, st.turn!.pid, 5)).toBeNull()
  })

  it('whole games finish: random and greedy, 2 to 5 players', () => {
    for (const bot of [RANDOM, GREEDY]) for (const players of [2, 3, 4, 5]) for (let g = 0; g < 10; g++) {
      const r = runGame({ set: 'wolAges', players, seed: 41, game: g, bots: [bot], roundTripEvery: 7 })
      expect(r.issues.map(i => `${i.kind}: ${i.message}`)).toEqual([])
      expect(r.winners.length).toBeGreaterThan(0)
    }
  }, 240_000)

  it('whole games finish with the Expert', () => {
    for (const players of [2, 5]) {
      const r = runGame({ set: 'wolAges', players, seed: 9, game: 0, bots: [botFor('expert', 'wol')], roundTripEvery: 0 })
      expect(r.issues.map(i => `${i.kind}: ${i.message}`)).toEqual([])
      expect(r.winners.length).toBeGreaterThan(0)
    }
  }, 240_000)
})
