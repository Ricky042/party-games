// DC Deck-Building Game: Blackest Night, our own expansion for the base set (docs/games/dc-blackest-night.md). It plays
// by the base set's rules (base.ts), which call in here for what the expansion adds:
//   Madness (a card discarded from your hand on your turn is played; on a foe's turn it goes back to your hand),
//   Cycling N (pay N, discard it from your hand, draw a card) and Flashback N (pay N, play it from your discard pile,
//   then it's destroyed) as abilities on the screen, Morbid (you destroyed a card this turn), the heroes Firestorm and
//   Hawkman, The Lazarus Pit and Belle Reve, each card's effect, and the hero draft (the first to pick plays last).
// What it remembers of a turn is in `turn.mem`, keys with '#' written '_' for Firebase: `disc` (cards discarded from
// your hand), `destroyed`, `mad_<inst>` (played by Madness), `pit` and `belle` (each Location's draw used).
import type { DcAnswer, DcCont, DcState } from '../../types/dc'
import { BN_HEROES } from '../../data/dcBnCards'
import { SUPER_HEROES } from '../../data/dcCards'
import {
  P, answersOf, ask, attack, baseId, beginTurn, canAct, cardOf, clone, dataList, destroy, discardCard, draw, everyoneFrom,
  foesOf, heroOn, isType, log, optionOf, picked, playBorrowed, rand, remove, revealHands, run, takeFromPlayer, turnOf,
} from './core'
import type { PromptIn } from './core'
import type { DcAbility } from './jld'

// ── The turn's memory ───────────────────────────────────────────────────────────────────────────────────────────

const memKey = (k: string) => k.replace(/#/g, '_')
const mem = (st: DcState, k: string) => st.turn?.mem?.[memKey(k)] ?? 0
function bump(st: DcState, k: string) {
  const t = turnOf(st)
  t.mem = { ...(t.mem ?? {}), [memKey(k)]: mem(st, k) + 1 }
}

/** It's pid's turn and it isn't ending: "on your turn" (a First Appearance comes as the turn ends: a foe's turn). */
const ownTurn = (st: DcState, pid: string) => !!st.turn && st.turn.pid === pid && !st.turn.ending
/** Morbid: you destroyed a card this turn. */
export const morbid = (st: DcState) => mem(st, 'destroyed') > 0
/** The card was played by Madness this turn. */
export const byMadness = (st: DcState, inst: string) => mem(st, 'mad_' + inst) > 0

const locationOf = (st: DcState, pid: string, id: string) => P(st, pid).locations.find(l => baseId(l) === id)

// ── What discarding and destroying set off (core.ts calls these through the base set's rules) ──────────────────

/** pid discarded `inst` from their hand (it's on their discard pile). */
export function bnDiscarded(st: DcState, pid: string, inst: string) {
  if (!st.bn) return
  const p = P(st, pid)
  const c = cardOf(inst)
  if (!ownTurn(st, pid)) {
    if (c.madness && remove(p.discard, inst)) { p.hand.push(inst); log(st, 'madnessBack', pid, inst) }
    return
  }
  const t = turnOf(st)
  bump(st, 'disc')
  if (heroOn(st, pid, 'firestorm') && c.cost >= 1) t.power += 1
  const belle = locationOf(st, pid, 'bnBelleReve')
  if (belle && !mem(st, 'belle')) { bump(st, 'belle'); st.queue.unshift({ k: 'after', pid, draws: 1, srcs: [belle] }) }
  if (c.madness && remove(p.discard, inst)) {
    t.played.push(inst)
    bump(st, 'mad_' + inst)
    log(st, 'madness', pid, inst)
    st.queue.unshift({ k: 'play', pid, inst })
  }
}

/** pid destroyed `inst` (it's on the destroyed pile). */
export function bnDestroyed(st: DcState, pid: string) {
  if (!st.bn || !pid || !ownTurn(st, pid)) return
  bump(st, 'destroyed')
  if (heroOn(st, pid, 'hawkman')) turnOf(st).power += 1
  const pit = locationOf(st, pid, 'bnLazarusPit')
  if (pit && !mem(st, 'pit')) { bump(st, 'pit'); st.queue.unshift({ k: 'after', pid, draws: 1, srcs: [pit] }) }
}

// ── Cycling and Flashback, used from the screen ─────────────────────────────────────────────────────────────────

/** What pid can do now besides playing and buying: Flashback the cards in the discard pile, Cycle cards in hand. */
export function bnAbilities(st: DcState, pid: string): DcAbility[] {
  if (!st.bn || !canAct(st, pid)) return []
  const p = P(st, pid)
  const power = turnOf(st).power
  const out: DcAbility[] = []
  for (const c of [...new Set(p.discard)]) {
    const n = cardOf(c).flashback
    if (n !== undefined) out.push({ key: `flashback:${c}`, source: c, label: `Flashback ${n}: play ${cardOf(c).name}`, ready: power >= n })
  }
  for (const c of [...new Set(p.hand)]) {
    const n = cardOf(c).cycling
    if (n !== undefined) out.push({ key: `cycle:${c}`, source: c, label: `Cycling ${n}: discard ${cardOf(c).name}, draw a card`, ready: power >= n })
  }
  return out
}

export function activateBnAbility(st: DcState, pid: string, key: string): DcState | null {
  const a = bnAbilities(st, pid).find(x => x.key === key)
  if (!a || !a.ready) return null
  const what = key.slice(0, key.indexOf(':'))
  const inst = a.source
  const s: DcState = clone(st)
  const p = P(s, pid)
  const t = turnOf(s)
  if (what === 'flashback') {
    if (!remove(p.discard, inst)) return null
    t.power -= cardOf(inst).flashback ?? 0
    t.played.push(inst)
    log(s, 'replay', pid, inst)
    // played, then destroyed once its effect is done
    s.queue.push({ k: 'play', pid, inst }, { k: 'cont', cont: { card: '_bn', step: 'flashback', by: pid, data: { inst } } })
  } else if (what === 'cycle') {
    t.power -= cardOf(inst).cycling ?? 0
    log(s, 'cycle', pid, inst)
    discardCard(s, pid, inst)
    draw(s, pid, 1, inst)
    // The Flash's extra card, owed until the draw is done
    s.queue.push({ k: 'after', pid, draws: 0 })
  } else return null
  run(s)
  return s
}

// ── The hero draft ──────────────────────────────────────────────────────────────────────────────────────────────

/** Every hero the draft lays out: the base set's, and Blackest Night's with the expansion. */
export const draftPool = (st: DcState) => [...SUPER_HEROES, ...(st.bn ? BN_HEROES : [])].map(h => h.id)

/** Deal's end with the draft on: a random player will go first; the picks go the other way round the table, so
 *  the first to pick plays last. */
export function startDraft(s: DcState) {
  const first = s.seatOrder[Math.floor(rand(s) * s.seatOrder.length)]
  askDraft(s, everyoneFrom(s, first).reverse(), 0)
}

function askDraft(st: DcState, order: string[], i: number) {
  const taken = new Set(st.seatOrder.map(id => P(st, id).hero).filter(Boolean))
  const left = draftPool(st).filter(h => !taken.has(h))
  const plays = order.length - i
  ask(st, '_draft', '', { [order[i]]: {
    kind: 'option', min: 1, max: 1, cards: [],
    options: left.map(h => ({ id: h, label: SUPER_HEROES.concat(BN_HEROES).find(x => x.id === h)?.name ?? h })),
    text: `Pick your hero. You'll play ${plays === 1 ? 'first' : plays === order.length ? 'last' : `${ordinal(plays)} of ${order.length}`}.`,
  } }, { card: '_draft', step: 'pick', by: '', data: { order, i } })
}

const ordinal = (n: number) => ['first', 'second', 'third', 'fourth', 'fifth'][n - 1] ?? `${n}th`

/** Where pid is in the draft: their place in the pick order, and whose pick it is now (for the screen). */
export function draftOf(st: DcState): { order: string[]; picking: string | null } | null {
  const cont = st.pending?.cont
  if (!cont || cont.card !== '_draft') return null
  const order = dataList(cont, 'order')
  return { order, picking: order[(cont.data?.i as number) ?? 0] ?? null }
}

// ── Each card's effect ──────────────────────────────────────────────────────────────────────────────────────────

/** The cards whose effect is only Power or a draw: the base set's table takes them. */
export const BN_SIMPLE: Record<string, { power?: number; draw?: number }> = {
  bnBlackCanary: { power: 2 }, bnRedTornado: { draw: 2 }, bnMadHatter: { power: 2 }, bnGentlemanGhost: { power: 2 },
  bnBatarang: { power: 1 }, bnBlackLanternRing: { draw: 1 }, bnSmokePellets: { power: 1 }, bnLazarusPit: {}, bnBelleReve: {},
}

/** A step of a Blackest Night card, a First Appearance, a Flashback's end or the draft. False: not this module's. */
export function bnStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>): boolean {
  const key = `${cont.card}/${cont.step}`
  if (!key.startsWith('bn') && !key.startsWith('_bn/') && !key.startsWith('_draft/')) return false
  const by = cont.by
  const p = by ? P(st, by) : undefined
  const inst = cont.data?.inst as string | undefined
  const power = (n: number) => { if (st.turn) st.turn.power += n }
  const mine = (from: 'hand' | 'handOrDiscard') => (p ? (from === 'hand' ? [...p.hand] : [...p.hand, ...p.discard]) : [])
  /** ask the player whose card it is to pick from `cards`, then carry on at `next` */
  const choose = (cards: string[], min: number, max: number, text: string, next: string, verb: string) =>
    ask(st, cont.card, by, { [by]: { kind: 'choose', min, max, cards, text, verb } }, { card: cont.card, step: next, by, data: { inst } })
  /** destroy each picked card of pid's from wherever it is; how many were */
  const destroyPicked = (pid: string, cards: string[]) => {
    let n = 0
    for (const c of cards) { const from = takeFromPlayer(P(st, pid), c); if (from) { destroy(st, pid, c, from); n += 1 } }
    return n
  }
  const discardPicked = (pid: string, cards: string[]) => {
    let n = 0
    for (const c of cards) if (P(st, pid).hand.includes(c)) { discardCard(st, pid, c); n += 1 }
    return n
  }
  const hits = dataList(cont, 'hits')
  const each = (fn: (f: string) => PromptIn | null) => Object.fromEntries(hits.map(f => [f, fn(f)]).filter((x): x is [string, PromptIn] => !!x[1]))
  const goOn = (step: string) => ({ card: cont.card, step, by: '', data: { hits } })

  switch (key) {
    // ── the draft, and Flashback's end ──
    case '_draft/pick': {
      const order = dataList(cont, 'order')
      const i = (cont.data?.i as number) ?? 0
      const who = order[i]
      if (!who || !st.players[who]) return true
      const taken = new Set(st.seatOrder.map(id => P(st, id).hero).filter(Boolean))
      const hero = optionOf(cont, answers, who) ?? draftPool(st).find(h => !taken.has(h)) ?? ''
      P(st, who).hero = hero
      log(st, 'pick', who, undefined, hero)
      if (i + 1 < order.length) askDraft(st, order, i + 1)
      else beginTurn(st, order[order.length - 1])
      return true
    }
    case '_bn/flashback': {
      const t = st.turn
      if (t && inst && remove(t.played, inst)) { log(st, 'flashback', by, inst); destroy(st, by, inst, 'played') }
      return true
    }

    // ── Heroes ──
    case 'bnTheAtom/play':
      draw(st, by, 2, inst)
      choose(mine('hand'), 1, 1, 'The Atom: discard a card.', 'discard', 'DISCARD')
      return true
    case 'bnTheAtom/discard':
      discardPicked(by, picked(cont, answers, by))
      return true
    case 'bnNightwing/play':
      power(1)
      choose(mine('hand'), 0, 2, 'Nightwing: discard up to two cards, then draw that many.', 'discard', 'DISCARD')
      return true
    case 'bnNightwing/discard': {
      const n = discardPicked(by, picked(cont, answers, by))
      if (n) draw(st, by, n, inst)
      return true
    }
    case 'bnDoctorMidNite/play':
      power(2)
      if (morbid(st)) { log(st, 'morbid', by, inst); draw(st, by, 1, inst) }
      return true
    case 'bnMetamorpho/play':
      choose(mine('hand'), 0, 1, 'Metamorpho: you may destroy a card in your hand for +3 Power and a card (otherwise +1 Power).', 'destroy', 'DESTROY')
      return true
    case 'bnMetamorpho/destroy':
      if (destroyPicked(by, picked(cont, answers, by))) { power(3); draw(st, by, 1, inst) } else power(1)
      return true

    // ── Villains ──
    case 'bnFirefly/play':
      power(1)
      choose(mine('handOrDiscard'), 0, 1, 'Firefly: you may destroy a card in your hand or discard pile.', 'destroy', 'DESTROY')
      return true
    case 'bnFirefly/destroy':
      destroyPicked(by, picked(cont, answers, by))
      return true
    case 'bnVentriloquist/play':
      power(1)
      attack(st, by, 'bnVentriloquist', foesOf(st, by), 'hit')
      return true
    case 'bnVentriloquist/hit':
      ask(st, 'bnVentriloquist', by, each(f => (P(st, f).hand.length ? { kind: 'choose', min: 1, max: 1, cards: [...P(st, f).hand], text: 'The Ventriloquist: choose a card from your hand to discard.', verb: 'DISCARD' } : null)),
        { card: 'bnVentriloquist', step: 'discard', by })
      return true
    case 'bnVentriloquist/discard':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) discardPicked(f, a.cards)
      return true
    case 'bnKillerCroc/play':
      power(inst && byMadness(st, inst) ? 4 : 2)
      return true
    case 'bnPsychoPirate/play':
      power(2 + mem(st, 'disc'))
      return true
    case 'bnCyborgSuperman/play':
      power(2)
      choose(mine('hand'), 0, 2, 'Cyborg Superman: you may destroy up to two cards in your hand, and draw a card for each.', 'destroy', 'DESTROY')
      return true
    case 'bnCyborgSuperman/destroy': {
      const n = destroyPicked(by, picked(cont, answers, by))
      if (n) draw(st, by, n, inst)
      return true
    }

    // ── Super Powers ──
    case 'bnBerserk/play':
      power(2)
      if (inst && byMadness(st, inst)) draw(st, by, 1, inst)
      return true
    case 'bnTransmutation/play':
      choose(mine('hand'), 0, 1, 'Transmutation: you may destroy a card in your hand to draw two cards (otherwise +2 Power).', 'destroy', 'DESTROY')
      return true
    case 'bnTransmutation/destroy':
      if (destroyPicked(by, picked(cont, answers, by))) draw(st, by, 2, inst)
      else power(2)
      return true
    case 'bnRegeneration/play':
      power(2)
      if (!morbid(st) || !p) return true
      log(st, 'morbid', by, inst)
      choose([...p.discard], 1, 1, 'Regeneration: put a card from your discard pile into your hand.', 'take', 'TAKE')
      return true
    case 'bnRegeneration/take':
      for (const c of picked(cont, answers, by)) if (p && remove(p.discard, c)) { p.hand.push(c); log(st, 'take', by, c) }
      return true
    case 'bnMeltdown/play': {
      const n = discardPicked(by, mine('hand'))
      power(2 * n)
      return true
    }

    // ── Equipment ──
    case 'bnSizeChangingBelt/play':
      choose(mine('hand'), 0, 1, 'Size-Changing Belt: you may discard a card for +2 Power (otherwise +1 Power).', 'discard', 'DISCARD')
      return true
    case 'bnSizeChangingBelt/discard':
      power(discardPicked(by, picked(cont, answers, by)) ? 2 : 1)
      return true
    case 'bnNthMetalMace/play':
      power(2)
      choose(mine('handOrDiscard'), 0, 1, 'Nth Metal Mace: you may destroy a card in your hand or discard pile, and draw a card.', 'destroy', 'DESTROY')
      return true
    case 'bnNthMetalMace/destroy':
      if (destroyPicked(by, picked(cont, answers, by))) draw(st, by, 1, inst)
      return true

    // ── Super-Villains, played from a deck ──
    case 'bnBlackHand/play':
      power(2)
      choose(mine('handOrDiscard'), 0, 2, 'Black Hand: you may destroy up to two cards in your hand and/or discard pile.', 'destroy', 'DESTROY')
      return true
    case 'bnBlackHand/destroy':
      destroyPicked(by, picked(cont, answers, by))
      if (morbid(st)) { log(st, 'morbid', by, inst); power(3) }
      return true
    case 'bnMongul/play':
      power(1)
      choose(mine('hand'), 0, mine('hand').length, 'Mongul: discard any number of cards, +2 Power for each.', 'discard', 'DISCARD')
      return true
    case 'bnMongul/discard':
      power(2 * discardPicked(by, picked(cont, answers, by)))
      return true
    case 'bnNekron/play':
      choose(st.destroyed.filter(c => !isType(c, 'location') && baseId(c) !== 'bnNekron'), 0, 2,
        'Nekron: choose up to two cards in the destroyed pile to play. They go back there.', 'play2', 'PLAY')
      return true
    case 'bnNekron/play2':
      for (const c of [...picked(cont, answers, by)].reverse()) playBorrowed(st, by, c)
      return true

    // ── First Appearances ──
    case 'bnBlackHand/fa':
      ask(st, 'bnBlackHand', '', each(f => ({ kind: 'choose', min: 1, max: 1, cards: [...P(st, f).hand, ...P(st, f).discard].filter(c => cardOf(c).cost >= 1),
        text: 'Black Hand appears: destroy a card with cost 1 or more in your hand or discard pile.', verb: 'DESTROY' })), goOn('fa2'))
      return true
    case 'bnBlackHand/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) destroyPicked(f, a.cards)
      return true
    case 'bnMongul/fa':
      ask(st, 'bnMongul', '', each(f => ({ kind: 'choose', min: 2, max: 2, cards: [...P(st, f).hand], text: 'Mongul appears: discard two cards.', verb: 'DISCARD' })), goOn('fa2'))
      return true
    case 'bnMongul/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) discardPicked(f, a.cards)
      return true
    case 'bnNekron/fa': {
      const topOf = (f: string) => { const hand = P(st, f).hand; const most = Math.max(...hand.map(c => cardOf(c).cost)); return hand.filter(c => cardOf(c).cost === most) }
      const owner = (c: string) => hits.find(f => P(st, f).hand.includes(c))
      revealHands(st, hits, 'bnNekron', c => { const f = owner(c); return f && topOf(f).includes(c) ? 'Highest cost' : undefined })
      ask(st, 'bnNekron', '', each(f => (P(st, f).hand.length ? { kind: 'choose', min: 1, max: 1, cards: topOf(f), text: 'Nekron appears: destroy the card with the highest cost in your hand.', verb: 'DESTROY' } : null)), goOn('fa2'))
      return true
    }
    case 'bnNekron/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) if (remove(P(st, f).hand, c)) destroy(st, f, c, 'hand')
      return true
  }
  return false
}
