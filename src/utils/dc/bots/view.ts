// What a policy may see (#113): its own hand and the public zones, never another hand, a deck's order or the main deck.
import type { DcState } from '../../../types/dc'
import { knownTopOf, ownedCards, scoresOf } from '../core'
import { wolMillCount } from '../wol'
import type { View, BotSet } from './types'
import { wlbOn } from '../wolPatch'
import { wlbTarget } from './wlb'

export function viewOf(st: DcState, pid: string, set: BotSet): View {
  const p = st.players[pid]
  let scores: Map<string, number> | null = null
  // War of Light Balanced: Will, the commander called, the one built toward
  let target: string | undefined | null = null
  const wlb = wlbOn(st) ? { will: p.wlbWill ?? 0, cmd: p.wlbCmd ?? null, get target() { return target === null ? (target = wlbTarget(st, pid)) : target } } : undefined
  const vpOfSeat = (id: string) => (scores ??= new Map(scoresOf(st).map(s => [s.pid, s.vp]))).get(id) ?? 0
  return {
    me: pid,
    set,
    hand: p.hand,
    owned: [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(st.turn?.pid === pid ? st.turn.played : [])],
    myDeckSize: p.deck.length,
    deckTop: knownTopOf(st, pid),
    mill: st.wol && st.turn?.pid === pid ? wolMillCount(st) : 0,
    crypt: p.crypt ?? [],
    played: st.turn?.pid === pid ? st.turn.played : [],
    discard: p.discard,
    locations: p.locations,
    trophies: wlbOn(st) ? p.wlTrophies ?? [] : [],
    power: st.turn?.pid === pid ? st.turn.power : 0,
    myTurn: st.turn?.pid === pid,
    lineUp: st.lineUp,
    superVillain: st.svFaceUp ? st.superVillains[0] ?? null : null,
    superVillainsLeft: st.superVillains.length,
    mainDeckSize: st.mainDeck.length,
    kicksLeft: st.kicks.length,
    players: st.seatOrder.map(id => {
      const q = st.players[id]
      let owned: string[] | null = null
      return {
        pid: id, hero: q.hero, handSize: q.hand.length, deckSize: q.deck.length, discard: q.discard, locations: q.locations, trophies: wlbOn(st) ? q.wlTrophies ?? [] : [],
        // sorted: the set of cards only, never which are in the hand or the order of the deck
        get owned() { return (owned ??= [...ownedCards(q), ...(st.turn?.pid === id ? st.turn.played : [])].sort()) },
        crypt: q.crypt ?? [],
        get vp() { return vpOfSeat(id) },
      }
    }),
    get nextOut() { const live = new Set(st.lineUp); return (st.wlOrder ?? []).filter(c => live.has(c)).slice(0, st.wlAges ? 1 : 2) },
    log: st.log,
    ...(wlb ? { wlb } : {}),
  }
}
