// DC Deck-Building Game: the base set's cards as Blackest Night games play them (data/dcBnRevised.ts says what they
// say; docs/games/dc-blackest-night.md, "The base set, revised"). base.ts asks here first in a Blackest Night game;
// a step this module doesn't take is the printed card's. A revised card's later steps reuse the printed card's where
// they're the same (Bat-Signal's toHand, Cheetah's gain, Heat Vision's destroy).
import type { DcAnswer, DcCont, DcState } from '../../types/dc'
import { dcCard } from '../../data/dcCards'
import { revisedIn } from '../../data/dcBnRevised'
import {
  P, ask, attack, baseId, cardOf, dataList, destroy, discardCard, draw, foesOf, isType, log, picked, playBorrowed, rand, remove,
  revealHands, show, topOfDeck, turnOf,
} from './core'
import type { DcBuy } from './core'
import { bnBump, bnMem, threshold } from './bn'
/** How many cards played this turn, before the one resolving, pass `pred` (the one resolving is in the list once). */
function already(st: DcState, self: string, pred: (id: string) => boolean): string[] {
  const ids = [...turnOf(st).playedIds]
  const i = ids.lastIndexOf(self)
  if (i >= 0) ids.splice(i, 1)
  return ids.filter(pred)
}
const ofType = (type: Parameters<typeof isType>[1]) => (id: string) => dcCard(id).type === type

/** A random card from pid's hand, discarded (Bane, Darkseid's and Sinestro's First Appearances). */
function discardRandom(st: DcState, pid: string, n: number) {
  for (let i = 0; i < n; i++) {
    const hand = P(st, pid).hand
    if (!hand.length) return
    discardCard(st, pid, hand[Math.floor(rand(st) * hand.length)])
  }
}

/** A step of a revised card; false when it's the printed card's (or not a Blackest Night game). */
export function revisedStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>): boolean {
  if (!revisedIn(st)) return false
  const key = `${cont.card}/${cont.step}`
  const by = cont.by
  const p = by ? st.players[by] : undefined
  const t = st.turn
  const inst = cont.data?.inst as string | undefined
  const power = (n: number) => { if (t && n) t.power += n }
  const hits = dataList(cont, 'hits')
  const playing = cont.step === 'play' && !!t && !!p

  switch (key) {
    // ── Heroes ──
    case 'catwoman/play':
      if (!playing) return false
      power(2 + (already(st, 'catwoman', ofType('hero')).length ? 1 : 0))
      return true
    case 'blueBeetle/play':
      if (!playing) return false
      power(3)
      if (already(st, 'blueBeetle', ofType('hero')).length) draw(st, by, 1, inst)
      return true
    case 'jonnJonnz/play': {
      if (!playing) return false
      power(1)
      const top = st.superVillains[0]
      if (already(st, 'jonnJonnz', ofType('hero')).length >= 2 && top && st.svFaceUp) playBorrowed(st, by, top)
      return true
    }
    case 'fastestManAlive/play':
      if (!playing) return false
      draw(st, by, already(st, 'fastestManAlive', () => true).length >= 3 ? 3 : 2, inst)
      return true
    // the speed lane (#273)
    case 'kidFlash/play':
      if (!playing) return false
      draw(st, by, 1, inst)
      if (already(st, 'kidFlash', () => true).length >= 2) power(1)
      return true
    case 'mera/play':
      if (!playing) return false
      power(!p!.discard.length ? 4 : threshold(st, by) ? 3 : 2)
      return true
    case 'supergirl/play': {
      if (!playing) return false
      power(1)
      const k = st.kicks.pop()
      if (k) { p!.hand.push(k); log(st, 'gain', by, k, undefined, { from: 'kick' }) }
      return true
    }
    case 'zatannaZatara/play':
      if (!playing) return false
      power(2)
      ask(st, 'zatannaZatara', by, { [by]: {
        kind: 'choose', min: 0, max: 2, cards: [...p!.discard], verb: 'TOP',
        text: 'Zatanna Zatara: you may put up to two cards from your discard pile on top of your deck. The first you pick ends up on top.',
      } }, { card: 'zatannaZatara', step: 'top', by })
      return true
    case 'zatannaZatara/top': {
      const cs = picked(cont, answers, by).filter(c => p?.discard.includes(c))
      for (const c of cs) remove(p!.discard, c)
      p?.deck.unshift(...cs)
      for (const c of cs) log(st, 'topdeck', by, c, undefined, { from: 'discard' })
      return true
    }

    // ── Villains ──
    case 'bane/hit':
      for (const f of hits) discardRandom(st, f, 1)
      return true
    case 'cheetah/play':
      if (!playing) return false
      ask(st, 'cheetah', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: st.lineUp.filter(c => c && (cardOf(c).cost <= 3 || (isType(c, 'villain') && cardOf(c).cost <= 5))),
        text: 'Cheetah: gain a card with cost 3 or less, or a Villain with cost 5 or less, from the Line-Up.',
      } }, { card: 'cheetah', step: 'gain', by })
      return true
    case 'doomsday/play':
      if (!playing) return false
      power(3)
      return true
    case 'gorillaGrodd/play':
      if (!playing) return false
      power(2 + Math.min(3, already(st, 'gorillaGrodd', ofType('villain')).length))
      return true
    case 'harleyQuinn/play':
      if (!playing) return false
      power(1 + (already(st, 'harleyQuinn', ofType('villain')).length ? 2 : 0))
      attack(st, by, 'harleyQuinn', foesOf(st, by), 'hit')
      return true
    case 'poisonIvy/play':
      if (!playing) return false
      power(1 + (p!.locations.length ? 2 : 0))
      attack(st, by, 'poisonIvy', foesOf(st, by), 'hit')
      return true
    case 'solomonGrundy/play':
      if (!playing) return false
      power(3 + (threshold(st, by) ? 2 : 0))
      return true

    // ── Super Powers ──
    case 'superSpeed/play':
      if (!playing) return false
      draw(st, by, 1, inst)
      power(1)
      return true
    case 'heatVision/play':
      if (!playing) return false
      power(3 + (new Set(already(st, 'heatVision', id => ofType('superPower')(id) && id !== 'heatVision')).size >= 2 ? 2 : 0))
      ask(st, 'heatVision', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: [...p!.hand, ...p!.discard],
        text: 'Heat Vision: you may destroy a card in your hand or discard pile.',
      } }, { card: 'heatVision', step: 'destroy', by })
      return true
    case 'superStrength/play':
      if (!playing) return false
      power(3 + (already(st, 'superStrength', ofType('superPower')).length ? 3 : 0))
      return true
    case 'xRayVision/play': {
      if (!playing) return false
      const shown: string[] = []
      for (const f of [by, ...foesOf(st, by)]) {
        const top = topOfDeck(st, f)
        if (top) show(st, f, top, 'xRayVision')
        if (top && !isType(top, 'location')) shown.push(top)
      }
      ask(st, 'xRayVision', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: shown,
        text: 'X-Ray Vision: you may play one of the revealed cards this turn (yours or a foe\'s); it goes back on top of its owner\'s deck.',
      } }, { card: 'xRayVision', step: 'play2', by })
      return true
    }

    // ── Equipment ──
    case 'batSignal/play':
      if (!playing) return false
      power(2)
      ask(st, 'batSignal', by, { [by]: {
        kind: 'choose', min: 1, max: 1, cards: p!.discard.filter(c => isType(c, 'hero')),
        text: 'The Bat-Signal: put a Hero from your discard pile into your hand.',
      } }, { card: 'batSignal', step: 'toHand', by })
      return true
    case 'capeAndCowl/play':
      if (!playing) return false
      power(2)
      if (already(st, 'capeAndCowl', ofType('equipment')).length) draw(st, by, 1, inst)
      return true
    case 'lassoOfTruth/play':
      if (!playing) return false
      power(1)
      bnBump(st, 'lasso')
      return true
    case 'powerRing/play': {
      if (!playing) return false
      const names = new Set(already(st, 'powerRing', id => id !== 'powerRing' && dcCard(id).cost >= 1))
      power(2 + (names.size >= 2 ? 2 : 0))
      return true
    }

    // ── First Appearances: no choosing what you lose ──
    case 'darkseid/fa':
      for (const f of hits) {
        const v = P(st, f).hand.find(c => isType(c, 'villain'))
        if (v) show(st, f, v, 'darkseid', 'A Villain: no discard', 'hand')
        else discardRandom(st, f, 2)
      }
      return true
    case 'sinestro/fa':
      revealHands(st, hits, 'sinestro', c => (isType(c, 'hero') ? 'Hero' : undefined))
      for (const f of hits) discardRandom(st, f, P(st, f).hand.filter(c => isType(c, 'hero')).length)
      return true
    case 'blackManta/fa':
      for (const f of hits) {
        const top = topOfDeck(st, f)
        if (!top) continue
        const lost = cardOf(top).cost >= 1
        show(st, f, top, 'blackManta', lost ? 'Discarded · destroyed' : 'Discarded')
        discardCard(st, f, top, 'deck')
        if (lost && remove(P(st, f).discard, top)) destroy(st, f, top, 'discard')
      }
      return true
  }
  return false
}

/** A card was played (base.ts's play, after it's noted): the revised Locations' third of a kind, +2 Power. */
export function revisedPlayed(st: DcState, pid: string, inst: string) {
  if (!revisedIn(st)) return
  const t = turnOf(st)
  const c = cardOf(inst)
  const wants: Record<string, (id: string) => boolean> = {
    arkhamAsylum: ofType('villain'), batcave: ofType('equipment'), fortressOfSolitude: ofType('superPower'), watchtower: ofType('hero'),
    titansTower: id => dcCard(id).cost === 2 || dcCard(id).cost === 3,
  }
  for (const loc of P(st, pid).locations) {
    const want = wants[baseId(loc)]
    if (loc === inst || !want || !want(c.id)) continue
    if (t.playedIds.filter(want).length === 3) { t.power += 2; log(st, 'ongoing', pid, loc) }
  }
}

/** What a buy costs in a Blackest Night game: Lasso of Truth takes 1 off each Villain in the Line-Up. Null: as printed. */
export function revisedPrice(st: DcState, b: DcBuy): number | null {
  if (!revisedIn(st) || b.from !== 'lineUp' || !b.inst || !st.lineUp.includes(b.inst) || !isType(b.inst, 'villain')) return null
  return Math.max(0, cardOf(b.inst).cost - bnMem(st, 'lasso'))
}
