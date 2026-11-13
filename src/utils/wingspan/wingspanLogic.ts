// Wingspan Pocket (Pokémon theme): the rules engine (docs/games/wingspan.md). Pure: every move takes the room's
// state and returns the next one, or null when the move isn't allowed. The screens send the difference to Firebase
// with wingspanPatch. Shuffles after the deal use the seed kept in the state, so they come out the same everywhere.
//
//   a turn  = one Nest action (catch a Pokémon, draw 2 cards, or lay up to 3 eggs), then the Party's Moves left to
//             right (each optional), then the Tall Grass refills from the deck beside each gap
//   the end = a sixth Pokémon in a Party (or, rarely, the decks running dry): play on until everyone has had the
//             same number of turns
import type { WingspanFood } from '../../data/wingspanCards'
import { WINGSPAN_GOALS } from '../../data/wingspanCards'
import type {
  DeckKey, WingspanBagCard, WingspanDecks, WingspanLogEntry, WingspanPartyMember, WingspanPlayer, WingspanState,
  WingspanTask, WingspanTurn,
} from '../../types/wingspan'
import { DECK_KEYS } from '../../types/wingspan'
import { ALL_CARD_IDS, birdOf, cardHeight, foodKey, foodsOf } from './cards'
import type { GreenSet, Payment } from './cost'
import { NO_GREENS, canAfford, validatePayment } from './cost'
import type { Atom, BrownPower, PowerEffect } from './powers'
import { isGreen, parsePower } from './powers'

export const WINGSPAN_MIN_PLAYERS = 2
export const WINGSPAN_MAX_PLAYERS = 5
export const PARTY_MAX = 6
export const DAY_CARE_LIMIT = 3
export const DEAL = 6
export const LOG_MAX = 40

type Rng = () => number

/** An answer to the question a power is asking (the pending task). */
export type WingspanAnswer =
  | { kind: 'skip' }
  | { kind: 'option'; index: number }
  /** a deck, 0–3 */
  | { kind: 'deck'; deck: number }
  /** a face-up Pokémon in the Tall Grass, 0–3 */
  | { kind: 'faceUp'; slot: number }
  /** a card in your Bag */
  | { kind: 'bag'; index: number }
  /** where an egg goes or comes from: -1 Day Care, otherwise a Party place */
  | { kind: 'egg'; target: number }
  /** a card in the discard pile */
  | { kind: 'discard'; index: number }
  /** a Pokémon to copy: a Party place (yours for copyOwn, the right player's for copyRight) */
  | { kind: 'party'; index: number }

/** A Nest action's draw: a face-up Pokémon or a deck's top item. */
export type DrawPick = { kind: 'deck'; deck: number } | { kind: 'faceUp'; slot: number }

// ── helpers ───────────────────────────────────────────────────────────────────────────────────────────────────

export function shuffled<T>(items: T[], rng: Rng = Math.random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** A seeded generator that moves the state's seed on as it's used (mulberry32). */
function seeded(st: { seed: number }): Rng {
  return () => {
    st.seed = (st.seed + 0x6D2B79F5) | 0
    let t = st.seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

const POWER_CACHE: Record<string, PowerEffect | null> = {}
/** A card's power, read once. */
export function powerOf(cardId: string): PowerEffect | null {
  if (!(cardId in POWER_CACHE)) POWER_CACHE[cardId] = parsePower(birdOf(cardId).power)
  return POWER_CACHE[cardId]
}
const isBrownCard = (cardId: string) => { const e = powerOf(cardId); return !!e && !isGreen(e) }
const isCopyCard = (cardId: string) => powerOf(cardId)?.kind === 'copy'

const emptyDecks = (): WingspanDecks => ({ d0: [], d1: [], d2: [], d3: [] })
const deckOf = (st: WingspanState, i: number): string[] => st.decks[DECK_KEYS[i] as DeckKey] ?? []
export const deckTop = (st: WingspanState, i: number): string | null => deckOf(st, i)[0] ?? null

function log(st: WingspanState, e: WingspanLogEntry) {
  st.log.push(e)
  if (st.log.length > LOG_MAX) st.log = st.log.slice(-LOG_MAX)
}

/** Is anyone still picking their two starting Pokémon (advanced)? */
export const anyoneStarting = (st: WingspanState) => st.seatOrder.some(id => (st.players[id]?.starting?.length ?? 0) > 0)

const isTurnOf = (st: WingspanState, pid: string) =>
  st.phase === 'playing' && !!st.turn && st.turn.player === pid && !!st.players[pid] && !anyoneStarting(st)

/** The player on your left (the next in turn order) and on your right (the one before). */
export function neighbourOf(st: WingspanState, pid: string, side: 'left' | 'right'): string {
  const n = st.seatOrder.length
  const i = st.seatOrder.indexOf(pid)
  return st.seatOrder[(i + (side === 'left' ? 1 : n - 1)) % n]
}

/** The green Abilities working for a player: their own, plus the one their Lyrebird copied, and only on their turn. */
export function greensFor(st: WingspanState, pid: string): GreenSet {
  if (st.turn?.player !== pid) return NO_GREENS
  const g: GreenSet = { ignore: [], useAsAny: [], powersAny: [] }
  const cards = (st.players[pid]?.party ?? []).map(m => m.card)
  const copied = st.turn.copiedGreen
  if (copied) {
    const c = st.players[copied.owner]?.party[copied.at]?.card
    if (c) cards.push(c)
  }
  for (const c of cards) {
    const e = powerOf(c)
    if (e?.kind === 'ignore') g.ignore.push(e.food)
    else if (e?.kind === 'useAsAny') g.useAsAny.push(e.food)
    else if (e?.kind === 'powersAny') g.powersAny.push(e.food)
  }
  return g
}

/** An atom as it works for this player now ("[fish] in powers are any" makes a fish step any item). */
export function effectiveAtom(atom: Atom, greens: GreenSet): Atom {
  if ((atom.kind === 'draw' || atom.kind === 'tuck' || atom.kind === 'discard' || atom.kind === 'gain')
    && greens.powersAny.includes(atom.what as WingspanFood)) {
    return { ...atom, what: 'any' } as Atom
  }
  return atom
}

const showsFood = (cardId: string, what: string) => what === 'any' || foodsOf(cardId).includes(what as WingspanFood)

/** Room for an egg: -1 Day Care, or a Party place. */
export function eggRoom(p: WingspanPlayer, target: number): boolean {
  if (target === -1) return p.dayCareEggs < DAY_CARE_LIMIT
  const m = p.party[target]
  return !!m && m.eggs < birdOf(m.card).eggLimit
}
export const eggTargets = (p: WingspanPlayer) => [-1, ...p.party.map((_, i) => i)].filter(t => eggRoom(p, t))

// ── decks ─────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * An empty deck is rebuilt at once: the bottom half of the discard pile, shuffled, or, with no discard, the bottom
 * half of the largest deck. With no discard and no other deck over 2 cards, the end is triggered instead.
 */
function refillDecks(st: WingspanState, rng: Rng) {
  DECK_KEYS.forEach((k, i) => {
    if (st.decks[k].length > 0) return
    if (st.discard.length > 0) {
      const n = Math.ceil(st.discard.length / 2)
      st.decks[k] = shuffled(st.discard.splice(0, n), rng)
      log(st, { p: st.turn?.player ?? '', k: 'reshuffle', n: i })
      return
    }
    const largest = DECK_KEYS.filter(o => o !== k).sort((a, b) => st.decks[b].length - st.decks[a].length)[0]
    const from = st.decks[largest]
    if (from.length >= 3) {
      const n = Math.floor(from.length / 2)
      st.decks[k] = shuffled(from.splice(from.length - n), rng)
      log(st, { p: st.turn?.player ?? '', k: 'reshuffle', n: i })
    } else if (!st.finalRound && st.turn) {
      st.finalRound = { by: st.turn.player, why: 'decks' }
      log(st, { p: st.turn.player, k: 'final', n: 1 })
    }
  })
}

function takeTop(st: WingspanState, i: number, rng: Rng): string | null {
  const c = st.decks[DECK_KEYS[i]].shift() ?? null
  refillDecks(st, rng)
  return c
}

// ── the room ──────────────────────────────────────────────────────────────────────────────────────────────────

export function buildWingspanPlayer(id: string, name: string, isHost: boolean, seatIndex: number): WingspanPlayer {
  return { id, name, isHost, connected: true, seatIndex, dayCareEggs: 0, party: [], bag: [] }
}

const reseat = (p: WingspanPlayer, seatIndex: number): WingspanPlayer => ({
  ...buildWingspanPlayer(p.id, p.name, p.isHost, seatIndex), connected: p.connected,
})

export function buildInitialWingspanState(roomCode: string, hostId: string, hostName: string): WingspanState {
  return {
    gameType: 'wingspan', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildWingspanPlayer(hostId, hostName, true, 0) },
    seatOrder: [hostId],
    settings: { goals: false },
    seed: 1, decks: emptyDecks(), faceUp: [], discard: [], goals: [], round: 0, log: [],
  }
}

/** The host turns the advanced game (goals, and choosing the starting Pokémon) on or off in the lobby. */
export function setWingspanGoals(st: WingspanState, on: boolean): WingspanState | null {
  if (st.phase !== 'lobby') return null
  return { ...clone(st), settings: { goals: on } }
}

/** Deal a new game. `first`: which seat starts (for tests); left out, it's random. */
export function startWingspan(st: WingspanState, rng: Rng = Math.random, first?: number): WingspanState | null {
  const seats = st.seatOrder.filter(id => st.players[id])
  if (seats.length < WINGSPAN_MIN_PLAYERS || seats.length > WINGSPAN_MAX_PLAYERS) return null
  const deck = shuffled(ALL_CARD_IDS, rng)
  const starter = first ?? Math.floor(rng() * seats.length)
  const order = [...seats.slice(starter), ...seats.slice(0, starter)]
  const advanced = st.settings.goals
  const players: Record<string, WingspanPlayer> = {}
  order.forEach((id, seatIndex) => {
    const dealt = deck.splice(0, DEAL)
    const p = reseat(st.players[id], seatIndex)
    p.dayCareEggs = 1
    if (advanced) p.starting = dealt
    else p.bag = dealt.map((card, i): WingspanBagCard => ({ card, side: i < 2 ? 'bird' : 'food' }))
    players[id] = p
  })
  // the rest in four roughly equal decks, the top card of each flipped to its Pokémon side beside it
  const decks = emptyDecks()
  deck.forEach((c, i) => decks[DECK_KEYS[i % 4]].push(c))
  const faceUp = DECK_KEYS.map(k => decks[k].shift() ?? '')
  const goals = advanced ? shuffled(WINGSPAN_GOALS.map((_, i) => i), rng).slice(0, 2) : []
  return {
    gameType: 'wingspan', roomCode: st.roomCode, hostId: st.hostId, createdAt: st.createdAt, settings: { ...st.settings },
    phase: 'playing', players, seatOrder: order,
    seed: Math.floor(rng() * 2 ** 31), decks, faceUp, discard: [], goals, round: 0, log: [],
    turn: { player: order[0], step: 'action', marker: 0, queue: [] },
  }
}

/** Advanced: keep two of the six dealt cards as Pokémon; the other four are items. */
export function chooseStartingPokemon(st: WingspanState, pid: string, birds: string[]): WingspanState | null {
  const p = st.players[pid]
  const dealt = p?.starting ?? []
  if (st.phase !== 'playing' || dealt.length === 0 || birds.length !== 2 || birds[0] === birds[1]) return null
  if (!birds.every(b => dealt.includes(b))) return null
  const next = clone(st)
  const me = next.players[pid]
  me.bag = dealt.map(card => ({ card, side: birds.includes(card) ? 'bird' : 'food' }))
  delete me.starting
  return next
}

/** Back to the lobby with the same players and settings. */
export function wingspanToLobby(st: WingspanState): WingspanState {
  const players: Record<string, WingspanPlayer> = {}
  st.seatOrder.filter(id => st.players[id]).forEach((id, i) => { players[id] = reseat(st.players[id], i) })
  return {
    ...buildInitialWingspanState(st.roomCode, st.hostId, ''),
    createdAt: st.createdAt, settings: { ...st.settings }, players,
    seatOrder: Object.keys(players).sort((a, b) => players[a].seatIndex - players[b].seatIndex),
  }
}

// ── the Nest action ───────────────────────────────────────────────────────────────────────────────────────────

const actionOpen = (st: WingspanState, pid: string) => isTurnOf(st, pid) && st.turn!.step === 'action' && !st.turn!.action
const drawing = (st: WingspanState, pid: string) =>
  isTurnOf(st, pid) && st.turn!.step === 'action' && (!st.turn!.action || (st.turn!.action === 'draw' && (st.turn!.drawsLeft ?? 0) > 0))

/** Every card a draw could take now. */
export function drawPicks(st: WingspanState): DrawPick[] {
  const out: DrawPick[] = []
  st.faceUp.forEach((c, slot) => { if (c) out.push({ kind: 'faceUp', slot }) })
  DECK_KEYS.forEach((_, deck) => { if (deckTop(st, deck)) out.push({ kind: 'deck', deck }) })
  return out
}

function toPowers(st: WingspanState) {
  const t = st.turn!
  t.step = 'powers'
  t.marker = 0
  delete t.drawsLeft
  seekBrown(st)
}

/** Move the marker on past green Pokémon (they're skipped while stepping). */
function seekBrown(st: WingspanState) {
  const t = st.turn!
  const party = st.players[t.player].party
  while (t.marker < party.length && !isBrownCard(party[t.marker].card)) t.marker++
}

/** Nest action 1: catch the Pokémon at bagIndex, paying for it. It goes on the right end of the Party. */
export function playPokemon(st: WingspanState, pid: string, bagIndex: number, payment: Payment): WingspanState | null {
  if (!actionOpen(st, pid)) return null
  const p = st.players[pid]
  if (p.party.length >= PARTY_MAX) return null
  if (validatePayment(p, bagIndex, payment, greensFor(st, pid))) return null
  const next = clone(st)
  const me = next.players[pid]
  const card = me.bag[bagIndex].card
  for (const src of payment.eggs) { if (src === -1) me.dayCareEggs--; else me.party[src].eggs-- }
  for (const i of [...payment.food, bagIndex].sort((a, b) => b - a)) {
    const [gone] = me.bag.splice(i, 1)
    if (i !== bagIndex) next.discard.push(gone.card)
  }
  me.party.push({ card, eggs: 0, xp: [] })
  next.turn!.action = 'play'
  log(next, { p: pid, k: 'play', c: card })
  if (me.party.length >= PARTY_MAX && !next.finalRound) {
    next.finalRound = { by: pid, why: 'party' }
    log(next, { p: pid, k: 'final' })
  }
  toPowers(next)
  return next
}

/** Nest action 2: draw one of the two cards (call twice). A face-up Pokémon stays a Pokémon; a deck's top an item. */
export function drawCards(st: WingspanState, pid: string, pick: DrawPick): WingspanState | null {
  if (!drawing(st, pid)) return null
  const next = clone(st)
  const rng = seeded(next)
  const me = next.players[pid]
  if (pick.kind === 'faceUp') {
    const c = next.faceUp[pick.slot]
    if (!c) return null
    next.faceUp[pick.slot] = ''
    me.bag.push({ card: c, side: 'bird' })
    log(next, { p: pid, k: 'draw', c })
  } else {
    if (!deckTop(next, pick.deck)) return null
    const c = takeTop(next, pick.deck, rng)!
    me.bag.push({ card: c, side: 'food' })
    log(next, { p: pid, k: 'drawFood', c, n: pick.deck })
  }
  const t = next.turn!
  t.action = 'draw'
  t.drawsLeft = (t.drawsLeft ?? 2) - 1
  if (t.drawsLeft <= 0 || drawPicks(next).length === 0) toPowers(next)
  return next
}

/** The decks whose top items are exactly the same, when 3 or more are: the optional clear-out while drawing. */
export function matchingFoodDecks(st: WingspanState): number[] {
  const tops = DECK_KEYS.map((_, i) => deckTop(st, i))
  const counts: Record<string, number[]> = {}
  tops.forEach((c, i) => { if (c) (counts[foodKey(c)] ??= []).push(i) })
  return Object.values(counts).find(d => d.length >= 3) ?? []
}

/** While drawing: discard 3 or more face-up items that are exactly the same. It counts as starting to draw. */
export function discardMatchingFood(st: WingspanState, pid: string): WingspanState | null {
  if (!drawing(st, pid)) return null
  const decks = matchingFoodDecks(st)
  if (decks.length < 3) return null
  const next = clone(st)
  const rng = seeded(next)
  for (const i of decks) next.discard.push(next.decks[DECK_KEYS[i]].shift()!)
  refillDecks(next, rng)
  const t = next.turn!
  t.action = 'draw'
  t.drawsLeft = t.drawsLeft ?? 2
  log(next, { p: pid, k: 'clear', n: decks.length })
  if (drawPicks(next).length === 0) toPowers(next)
  return next
}

/** Nest action 3: lay up to 3 eggs, each on a different card with room (-1 = Day Care). */
export function layEggs(st: WingspanState, pid: string, targets: number[]): WingspanState | null {
  if (!actionOpen(st, pid)) return null
  const p = st.players[pid]
  const room = eggTargets(p)
  if (targets.length > 3 || new Set(targets).size !== targets.length) return null
  if (!targets.every(t => room.includes(t))) return null
  if (targets.length === 0 && room.length > 0) return null
  const next = clone(st)
  const me = next.players[pid]
  for (const t of targets) { if (t === -1) me.dayCareEggs++; else me.party[t].eggs++ }
  next.turn!.action = 'eggs'
  log(next, { p: pid, k: 'eggs', n: targets.length })
  toPowers(next)
  return next
}

/** Can the player catch anything now? */
export function canPlayAny(st: WingspanState, pid: string): boolean {
  const p = st.players[pid]
  if (!p || p.party.length >= PARTY_MAX) return false
  const g = greensFor(st, pid)
  return p.bag.some((c, i) => c.side === 'bird' && canAfford(p, i, g))
}

/** With no Nest action possible at all, the turn goes straight to the Moves. */
export function passAction(st: WingspanState, pid: string): WingspanState | null {
  if (!actionOpen(st, pid)) return null
  if (canPlayAny(st, pid) || drawPicks(st).length > 0 || eggTargets(st.players[pid]).length > 0) return null
  const next = clone(st)
  next.turn!.action = 'pass'
  log(next, { p: pid, k: 'pass' })
  toPowers(next)
  return next
}

// ── the Moves (brown powers) ──────────────────────────────────────────────────────────────────────────────────

/** The tasks a power makes when used by the Pokémon at `at` in `me`'s Party (`card`: whose power it is). */
function tasksFor(st: WingspanState, me: string, at: number, card: string): WingspanTask[] {
  const e = powerOf(card)
  if (!e || isGreen(e)) return []
  if (e.kind === 'copy') {
    if (e.from === 'own') return [{ who: me, at, card, t: 'copyOwn' }]
    if (e.from === 'rightAny') return [{ who: me, at, card, t: 'copyRight' }]
    // the left player's rightmost Pokémon with a Move; a copy power can't be copied (it would go round for ever)
    const left = st.players[neighbourOf(st, me, 'left')]
    const target = [...left.party].reverse().find(m => isBrownCard(m.card))
    return target && !isCopyCard(target.card) ? tasksFor(st, me, at, target.card) : []
  }
  return brownTasks(st, me, at, card, e)
}

function brownTasks(st: WingspanState, me: string, at: number, card: string, e: BrownPower): WingspanTask[] {
  const out: WingspanTask[] = []
  const gated = e.pay.length > 0
  const g = gated ? { gated: true } : {}
  if (gated) out.push({ who: me, at, card, t: 'pay', atoms: e.pay })
  if (e.options.length === 1) for (const a of e.options[0]) out.push({ who: me, at, card, t: 'atom', atoms: [a], ...g })
  else if (e.options.length > 1) out.push({ who: me, at, card, t: 'option', options: e.options, ...g })
  if (e.allPlayers) {
    if (e.allPlayers.fromOneDeck) out.push({ who: me, at, card, t: 'allDeck', atoms: [e.allPlayers.atom], ...g })
    else {
      const i = st.seatOrder.indexOf(me)
      const order = [...st.seatOrder.slice(i), ...st.seatOrder.slice(0, i)]
      for (const who of order) out.push({ who, at, card, t: 'atom', atoms: [e.allPlayers.atom], ...g })
    }
  }
  return out
}

/** Every answer an atom can take now, for `who` (the acting Pokémon is at `at` in the active player's Party). */
export function atomAnswers(st: WingspanState, who: string, at: number, raw: Atom): WingspanAnswer[] {
  const atom = effectiveAtom(raw, greensFor(st, who))
  const p = st.players[who]
  const active = st.turn ? st.players[st.turn.player] : undefined
  if (!p) return []
  const bag = (pred: (c: WingspanBagCard) => boolean): WingspanAnswer[] =>
    p.bag.map((c, index) => (pred(c) ? { kind: 'bag', index } as WingspanAnswer : null)).filter((a): a is WingspanAnswer => !!a)
  const decks = (pred: (top: string) => boolean): WingspanAnswer[] =>
    DECK_KEYS.map((_, deck) => { const top = deckTop(st, deck); return top && pred(top) ? { kind: 'deck', deck } as WingspanAnswer : null })
      .filter((a): a is WingspanAnswer => !!a)
  const faceUps = (cards: number[]): WingspanAnswer[] => cards.map(slot => ({ kind: 'faceUp', slot }))
  switch (atom.kind) {
    case 'draw': {
      const slots = st.faceUp.map((c, i) => (c ? i : -1)).filter(i => i >= 0)
      if (atom.what === 'card') return [...faceUps(slots), ...decks(() => true)]
      if (atom.what !== 'bird') return decks(top => showsFood(top, atom.what))
      const f = atom.filter
      if (!f) return faceUps(slots)
      if (f.kind === 'costHas') return faceUps(slots.filter(s => (birdOf(st.faceUp[s]).cost[f.food] ?? 0) > 0))
      if (f.kind === 'eggLimit') return faceUps(slots.filter(s => { const l = birdOf(st.faceUp[s]).eggLimit; return l >= f.min && l <= f.max }))
      if (slots.length === 0) return []
      const hs = slots.map(s => cardHeight(st.faceUp[s]))
      const want = f.kind === 'smallest' ? Math.min(...hs) : Math.max(...hs)
      return faceUps(slots.filter((_, k) => hs[k] === want))
    }
    case 'tuck':
      if (!active?.party[at]) return []
      return bag(c => atom.what === 'card' || (atom.what === 'bird' ? c.side === 'bird' : c.side === 'food' && showsFood(c.card, atom.what)))
    case 'discard':
      if (atom.what === 'egg') {
        return [-1, ...p.party.map((_, i) => i)]
          .filter(t => (t === -1 ? p.dayCareEggs : p.party[t].eggs) > 0).map(target => ({ kind: 'egg', target }))
      }
      return bag(c => (atom.what === 'bird' ? c.side === 'bird' : c.side === 'food' && showsFood(c.card, atom.what)))
    case 'gain':
      return st.discard.map((c, index) => (showsFood(c, atom.what) ? { kind: 'discard', index } as WingspanAnswer : null))
        .filter((a): a is WingspanAnswer => !!a)
    case 'layEgg': {
      let ts = eggTargets(p)
      if (atom.where === 'this') ts = ts.filter(t => t === at)
      if (atom.where === 'other') ts = ts.filter(t => t >= 0 && t !== at)
      return ts.map(target => ({ kind: 'egg', target }))
    }
    case 'hunt':
      if (!active?.party[at]) return []
      return decks(() => true)
  }
}

/** Every answer (besides skipping) a task can take now. */
export function taskAnswers(st: WingspanState, task: WingspanTask): WingspanAnswer[] {
  switch (task.t) {
    case 'option':
      return (task.options ?? []).map((opt, index) => (opt.some(a => atomAnswers(st, task.who, task.at, a).length > 0) ? { kind: 'option', index } as WingspanAnswer : null))
        .filter((a): a is WingspanAnswer => !!a)
    case 'pay': {
      const seen = new Set<string>()
      return (task.atoms ?? []).flatMap(a => atomAnswers(st, task.who, task.at, a)).filter(a => { const k = JSON.stringify(a); return seen.has(k) ? false : (seen.add(k), true) })
    }
    case 'atom': return task.atoms?.[0] ? atomAnswers(st, task.who, task.at, task.atoms[0]) : []
    case 'allDeck': return DECK_KEYS.map((_, deck) => deck).filter(d => deckTop(st, d)).map(deck => ({ kind: 'deck', deck }))
    case 'copyOwn':
      return (st.players[task.who]?.party ?? []).map((m, index) => (index !== task.at && isBrownCard(m.card) && !isCopyCard(m.card) ? { kind: 'party', index } as WingspanAnswer : null))
        .filter((a): a is WingspanAnswer => !!a)
    case 'copyRight': {
      const right = st.players[neighbourOf(st, task.who, 'right')]
      return (right?.party ?? []).map((m, index) => (isBrownCard(m.card) && !isCopyCard(m.card) ? { kind: 'party', index } as WingspanAnswer : null))
        .filter((a): a is WingspanAnswer => !!a)
    }
  }
}

const sameAnswer = (a: WingspanAnswer, b: WingspanAnswer) => JSON.stringify(a) === JSON.stringify(b)

/** Every answer the player may give now: the pending task's answers, and skipping it. Empty when it isn't theirs. */
export function legalAnswers(st: WingspanState, pid: string): WingspanAnswer[] {
  const task = st.turn?.pending
  if (st.phase !== 'playing' || !task || task.who !== pid) return []
  return [...taskAnswers(st, task), { kind: 'skip' }]
}

/** Carry out one atom with its answer (already checked to be legal). */
function applyAtom(st: WingspanState, rng: Rng, task: WingspanTask, raw: Atom, ans: WingspanAnswer) {
  const atom = effectiveAtom(raw, greensFor(st, task.who))
  const p = st.players[task.who]
  const active = st.players[st.turn!.player]
  const here = active.party[task.at]
  switch (atom.kind) {
    case 'draw':
      if (ans.kind === 'faceUp') {
        const c = st.faceUp[ans.slot]
        st.faceUp[ans.slot] = ''
        p.bag.push({ card: c, side: 'bird' })
        log(st, { p: task.who, k: 'draw', c })
      } else if (ans.kind === 'deck') {
        const c = takeTop(st, ans.deck, rng)!
        p.bag.push({ card: c, side: 'food' })
        log(st, { p: task.who, k: 'drawFood', c, n: ans.deck })
      }
      return
    case 'tuck': {
      if (ans.kind !== 'bag') return
      const [c] = p.bag.splice(ans.index, 1)
      here.xp.push(c.card)
      log(st, { p: task.who, k: 'tuck', c: here.card })
      return
    }
    case 'discard':
      if (ans.kind === 'egg') {
        if (ans.target === -1) p.dayCareEggs--; else p.party[ans.target].eggs--
        log(st, { p: task.who, k: 'discard', n: -1 })
      } else if (ans.kind === 'bag') {
        const [c] = p.bag.splice(ans.index, 1)
        st.discard.push(c.card)
        log(st, { p: task.who, k: 'discard', c: c.card })
      }
      return
    case 'gain': {
      if (ans.kind !== 'discard') return
      const [c] = st.discard.splice(ans.index, 1)
      p.bag.push({ card: c, side: 'food' })
      log(st, { p: task.who, k: 'gain', c })
      return
    }
    case 'layEgg':
      if (ans.kind !== 'egg') return
      if (ans.target === -1) p.dayCareEggs++; else p.party[ans.target].eggs++
      log(st, { p: task.who, k: 'layEgg', n: ans.target })
      return
    case 'hunt': {
      if (ans.kind !== 'deck') return
      const c = takeTop(st, ans.deck, rng)!
      if (cardHeight(c) < atom.under) { here.xp.push(c); log(st, { p: task.who, k: 'huntWin', c }) }
      else { st.discard.push(c); log(st, { p: task.who, k: 'huntMiss', c }) }
      return
    }
  }
}

/** Take tasks off the queue until one needs an answer; a task with nothing it can do is passed over (and an
 *  arrow's cost that can't be paid takes its benefit with it). */
function advance(st: WingspanState) {
  const t = st.turn!
  while (!t.pending && t.queue.length > 0) {
    const task = t.queue.shift()!
    if (taskAnswers(st, task).length === 0) {
      if (task.t === 'pay') t.queue = t.queue.filter(q => !q.gated)
      continue
    }
    t.pending = task
  }
}

const powersOpen = (st: WingspanState, pid: string) =>
  isTurnOf(st, pid) && st.turn!.step === 'powers' && !st.turn!.pending && st.turn!.queue.length === 0

/** The Party place whose Move is up next, or -1 when the stepping is done. */
export function currentPowerAt(st: WingspanState): number {
  const t = st.turn
  if (!t || t.step !== 'powers') return -1
  return t.marker < (st.players[t.player]?.party.length ?? 0) ? t.marker : -1
}

/** Use the Move of the Pokémon the marker is on. */
export function activatePower(st: WingspanState, pid: string): WingspanState | null {
  if (!powersOpen(st, pid) || currentPowerAt(st) < 0) return null
  const next = clone(st)
  const t = next.turn!
  const at = t.marker
  const card = next.players[pid].party[at].card
  t.queue = tasksFor(next, pid, at, card)
  t.marker++
  seekBrown(next)
  log(next, { p: pid, k: 'power', c: card })
  advance(next)
  return next
}

/** Pass over the Move the marker is on. */
export function skipPower(st: WingspanState, pid: string): WingspanState | null {
  if (!powersOpen(st, pid) || currentPowerAt(st) < 0) return null
  const next = clone(st)
  next.turn!.marker++
  seekBrown(next)
  return next
}

/** Answer the question a Move is asking (any player, for an "all players" step that's theirs). */
export function resolveChoice(st: WingspanState, pid: string, answer: WingspanAnswer): WingspanState | null {
  const task = st.turn?.pending
  if (st.phase !== 'playing' || !task || task.who !== pid) return null
  const next = clone(st)
  const t = next.turn!
  delete t.pending
  if (answer.kind === 'skip') {
    if (task.t === 'pay') t.queue = t.queue.filter(q => !q.gated)
    advance(next)
    return next
  }
  if (!taskAnswers(st, task).some(a => sameAnswer(a, answer))) return null
  const rng = seeded(next)
  switch (task.t) {
    case 'option': {
      if (answer.kind !== 'option') return null
      const atoms = task.options![answer.index]
      t.queue.unshift(...atoms.map(a => ({ who: task.who, at: task.at, card: task.card, t: 'atom' as const, atoms: [a], ...(task.gated ? { gated: true } : {}) })))
      break
    }
    case 'pay': {
      const alt = task.atoms!.find(a => atomAnswers(st, task.who, task.at, a).some(x => sameAnswer(x, answer)))!
      applyAtom(next, rng, task, alt, answer)
      break
    }
    case 'atom':
      applyAtom(next, rng, task, task.atoms![0], answer)
      break
    case 'allDeck': {
      if (answer.kind !== 'deck') return null
      const side = task.atoms![0].kind === 'draw' && task.atoms![0].what === 'bird' ? 'bird' : 'food'
      const i = next.seatOrder.indexOf(task.who)
      for (const who of [...next.seatOrder.slice(i), ...next.seatOrder.slice(0, i)]) {
        if (!deckTop(next, answer.deck)) break
        const c = takeTop(next, answer.deck, rng)!
        next.players[who].bag.push({ card: c, side })
        log(next, side === 'bird' ? { p: who, k: 'draw', c } : { p: who, k: 'drawFood', c, n: answer.deck })
      }
      break
    }
    case 'copyOwn':
    case 'copyRight': {
      if (answer.kind !== 'party') return null
      const owner = task.t === 'copyOwn' ? task.who : neighbourOf(st, task.who, 'right')
      const card = next.players[owner].party[answer.index].card
      t.queue.unshift(...tasksFor(next, task.who, task.at, card))
      log(next, { p: task.who, k: 'power', c: card })
      break
    }
  }
  advance(next)
  return next
}

/** The Lyrebird's Ability: once a turn, copy a green Ability from another player's Party. */
export function chooseCopiedGreen(st: WingspanState, pid: string, owner: string, at: number): WingspanState | null {
  if (!isTurnOf(st, pid) || st.turn!.copiedGreen || owner === pid) return null
  if (!st.players[pid].party.some(m => powerOf(m.card)?.kind === 'copyGreen')) return null
  const target = st.players[owner]?.party[at]
  const e = target ? powerOf(target.card) : null
  if (!e || !isGreen(e) || e.kind === 'copyGreen') return null
  const next = clone(st)
  next.turn!.copiedGreen = { owner, at }
  log(next, { p: pid, k: 'copyGreen', c: target!.card })
  return next
}

// ── the end of a turn ─────────────────────────────────────────────────────────────────────────────────────────

function passTurn(next: WingspanState, pid: string) {
  const rng = seeded(next)
  // an empty deck is rebuilt at once (a final-round discard pile may have grown since it ran dry), then the Tall Grass
  // refills from the deck beside each gap
  refillDecks(next, rng)
  next.faceUp =next.faceUp.map((c, i) => {
    if (c) return c
    if (!deckTop(next, i)) return ''
    return takeTop(next, i, rng) ?? ''
  })
  const at = next.seatOrder.indexOf(pid)
  const nextAt = (at + 1) % next.seatOrder.length
  if (nextAt === 0) next.round++
  if (next.finalRound && nextAt === 0) {
    next.phase = 'ended'
    delete next.turn
    log(next, { p: pid, k: 'end' })
    return
  }
  next.turn = { player: next.seatOrder[nextAt], step: 'action', marker: 0, queue: [] }
}

/** End the turn once the Nest action is done and nothing is waiting (any Moves not reached are passed over). */
export function endTurn(st: WingspanState, pid: string): WingspanState | null {
  if (!powersOpen(st, pid)) return null
  const next = clone(st)
  passTurn(next, pid)
  return next
}

/** The host passes over a player who is away on their turn: what's waiting is dropped and the turn moves on. */
export function skipTurn(st: WingspanState): WingspanState | null {
  if (st.phase !== 'playing' || !st.turn) return null
  if (anyoneStarting(st)) {
    // an advanced game still waiting on starting picks: the host picks the first two dealt for anyone who is away
    const next = clone(st)
    let changed = false
    for (const id of next.seatOrder) {
      const p = next.players[id]
      if (p && !p.connected && p.starting && p.starting.length >= 2) {
        const picked = chooseStartingPokemon(next, id, [p.starting[0], p.starting[1]])
        if (picked) { next.players[id] = picked.players[id]; changed = true }
      }
    }
    return changed ? next : null
  }
  const pid = st.turn.player
  const next = clone(st)
  log(next, { p: pid, k: 'skipTurn' })
  passTurn(next, pid)
  return next
}

// ── Firebase ──────────────────────────────────────────────────────────────────────────────────────────────────

const PLAYER_FIELDS: (keyof WingspanPlayer)[] = ['name', 'isHost', 'seatIndex', 'dayCareEggs', 'party', 'bag', 'starting']
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * What changed between two states, as Firebase update paths (for useGame's updateRoomPaths). Each player's
 * `connected` is left alone (presence writes it), a key that's gone is written as null, and whole values are
 * written, never single list elements.
 */
export function wingspanPatch(prev: WingspanState, next: WingspanState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof WingspanState>
  for (const k of keys) {
    if (k === 'players') continue
    if (!same(prev[k], next[k])) patch[k] = next[k] === undefined ? null : clone(next[k])
  }
  const ids = new Set([...Object.keys(prev.players), ...Object.keys(next.players)])
  for (const id of ids) {
    const a = prev.players[id], b = next.players[id]
    if (!b) { patch[`players/${id}`] = null; continue }
    if (!a) { patch[`players/${id}`] = clone(b); continue }
    for (const f of PLAYER_FIELDS) if (!same(a[f], b[f])) patch[`players/${id}/${f}`] = b[f] === undefined ? null : clone(b[f])
  }
  return patch
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])
const at = (v: unknown, i: number): unknown => (v == null ? undefined : (v as Record<number, unknown>)[i])
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const str = (v: unknown) => (typeof v === 'string' ? v : '')

function normAtom(a: unknown): Atom {
  const x = a as Atom
  return clone(x)
}

function normTask(raw: unknown): WingspanTask {
  const t = raw as WingspanTask
  const atoms = arr<Atom>(t.atoms).map(normAtom)
  const options = arr<unknown>(t.options).map(o => arr<Atom>(o).map(normAtom))
  return {
    who: str(t.who), at: num(t.at), card: str(t.card), t: t.t,
    ...(atoms.length ? { atoms } : {}),
    ...(options.length ? { options } : {}),
    ...(t.gated ? { gated: true } : {}),
  }
}

function normTurn(raw: unknown): WingspanTurn | undefined {
  const t = raw as WingspanTurn | undefined
  if (!t || !t.player) return undefined
  return {
    player: t.player, step: t.step === 'powers' ? 'powers' : 'action', marker: num(t.marker),
    queue: arr<unknown>(t.queue).map(normTask),
    ...(t.action ? { action: t.action } : {}),
    ...(t.drawsLeft != null ? { drawsLeft: num(t.drawsLeft) } : {}),
    ...(t.pending ? { pending: normTask(t.pending) } : {}),
    ...(t.copiedGreen ? { copiedGreen: { owner: str(t.copiedGreen.owner), at: num(t.copiedGreen.at) } } : {}),
  }
}

/** Firebase drops empty lists and objects (an empty Bag, an empty deck, a turn's empty queue): put everything back. */
export function normalizeWingspan(raw: unknown): WingspanState {
  const g = (raw ?? {}) as WingspanState
  const inGame = g.phase === 'playing' || g.phase === 'ended'
  const players: Record<string, WingspanPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    const starting = arr<string>(p.starting)
    players[id] = {
      id, name: p.name, isHost: !!p.isHost, connected: p.connected !== false, seatIndex: num(p.seatIndex),
      dayCareEggs: num(p.dayCareEggs),
      party: arr<WingspanPartyMember>(p.party).map(m => ({ card: str(m.card), eggs: num(m.eggs), xp: arr<string>(m.xp) })),
      bag: arr<WingspanBagCard>(p.bag).map(c => ({ card: str(c.card), side: c.side === 'bird' ? 'bird' : 'food' })),
      ...(starting.length ? { starting } : {}),
    }
  }
  const decks = emptyDecks()
  for (const k of DECK_KEYS) decks[k] = arr<string>((g.decks as Partial<WingspanDecks> | undefined)?.[k])
  const turn = g.phase === 'playing' ? normTurn(g.turn) : undefined
  return {
    gameType: 'wingspan', roomCode: g.roomCode, phase: g.phase === 'playing' || g.phase === 'ended' ? g.phase : 'lobby',
    hostId: g.hostId, createdAt: num(g.createdAt),
    players, seatOrder: arr<string>(g.seatOrder).filter(id => players[id]),
    settings: { goals: g.settings?.goals === true },
    seed: num(g.seed, 1), decks,
    faceUp: inGame ? Array.from({ length: 4 }, (_, i) => str(at(g.faceUp, i))) : [],
    discard: arr<string>(g.discard), goals: arr<number>(g.goals), round: num(g.round),
    log: arr<WingspanLogEntry>(g.log),
    ...(turn ? { turn } : {}),
    ...(g.finalRound ? { finalRound: { by: str(g.finalRound.by), why: g.finalRound.why === 'decks' ? 'decks' : 'party' } } : {}),
  }
}
