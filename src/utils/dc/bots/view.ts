// What a policy may see (#113): its own hand and the public zones, never another hand, a deck's order or the main deck.
import type { DcState } from '../../../types/dc'
import { knownTopOf } from '../core'
import { wolTideCount } from '../wol'
import type { View, BotSet } from './types'

export function viewOf(st: DcState, pid: string, set: BotSet): View {
  const p = st.players[pid]
  return {
    me: pid,
    set,
    hand: p.hand,
    owned: [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(st.turn?.pid === pid ? st.turn.played : [])],
    myDeckSize: p.deck.length,
    deckTop: knownTopOf(st, pid),
    tide: st.wol && st.turn?.pid === pid ? wolTideCount(st) : 0,
    crypt: p.crypt ?? [],
    played: st.turn?.pid === pid ? st.turn.played : [],
    discard: p.discard,
    locations: p.locations,
    power: st.turn?.pid === pid ? st.turn.power : 0,
    myTurn: st.turn?.pid === pid,
    lineUp: st.lineUp,
    superVillain: st.svFaceUp ? st.superVillains[0] ?? null : null,
    superVillainsLeft: st.superVillains.length,
    mainDeckSize: st.mainDeck.length,
    kicksLeft: st.kicks.length,
    players: st.seatOrder.map(id => {
      const q = st.players[id]
      return { pid: id, hero: q.hero, handSize: q.hand.length, deckSize: q.deck.length, discard: q.discard, locations: q.locations }
    }),
    log: st.log,
  }
}
