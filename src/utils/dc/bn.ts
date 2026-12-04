// DC Deck-Building Game: Blackest Night, our own expansion for the base set (docs/games/dc-blackest-night.md), a
// graveyard set built around its decks (#279). It plays by the base set's rules (base.ts), which call in here for what
// the expansion adds:
//   the Crypt (a player's destroyed cards stay theirs and score; a Weakness goes back to its stack), Black Lantern
//   backs (a front destroyed flips into its owner's hand), Surveil, Threshold, Rise (an ability on the screen: discard
//   a card from your hand to play a Rise card from your discard pile, then it's destroyed), Madness (an effect when the
//   card is discarded from your hand or the top of your deck on your turn), Haunt (an effect while the card is in your
//   Crypt), Ongoing cards of every type and their abilities (buttons on the screen), the heroes, each card's effect, its
//   First Appearances and the hero draft (the first to pick plays last).
// What it remembers of a turn is in `turn.mem` (keys with '#' written '_' for Firebase): counts this turn of `pile`
// (cards played from the discard pile), `rose`, `surv` (times surveilled), `survN` (cards surveilled into the pile),
// `dHand` and `dDeck` (cards discarded from the hand and the top of the deck), `dAny`, `dest` (your cards destroyed),
// `mad` (Madness gone off), `freeRise`; once-a-turn marks (`mera`, `deadman`, `hawk`, `pit:<inst>`, `coast:<inst>`,
// `h:<inst>` for a Haunt, `u:<inst>` for an Ongoing ability…), `lasso` (the revised Lasso of Truth's uses).
import type { DcAnswer, DcCont, DcLogEntry, DcOp, DcState } from '../../types/dc'
import { BN_REVISED, revisedIn } from '../../data/dcBnRevised'
import { dcHero, heroesIn } from '../../data/dcCards'
import {
  P, answersOf, ask, attack, baseId, beginTurn, canAct, cardOf, clone, dataList, destroy, discardCard, draw, everyoneFrom,
  foesOf, gain as gainCard, gainWeakness, heroOn, isType, log, optionOf, picked, playBorrowed, rand, remove, revealHands, run, shuffle,
  staysInPlay, takeFromLineUp, takeFromPlayer, toTop, topCards, turnOf,
  knownTopOf, setKnown,
} from './core'
import type { PromptIn } from './core'
import type { DcAbility } from './jld'

// ── The turn's memory, and what the set checks ─────────────────────────────────────────────────────────────────

const memKey = (k: string) => k.replace(/#/g, '_')
const mem = (st: DcState, k: string) => st.turn?.mem?.[memKey(k)] ?? 0
/** The turn's memory, for the revised base set (bnRevised.ts). */
export const bnMem = mem
/** A Haunt in pid's Crypt has gone off this turn (Round B 15b: WENT OFF ✓). */
export const hauntWent = (st: DcState, inst: string) => mem(st, 'h:' + inst) > 0
/** An Ongoing card's once-a-turn ability already used this turn (the TAP pill's USED ✓). */
export const abilityUsed = (st: DcState, inst: string) => mem(st, 'u:' + inst) > 0
export function bnBump(st: DcState, k: string, n = 1) { bump(st, k, n) }
function bump(st: DcState, k: string, n = 1) {
  const t = turnOf(st)
  t.mem = { ...(t.mem ?? {}), [memKey(k)]: mem(st, k) + n }
}
/** Once a turn: true the first time. */
const first = (st: DcState, k: string) => { if (mem(st, k)) return false; bump(st, k); return true }

/** It's pid's turn and it isn't ending: "during your turn" (a First Appearance comes as the turn ends: a foe's turn). */
const ownTurn = (st: DcState, pid: string) => !!st.turn && st.turn.pid === pid && !st.turn.ending
const locationOf = (st: DcState, pid: string, id: string) => P(st, pid).locations.find(l => baseId(l) === id)
/** Every copy of `id` pid has in play, in their Crypt (a Haunt), or in their discard pile. */
const inPlay = (st: DcState, pid: string, id: string) => P(st, pid).locations.filter(l => baseId(l) === id)
const inCrypt = (st: DcState, pid: string, id: string) => (P(st, pid).crypt ?? []).filter(c => baseId(c) === id)
const inPile = (st: DcState, pid: string, id: string) => P(st, pid).discard.filter(c => baseId(c) === id)
const gain = (st: DcState, pid: string, n: number) => { if (n && ownTurn(st, pid)) turnOf(st).power += n }
/** A draw queued after the step under way, so no step draws into a hand it's still going through. */
const drawAfter = (st: DcState, pid: string, src: string) => st.queue.unshift({ k: 'after', pid, draws: 1, srcs: [src] })

/** The Threshold line: 7 cards in the discard pile, 5 with Sector 666. War of Light's Threshold is more cards in your
 *  discard pile than in your deck: a line of one more than the deck. */
export const thresholdLine = (st: DcState, pid: string) => (st.wol ? P(st, pid).deck.length + 1 : locationOf(st, pid, 'bnSector666') ? 5 : 7)
export const threshold = (st: DcState, pid: string) => P(st, pid).discard.length >= thresholdLine(st, pid)

/** Rise on a card in this game: Blackest Night's own, the revised base set's (Doomsday, Solomon Grundy, Swamp Thing),
 *  and, while pid has Central Power Battery in play, every card in their discard pile costing 3 or less (#279); in War
 *  of Light, Black Central Battery does the same. */
export const hasRise = (st: DcState, inst: string, pid?: string) => !!cardOf(inst).rise || (revisedIn(st) && !!BN_REVISED[baseId(inst)]?.rise)
  || (!!pid && !!st.bn && !!locationOf(st, pid, 'bnCentralBattery') && P(st, pid).discard.includes(inst) && cardOf(inst).cost <= 3)

/** Madness (#279): Blackest Night's own, and the revised base set's Arkham inmates. */
const MADNESS = new Set(['bnBlackMask', 'bnSpectralChill', 'bnCountVertigo', 'bnMadHatter'])
const MADNESS_REVISED = new Set(['harleyQuinn', 'scarecrow', 'riddler'])
export const hasMadness = (st: DcState, inst: string) => MADNESS.has(baseId(inst)) || (revisedIn(st) && MADNESS_REVISED.has(baseId(inst)))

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

/** A card pid owns was destroyed on their turn: The Black Racer, Nightshade, and the Haunts that count it. */
export function bnDestroyed(st: DcState, pid: string, inst: string, from?: DcLogEntry['from']) {
  if (!st.bn || !pid || from === 'lineUp' || from === 'mainDeck' || !ownTurn(st, pid)) return
  bump(st, 'dest')
  if (heroOn(st, pid, 'bnBlackRacer')) {
    gain(st, pid, 1)
    if (first(st, 'deadman')) drawAfter(st, pid, inst)
  }
  if (heroOn(st, pid, 'bnNightshade') && first(st, 'shadeD')) gain(st, pid, 1)
  // a Haunt doesn't count its own arrival in the Crypt
  if (revisedIn(st)) for (const d of inCrypt(st, pid, 'doomsday')) if (d !== inst && first(st, 'h:' + d)) { gain(st, pid, 2); log(st, 'ongoing', pid, d) }
  for (const l of inCrypt(st, pid, 'bnLostSoul')) if (l !== inst && first(st, 'h:' + l)) { gain(st, pid, 1); log(st, 'ongoing', pid, l) }
}

/** Gentleman Ghost rises without a discard (#276), and every card does while The Rising Dead's turn lasts (#279). */
const FREE_RISE = new Set(['bnGentlemanGhost'])
export const risesFree = (inst: string, st?: DcState) => FREE_RISE.has(baseId(inst)) || (!!st && mem(st, 'freeRise') > 0)

/** A card pid discarded from their hand on their turn (and, with Tomar-Re, one they surveilled away): The Creeper,
 *  Arkham Files. */
function handDiscard(st: DcState, pid: string, inst: string) {
  bump(st, 'dHand')
  if (heroOn(st, pid, 'bnCreeper')) {
    gain(st, pid, 1)
    if (first(st, 'creeper')) drawAfter(st, pid, 'bnCreeper')
  }
  const files = locationOf(st, pid, 'bnArkhamFiles')
  if (files && first(st, 'files')) {
    const type = cardOf(inst).type
    log(st, 'ongoing', pid, files)
    if (type === 'hero') gain(st, pid, 1)
    else if (type === 'villain') gain(st, pid, 2)
    else if (type === 'superPower') drawAfter(st, pid, files)
    else if (type === 'equipment') st.queue.unshift({ k: 'cont', cont: { card: '_bn', step: 'surveilFor', by: pid, data: { src: files, n: 2 } } })
  }
}

/** A card went into pid's discard pile from their hand or the top of their deck (core.ts's discardCard). On their own
 *  turn it counts, and a card with Madness goes off. */
export function bnDiscarded(st: DcState, pid: string, inst: string, from: 'hand' | 'deck') {
  if (!st.bn || !ownTurn(st, pid)) return
  bump(st, 'dAny')
  if (from === 'hand') handDiscard(st, pid, inst)
  else bump(st, 'dDeck')
  if (!hasMadness(st, inst)) return
  bump(st, 'mad')
  log(st, 'madness', pid, inst)
  if (heroOn(st, pid, 'bnPsychoPirate')) gain(st, pid, 1)
  const arkham = revisedIn(st) ? locationOf(st, pid, 'arkhamAsylum') : undefined
  if (arkham) { gain(st, pid, 1); log(st, 'ongoing', pid, arkham) }
  st.queue.unshift({ k: 'cont', cont: { card: baseId(inst), step: 'madness', by: pid, data: { inst } } })
}

/** A card is played (base.ts's play, before its effect and before it's noted): Star Sapphire, the Haunts that count
 *  Heroes and Villains, Solar Absorption's Kicks, Steel's third Hero. */
export function bnPlayed(st: DcState, pid: string, inst: string) {
  if (!st.bn || !ownTurn(st, pid)) return
  const t = turnOf(st)
  const c = cardOf(inst)
  if (heroOn(st, pid, 'bnStarSapphire') && threshold(st, pid) && first(st, 'mera')) t.power += 2
  if (c.type === 'villain') for (const v of inCrypt(st, pid, 'bnVandalSavage')) if (v !== inst && first(st, 'h:' + v)) { gain(st, pid, 1); log(st, 'ongoing', pid, v) }
  if (c.type === 'hero') for (const s of inCrypt(st, pid, 'bnSuperboy')) if (s !== inst && first(st, 'h:' + s)) { gain(st, pid, 1); log(st, 'ongoing', pid, s) }
  if (c.id === 'kick') gain(st, pid, inPlay(st, pid, 'bnSolarAbsorption').length)
  const steel = locationOf(st, pid, 'bnSteel')
  if (steel && c.type === 'hero' && t.playedIds.filter(id => cardOf(id).type === 'hero').length === 2 && P(st, pid).discard.some(x => isType(x, 'hero'))) {
    log(st, 'ongoing', pid, steel)
    st.queue.push({ k: 'cont', cont: { card: 'bnSteel', step: 'fetch', by: pid } })
  }
}

/** The start of pid's turn (core.ts's beginTurn): Ryut, Black Lantern Ring's Haunt, Killer Croc, Clock Tower. */
export function bnBegan(st: DcState, pid: string) {
  if (!st.bn || !st.players[pid]) return
  const crypt = (P(st, pid).crypt ?? []).length
  for (const r of inPlay(st, pid, 'bnRyut')) if (crypt >= 3) { gain(st, pid, Math.floor(crypt / 3)); log(st, 'ongoing', pid, r) }
  for (const ring of inCrypt(st, pid, 'bnBlackLanternRing')) {
    const top = topCards(st, pid, 1)[0]
    if (top) { log(st, 'ongoing', pid, ring); discardCard(st, pid, top, 'deck') }
  }
  for (const croc of inPlay(st, pid, 'bnKillerCroc')) {
    const hand = P(st, pid).hand
    log(st, 'ongoing', pid, croc)
    if (hand.length) discardCard(st, pid, hand[Math.floor(rand(st) * hand.length)])
    draw(st, pid, 2, croc)
  }
  for (const tower of inPlay(st, pid, 'bnClockTower')) st.queue.push({ k: 'cont', cont: { card: '_bn', step: 'surveilFor', by: pid, data: { src: tower, n: 2 } } })
}

/** A card that stays in play only in this game: the revised Utility Belt (#279). */
export const bnStays = (st: DcState, inst: string) => revisedIn(st) && !!BN_REVISED[baseId(inst)]?.ongoing

/** Play a card from pid's discard pile; afterwards it's destroyed, goes to the bottom of the deck (Restless Spirit,
 *  Utility Belt), or stays played (`keep`: Starro). Hawkman, Nightshade, Gentleman Ghost's Haunt and The Lazarus Pit
 *  count it. The ops to queue, in order. */
function fromPile(st: DcState, pid: string, inst: string, after: 'destroy' | 'bottom' | 'keep'): DcOp[] {
  if (!remove(P(st, pid).discard, inst)) return []
  turnOf(st).played.push(inst)
  log(st, 'replay', pid, inst)
  bump(st, 'pile')
  if (heroOn(st, pid, 'bnHawkman')) {
    gain(st, pid, 1)
    if (ownTurn(st, pid) && first(st, 'hawk')) drawAfter(st, pid, inst)
  }
  if (heroOn(st, pid, 'bnNightshade') && first(st, 'shadeP')) gain(st, pid, 2)
  for (const g of inCrypt(st, pid, 'bnGentlemanGhost')) if (first(st, 'h:' + g)) { gain(st, pid, 1); log(st, 'ongoing', pid, g) }
  for (const pit of inPlay(st, pid, 'bnLazarusPit')) if (first(st, 'pit:' + pit)) { gain(st, pid, 2); log(st, 'ongoing', pid, pit) }
  return [{ k: 'play', pid, inst }, ...(after === 'keep' ? [] : [{ k: 'cont' as const, cont: { card: '_bn', step: after, by: pid, data: { inst } } }])]
}
/** For the revised base set (bnRevised.ts): play a card from the pile. */
export const bnFromPile = fromPile

/** A Rise card rises (its cost paid): Undying Will's Haunt, Black Lantern Emblem in the pile, then it's played and
 *  destroyed. */
function rise(st: DcState, pid: string, inst: string): DcOp[] {
  bump(st, 'rose')
  for (const u of inCrypt(st, pid, 'bnUndyingWill')) if (first(st, 'h:' + u)) { log(st, 'ongoing', pid, u); drawAfter(st, pid, u) }
  for (const e of inPile(st, pid, 'bnBlEmblem')) if (e !== inst && first(st, 'h:' + e)) { gain(st, pid, 2); log(st, 'ongoing', pid, e) }
  return fromPile(st, pid, inst, 'destroy')
}

/** The top card of pid's deck, played (Mad Hatter's Madness, the revised X-Ray Vision). */
function playTop(st: DcState, pid: string) {
  const c = topCards(st, pid, 1)[0]
  if (!c || !remove(P(st, pid).deck, c)) return
  if (staysInPlay(c, st)) P(st, pid).locations.push(c)
  else turnOf(st).played.push(c)
  st.queue.unshift({ k: 'play', pid, inst: c })
}
export const bnPlayTop = playTop

// ── Surveil ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Surveil n for pid: pick which of the top n go to the discard pile, then the order of the rest (when there's an
 *  order to choose); then `then` carries on, told how many went (`binned`) and which (`cards`). Jade's Haunt adds 1
 *  the first time on your turn. */
function surveil(st: DcState, pid: string, n: number, src: string, then?: DcCont) {
  if (ownTurn(st, pid) && inCrypt(st, pid, 'bnJade').length && first(st, 'h:jade')) n += 1
  const top = topCards(st, pid, n)
  // the owner now sees these cards, in this order, on top
  if (top.length) setKnown(P(st, pid), [...top, ...knownTopOf(st, pid).slice(top.length)])
  // a look at your deck: the turn can't be undone back past it (core.ts, undoable)
  if (top.length && st.turn?.pid === pid) bump(st, 'seen')
  if (!top.length) { if (then) st.queue.unshift({ k: 'cont', cont: { ...then, data: { ...(then.data ?? {}), binned: 0, cards: [] } } }); return }
  ask(st, src, pid, { [pid]: {
    kind: 'choose', min: 0, max: top.length, cards: top, verb: 'DISCARD',
    text: `${cardOf(src).name}: surveil ${n}. Put any of these into your discard pile; the rest go back on top.`,
  } }, { card: '_bn', step: 'surveil', by: pid, data: { src, top, ...(then ? { then } : {}) } })
}
/** For the revised base set (bnRevised.ts): surveil, then carry on at `then` with `binned` and `cards`. */
export const bnSurveil = surveil

// ── Rise, The Unburied, and the Ongoing cards' abilities, used from the screen ─────────────────────────────────

/** An Ongoing card's ability: its label, and whether pid can use it now. */
function ongoingAbility(st: DcState, pid: string, inst: string): DcAbility | null {
  const p = P(st, pid)
  const id = baseId(inst)
  const used = mem(st, 'u:' + inst) > 0
  const key = `use:${inst}`
  const hasType = (type: string) => p.hand.some(c => cardOf(c).type === type)
  switch (id) {
    case 'bnZsasz': return { key, source: inst, label: 'Victor Zsasz: discard a card, +1 Power', paid: true, ready: p.hand.length > 0 }
    case 'bnPrecognition': return { key, source: inst, label: 'Precognition: a card on top of your deck, surveil 2', ready: !used && p.hand.length > 0 }
    case 'bnBlackMarket': return { key, source: inst, label: 'Black Market: draw two, discard two', ready: !used }
    case 'bnMadLove': return { key, source: inst, label: 'Mad Love: discard a card for one of another type from your pile', ready: !used && p.hand.length > 0 && p.discard.length > 0 }
    case 'bnRisingDead': return { key, source: inst, label: 'The Rising Dead: destroy it, rise without discarding this turn', ready: true }
    case 'bnEclipso': return { key, source: inst, label: 'Eclipso: destroy a card in your hand, +2 Power', ready: !used && p.hand.length > 0 }
    case 'bnBlackLanternBattery': return { key, source: inst, label: 'Black Lantern Battery: destroy it, destroy up to three and draw', ready: true }
    case 'bnKobra': return { key, source: inst, label: 'Kobra: destroy two cards in your pile, +2 Power', ready: !used && p.discard.length >= 2 }
    case 'bnMountJustice': return { key, source: inst, label: 'Mount Justice: discard a Hero, draw a card', ready: !used && hasType('hero') }
    case 'bnIcebergLounge': return { key, source: inst, label: 'Iceberg Lounge: discard a Villain, gain a Villain', ready: !used && hasType('villain') && st.lineUp.some(c => c && isType(c, 'villain') && cardOf(c).cost <= 4) }
    case 'utilityBelt': return revisedIn(st) ? { key, source: inst, label: 'Utility Belt: play an Equipment from your pile', ready: !used && p.discard.some(c => isType(c, 'equipment')) } : null
  }
  return null
}

/** What pid can do now besides playing and buying: Rise the Rise cards in their discard pile, bring back The
 *  Unburied, and use their Ongoing cards. */
export function bnAbilities(st: DcState, pid: string): DcAbility[] {
  if (!st.bn || !canAct(st, pid)) return []
  const p = P(st, pid)
  const rises: DcAbility[] = [...new Set(p.discard)].filter(c => hasRise(st, c, pid))
    .map(c => risesFree(c, st)
      ? { key: `rise:${c}`, source: c, label: `Rise: play ${cardOf(c).name}`, ready: true }
      : { key: `rise:${c}`, source: c, label: `Rise: discard a card to play ${cardOf(c).name}`, ready: p.hand.length > 0 })
  const dredges: DcAbility[] = [...new Set(inPile(st, pid, 'bnUnburied'))]
    .map(c => ({ key: `dredge:${c}`, source: c, label: 'The Unburied: discard a card, back to your hand, surveil 2', ready: p.hand.length > 0 && !mem(st, 'u:' + c) }))
  const ongoing = p.locations.map(l => ongoingAbility(st, pid, l)).filter((a): a is DcAbility => !!a)
  return [...rises, ...dredges, ...ongoing]
}

/** `rise:<inst>` asks which card pays; `rise:<inst>|<pay>` (the screen's pay step, design 3c) pays with that card at
 *  once, so backing out of the pay step never leaves a question open. A card that rises free is played at once.
 *  `dredge:<inst>` (The Unburied) and `use:<inst>` (an Ongoing card) ask what they need. */
export function activateBnAbility(st: DcState, pid: string, key: string): DcState | null {
  const [base, pay] = key.split('|')
  const a = bnAbilities(st, pid).find(x => x.key === base)
  if (!a || !a.ready) return null
  const s: DcState = clone(st)
  const p = P(s, pid)
  const id = baseId(a.source)
  const choose = (cards: string[], min: number, max: number, text: string, step: string, verb?: string) =>
    ask(s, id, pid, { [pid]: { kind: 'choose', min: Math.min(min, cards.length), max: Math.min(max, cards.length), cards, text, ...(verb ? { verb } : {}) } }, { card: '_bn', step, by: pid, data: { inst: a.source } })
  if (base.startsWith('rise:')) {
    if (risesFree(a.source, s)) s.queue.unshift(...rise(s, pid, a.source))
    else if (pay) {
      if (!p.hand.includes(pay)) return null
      discardCard(s, pid, pay)
      s.queue.unshift(...rise(s, pid, a.source))
    } else choose([...p.hand], 1, 1, `Rise: discard a card from your hand to play ${cardOf(a.source).name} from your discard pile.`, 'rise', 'DISCARD')
    run(s)
    return s
  }
  bump(s, 'u:' + a.source)
  if (base.startsWith('dredge:')) {
    choose([...p.hand], 1, 1, 'The Unburied: discard a card to put The Unburied into your hand, then surveil 2.', 'dredge', 'DISCARD')
    run(s)
    return s
  }
  switch (id) {
    case 'bnZsasz': choose([...p.hand], 1, 1, 'Victor Zsasz: discard a card for +1 Power.', 'zsasz', 'DISCARD'); break
    case 'bnPrecognition': choose([...p.hand], 1, 1, 'Precognition: put a card from your hand on top of your deck, then surveil 2.', 'precog', 'ON TOP'); break
    case 'bnBlackMarket':
      log(s, 'ongoing', pid, a.source)
      draw(s, pid, 2, a.source)
      choose([...p.hand], 2, 2, 'Black Market: discard two cards.', 'discard2', 'DISCARD')
      break
    case 'bnMadLove': choose([...p.hand], 1, 1, 'Mad Love: discard a card; then put a card of a different type from your discard pile into your hand.', 'madLove', 'DISCARD'); break
    case 'bnRisingDead':
      if (!remove(p.locations, a.source)) return null
      destroy(s, pid, a.source, 'locations')
      bump(s, 'freeRise')
      break
    case 'bnEclipso': choose([...p.hand], 1, 1, 'Eclipso: destroy a card in your hand for +2 Power.', 'eclipso', 'DESTROY'); break
    case 'bnBlackLanternBattery':
      if (!remove(p.locations, a.source)) return null
      destroy(s, pid, a.source, 'locations')
      choose([...p.hand, ...p.discard], 0, 3, 'Black Lantern Battery: destroy up to three cards in your hand and/or discard pile, then draw that many.', 'battery', 'DESTROY')
      break
    case 'bnKobra': choose([...p.discard], 2, 2, 'Kobra: destroy two cards in your discard pile for +2 Power.', 'kobra', 'DESTROY'); break
    case 'bnMountJustice': choose(p.hand.filter(c => isType(c, 'hero')), 1, 1, 'Mount Justice: discard a Hero to draw a card.', 'mountJustice', 'DISCARD'); break
    case 'bnIcebergLounge': choose(p.hand.filter(c => isType(c, 'villain')), 1, 1, 'Iceberg Lounge: discard a Villain; then gain a Villain costing 4 or less from the Line-Up.', 'iceberg', 'DISCARD'); break
    case 'utilityBelt': choose(p.discard.filter(c => isType(c, 'equipment')), 1, 1, 'Utility Belt: play an Equipment from your discard pile. Then it goes to the bottom of your deck.', 'belt', 'PLAY'); break
    default: return null
  }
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

/** Where pid plays in the first round (1ST…), counted round the table from the player who took the game's first turn:
 *  not whoever is playing now, who may be further round by the time the draft's last screen is read. Undefined once the
 *  log no longer holds that turn. */
export function playsNth(st: DcState, pid: string): string | undefined {
  const first = st.log.find(e => e.kind === 'turn' && e.count === 1)?.by
  if (!first) return undefined
  const seats = st.seatOrder
  return ['1ST', '2ND', '3RD', '4TH', '5TH'][(seats.indexOf(pid) - seats.indexOf(first) + seats.length) % seats.length]
}

// ── Each card's effect ──────────────────────────────────────────────────────────────────────────────────────────

/** The cards whose effect is only Power or a draw: the base set's table takes them. Ongoing cards that only stay (their
 *  effects are elsewhere) are here with nothing. */
export const BN_SIMPLE: Record<string, { power?: number; draw?: number }> = {
  bnGentlemanGhost: { power: 2 }, bnUndyingWill: { draw: 1 }, bnBlackMask: { power: 1 }, bnSpectralChill: { power: 1 },
  bnCountVertigo: { power: 2 }, bnGraveChill: { power: 2 }, bnWhiteLanternRing: { power: 1 }, bnDove: { power: 2 },
  bnMartianManhunter: { power: 2, draw: 1 }, bnBlMaxLord: { power: 4 },
  bnLazarusPit: {}, bnCoastCity: {}, bnSector666: {}, bnPrecognition: {}, bnTomarRe: {}, bnBlackMarket: {}, bnClockTower: {},
  bnKillerCroc: {}, bnMadLove: {}, bnCentralBattery: {}, bnRisingDead: {}, bnArkhamFiles: {}, bnZsasz: {}, bnKobra: {},
  bnEclipso: {}, bnRyut: {}, bnBlackLanternBattery: {}, bnSolarAbsorption: {}, bnSteel: {}, bnMountJustice: {}, bnIcebergLounge: {},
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
  /** ask the player whose card it is to pick from `cards`, then carry on at `step` (asked as `asker`, the card shown) */
  const choose = (cards: string[], min: number, max: number, text: string, step: string, verb: string, asker = cont.card) => {
    if (!cards.length) return
    ask(st, asker, by, { [by]: { kind: 'choose', min: Math.min(min, cards.length), max: Math.min(max, cards.length), cards, text, verb } }, next(step))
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
  /** the card resolving, and how many others of `type` were played before it this turn ("already played another") */
  const another = (type: string) => { const ids = [...(st.turn?.playedIds ?? [])]; const i = ids.lastIndexOf(cont.card); if (i >= 0) ids.splice(i, 1); return ids.some(id => cardOf(id).type === type) }
  /** the card an ability belongs to, shown on its question */
  const owner = inst ? baseId(inst) : cont.card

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
      // what was binned leaves the known run; the cards kept stay known on top
      if (p) setKnown(p, knownTopOf(st, by).filter(c => !out.includes(c)))
      if (ownTurn(st, by)) {
        bump(st, 'surv')
        if (out.length) bump(st, 'survN', out.length)
        // Tomar-Re: what you surveil away counts as discarded from your hand
        if (locationOf(st, by, 'bnTomarRe')) for (const c of out) handDiscard(st, by, c)
        for (const coast of inPlay(st, by, 'bnCoastCity')) if (first(st, 'coast:' + coast)) { log(st, 'ongoing', by, coast); drawAfter(st, by, coast) }
        if (revisedIn(st) && heroOn(st, by, 'aquaman') && first(st, 'aqua')) gain(st, by, 2)
      }
      if (heroOn(st, by, 'bnAtom')) gain(st, by, out.length)
      log(st, 'surveil', by, src, undefined, { count: out.length })
      const rest = top.filter(c => !out.includes(c))
      const then = cont.data?.then as DcCont | undefined
      const done = { card: '_bn', step: 'surveilled', by, data: { ...(then ? { then } : {}), binned: out.length, cards: out } }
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
        // only what's still in the deck goes back on top: a card that left it meanwhile (milled by an Attack while the
        // answer was awaited) isn't put back, or it would be in two places
        const keep = (order.length === rest.length ? order : rest).filter(c => p.deck.includes(c))
        const tail = knownTopOf(st, by).filter(c => !rest.includes(c))
        p.deck = [...keep, ...p.deck.filter(c => !rest.includes(c))]
        setKnown(p, [...keep, ...tail])
      }
      const then = cont.data?.then as DcCont | undefined
      if (then) st.queue.unshift({ k: 'cont', cont: { ...then, data: { ...(then.data ?? {}), binned, cards: dataList(cont, 'cards') } } })
      return true
    }
    // a surveil an Ongoing card or a Haunt asks for (Clock Tower, Arkham Files)
    case '_bn/surveilFor': surveil(st, by, (cont.data?.n as number) ?? 2, cont.data?.src as string); return true

    // ── Rise, and what follows a card played from the pile ──
    case '_bn/rise': {
      const c = picked(cont, answers, by)[0]
      if (!c || !inst || !p?.discard.includes(inst)) return true
      discardCard(st, by, c)
      st.queue.unshift(...rise(st, by, inst))
      return true
    }
    case '_bn/destroy':
      if (st.turn && inst && remove(st.turn.played, inst)) destroy(st, by, inst, 'played')
      return true
    case '_bn/bottom':
      if (st.turn && inst && p && remove(st.turn.played, inst)) p.deck.push(inst)
      return true

    // ── The Unburied, and the Ongoing cards' abilities (activateBnAbility asked what they need) ──
    case '_bn/dredge': {
      const c = picked(cont, answers, by)[0]
      if (!c || !inst || !p?.discard.includes(inst)) return true
      discardCard(st, by, c)
      if (remove(p.discard, inst)) { p.hand.push(inst); log(st, 'take', by, inst, undefined, { source: inst }) }
      surveil(st, by, 2, inst)
      return true
    }
    case '_bn/zsasz':
      for (const c of picked(cont, answers, by)) if (p?.hand.includes(c)) { discardCard(st, by, c); gain(st, by, 1) }
      return true
    case '_bn/precog': {
      const c = picked(cont, answers, by)[0]
      if (c && p && remove(p.hand, c)) { toTop(st, by, c); log(st, 'topdeck', by, c, undefined, { from: 'hand' }) }
      surveil(st, by, 2, inst ?? 'bnPrecognition')
      return true
    }
    case '_bn/discard2': discardPicked(by, picked(cont, answers, by)); return true
    case '_bn/madLove': {
      const c = picked(cont, answers, by)[0]
      if (!c || !p?.hand.includes(c)) return true
      const type = cardOf(c).type
      discardCard(st, by, c)
      choose(p.discard.filter(x => x !== c && cardOf(x).type !== type), 1, 1, 'Mad Love: put a card of a different type from your discard pile into your hand.', 'madLove2', 'TAKE', owner)
      return true
    }
    case '_bn/madLove2': toHand(picked(cont, answers, by)); return true
    case '_bn/eclipso':
      if (destroyPicked(by, picked(cont, answers, by).filter(c => p?.hand.includes(c)))) gain(st, by, 2)
      return true
    case '_bn/battery': {
      const n = destroyPicked(by, picked(cont, answers, by))
      if (n) draw(st, by, n, inst)
      return true
    }
    case '_bn/kobra': {
      const cs = picked(cont, answers, by).filter(c => p?.discard.includes(c))
      if (cs.length === 2) { destroyPicked(by, cs); gain(st, by, 2) }
      return true
    }
    case '_bn/mountJustice': {
      const c = picked(cont, answers, by)[0]
      if (c && p?.hand.includes(c)) { discardCard(st, by, c); draw(st, by, 1, inst) }
      return true
    }
    case '_bn/iceberg': {
      const c = picked(cont, answers, by)[0]
      if (!c || !p?.hand.includes(c)) return true
      discardCard(st, by, c)
      choose(st.lineUp.filter(x => x && isType(x, 'villain') && cardOf(x).cost <= 4), 1, 1, 'Iceberg Lounge: gain a Villain costing 4 or less from the Line-Up.', 'iceberg2', 'GAIN', owner)
      return true
    }
    case '_bn/iceberg2':
      for (const c of picked(cont, answers, by)) { const slot = takeFromLineUp(st, c); if (slot >= 0) gainCard(st, by, c, 'gain', { from: 'lineUp', slot }) }
      return true
    case '_bn/belt': {
      const c = picked(cont, answers, by)[0]
      if (c) st.queue.unshift(...fromPile(st, by, c, 'bottom'))
      return true
    }
    case 'bnSteel/fetch':
      choose(mine('discard').filter(c => isType(c, 'hero')), 1, 1, 'Steel: your third Hero this turn. Put a Hero from your discard pile into your hand.', 'take', 'TAKE')
      return true
    case 'bnSteel/take': toHand(picked(cont, answers, by)); return true

    // ── Madness: a card discarded from your hand or the top of your deck on your turn ──
    case 'bnBlackMask/madness': power(3); return true
    case 'bnSpectralChill/madness': draw(st, by, 2, inst); return true
    case 'bnCountVertigo/madness': for (const f of foesOf(st, by)) discardRandom(f, 1); return true
    case 'bnMadHatter/madness': playTop(st, by); return true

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
      for (const c of picked(cont, answers, by)) if (p && remove(p.discard, c)) { toTop(st, by, c); log(st, 'topdeck', by, c, undefined, { from: 'discard' }) }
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
      for (const f of hits) discardRandom(f, 1)
      return true
    // ── #279: payoffs that check what happened this turn, and an enabler ──
    // #279 balance: six cheap cards also pay off a card-type deck
    case 'bnUnburied/play': power(1 + (another('hero') ? 1 : 0)); return true
    case 'bnMadHatter/play': power(1 + (another('villain') ? 1 : 0)); return true
    case 'bnLostSoul/play': power(1 + (another('villain') ? 1 : 0)); return true
    case 'bnBlEmblem/play': power(1 + (another('equipment') ? 1 : 0)); return true
    case 'bnJericho/play':
      power(1 + (another('hero') ? 1 : 0))
      draw(st, by, 1, inst)
      choose(mine('hand'), 1, 1, 'Jericho: discard a card.', 'discard', 'DISCARD')
      return true
    case 'bnJericho/discard': discardPicked(by, picked(cont, answers, by)); return true
    case 'bnKyleRayner/play':
      power(1)
      if (mem(st, 'surv')) { power(2); draw(st, by, 1, inst) }
      return true
    case 'bnTalia/play': power(1 + (mem(st, 'pile') ? 3 : 0)); return true
    case 'bnGravedigger/play': power(1 + (mem(st, 'dest') ? 3 : 0)); return true
    case 'bnHush/play': power(Math.min(4, mem(st, 'dAny'))); return true
    case 'bnBrotherBlood/play': power(1 + Math.min(5, new Set(mine('discard').map(c => cardOf(c).type).filter(t => ['hero', 'villain', 'superPower', 'equipment', 'location'].includes(t))).size)); return true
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
      power(1 + (another('equipment') ? 1 : 0))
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
