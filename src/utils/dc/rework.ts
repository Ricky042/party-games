// The Rework set: the user's own redesign of the DC Deck-Building Game (docs/games/dc-rework.md). The engine both
// sets share is core.ts; this module supplies the Rework's DcRules, its moves (Transform, clearing the Pack) and what
// the screens ask of it (prices, pips, abilities).
//
// What's different from the base set: no heroes; each player drafts two Backstories into a 6 Punch, 2 Vulnerability
// deck. The Line-Up is the Pack: 2 cards per player, dealt from the main deck, never refilled until it's empty. Every
// card has a power source; a card played gives a pip of its source for the turn, and each pip on a card matching a
// source you've played makes it 1 cheaper. Cards' effects are data (RwFx in src/data/dcRwCards.ts), run step by step
// here (`fx`). Transform flips a card for good: its instance is renamed to the back's id (`rwBruceWayne#1` becomes
// `rwBatman#1`), so every pile, screen and score sees the face that's up with no other bookkeeping. Training counters
// and attached Mods are keyed by the front's instance, so they follow a card through flips.
import type { DcAnswer, DcCard, DcCont, DcOp, DcPlayer, DcState, RwCount, RwFa, RwFx, RwSource } from '../../types/dc'
import { KICK, PUNCH, VULNERABILITY, WEAKNESS, dcCard } from '../../data/dcCards'
import {
  RW_BACKSTORIES, RW_MAIN_DECK, RW_STACK_FX, RW_STARTER_VILLAIN, RW_SUPER_VILLAINS, RW_ALL, rwPackSize, rwPipSources,
  rwSources, rwVillainCount, RW_SOURCE_NAME,
} from '../../data/dcRwCards'
import {
  HAND_SIZE, P, answersOf, arr, ask, attack, baseId, beginTurn, canAct, cardOf, clone, copiesOf, dataList, destroy,
  discardCard, drawLogged, drawRaw, endGame, everyoneFrom, foesOf, gainWeakness, log, optionOf, ownedCards, picked,
  rand, remove, run, show, shuffle, takeFromPlayer, topOfDeck, turnOf,
} from './core'
import type { DcBuy, DcRules, PromptIn } from './core'

// ── Small helpers ───────────────────────────────────────────────────────────────────────────────────────────────

/** Firebase keys can't hold '#'. */
const k = (inst: string) => inst.replace(/[.#$[\]/]/g, '_')
const mem = (st: DcState, key: string): number => st.turn?.mem?.[k(key)] ?? 0
function setMem(st: DcState, key: string, v: number) {
  const t = st.turn
  if (!t) return
  t.mem = { ...(t.mem ?? {}), [k(key)]: v }
}
const andThen = (st: DcState, cont: DcCont) => st.queue.unshift({ k: 'cont', cont })
const rw = (inst: string) => cardOf(inst).rw
const fxOf = (inst: string): RwFx[] => rw(inst)?.fx ?? RW_STACK_FX[baseId(inst)] ?? []
const onTurn = (st: DcState, pid: string) => !!st.turn && st.turn.pid === pid && !st.turn.ending

/** The instance of a card's front, for counters and Mods: `rwBatman#1` → `rwBruceWayne#1`. */
export function frontInst(inst: string): string {
  const front = rw(inst)?.front
  return front ? `${front}#${inst.split('#')[1]}` : inst
}
export const isTransformed = (inst: string) => !!rw(inst)?.front

/** Power for the turn's player: added to what's left to spend, and to what was generated (Rampage). */
function power(st: DcState, pid: string, n: number) {
  const t = st.turn
  if (!n || !t || t.pid !== pid) return
  t.power += n
  setMem(st, 'gen', mem(st, 'gen') + n)
}

/** The cards pid has in play: played this turn, and what stays (Locations, Deployed cards). */
const inPlay = (st: DcState, pid: string): string[] => [...(st.turn?.pid === pid ? turnOf(st).played : []), ...P(st, pid).locations]

/** Mods attached to this Equipment. */
export const modsOn = (p: DcPlayer, inst: string): string[] => arr<string>(p.mods?.[k(frontInst(inst))])
export const countersOn = (p: DcPlayer, inst: string): number => p.counters?.[k(frontInst(inst))] ?? 0

const hasOp = (fx: RwFx[] | undefined, op: RwFx['op']): boolean => JSON.stringify(fx ?? []).includes(`"op":"${op}"`)
const isTraining = (inst: string) => hasOp(fxOf(inst), 'training')
const isMeta = (inst: string) => rwSources(cardOf(inst)).includes('metahuman')

/** The sources whose pips pid has this turn. */
export function pipsPlayed(st: DcState): Set<RwSource> {
  const out = new Set<RwSource>()
  for (const s of ['street', 'science', 'cosmic', 'magic', 'metahuman'] as RwSource[]) if (mem(st, `pip_${s}`)) out.add(s)
  return out
}

/** The cards a player's deck is made of: everything owned, the cards played this turn too, but not the
 *  Super-Villains beside them (trophies, never in the deck). */
function deckCards(st: DcState, pid: string): string[] {
  const p = P(st, pid)
  const played = st.turn?.pid === pid ? st.turn.played : []
  return [...ownedCards(p).filter(c => !p.scorePile.includes(c)), ...played]
}

function count(st: DcState, pid: string, what: RwCount, src: string): number {
  const t = turnOf(st)
  const p = P(st, pid)
  const others = t.playedInsts.filter(c => c !== src)
  const uniq = (xs: string[]) => [...new Set(xs)]
  switch (what) {
    case 'transformedInPlay': return inPlay(st, pid).filter(isTransformed).length
    case 'trainingPlayed': return uniq(others).filter(isTraining).length
    case 'trainingCounters': return uniq(t.playedInsts).reduce((n, c) => n + countersOn(p, c), 0)
    case 'metaPlayed': return uniq(others).filter(isMeta).length
    case 'weaknessesOwned': return deckCards(st, pid).filter(c => cardOf(c).type === 'weakness').length
    case 'deployedAndMods': {
      const deployed = p.locations.filter(c => rw(c)?.deploy).length
      const mods = inPlay(st, pid).filter(c => cardOf(c).type === 'equipment').reduce((n, c) => n + modsOn(p, c).length, 0)
      return deployed + mods
    }
    case 'equipmentPlayed': return uniq(t.playedInsts).filter(c => cardOf(c).type === 'equipment').length
    case 'sourcesPlayed': return pipsPlayed(st).size
  }
}

/** What a list of steps says, short, for an option's label ("+2 Power", "Draw 1"). */
export function fxLabel(fx: RwFx[]): string {
  return fx.map(f => (f.op === 'power' ? `+${f.n} Power` : f.op === 'draw' ? `Draw ${f.n}` : f.op === 'attack' ? 'an Attack' : f.op)).join(', ')
}

// ── Setting up ──────────────────────────────────────────────────────────────────────────────────────────────────

export const RW_MIN_PLAYERS = 2
export const RW_MAX_PLAYERS = 6

/** Deal a new game: three Backstories each for the draft (keep 1, pass 2 left, keep 1 of the 2), then the decks. */
function setup(s: DcState) {
  const ids = s.seatOrder
  const backstories = shuffle(s, RW_BACKSTORIES.map(c => `${c.id}#0`))
  ids.forEach((id, i) => {
    const p = s.players[id]
    p.dealt = backstories.slice(i * 3, i * 3 + 3)
    p.aside = []
    p.mods = {}
    p.counters = {}
  })
  s.mainDeck = shuffle(s, RW_MAIN_DECK.flatMap(c => copiesOf(c)))
  s.kicks = copiesOf(KICK)
  s.weaknesses = copiesOf(WEAKNESS)
  const others = shuffle(s, RW_SUPER_VILLAINS.filter(c => c.id !== RW_STARTER_VILLAIN).map(c => `${c.id}#0`))
  s.superVillains = [`${RW_STARTER_VILLAIN}#0`, ...others.slice(0, rwVillainCount(ids.length) - 1)]
  s.svFaceUp = true
  s.lineUp = []
  draft(s, 1)
}

function draft(s: DcState, round: 1 | 2) {
  const ids = s.seatOrder
  ask(s, '_backstory', '', Object.fromEntries(ids.map(id => {
    const left = s.players[foesOf(s, id)[0]]?.name ?? ''
    return [id, {
      kind: 'choose' as const, min: 1, max: 1, cards: [...(s.players[id].dealt ?? [])], verb: 'KEEP',
      text: round === 1
        ? `Backstory draft: keep one of these three. The other two go to ${left}.`
        : 'Backstory draft: keep one of these two. The other is out of the game.',
    }]
  })), { card: '_rw', step: round === 1 ? 'draft1' : 'draft2', by: '' })
}

function drafted(s: DcState, cont: DcCont, answers: Record<string, DcAnswer> | undefined, round: 1 | 2) {
  const ids = s.seatOrder
  const kept: Record<string, string> = {}
  const rest: Record<string, string[]> = {}
  for (const id of ids) {
    const dealt = s.players[id].dealt ?? []
    const pick = picked(cont, answers, id)[0] ?? dealt[0]
    kept[id] = pick
    rest[id] = dealt.filter(c => c !== pick)
    s.players[id].deck.push(pick)
  }
  if (round === 1) {
    // the two left pass to the player on your left: you receive your right-hand neighbour's
    for (const id of ids) s.players[foesOf(s, id)[0]].dealt = rest[id]
    log(s, 'draftPass', '')
    return draft(s, 2)
  }
  for (const id of ids) delete s.players[id].dealt
  deal(s)
}

/** The draft is done: starting decks, the first Pack, and the first turn (a random player). */
function deal(s: DcState) {
  const ids = s.seatOrder
  ids.forEach((id, i) => {
    const p = s.players[id]
    p.deck = shuffle(s, [...copiesOf(PUNCH, i * 6, 6), ...copiesOf(VULNERABILITY, i * 2, 2), ...p.deck])
    drawRaw(s, id, HAND_SIZE)
  })
  dealPack(s)
  // the deal isn't news: the log starts with the first turn
  s.log = []
  s.logCount = 0
  beginTurn(s, ids[Math.floor(rand(s) * ids.length)])
}

// ── The Pack ────────────────────────────────────────────────────────────────────────────────────────────────────

export const packSize = (st: DcState) => rwPackSize(st.seatOrder.length)

/** Deal a new Pack from the main deck. False when the main deck couldn't deal a full one (the game ends at the end of
 *  the turn). */
function dealPack(st: DcState): boolean {
  const n = packSize(st)
  const cards = st.mainDeck.splice(0, n)
  st.lineUp = Array.from({ length: n }, (_, i) => cards[i] ?? '')
  const slots = cards.map((_, i) => i)
  if (slots.length) log(st, 'refill', '', undefined, undefined, { slots })
  return cards.length === n
}

const packLeft = (st: DcState) => st.lineUp.filter(Boolean).length

/** The stall valve: at the start of your turn (before you've played or bought anything), a Pack at half its size or
 *  less may be cleared: the leftovers under the main deck, a new Pack dealt. */
export function canClearPack(st: DcState, pid: string): boolean {
  const t = st.turn
  return canAct(st, pid) && !!t && !t.playedIds.length && !t.gained.length && !mem(st, 'acted')
    && packLeft(st) > 0 && packLeft(st) <= packSize(st) / 2
}

export function clearPack(st: DcState, pid: string): DcState | null {
  if (!canClearPack(st, pid)) return null
  const s: DcState = clone(st)
  log(s, 'packClear', pid, undefined, undefined, { count: s.lineUp.filter(Boolean).length })
  s.mainDeck.push(...s.lineUp.filter(Boolean))
  if (!dealPack(s)) setMem(s, 'endAfter', 1)
  setMem(s, 'acted', 1)
  return s
}

// ── Prices ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A Pack card's price for the turn's player now: pips matching a source played this turn, Duo, Utility Costume;
 *  never below 1. */
export function packPrice(st: DcState, inst: string): number {
  return packPriceParts(st, inst).now
}

/** A discount on a Pack card's price, for the price line read in full ("●● −2 Magic played", "−1 Duo · Robin"). */
export interface RwPricePart { n: number; label: string; source?: RwSource }

/** The price now and each discount that makes it (README §2.2): what packPrice is. */
export function packPriceParts(st: DcState, inst: string): { printed: number; now: number; parts: RwPricePart[] } {
  const c = cardOf(inst)
  const t = st.turn
  const parts: RwPricePart[] = []
  if (t && c.rw) {
    const played = pipsPlayed(st)
    const hit = c.rw.pips ? rwPipSources(c).find(s => played.has(s)) : undefined
    if (hit) parts.push({ n: c.rw.pips, label: `${RW_SOURCE_NAME[hit]} played`, source: hit })
    if (c.rw.costLess === 'transformedInPlay2') {
      const n = Math.min(2, count(st, t.pid, 'transformedInPlay', ''))
      if (n) parts.push({ n, label: `${n} transformed in play` })
    }
    // Duo [Name]: each Duo card naming this one, in play, makes it 1 less
    for (const d of inPlay(st, t.pid)) for (const f of fxOf(d)) if (f.op === 'duo' && f.name === c.name) parts.push({ n: 1, label: `Duo · ${cardOf(d).name}` })
  }
  return { printed: c.cost, now: Math.max(1, c.cost - parts.reduce((n, x) => n + x.n, 0)), parts }
}

/** The top Super-Villain's discounts for the turn's player (Hawkgirl, the Fortress of Solitude), for its price line. */
export function svPriceParts(st: DcState): RwPricePart[] {
  const t = st.turn
  if (!t) return []
  const parts: RwPricePart[] = []
  if (t.svDiscount) parts.push({ n: t.svDiscount, label: 'this turn' })
  for (const c of P(st, t.pid).locations) { const n = rw(c)?.ongoing?.svLess ?? 0; if (n) parts.push({ n, label: cardOf(c).name }) }
  return parts
}

/** Whether the top Super-Villain is Hush, locked: it needs a transformed card in play (README §3, Hush lock). */
export function svLocked(st: DcState): boolean {
  const top = st.superVillains[0]
  const t = st.turn
  return !!top && st.svFaceUp && !!rw(top)?.needsTransformed && (!t || count(st, t.pid, 'transformedInPlay', '') === 0)
}

/** Rampage X on a card in play: X, and the Power generated this turn so far (the meter, README §3). */
export const powerMade = (st: DcState) => mem(st, 'gen')

/** How many Accelerates have been used this turn (3 at most). */
export const acceleratesUsed = (st: DcState) => mem(st, 'accel')

/** The Transform discount waiting (Alfred Pennyworth), and whether a Quick Change is ready. */
export const transformDiscount = (st: DcState) => mem(st, 'tfDisc')

/** What the top Super-Villain costs the turn's player: Hawkgirl's and the Fortress of Solitude's discounts; null when
 *  it can't be defeated now (face down, none left, or Hush without a transformed card in play). */
function svPrice(st: DcState): number | null {
  const top = st.superVillains[0]
  if (!top || !st.svFaceUp) return null
  const t = st.turn
  if (rw(top)?.needsTransformed && (!t || count(st, t.pid, 'transformedInPlay', '') === 0)) return null
  const fortress = t ? P(st, t.pid).locations.reduce((n, c) => n + (rw(c)?.ongoing?.svLess ?? 0), 0) : 0
  return Math.max(0, cardOf(top).cost - (t?.svDiscount ?? 0) - fortress)
}

function price(st: DcState, b: DcBuy): number | null {
  if (b.from === 'kick') return st.kicks.length ? 3 : null
  if (b.from === 'superVillain') return svPrice(st)
  return b.inst && st.lineUp.includes(b.inst) ? packPrice(st, b.inst) : null
}

// ── Transform ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Rename a card everywhere it is (a flip): piles, play, the Pack, set aside, attached. */
function rename(st: DcState, from: string, to: string) {
  const sw = (list: string[]) => { const i = list.indexOf(from); if (i >= 0) list[i] = to }
  for (const id of st.seatOrder) {
    const p = P(st, id)
    for (const list of [p.hand, p.deck, p.discard, p.locations, p.aside ?? []]) sw(list)
    for (const key of Object.keys(p.mods ?? {})) sw(arr<string>(p.mods![key]))
  }
  if (st.turn) { sw(st.turn.played); sw(st.turn.playedInsts) }
  sw(st.lineUp)
  sw(st.destroyed)
}

/** Flip a card to its back (it stays flipped until something flips it back). Returns the new instance. */
function flip(st: DcState, inst: string): string {
  const to = rw(inst)?.transform?.to
  if (!to) return inst
  const next = `${to}#${inst.split('#')[1]}`
  rename(st, inst, next)
  return next
}

/** Flip a transformed card back to its front, wherever it is. Logged as a revert. */
function flipBack(st: DcState, pid: string, inst: string): string {
  if (!isTransformed(inst)) return inst
  const next = frontInst(inst)
  rename(st, inst, next)
  log(st, 'revert', pid, inst, baseId(next))
  return next
}

/** The cost to transform this card now (Alfred's discount taken off), or null if it can't be: a Transform card played
 *  from your hand on your turn (the user's call, 2026-11-04: you choose as you play it, with the Power already made). */
export function transformCost(st: DcState, pid: string, inst: string): number | null {
  const t = rw(inst)?.transform
  const where = [...P(st, pid).hand, ...(st.turn?.pid === pid ? turnOf(st).played : [])]
  if (!t || !onTurn(st, pid) || !where.includes(inst) || mem(st, `tf_${frontInst(inst)}`)) return null
  return Math.max(0, t.cost - mem(st, 'tfDisc'))
}

function doTransform(st: DcState, pid: string, inst: string, free: boolean) {
  const t = rw(inst)?.transform
  if (!t) return
  if (!free) {
    turnOf(st).power -= Math.max(0, t.cost - mem(st, 'tfDisc'))
    setMem(st, 'tfDisc', 0)
  }
  setMem(st, `tf_${frontInst(inst)}`, 1)
  const next = flip(st, inst)
  log(st, 'transform', pid, inst, baseId(next))
  if (t.weakness) gainWeakness(st, pid)
}

/** Pay a card's Transform cost to flip it: a card in your hand flips there; its back goes on being in your hand. */
export function transformCard(st: DcState, pid: string, inst: string): DcState | null {
  if (!canAct(st, pid) || !P(st, pid).hand.includes(inst)) return null
  const cost = transformCost(st, pid, inst)
  if (cost === null || cost > turnOf(st).power) return null
  const s: DcState = clone(st)
  doTransform(s, pid, inst, false)
  run(s)
  return s
}

/** A Transform card played from the hand, with its cost already made: play it, or pay to flip it into your hand (its
 *  back is played from there later). Asked before anything of the card happens. */
function askTransform(st: DcState, pid: string, inst: string): boolean {
  const cost = transformCost(st, pid, inst)
  const t = st.turn
  if (cost === null || !t || cost > t.power || mem(st, `auto_${inst}`)) return false
  const c = cardOf(inst), back = dcCard(rw(inst)!.transform!.to)
  ask(st, baseId(inst), pid, { [pid]: {
    kind: 'option', min: 1, max: 1, cards: [], show: [inst],
    options: [{ id: 'play', label: `Play ${c.name}` }, { id: 'transform', label: `Transform for ${cost}: ${back.name} into your hand` }],
    text: `${c.name} · Transform ${cost}: play it, or pay ${cost} Power to flip it into ${back.name}, into your hand.`,
  } }, { card: '_rw', step: 'tfChoice', by: pid, data: { src: inst } })
  return true
}

// ── Abilities on the screen: Transform each card in play, clear the Pack ────────────────────────────────────────

export interface RwAbility { key: string; source: string; label: string; ready: boolean; paid?: true }

/** None now: Transform is chosen as a card is played (askTransform), and clearing the Pack is off (the user's call,
 *  2026-11-04: play until it's empty). The Pack's clear (clearPack) stays in the engine, unoffered. */
export function rwAbilities(st: DcState, pid: string): RwAbility[] {
  void st; void pid
  return []
}

export function activateRwAbility(st: DcState, pid: string, key: string): DcState | null {
  if (key === 'clearPack') return clearPack(st, pid)
  if (key.startsWith('tf:')) return transformCard(st, pid, key.slice(3))
  return null
}

// ── Playing ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Locations whose "first time each turn" this card sets off (each once a turn). */
function locationTriggers(st: DcState, pid: string, inst: string): string[] {
  const c = cardOf(inst)
  const fx = fxOf(inst)
  const out: string[] = []
  for (const loc of P(st, pid).locations) {
    if (loc === inst || cardOf(loc).type !== 'location') continue
    const first = rw(loc)?.ongoing?.first
    if (!first || mem(st, `loc_${loc}`)) continue
    const keyword = first.keyword?.some(kw => (kw === 'ritual' ? !!c.rw?.ritual : hasOp(fx, kw)))
    if ((first.transformed && isTransformed(inst)) || (first.sub && c.type === first.sub) || keyword) {
      setMem(st, `loc_${loc}`, 1)
      out.push(loc)
    }
  }
  return out
}

/** A card is played (from hand, the top of the deck by Accelerate, or a Deployed card kept): note its pips, set off
 *  Locations, then run its effect and any Mods attached to it. */
function play(st: DcState, pid: string, inst: string) {
  if (askTransform(st, pid, inst)) return
  playNow(st, pid, inst)
}

function playNow(st: DcState, pid: string, inst: string) {
  const t = turnOf(st)
  const p = P(st, pid)
  const c = cardOf(inst)
  const p0 = t.power
  // a Ritual is set aside (an accelerated one too)
  if (c.rw?.ritual && remove(t.played, inst)) { p.aside ??= []; p.aside.push(inst); log(st, 'ritual', pid, inst) }
  const triggers = locationTriggers(st, pid, inst)
  const idx = t.playedInsts.length
  t.playedIds.push(c.id)
  t.playedInsts.push(inst)
  if (!t.types.includes(c.type)) t.types.push(c.type)
  for (const s of rwSources(c)) setMem(st, `pip_${s}`, 1)
  log(st, 'play', pid, inst)

  const ops: DcOp[] = triggers.map(loc => ({ k: 'cont' as const, cont: fxCont(pid, loc, rw(loc)!.ongoing!.fx!, t.playedInsts.length) }))
  const fx = fxOf(inst)
  if (c.rw?.mod) ops.push({ k: 'cont', cont: { card: '_rw', step: 'attach', by: pid, data: { src: inst, idx } } })
  else ops.push({ k: 'cont', cont: fxCont(pid, inst, fx, idx) })
  if (c.type === 'equipment') for (const m of modsOn(p, inst)) ops.push({ k: 'cont', cont: fxCont(pid, inst, fxOf(m), idx) })
  ops.push({ k: 'after', pid, draws: 0, logN: st.logCount, p0 })
  st.queue.unshift(...ops)
}

const fxCont = (by: string, src: string, fx: RwFx[], idx: number): DcCont => ({ card: '_rw', step: 'fx', by, data: { src, fx, idx } })

/** Run a card's steps in order, from `fx`, pausing at the first that asks something. */
function runFx(st: DcState, by: string, src: string, idx: number, fx: RwFx[]) {
  for (let i = 0; i < fx.length; i++) {
    const f = fx[i]
    const rest = fx.slice(i + 1)
    const goOn = (step: string, data: Record<string, unknown> = {}): DcCont => ({ card: '_rw', step, by, data: { src, idx, rest, ...data } })
    const p = P(st, by)
    const t = st.turn
    switch (f.op) {
      case 'power': power(st, by, f.n); continue
      case 'draw': drawLogged(st, by, f.n, src); continue
      case 'per': {
        const n = Math.min(f.max ?? Infinity, count(st, by, f.count, src)) * f.n
        if (f.draw) { if (n) drawLogged(st, by, n, src) } else power(st, by, n)
        continue
      }
      case 'rally': {
        const earlier = (t?.playedInsts ?? []).slice(0, idx).filter(c => c !== src)
        if (earlier.some(c => cardOf(c).type === f.sub)) return runFx(st, by, src, idx, [...f.then, ...rest])
        continue
      }
      case 'rampage':
        if (mem(st, 'gen') >= f.x) { log(st, 'rampage', by, src, undefined, { count: f.x, note: fxLabel(f.then) }); return runFx(st, by, src, idx, [...f.then, ...rest]) }
        continue
      case 'conquer':
        if (!t || t.pid !== by) continue
        if (t.defeated) { log(st, 'conquer', by, src, undefined, { note: fxLabel(f.then) }); return runFx(st, by, src, idx, [...f.then, ...rest]) }
        t.later = [...(t.later ?? []), { src, fx: f.then }]
        continue
      case 'corrupt':
        if (!st.weaknesses.length) continue
        return ask(st, baseId(src), by, { [by]: {
          kind: 'option', min: 1, max: 1, cards: [], show: [src],
          options: [{ id: 'yes', label: `Gain a Weakness: ${fxLabel(f.then)}` }, { id: 'no', label: 'No thanks' }],
          text: `${cardOf(src).name} · Corrupt: gain a Weakness for ${fxLabel(f.then)}?`,
        } }, goOn('corrupt', { then: f.then }))
      case 'mutate':
        if (count(st, by, 'metaPlayed', src) > 0) { log(st, 'mutate', by, src, undefined, { note: 'both' }); return runFx(st, by, src, idx, [...f.a, ...f.b, ...rest]) }
        return ask(st, baseId(src), by, { [by]: {
          kind: 'option', min: 1, max: 1, cards: [], show: [src],
          options: [{ id: 'a', label: fxLabel(f.a) }, { id: 'b', label: fxLabel(f.b) }],
          text: `${cardOf(src).name} · Mutate: choose one. (With another Metahuman card played this turn you'd get both.)`,
        } }, goOn('mutate', { a: f.a, b: f.b }))
      case 'duo': {
        const here = [...inPlay(st, by), ...p.hand].filter(c => c !== src)
        const named = (c: string) => cardOf(c).name === f.name || dcCard(baseId(frontInst(c))).name === f.name
        if (here.some(named)) return runFx(st, by, src, idx, [...f.then, ...rest])
        continue
      }
      case 'ifWeak2':
        if (count(st, by, 'weaknessesOwned', src) >= 2) return runFx(st, by, src, idx, [...f.then, ...rest])
        continue
      case 'destroy': {
        if (deckCards(st, by).length <= 10) continue
        const cards = f.from === 'discard' ? [...p.discard] : [...p.hand, ...p.discard]
        if (!cards.length) continue
        return ask(st, baseId(src), by, { [by]: {
          kind: 'choose', min: 0, max: 1, cards, verb: 'DESTROY',
          text: `${cardOf(src).name}: you may destroy a card in your ${f.from === 'discard' ? 'discard pile' : 'hand or discard pile'}.`,
        } }, goOn('destroyed'))
      }
      case 'attack': {
        const targets = foesOf(st, by)
        if (!targets.length) continue
        attack(st, by, baseId(src), targets, 'rwHit', { hit: f.hit })
        continue
      }
      case 'peek': {
        const top = topOfDeck(st, by)
        if (!top) continue
        return ask(st, baseId(src), by, { [by]: {
          kind: 'option', min: 1, max: 1, cards: [], show: [top],
          options: [{ id: 'discard', label: `Discard ${cardOf(top).name}` }, { id: 'keep', label: 'Leave it on top' }],
          text: `${cardOf(src).name}: the top card of your deck is ${cardOf(top).name}. Discard it?`,
        } }, goOn('peeked', { top }))
      }
      case 'tfDiscount': setMem(st, 'tfDisc', mem(st, 'tfDisc') + f.n); continue
      case 'freeTransform': {
        const cards = p.hand.filter(c => transformCost(st, by, c) !== null)
        if (!cards.length) continue
        return ask(st, baseId(src), by, { [by]: {
          kind: 'choose', min: 0, max: 1, cards, verb: 'TRANSFORM',
          text: `${cardOf(src).name}: transform a card in your hand without paying its Transform cost.`,
        } }, goOn('freeTf'))
      }
      case 'twoFace': {
        const top = topOfDeck(st, by)
        const high = !!top && cardOf(top).cost >= 4
        if (top) show(st, by, top, baseId(src), high ? 'Cost 4 or more: +5 Power' : 'Under 4: +2 Power, Two-Face flips back')
        if (high) { power(st, by, 5); continue }
        power(st, by, 2)
        flipBack(st, by, src)
        // the rest of its text (none) would now read the front: stop here
        return
      }
      case 'mayFlipBack':
        return ask(st, baseId(src), by, { [by]: {
          kind: 'option', min: 1, max: 1, cards: [], show: [src],
          options: [{ id: 'yes', label: `Flip back: ${fxLabel(f.then)}` }, { id: 'no', label: `Keep ${cardOf(src).name}` }],
          text: `${cardOf(src).name}: you may flip this back; if you do, ${fxLabel(f.then).toLowerCase()}.`,
        } }, goOn('flipBack', { then: f.then }))
      case 'svLess': if (t && t.pid === by) t.svDiscount += f.n; continue
      case 'counterUp': {
        const ids = [...new Set((t?.playedInsts ?? []).filter(c => c !== src && isTraining(c)))]
        for (const c of ids) { addCounter(p, c); log(st, 'counter', by, c, undefined, { count: countersOn(p, c) }) }
        continue
      }
      case 'training':
        // (a card copied by Mimic has its Training left out: counters need the card)
        addCounter(p, src)
        log(st, 'counter', by, src, undefined, { count: countersOn(p, src) })
        power(st, by, countersOn(p, src))
        continue
      case 'accelerate': {
        if (!t || t.pid !== by) continue
        setMem(st, 'accel', mem(st, 'accel') + 1)
        const top = topOfDeck(st, by)
        log(st, 'accelerate', by, top ?? undefined, undefined, { count: mem(st, 'accel') })
        if (!top) continue
        p.deck.shift()
        if (cardOf(top).type === 'location') p.locations.push(top)
        else t.played.push(top)
        setMem(st, `auto_${top}`, 1)
        st.queue.unshift({ k: 'play', pid: by, inst: top }, { k: 'cont', cont: fxCont(by, src, rest, idx) })
        return
      }
      case 'mimic': {
        const cards = st.lineUp.filter(c => c && cardOf(c).cost <= f.x && !hasOp(fxOf(c), 'mimic'))
        if (!cards.length) continue
        return ask(st, baseId(src), by, { [by]: {
          kind: 'choose', min: 0, max: 1, cards, verb: 'COPY',
          text: `${cardOf(src).name} · Mimic ${f.x}: resolve the text of a card in the Pack costing ${f.x} or less, without gaining it.`,
        } }, goOn('mimicked'))
      }
    }
  }
}

function addCounter(p: DcPlayer, inst: string) {
  const key = k(frontInst(inst))
  p.counters = { ...(p.counters ?? {}), [key]: Math.min(3, (p.counters?.[key] ?? 0) + 1) }
}

/** A step that follows a card's prompt: what the answer does, then the rest of the card. */
function fxAnswered(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const by = cont.by
  const src = cont.data?.src as string
  const idx = (cont.data?.idx as number) ?? 0
  const rest = arr<RwFx>(cont.data?.rest)
  const then = (key: string) => arr<RwFx>(cont.data?.[key])
  const p = P(st, by)
  const opt = optionOf(cont, answers, by)
  let more: RwFx[] = []
  switch (cont.step) {
    case 'corrupt':
      if (opt === 'yes' && st.weaknesses.length) { gainWeakness(st, by); more = then('then'); log(st, 'corrupt', by, src, undefined, { note: fxLabel(more) }) }
      break
    case 'mutate': more = opt === 'b' ? then('b') : then('a'); log(st, 'mutate', by, src, undefined, { note: fxLabel(more) }); break
    case 'destroyed': {
      const c = picked(cont, answers, by)[0]
      if (c) destroyOwn(st, by, c)
      break
    }
    case 'peeked': {
      const top = cont.data?.top as string
      if (opt === 'discard' && p.deck[0] === top) discardCard(st, by, top, 'deck')
      break
    }
    case 'freeTf': {
      const c = picked(cont, answers, by)[0]
      if (c && transformCost(st, by, c) !== null) doTransform(st, by, c, true)
      break
    }
    case 'flipBack':
      if (opt === 'yes') { flipBack(st, by, src); more = then('then') }
      break
    case 'mimicked': {
      const c = picked(cont, answers, by)[0]
      // the copy is only the played text: Training's counter needs the card, and is left out
      if (c) { more = fxOf(c).filter(f => f.op !== 'training'); log(st, 'mimic', by, src, baseId(c)) }
      break
    }
  }
  runFx(st, by, src, idx, [...more, ...rest])
}

/** Destroy one of your own cards (hand, discard pile): its Mods go to your discard pile, its counters are gone. */
function destroyOwn(st: DcState, pid: string, inst: string) {
  const p = P(st, pid)
  const from = takeFromPlayer(p, inst)
  if (!from) return
  const key = k(frontInst(inst))
  const mods = arr<string>(p.mods?.[key])
  if (mods.length) { p.discard.push(...mods); delete p.mods![key] }
  if (p.counters?.[key]) delete p.counters[key]
  destroy(st, pid, inst, from)
}

/** A Mod played: attach it to an Equipment you have in play (asking which, if there's a choice). With none, it's
 *  played as an ordinary card. */
function attachStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const by = cont.by
  const src = cont.data?.src as string
  const idx = (cont.data?.idx as number) ?? 0
  const p = P(st, by)
  const targets = inPlay(st, by).filter(c => c !== src && cardOf(c).type === 'equipment' && !rw(c)?.mod)
  if (cont.step === 'attach' && targets.length > 1) {
    return ask(st, baseId(src), by, { [by]: {
      kind: 'choose', min: 1, max: 1, cards: targets, verb: 'ATTACH',
      text: `${cardOf(src).name} · Mod: attach it to an Equipment you have in play. It gains this card's text for good.`,
    } }, { card: '_rw', step: 'attached', by, data: { src, idx } })
  }
  const target = cont.step === 'attached' ? picked(cont, answers, by)[0] : targets[0]
  if (target && remove(turnOf(st).played, src)) {
    const key = k(frontInst(target))
    p.mods = { ...(p.mods ?? {}), [key]: [...arr<string>(p.mods?.[key]), src] }
    log(st, 'mod', by, src, baseId(target))
  }
  // its text resolves now, as it's attached (and then each time the Equipment is played)
  runFx(st, by, src, idx, fxOf(src))
}

// ── Attacks and Defend ──────────────────────────────────────────────────────────────────────────────────────────

function defenses(st: DcState, pid: string): string[] {
  return P(st, pid).hand.filter(c => !!rw(c)?.defend)
}

function defended(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const all = answersOf(cont, answers)
  const targets = dataList(cont, 'targets')
  const hits: string[] = []
  for (const f of targets) {
    const d = all[f]?.cards[0]
    if (!d) { hits.push(f); continue }
    const q = P(st, f)
    log(st, 'defend', f, d, (cont.data?.cardId as string) ?? '')
    if (remove(q.hand, d)) q.discard.push(d)
    // a Defend bonus between your turns: only its draws count (Power made off your turn is lost)
    for (const x of rw(d)?.defend ?? []) if (x.op === 'draw') drawLogged(st, f, x.n, d)
  }
  for (const f of hits) log(st, 'hit', f, (cont.data?.cardId as string) ?? '')
  andThen(st, { card: cont.data?.cardId as string, step: cont.data?.step as string, by: cont.by, data: { ...(cont.data ?? {}), hits, answers: {} } })
}

/** An Attack's effect on the foes it hit. */
function hit(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const hits = dataList(cont, 'hits')
  const what = cont.data?.hit as string
  const card = cont.card
  const name = dcCard(card).name
  const each = (fn: (f: string, q: DcPlayer) => PromptIn | null) => {
    const prompts: Record<string, PromptIn> = {}
    for (const f of hits) { const pr = fn(f, P(st, f)); if (pr) prompts[f] = pr }
    return prompts
  }
  const next = (step: string): DcCont => ({ card, step, by: cont.by, data: { hits, hit: what } })
  if (cont.step === 'rwHit') {
    switch (what) {
      case 'weakness': for (const f of hits) gainWeakness(st, f); return
      case 'millCost1':
        for (const f of hits) {
          const top = topOfDeck(st, f)
          if (!top) continue
          const goes = cardOf(top).cost >= 1
          show(st, f, top, card, goes ? 'Cost 1 or more: discarded' : 'Cost 0: stays on top')
          if (goes) discardCard(st, f, top, 'deck')
        }
        return
      case 'discard':
        return ask(st, card, cont.by, each((_, q) => (q.hand.length ? { kind: 'choose', min: 1, max: 1, cards: [...q.hand], verb: 'DISCARD',
          text: `${name}: discard a card.` } : null)), next('rwHit2'))
      case 'topdeck':
        return ask(st, card, cont.by, each((_, q) => (q.hand.length ? { kind: 'choose', min: 1, max: 1, cards: [...q.hand], verb: 'TOP',
          text: `${name}: put a card from your hand on top of your deck.` } : null)), next('rwHit2'))
      case 'flipBackDiscard':
        return ask(st, card, cont.by, each((_, q) => {
          const cards = q.discard.filter(isTransformed)
          return cards.length ? { kind: 'choose', min: 1, max: 1, cards, verb: 'FLIP BACK', text: `${name}: choose a transformed card in your discard pile to flip back.` } : null
        }), next('rwHit2'))
    }
    return
  }
  // rwHit2: the answers
  for (const [f, a] of Object.entries(answersOf(cont, answers))) {
    const q = P(st, f)
    for (const c of a.cards) {
      if (what === 'discard') discardCard(st, f, c)
      else if (what === 'topdeck') { if (remove(q.hand, c)) { q.deck.unshift(c); log(st, 'topdeck', f, c, undefined, { from: 'hand' }) } }
      else if (what === 'flipBackDiscard') flipBack(st, f, c)
    }
  }
}

// ── First Appearances ───────────────────────────────────────────────────────────────────────────────────────────

function firstAppearance(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const hits = dataList(cont, 'hits')
  const sv = cont.card
  const name = dcCard(sv).name
  let ops = arr<RwFa>(cont.data?.ops)
  if (cont.step === 'fa') ops = dcCard(sv).rw?.fa ?? []
  else {
    // the answers to the step before
    const op = cont.data?.op as RwFa
    for (const [f, a] of Object.entries(answersOf(cont, answers))) {
      const q = P(st, f)
      if (op.op === 'discard' || op.op === 'downTo') for (const c of a.cards) discardCard(st, f, c)
      else if (op.op === 'topdeck') {
        const top = a.cards.filter(c => remove(q.hand, c))
        q.deck.unshift(...top)
        for (const c of top) log(st, 'topdeck', f, c, undefined, { from: 'hand' })
      } else if (op.op === 'flipBack') for (const c of a.cards) flipBack(st, f, c)
      else if (op.op === 'loseCounter') {
        const c = a.cards[0]
        if (c && countersOn(q, c)) {
          const key = k(frontInst(c))
          q.counters![key] -= 1
          if (q.counters![key] <= 0) delete q.counters![key]
        } else if (c) discardCard(st, f, c)
      } else if (op.op === 'discard2OrWeakness') {
        if (a.option === 'weakness') gainWeakness(st, f)
        else if (a.cards.length) for (const c of a.cards) discardCard(st, f, c)
      }
    }
    if (cont.step === 'faOr') {
      // Morgaine: those who chose to discard now pick their two
      const disc = Object.entries(answersOf(cont, answers)).filter(([, a]) => a.option === 'discard').map(([f]) => f)
      if (disc.length) {
        return ask(st, sv, '', Object.fromEntries(disc.map(f => [f, { kind: 'choose' as const, min: 2, max: 2, cards: [...P(st, f).hand], verb: 'DISCARD',
          text: `${name} appears: discard 2 cards.` }])), { card: sv, step: 'faAns', by: '', data: { hits, ops, op: { op: 'discard', n: 2 } } })
      }
    }
  }
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]
    const rest = ops.slice(i + 1)
    const prompts: Record<string, PromptIn> = {}
    const goOn = (step = 'faAns'): DcCont => ({ card: sv, step, by: '', data: { hits, ops: rest, op } })
    for (const f of hits) {
      const q = P(st, f)
      switch (op.op) {
        case 'weakness': gainWeakness(st, f); break
        case 'weaknessTop': gainWeakness(st, f, true); break
        case 'discardRandom': if (q.hand.length) discardCard(st, f, q.hand[Math.floor(rand(st) * q.hand.length)]); break
        case 'mill':
          for (let n = 0; n < op.n; n++) { const top = topOfDeck(st, f); if (top) discardCard(st, f, top, 'deck') }
          break
        case 'flipBackAll':
          for (const c of ownedCards(q).filter(isTransformed)) flipBack(st, f, c)
          break
        case 'discard':
          if (q.hand.length) prompts[f] = { kind: 'choose', min: Math.min(op.n, q.hand.length), max: Math.min(op.n, q.hand.length), cards: [...q.hand], verb: 'DISCARD', text: `${name} appears: discard ${op.n === 1 ? 'a card' : op.n + ' cards'}.` }
          break
        case 'downTo':
          if (q.hand.length > op.n) prompts[f] = { kind: 'choose', min: q.hand.length - op.n, max: q.hand.length - op.n, cards: [...q.hand], verb: 'DISCARD', text: `${name} appears: discard down to ${op.n} cards.` }
          break
        case 'topdeck':
          if (q.hand.length) prompts[f] = { kind: 'choose', min: Math.min(op.n, q.hand.length), max: Math.min(op.n, q.hand.length), cards: [...q.hand], verb: 'TOP', ordered: true, text: `${name} appears: put ${op.n} cards from your hand on top of your deck. The first you pick ends up on top.` }
          break
        case 'flipBack': {
          const cards = ownedCards(q).filter(isTransformed)
          if (cards.length) prompts[f] = { kind: 'choose', min: 1, max: 1, cards, verb: 'FLIP BACK', text: `${name} appears: flip back a transformed card you own.` }
          break
        }
        case 'loseCounter': {
          const cards = ownedCards(q).filter(c => countersOn(q, c) > 0)
          if (cards.length) prompts[f] = { kind: 'choose', min: 1, max: 1, cards, verb: 'LOSE 1', text: `${name} appears: choose a Training card to lose a counter.` }
          else if (q.hand.length) prompts[f] = { kind: 'choose', min: 1, max: 1, cards: [...q.hand], verb: 'DISCARD', text: `${name} appears: you have no Training counter, so discard a card.` }
          break
        }
        case 'discard2OrWeakness':
          prompts[f] = { kind: 'option', min: 1, max: 1, cards: [], options: [
            ...(q.hand.length >= 2 ? [{ id: 'discard', label: 'Discard 2 cards' }] : []),
            ...(st.weaknesses.length ? [{ id: 'weakness', label: 'Gain a Weakness' }] : []),
            ...(q.hand.length < 2 && !st.weaknesses.length ? [{ id: 'discard', label: 'Discard your hand' }] : []),
          ], text: `${name} appears: discard 2 cards, or gain a Weakness.` }
          break
      }
    }
    if (Object.keys(prompts).length) return ask(st, sv, '', prompts, goOn(op.op === 'discard2OrWeakness' ? 'faOr' : 'faAns'))
  }
}

// ── The turn's start and end ────────────────────────────────────────────────────────────────────────────────────

/** A turn begins: Rituals set aside resolve (then are discarded), then upkeep on Deployed cards. */
function began(st: DcState, pid: string) {
  const p = P(st, pid)
  const ops: DcOp[] = []
  for (const r of [...(p.aside ?? [])]) {
    ops.push({ k: 'cont', cont: { card: '_rw', step: 'ritual', by: pid, data: { src: r } } })
  }
  if (p.locations.some(c => rw(c)?.deploy)) ops.push({ k: 'cont', cont: { card: '_rw', step: 'upkeep', by: pid } })
  st.queue.push(...ops)
}

function upkeep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const pid = cont.by
  const p = P(st, pid)
  const deployed = p.locations.filter(c => rw(c)?.deploy)
  if (cont.step === 'upkeep') {
    if (!deployed.length) return
    return ask(st, '_upkeep', pid, { [pid]: {
      kind: 'choose', min: 0, max: Math.min(deployed.length, p.hand.length), cards: deployed, verb: 'KEEP',
      text: `Upkeep: keep a Deployed card by discarding a card from your hand for it. Any you don't keep go to your discard pile.`,
    } }, { card: '_rw', step: 'upkeepKept', by: pid })
  }
  if (cont.step === 'upkeepKept') {
    const keep = picked(cont, answers, pid).filter(c => deployed.includes(c))
    for (const c of deployed) if (!keep.includes(c) && remove(p.locations, c)) { p.discard.push(c); log(st, 'discard', pid, c, undefined, { from: 'locations' }) }
    if (!keep.length) return
    return ask(st, '_upkeep', pid, { [pid]: {
      kind: 'choose', min: keep.length, max: keep.length, cards: [...p.hand], verb: 'DISCARD',
      text: `Upkeep: discard ${keep.length === 1 ? 'a card' : keep.length + ' cards'} to keep ${keep.map(c => cardOf(c).name).join(' and ')}.`,
    } }, { card: '_rw', step: 'upkeepPaid', by: pid, data: { keep } })
  }
  // upkeepPaid: discard, then each card kept works again this turn (it's played, without moving)
  for (const c of picked(cont, answers, pid)) discardCard(st, pid, c)
  for (const c of [...dataList(cont, 'keep')].reverse()) if (p.locations.includes(c)) { setMem(st, `auto_${c}`, 1); st.queue.unshift({ k: 'play', pid, inst: c }) }
}

function endTurnStep(st: DcState): DcCont {
  return { card: '_turn', step: 'cleanUp', by: turnOf(st).pid }
}

function cleanUp(st: DcState) {
  const t = turnOf(st)
  const pid = t.pid
  const p = P(st, pid)
  log(st, 'cleanup', pid)
  // Deployed cards stay in play; everything else played, and the hand, to the discard pile
  for (const c of t.played) (rw(c)?.deploy ? p.locations : p.discard).push(c)
  p.discard.push(...p.hand)
  p.hand = []
  t.played = []
  drawRaw(st, pid, HAND_SIZE)
  if (mem(st, 'endAfter')) return endGame(st)
  if (!packLeft(st) && !dealPack(st)) return endGame(st)
  if (!st.svFaceUp) {
    const top = st.superVillains[0]
    if (!top) return endGame(st)
    st.svFaceUp = true
    log(st, 'reveal', '', top)
    andThen(st, { card: '_turn', step: 'next', by: pid })
    if (rw(top)?.fa?.length) attack(st, '', baseId(top), everyoneFrom(st, pid), 'fa')
    return
  }
  andThen(st, { card: '_turn', step: 'next', by: pid })
}

/** The top Super-Villain is defeated: into the discard pile (a card of the deck from now on), Conquer bonuses, and the
 *  game ends at once if it was the last. */
function defeated(st: DcState, pid: string, sv: string) {
  // a trophy, never in the deck (the user's call, 2026-11-04): its VP count at the end, its text is a one-time reward
  P(st, pid).scorePile.push(sv)
  log(st, 'defeat', pid, sv, undefined, { from: 'superVillain' })
  const t = turnOf(st)
  const later = arr<{ src: string; fx: RwFx[] }>(t.later)
  delete t.later
  if (!st.superVillains.length) {
    st.queue.unshift({ k: 'cont', cont: { card: '_rw', step: 'gameOver', by: pid } })
  }
  for (const l of later) log(st, 'conquer', pid, l.src, undefined, { note: fxLabel(arr<RwFx>(l.fx)) })
  st.queue.unshift(...later.map(l => ({ k: 'cont' as const, cont: fxCont(pid, l.src, arr<RwFx>(l.fx), 0) })))
  // the reward, now, before any Conquer bonus waiting
  st.queue.unshift({ k: 'cont', cont: fxCont(pid, sv, fxOf(sv), turnOf(st).playedInsts.length) })
}

// ── Steps ───────────────────────────────────────────────────────────────────────────────────────────────────────

function step(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  if (cont.card === '_rw') {
    switch (cont.step) {
      case 'draft1': return drafted(st, cont, answers, 1)
      case 'draft2': return drafted(st, cont, answers, 2)
      case 'fx': return runFx(st, cont.by, cont.data?.src as string, (cont.data?.idx as number) ?? 0, arr<RwFx>(cont.data?.fx))
      case 'attach': case 'attached': return attachStep(st, cont, answers)
      case 'tfChoice': {
        const src = cont.data?.src as string
        const by = cont.by
        if (optionOf(cont, answers, by) === 'transform' && transformCost(st, by, src) !== null && remove(turnOf(st).played, src)) {
          P(st, by).hand.push(src)
          doTransform(st, by, src, false)
          return
        }
        return playNow(st, by, src)
      }
      case 'ritual': {
        const src = cont.data?.src as string
        const p = P(st, cont.by)
        if (!remove(p.aside ?? [], src)) return
        p.discard.push(src)
        log(st, 'discard', cont.by, src, undefined, { from: 'locations', note: 'Ritual resolved' })
        return runFx(st, cont.by, src, 0, rw(src)?.ritual ?? [])
      }
      case 'upkeep': case 'upkeepKept': case 'upkeepPaid': return upkeep(st, cont, answers)
      case 'gameOver': return endGame(st)
      default: return fxAnswered(st, cont, answers)
    }
  }
  if (cont.card === '_attack' && cont.step === 'defended') return defended(st, cont, answers)
  if (cont.card === '_turn' && cont.step === 'cleanUp') return cleanUp(st)
  if (cont.step === 'rwHit' || cont.step === 'rwHit2') return hit(st, cont, answers)
  if (cont.step === 'fa' || cont.step === 'faAns' || cont.step === 'faOr') return firstAppearance(st, cont, answers)
}

/** Cards that look at a deck when played, so they can't be undone. */
const PEEKS = new Set(RW_ALL.filter(c => hasOp(c.rw?.fx, 'peek') || hasOp(c.rw?.fx, 'twoFace')).map(c => c.id))

export const REWORK_RULES: DcRules = {
  setup, play, step, defeated, endTurn: endTurnStep, defenses, began, price,
  tieOnCards: false,
  peeks: PEEKS,
}

// ── Scoring ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** A card's VP at the end: printed on the face showing, or its game-end rule (Double Life). */
export function rwWorth(id: string, ownedIds: string[]): number {
  const c = dcCard(id)
  if (c.vp !== null) return c.vp
  if (c.rw?.gameEnd === 'transformedOwned5') return Math.min(5, ownedIds.filter(x => !!dcCard(x).rw?.front).length)
  return 0
}

// ── For the screens ─────────────────────────────────────────────────────────────────────────────────────────────

/** What a card shows about its source and pips, in words, for the card faces until design draws them. */
export function sourceLine(c: DcCard): string {
  const r = c.rw
  if (!r) return ''
  const src = Array.isArray(r.source) ? r.source.map(s => RW_SOURCE_NAME[s]).join(' / ') : RW_SOURCE_NAME[r.source]
  const pipSrc = r.pipSource ? RW_SOURCE_NAME[r.pipSource] : ''
  const pips = r.pips ? ' · ' + '●'.repeat(r.pips) + (pipSrc ? ' ' + pipSrc : Array.isArray(r.source) ? ' either' : '') : ''
  return src + pips
}


