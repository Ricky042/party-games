// DC Deck-Building Game: the base set's cards as Blackest Night games play them (data/dcBnRevised.ts says what they
// say; docs/games/dc-blackest-night.md, "The base set, revised"). base.ts asks here first in a Blackest Night game;
// a step this module doesn't take is the printed card's. A revised card's later steps reuse the printed card's where
// they're the same (Bat-Signal's toHand, Cheetah's gain, Heat Vision's destroy).
import type { DcAnswer, DcCont, DcState } from '../../types/dc'
import { dcCard } from '../../data/dcCards'
import { revisedIn } from '../../data/dcBnRevised'
import {
  P, ask, attack, baseId, cardOf, dataList, destroy, discardCard, draw, foesOf, gain, gainWeakness, isType, log, optionOf, picked, playBorrowed,
  rand, remove, revealHands, show, takeFromLineUp, takeFromPlayer, topOfDeck, turnOf,
} from './core'
import type { DcBuy } from './core'
import { bnBump, bnFromPile, bnMem, bnPlayTop, bnSurveil, hasMadness, threshold } from './bn'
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

    // ── #279: the rest of the base set, each card in one of the set's decks ──
    // the Arkham inmates: Madness
    case 'harleyQuinn/madness':
      ask(st, 'harleyQuinn', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: st.lineUp.filter(c => c && isType(c, 'villain') && cardOf(c).cost <= 4),
        text: 'Harley Quinn (Madness): gain a Villain costing 4 or less from the Line-Up.', verb: 'GAIN',
      } }, { card: 'harleyQuinn', step: 'gained', by })
      return true
    case 'harleyQuinn/gained':
    case 'darkKnight/gained': {
      for (const c of picked(cont, answers, by)) {
        const slot = takeFromLineUp(st, c)
        if (slot < 0) continue
        gain(st, by, c, 'gain', { from: 'lineUp', slot })
        // Dark Knight after another Equipment: the card goes to the hand
        if (cont.card === 'darkKnight' && cont.data?.toHand && p && remove(p.discard, c)) p.hand.push(c)
      }
      return true
    }
    case 'scarecrow/madness':
      power(2)
      for (const f of foesOf(st, by)) gainWeakness(st, f)
      return true
    case 'riddler/madness': {
      const top = st.mainDeck.shift()
      if (top) gain(st, by, top, 'gain', { from: 'mainDeck' })
      return true
    }
    case 'penguin/play':
      if (!playing) return false
      draw(st, by, 2, inst)
      ask(st, 'penguin', by, { [by]: { kind: 'choose', min: 2, max: 2, cards: [...p!.hand], text: 'The Penguin: discard two cards. +1 Power for each with Madness.', verb: 'DISCARD' } },
        { card: 'penguin', step: 'discard', by })
      return true
    case 'penguin/discard':
      for (const c of picked(cont, answers, by)) if (p?.hand.includes(c)) { if (hasMadness(st, c)) power(1); discardCard(st, by, c) }
      return true
    case 'twoFace/play':
      if (!playing || !bnMem(st, 'surv')) return false
      power(1)
      draw(st, by, 1, inst)
      return true
    case 'clayface/play':
      if (!playing) return false
      ask(st, 'clayface', by, { [by]: { kind: 'choose', min: 0, max: 1, cards: p!.discard.filter(c => cardOf(c).cost <= 5),
        text: 'Clayface: play a card costing 5 or less from your discard pile. Then it\'s destroyed.', verb: 'PLAY' } }, { card: 'clayface', step: 'replay', by })
      return true
    case 'clayface/replay': {
      const c = picked(cont, answers, by)[0]
      if (c) st.queue.unshift(...bnFromPile(st, by, c, 'destroy'))
      return true
    }
    case 'lobo/play':
      if (!playing) return false
      power(3)
      ask(st, 'lobo', by, { [by]: { kind: 'choose', min: 0, max: 2, cards: [...p!.hand, ...p!.discard],
        text: 'Lobo: you may destroy up to two cards in your hand and/or discard pile, +1 Power for each.', verb: 'DESTROY' } }, { card: 'lobo', step: 'destroyed', by })
      return true
    case 'lobo/destroyed':
      for (const c of picked(cont, answers, by)) { const from = p ? takeFromPlayer(p, c) : undefined; if (from) { destroy(st, by, c, from); power(1) } }
      return true
    // ── the rest, by deck ──
    case 'darkKnight/play':
      if (!playing) return false
      power(2)
      ask(st, 'darkKnight', by, { [by]: { kind: 'choose', min: 0, max: 1, cards: st.lineUp.filter(c => c && isType(c, 'equipment')),
        text: 'Dark Knight: gain an Equipment from the Line-Up.', verb: 'GAIN' } },
      { card: 'darkKnight', step: 'gained', by, data: already(st, 'darkKnight', ofType('equipment')).length ? { toHand: true } : {} })
      return true
    case 'emeraldKnight/play':
      if (!playing) return false
      bnSurveil(st, by, 3, inst ?? 'emeraldKnight', { card: 'emeraldKnight', step: 'binned', by })
      return true
    case 'emeraldKnight/binned':
      ask(st, 'emeraldKnight', by, { [by]: { kind: 'choose', min: 0, max: 1, cards: dataList(cont, 'cards').filter(c => p?.discard.includes(c) && !isType(c, 'location')),
        text: 'Emerald Knight: you may play one of the cards you surveilled into your discard pile. Then it\'s destroyed.', verb: 'PLAY' } }, { card: 'emeraldKnight', step: 'replay', by })
      return true
    case 'emeraldKnight/replay': {
      const c = picked(cont, answers, by)[0]
      if (c) st.queue.unshift(...bnFromPile(st, by, c, 'destroy'))
      return true
    }
    case 'kingOfAtlantis/chosen': {
      const c = picked(cont, answers, by)[0]
      if (c && p && remove(p.discard, c)) { destroy(st, by, c, 'discard'); power(3); draw(st, by, 1, 'kingOfAtlantis') } else power(1)
      return true
    }
    case 'bane/play':
      if (!playing) return false
      power(2 + (bnMem(st, 'dHand') ? 2 : 0))
      attack(st, by, 'bane', foesOf(st, by), 'hit')
      return true
    case 'poisonIvy/play':
      if (!playing) return false
      bnSurveil(st, by, 1, inst ?? 'poisonIvy', { card: 'poisonIvy', step: 'surveilled', by })
      return true
    case 'poisonIvy/surveilled':
      power(1 + (p?.locations.length ? 2 : 0))
      attack(st, by, 'poisonIvy', foesOf(st, by), 'hit')
      return true
    case 'starro/play':
      if (!playing) return false
      bnSurveil(st, by, 3, inst ?? 'starro', { card: 'starro', step: 'binned', by })
      return true
    case 'starro/binned':
      ask(st, 'starro', by, { [by]: { kind: 'choose', min: 0, max: 2, cards: dataList(cont, 'cards').filter(c => p?.discard.includes(c) && !isType(c, 'location')),
        text: 'Starro: you may play up to two of the cards you surveilled into your discard pile.', verb: 'PLAY' } }, { card: 'starro', step: 'replay', by })
      return true
    case 'starro/replay':
      st.queue.unshift(...picked(cont, answers, by).flatMap(c => bnFromPile(st, by, c, 'keep')), { k: 'attack', by, cardId: 'starro', targets: foesOf(st, by), step: 'hit2' })
      return true
    case 'starro/hit2':
      for (const f of hits) {
        const top = topOfDeck(st, f)
        if (!top) continue
        show(st, f, top, 'starro', 'Discarded')
        discardCard(st, f, top, 'deck')
      }
      return true
    case 'xRayVision/play':
      if (!playing) return false
      bnSurveil(st, by, 2, inst ?? 'xRayVision', already(st, 'xRayVision', ofType('superPower')).length ? { card: 'xRayVision', step: 'top', by } : undefined)
      return true
    case 'xRayVision/top': {
      const top = topOfDeck(st, by)
      if (!top || isType(top, 'location')) return true
      ask(st, 'xRayVision', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [top],
        text: 'X-Ray Vision: you may play the top card of your deck.', options: [{ id: 'play', label: 'Play it' }, { id: 'leave', label: 'Leave it' }] } },
      { card: 'xRayVision', step: 'played', by })
      return true
    }
    case 'xRayVision/played':
      if (optionOf(cont, answers, by) === 'play') bnPlayTop(st, by)
      return true
    case 'aquamansTrident/play':
      if (!playing) return false
      power(2)
      t!.topDeck += 1
      if (already(st, 'aquamansTrident', ofType('equipment')).length) bnSurveil(st, by, 2, inst ?? 'aquamansTrident')
      return true
    case 'greenArrowsBow/play':
      if (!playing) return false
      power(2)
      ask(st, 'greenArrowsBow', by, { [by]: { kind: 'choose', min: 0, max: 1, cards: [...p!.hand],
        text: 'Green Arrow\'s Bow: you may discard a card. If you do, Super-Villains cost you 2 less to defeat this turn.', verb: 'DISCARD' } }, { card: 'greenArrowsBow', step: 'discarded', by })
      return true
    case 'greenArrowsBow/discarded':
      for (const c of picked(cont, answers, by)) if (p?.hand.includes(c)) { discardCard(st, by, c); t!.svDiscount += 2 }
      return true
    case 'nthMetal/play': {
      if (!playing) return false
      power(1)
      const top = topOfDeck(st, by)
      if (!top) return true
      ask(st, 'nthMetal', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [top], text: 'Nth Metal: the top card of your deck. You may destroy it or discard it.',
        options: [{ id: 'leave', label: 'Leave it' }, { id: 'discard', label: 'Discard it' }, { id: 'destroy', label: 'Destroy it' }] } }, { card: 'nthMetal', step: 'chosen', by, data: { top } })
      return true
    }
    case 'nthMetal/chosen': {
      const top = cont.data?.top as string
      const o = optionOf(cont, answers, by)
      if (!p || p.deck[0] !== top) return true
      if (o === 'discard') discardCard(st, by, top, 'deck')
      else if (o === 'destroy' && remove(p.deck, top)) destroy(st, by, top, 'deck')
      return true
    }
    case 'bulletproof/play':
      if (!playing) return false
      power(2)
      if (already(st, 'bulletproof', ofType('superPower')).length && p!.discard.length) {
        ask(st, 'bulletproof', by, { [by]: { kind: 'choose', min: 0, max: 1, cards: [...p!.discard],
          text: 'Bulletproof: you may destroy a card in your discard pile.', verb: 'DESTROY' } }, { card: 'bulletproof', step: 'destroyed', by })
      }
      return true
    case 'bulletproof/destroyed':
      for (const c of picked(cont, answers, by)) if (p && remove(p.discard, c)) destroy(st, by, c, 'discard')
      return true
    case 'greenArrow/play':
      if (!playing) return false
      power(2 + (already(st, 'greenArrow', ofType('hero')).length ? 1 : 0))
      return true
    case 'utilityBelt/play':
      return !!playing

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
    batcave: ofType('equipment'), fortressOfSolitude: ofType('superPower'), watchtower: ofType('hero'),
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
