// DC Origins (docs/games/dc-origins.md): the DC engine's rules for a game of its own. core.ts runs the turn, buying,
// prompts, attacks and undo; this module supplies the set's DcRules, its moves (the abilities on the table, the stacks)
// and what the screens ask of it.
//
// The four engines: the Team (Allies stay in front of you and their Ally — abilities work every turn), Attach
// (Equipment carried by your Super Hero or an Ally, its Equipped — abilities working), Charge (a bank on your Super
// Hero that stays between turns; Charged — needs 3), Corrupt (take a Weakness for a bonus). Allies on the Team, attached
// Equipment and Stays cards are all in the player's `locations`; `team` and `holds` say which is which.
//
// Cards' effects are data (src/data/dcOriginsFx.ts), run step by step here. A step that asks something pauses the
// card: its continuation carries the steps still to run.

import type { DcAnswer, DcCardType, DcCont, DcOp, DcPlayer, DcScore, DcState } from '../../types/dc'
import { PUNCH, VULNERABILITY, WEAKNESS, dcCard } from '../../data/dcCards'
import {
  OR_HEROES, OR_MAIN_DECK, OR_ORIGINS, OR_ORIGINS_PER_PLAYER, OR_STACKS, OR_STARTER_VILLAIN, OR_SUPER_VILLAINS,
  OR_UNKNOWN_ORIGIN, OR_VILLAIN_COUNT, orCardOrNull,
} from '../../data/dcOriginsCards'
import { OR_FX, OR_REWARD } from '../../data/dcOriginsFx'
import type { OrAbility, OrCount, OrEvent, OrFx, OrHit, OrMod, OrScript } from '../../data/dcOriginsFx'
import {
  HAND_SIZE, P, answersOf, ask, attack, baseId, beginTurn, canAct, cardOf, clone, copiesOf, dataList, destroy,
  discardCard, draw, drawRaw, endGame, everyoneFrom, foesOf, gain, log, optionOf, ownedCards, picked, playBorrowed,
  rand, refillLineUp, remove, run, show, shuffle, takeFromLineUp, takeFromPlayer, topCards, turnOf,
} from './core'
import type { DcBuy, DcRules, PromptIn } from './core'

// ── Small helpers ───────────────────────────────────────────────────────────────────────────────────────────────

/** Firebase keys can't hold '#'. */
export const k = (inst: string) => inst.replace(/[.#$[\]/]/g, '_')
const mem = (st: DcState, key: string): number => st.turn?.mem?.[k(key)] ?? 0
function setMem(st: DcState, key: string, v: number) {
  const t = st.turn
  if (!t) return
  t.mem = { ...(t.mem ?? {}), [k(key)]: v }
}
const bump = (st: DcState, key: string, by = 1) => setMem(st, key, mem(st, key) + by)

export const scriptOf = (inst: string): OrScript => OR_FX[baseId(inst)] ?? {}
const nameOf = (inst: string) => cardOf(inst).name
const typesOf = (inst: string): DcCardType[] => {
  const c = cardOf(inst)
  return c.or?.type2 ? [c.type, c.or.type2] : [c.type]
}
const isWeak = (inst: string) => cardOf(inst).type === 'weakness'
const onTurn = (st: DcState, pid: string) => !!st.turn && st.turn.pid === pid

/** A hero's ability: its rules that stand (carrying, the Charge cap) work on any turn; the rest only on its own. Off
 *  while Captain Cold has the hero face down. */
const heroHas = (st: DcState, pid: string, hero: string) => { const p = P(st, pid); return p.hero === hero && !p.heroDown }
const heroNow = (st: DcState, pid: string, hero: string) => heroHas(st, pid, hero) && onTurn(st, pid)

const teamOf = (p: DcPlayer): string[] => (p.team ??= [])
const holdsOf = (p: DcPlayer): Record<string, string> => (p.holds ??= {})
const chargeOnOf = (p: DcPlayer): Record<string, number> => (p.chargeOn ??= {})
const underOf = (p: DcPlayer): Record<string, string[]> => (p.under ??= {})
export const underCards = (p: DcPlayer, inst: string): string[] => [...(p.under?.[k(inst)] ?? [])]

/** The Equipment pid has attached. */
export const attachedOf = (p: DcPlayer): string[] => p.locations.filter(c => p.holds?.[k(c)] !== undefined)
/** Who carries this Equipment: 'hero' or an Ally's instance. */
export const holderOf = (p: DcPlayer, eq: string): string | undefined => p.holds?.[k(eq)]
/** The Equipment this holder carries. */
export const carriedBy = (p: DcPlayer, holder: string): string[] => attachedOf(p).filter(e => holderOf(p, e) === holder)
/** The cards in front of pid that are neither on the Team nor attached: Locations and Stays cards. */
export const staysOf = (p: DcPlayer): string[] => p.locations.filter(c => !(p.team ?? []).includes(c) && p.holds?.[k(c)] === undefined)
export const chargeOnCard = (p: DcPlayer, inst: string): number => p.chargeOn?.[k(inst)] ?? 0
export const bankOf = (p: DcPlayer): number => p.charge ?? 0

/** Every standing rule of a card where it is now (on the Team, attached, or in front of you). */
function abilitiesAt(p: DcPlayer, inst: string): OrAbility[] {
  const s = scriptOf(inst)
  if ((p.team ?? []).includes(inst)) return s.team ?? []
  if (holderOf(p, inst) !== undefined) return s.equipped ?? []
  if (p.locations.includes(inst)) return s.stays ?? []
  return []
}
const mods = (p: DcPlayer, inst: string, mod: OrMod) => abilitiesAt(p, inst).filter((a): a is { mod: OrMod; n?: number } => 'mod' in a && a.mod === mod)
const modCount = (p: DcPlayer, mod: OrMod, among = p.locations) => among.reduce((n, c) => n + mods(p, c, mod).reduce((m, a) => m + (a.n ?? 1), 0), 0)

/** Team slots: 3, more from cards; Belle Reve's extra one only while a Villain is on the Team. */
export function teamSlots(st: DcState, pid: string): number {
  const p = P(st, pid)
  const villains = teamOf(p).some(c => typesOf(c).includes('villain'))
  return 3 + modCount(p, 'teamSlot') + (villains ? modCount(p, 'villainSlot') : 0)
}

/** How many Equipment a holder carries: your Super Hero 2, an Ally 1; more from cards and Batman. */
export function carryOf(st: DcState, pid: string, holder: string): number {
  const p = P(st, pid)
  const own = modCount(p, 'carry', carriedBy(p, holder))
  if (holder === 'hero') return 2 + modCount(p, 'heroCarry') + own
  const self = mods(p, holder, 'carry').reduce((n, a) => n + (a.n ?? 1), 0)
  return 1 + self + own + (heroHas(st, pid, 'orBatman') ? 1 : 0)
}

export function chargeCap(st: DcState, pid: string): number {
  const p = P(st, pid)
  return 6 + modCount(p, 'chargeCap') + (heroHas(st, pid, 'orFlash') ? 2 : 0)
}
const EQUIP_CHARGE_MAX = 4

/** Charge that counts for Charged: the bank, and with the Firestorm Matrix attached, the Charge on Equipment too. */
export function chargeCounted(st: DcState, pid: string): number {
  const p = P(st, pid)
  const onGear = modCount(p, 'equipCharge') ? attachedOf(p).reduce((n, e) => n + chargeOnCard(p, e), 0) : 0
  return bankOf(p) + onGear
}
export const isCharged = (st: DcState, pid: string) => chargeCounted(st, pid) >= 3

/** A player's deck in the rules' sense (the 10-card floor): every card owned except the trophies, the played ones too. */
function deckSize(st: DcState, pid: string): number {
  const p = P(st, pid)
  const played = st.turn?.pid === pid ? st.turn.played.length : 0
  return ownedCards(p).filter(c => !p.scorePile.includes(c)).length + played
}
const FLOOR = 10
const destroyRoom = (st: DcState, pid: string) => Math.max(0, deckSize(st, pid) - FLOOR)

function power(st: DcState, pid: string, n: number) {
  const t = st.turn
  if (!n || !t || t.pid !== pid) return
  t.power += n
}

function addCharge(st: DcState, pid: string, n: number) {
  const p = P(st, pid)
  const before = bankOf(p)
  p.charge = Math.max(0, Math.min(chargeCap(st, pid), before + n))
  if (p.charge !== before) log(st, 'charge', pid, undefined, undefined, { count: p.charge - before })
}

/** Spend n from the bank (the caller checked it's there). The Flash draws on the first spend each turn. */
function spendCharge(st: DcState, pid: string, n: number) {
  const p = P(st, pid)
  p.charge = Math.max(0, bankOf(p) - n)
  log(st, 'charge', pid, undefined, undefined, { count: -n })
  if (heroNow(st, pid, 'orFlash') && !mem(st, 'flashSpend')) { setMem(st, 'flashSpend', 1); draw(st, pid, 1, 'orFlash') }
}

/** Put n Charge on a card (an Ally or an Equipment), up to 4 on an Equipment. Krypto, on another Ally getting some. */
function chargeCard(st: DcState, pid: string, inst: string, n: number) {
  const p = P(st, pid)
  const map = chargeOnOf(p)
  const isGear = holderOf(p, inst) !== undefined
  const before = map[k(inst)] ?? 0
  const next = isGear ? Math.min(EQUIP_CHARGE_MAX, before + n) : before + n
  if (next === before) return
  map[k(inst)] = next
  log(st, 'charge', pid, inst, undefined, { count: next - before })
  if (teamOf(p).includes(inst)) fire(st, pid, 'chargeAlly', inst)
}

const andThen = (st: DcState, cont: DcCont) => st.queue.unshift({ k: 'cont', cont })
const fxCont = (by: string, src: string, fx: OrFx[]): DcCont => ({ card: '_or', step: 'fx', by, data: { src, fx } })
/** Queue cards' steps to run next, in this order. */
const queueFx = (st: DcState, items: { by: string; src: string; fx: OrFx[] }[]) => {
  st.queue.unshift(...items.filter(i => i.fx.length).map(i => ({ k: 'cont' as const, cont: fxCont(i.by, i.src, i.fx) })))
}

// ── Standing abilities going off ────────────────────────────────────────────────────────────────────────────────

/** The cards whose standing rules can go off for pid, in order: Stays cards, the Team, attached Equipment. */
function sourcesOf(p: DcPlayer): string[] {
  return [...staysOf(p), ...teamOf(p), ...attachedOf(p)]
}

/** Something happened to pid: every standing ability waiting for it goes off (each as often as it allows), then the
 *  hero's. `about`: the card it happened to. */
function fire(st: DcState, pid: string, ev: OrEvent, about?: string) {
  const p = P(st, pid)
  const items: { by: string; src: string; fx: OrFx[] }[] = []
  for (const src of sourcesOf(p)) {
    abilitiesAt(p, src).forEach((a, i) => {
      if (!('on' in a) || a.on !== ev) return
      const self = ev === 'moved' || ev === 'returnSelf'
      if (self && src !== about) return
      if (a.other && src === about) return
      if (a.cond === 'teamFull' && teamOf(p).length < teamSlots(st, pid)) return
      if (a.cond === 'attached4' && attachedOf(p).length < 4) return
      const key = `trig:${src}:${i}`
      if (a.max !== undefined && mem(st, key) >= a.max) return
      bump(st, key)
      items.push({ by: pid, src, fx: a.fx })
    })
  }
  queueFx(st, items)
  heroEvent(st, pid, ev, about)
}

function heroEvent(st: DcState, pid: string, ev: OrEvent, about?: string) {
  if (ev === 'join' && about) {
    if (heroNow(st, pid, 'orNightwing') && !mem(st, 'nightwing')) { setMem(st, 'nightwing', 1); draw(st, pid, 1, 'orNightwing') }
    if (heroNow(st, pid, 'orSuperman')) chargeCard(st, pid, about, 1)
  }
  if (ev === 'gainWeakness' && heroHas(st, pid, 'orBlackAdam')) addCharge(st, pid, 1)
}

// ── Setting up ──────────────────────────────────────────────────────────────────────────────────────────────────

export const OR_MIN_PLAYERS = 2
export const OR_MAX_PLAYERS = 5

/** Deal a new game: decks of 6 Punch, 2 Vulnerability and 2 Unknown Origins; the main deck and the Line-Up; the four
 *  stacks; the Origins; Ra's al Ghul on seven others. Then the hero draft (players + 1, the first to pick plays last). */
function setup(s: DcState) {
  const ids = s.seatOrder
  ids.forEach((id, i) => {
    const p = s.players[id]
    p.hero = ''
    p.team = []
    p.holds = {}
    p.charge = 0
    p.chargeOn = {}
    p.under = {}
    p.wkDestroyed = 0
    p.deck = shuffle(s, [...copiesOf(PUNCH, i * 6, 6), ...copiesOf(VULNERABILITY, i * 2, 2), ...copiesOf(OR_UNKNOWN_ORIGIN, i * 2, 2)])
    drawRaw(s, id, HAND_SIZE)
  })
  s.mainDeck = shuffle(s, OR_MAIN_DECK.flatMap(c => copiesOf(c)))
  const [sidekick, henchman, kick, gadget] = OR_STACKS
  s.kicks = copiesOf(kick)
  s.stacks = { [sidekick.id]: copiesOf(sidekick), [henchman.id]: copiesOf(henchman), [gadget.id]: copiesOf(gadget) }
  s.originPiles = Object.fromEntries(OR_ORIGINS.map(o => [o.id, copiesOf(o, 0, OR_ORIGINS_PER_PLAYER * ids.length)]))
  s.weaknesses = copiesOf(WEAKNESS)
  const others = shuffle(s, OR_SUPER_VILLAINS.filter(c => c.id !== OR_STARTER_VILLAIN).map(c => `${c.id}#0`))
  s.superVillains = [`${OR_STARTER_VILLAIN}#0`, ...others.slice(0, OR_VILLAIN_COUNT - 1)]
  s.svFaceUp = true
  refillLineUp(s)
  s.log = []
  s.logCount = 0
  const pool = shuffle(s, OR_HEROES.map(h => h.id)).slice(0, ids.length + 1)
  const firstUp = ids[Math.floor(rand(s) * ids.length)]
  askDraft(s, everyoneFrom(s, firstUp).reverse(), 0, pool)
}

const ordinal = (n: number) => ['first', 'second', 'third', 'fourth', 'fifth'][n - 1] ?? `${n}th`

function askDraft(st: DcState, order: string[], i: number, pool: string[]) {
  const taken = new Set(st.seatOrder.map(id => P(st, id).hero).filter(Boolean))
  const left = pool.filter(h => !taken.has(h))
  const plays = order.length - i
  ask(st, '_draft', '', { [order[i]]: {
    kind: 'option', min: 1, max: 1, cards: [],
    options: left.map(h => ({ id: h, label: OR_HEROES.find(x => x.id === h)?.name ?? h })),
    text: `Pick your hero. You'll play ${plays === 1 ? 'first' : plays === order.length ? 'last' : `${ordinal(plays)} of ${order.length}`}.`,
  } }, { card: '_draft', step: 'pick', by: '', data: { order, i, pool } })
}

// ── Playing ─────────────────────────────────────────────────────────────────────────────────────────────────────

function canAlly(st: DcState, pid: string, inst: string): boolean {
  const s = scriptOf(inst)
  return !!s.ally || !!s.either || (cardOf(inst).type === 'villain' && heroHas(st, pid, 'orWonderWoman'))
}
const canAttach = (inst: string) => !!scriptOf(inst).attach || !!scriptOf(inst).either

function play(st: DcState, pid: string, inst: string) {
  const t = turnOf(st)
  const c = cardOf(inst)
  const p0 = t.power
  const types: DcCardType[] = baseId(inst) === 'orMetamorpho' ? ['hero', 'villain', 'superPower', 'equipment'] : typesOf(inst)
  t.playedIds.push(c.id)
  t.playedInsts.push(inst)
  for (const ty of types) if (!t.types.includes(ty)) t.types.push(ty)
  log(st, 'play', pid, inst)
  const borrowed = t.borrowed.some(b => b.inst === inst)
  const ops: DcOp[] = []
  // a Weakness played by Clayface's rule
  if (isWeak(inst)) ops.push({ k: 'cont', cont: fxCont(pid, inst, [{ op: 'power', n: 2 }]) })
  else ops.push({ k: 'cont', cont: fxCont(pid, inst, scriptOf(inst).fx ?? []) })
  if (!borrowed) ops.push({ k: 'cont', cont: { card: '_or', step: 'place', by: pid, data: { src: inst } } })
  ops.push({ k: 'cont', cont: { card: '_or', step: 'played', by: pid, data: { src: inst, hero: types.includes('hero') ? 1 : 0, equip: types.includes('equipment') ? 1 : 0 } } })
  ops.push({ k: 'after', pid, draws: 0, logN: st.logCount, p0 })
  st.queue.unshift(...ops)
}

/** After its play text: an Ally may join the Team, an Equipment may be attached (a card that's either, one of them). */
function askPlace(st: DcState, pid: string, inst: string) {
  const t = turnOf(st)
  if (!t.played.includes(inst)) return
  const p = P(st, pid)
  const options: { id: string; label: string }[] = []
  if (canAlly(st, pid, inst)) {
    const full = teamOf(p).length >= teamSlots(st, pid)
    options.push({ id: 'join', label: full ? 'Join your Team (it\'s full: make room)' : 'Join your Team' })
  }
  if (canAttach(inst)) {
    for (const h of ['hero', ...teamOf(p)]) {
      const full = carriedBy(p, h).length >= carryOf(st, pid, h)
      const who = h === 'hero' ? 'your Super Hero' : nameOf(h)
      options.push({ id: `attach:${h}`, label: `Attach to ${who}${full ? ' (full: replace one)' : ''}` })
    }
  }
  if (!options.length) return
  options.push({ id: 'none', label: 'Leave it with the cards you played' })
  ask(st, baseId(inst), pid, { [pid]: {
    kind: 'option', min: 1, max: 1, cards: [], show: [inst], options,
    text: `${nameOf(inst)}: put it on your Team, attach it, or leave it?`,
  } }, { card: '_or', step: 'placed', by: pid, data: { src: inst } })
}

/** An Ally joins pid's Team: what joining does, then whatever goes off for it, then making room if the Team is full. */
function join(st: DcState, pid: string, inst: string) {
  const p = P(st, pid)
  remove(turnOf(st).played, inst)
  if (!p.locations.includes(inst)) p.locations.push(inst)
  teamOf(p).push(inst)
  bump(st, 'joined')
  log(st, 'join', pid, inst)
  // making room waits behind joining's effects
  andThen(st, { card: '_or', step: 'room', by: pid })
  fire(st, pid, 'join', inst)
  const j = scriptOf(inst).join
  if (j) queueFx(st, [{ by: pid, src: inst, fx: j }])
}

function askRoom(st: DcState, pid: string) {
  const p = P(st, pid)
  if (teamOf(p).length <= teamSlots(st, pid)) return
  ask(st, '_or', pid, { [pid]: {
    kind: 'choose', min: 1, max: 1, cards: [...teamOf(p)], verb: 'DISCARD',
    text: `Your Team has ${teamSlots(st, pid)} slots: discard one of these Allies to make room.`,
  } }, { card: '_or', step: 'roomPicked', by: pid })
}

/** An Ally leaves the Team: to the hand, the discard pile or destroyed. Its Equipment goes to the discard pile (the
 *  Bat-Signal moves on), the Weaknesses under it are destroyed, its Charge is gone (Supergirl cashes hers). */
function leave(st: DcState, pid: string, inst: string, to: 'hand' | 'discard' | 'destroy') {
  const p = P(st, pid)
  if (!teamOf(p).includes(inst)) return
  remove(teamOf(p), inst)
  remove(p.locations, inst)
  const charge = chargeOnCard(p, inst)
  const under = underCards(p, inst)
  // its Equipment
  for (const eq of carriedBy(p, inst)) {
    delete holdsOf(p)[k(eq)]
    const signal = scriptOf(eq).equipped?.some(a => 'mod' in a && a.mod === 'signal')
    const to2 = signal ? ['hero', ...teamOf(p)].find(h => carriedBy(p, h).length < carryOf(st, pid, h)) : undefined
    if (to2) { holdsOf(p)[k(eq)] = to2; log(st, 'move', pid, eq, to2) }
    else { remove(p.locations, eq); delete chargeOnOf(p)[k(eq)]; p.discard.push(eq) }
  }
  // the Weaknesses under it
  for (const w of under) { destroy(st, pid, w, 'locations'); p.wkDestroyed = (p.wkDestroyed ?? 0) + 1 }
  delete underOf(p)[k(inst)]
  if (to === 'hand') {
    for (const a of scriptOf(inst).team ?? []) if ('on' in a && a.on === 'returnSelf') power(st, pid, 2 * charge)
    p.hand.push(inst)
  } else if (to === 'discard') p.discard.push(inst)
  else destroy(st, pid, inst, 'locations')
  delete chargeOnOf(p)[k(inst)]
  log(st, 'leave', pid, inst, to === 'destroy' ? 'destroyed' : to)
  fire(st, pid, 'leave', inst)
  if (under.length) fire(st, pid, 'leaveUnder', inst)
  if (to === 'hand') {
    fire(st, pid, 'returnAlly', inst)
    if (charge) fire(st, pid, 'returnCharged', inst)
  }
}

/** An Equipment attached to a holder; making room on it if it's full. */
function attachTo(st: DcState, pid: string, eq: string, holder: string) {
  const p = P(st, pid)
  remove(turnOf(st).played, eq)
  if (!p.locations.includes(eq)) p.locations.push(eq)
  holdsOf(p)[k(eq)] = holder
  log(st, 'attach', pid, eq, holder)
  andThen(st, { card: '_or', step: 'holderRoom', by: pid, data: { holder } })
  fire(st, pid, 'attach', eq)
  const on = scriptOf(eq).onAttach
  if (on) queueFx(st, [{ by: pid, src: eq, fx: on }])
}

function detach(st: DcState, pid: string, eq: string, to: 'hand' | 'discard') {
  const p = P(st, pid)
  if (holderOf(p, eq) === undefined) return
  delete holdsOf(p)[k(eq)]
  delete chargeOnOf(p)[k(eq)]
  remove(p.locations, eq)
  for (const w of underCards(p, eq)) { destroy(st, pid, w, 'locations'); p.wkDestroyed = (p.wkDestroyed ?? 0) + 1 }
  delete underOf(p)[k(eq)]
  if (to === 'hand') p.hand.push(eq)
  else p.discard.push(eq)
  log(st, 'discard', pid, eq, undefined, { from: 'locations' })
}

function moveGear(st: DcState, pid: string, eq: string, to: string) {
  const p = P(st, pid)
  if (holderOf(p, eq) === undefined || holderOf(p, eq) === to) return
  holdsOf(p)[k(eq)] = to
  log(st, 'move', pid, eq, to)
  fire(st, pid, 'move', eq)
  fire(st, pid, 'moved', eq)
}
const holdersWithRoom = (st: DcState, pid: string, except?: string) =>
  ['hero', ...teamOf(P(st, pid))].filter(h => h !== except && carriedBy(P(st, pid), h).length < carryOf(st, pid, h))
const holderLabel = (h: string) => (h === 'hero' ? 'your Super Hero' : nameOf(h))

/** pid gains a Weakness: into the discard pile, or under Red Hood on their own turn. What goes off for it. */
function gainWeakness(st: DcState, pid: string, onTop = false): string | null {
  const w = st.weaknesses.pop()
  if (!w) return null
  const p = P(st, pid)
  const red = onTurn(st, pid) && teamOf(p).find(c => mods(p, c, 'weaknessUnder').length)
  if (red && !onTop) { (underOf(p)[k(red)] ??= []).push(w); log(st, 'gain', pid, w, red, { from: 'weakness' }) }
  else {
    if (onTop) p.deck.unshift(w)
    else p.discard.push(w)
    log(st, 'gain', pid, w, undefined, { from: 'weakness' })
  }
  if (onTurn(st, pid)) bump(st, 'wkGained')
  // Black Canary: a foe gaining a Weakness during her turn
  const t = st.turn
  if (t && t.pid !== pid && heroNow(st, t.pid, 'orBlackCanary') && mem(st, 'canary') < 3) { bump(st, 'canary'); t.power += 1 }
  fire(st, pid, 'gainWeakness', w)
  return w
}

/** Destroy a card pid owns from where it is (hand, discard pile, deck): the destroyed pile, and Black Canary's count. */
function destroyOwn(st: DcState, pid: string, inst: string) {
  const p = P(st, pid)
  const from = takeFromPlayer(p, inst)
  if (!from) return false
  destroy(st, pid, inst, from)
  if (isWeak(inst)) p.wkDestroyed = (p.wkDestroyed ?? 0) + 1
  return true
}

/** Gain a card without buying it (from the Line-Up): the Iceberg Lounge. */
function gainFree(st: DcState, pid: string, inst: string) {
  const slot = takeFromLineUp(st, inst)
  setMem(st, 'freeGain', 1)
  gain(st, pid, inst, 'gain', { from: 'lineUp', slot })
  setMem(st, 'freeGain', 0)
  fire(st, pid, 'gainFree', inst)
}

// ── Counting ────────────────────────────────────────────────────────────────────────────────────────────────────

function count(st: DcState, pid: string, what: OrCount, src: string): number {
  const p = P(st, pid)
  const team = teamOf(p)
  const owned = ownedCards(p)
  switch (what) {
    case 'allies': return team.length
    case 'otherAllies': return team.filter(c => c !== src).length
    case 'joinedTurn': return mem(st, 'joined')
    case 'attached': return attachedOf(p).length
    case 'otherAttached': return attachedOf(p).filter(c => c !== src).length
    case 'charge': return bankOf(p)
    case 'weaknessDiscard': return p.discard.filter(isWeak).length
    case 'weaknessOwned': return owned.filter(isWeak).length
    case 'weaknessGainedTurn': return mem(st, 'wkGained')
    case 'alliesWithCharge': return team.filter(c => chargeOnCard(p, c) > 0).length
    case 'underAllies': return team.reduce((n, c) => n + underCards(p, c).length, 0)
    case 'underSelf': return underCards(p, src).length
    case 'chargeOnSelf': return chargeOnCard(p, src)
  }
}

// ── Running a card's steps ──────────────────────────────────────────────────────────────────────────────────────

/** Run steps in order, pausing at the first that asks something (its continuation carries the rest). */
function runFx(st: DcState, by: string, src: string, fx: OrFx[]) {
  for (let i = 0; i < fx.length; i++) {
    const f = fx[i]
    const rest = fx.slice(i + 1)
    const goOn = (step: string, data: Record<string, unknown> = {}): DcCont => ({ card: '_or', step, by, data: { src, rest, ...data } })
    const p = P(st, by)
    const choose = (cards: string[], min: number, max: number, text: string, step: string, verb: string, data: Record<string, unknown> = {}) =>
      ask(st, baseId(src), by, { [by]: { kind: 'choose', cards, min, max, text, verb } }, goOn(step, data))
    switch (f.op) {
      case 'power': power(st, by, f.n); continue
      case 'draw': draw(st, by, f.n, src); continue
      case 'charge': addCharge(st, by, f.n); continue
      case 'per': {
        const n = Math.min(f.max ?? Infinity, count(st, by, f.count, src) * f.n)
        if (f.draw) { if (n) draw(st, by, n, src) } else if (f.charge) addCharge(st, by, n)
        else power(st, by, n)
        continue
      }
      case 'charged': if (isCharged(st, by)) return runFx(st, by, src, [...f.then, ...rest]); continue
      case 'chargeOn': {
        if (f.target === 'self') { chargeCard(st, by, src, f.n); continue }
        const allies = teamOf(p).filter(c => f.target !== 'otherAlly' || c !== src)
        const options = [...(f.target === 'allyOrHero' ? [{ id: 'hero', label: 'Your Super Hero' }] : []), ...allies.map(c => ({ id: c, label: nameOf(c) }))]
        if (!options.length) continue
        return ask(st, baseId(src), by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], options, text: `${nameOf(src)}: put ${f.n} Charge on which?` } },
          goOn('chargeOnPicked', { n: f.n }))
      }
      case 'spend': {
        if (bankOf(p) < f.n) continue
        return ask(st, baseId(src), by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [src],
          options: [{ id: 'yes', label: `Spend ${f.n} Charge` }, { id: 'no', label: 'Don\'t' }],
          text: `${nameOf(src)}: spend ${f.n} Charge? You have ${bankOf(p)}.` } }, goOn('spendPicked', { n: f.n, then: f.then }))
      }
      case 'spendUpTo': {
        const most = Math.min(f.n, bankOf(p))
        if (!most) continue
        const options = Array.from({ length: most + 1 }, (_, n) => ({ id: String(most - n), label: most - n ? `Spend ${most - n} Charge` : 'Spend none' }))
        return ask(st, baseId(src), by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [src], options,
          text: `${nameOf(src)}: spend how much Charge? You have ${bankOf(p)}.` } }, goOn('spendUpToPicked', { each: f.each }))
      }
      case 'spendAll': {
        const n = Math.min(f.max, bankOf(p))
        if (!n) continue
        spendCharge(st, by, n)
        return runFx(st, by, src, [...Array.from({ length: n }, () => f.each).flat(), ...rest])
      }
      case 'corrupt': {
        const free = !!mem(st, 'berserk')
        if (!free && !st.weaknesses.length) continue
        return ask(st, baseId(src), by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [src],
          options: [{ id: 'yes', label: free ? 'Corrupt (no Weakness: Berserk)' : 'Corrupt: gain a Weakness' }, { id: 'no', label: 'Don\'t' }],
          text: `${nameOf(src)} · Corrupt: gain a Weakness for the bonus?` } }, goOn('corruptPicked', { then: f.then }))
      }
      case 'loot': {
        draw(st, by, f.draw, src)
        if (!p.hand.length) continue
        return choose([...p.hand], Math.min(f.discard, p.hand.length), f.discard, `${nameOf(src)}: discard ${f.discard === 1 ? 'a card' : `${f.discard} cards`}.`, 'discardPicked', 'DISCARD')
      }
      case 'mayDiscard':
        if (!p.hand.length) continue
        return choose([...p.hand], 0, 1, `${nameOf(src)}: you may discard a card.`, 'mayDiscardPicked', 'DISCARD', { then: f.then })
      case 'destroy': {
        const pool = [...(f.from !== 'discard' ? p.hand : []), ...(f.from !== 'hand' ? p.discard : [])].filter(c => c !== src && (!f.weakness || isWeak(c)))
        const max = Math.min(f.n, destroyRoom(st, by), pool.length)
        if (!max) continue
        const what = f.weakness ? (f.n === 1 ? 'a Weakness' : `up to ${f.n} Weaknesses`) : (f.n === 1 ? 'a card' : `up to ${f.n} cards`)
        const where = f.from === 'hand' ? 'your hand' : f.from === 'discard' ? 'your discard pile' : 'your hand or discard pile'
        return choose(pool, f.must ? max : 0, max, `${nameOf(src)}: destroy ${what} from ${where}.`, 'destroyPicked', 'DESTROY', { each: f.each ?? [] })
      }
      case 'gain': {
        const pool = st.lineUp.filter(c => c && cardOf(c).cost <= f.maxCost && (!f.types || typesOf(c).some(t => f.types!.includes(t))))
        if (!pool.length) continue
        return choose(pool, 0, 1, `${nameOf(src)}: gain a card costing ${f.maxCost} or less from the Line-Up.`, 'gainPicked', 'GAIN')
      }
      case 'fromDiscard': {
        const pool = p.discard.filter(c => (f.kind === 'ally' ? canAlly(st, by, c) : typesOf(c).includes(f.kind)))
        if (!pool.length) continue
        return choose(pool, 0, 1, `${nameOf(src)}: put a card from your discard pile into your hand.`, 'toHandPicked', 'TAKE')
      }
      case 'returnAlly': {
        const pool = teamOf(p).filter(c => !f.other || c !== src)
        if (!pool.length) continue
        return choose(pool, f.any ? 0 : 1, f.any ? pool.length : 1, `${nameOf(src)}: return ${f.any ? 'any number of Allies' : 'an Ally'} to your hand.`, 'returnPicked', 'RETURN', { each: f.each ?? [] })
      }
      case 'attack': {
        attack(st, by, baseId(src), foesOf(st, by), 'hit', { hit: f.hit, src })
        continue
      }
      case 'special': {
        if (special(st, by, src, f.id, rest)) return
        continue
      }
    }
  }
}

/** A card's rule of its own. True when it asked something (it carries on with `rest` itself). */
function special(st: DcState, by: string, src: string, id: string, rest: OrFx[]): boolean {
  const p = P(st, by)
  const goOn = (step: string, data: Record<string, unknown> = {}): DcCont => ({ card: '_or', step, by, data: { src, rest, ...data } })
  const askOne = (prompt: PromptIn, step: string, data: Record<string, unknown> = {}) => { ask(st, baseId(src), by, { [by]: prompt }, goOn(step, data)); return true }
  const choose = (cards: string[], min: number, max: number, text: string, step: string, verb: string, data: Record<string, unknown> = {}) =>
    (cards.length ? askOne({ kind: 'choose', cards, min, max, text, verb }, step, data) : false)
  const gear = attachedOf(p)
  switch (id) {
    case 'jonn': {
      const others = teamOf(p).filter(c => c !== src)
      queueFx(st, [...others.map(c => ({ by, src: c, fx: scriptOf(c).fx ?? [] })), { by, src, fx: rest }])
      return true
    }
    case 'nthDestroy': case 'nthDiscard': {
      const top = topCards(st, by, 1)[0]
      if (!top) return false
      const destroyIt = id === 'nthDestroy'
      if (destroyIt && !destroyRoom(st, by)) return false
      return askOne({ kind: 'option', min: 1, max: 1, cards: [], show: [top],
        options: [{ id: 'yes', label: destroyIt ? `Destroy ${nameOf(top)}` : `Discard ${nameOf(top)}` }, { id: 'no', label: 'Leave it on top' }],
        text: `${nameOf(src)}: the top card of your deck is ${nameOf(top)}.` }, 'nthPicked', { top, destroy: destroyIt })
    }
    case 'returnGear': return choose(gear, 1, 1, `${nameOf(src)}: return one of your attached Equipment to your hand.`, 'returnGearPicked', 'RETURN')
    case 'explosiveGel': return choose(gear, 0, gear.length, `${nameOf(src)}: discard any number of your attached Equipment, +3 Power for each.`, 'gelPicked', 'DISCARD')
    case 'omac': {
      queueFx(st, [...gear.map(eq => ({ by, src: eq, fx: startFx(p, eq) })), { by, src, fx: rest }])
      return true
    }
    case 'telepathy': {
      const top = topCards(st, by, 2)
      if (!top.length) return false
      return choose(top, 1, 1, `${nameOf(src)}: put one into your hand; the other goes to your discard pile.`, 'telepathyPicked', 'TAKE', { top })
    }
    case 'constantine': {
      const top = topCards(st, by, 3)
      if (!top.length) return false
      return choose(top, 1, 1, `${nameOf(src)}: put one into your hand; the rest go to your discard pile.`, 'telepathyPicked', 'TAKE', { top })
    }
    case 'hearing': {
      const top = topCards(st, by, 3)
      if (top.length < 2) return false
      setMem(st, 'seen', mem(st, 'seen') + 1)
      return askOne({ kind: 'choose', cards: top, min: top.length, max: top.length, ordered: true, verb: 'ORDER',
        text: `${nameOf(src)}: put them back in any order. The first you pick goes on top.` }, 'hearingPicked', { top })
    }
    case 'xray': {
      const shown: string[] = []
      for (const f of foesOf(st, by)) { const top = topCards(st, f, 1)[0]; if (top) { show(st, f, top, src); shown.push(top) } }
      const pool = shown.filter(c => cardOf(c).type !== 'location' && !isWeak(c))
      return choose(pool, 0, 1, `${nameOf(src)}: play one of these for its text; it goes back.`, 'copyPicked', 'PLAY')
    }
    case 'shapeshift': {
      const pool = st.lineUp.filter(c => c && cardOf(c).type !== 'location')
      return choose(pool, 0, 1, `${nameOf(src)}: the play text of one of these happens for you.`, 'copyPicked', 'COPY')
    }
    case 'emerald': {
      const pool = st.lineUp.filter(c => c && cardOf(c).type !== 'location')
      return choose(pool, 0, 1, `${nameOf(src)}: play a card from the Line-Up, then it goes back.`, 'emeraldPicked', 'PLAY')
    }
    case 'phasing': setMem(st, `phase:${src}`, 1); return false
    case 'foesDiscardRandom': {
      for (const f of foesOf(st, by)) { const h = P(st, f).hand; if (h.length) discardCard(st, f, h[Math.floor(rand(st) * h.length)]) }
      return false
    }
    case 'foesWeakness': for (const f of foesOf(st, by)) gainWeakness(st, f); return false
    case 'ivy': {
      const pool = p.hand.filter(isWeak)
      return choose(pool, 0, 1, `${nameOf(src)}: you may put a Weakness from your hand on top of a foe's deck.`, 'ivyPicked', 'GIVE')
    }
    case 'freeze': {
      const pool = [...p.hand, ...p.discard].filter(isWeak)
      return choose(pool, 0, 1, `${nameOf(src)}: you may put a Weakness from your hand or discard pile into a foe's discard pile.`, 'freezePicked', 'GIVE')
    }
    case 'penguin': {
      draw(st, by, 2, src)
      if (!p.hand.length) return false
      return choose([...p.hand], Math.min(2, p.hand.length), 2, `${nameOf(src)}: discard two cards. +1 Power for each Weakness.`, 'penguinPicked', 'DISCARD')
    }
    case 'hugo': return choose(p.hand.filter(isWeak), 0, p.hand.filter(isWeak).length, `${nameOf(src)}: discard any number of Weaknesses: draw a card and +1 Power for each.`, 'hugoPicked', 'DISCARD')
    case 'clayface': setMem(st, 'clayface', 1); return false
    case 'berserk': setMem(st, 'berserk', 1); return false
    case 'equipDiscount': bump(st, 'eqDisc', 2); return false
    case 'absorb': case 'overclock': {
      const most = id === 'absorb' ? 2 : 3
      if (!gear.length || (id === 'absorb' && !bankOf(p))) return false
      return choose(gear, 1, 1, `${nameOf(src)}: move up to ${most} Charge from your Super Hero onto which Equipment?`, 'chargeGearPicked', 'CHARGE', { most, plus: id === 'overclock' ? 1 : 0 })
    }
    case 'discharge': {
      const pool = gear.filter(e => chargeOnCard(p, e) > 0)
      return choose(pool, 1, 1, `${nameOf(src)}: remove all the Charge from one Equipment, +2 Power for each.`, 'dischargePicked', 'DISCHARGE')
    }
    case 'refire': {
      const pool = gear.filter(e => e !== src && startFx(p, e).length)
      return choose(pool, 1, 1, `${nameOf(src)}: which Equipment's ability happens again?`, 'refirePicked', 'FIRE')
    }
    case 'starLabs': {
      const pool = gear.filter(e => chargeOnCard(p, e) < EQUIP_CHARGE_MAX)
      return choose(pool, Math.min(2, pool.length), 2, `${nameOf(src)}: put 1 Charge on each of up to two Equipment.`, 'starLabsPicked', 'CHARGE')
    }
    case 'share': {
      const pool = bankOf(p) ? teamOf(p) : []
      if (!pool.length) { power(st, by, count(st, by, 'alliesWithCharge', src)); return false }
      return choose(pool, 0, 1, `${nameOf(src)}: you may move all your Charge onto an Ally.`, 'sharePicked', 'CHARGE')
    }
    case 'lantern': return lanternSpecial(st, by)
    case 'lastUnder': {
      const w = [...p.discard].reverse().find(isWeak)
      const allies = teamOf(p)
      if (!w || !allies.length) return false
      return choose(allies, 1, 1, `${nameOf(src)}: put that Weakness under which Ally?`, 'underPicked', 'HOLD', { cards: [w] })
    }
    case 'underOne': {
      const pool = [...p.hand, ...p.discard].filter(isWeak)
      return choose(pool, 1, 1, `${nameOf(src)}: put a Weakness from your hand or discard pile under ${nameOf(src)}.`, 'underSelfPicked', 'HOLD')
    }
    case 'underTwo': {
      const pool = p.discard.filter(isWeak)
      return choose(pool, 0, 2, `${nameOf(src)}: put up to two Weaknesses from your discard pile under ${nameOf(src)}.`, 'underSelfPicked', 'HOLD')
    }
    case 'underOneHand': {
      const pool = p.hand.filter(isWeak)
      return choose(pool, 0, 1, `${nameOf(src)}: put a Weakness from your hand under it.`, 'underSelfPicked', 'HOLD')
    }
    case 'jason': return choose(teamOf(p), 1, 1, `${nameOf(src)}: return an Ally to your hand. +2 Power and a card for each Weakness under it.`, 'jasonPicked', 'RETURN')
    case 'intergang': return choose(gear, 0, 1, `${nameOf(src)}: discard one of your attached Equipment to gain a card costing up to 2 more.`, 'intergangPicked', 'DISCARD')
    case 'topFromHand': return choose([...p.hand], 1, 1, `${nameOf(src)}: put a card from your hand on top of your deck.`, 'topPicked', 'TOP')
    case 'unknownOrigin': {
      const t = st.turn
      const piles = st.originPiles ?? {}
      const can = !!t && t.pid === by && t.power >= 3 && Object.values(piles).some(x => x.length)
      if (!can) { power(st, by, 1); return false }
      return askOne({ kind: 'option', min: 1, max: 1, cards: [], show: [src],
        options: [{ id: 'power', label: '+1 Power' }, { id: 'transform', label: 'Pay 3 Power: transform it' }],
        text: 'Unknown Origin: +1 Power, or pay 3 Power to become one of the four Origins?' }, 'originPicked')
    }
    case 'newLineUp': {
      st.mainDeck.push(...st.lineUp.filter(Boolean))
      st.lineUp = st.lineUp.map(() => '')
      refillLineUp(st)
      return false
    }
  }
  return false
}

/** The "at the start of your turn" steps of a card where it is (OMAC and the Battle Suit fire them again). */
function startFx(p: DcPlayer, inst: string): OrFx[] {
  return abilitiesAt(p, inst).flatMap(a => ('on' in a && a.on === 'start' ? a.fx : []))
}

// ── The steps a prompt waits on ─────────────────────────────────────────────────────────────────────────────────

function orStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const by = cont.by
  const p = by ? P(st, by) : undefined
  const src = (cont.data?.src as string) ?? ''
  const rest = (cont.data?.rest as OrFx[] | undefined) ?? []
  const goOn = (more: OrFx[] = []) => queueFx(st, [{ by, src, fx: [...more, ...rest] }])
  const got = () => picked(cont, answers, by)
  const opt = () => optionOf(cont, answers, by)
  switch (cont.step) {
    case 'fx': return runFx(st, by, src, (cont.data?.fx as OrFx[]) ?? [])
    case 'place': return askPlace(st, by, src)
    case 'placed': {
      const o = opt() ?? 'none'
      if (o === 'join') return join(st, by, src)
      if (o.startsWith('attach:')) return attachTo(st, by, src, o.slice(7))
      return
    }
    case 'played': {
      if (cont.data?.hero) fire(st, by, 'playHero', src)
      if (cont.data?.equip) fire(st, by, 'playEquip', src)
      return
    }
    case 'room': return askRoom(st, by)
    case 'roomPicked': { const c = got()[0] ?? teamOf(p!)[0]; if (c) leave(st, by, c, 'discard'); return }
    case 'holderRoom': {
      const holder = cont.data?.holder as string
      const on = carriedBy(p!, holder)
      if (on.length <= carryOf(st, by, holder)) return
      return ask(st, '_or', by, { [by]: { kind: 'choose', min: 1, max: 1, cards: on, verb: 'DISCARD',
        text: `${holderLabel(holder)} can carry ${carryOf(st, by, holder)}: discard one of these.` } }, { card: '_or', step: 'holderRoomPicked', by })
    }
    case 'holderRoomPicked': { const c = got()[0]; if (c) detach(st, by, c, 'discard'); return }
    case 'chargeOnPicked': {
      const o = opt()
      const n = (cont.data?.n as number) ?? 0
      if (o === 'hero') addCharge(st, by, n)
      else if (o) chargeCard(st, by, o, n)
      return goOn()
    }
    case 'spendPicked': {
      if (opt() === 'yes' && bankOf(p!) >= ((cont.data?.n as number) ?? 0)) { spendCharge(st, by, cont.data?.n as number); return goOn((cont.data?.then as OrFx[]) ?? []) }
      return goOn()
    }
    case 'spendUpToPicked': {
      const n = Math.min(Number(opt() ?? 0) || 0, bankOf(p!))
      if (n) spendCharge(st, by, n)
      return goOn(Array.from({ length: n }, () => (cont.data?.each as OrFx[]) ?? []).flat())
    }
    case 'corruptPicked': {
      if (opt() !== 'yes') return goOn()
      if (!mem(st, 'berserk')) { if (!gainWeakness(st, by)) return goOn() }
      log(st, 'corrupt', by, src)
      return goOn((cont.data?.then as OrFx[]) ?? [])
    }
    case 'discardPicked': { for (const c of got()) discardCard(st, by, c); return goOn() }
    case 'mayDiscardPicked': {
      const c = got()[0]
      if (!c) return goOn()
      discardCard(st, by, c)
      return goOn((cont.data?.then as OrFx[]) ?? [])
    }
    case 'destroyPicked': {
      let n = 0
      for (const c of got()) if (destroyOwn(st, by, c)) n += 1
      return goOn(Array.from({ length: n }, () => (cont.data?.each as OrFx[]) ?? []).flat())
    }
    case 'gainPicked': { const c = got()[0]; if (c && st.lineUp.includes(c)) gainFree(st, by, c); return goOn() }
    case 'toHandPicked': { const c = got()[0]; if (c && remove(p!.discard, c)) { p!.hand.push(c); log(st, 'take', by, c, undefined, { from: 'discard' }) } return goOn() }
    case 'returnPicked': {
      const cards = got()
      for (const c of cards) leave(st, by, c, 'hand')
      return goOn(Array.from({ length: cards.length }, () => (cont.data?.each as OrFx[]) ?? []).flat())
    }
    case 'nthPicked': {
      const top = cont.data?.top as string
      if (opt() === 'yes' && p!.deck[0] === top) {
        if (cont.data?.destroy) destroyOwn(st, by, top)
        else discardCard(st, by, top, 'deck')
      }
      return goOn()
    }
    case 'returnGearPicked': { const c = got()[0]; if (c) detach(st, by, c, 'hand'); return goOn() }
    case 'gelPicked': {
      const cards = got()
      for (const c of cards) detach(st, by, c, 'discard')
      return goOn([{ op: 'power', n: 3 * cards.length }])
    }
    case 'telepathyPicked': {
      const top = dataList(cont, 'top')
      const keep = got()[0]
      for (const c of top) {
        if (!remove(p!.deck, c)) continue
        if (c === keep) p!.hand.push(c)
        else { p!.discard.push(c); log(st, 'discard', by, c, undefined, { from: 'deck' }) }
      }
      return goOn()
    }
    case 'hearingPicked': {
      const top = dataList(cont, 'top')
      const order = got().filter(c => top.includes(c))
      for (const c of top) remove(p!.deck, c)
      p!.deck.unshift(...order, ...top.filter(c => !order.includes(c)))
      return goOn()
    }
    case 'copyPicked': { const c = got()[0]; return goOn(c ? scriptOf(c).fx ?? [] : []) }
    case 'emeraldPicked': {
      const c = got()[0]
      if (c && st.lineUp.includes(c)) {
        const slot = takeFromLineUp(st, c)
        turnOf(st).borrowed.push({ inst: c, slot })
        goOn()
        playBorrowed(st, by, c)
        return
      }
      return goOn()
    }
    case 'ivyPicked': {
      const w = got()[0]
      if (!w) return goOn()
      const foes = foesOf(st, by)
      return ask(st, 'orPoisonIvy', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], options: foes.map(f => ({ id: f, label: P(st, f).name })),
        text: 'Poison Ivy: on top of whose deck?' } }, { card: '_or', step: 'ivyFoe', by, data: { src, rest, w } })
    }
    case 'ivyFoe': {
      const w = cont.data?.w as string, f = opt()
      if (f && remove(p!.hand, w)) { P(st, f).deck.unshift(w); log(st, 'pass', by, w, f) }
      return goOn()
    }
    case 'freezePicked': {
      const w = got()[0]
      if (!w) return goOn()
      const foes = foesOf(st, by)
      return ask(st, 'orMrFreeze', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], options: foes.map(f => ({ id: f, label: P(st, f).name })),
        text: 'Mr. Freeze: into whose discard pile?' } }, { card: '_or', step: 'freezeFoe', by, data: { src, rest, w } })
    }
    case 'freezeFoe': {
      const w = cont.data?.w as string, f = opt()
      if (f && takeFromPlayer(p!, w)) { P(st, f).discard.push(w); log(st, 'pass', by, w, f) }
      return goOn()
    }
    case 'penguinPicked': {
      const cards = got()
      for (const c of cards) discardCard(st, by, c)
      return goOn([{ op: 'power', n: cards.filter(isWeak).length }])
    }
    case 'hugoPicked': {
      const cards = got()
      for (const c of cards) discardCard(st, by, c)
      if (cards.length) draw(st, by, cards.length, src)
      return goOn([{ op: 'power', n: cards.length }])
    }
    case 'chargeGearPicked': {
      const eq = got()[0]
      if (eq) {
        const n = Math.min((cont.data?.most as number) ?? 0, bankOf(p!))
        if (n) { p!.charge = bankOf(p!) - n; log(st, 'charge', by, undefined, undefined, { count: -n }) }
        chargeCard(st, by, eq, n + ((cont.data?.plus as number) ?? 0))
      }
      return goOn()
    }
    case 'dischargePicked': {
      const eq = got()[0]
      if (!eq) return goOn()
      const n = chargeOnCard(p!, eq)
      delete chargeOnOf(p!)[k(eq)]
      return goOn([{ op: 'power', n: 2 * n }])
    }
    case 'refirePicked': { const eq = got()[0]; return goOn(eq ? startFx(p!, eq) : []) }
    case 'starLabsPicked': { for (const eq of got()) chargeCard(st, by, eq, 1); return goOn() }
    case 'sharePicked': {
      const ally = got()[0]
      if (ally) { const n = bankOf(p!); p!.charge = 0; chargeCard(st, by, ally, n) }
      power(st, by, count(st, by, 'alliesWithCharge', src))
      return goOn()
    }
    case 'underPicked': {
      const ally = got()[0]
      for (const w of dataList(cont, 'cards')) if (ally && remove(p!.discard, w)) { (underOf(p!)[k(ally)] ??= []).push(w); log(st, 'tuck', by, w, ally) }
      return goOn()
    }
    case 'underSelfPicked': {
      for (const w of got()) if (takeFromPlayer(p!, w)) { (underOf(p!)[k(src)] ??= []).push(w); log(st, 'tuck', by, w, src) }
      return goOn()
    }
    case 'jasonPicked': {
      const ally = got()[0]
      if (!ally) return goOn()
      const n = underCards(p!, ally).length
      leave(st, by, ally, 'hand')
      return goOn([{ op: 'power', n: 2 * n }, ...(n ? [{ op: 'draw' as const, n }] : [])])
    }
    case 'intergangPicked': {
      const eq = got()[0]
      if (!eq) return goOn()
      const most = cardOf(eq).cost + 2
      detach(st, by, eq, 'discard')
      return goOn([{ op: 'gain', maxCost: most }])
    }
    case 'topPicked': { const c = got()[0]; if (c && remove(p!.hand, c)) { p!.deck.unshift(c); log(st, 'topdeck', by, c, undefined, { from: 'hand' }) } return goOn() }
    case 'originPicked': {
      if (opt() !== 'transform' || (st.turn?.power ?? 0) < 3) { power(st, by, 1); return goOn() }
      const piles = st.originPiles ?? {}
      const options = OR_ORIGINS.filter(o => piles[o.id]?.length).map(o => ({ id: o.id, label: o.name }))
      return ask(st, 'orUnknownOrigin', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], options, show: OR_ORIGINS.map(o => `${o.id}#0`),
        text: 'Unknown Origin: choose your Origin. It goes into your hand.' } }, { card: '_or', step: 'originChosen', by, data: { src, rest } })
    }
    case 'originChosen': {
      const id = opt()
      const pile = id ? st.originPiles?.[id] : undefined
      const o = pile?.pop()
      if (!o) { power(st, by, 1); return goOn() }
      turnOf(st).power -= 3
      remove(turnOf(st).played, src)
      st.destroyed.push(src)
      p!.hand.push(o)
      log(st, 'origin', by, src, id)
      return goOn()
    }

    // ── abilities used from the table ──
    case 'actCost': return payCost(st, cont, answers)
    case 'actMove': {
      const eq = got()[0]
      if (!eq) return
      const to = cont.data?.to as string | undefined
      if (to) { moveGear(st, by, eq, to); return }
      const room = holdersWithRoom(st, by, holderOf(p!, eq))
      if (!room.length) return
      return ask(st, '_or', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [eq], options: room.map(h => ({ id: h, label: holderLabel(h) })),
        text: `Move ${nameOf(eq)} to whom?` } }, { card: '_or', step: 'actMoveTo', by, data: { eq, many: cont.data?.many ?? 0 } })
    }
    case 'actMoveTo': {
      const eq = cont.data?.eq as string, to = opt()
      if (to) moveGear(st, by, eq, to)
      if (cont.data?.many) askMove(st, by, true)
      return
    }
  }
}

// ── Abilities used from the table (once per turn) ───────────────────────────────────────────────────────────────

export interface OrAction { key: string; source: string; label: string; ready: boolean }

/** What pid can use from the table now: each Ally —, Equipped — and Stays ability with a cost, Aquaman's Corrupt, and
 *  the three stacks beside the Kick stack (until the screens have their own place for them). */
export function orAbilities(st: DcState, pid: string): OrAction[] {
  if (st.set !== 'origins' || !canAct(st, pid)) return []
  const p = P(st, pid)
  // a read-out, never ready: the DC screens have no place for Charge and the Team until design's handoff
  const out: OrAction[] = [{ key: 'info', source: p.hero || 'orUnknownOrigin', ready: false,
    label: `Charge ${bankOf(p)} of ${chargeCap(st, pid)} · Team ${teamOf(p).length} of ${teamSlots(st, pid)} · ${attachedOf(p).length} attached` }]
  for (const src of sourcesOf(p)) {
    abilitiesAt(p, src).forEach((a, i) => {
      if (!('act' in a)) return
      const key = `act:${src}:${i}`
      out.push({ key, source: src, label: `${nameOf(src)}: ${a.label}`, ready: !mem(st, key) && costPayable(st, pid, src, a.act) })
    })
  }
  if (heroHas(st, pid, 'orAquaman')) out.push({ key: 'aquaman', source: 'orAquaman', label: 'Aquaman: Corrupt for an Equipment 2 less', ready: !mem(st, 'aquaman') && st.weaknesses.length > 0 })
  for (const [id, pile] of Object.entries(st.stacks ?? {})) {
    const top = pile[pile.length - 1]
    out.push({ key: `buy:${id}`, source: top ?? id, label: `Buy ${dcCard(id).name} (3) · ${pile.length} left`, ready: !!top && turnOf(st).power >= 3 })
  }
  return out
}

function costPayable(st: DcState, pid: string, src: string, cost: string): boolean {
  const p = P(st, pid)
  switch (cost) {
    case 'discard': return p.hand.length > 0
    case 'corrupt': return st.weaknesses.length > 0 || !!mem(st, 'berserk')
    case 'destroyDiscard': return p.discard.length > 0 && destroyRoom(st, pid) > 0
    case 'destroyWeaknessHand': return p.hand.some(isWeak)
    case 'returnOther': return teamOf(p).some(c => c !== src)
    case 'spendSelf1': return chargeOnCard(p, src) >= 1
    case 'spendEquip2': return attachedOf(p).some(e => chargeOnCard(p, e) >= 2) && attachedOf(p).some(e => e !== src && startFx(p, e).length)
    case 'move': return attachedOf(p).some(e => holdersWithRoom(st, pid, holderOf(p, e)).length > 0)
    case 'moveToSelf': return carriedBy(p, src).length < carryOf(st, pid, src) && attachedOf(p).some(e => holderOf(p, e) !== src)
    case 'moveMany': return attachedOf(p).some(e => holdersWithRoom(st, pid, holderOf(p, e)).length > 0)
    default: return true
  }
}

function askMove(st: DcState, pid: string, many: boolean, to?: string) {
  const p = P(st, pid)
  const pool = attachedOf(p).filter(e => (to ? holderOf(p, e) !== to : holdersWithRoom(st, pid, holderOf(p, e)).length > 0))
  if (!pool.length || (to && carriedBy(p, to).length >= carryOf(st, pid, to))) return
  ask(st, '_or', pid, { [pid]: { kind: 'choose', min: many ? 0 : 1, max: 1, cards: pool, verb: 'MOVE',
    text: to ? `Move which Equipment to ${holderLabel(to)}?` : many ? 'Move an Equipment (or stop).' : 'Move which Equipment?' } },
  { card: '_or', step: 'actMove', by: pid, data: { many: many ? 1 : 0, ...(to ? { to } : {}) } })
}

export function activateOrAbility(st: DcState, pid: string, key: string): DcState | null {
  if (st.set !== 'origins' || !canAct(st, pid)) return null
  if (key.startsWith('buy:')) {
    const id = key.slice(4)
    const pile = st.stacks?.[id]
    if (!pile?.length || turnOf(st).power < 3) return null
    const s: DcState = clone(st)
    turnOf(s).power -= 3
    gain(s, pid, s.stacks![id].pop() as string, 'buy', { from: 'kick' })
    run(s)
    return s
  }
  const a = orAbilities(st, pid).find(x => x.key === key)
  if (!a || !a.ready) return null
  const s: DcState = clone(st)
  setMem(s, key, 1)
  if (key === 'aquaman') {
    if (gainWeakness(s, pid)) { log(s, 'corrupt', pid, 'orAquaman'); bump(s, 'eqDisc', 2) }
    run(s)
    return s
  }
  const [, src, i] = key.split(':')
  const ab = abilitiesAt(P(s, pid), src)[Number(i)]
  if (!ab || !('act' in ab)) return null
  s.queue.unshift({ k: 'cont', cont: { card: '_or', step: 'actCost', by: pid, data: { src, cost: ab.act, fx: ab.fx } } })
  run(s)
  return s
}

/** Pay an ability's cost (asking what to pay with), then its effect. */
function payCost(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const by = cont.by
  const p = P(st, by)
  const src = cont.data?.src as string
  const cost = cont.data?.cost as string
  const fx = (cont.data?.fx as OrFx[]) ?? []
  const paid = !!cont.data?.asked
  const then = () => queueFx(st, [{ by, src, fx }])
  const askPay = (cards: string[], text: string, verb: string) => ask(st, '_or', by, { [by]: { kind: 'choose', min: 1, max: 1, cards, text, verb } },
    { card: '_or', step: 'actCost', by, data: { ...(cont.data ?? {}), asked: 1 } })
  const got = picked(cont, answers, by)[0]
  switch (cost) {
    case 'none': return then()
    case 'discard':
      if (!paid) return askPay([...p.hand], `${nameOf(src)}: discard a card to pay.`, 'DISCARD')
      if (got) { discardCard(st, by, got); then() }
      return
    case 'destroyDiscard':
      if (!paid) return askPay([...p.discard], `${nameOf(src)}: destroy a card from your discard pile.`, 'DESTROY')
      if (got && destroyOwn(st, by, got)) then()
      return
    case 'destroyWeaknessHand':
      if (!paid) return askPay(p.hand.filter(isWeak), `${nameOf(src)}: destroy a Weakness from your hand.`, 'DESTROY')
      if (got && destroyOwn(st, by, got)) then()
      return
    case 'returnOther':
      if (!paid) return askPay(teamOf(p).filter(c => c !== src), `${nameOf(src)}: return another Ally to your hand.`, 'RETURN')
      if (got) { leave(st, by, got, 'hand'); then() }
      return
    case 'corrupt':
      if (mem(st, 'berserk') || gainWeakness(st, by)) { log(st, 'corrupt', by, src); then() }
      return
    case 'spendSelf1': {
      const map = chargeOnOf(p)
      map[k(src)] = Math.max(0, (map[k(src)] ?? 0) - 1)
      log(st, 'charge', by, src, undefined, { count: -1 })
      return then()
    }
    case 'spendEquip2':
      if (!paid) return askPay(attachedOf(p).filter(e => chargeOnCard(p, e) >= 2), `${nameOf(src)}: spend 2 Charge from which Equipment?`, 'SPEND')
      if (got) { chargeOnOf(p)[k(got)] = chargeOnCard(p, got) - 2; log(st, 'charge', by, got, undefined, { count: -2 }); then() }
      return
    case 'move': return askMove(st, by, false)
    case 'moveToSelf': return askMove(st, by, false, src)
    case 'moveMany': return askMove(st, by, true)
  }
}

// ── Attacks and Defense ─────────────────────────────────────────────────────────────────────────────────────────

/** What pid can avoid an Attack with: Defense cards in hand (Bulletproof needs 2 Charge), an attached Lasso of Truth
 *  (with another card in hand to discard). */
function defenses(st: DcState, pid: string): string[] {
  const p = P(st, pid)
  const hand = p.hand.filter(c => { const d = scriptOf(c).defend; return d && (d !== 'spend2' || bankOf(p) >= 2) })
  const lasso = p.hand.length ? attachedOf(p).filter(e => mods(p, e, 'lasso').length) : []
  return [...hand, ...lasso]
}

function defended(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const all = answersOf(cont, answers)
  const targets = dataList(cont, 'targets')
  const cardId = (cont.data?.cardId as string) ?? ''
  const hits: string[] = []
  const lassos: string[] = []
  for (const f of targets) {
    const d = all[f]?.cards[0]
    if (!d) { hits.push(f); continue }
    const q = P(st, f)
    log(st, 'defend', f, d, cardId)
    if (holderOf(q, d) !== undefined) { lassos.push(f); continue }
    const how = scriptOf(d).defend
    if (how === 'reveal') continue
    if (how === 'spend2') { q.charge = Math.max(0, bankOf(q) - 2); log(st, 'charge', f, undefined, undefined, { count: -2 }); continue }
    if (remove(q.hand, d)) q.discard.push(d)
    drawRawLogged(st, f, how === 'draw2' ? 2 : 1, d)
  }
  for (const f of hits) log(st, 'hit', f, cardId)
  const next: DcCont = { card: cardId, step: cont.data?.step as string, by: cont.by, data: { ...(cont.data ?? {}), hits, answers: {} } }
  if (!lassos.length) return void st.queue.unshift({ k: 'cont', cont: next })
  ask(st, 'orLassoOfTruth', cont.by, Object.fromEntries(lassos.map(f => [f, {
    kind: 'choose' as const, min: 1, max: 1, cards: [...P(st, f).hand], verb: 'DISCARD', text: 'Lasso of Truth: discard a card to avoid the Attack.',
  }])), { card: '_or', step: 'lassoPaid', by: cont.by, data: { next } })
}

function drawRawLogged(st: DcState, pid: string, n: number, source: string) {
  const got = drawRaw(st, pid, n)
  if (got) log(st, 'draw', pid, undefined, undefined, { count: got, source })
}

/** An Attack's hit on each player it reached (`data.hits`). */
function hit(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const hits = dataList(cont, 'hits')
  const kind = cont.data?.hit as OrHit
  const by = cont.by
  const step = cont.step
  const each = (fn: (pid: string, p: DcPlayer) => PromptIn | null, then: string) => {
    const prompts: Record<string, PromptIn> = {}
    for (const f of hits) { const pr = fn(f, P(st, f)); if (pr) prompts[f] = pr }
    ask(st, cont.card, by, prompts, { ...cont, step: then })
  }
  const all = answersOf(cont, answers)
  if (step === 'hit') {
    switch (kind) {
      case 'weakness': for (const f of hits) gainWeakness(st, f); return
      case 'discardRandom': for (const f of hits) { const h = P(st, f).hand; if (h.length) discardCard(st, f, h[Math.floor(rand(st) * h.length)]) } return
      case 'loseCharge2': for (const f of hits) loseCharge(st, f, 2); return
      case 'returnAlly': return each((_f, q) => (teamOf(q).length ? { kind: 'choose', min: 1, max: 1, cards: [...teamOf(q)], verb: 'RETURN', text: `${dcCard(cont.card).name}: return an Ally from your Team to your hand.` } : null), 'hit2')
      case 'discardGear': case 'gear2': return each((_f, q) => {
        const gear = attachedOf(q)
        if (!gear.length || (kind === 'gear2' && gear.length < 2)) return null
        return { kind: 'choose', min: 1, max: 1, cards: gear, verb: 'DISCARD', text: `${dcCard(cont.card).name}: discard one of your attached Equipment.` }
      }, 'hit2')
    }
    return
  }
  if (step === 'hit2') {
    for (const f of hits) {
      const c = all[f]?.cards[0]
      if (!c) continue
      if (kind === 'returnAlly') leave(st, f, c, 'hand')
      else detach(st, f, c, 'discard')
    }
  }
}

function loseCharge(st: DcState, pid: string, n: number) {
  const p = P(st, pid)
  const lost = Math.min(n, bankOf(p))
  if (!lost) return
  p.charge = bankOf(p) - lost
  log(st, 'charge', pid, undefined, undefined, { count: -lost })
}

// ── First Appearances ───────────────────────────────────────────────────────────────────────────────────────────

function firstAppearance(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const hits = dataList(cont, 'hits')
  const id = cont.card
  const all = answersOf(cont, answers)
  const each = (fn: (pid: string, p: DcPlayer) => PromptIn | null, then: string) => {
    const prompts: Record<string, PromptIn> = {}
    for (const f of hits) { const pr = fn(f, P(st, f)); if (pr) prompts[f] = pr }
    ask(st, id, '', prompts, { ...cont, step: then })
  }
  const name = dcCard(id).name
  if (cont.step === 'fa') {
    switch (id) {
      case 'orBlackManta': for (const f of hits) for (const c of topCards(st, f, 2)) discardCard(st, f, c, 'deck'); return
      case 'orCaptainCold': for (const f of hits) P(st, f).heroDown = true; log(st, 'freeze', ''); return
      case 'orJoker': for (const f of hits) gainWeakness(st, f); return
      case 'orAtrocitus': for (const f of hits) {
        const q = P(st, f)
        if (!q.hand.length) continue
        const c = q.hand[Math.floor(rand(st) * q.hand.length)]
        remove(q.hand, c)
        q.underHero.push(c)
        log(st, 'tuck', f, c)
      } return
      case 'orSinestro': for (const f of hits) {
        const q = P(st, f)
        if (bankOf(q)) loseCharge(st, f, 3)
        else if (q.hand.length) discardCard(st, f, q.hand[Math.floor(rand(st) * q.hand.length)])
      } return
      case 'orBrainiac': for (const f of hits) {
        const q = P(st, f)
        const gear = attachedOf(q)
        if (gear.length) detach(st, f, gear[Math.floor(rand(st) * gear.length)], 'discard')
        loseCharge(st, f, 1)
      } return
      case 'orParallax': for (const f of hits) {
        const q = P(st, f)
        for (const c of q.hand) show(st, f, c, id, undefined, 'hand')
        for (const c of q.hand.filter(x => cardOf(x).cost <= 2)) discardCard(st, f, c)
      } return
      case 'orLexLuthor': return each((_f, q) => (attachedOf(q).length ? { kind: 'choose', min: 1, max: 1, cards: attachedOf(q), verb: 'DISCARD', text: `${name}: discard one of your attached Equipment.` } : null), 'fa2')
      case 'orDeathstroke': return each((_f, q) => (teamOf(q).length ? { kind: 'choose', min: 1, max: 1, cards: [...teamOf(q)], verb: 'DISCARD', text: `${name}: discard an Ally from your Team.` } : null), 'fa2')
      case 'orDarkseid':
        for (const f of hits) loseCharge(st, f, 2)
        return each((_f, q) => (teamOf(q).length ? { kind: 'choose', min: 1, max: 1, cards: [...teamOf(q)], verb: 'RETURN', text: `${name}: return an Ally from your Team to your hand.` } : null), 'fa2')
      case 'orAntiMonitor': return each((_f, q) => {
        const options = [
          ...(teamOf(q).length ? [{ id: 'ally', label: 'Return an Ally to your hand' }] : []),
          ...(attachedOf(q).length ? [{ id: 'gear', label: 'Discard an attached Equipment' }] : []),
          { id: 'charge', label: `Lose 3 Charge (you have ${bankOf(q)})` },
        ]
        return { kind: 'option', min: 1, max: 1, cards: [], options, text: `${name}: choose what you lose.` }
      }, 'fa2')
    }
    return
  }
  if (cont.step === 'fa2') {
    if (id === 'orAntiMonitor') {
      const prompts: Record<string, PromptIn> = {}
      for (const f of hits) {
        const q = P(st, f)
        const o = all[f]?.option
        if (o === 'charge' || !o) loseCharge(st, f, 3)
        else if (o === 'ally') prompts[f] = { kind: 'choose', min: 1, max: 1, cards: [...teamOf(q)], verb: 'RETURN', text: `${name}: return which Ally?` }
        else prompts[f] = { kind: 'choose', min: 1, max: 1, cards: attachedOf(q), verb: 'DISCARD', text: `${name}: discard which Equipment?` }
      }
      return ask(st, id, '', prompts, { ...cont, step: 'fa3', data: { ...(cont.data ?? {}), opts: Object.fromEntries(hits.map(f => [f, all[f]?.option ?? 'charge'])) } })
    }
    for (const f of hits) {
      const c = all[f]?.cards[0]
      if (!c) continue
      if (id === 'orLexLuthor') detach(st, f, c, 'discard')
      else if (id === 'orDeathstroke') leave(st, f, c, 'discard')
      else if (id === 'orDarkseid') leave(st, f, c, 'hand')
    }
    return
  }
  if (cont.step === 'fa3') {
    const opts = (cont.data?.opts as Record<string, string>) ?? {}
    for (const f of hits) {
      const c = all[f]?.cards[0]
      if (!c) continue
      if (opts[f] === 'ally') leave(st, f, c, 'hand')
      else detach(st, f, c, 'discard')
    }
  }
}

// ── The turn ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The start of a turn: every "at the start of your turn" ability, in order (Stays cards, the Team, attached
 *  Equipment), then the hero's. */
function began(st: DcState, pid: string) {
  const p = P(st, pid)
  const items: { by: string; src: string; fx: OrFx[] }[] = []
  for (const src of sourcesOf(p)) {
    for (const a of abilitiesAt(p, src)) {
      if (!('on' in a) || a.on !== 'start') continue
      if (a.cond === 'teamFull' && teamOf(p).length < teamSlots(st, pid)) continue
      if (a.cond === 'attached4' && attachedOf(p).length < 4) continue
      items.push({ by: pid, src, fx: a.fx })
    }
  }
  if (heroNow(st, pid, 'orCyborg')) items.push({ by: pid, src: 'orCyborg', fx: [{ op: 'power', n: Math.min(3, attachedOf(p).length) }] })
  if (heroNow(st, pid, 'orGreenLantern') && attachedOf(p).length) items.push({ by: pid, src: 'orGreenLantern', fx: [{ op: 'special', id: 'lantern' }] })
  // they run before anything is played (they're queued at the front, in this order)
  queueFx(st, items)
}

function turnStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const t = turnOf(st)
  const pid = t.pid
  const p = P(st, pid)
  switch (cont.step) {
    case 'topDeck': {
      const cands = topDeckChoices(st)
      return ask(st, '_turn', pid, { [pid]: {
        kind: 'choose', min: 0, max: Math.min(cands.length, topCredits(st, pid)), cards: cands,
        text: 'Aquaman\'s Trident: put a card you bought this turn on top of your deck?',
      } }, { card: '_turn', step: 'cleanUp', by: pid })
    }
    case 'cleanUp': {
      const tops = picked(cont, answers, pid).filter(c => remove(p.discard, c))
      p.deck.unshift(...tops)
      for (const c of tops) log(st, 'topdeck', pid, c, undefined, { from: 'discard' })
      for (const b of t.borrowed) {
        if (b.slot >= 0 && b.slot < st.lineUp.length && !st.lineUp[b.slot]) st.lineUp[b.slot] = b.inst
        else st.lineUp.push(b.inst)
      }
      t.borrowed = []
      log(st, 'cleanup', pid)
      // Phasing: on top of the deck
      const phased = t.played.filter(c => mem(st, `phase:${c}`))
      p.discard.push(...t.played.filter(c => !phased.includes(c)), ...p.hand)
      p.deck.unshift(...phased)
      p.hand = []
      t.played = []
      drawRaw(st, pid, HAND_SIZE)
      if (!refillLineUp(st)) return endGame(st)
      if (!st.svFaceUp) {
        const top = st.superVillains[0]
        if (!top) return endGame(st)
        st.svFaceUp = true
        log(st, 'reveal', '', top)
        st.queue.unshift({ k: 'cont', cont: { card: '_turn', step: 'next', by: pid } })
        if (cardOf(top).firstAppearance) attack(st, '', baseId(top), everyoneFrom(st, pid), 'fa')
        return
      }
      return void st.queue.unshift({ k: 'cont', cont: { card: '_turn', step: 'next', by: pid } })
    }
  }
}

/** Aquaman's Trident: one card bought this turn on top of the deck for each attached Trident. */
const topCredits = (st: DcState, pid: string) => attachedOf(P(st, pid)).filter(e => mods(P(st, pid), e, 'topBuy').length).length
function topDeckChoices(st: DcState): string[] {
  const t = turnOf(st)
  const p = P(st, t.pid)
  return topCredits(st, t.pid) ? t.gained.filter(c => p.discard.includes(c)) : []
}

function endTurnStep(st: DcState): DcCont {
  return topDeckChoices(st).length ? { card: '_turn', step: 'topDeck', by: turnOf(st).pid } : { card: '_turn', step: 'cleanUp', by: turnOf(st).pid, data: { answers: {} } }
}

/** A Super-Villain defeated: a trophy beside its player; its Reward happens once. Atrocitus gives back the cards under
 *  the heroes; Captain Cold turns them face up. */
function defeated(s: DcState, pid: string, sv: string) {
  P(s, pid).scorePile.push(sv)
  log(s, 'defeat', pid, sv, undefined, { from: 'superVillain' })
  if (baseId(sv) === 'orAtrocitus') for (const id of s.seatOrder) {
    const q = P(s, id)
    for (const c of q.underHero) log(s, 'untuck', id, c)
    q.deck.unshift(...q.underHero)
    q.underHero = []
  }
  if (baseId(sv) === 'orCaptainCold') { for (const id of s.seatOrder) delete P(s, id).heroDown; log(s, 'thaw', '') }
  const reward = OR_REWARD[baseId(sv)]
  if (reward) queueFx(s, [{ by: pid, src: sv, fx: reward }])
}

function gained(st: DcState, _pid: string, inst: string, from?: string) {
  // Tobias Whale, the Umbrella, Aquaman: the discount is used by the next Equipment bought from the Line-Up
  if (from === 'lineUp' && !mem(st, 'freeGain') && typesOf(inst).includes('equipment') && mem(st, 'eqDisc')) setMem(st, 'eqDisc', 0)
}

// ── Prices ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A Line-Up card's price for the turn's player: an Equipment 2 less for each discount waiting (Tobias Whale, the
 *  Penguin's Umbrella, Aquaman). */
export function orLineUpPrice(st: DcState, inst: string): number {
  const c = cardOf(inst)
  const disc = typesOf(inst).includes('equipment') ? mem(st, 'eqDisc') : 0
  return Math.max(0, c.cost - disc)
}

/** The top Super-Villain's price: 1 less for each attached Equipment while Green Arrow's Bow is attached. */
export function orSvPrice(st: DcState): number | null {
  const top = st.superVillains[0]
  if (!top || !st.svFaceUp) return null
  const t = st.turn
  const p = t ? P(st, t.pid) : undefined
  const bows = p ? modCount(p, 'svPerAttached', attachedOf(p)) : 0
  return Math.max(0, cardOf(top).cost - (t?.svDiscount ?? 0) - bows * (p ? attachedOf(p).length : 0))
}

function price(st: DcState, b: DcBuy): number | null {
  if (b.from === 'kick') return st.kicks.length ? 3 : null
  if (b.from === 'superVillain') return orSvPrice(st)
  return b.inst && st.lineUp.includes(b.inst) ? orLineUpPrice(st, b.inst) : null
}

// ── The step router ─────────────────────────────────────────────────────────────────────────────────────────────

function step(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  if (cont.card === '_or') {
    if (cont.step === 'lassoPaid') {
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) discardCard(st, f, c)
      const next = cont.data?.next as DcCont
      return void st.queue.unshift({ k: 'cont', cont: { ...next, data: { ...(next.data ?? {}), answers: {} } } })
    }
    return orStep(st, cont, answers)
  }
  if (cont.card === '_attack' && cont.step === 'defended') return defended(st, cont, answers)
  if (cont.card === '_turn') return turnStep(st, cont, answers)
  if (cont.card === '_draft' && cont.step === 'pick') {
    const order = dataList(cont, 'order')
    const i = (cont.data?.i as number) ?? 0
    const who = order[i]
    if (!who || !st.players[who]) return
    const taken = new Set(st.seatOrder.map(id => P(st, id).hero).filter(Boolean))
    const pool = dataList(cont, 'pool')
    const hero = optionOf(cont, answers, who) ?? pool.find(h => !taken.has(h)) ?? ''
    P(st, who).hero = hero
    log(st, 'pick', who, undefined, hero)
    if (i + 1 < order.length) askDraft(st, order, i + 1, pool)
    else beginTurn(st, order[order.length - 1])
    return
  }
  if (cont.step === 'hit' || cont.step === 'hit2') return hit(st, cont, answers)
  if (cont.step.startsWith('fa')) return firstAppearance(st, cont, answers)
}

/** Green Lantern: 1 Charge on one of your attached Equipment at the start of your turn. */
function lanternSpecial(st: DcState, pid: string): boolean {
  const gear = attachedOf(P(st, pid)).filter(e => chargeOnCard(P(st, pid), e) < EQUIP_CHARGE_MAX)
  if (!gear.length) return false
  ask(st, 'orGreenLantern', pid, { [pid]: { kind: 'choose', min: 1, max: 1, cards: gear, verb: 'CHARGE', text: 'Green Lantern: put 1 Charge on which Equipment?' } },
    { card: '_or', step: 'starLabsPicked', by: pid, data: { src: 'orGreenLantern', rest: [] } })
  return true
}

// ── Scoring ─────────────────────────────────────────────────────────────────────────────────────────────────────

const ofType = (cards: string[], t: DcCardType) => cards.filter(c => typesOf(c).includes(t))
const distinct = (cards: string[]) => new Set(cards.map(c => cardOf(c).name)).size

/** What a VP card is worth for this player (Green Arrow, Utility Belt, Invulnerability, Bizarro). */
function worth(p: DcPlayer, id: string, owned: string[]): number {
  switch (id) {
    case 'orGreenArrow': return Math.min(5, teamOf(p).length + Math.floor(ofType(owned, 'hero').length / 3))
    case 'orUtilityBelt': return Math.min(5, distinct(ofType(owned, 'equipment')))
    case 'orInvulnerability': return Math.min(5, distinct(ofType(owned, 'superPower')))
    case 'orBizarro': return Math.min(10, 2 * owned.filter(isWeak).length)
  }
  return 0
}

/** The hero's end-of-game scoring line (at most 5 VP). */
export function heroLine(p: DcPlayer): number {
  const owned = ownedCards(p)
  const team = teamOf(p)
  const gear = attachedOf(p)
  const half = (n: number) => Math.floor(n / 2)
  const v = (() => {
    switch (p.hero) {
      case 'orNightwing': return team.length + Math.floor(ofType(owned, 'hero').length / 4)
      case 'orCyborg': return half(ofType(owned, 'equipment').length)
      case 'orFlash': return half(bankOf(p))
      case 'orBlackCanary': return half(p.wkDestroyed ?? 0)
      case 'orBatman': return team.filter(a => carriedBy(p, a).length).length
      case 'orGreenLantern': return half(gear.reduce((n, e) => n + chargeOnCard(p, e), 0))
      case 'orSuperman': return team.filter(a => chargeOnCard(p, a) > 0).length
      case 'orBlackAdam': return half(owned.filter(isWeak).length)
      case 'orWonderWoman': return 2 * team.filter(a => typesOf(a).includes('villain')).length
      case 'orAquaman': return half(ofType(owned, 'equipment').filter(c => cardOf(c).cost >= 4).length)
    }
    return 0
  })()
  return Math.min(5, v)
}

/** A player's VP: printed VP, the VP cards, the trophies, the hero's line, −1 for each Weakness. */
export function orVp(p: DcPlayer): number {
  const owned = ownedCards(p)
  return owned.reduce((n, c) => { const x = cardOf(c); return n + (x.vp ?? worth(p, x.id, owned)) }, 0) + heroLine(p)
}

/** The final count's groups, in the order it reveals them. */
export function orVpGroups(p: DcPlayer): { id: string; label: string; vp: number; cards: string[]; paid: { card: string; vp: number; why: string }[] }[] {
  const owned = ownedCards(p)
  const val = (c: string) => cardOf(c).vp ?? worth(p, cardOf(c).id, owned)
  const sv = (c: string) => !!cardOf(c).superVillain
  const WHY: Record<string, string> = {
    orGreenArrow: 'an Ally on your Team, and every 3 Heroes', orUtilityBelt: 'each different Equipment',
    orInvulnerability: 'each different Super Power', orBizarro: '+2 for each Weakness',
  }
  const group = (id: string, label: string, is: (c: string) => boolean) => {
    const cards = owned.filter(is)
    const paid = cards.filter(c => cardOf(c).vp === null && val(c) > 0).map(c => ({ card: c, vp: val(c), why: WHY[cardOf(c).id] ?? '' }))
    return { id, label, cards, paid, vp: cards.reduce((n, c) => n + val(c), 0) }
  }
  const kind = (c: string, t: DcCardType) => !sv(c) && cardOf(c).type === t
  return [
    group('heroes', 'Heroes', c => kind(c, 'hero')),
    group('villains', 'Villains', c => kind(c, 'villain')),
    group('equipment', 'Equipment', c => kind(c, 'equipment')),
    group('superPowers', 'Super Powers', c => kind(c, 'superPower')),
    group('locations', 'Locations', c => kind(c, 'location')),
    group('weak', 'Weaknesses', isWeak),
    group('sv', 'Super-Villains', sv),
    { id: 'heroLine', label: 'Your hero\'s line', cards: [], paid: [], vp: heroLine(p) },
  ]
}

export function orScores(st: DcState): DcScore[] {
  return st.seatOrder.map(pid => {
    const p = P(st, pid)
    const cards = ownedCards(p)
    return { pid, vp: orVp(p), superVillains: cards.filter(c => cardOf(c).superVillain).length, weaknesses: cards.filter(isWeak).length }
  })
}

// ── The set's rules ─────────────────────────────────────────────────────────────────────────────────────────────

/** Clayface: Weaknesses can be played this turn. */
function canPlay(st: DcState, pid: string, inst: string): boolean {
  void pid
  return !isWeak(inst) || !!mem(st, 'clayface')
}

export const ORIGINS_RULES: DcRules = {
  setup, play,
  step,
  defeated, gained, canPlay, began, price, defenses, endTurn: endTurnStep,
  tieOnCards: false,
  peeks: new Set(['orNthMetal', 'orTelepathy', 'orConstantine', 'orSuperHearing', 'orXRayVision', 'orSmokePellets']),
}

/** Whether a card belongs to DC Origins. */
export const isOriginsCard = (id: string) => !!orCardOrNull(id)
