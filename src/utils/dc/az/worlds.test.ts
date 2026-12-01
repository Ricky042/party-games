// The search's worlds (docs/az.md, S4): nothing a seat can't know reaches the world it searches, the card lists a step
// carries and the queues included (a foe's surveil holds the top of its deck in its step's data).
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../../types/dc'
import { cardOf, knownTopOf } from '../core'
import { pointsOf, rehide, stringsOf } from './testkit'
import type { Point } from './walker'
import { worldFor } from './worlds'

/** The cards `pid` can't place: the foes' hands and decks, its own deck under the top it knows, the main deck. */
function hiddenFrom(st: DcState, pid: string): Set<string> {
  const out = new Set<string>(st.mainDeck)
  for (const id of st.seatOrder) {
    const p = st.players[id]
    if (id === pid) p.deck.slice(knownTopOf(st, pid).length).forEach(c => out.add(c))
    else [...p.hand, ...p.deck].forEach(c => out.add(c))
  }
  return out
}

/** Whether a step's data or a queue (outside `pid`'s own prompts) names a card `pid` can't place. */
function carriesHidden(st: DcState, pid: string): boolean {
  const hidden = hiddenFrom(st, pid)
  const where: unknown[] = [st.queue, st.bg?.queue]
  for (const q of [st.pending, st.bg?.pending]) if (q && !q.prompts[pid]) where.push(q.cont.data)
  return [...stringsOf(where)].some(c => hidden.has(c))
}

const points: Point[] = [3, 4, 5].flatMap(n => [0, 1].flatMap(g => pointsOf(n, g, 4242)))

describe('az worlds', () => {
  it("renames the card lists in another seat's step data and the queues", () => {
    const found = points.filter(pt => carriesHidden(pt.st, pt.pid))
    expect(found.length).toBeGreaterThan(0)
    for (const pt of found.slice(0, 40)) {
      for (const seed of [1, 2]) {
        const other = rehide(pt.st, pt.pid, seed)
        for (let d = 0; d < 2; d++) expect(JSON.stringify(worldFor(other, pt.pid, d))).toBe(JSON.stringify(worldFor(pt.st, pt.pid, d)))
      }
    }
  })

  it("lists a foe's prompt by its rule from the world's own hand (Krona: the highest cost)", () => {
    const high = (h: readonly string[]) => { const m = Math.max(...h.map(c => cardOf(c).cost)); return h.filter(c => cardOf(c).cost === m) }
    let checked = 0
    for (const pt of points.filter((_, i) => i % 41 === 0)) {
      const foe = pt.st.seatOrder.find(id => id !== pt.pid && new Set(pt.st.players[id].hand.map(c => cardOf(c).cost)).size > 1)
      if (!foe) continue
      const st = structuredClone(pt.st)
      st.pending = {
        id: 3, prompts: { [foe]: { kind: 'choose', cardId: 'wlSvKrona', by: '', text: '', cards: high(st.players[foe].hand), min: 1, max: 1, verb: 'DESTROY' } },
        answers: {}, cont: { card: '_wl', step: 'foe', by: '', data: { sub: 'highest', hits: [foe], foe: [] } },
      }
      for (let d = 0; d < 4; d++) {
        const w = worldFor(st, pt.pid, d)
        expect(w.pending!.prompts[foe].cards).toEqual(high(w.players[foe].hand))
        checked++
      }
    }
    expect(checked).toBeGreaterThan(40)
  })

  it('keeps the answers the seat asked for and was shown, their cards where they were', () => {
    let checked = 0
    for (const pt of points.filter((_, i) => i % 41 === 0)) {
      const foe = pt.st.seatOrder.find(id => id !== pt.pid && pt.st.players[id].hand.length >= 2)
      if (!foe) continue
      const room = (by: string) => {
        const st = structuredClone(pt.st)
        const hand = st.players[foe].hand
        st.pending = {
          id: 4, prompts: { [foe]: { kind: 'choose', cardId: 'punch', by, text: '', cards: [...hand], min: 1, max: 1, verb: 'DISCARD' } },
          answers: { [foe]: { cards: [hand[1]] } }, cont: { card: '_wl', step: 'foe', by, data: {} },
        }
        return st
      }
      const st = room(pt.pid)
      const c = st.players[foe].hand[1]
      const pool = (s: DcState) => [...s.players[foe].hand, ...s.players[foe].deck].sort()
      for (let d = 0; d < 3; d++) {
        const w = worldFor(st, pt.pid, d)
        expect(w.pending!.answers[foe]).toEqual({ cards: [c] })
        expect(w.players[foe].hand[1]).toBe(c)
        expect(w.pending!.prompts[foe].cards).toEqual(w.players[foe].hand)
        expect(pool(w)).toEqual(pool(st))
        // and the same world for any other deal of what it can't see
        expect(JSON.stringify(worldFor(rehide(st, pt.pid, 3), pt.pid, d))).toBe(JSON.stringify(w))
        checked++
      }
      // asked by someone else: taken back, decided again in the world
      const other = pt.st.seatOrder.find(id => id !== pt.pid && id !== foe)
      if (other) expect(worldFor(room(other), pt.pid, 0).pending!.answers[foe]).toBeUndefined()
    }
    expect(checked).toBeGreaterThan(30)
  })

  it('is the same world for any deal of what the seat cannot know', () => {
    for (const pt of points.filter((_, i) => i % 97 === 0)) {
      const other = rehide(pt.st, pt.pid, 5)
      expect(JSON.stringify(worldFor(other, pt.pid, 0))).toBe(JSON.stringify(worldFor(pt.st, pt.pid, 0)))
    }
  })
})
