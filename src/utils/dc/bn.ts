// DC Deck-Building Game: Blackest Night, our own expansion for the base set (docs/games/dc-blackest-night.md), a
// graveyard set. It plays by the base set's rules (base.ts), which call in here for what the expansion adds:
//   the Crypt (a player's destroyed cards stay theirs and score; a Weakness goes back to its stack), Black Lantern
//   backs (a front destroyed flips into its owner's hand), Surveil, Threshold, Rise (an ability on the screen: discard
//   a card from your hand to play a Rise card from your discard pile, then it's destroyed or put on the bottom of the
//   deck, its player's pick, #276), "when you discard this",
//   the heroes (The Atom, Hawkman, Star Sapphire, The Black Racer), the Locations, each card's effect, its First Appearances and the
//   hero draft (the first to pick plays last).
// What it remembers of a turn is in `turn.mem` (keys with '#' written '_' for Firebase): `pile` (cards played from the
// discard pile), `mera`, `deadman`, `hawk`, `pit`, `coast` (each once a turn), `lasso` (the revised Lasso of Truth's uses).
import type { DcAnswer, DcCont, DcLogEntry, DcOp, DcState } from '../../types/dc'
import { BN_REVISED, revisedIn } from '../../data/dcBnRevised'
import { dcHero, heroesIn } from '../../data/dcCards'
import {
  P, answersOf, ask, attack, baseId, beginTurn, canAct, cardOf, clone, dataList, destroy, discardCard, draw, everyoneFrom,
  foesOf, gainWeakness, heroOn, isType, log, optionOf, picked, playBorrowed, rand, remove, revealHands, run, shuffle, takeFromPlayer,
  topCards, turnOf,
} from './core'
import type { PromptIn } from './core'
import type { DcAbility } from './jld'

// ── The turn's memory, and what the set checks ─────────────────────────────────────────────────────────────────

const memKey = (k: string) => k.replace(/#/g, '_')
const mem = (st: DcState, k: string) => st.turn?.mem?.[memKey(k)] ?? 0
/** The turn's memory, for the revised base set (bnRevised.ts). */
export const bnMem = mem
export function bnBump(st: DcState, k: string) { bump(st, k) }
function bump(st: DcState, k: string) {
  const t = turnOf(st)
  t.mem = { ...(t.mem ?? {}), [memKey(k)]: mem(st, k) + 1 }
}
/** Once a turn: true the first time. */
const first = (st: DcState, k: string) => { if (mem(st, k)) return false; bump(st, k); return true }

/** It's pid's turn and it isn't ending: "during your turn" (a First Appearance comes as the turn ends: a foe's turn). */
const ownTurn = (st: DcState, pid: string) => !!st.turn && st.turn.pid === pid && !st.turn.ending
const locationOf = (st: DcState, pid: string, id: string) => P(st, pid).locations.find(l => baseId(l) === id)
const gain = (st: DcState, pid: string, n: number) => { if (n && ownTurn(st, pid)) turnOf(st).power += n }
/** A draw queued after the step under way, so no step draws into a hand it's still going through. */
const drawAfter = (st: DcState, pid: string, src: string) => st.queue.unshift({ k: 'after', pid, draws: 1, srcs: [src] })

/** The Threshold line: 7 cards in the discard pile, 5 with Sector 666. */
export const thresholdLine = (st: DcState, pid: string) => (locationOf(st, pid, 'bnSector666') ? 5 : 7)
export const threshold = (st: DcState, pid: string) => P(st, pid).discard.length >= thresholdLine(st, pid)

/** Rise on a card in this game: Blackest Night's own, and Doomsday revised (data/dcBnRevised.ts). */
export const hasRise = (st: DcState, inst: string) => !!cardOf(inst).rise || (revisedIn(st) && !!BN_REVISED[baseId(inst)]?.rise)

/** Every card in every player's Crypt. */
export const crypts = (st: DcState) => st.seatOrder.flatMap(id => P(st, id).crypt ?? [])

// ── Where destroyed cards go, and what destroying, discarding and playing set off (through base.ts's rules) ─────

/** A card pid destroyed: theirs goes to their Crypt (a Black Lantern front flips into their hand, a Weakness goes
 *  back to its stack); the Line-Up's and the main deck's go to the destroyed pile. */
export function bnBuried(st: DcState, pid: string, inst: string, from?: DcLogEntry['from']): boolean {
  if (!st.bn || !pid || from === 'lineUp' || from === 'mainDeck') return false
  const c = cardOf(inst)
  if (c.type === 'weakness') { st.weaknesses.push(inst); return true }
  const p = P(st, pid)
  if (c.blBack) {
    const to = `${c.blBack}#${inst.split('#')[1]}`
    p.hand.push(to)
    log(st, 'rebirth', pid, inst, c.blBack)
    return true
  }
  p.crypt = [...(p.crypt ?? []), inst]
  return true
}

/** The Black Racer: +1 Power each time a card pid owns is destroyed on their turn, and the first time, a card (#276). */
export function bnDestroyed(st: DcState, pid: string, inst: string, from?: DcLogEntry['from']) {
  if (!st.bn || !pid || from === 'lineUp' || from === 'mainDeck' || !ownTurn(st, pid)) return
  if (!heroOn(st, pid, 'bnBlackRacer')) return
  gain(st, pid, 1)
  if (first(st, 'deadman')) drawAfter(st, pid, inst)
}

/** Gentleman Ghost rises without a discard (#276). */
const FREE_RISE = new Set(['bnGentlemanGhost'])
export const risesFree = (inst: string) => FREE_RISE.has(baseId(inst))

/** pid discarded `inst` from their hand (on any turn): the cards that want to be discarded. */
export function bnDiscarded(st: DcState, pid: string, inst: string) {
  if (!st.bn) return
  const id = baseId(inst)
  if (id === 'bnBlackMask') gain(st, pid, 2)
  else if (id === 'bnSpectralChill') drawAfter(st, pid, inst)
  else if (id === 'bnCountVertigo' && foesOf(st, pid).length) st.queue.unshift({ k: 'cont', cont: { card: 'bnCountVertigo', step: 'fear', by: pid, data: { hits: foesOf(st, pid) } } })
}

/** A card is played (base.ts's play, before its effect): Star Sapphire. */
export function bnPlayed(st: DcState, pid: string) {
  if (!st.bn || !ownTurn(st, pid)) return
  if (heroOn(st, pid, 'bnStarSapphire') && threshold(st, pid) && first(st, 'mera')) turnOf(st).power += 2
}

/** Play a card from pid's discard pile; afterwards it's destroyed, goes to the bottom of the deck (Restless Spirit),
 *  or, risen, its player picks which (`rose`, #276). Hawkman and The Lazarus Pit count it. The ops to queue, in order. */
function fromPile(st: DcState, pid: string, inst: string, after: 'destroy' | 'bottom' | 'rose'): DcOp[] {
  if (!remove(P(st, pid).discard, inst)) return []
  turnOf(st).played.push(inst)
  log(st, 'replay', pid, inst)
  bump(st, 'pile')
  if (heroOn(st, pid, 'bnHawkman')) {
    gain(st, pid, 1)
    if (ownTurn(st, pid) && first(st, 'hawk')) drawAfter(st, pid, inst)
  }
  const pit = locationOf(st, pid, 'bnLazarusPit')
  if (pit && first(st, 'pit')) { gain(st, pid, 2); log(st, 'ongoing', pid, pit) }
  return [{ k: 'play', pid, inst }, { k: 'cont', cont: { card: '_bn', step: after, by: pid, data: { inst } } }]
}

// ── Surveil ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Surveil n for pid: pick which of the top n go to the discard pile, then the order of the rest (when there's an
 *  order to choose); then `then` carries on, told how many went (`binned`). */
function surveil(st: DcState, pid: string, n: number, src: string, then?: DcCont) {
  const top = topCards(st, pid, n)
  // a look at your deck: the turn can't be undone back past it (core.ts, undoable)
  if (top.length && st.turn?.pid === pid) bump(st, 'seen')
  if (!top.length) { if (then) st.queue.unshift({ k: 'cont', cont: { ...then, data: { ...(then.data ?? {}), binned: 0 } } }); return }
  ask(st, src, pid, { [pid]: {
    kind: 'choose', min: 0, max: top.length, cards: top, verb: 'DISCARD',
    text: `${cardOf(src).name}: surveil ${n}. Put any of these into your discard pile; the rest go back on top.`,
  } }, { card: '_bn', step: 'surveil', by: pid, data: { src, top, ...(then ? { then } : {}) } })
}

// ── Rise, used from the screen ──────────────────────────────────────────────────────────────────────────────────

/** What pid can do now besides playing and buying: Rise the Rise cards in their discard pile. */
export function bnAbilities(st: DcState, pid: string): DcAbility[] {
  if (!st.bn || !canAct(st, pid)) return []
  const p = P(st, pid)
  return [...new Set(p.discard)].filter(c => hasRise(st, c))
    .map(c => risesFree(c)
      ? { key: `rise:${c}`, source: c, label: `Rise: play ${cardOf(c).name}`, ready: true }
      : { key: `rise:${c}`, source: c, label: `Rise: discard a card to play ${cardOf(c).name}`, ready: p.hand.length > 0 })
}

/** `rise:<inst>` asks which card pays; `rise:<inst>|<pay>` (the screen's pay step, design 3c) pays with that card at
 *  once, so backing out of the pay step never leaves a question open. A card that rises free (Gentleman Ghost) is
 *  played at once. */
export function activateBnAbility(st: DcState, pid: string, key: string): DcState | null {
  const [base, pay] = key.split('|')
  const a = bnAbilities(st, pid).find(x => x.key === base)
  if (!a || !a.ready || !base.startsWith('rise:')) return null
  const s: DcState = clone(st)
  if (risesFree(a.source)) {
    s.queue.unshift(...fromPile(s, pid, a.source, 'rose'))
    run(s)
    return s
  }
  if (pay) {
    if (!P(s, pid).hand.includes(pay)) return null
    discardCard(s, pid, pay)
    s.queue.unshift(...fromPile(s, pid, a.source, 'rose'))
    run(s)
    return s
  }
  ask(s, baseId(a.source), pid, { [pid]: {
    kind: 'choose', min: 1, max: 1, cards: [...P(s, pid).hand], verb: 'DISCARD',
    text: `Rise: discard a card from your hand to play ${cardOf(a.source).name} from your discard pile.`,
  } }, { card: '_bn', step: 'rise', by: pid, data: { inst: a.source } })
  run(s)
  return s
}

// ── The hero draft ──────────────────────────────────────────────────────────────────────────────────────────────

/** Every hero the draft could lay out: the base set's, and Blackest Night's with the expansion. */
const allHeroes = (st: DcState) => heroesIn(st).map(h => h.id)

/** The heroes on the rack (design_handoff_blackest_night §4): players + 1, drawn at random at the deal; the one left
 *  goes back in the box. */
export function draftPool(st: DcState): string[] {
  const cont = st.pending?.cont
  return cont?.card === '_draft' ? dataList(cont, 'pool') : []
}

/** Deal's end with the draft on: players + 1 heroes drawn; a random player will go first; the picks go the other way
 *  round the table, so the first to pick plays last. */
export function startDraft(s: DcState) {
  const pool = shuffle(s, allHeroes(s)).slice(0, s.seatOrder.length + 1)
  const firstUp = s.seatOrder[Math.floor(rand(s) * s.seatOrder.length)]
  askDraft(s, everyoneFrom(s, firstUp).reverse(), 0, pool)
}

/** A draft with this rack and pick order, from its first pick (the motion lab's situations). */
export function draftWith(s: DcState, order: string[], pool: string[]): DcState {
  delete s.pending
  askDraft(s, order, 0, pool)
  return s
}

function askDraft(st: DcState, order: string[], i: number, pool: string[]) {
  const taken = new Set(st.seatOrder.map(id => P(st, id).hero).filter(Boolean))
  const left = pool.filter(h => !taken.has(h))
  const plays = order.length - i
  ask(st, '_draft', '', { [order[i]]: {
    kind: 'option', min: 1, max: 1, cards: [],
    options: left.map(h => ({ id: h, label: dcHero(h).name })),
    text: `Pick your hero. You'll play ${plays === 1 ? 'first' : plays === order.length ? 'last' : `${ordinal(plays)} of ${order.length}`}.`,
  } }, { card: '_draft', step: 'pick', by: '', data: { order, i, pool } })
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
  bnGentlemanGhost: { power: 2 }, bnUndyingWill: { draw: 1 }, bnBlackMask: { power: 1 }, bnSpectralChill: { power: 1 },
  bnCountVertigo: { power: 2 }, bnGraveChill: { power: 2 }, bnWhiteLanternRing: { power: 1 }, bnDove: { power: 2 },
  bnMartianManhunter: { power: 2, draw: 1 }, bnBlMaxLord: { power: 4 },
  bnLazarusPit: {}, bnCoastCity: {}, bnSector666: {},
}

/** The Defenses that do more than the base set's when used: base.ts hands them here after an attack's defences. */
export const BN_DEFENSES = new Set(['bnGraveChill', 'bnWhiteLanternRing'])

/** A step of a Blackest Night card, a First Appearance, Surveil, Rise or the draft. False: not this module's. */
export function bnStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>): boolean {
  const key = `${cont.card}/${cont.step}`
  if (!key.startsWith('bn') && !key.startsWith('_bn/') && !key.startsWith('_draft/')) return false
  const by = cont.by
  const p = by ? P(st, by) : undefined
  const inst = cont.data?.inst as string | undefined
  const power = (n: number) => { if (st.turn && n) st.turn.power += n }
  const next = (step: string, data: Record<string, unknown> = {}): DcCont => ({ card: cont.card, step, by, data: { inst, ...data } })
  /** ask the player whose card it is to pick from `cards`, then carry on at `step` */
  const choose = (cards: string[], min: number, max: number, text: string, step: string, verb: string) => {
    if (!cards.length) return
    ask(st, cont.card, by, { [by]: { kind: 'choose', min: Math.min(min, cards.length), max: Math.min(max, cards.length), cards, text, verb } }, next(step))
  }
  const surveilThen = (n: number, step?: string) => surveil(st, by, n, cont.card, step ? next(step) : undefined)
  /** the top n cards of pid's deck into their discard pile */
  const mill = (pid: string, n: number) => { for (const c of topCards(st, pid, n)) discardCard(st, pid, c, 'deck') }
  /** destroy each picked card of pid's from wherever it is; how many were */
  const destroyPicked = (pid: string, cards: string[]) => {
    let n = 0
    for (const c of cards) { const from = takeFromPlayer(P(st, pid), c); if (from) { destroy(st, pid, c, from); n += 1 } }
    return n
  }
  const discardPicked = (pid: string, cards: string[]) => { for (const c of cards) if (P(st, pid).hand.includes(c)) discardCard(st, pid, c) }
  const toHand = (cards: string[]) => { for (const c of cards) if (p && remove(p.discard, c)) { p.hand.push(c); log(st, 'take', by, c) } }
  const hits = dataList(cont, 'hits')
  const each = (fn: (f: string) => PromptIn | null) => Object.fromEntries(hits.map(f => [f, fn(f)]).filter((x): x is [string, PromptIn] => !!x[1]))
  const goOn = (step: string) => ({ card: cont.card, step, by, data: { hits } })
  /** n random cards from pid's hand, discarded */
  const discardRandom = (pid: string, n: number) => {
    for (let i = 0; i < n; i++) {
      const hand = P(st, pid).hand
      if (!hand.length) return
      discardCard(st, pid, hand[Math.floor(rand(st) * hand.length)])
    }
  }
  const mine = (from: 'hand' | 'discard' | 'both') => (p ? (from === 'hand' ? [...p.hand] : from === 'discard' ? [...p.discard] : [...p.hand, ...p.discard]) : [])
  const th = by ? threshold(st, by) : false
  const binned = (cont.data?.binned as number) ?? 0

  switch (key) {
    // ── the draft ──
    case '_draft/pick': {
      const order = dataList(cont, 'order')
      const i = (cont.data?.i as number) ?? 0
      const who = order[i]
      if (!who || !st.players[who]) return true
      const taken = new Set(st.seatOrder.map(id => P(st, id).hero).filter(Boolean))
      const pool = dataList(cont, 'pool')
      const hero = optionOf(cont, answers, who) ?? pool.find(h => !taken.has(h)) ?? ''
      P(st, who).hero = hero
      log(st, 'pick', who, undefined, hero)
      if (i + 1 < order.length) askDraft(st, order, i + 1, pool)
      else beginTurn(st, order[order.length - 1])
      return true
    }

    // ── Surveil: what went to the pile, then the order of the rest ──
    case '_bn/surveil': {
      const top = dataList(cont, 'top')
      const src = cont.data?.src as string
      const out = picked(cont, answers, by).filter(c => top.includes(c))
      for (const c of out) discardCard(st, by, c, 'deck')
      if (heroOn(st, by, 'bnAtom')) gain(st, by, out.length)
      const coast = locationOf(st, by, 'bnCoastCity')
      if (coast && ownTurn(st, by) && first(st, 'coast')) { log(st, 'ongoing', by, coast); drawAfter(st, by, coast) }
      log(st, 'surveil', by, src, undefined, { count: out.length })
      const rest = top.filter(c => !out.includes(c))
      const then = cont.data?.then as DcCont | undefined
      const done = { card: '_bn', step: 'surveilled', by, data: { ...(then ? { then } : {}), binned: out.length } }
      if (rest.length < 2) return void st.queue.unshift({ k: 'cont', cont: done }), true
      ask(st, src, by, { [by]: { kind: 'choose', min: rest.length, max: rest.length, cards: rest, ordered: true, verb: 'ON TOP',
        text: `${cardOf(src).name}: put these back on top of your deck. The first you pick ends up on top.` } },
      { ...done, data: { ...done.data, rest } })
      return true
    }
    case '_bn/surveilled': {
      const rest = dataList(cont, 'rest')
      if (rest.length && p) {
        const order = picked(cont, answers, by).filter(c => rest.includes(c))
        const keep = order.length === rest.length ? order : rest
        p.deck = [...keep, ...p.deck.filter(c => !rest.includes(c))]
      }
      const then = cont.data?.then as DcCont | undefined
      if (then) st.queue.unshift({ k: 'cont', cont: { ...then, data: { ...(then.data ?? {}), binned } } })
      return true
    }

    // ── Rise, and what follows a card played from the pile ──
    case '_bn/rise': {
      const c = picked(cont, answers, by)[0]
      if (!c || !inst || !p?.discard.includes(inst)) return true
      discardCard(st, by, c)
      st.queue.unshift(...fromPile(st, by, inst, 'rose'))
      return true
    }
    // a risen card, its effect done: destroyed, or to the bottom of the deck, its player's pick (#276)
    case '_bn/rose': {
      if (!inst || !st.turn?.played.includes(inst)) return true
      const flips = !!cardOf(inst).blBack
      ask(st, baseId(inst), by, { [by]: {
        kind: 'option', min: 1, max: 1, cards: [], show: [inst],
        text: `${cardOf(inst).name} rose. Destroy it${flips ? ' (it flips to its Black Lantern side, into your hand)' : ' (to your Crypt)'}, or put it on the bottom of your deck?`,
        options: [{ id: 'destroy', label: flips ? 'Destroy: it flips' : 'Destroy: to your Crypt' }, { id: 'bottom', label: 'Bottom of your deck' }],
      } }, next('risen'))
      return true
    }
    case '_bn/risen':
      st.queue.unshift({ k: 'cont', cont: { card: '_bn', step: optionOf(cont, answers, by) === 'bottom' ? 'bottom' : 'destroy', by, data: { inst } } })
      return true
    case '_bn/destroy':
      if (st.turn && inst && remove(st.turn.played, inst)) destroy(st, by, inst, 'played')
      return true
    case '_bn/bottom':
      if (st.turn && inst && p && remove(st.turn.played, inst)) p.deck.push(inst)
      return true

    // ── Defenses that do more (from base.ts's defences, one defender after another) ──
    case '_bn/defend': {
      const list = (cont.data?.list as [string, string][]) ?? []
      const i = (cont.data?.i as number) ?? 0
      const after = cont.data?.after as DcCont
      const goNext: DcCont = { card: '_bn', step: 'defend', by, data: { list, i: i + 1, after } }
      // the White Lantern Ring answered before: its card into the defender's hand
      const taker = cont.data?.taker as string | undefined
      if (taker) for (const c of picked(cont, answers, taker)) if (remove(P(st, taker).discard, c)) { P(st, taker).hand.push(c); log(st, 'take', taker, c) }
      if (i >= list.length) return void st.queue.unshift({ k: 'cont', cont: after }), true
      const [f, d] = list[i]
      if (baseId(d) === 'bnGraveChill') surveil(st, f, 2, 'bnGraveChill', goNext)
      else if (P(st, f).discard.length) {
        ask(st, 'bnWhiteLanternRing', f, { [f]: { kind: 'choose', min: 1, max: 1, cards: [...P(st, f).discard], verb: 'TAKE',
          text: 'White Lantern Ring: put a card from your discard pile into your hand.' } }, { ...goNext, data: { ...goNext.data, taker: f } })
      } else st.queue.unshift({ k: 'cont', cont: goNext })
      return true
    }

    // ── Fill the graveyard ──
    case 'bnSoulSight/play': power(1); surveilThen(2); return true
    case 'bnCaptainBoomerang/play': power(2); surveilThen(1); return true
    case 'bnShadowThief/play': draw(st, by, 1, inst); surveilThen(1); return true
    case 'bnReverseFlash/play': power(2); surveilThen(3); return true
    case 'bnResurrectionMan/play':
      draw(st, by, 2, inst)
      choose(mine('hand'), 1, 1, 'Resurrection Man: discard a card.', 'discard', 'DISCARD')
      return true
    case 'bnResurrectionMan/discard': discardPicked(by, picked(cont, answers, by)); return true
    case 'bnIndigoStaff/play': surveilThen(2, 'top'); return true
    case 'bnIndigoStaff/top':
      choose(mine('discard'), 0, 1, 'Indigo Staff: you may put a card from your discard pile on top of your deck.', 'put', 'ON TOP')
      return true
    case 'bnIndigoStaff/put':
      for (const c of picked(cont, answers, by)) if (p && remove(p.discard, c)) p.deck.unshift(c)
      return true
    case 'bnNecroticSurge/play': {
      power(1)
      const top = p ? topCards(st, by, 3) : []
      for (const c of top) discardCard(st, by, c, 'deck')
      choose(top, 1, 1, 'Necrotic Surge: put one of these into your hand.', 'take', 'TAKE')
      return true
    }
    case 'bnNecroticSurge/take': toHand(picked(cont, answers, by)); return true
    case 'bnBlackLanternCorps/play': power(1); attack(st, by, 'bnBlackLanternCorps', foesOf(st, by), 'hit'); return true
    case 'bnBlackLanternCorps/hit':
      ask(st, cont.card, by, each(f => (P(st, f).hand.length ? { kind: 'choose', min: 1, max: 1, cards: [...P(st, f).hand], text: 'Black Lantern Corps: discard a card.', verb: 'DISCARD' } : null)), goOn('claim'))
      return true
    case 'bnBlackLanternCorps/claim': {
      const out: string[] = []
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) if (P(st, f).hand.includes(c)) { discardCard(st, f, c); out.push(c) }
      choose(out, 0, 1, 'Black Lantern Corps: you may put one of the discarded cards into your discard pile.', 'claimed', 'TAKE')
      return true
    }
    case 'bnBlackLanternCorps/claimed':
      for (const c of picked(cont, answers, by)) {
        const f = st.seatOrder.find(id => P(st, id).discard.includes(c))
        if (f && p && remove(P(st, f).discard, c)) { p.discard.push(c); log(st, 'take', by, c, f) }
      }
      return true
    case 'bnIndigo1/play': surveilThen(2, 'draw'); return true
    case 'bnIndigo1/draw': draw(st, by, 2, inst); return true
    case 'bnGanthet/play': surveilThen(3, 'paid'); return true
    case 'bnGanthet/paid': power(binned); return true

    // ── Come back from it ──
    case 'bnBlackLanternRing/play': power(1); mill(by, 1); return true
    case 'bnVandalSavage/play': power(2); mill(by, 2); return true
    case 'bnJade/play': power(1); surveilThen(1); return true
    case 'bnSuperboy/play': power(2); surveilThen(2); return true
    case 'bnJasonTodd/play':
      power(1)
      choose(mine('discard'), 1, 1, 'Jason Todd: put a card from your discard pile into your hand.', 'take', 'TAKE')
      return true
    case 'bnJasonTodd/take':
    case 'bnLarfleeze/take':
    case 'bnArsenal/take':
    case 'bnBlDove/take':
      toHand(picked(cont, answers, by))
      return true
    case 'bnLarfleeze/play':
      power(1)
      choose(mine('discard'), 0, 2, 'Larfleeze: put up to two cards from your discard pile into your hand.', 'take', 'TAKE')
      return true
    case 'bnKidEternity/play':
      choose(crypts(st).filter(c => isType(c, 'hero')), 0, 1, 'Kid Eternity: play a Hero from any player\'s Crypt. It goes back there.', 'play2', 'PLAY')
      return true
    case 'bnBookOfTheBlack/play':
      choose(crypts(st).filter(c => !isType(c, 'location')), 0, 1, 'Book of the Black: play a card from any player\'s Crypt. It goes back there.', 'play2', 'PLAY')
      return true
    case 'bnNekron/play':
      choose(crypts(st).filter(c => !isType(c, 'location') && baseId(c) !== 'bnNekron'), 0, 2,
        'Nekron: play up to two cards from any players\' Crypts. They go back there.', 'play2', 'PLAY')
      return true
    case 'bnKidEternity/play2':
    case 'bnResurrection/play2':
    case 'bnBookOfTheBlack/play2':
    case 'bnNekron/play2':
      for (const c of [...picked(cont, answers, by)].reverse()) playBorrowed(st, by, c)
      return true
    case 'bnRestlessSpirit/play':
      choose(mine('discard').filter(c => cardOf(c).cost <= 4), 0, 1, 'Restless Spirit: play a card costing 4 or less from your discard pile. It goes to the bottom of your deck.', 'replay', 'PLAY')
      return true
    case 'bnRestlessSpirit/replay': {
      const c = picked(cont, answers, by)[0]
      if (c) st.queue.unshift(...fromPile(st, by, c, 'bottom'))
      return true
    }
    case 'bnPhantomStranger/play':
      if (!mine('discard').some(c => cardOf(c).cost <= 4)) { draw(st, by, 1, inst); return true }
      choose(mine('discard').filter(c => cardOf(c).cost <= 4), 0, 1, 'Phantom Stranger: you may play a card costing 4 or less from your discard pile. Then it\'s destroyed.', 'replay', 'PLAY')
      return true
    case 'bnPhantomStranger/replay': {
      const c = picked(cont, answers, by)[0]
      st.queue.unshift(...(c ? fromPile(st, by, c, 'destroy') : []), { k: 'cont', cont: next('draw') })
      return true
    }
    case 'bnPhantomStranger/draw': draw(st, by, 1, inst); return true
    case 'bnBlackHand/play':
      power(2)
      choose(mine('discard'), 0, 1, 'Black Hand: you may play a card from your discard pile. Then it\'s destroyed.', 'replay', 'PLAY')
      return true
    case 'bnBlackHand/replay':
    case 'bnNecromancy/replay': {
      const cs = picked(cont, answers, by)
      st.queue.unshift(...cs.flatMap(c => fromPile(st, by, c, 'destroy')))
      return true
    }

    // ── Benefit from it ──
    case 'bnArsenal/play':
      power(1)
      if (th) choose(mine('discard'), 1, 1, 'Arsenal (Threshold): put a card from your discard pile into your hand.', 'take', 'TAKE')
      return true
    case 'bnSaintWalker/play': power(1); surveilThen(1, 'th'); return true
    case 'bnSaintWalker/th': if (th) draw(st, by, 1, inst); return true
    case 'bnHectorHammond/play':
      power(2)
      if (th) attack(st, by, 'bnHectorHammond', foesOf(st, by), 'hit')
      return true
    // a random card: no attack lets its target choose what to throw away (the rule for discards, #270)
    case 'bnHectorHammond/hit':
    case 'bnBlMartianManhunter/hit':
    case 'bnCountVertigo/fear':
      for (const f of hits) discardRandom(f, 1)
      return true
    case 'bnLifeDrain/play': power(th ? 4 : 1); return true
    case 'bnBlueLanternRing/play': power(2); if (th) draw(st, by, 1, inst); return true
    // #276: was +1 for each Rise card in the pile, which rising emptied; now the payoff for having risen them
    case 'bnResurrection/play':
      power(2)
      choose((p?.crypt ?? []).filter(c => hasRise(st, c)), 0, 1, 'Resurrection: you may play a card with Rise from your Crypt. It goes back there.', 'play2', 'PLAY')
      return true
    case 'bnLyssaDrak/play': power(3); if (th) draw(st, by, 2, inst); return true
    case 'bnNecromancy/play':
      power(2)
      if (th) choose(mine('discard').filter(c => cardOf(c).cost <= 3), 0, 2, 'Necromancy (Threshold): play up to two cards costing 3 or less from your discard pile. Then they\'re destroyed.', 'replay', 'PLAY')
      return true
    case 'bnSpectre/play':
      power(3)
      if (th) { power(2); choose(mine('hand'), 0, 1, 'The Spectre (Threshold): you may destroy a card in your hand.', 'destroy', 'DESTROY') }
      return true
    case 'bnScytheOfNekron/play': power(2 + Math.min(4, p?.crypt?.length ?? 0)); return true
    case 'bnScar/play': surveilThen(4, 'paid'); return true
    case 'bnScar/paid': power(binned + (th ? 2 : 0)); return true

    // ── Want to be there ──
    case 'bnBlackPowerBattery/play':
      power(1)
      choose(mine('both'), 0, 1, 'Black Power Battery: you may destroy a card in your hand or discard pile, and draw a card.', 'destroy', 'DESTROY')
      return true
    case 'bnBlackPowerBattery/destroy':
      if (destroyPicked(by, picked(cont, answers, by))) draw(st, by, 1, inst)
      return true
    case 'bnElongatedMan/play': power(1); surveilThen(1); return true
    case 'bnHawk/play':
      power(2)
      choose(mine('hand'), 0, 1, 'Hawk: you may destroy a card in your hand.', 'destroy', 'DESTROY')
      return true
    case 'bnFirestorm/play': power(1); mill(by, 2); return true
    case 'bnSpectre/destroy':
    case 'bnHawk/destroy':
    case 'bnBlFirestorm/destroy':
      destroyPicked(by, picked(cont, answers, by))
      return true
    // the Black Lantern sides
    case 'bnBlDove/play':
      power(2)
      choose(mine('discard'), 1, 1, 'Black Lantern Dove: put a card from your discard pile into your hand.', 'take', 'TAKE')
      return true
    case 'bnBlElongatedMan/play': power(2); if (th) draw(st, by, 1, inst); return true
    case 'bnBlHawk/play': power(3); attack(st, by, 'bnBlHawk', foesOf(st, by), 'hit'); return true
    case 'bnBlHawk/hit': for (const f of hits) gainWeakness(st, f); return true
    case 'bnBlFirestorm/play':
      power(2)
      choose(mine('both'), 0, 1, 'Black Lantern Firestorm: you may destroy a card in your hand or discard pile.', 'destroy', 'DESTROY')
      return true
    case 'bnBlMartianManhunter/play': power(3); attack(st, by, 'bnBlMartianManhunter', foesOf(st, by), 'hit'); return true

    // ── First Appearances ──
    case 'bnBlackHand/fa': for (const f of hits) mill(f, 3); return true
    case 'bnScar/fa':
      ask(st, 'bnScar', '', each(f => (P(st, f).hand.length ? { kind: 'choose', min: 1, max: 1, cards: [...P(st, f).hand], text: 'Scar appears: destroy a card in your hand.', verb: 'DESTROY' } : null)), goOn('fa2'))
      return true
    case 'bnScar/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) if (remove(P(st, f).hand, c)) destroy(st, f, c, 'hand')
      return true
    case 'bnBlMaxLord/fa':
      for (const f of hits) discardRandom(f, 2)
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
