import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialOriginsState, buyCard, canAct, dcAbilities, dcPatch,
  endTurn, normalizeOrigins, ownedCards, playCard, priceOf, promptOf, startDc, undoTo, undoable, waitingOn,
  attachedOf, bankOf, carriedBy, orVpGroups, teamSlots,
} from '../dcLogic'
import { OR_ALL, OR_ARCHES, OR_HEROES, OR_MAIN_DECK, OR_ORIGINS, OR_STACKS, OR_SUPER_VILLAINS } from '../../data/dcOriginsCards'
import { OR_FX, OR_REWARD } from '../../data/dcOriginsFx'
import { orVp } from './origins'

const NAMES = ['Ann', 'Ben', 'Cat', 'Dev', 'Eve']

function lobby(n: number): DcState {
  const st = buildInitialOriginsState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, NAMES[i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return st
}

/** A started game, the hero draft answered with the first hero left. */
function started(n: number, seed = 7): DcState {
  let st = startDc(lobby(n), seed) as DcState
  for (let guard = 0; waitingOn(st).length && !st.turn && guard < 20; guard++) st = answerNext(st, pr => ({ cards: [], option: pr.options?.[0]?.id }))!
  return st
}

/** p0's turn, nothing played, with this hand (pulled from wherever the deal put each card) and Power. */
function table(n: number, hand: string[], power = 0): DcState {
  const st = started(n)
  st.turn!.pid = 'p0'
  st.queue = []
  delete st.pending
  const pull = (list: string[]) => list.filter(c => !hand.includes(c))
  st.mainDeck = pull(st.mainDeck)
  st.lineUp = st.lineUp.map(c => (hand.includes(c) ? '' : c))
  for (const id of st.seatOrder) { const q = st.players[id]; q.hand = pull(q.hand); q.deck = pull(q.deck); q.discard = pull(q.discard) }
  // the hand dealt goes under the deck, so p0 still owns a full deck (the 10-card floor)
  st.players.p0.deck.push(...st.players.p0.hand)
  st.players.p0.hand = [...hand]
  st.turn!.power = power
  // no hero: the unit tests check the cards alone
  for (const id of st.seatOrder) st.players[id].hero = ''
  return st
}

const play = (st: DcState, inst: string) => { const s = playCard(st, 'p0', inst); if (!s) throw new Error('refused: ' + inst); return s }
const answer = (st: DcState, a: DcAnswer) => { const s = answerDc(st, 'p0', a); if (!s) throw new Error('answer refused: ' + JSON.stringify(promptOf(st, 'p0')?.prompt)); return s }
const option = (st: DcState, id: string) => answer(st, { cards: [], option: id })

function allCards(st: DcState): string[] {
  const out = [...st.mainDeck, ...st.lineUp.filter(Boolean), ...st.kicks, ...st.weaknesses, ...st.superVillains, ...st.destroyed,
    ...Object.values(st.stacks ?? {}).flat(), ...Object.values(st.originPiles ?? {}).flat()]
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

describe('DC Origins: the set', () => {
  it('has a 180-card main deck: 25 for each lane, 10 for each hybrid, 20 for any deck', () => {
    expect(OR_MAIN_DECK.reduce((n, c) => n + c.copies, 0)).toBe(180)
    const by = (a: string) => OR_MAIN_DECK.filter(c => c.or.arch === a).reduce((n, c) => n + c.copies, 0)
    for (const a of OR_ARCHES.slice(0, 4)) expect(by(a)).toBe(25)
    for (const a of OR_ARCHES.slice(4)) expect(by(a)).toBe(10)
    expect(by('neutral')).toBe(20)
  })

  it('gives every archetype a hero, a Location and every card a script', () => {
    for (const a of OR_ARCHES) {
      expect(OR_HEROES.filter(h => h.arch === a)).toHaveLength(1)
      expect(OR_MAIN_DECK.filter(c => c.or.arch === a && c.type === 'location')).toHaveLength(1)
    }
    for (const c of [...OR_MAIN_DECK, ...OR_ORIGINS, ...OR_STACKS]) expect(OR_FX[c.id], c.id).toBeDefined()
    for (const c of OR_SUPER_VILLAINS) expect(OR_REWARD[c.id], c.id).toBeDefined()
    expect(new Set(OR_ALL.map(c => c.id)).size).toBe(OR_ALL.length)
  })

  it('keeps the free part small: no card but a finisher makes more than +2 Power with no condition', () => {
    for (const c of OR_MAIN_DECK) {
      const free = (OR_FX[c.id].fx ?? []).filter(f => f.op === 'power').reduce((n, f) => n + (f as { n: number }).n, 0)
      expect(free, c.id).toBeLessThanOrEqual(2)
    }
  })
})

describe('DC Origins: the deal', () => {
  it('deals 6 Punch, 2 Vulnerability and 2 Unknown Origins, drafts heroes, and starts a turn', () => {
    const st = started(3)
    expect(st.turn).toBeDefined()
    for (const id of st.seatOrder) {
      const p = st.players[id]
      expect(p.hero).toMatch(/^or/)
      const cards = [...p.deck, ...p.hand]
      expect(cards.filter(c => c.startsWith('orUnknownOrigin#'))).toHaveLength(2)
      expect(cards).toHaveLength(10)
    }
    expect(st.lineUp.filter(Boolean)).toHaveLength(5)
    expect(st.superVillains[0]).toBe('orRasAlGhul#0')
    expect(Object.keys(st.stacks!)).toHaveLength(3)
  })

  it('survives Firebase: normalizing brings back every empty list and map', () => {
    const st = started(2)
    const raw = JSON.parse(JSON.stringify(st))
    for (const id of st.seatOrder) { delete raw.players[id].team; delete raw.players[id].holds; delete raw.players[id].under }
    const back = normalizeOrigins(raw)
    expect(back.set).toBe('origins')
    expect(back.gameType).toBe('dcOrigins')
    expect(back.players.p0.team).toEqual([])
    expect(back.players.p0.holds).toEqual({})
  })
})

describe('DC Origins: the engines', () => {
  it('an Ally joins the Team, stays there through the clean-up, and its ability works', () => {
    let st = table(2, ['orCatwoman#0', 'orKidFlash#0'])
    st = play(st, 'orCatwoman#0')
    expect(st.turn!.power).toBe(2)
    st = option(st, 'join')
    expect(st.players.p0.team).toEqual(['orCatwoman#0'])
    st = play(st, 'orKidFlash#0')
    st = option(st, 'join')
    // Catwoman: another Ally joined
    expect(st.turn!.power).toBe(3)
    st = endTurn(st, 'p0')!
    expect(st.players.p0.team).toEqual(['orCatwoman#0', 'orKidFlash#0'])
    expect(st.players.p0.locations).toContain('orCatwoman#0')
  })

  it('a full Team makes room after joining', () => {
    let st = table(2, ['orCatwoman#0', 'orCatwoman#1', 'orKidFlash#0', 'orKidFlash#1'])
    for (const c of ['orCatwoman#0', 'orCatwoman#1', 'orKidFlash#0']) { st = play(st, c); st = option(st, 'join') }
    expect(teamSlots(st, 'p0')).toBe(3)
    st = play(st, 'orKidFlash#1')
    st = option(st, 'join')
    const pr = promptOf(st, 'p0')!.prompt
    expect(pr.cards).toHaveLength(4)
    st = answer(st, { cards: ['orCatwoman#0'] })
    expect(st.players.p0.team).toHaveLength(3)
    expect(st.players.p0.discard).toContain('orCatwoman#0')
  })

  it('Equipment attaches to the Super Hero and pays at the start of each turn', () => {
    let st = table(2, ['orBatarang#0'])
    st = play(st, 'orBatarang#0')
    st = option(st, 'attach:hero')
    expect(attachedOf(st.players.p0)).toEqual(['orBatarang#0'])
    expect(carriedBy(st.players.p0, 'hero')).toEqual(['orBatarang#0'])
    // to p0's next turn
    st = endTurn(st, 'p0')!
    for (let g = 0; st.turn?.pid !== 'p0' && g < 10; g++) st = endTurn(st, st.turn!.pid) ?? answerNext(st, pr => ({ cards: pr.cards.slice(0, pr.min), option: pr.options?.[0]?.id }))!
    expect(st.turn!.power).toBe(1)
  })

  it('Charge stays between turns, Charged works at 3, and spending it pays', () => {
    let st = table(2, ['orSolarEnergy#0', 'orFlight#0', 'orFreezeBreath#0', 'orSuperStrength#0'])
    st = play(st, 'orSolarEnergy#0')
    st = play(st, 'orFlight#0')
    expect(bankOf(st.players.p0)).toBe(3)
    st = play(st, 'orFreezeBreath#0')
    // Charged: +3
    expect(st.turn!.power).toBe(1 + 3)
    st = play(st, 'orSuperStrength#0')
    st = option(st, '3')
    expect(bankOf(st.players.p0)).toBe(1)
    expect(st.turn!.power).toBe(4 + 2 + 6)
  })

  it('Corrupt takes a Weakness for the bonus; Lobo destroys Weaknesses for Power', () => {
    let st = table(2, ['orHarleyQuinn#0', 'orLobo#0'])
    st = play(st, 'orHarleyQuinn#0')
    st = option(st, 'yes')
    expect(st.turn!.power).toBe(3)
    expect(st.players.p0.discard.filter(c => c.startsWith('weakness'))).toHaveLength(1)
    st = play(st, 'orLobo#0')
    st = answer(st, { cards: st.players.p0.discard.filter(c => c.startsWith('weakness')) })
    expect(st.turn!.power).toBe(6)
  })

  it('Unknown Origin: +1 Power, or pay 3 to take an Origin into your hand', () => {
    let st = table(2, ['orUnknownOrigin#0'], 3)
    st = play(st, 'orUnknownOrigin#0')
    st = option(st, 'transform')
    st = option(st, 'orBirthright')
    expect(st.turn!.power).toBe(0)
    expect(st.players.p0.hand.some(c => c.startsWith('orBirthright#'))).toBe(true)
    expect(st.turn!.played).not.toContain('orUnknownOrigin#0')
    const without = play(table(2, ['orUnknownOrigin#0']), 'orUnknownOrigin#0')
    expect(without.turn!.power).toBe(1)
  })

  it('an Ally ability from the table works once a turn', () => {
    let st = table(2, ['orBeastBoy#0', 'punch#0'])
    st = play(st, 'orBeastBoy#0')
    st = option(st, 'join')
    const ab = dcAbilities(st, 'p0').find(a => a.key.startsWith('act:orBeastBoy'))!
    expect(ab.ready).toBe(true)
    // one card in hand: the discard is obvious and asked of no one
    st = activateDcAbility(st, 'p0', ab.key)!
    expect(st.players.p0.hand).toHaveLength(0)
    expect(st.turn!.power).toBe(1 + 2)
    expect(dcAbilities(st, 'p0').find(a => a.key === ab.key)!.ready).toBe(false)
  })
})

describe('DC Origins: whole games', () => {
  it('random games always end, no card is lost or copied, and the count adds up', () => {
    const cardCount = (n: number) => 180 + 8 + 24 + 20 + 8 + 8 * n + 10 * n
    for (let g = 0; g < 24; g++) {
      const r = lcg(g + 501)
      const n = 2 + (g % 4)
      let st = startDc(lobby(n), g * 7919 + 11) as DcState
      let moves = 0
      const stack: DcState[] = []
      while (st.phase === 'playing') {
        if (++moves > 9000) throw new Error(`game ${g} did not end`)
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
          if (roll > 0.93 && stack.length && !st.pending) next = undoTo(stack.pop()!, st, pid)
          else if (abilities.length && roll < 0.15) next = activateDcAbility(st, pid, abilities[Math.floor(r() * abilities.length)].key)
          else if (p.hand.length && roll < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
          else if (roll < 0.97) {
            const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
            const affordable = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
            if (affordable.length) next = buyCard(st, pid, affordable[Math.floor(r() * affordable.length)])
          }
          const after = next ?? endTurn(st, pid) ?? st
          if (next && after.turn?.pid === pid && !(roll > 0.93) && undoable(st, after, pid)) stack.push(st)
          else if (!(next && roll > 0.93)) stack.length = 0
          st = after
        }
        const all = allCards(st)
        if (new Set(all).size !== all.length) throw new Error(`game ${g}: a card is in two places (move ${moves})`)
        if (all.length !== cardCount(n)) throw new Error(`game ${g}: ${all.length} cards, expected ${cardCount(n)} (move ${moves})`)
        // through Firebase now and then: the patch and the normaliser keep the state whole
        if (moves % 97 === 0) {
          const back = normalizeOrigins(JSON.parse(JSON.stringify(st)))
          expect(dcPatch(st, back)).toEqual({})
        }
      }
      expect(st.winners!.length).toBeGreaterThan(0)
      expect(st.scores).toHaveLength(n)
      for (const id of st.seatOrder) {
        const p = st.players[id]
        expect(orVpGroups(p).reduce((m, x) => m + x.vp, 0)).toBe(orVp(p))
      }
    }
  }, 240_000)
})
