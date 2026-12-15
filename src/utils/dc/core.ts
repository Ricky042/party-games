// DC Deck-Building Game: the engine both sets share. Pure: every move takes the room's state and returns the next one,
// or null when the move isn't allowed. The screens send the difference to Firebase with dcPatch.
//
// A turn: play cards from your hand in any order, spend the Power they make on the Line-Up, the Kick stack (Mystic
// Ritual in Justice League Dark) or the top Super-Villain, then End turn: everything goes to your discard pile, you
// draw five, the Line-Up is refilled and, if a Super-Villain was defeated, the next one is flipped and its First
// Appearance attacks everyone. The game ends when the Line-Up can't be refilled or no Super-Villain is left to flip.
//
// Cards that ask something set `pending`: prompts for one or more players at once. When all are answered the
// engine carries on from `pending.cont`. Randomness comes from `seed`, so any phone resolving a state gets the same
// result: answers are written per player (dcPatch writes only what changed), and whichever phone sees the last
// answer resolves it (settleDc).
//
// What differs between the sets (dealing, what each card does, the end of a turn, scoring's tie-break) is a DcRules
// object: base.ts for the base set, jld.ts for Justice League Dark. `st.set` picks one (absent: the base set).
import type {
  DcAnswer, DcBorrowed, DcCard, DcCardType, DcChallenge, DcCont, DcLength, DcLogEntry, DcOp, DcPending, DcPlayer, DcPrompt, DcScore,
  DcSet, DcState, DcTurn, WlPyrSlot,
} from '../../types/dc'
import { dcCard, dcHero } from '../../data/dcCards'
import { BASE_RULES } from './base'
import { JLD_RULES } from './jld'
import { WL_RULES, wlWhy, wlWorth, wolLineUpOpen, wolNextIn } from './wol'
import { passiveBuy, passiveLinePlus, wolCryptBuy, wolRedirect, wolTithe } from './wolPassives'
import { agesSync, agesTook } from './wolAges'
import { syncWlPool, wlb } from './wolPatch'
import { wlbPlayerFields } from './wolb'
import { setVpReader } from './wolLevers'
import { srOn, srPayToll, srPlayerFields, srSandsHold, srVows } from './saltroad'
import { forgeOn, forgePlayerFields } from './forge'

export const DC_MIN_PLAYERS = 2
export const DC_MAX_PLAYERS = 5
export const LINE_UP_SIZE = 5
export const HAND_SIZE = 5
const LOG_KEEP = 120

/** What a set decides. The shared engine calls these; each set's module supplies them. */
export interface DcRules {
  /** Deal a new game into `s` (its players already reset to empty seats, `s.seed` set): heroes or characters, decks,
   *  the main deck, the stacks and the Line-Up; then begin the first turn, or ask something first. */
  setup(s: DcState): void
  /** A card is played (from hand, borrowed, or again): note it, give bonuses, queue its effect. */
  play(st: DcState, pid: string, inst: string): void
  /** A step of a card's effect, an attack's defences, a First Appearance, or the end of a turn. */
  step(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>): void
  /** The instances `pid` may avoid an Attack with. */
  defenses(st: DcState, pid: string): string[]
  /** End turn pressed: the step the end of the turn starts at. */
  endTurn(st: DcState): DcCont
  /** The top Super-Villain was bought: it's out of the stack; put it where it goes and do what follows. */
  defeated(st: DcState, pid: string, sv: string): void
  /** A card was bought or gained into pid's discard pile, from `from`. */
  gained?(st: DcState, pid: string, inst: string, from?: string): void
  /** A card told `pid` to draw `n` (after the draw): hero abilities that add to it. `source` is what drew (a card's
   *  instance, a Location, a hero). */
  drew?(st: DcState, pid: string, n: number, source?: string): void
  /** `pid` discarded `inst` from their hand (it's on their discard pile): Blackest Night's Madness and its counts. */
  /** a card went from a hand, or the top of a deck, into its owner's discard pile (Blackest Night's Madness, #279) */
  discarded?(st: DcState, pid: string, inst: string, from: 'hand' | 'deck'): void
  /** Where a destroyed card goes when the set says (Blackest Night: its owner's Crypt, a Weakness back to its stack,
   *  a Black Lantern front flipped into the hand); true if it put it there, else it goes to the destroyed pile. */
  buried?(st: DcState, pid: string, inst: string, from?: DcLogEntry['from']): boolean
  /** `pid` destroyed `inst` (it's gone where it goes): Blackest Night's Deadman. */
  destroyedBy?(st: DcState, pid: string, inst: string, from?: DcLogEntry['from']): void
  /** Whether a card in hand can be played now (Justice League Dark's Weakness needs two other cards to pay with). */
  canPlay?(st: DcState, pid: string, inst: string): boolean
  /** A turn has begun (st.turn is new): what the set does first. */
  began?(st: DcState, pid: string): void
  /** a card that stays in play only in this game (Blackest Night's revised Utility Belt, #279) */
  staysInPlay?(st: DcState, inst: string): boolean
  /** What a buy costs now, or null if it can't be bought, when the set prices its own way. */
  price?(st: DcState, b: DcBuy): number | null
  /** Ties at the end: after VP and Super-Villains, more cards owned wins. */
  tieOnCards: boolean
  /** Cards that look at a deck when played, so they can't be undone. */
  peeks: ReadonlySet<string>
}

export const rulesOf = (st: DcState): DcRules =>
  (st.set === 'jld' ? JLD_RULES : BASE_RULES)

// ── Small helpers ───────────────────────────────────────────────────────────────────────────────────────────────

export const baseId = (inst: string) => { const i = inst.indexOf('#'); return i < 0 ? inst : inst.slice(0, i) }
export const cardOf = (inst: string): DcCard => dcCard(baseId(inst))
/** A deep copy with JSON's meaning (undefined keys dropped, undefined in arrays → null, NaN/Infinity → null), written out
 *  by hand: JSON.parse(JSON.stringify()) was over a third of the simulator's time. */
export const clone = <T,>(v: T): T => copyJson(v) as T
function copyJson(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return typeof v === 'number' && !Number.isFinite(v) ? null : v
  if (Array.isArray(v)) {
    const out = new Array<unknown>(v.length)
    for (let i = 0; i < v.length; i++) { const x = v[i]; out[i] = x === undefined || typeof x === 'function' || typeof x === 'symbol' ? null : copyJson(x) }
    return out
  }
  if (typeof (v as { toJSON?: unknown }).toJSON === 'function') return JSON.parse(JSON.stringify(v))
  const out: Record<string, unknown> = {}
  for (const k of Object.keys(v)) {
    const x = (v as Record<string, unknown>)[k]
    if (x === undefined || typeof x === 'function' || typeof x === 'symbol') continue
    out[k] = copyJson(x)
  }
  return out
}
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])
export const rec = <T,>(v: unknown): Record<string, T> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, T> : {})
export const remove = (list: string[], inst: string): boolean => {
  const i = list.indexOf(inst)
  if (i < 0) return false
  list.splice(i, 1)
  return true
}
export const isType = (inst: string, ...types: DcCardType[]) => types.includes(cardOf(inst).type)

/** mulberry32 on the state's seed */
export function rand(st: DcState): number {
  st.seed = (st.seed + 0x6D2B79F5) | 0
  let t = st.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export function shuffle<T>(st: DcState, items: T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(st) * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const P = (st: DcState, pid: string): DcPlayer => st.players[pid]
export const turnOf = (st: DcState): DcTurn => st.turn as DcTurn
/** Power spent this turn: off what's left, and onto the turn's spent (the recap's total, Round A 3). */
export function spend(st: DcState, n: number) { const t = turnOf(st); t.power -= n; t.spent = (t.spent ?? 0) + n }
/** The other players, starting on the left of `pid`. */
export function foesOf(st: DcState, pid: string): string[] {
  const i = st.seatOrder.indexOf(pid)
  return [...st.seatOrder.slice(i + 1), ...st.seatOrder.slice(0, i)]
}
/** Everyone, starting with `pid`. */
export const everyoneFrom = (st: DcState, pid: string) => [pid, ...foesOf(st, pid)]
export const leftOf = (st: DcState, pid: string) => foesOf(st, pid)[0]

/** A hero's ability works on its player's own turn, unless Captain Cold has turned it face down. */
export function heroOn(st: DcState, pid: string, hero: string): boolean {
  const p = P(st, pid)
  return !!st.turn && st.turn.pid === pid && (p.hero === hero || p.hero2 === hero) && !p.heroDown
}

export type LogExtra = Partial<Pick<DcLogEntry, 'from' | 'slot' | 'count' | 'slots' | 'power' | 'bonus' | 'source' | 'note' | 'victim' | 'sig'>>
/** One entry in the room's log: what the screens' live line and the motion (components/dc/motion) are drawn from. */
export function log(st: DcState, kind: DcLogEntry['kind'], by: string, card?: string, to?: string, extra: LogExtra = {}) {
  st.logCount += 1
  const more = Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined && v !== null))
  st.log.push({ n: st.logCount, kind, by, ...(card ? { card } : {}), ...(to ? { to } : {}), ...more, ...(atkNow !== undefined ? { atk: atkNow } : {}) })
  if (st.log.length > LOG_KEEP) st.log.splice(0, st.log.length - LOG_KEEP)
}

/** Where pid's cards are, and what stands against them, as one string: it changes when anything of theirs does (an
 *  Attack that changed it did something to them, whatever the log says). The whole deck, so a shuffle or a card moved
 *  inside it counts; the hero frozen; what calling their commander costs. */
export function zonesSig(gs: DcState, me: string): string {
  const p = gs.players[me]
  return p ? JSON.stringify([p.hand, p.deck, p.discard, p.scorePile, p.crypt ?? [], p.locations, p.underHero, p.wlVp ?? [], ...(p.wlBattery?.length ? [p.wlBattery] : []), p.heroDown ?? false, p.cmdKo ?? 0, p.cmdTax ?? 0]) : ''
}

/** zonesSig as one number (FNV-1a, 32 bits): small enough to ride in a log entry (a hit's `sig`). */
export function zonesHash(gs: DcState, me: string): number {
  const s = zonesSig(gs, me)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

// ── Which Attack is running ─────────────────────────────────────────────────────────────────────────────────────
// Two Attacks can be open at once (one on the attack track waiting on a player, another landing meanwhile), so their
// log entries interleave. Each Attack has an id (DcLogEntry.atk); everything written while its steps run carries it,
// and so does the work it leaves behind (queued ops, the prompt it waits on), which is how the next step knows.

let atkNow: number | undefined

/** Run `fn` as part of Attack `atk`: its log entries, and the ops and prompt it leaves, are marked as that Attack's.
 *  Then each player it hit is checked: did any card of theirs move in this step (the hit's `moved`, for what the log
 *  doesn't say)? When nothing of the Attack is left to run, every hit of it gets its answer (`moved`: false). */
export function withAtk(st: DcState, atk: number, fn: () => void) {
  const prev = atkNow
  const ops = new Set<DcOp>(st.queue), pend = st.pending
  const hitsOf = () => st.log.filter(e => e.kind === 'hit' && e.atk === atk)
  const before = new Map(hitsOf().map(e => [e.n, zonesHash(st, e.by)]))
  atkNow = atk
  try { fn() } finally { atkNow = prev }
  for (const op of st.queue) if (!ops.has(op) && op.atk === undefined) op.atk = atk
  if (st.pending && st.pending !== pend && st.pending.atk === undefined) st.pending.atk = atk
  const hits = hitsOf()
  for (const e of hits) {
    const was = before.get(e.n) ?? e.sig
    if (!e.moved && was !== undefined && zonesHash(st, e.by) !== was) e.moved = true
  }
  // (an Attack's work stays on the track it began on, which is the one swapped in now)
  if (st.pending?.atk !== atk && !st.queue.some(op => op.atk === atk)) for (const e of hits) e.moved ??= false
}
const maybeAtk = (st: DcState, atk: number | undefined, fn: () => void) => (atk === undefined ? fn() : withAtk(st, atk, fn))

/** An Attack reached pid (no Defense): the 'hit' entry, with how their cards stood just then. */
export function logHit(st: DcState, pid: string, attackId: string) {
  log(st, 'hit', pid, attackId, undefined, { sig: zonesHash(st, pid) })
}

// ── Piles ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** A card every player sees (the 'show' entry; the screens put it up): turned over from the top of pid's deck, or
 *  shown from where `from` says (a hand revealed: 'hand'; the main deck's top: 'mainDeck'). */
export function show(st: DcState, pid: string, card: string, source: string, note?: string, from?: 'hand' | 'mainDeck') {
  log(st, 'show', pid, card, undefined, { source, note, ...(from ? { from } : {}) })
}

/** Each of `pids` reveals their hand: every card shown, `mark` saying what a card counts for ('' or undefined: nothing). */
export function revealHands(st: DcState, pids: string[], source: string, mark?: (card: string) => string | undefined) {
  for (const f of pids) for (const c of st.players[f]?.hand ?? []) show(st, f, c, source, mark?.(c) || undefined, 'hand')
}

/** The cards at the top of pid's deck that pid knows (saw go on top), top first. A draw, mill or Dredge off the top just
 *  moves along the run; a card taken from the middle ends it there. It only shrinks from what was recorded, never invents
 *  (instance ids are unique), and a reshuffle clears it (topOfDeck, topCards). */
export function knownTopOf(st: DcState, pid: string): string[] {
  const p = st.players[pid]
  const known = p?.topKnown
  if (!p || !known?.length || !p.deck.length) return []
  const i = known.indexOf(p.deck[0])
  if (i < 0) return []
  const out: string[] = []
  for (let j = 0; i + j < known.length && j < p.deck.length && known[i + j] === p.deck[j]; j++) out.push(known[i + j])
  return out
}
/** Write the known top (none: the key goes, never undefined: Firebase refuses it). */
export function setKnown(p: DcPlayer, list: readonly string[]) {
  if (list.length) p.topKnown = [...list]
  else delete p.topKnown
}
/** Put a card on top of pid's deck, where its owner knows it is. */
export function toTop(st: DcState, pid: string, c: string) {
  const p = P(st, pid)
  setKnown(p, [c, ...knownTopOf(st, pid)])
  p.deck.unshift(c)
}

/** War of Light Balanced: true only while the turn player draws their new hand (and Recall discards for it). */
let wlbEndDrawing = false
export const wlbInEndDraw = (): boolean => wlbEndDrawing
/** Run the end-of-turn draw (or Recall's discards for it): the one time a Balanced deck may reshuffle, and Madness set off waits. */
export function wlbEndDraw<T>(fn: () => T): T {
  const was = wlbEndDrawing
  wlbEndDrawing = true
  try { return fn() } finally { wlbEndDrawing = was }
}
/** War of Light Balanced: no reshuffle in the middle of a turn (as Saltroad's Sands Hold): only the turn player's
 *  end-of-turn draw reshuffles; never a foe's deck, and never in the refill's First Appearance. */
const wlbHold = (st: DcState) => wlb(st, 'wlbHold') && !!st.turn && st.phase === 'playing' && !wlbEndDrawing

/** The top card of a player's deck, shuffling the discard pile into a new deck if the deck is empty. */
export function topOfDeck(st: DcState, pid: string): string | null {
  const p = P(st, pid)
  setKnown(p, knownTopOf(st, pid))
  // Saltroad, the Sands Hold: no reshuffle until the clean-up (War of Light Balanced the same)
  if (!p.deck.length && p.discard.length && !srSandsHold(st) && !wlbHold(st)) {
    p.deck = shuffle(st, p.discard)
    p.discard = []
    log(st, 'shuffle', pid)
  }
  return p.deck[0] ?? null
}

/** The top n cards of a player's deck (fewer if there aren't n), shuffling the discard pile in when the deck runs out
 *  part-way, as drawing them one by one would. */
export function topCards(st: DcState, pid: string, n: number): string[] {
  const p = P(st, pid)
  setKnown(p, knownTopOf(st, pid))
  if (p.deck.length < n && p.discard.length && !srSandsHold(st) && !wlbHold(st)) {
    p.deck.push(...shuffle(st, p.discard))
    p.discard = []
    log(st, 'shuffle', pid)
  }
  return p.deck.slice(0, n)
}

/** Draw up to n; returns how many were drawn. */
export function drawRaw(st: DcState, pid: string, n: number): number {
  const p = P(st, pid)
  for (let i = 0; i < n; i++) {
    const top = topOfDeck(st, pid)
    if (!top) return i
    p.deck.shift()
    p.hand.push(top)
  }
  return n
}

/** Drawing during a turn (a card, a Defense, The Flash): logged, unlike the deal at setup and at the end of a turn. */
export function drawLogged(st: DcState, pid: string, n: number, source?: string) {
  const got = drawRaw(st, pid, n)
  if (got) log(st, 'draw', pid, undefined, undefined, { count: got, source })
}

/** A card telling `pid` to draw; then the set's hero abilities that add to it (The Flash). */
export function draw(st: DcState, pid: string, n: number, source?: string) {
  drawLogged(st, pid, n, source)
  rulesOf(st).drew?.(st, pid, n, source)
}

export function gain(st: DcState, pid: string, inst: string, how: 'buy' | 'gain' | 'silent' = 'gain', where: LogExtra = {}) {
  P(st, pid).discard.push(inst)
  noteGained(st, pid, inst)
  rulesOf(st).gained?.(st, pid, inst, where.from)
  if (how !== 'silent') log(st, how, pid, inst, undefined, where)
}

/** A card bought or gained on `pid`'s own turn, for the cards that count them. */
export function noteGained(st: DcState, pid: string, inst: string) {
  const t = st.turn
  if (t && t.pid === pid) {
    t.gained.push(inst)
    if (cardOf(inst).type === 'villain') t.villains += 1
  }
}

export function gainWeakness(st: DcState, pid: string, onTop = false) {
  const w = st.weaknesses.pop()
  if (!w) return
  if (onTop) toTop(st, pid, w)
  else P(st, pid).discard.push(w)
  log(st, 'gain', pid, w, undefined, { from: 'weakness' })
}

/** Take a card out of whichever of the player's piles holds it; which pile, or null. */
export function takeFromPlayer(p: DcPlayer, inst: string): 'hand' | 'discard' | 'deck' | null {
  return remove(p.hand, inst) ? 'hand' : remove(p.discard, inst) ? 'discard' : remove(p.deck, inst) ? 'deck' : null
}

export function destroy(st: DcState, pid: string, inst: string, from?: DcLogEntry['from'], slot?: number, source?: string) {
  // `source`: the card of pid's own that made it happen (Dredge), so the news names it and not the last card played
  log(st, 'destroy', pid, inst, undefined, { from, slot, source })
  if (!rulesOf(st).buried?.(st, pid, inst, from)) st.destroyed.push(inst)
  rulesOf(st).destroyedBy?.(st, pid, inst, from)
}

/** A card from a hand (or the top of a deck) into its owner's discard pile, logged. */
export function discardCard(st: DcState, pid: string, inst: string, from: 'hand' | 'deck' = 'hand', source?: string) {
  const p = P(st, pid)
  if (!remove(from === 'hand' ? p.hand : p.deck, inst)) return
  p.discard.push(inst)
  log(st, 'discard', pid, inst, undefined, { ...(from === 'deck' ? { from } : {}), ...(source ? { source } : {}) })
  rulesOf(st).discarded?.(st, pid, inst, from)
}

export function takeFromLineUp(st: DcState, inst: string): number {
  const slot = st.lineUp.indexOf(inst)
  if (slot >= 0) st.lineUp[slot] = ''
  return slot
}

/** Fill the Line-Up's empty slots from the main deck. Extra slots (from The Anti-Monitor) aren't refilled.
 *  False when the main deck ran out before every slot was filled: that ends the game. */
export function refillLineUp(st: DcState): boolean {
  while (st.lineUp.length > LINE_UP_SIZE && st.lineUp[st.lineUp.length - 1] === '') st.lineUp.pop()
  st.lineUp = st.lineUp.filter((c, i) => i < LINE_UP_SIZE || c !== '')
  while (st.lineUp.length < LINE_UP_SIZE) st.lineUp.push('')
  const slots: number[] = []
  let full = true
  // War of Light: Agent Orange on top leaves the last slot empty (a card already there stays until it goes)
  const open = st.wol ? wolLineUpOpen(st) : LINE_UP_SIZE
  for (let i = 0; i < st.lineUp.length; i++) {
    if (st.lineUp[i] || (i >= open && i < LINE_UP_SIZE)) continue
    const next = st.wol ? wolNextIn(st) : st.mainDeck.shift()
    if (!next) { full = false; break }
    st.lineUp[i] = next
    slots.push(i)
  }
  if (slots.length) log(st, 'refill', '', undefined, undefined, { slots })
  return full
}

// ── Setting up ──────────────────────────────────────────────────────────────────────────────────────────────────

export function buildDcPlayer(id: string, name: string, isHost: boolean, seatIndex: number): DcPlayer {
  return { id, name, isHost, connected: true, seatIndex, hero: '', deck: [], hand: [], discard: [], locations: [], underHero: [], scorePile: [] }
}

/** A bot's seat: a player the host's phone plays. `connected` is written true here and never again (presence owns it). */
export function buildDcBot(id: string, name: string, level: NonNullable<DcPlayer['bot']>, seatIndex: number): DcPlayer {
  return { ...buildDcPlayer(id, name, false, seatIndex), bot: level }
}

export function buildInitialDcState(roomCode: string, hostId: string, hostName: string): DcState {
  return {
    gameType: 'dc', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildDcPlayer(hostId, hostName, true, 0) }, seatOrder: [hostId],
    seed: 1, mainDeck: [], lineUp: [], kicks: [], weaknesses: [], superVillains: [], svFaceUp: true, destroyed: [],
    queue: [], promptCount: 0, log: [], logCount: 0,
  }
}

export const copiesOf = (card: DcCard, from = 0, count = card.copies) => Array.from({ length: count }, (_, i) => `${card.id}#${from + i}`)

/** A game from a lobby with the turn order drawn at random (the user, 2026-11-27: it was the order players joined). The
 *  rules' own tests and the sims keep using `startDc` with the order as given. */
export function startDcRandomOrder(st: DcState, seed?: number): DcState | null {
  const ids = st.seatOrder.filter(id => st.players[id])
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]] }
  return startDc({ ...st, seatOrder: ids }, seed)
}

/** Deal a new game, as the room's set deals it. */
export function startDc(st: DcState, seed: number = Math.floor(Math.random() * 2 ** 31)): DcState | null {
  if (st.phase === 'playing') return null
  const ids = st.seatOrder.filter(id => st.players[id])
  if (ids.length < DC_MIN_PLAYERS || ids.length > DC_MAX_PLAYERS) return null
  const s: DcState = clone(st)
  s.seed = seed | 0
  ids.forEach((id, i) => {
    const p = s.players[id]
    s.players[id] = { ...buildDcPlayer(id, p.name, p.isHost, i), connected: p.connected, ...(p.bot ? { bot: p.bot } : {}) }
  })
  s.seatOrder = ids
  s.lineUp = []
  s.destroyed = []
  delete s.wlHoard
  delete s.wlHoardFrom
  delete s.wlDamage
  delete s.wlFed
  delete s.wlClock
  delete s.wlLastPower
  delete s.wlDark
  delete s.wlFirst
  delete s.wlFinal
  delete s.wlPyr
  delete s.wlAge
  delete s.wlAgeNext
  if (!s.wol) { delete s.wlAges; delete s.wlPool }
  delete s.srMirages
  delete s.srCache
  s.svFaceUp = true
  s.phase = 'playing'
  s.queue = []
  delete s.pending
  delete s.scores
  delete s.winners
  delete s.turn
  s.log = []
  s.logCount = 0
  s.promptCount = 0
  rulesOf(s).setup(s)
  run(s)
  return s
}

/** The lobby's set and length (the host's choice). */
export function setDcOptions(st: DcState, set: DcSet, length?: DcLength): DcState | null {
  if (st.phase !== 'lobby') return null
  const s: DcState = clone(st)
  if (set === 'jld') { s.set = 'jld'; s.length = length ?? s.length ?? 'standard' }
  else { delete s.set; delete s.length }
  if (set !== 'base') { delete s.bn; delete s.wol; delete s.wlAges; delete s.wlPool; delete s.draft; delete s.bnPrinted; delete s.champHints; delete s.champGrades }
  return s
}

/** The base set's own options (the host's choice): Blackest Night shuffled in (which always drafts), the hero
 *  draft, and the Champion hints and move grades (War of Light or the plain base set). Null outside the base set's lobby. */
export function setDcBaseOptions(st: DcState, o: { bn?: boolean; wol?: boolean; draft?: boolean; printed?: boolean; hints?: boolean; grades?: boolean; ages?: boolean; saltroad?: boolean; balanced?: boolean; forge?: boolean }): DcState | null {
  if (st.phase !== 'lobby' || st.set) return null
  // Lantern Forge (forge.ts): War of Light's own cards as an engine builder. Turning it on turns War of Light on (and the
  // draft), and Saltroad, Balanced, Blackest Night and Lantern Ages off; any of those turned on, or War of Light touched,
  // take it out
  if (o.forge) {
    const s0: DcState = clone(st)
    s0.wol = true
    s0.wlPool = 'forge'
    delete s0.bn
    delete s0.wlAges
    if (!forgeOn(st)) s0.draft = true
    return setDcBaseOptions(s0, { draft: o.draft, printed: o.printed, hints: o.hints, grades: o.grades })
  }
  if (forgeOn(st) && (o.forge === false || o.wol !== undefined || o.bn || o.ages || o.saltroad || o.balanced)) {
    const s0: DcState = clone(st)
    delete s0.wlPool
    return setDcBaseOptions(s0, { ...o, forge: undefined })
  }
  // Saltroad (saltroad.ts): our own world on War of Light's engine, played alone. Turning it on turns War of Light's
  // engine on with its own cards (and the draft), and Blackest Night and Lantern Ages off; War of Light, Blackest Night
  // or Lantern Ages turned on take it out; turned off, it takes the engine with it
  if (o.saltroad) {
    const s0: DcState = clone(st)
    s0.wol = true
    s0.wlPool = 'saltroad'
    delete s0.bn
    delete s0.wlAges
    if (!srOn(st)) s0.draft = true
    return setDcBaseOptions(s0, { draft: o.draft, printed: o.printed, hints: o.hints, grades: o.grades })
  }
  // War of Light Balanced (wolPatch.ts): War of Light's cards with the suite's proven changes over them, played alone. Turning it
  // on turns War of Light on (and the draft) and Blackest Night, Lantern Ages and Saltroad off; any of those turned on, or War of
  // Light itself touched, takes it out
  if (o.balanced) {
    const s0: DcState = clone(st)
    s0.wol = true
    s0.wlPool = 'balanced'
    delete s0.bn
    delete s0.wlAges
    delete s0.draft // never drafted or dealt: its commanders are open to everyone
    return setDcBaseOptions(s0, { printed: o.printed, hints: o.hints, grades: o.grades })
  }
  const s: DcState = clone(st)
  if (srOn(s) && (o.saltroad === false || o.wol !== undefined || o.bn || o.ages)) {
    delete s.wlPool
    if (o.saltroad === false && !o.wol) delete s.wol
  }
  if (s.wol && s.wlPool === 'balanced' && (o.balanced === false || o.wol !== undefined || o.bn || o.ages || o.saltroad)) {
    delete s.wlPool
    if (o.balanced === false && !o.wol) delete s.wol
  }
  // War of Light is played alone, so it and Blackest Night are one or the other: adding one takes the other out
  const wol = o.wol ?? (o.bn ? false : !!s.wol)
  const bn = o.bn ?? (o.wol ? false : !!s.bn)
  // adding an expansion turns the draft on (its heroes are made to be drafted); the host can turn it off again
  const draft = o.draft ?? (o.balanced === false || (o.bn && !s.bn) || (o.wol && !s.wol) || (o.ages && !s.wlAges) ? true : !!s.draft)
  if (bn) s.bn = true
  else delete s.bn
  if (wol) s.wol = true
  else delete s.wol
  // Lantern Ages (wolAges.ts): a War of Light mode, kept only while War of Light is on
  const ages = wol && (o.ages ?? !!s.wlAges)
  if (ages) s.wlAges = true
  else delete s.wlAges
  // with Blackest Night: the base set revised (the default) or as printed; kept while the expansion is out
  const printed = o.printed ?? !!s.bnPrinted
  if (printed) s.bnPrinted = true
  else delete s.bnPrinted
  if (draft && !(s.wol && s.wlPool === 'balanced')) s.draft = true
  else delete s.draft
  // kept while Blackest Night is in, so taking it out again brings the hints back
  const hints = o.hints ?? !!s.champHints
  if (hints) s.champHints = true
  else delete s.champHints
  const grades = o.grades ?? !!s.champGrades
  if (grades) s.champGrades = true
  else delete s.champGrades
  return s
}

/** Whether the room shows the Champion's advice: the host's switch, in War of Light or the plain base set (the sets with
 *  a Champion net; each room's advice comes from its own set's net, ml/moment.ts netSetOf). */
export const hintsOn = (st: DcState) => !!st.champHints && !st.bn && !st.set && !st.wlAges && (!st.wlPool || st.wlPool === 'balanced')

/** Whether the room marks each player's moves (Move grades): the host's switch, in War of Light or the plain base set. */
export const gradesOn = (st: DcState) => !!st.champGrades && !st.bn && !st.set && !st.wlAges && (!st.wlPool || st.wlPool === 'balanced')

/** Back to the lobby with the same seats and set (Play again). */
export function dcToLobby(st: DcState): DcState {
  const s: DcState = buildInitialDcState(st.roomCode, st.hostId, '')
  s.gameType = st.gameType
  s.createdAt = st.createdAt
  s.players = Object.fromEntries(st.seatOrder.filter(id => st.players[id]).map((id, i) => {
    const p = st.players[id]
    return [id, { ...buildDcPlayer(id, p.name, p.isHost, i), connected: p.connected, ...(p.bot ? { bot: p.bot } : {}) }]
  }))
  s.seatOrder = Object.keys(s.players)
  if (st.set) s.set = st.set
  if (st.length) s.length = st.length
  if (st.bn) s.bn = true
  if (st.wol) s.wol = true
  if (st.wol && st.wlAges) s.wlAges = true
  if (st.wol && st.wlPool) s.wlPool = st.wlPool
  if (st.bnPrinted) s.bnPrinted = true
  if (st.draft) s.draft = true
  if (st.champHints) s.champHints = true
  if (st.champGrades) s.champGrades = true
  return s
}

export function beginTurn(st: DcState, pid: string) {
  st.turn = {
    pid, power: 0, played: [], playedIds: [], playedInsts: [], borrowed: [], types: [], played23: false, gained: [], villains: 0,
    flashUsed: false, flashOwed: false, svDiscount: 0, topDeck: 0, highTechOwed: 0, darkKnightOwed: 0, riddler: false,
    lanternDone: false, cyborgPower: false, cyborgDraw: false, defeated: false, ending: false,
  }
  st.turnCount = (st.turnCount ?? 0) + 1
  log(st, 'turn', pid, undefined, undefined, { count: st.turnCount })
  rulesOf(st).began?.(st, pid)
}

// ── Prompts ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type PromptIn = Omit<DcPrompt, 'cardId' | 'by'>

/** An answer that needs no thought: nothing to pick, everything to pick, or only copies of one card to pick from. */
function obvious(pr: DcPrompt): DcAnswer | null {
  if (pr.kind === 'option') return pr.options && pr.options.length === 1 ? { cards: [], option: pr.options[0].id } : null
  if (pr.counts && pr.counts.length === 1) return { cards: pr.cards.slice(0, pr.counts[0]) }
  if (pr.max === 0 || pr.cards.length === 0) return { cards: [] }
  if (pr.distinct) return null
  if (pr.min >= pr.cards.length && !pr.counts && !pr.ordered) return { cards: [...pr.cards] }
  if (pr.min === pr.max && !pr.counts && pr.kind === 'choose' && new Set(pr.cards.map(baseId)).size === 1) {
    return { cards: pr.cards.slice(0, pr.min) }
  }
  return null
}

/** Ask these players (in parallel), then carry on at `cont`. Obvious answers are filled in; if every answer is
 *  obvious nobody is asked and the engine carries straight on. */
export function ask(st: DcState, cardId: string, by: string, prompts: Record<string, PromptIn>, cont: DcCont) {
  const pending: DcPending = { id: 0, prompts: {}, answers: {}, cont }
  for (const [pid, p] of Object.entries(prompts)) {
    const pr: DcPrompt = { ...p, cardId, by }
    pr.max = Math.min(pr.max, pr.cards.length)
    pr.min = Math.min(pr.min, pr.max)
    if (pr.counts) pr.counts = pr.counts.filter(n => n <= pr.max)
    const auto = obvious(pr)
    if (auto) pending.answers[pid] = auto
    else pending.prompts[pid] = pr
  }
  if (!Object.keys(pending.prompts).length) {
    st.queue.unshift({ k: 'cont', cont: { ...cont, data: { ...(cont.data ?? {}), answers: pending.answers } } })
    return
  }
  st.promptCount += 1
  pending.id = st.promptCount
  st.pending = pending
}

/** The answers a step was resumed with: from the prompt, or filled in by `ask`. */
export function answersOf(cont: DcCont, answers?: Record<string, DcAnswer>): Record<string, DcAnswer> {
  const raw = answers ?? rec<DcAnswer>(cont.data?.answers)
  return Object.fromEntries(Object.entries(raw).map(([pid, a]) => [pid, { cards: arr<string>(a?.cards), ...(a?.option ? { option: a.option } : {}) }]))
}
export const picked = (cont: DcCont, answers: Record<string, DcAnswer> | undefined, pid: string) => answersOf(cont, answers)[pid]?.cards ?? []
export const optionOf = (cont: DcCont, answers: Record<string, DcAnswer> | undefined, pid: string) => answersOf(cont, answers)[pid]?.option
export const dataList = (cont: DcCont, key: string) => arr<string>(cont.data?.[key])

function validAnswer(pr: DcPrompt, a: DcAnswer): boolean {
  if (pr.kind === 'option') return !!pr.options?.some(o => o.id === a.option)
  if (new Set(a.cards).size !== a.cards.length) return false
  if (!a.cards.every(c => pr.cards.includes(c))) return false
  if (pr.distinct) {
    const keys = a.cards.map(c => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type))
    if (new Set(keys).size !== keys.length) return false
  }
  if (pr.counts) return pr.counts.includes(a.cards.length)
  return a.cards.length >= pr.min && a.cards.length <= pr.max
}

/** An attack on `targets`: each with a Defense may avoid it, unless it's unavoidable. Then `cardId`'s `step` runs
 *  with the players hit in `data.hits`. A First Appearance is an attack with `by` ''. */
export function attack(st: DcState, by: string, cardId: string, targets: string[], step: string, data: Record<string, unknown> = {}) {
  // on your turn it runs on its own track: you can keep playing while the players attacked answer
  if (by && !threadDepth && st.turn?.pid === by && !st.turn.ending) {
    st.bg ??= { queue: [] }
    st.bg.queue.push({ k: 'attack', by, cardId, targets, step, data })
    return
  }
  // the Attack's id: its first log entry's number (the 'attack' entry, when a player made it)
  withAtk(st, st.logCount + 1, () => {
    if (by) log(st, 'attack', by, cardId, targets.length === 1 ? targets[0] : undefined)
    const prompts: Record<string, PromptIn> = {}
    if (!dcCard(cardId).unavoidable) {
      for (const pid of targets) {
        const defenses = rulesOf(st).defenses(st, pid)
        if (defenses.length) {
          prompts[pid] = {
            kind: 'defend', cards: defenses, min: 0, max: 1,
            text: `${dcCard(cardId).name} attacks: play a Defense to avoid it, or take it.`,
          }
        }
      }
    }
    ask(st, cardId, by, prompts, { card: '_attack', step: 'defended', by, data: { cardId, step, targets, ...data } })
  })
}

/** Play a card borrowed for the turn: from a foe, from the Super-Villain stack, or again (it doesn't move). */
/** Play a card that is not from the hand. `from`: the card (an instance) whose effect plays it, which stays resolving until
 *  this play is done (the base set's Clayface can't play it again meanwhile). */
export function playBorrowed(st: DcState, pid: string, inst: string, from?: string) {
  if (!from || !st.turn) return void st.queue.unshift({ k: 'play', pid, inst, replay: true })
  ;(st.turn.resolving ??= []).push(from)
  st.queue.unshift({ k: 'play', pid, inst, replay: true }, { k: 'cont', cont: { card: '_resolved', step: 'done', by: pid, data: { inst: from } } })
}

// ── Scoring ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Every card a player owns: deck, hand, discard pile, cards in play that stay, and the score pile; Blackest Night's
 *  Crypt and War of Light's Victory Points and trophies. */
export function ownedCards(p: DcPlayer): string[] {
  return [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...p.underHero, ...p.scorePile, ...arr<string>(p.crypt), ...arr<string>(p.wlVp), ...arr<string>(p.wlTrophies), ...arr<string>(p.wlBattery)]
}

export function vpOf(cards: string[], weapons?: readonly string[]): number {
  const ids = cards.map(baseId)
  const count = (pred: (c: DcCard) => boolean) => ids.filter(id => pred(dcCard(id))).length
  let vp = 0
  for (const [i, id] of ids.entries()) {
    const c = dcCard(id)
    if (weapons?.includes(cards[i])) { vp += WL_RULES.weaponVp; continue }
    if (c.vp !== null) { vp += c.vp; continue }
    if (c.wl) vp += wlWorth(id, ids)
    else if (id === 'greenArrow') vp += count(x => x.type === 'hero') - 1 >= 4 ? 5 : 0
    else if (id === 'utilityBelt') vp += count(x => x.type === 'equipment') - 1 >= 4 ? 5 : 0
    else if (id === 'bizarro') vp += 2 * ids.filter(x => x === 'weakness').length
    else if (id === 'suicideSquad') vp += ids.filter(x => x === 'suicideSquad').length
  }
  return vp
}

/** vpOf in this game: War of Light's weapons are worth less than printed. */
export const vpIn = (st: DcState, cards: string[]) => vpOf(cards, st.wlWeapons)
  // War of Light Balanced: a villain is worth what he was priced at, not what his card carries
  + (st.wlbSvVp ? cards.reduce((n, c) => { const v = st.wlbSvVp?.[c.replace(/#/g, '_')]; return v === undefined ? n : n + v - (cardOf(c).vp ?? 0) }, 0) : 0)

const isWeakness = (inst: string) => cardOf(inst).type === 'weakness'

export function scoresOf(st: DcState): DcScore[] {
  return st.seatOrder.map(pid => {
    const p = P(st, pid)
    // War of Light: a card still under Agent Orange when the game ends is its owner's (decision 529)
    const stolen = (st.wlHoard ?? []).filter((_, i) => st.wlHoardFrom?.[i] === pid)
    const cards = stolen.length ? [...ownedCards(p), ...stolen] : ownedCards(p)
    const pile = p.scorePile
    return {
      pid, vp: vpIn(st, cards) + (p.wlPassVp ?? 0) + (p.srInscribed ?? 0),
      // War of Light counts the ones beaten, trophy or weapon: a stolen or destroyed weapon doesn't move the tie-break
      superVillains: st.wol ? p.wlBeat ?? 0 : cards.filter(c => cardOf(c).superVillain).length,
      weaknesses: cards.filter(isWeakness).length,
      ...(st.set === 'jld' ? { pileVp: vpOf(pile), cards: cards.length - pile.length } : {}),
    }
  })
}
setVpReader(scoresOf)

export function endGame(st: DcState) {
  const t = st.turn
  if (t) {
    const p = P(st, t.pid)
    p.discard.push(...t.played)
    t.played = []
  }
  st.phase = 'ended'
  st.queue = []
  delete st.pending
  delete st.bg
  const scores = scoresOf(st)
  const best = Math.max(...scores.map(s => s.vp))
  let top = scores.filter(s => s.vp === best)
  const mostSv = Math.max(...top.map(s => s.superVillains))
  top = top.filter(s => s.superVillains === mostSv)
  // Saltroad: then the most Omens unspent
  if (srOn(st)) {
    const omens = (pid: string) => st.players[pid]?.srOmen ?? 0
    const most = Math.max(...top.map(s => omens(s.pid)))
    top = top.filter(s => omens(s.pid) === most)
  }
  if (rulesOf(st).tieOnCards) {
    const most = Math.max(...top.map(s => s.cards ?? 0))
    top = top.filter(s => (s.cards ?? 0) === most)
  }
  st.scores = scores
  st.winners = top.map(s => s.pid)
  log(st, 'end', '')
}

// ── Running the queue ───────────────────────────────────────────────────────────────────────────────────────────

export function run(st: DcState) {
  syncWlPool(st)
  let guard = 0
  while (!st.pending && st.queue.length && st.phase === 'playing') {
    if (++guard > 5000) throw new Error('DC engine: the queue did not settle')
    const op = st.queue.shift() as DcOp
    maybeAtk(st, op.atk, () => runOp(st, op))
  }
  // the main track is idle: an attack waiting on the other track can start
  if (!threadDepth && !st.pending && !st.queue.length && st.phase === 'playing' && st.bg && !st.bg.pending) onThread(st, () => {})
  // Lantern Ages: the structure follows the Line-Up (a card gone, the cards it uncovered turned face up)
  if (st.wlAges) agesSync(st)
  // War of Light, Parallax on top: the tithe on the Power just made comes off now, before it can be spent
  if (st.wol) wolTithe(st)
  // Saltroad: a Vow is kept the moment it's met
  if (st.wol) srVows(st)
  nameBots(st)
}

const HERO_NAMES = new Map<string, string>()
/** A bot is called by its hero (the user, 2026-12-04), from the moment it has one (dealt, drafted or chosen). */
export function nameBots(st: DcState) {
  for (const id of st.seatOrder) {
    const p = st.players[id]
    if (!p?.bot || !p.hero) continue
    let name = HERO_NAMES.get(p.hero)
    if (name === undefined) {
      try { name = dcHero(p.hero).name } catch { name = '' }
      HERO_NAMES.set(p.hero, name)
    }
    if (name && p.name !== name) p.name = name
  }
}

function runOp(st: DcState, op: DcOp) {
  if (op.k === 'play') rulesOf(st).play(st, op.pid, op.inst)
  else if (op.k === 'attack') attack(st, op.by, op.cardId, op.targets, op.step, op.data ?? {})
  else if (op.k === 'cont') step(st, op.cont)
  else if (op.k === 'after') {
    // each Location (or Cyborg) draws its own card, so each draw says where it came from
    const srcs = op.srcs ?? []
    if (srcs.length) for (const src of srcs) draw(st, op.pid, 1, src)
    else if (op.draws) draw(st, op.pid, op.draws)
    const t = st.turn
    if (t && t.flashOwed) { t.flashOwed = false; drawLogged(st, op.pid, 1, 'flash') }
    // the play's log entry gets the Power it made, now that it has resolved
    const entry = op.logN ? st.log.find(x => x.n === op.logN && x.kind === 'play') : undefined
    if (entry && t && op.p0 !== undefined && t.power > op.p0) entry.power = t.power - op.p0
    // a possessed turn's first card: its Power goes to another seat, banked for their next turn (wolPassives.ts)
    // Only the card's own Power moves: cards it played ran first, and each reports its whole total to the 'after' queued next
    // behind it (its parent), which takes it off.
    if (t && op.p0 !== undefined) {
      const total = Math.max(0, t.power - op.p0)
      const parent = total > 0 ? st.queue.find(o => o.k === 'after' && o.p0 !== undefined) : undefined
      if (parent && parent.k === 'after') parent.nested = (parent.nested ?? 0) + total
      const own = total - (op.nested ?? 0)
      if (op.to && own > 0 && st.players[op.to]) wolRedirect(st, op.pid, op.to, own, entry?.card)
    }
  }
}

// ── The attack track ────────────────────────────────────────────────────────────────────────────────────────────
// An attack played on your turn (st.bg) has its own queue and prompts, so the attacker can carry on while the players
// attacked answer. It runs one attack at a time, in the order played, and only moves while the main track is idle.
// The players attacked write only their own answer; the turn's phone settles it (settleDc), so all of the room's other
// writes during a turn come from one phone, in order. End turn waits for it.

let threadDepth = 0

/** Run `fn`, then the queue, with the attack track swapped in for the main one (which is idle). */
function onThread(st: DcState, fn: () => void) {
  const bg = st.bg
  if (!bg) return
  st.queue = bg.queue
  if (bg.pending) st.pending = bg.pending
  threadDepth += 1
  try { fn(); run(st) } finally { threadDepth -= 1 }
  const queue = st.queue, pending = st.pending
  st.queue = []
  delete st.pending
  if (st.phase !== 'playing' || (!queue.length && !pending)) { delete st.bg; return }
  bg.queue = queue
  if (pending) bg.pending = pending
  else delete bg.pending
}

/** The prompt waiting on pid (the main track's first), and the prompts it's one of. */
export function promptOf(st: DcState, pid: string): { prompt: DcPrompt; pending: DcPending; onTrack: boolean } | null {
  for (const [pending, onTrack] of [[st.pending, false], [st.bg?.pending, true]] as const) {
    if (pending?.prompts[pid] && !pending.answers[pid]) return { prompt: pending.prompts[pid], pending, onTrack }
  }
  return null
}

/** Everyone a prompt is waiting on, on either track. */
export function waitingOn(st: DcState): string[] {
  const ids = [st.pending, st.bg?.pending].flatMap(q => (q ? Object.keys(q.prompts).filter(id => !q.answers[id]) : []))
  return [...new Set(ids)]
}

/** An attack on the way that pid is a target of (either track), before it has resolved: who's still deciding it. */
export function attackOn(st: DcState, pid: string): { pending: DcPending; cardId: string; by: string } | null {
  for (const q of [st.pending, st.bg?.pending]) {
    if (q?.cont.card === '_attack' && q.cont.step === 'defended' && arr<string>(q.cont.data?.targets).includes(pid)) {
      return { pending: q, cardId: q.cont.data?.cardId as string, by: q.cont.by }
    }
  }
  return null
}

function step(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  if (cont.card === '_turn' && cont.step === 'next') {
    if (st.phase !== 'playing') return
    // The turn already moved on from the player who ended it (a second phone settling the same answered prompt, or a
    // continuation replayed): advancing again would skip the next player.
    if (st.turn && st.turn.pid !== cont.by) return
    return beginTurn(st, foesOf(st, cont.by)[0] ?? cont.by)
  }
  rulesOf(st).step(st, cont, answers)
}

/** Whether it's `pid`'s turn and they can act (nothing waiting on an answer, the turn not ending). */
export function canAct(st: DcState, pid: string): boolean {
  return st.phase === 'playing' && !!st.turn && st.turn.pid === pid && !st.turn.ending && !st.pending && !st.queue.length
    && !(st.bg?.pending?.prompts[pid] && !st.bg.pending.answers[pid])
}

// ── Undo ────────────────────────────────────────────────────────────────────────────────────────────────────────
// Your own moves on your turn can be taken back while they revealed nothing new and touched no one else: playing a
// card that only makes Power, moves cards among your own piles or asks you something, and buying. Not after a draw,
// a shuffle, a peek at a deck (Nth Metal, Power Ring, X-Ray Vision, Two-Face), anything random, an attack, or anything
// another player answered or lost. Ending the turn clears it.
//
// The engine only answers "can this be taken back?" (undoable) and restores an earlier state (undoTo); the phone of
// the player whose turn it is keeps the earlier states (DcGameScreen). A history kept in the state was copied by every
// move, more each move: undo made the game slower whether or not anyone used it.

export const UNDO_MAX = 20
const SEEN: ReadonlySet<DcLogEntry['kind']> = new Set(['draw', 'shuffle', 'attack', 'defend', 'hit', 'reveal', 'freeze', 'thaw', 'show', 'surge', 'spoils', 'flip'])

/** Whether `after` (pid's move, or moves) can be taken back to `before` without taking back something already seen. */
export function undoable(before: DcState, after: DcState, pid: string): boolean {
  if (after.phase !== 'playing' || after.turn?.pid !== pid || after.turn.ending) return false
  if (before.bg || after.bg) return false
  if (before.seed !== after.seed || !same(before.mainDeck, after.mainDeck)) return false
  // a look at a deck a set counts in the turn's memory (Blackest Night's Surveil leaves the deck as it was)
  if ((after.turn.mem?.seen ?? 0) !== (before.turn?.mem?.seen ?? 0)) return false
  if (after.pending && Object.keys(after.pending.prompts).some(id => id !== pid)) return false
  for (const id of after.seatOrder) {
    const a = before.players[id], b = after.players[id]
    if (!a || !b || !same(a.deck, b.deck)) return false
    const mine = (q: DcPlayer) => [q.hand, q.discard, q.locations, q.underHero, q.scorePile, !!q.heroDown]
    if (id !== pid && !same(mine(a), mine(b))) return false
  }
  const peeks = rulesOf(after).peeks
  for (const x of after.log) {
    if (x.n <= before.logCount) continue
    if (SEEN.has(x.kind)) return false
    if (x.kind === 'play' && x.card && peeks.has(baseId(x.card))) return false
  }
  return true
}

/** Take pid's moves back to `before` (an earlier state this turn, from undoable moves): the room as it was then, the
 *  log running on with an 'undo' entry (so nothing replays or is skipped). Null when pid can't act now, unless the
 *  only question open is one of their own cards' to them (backing out of it takes the card back). */
export function undoTo(before: DcState, now: DcState, pid: string): DcState | null {
  const asking = !!now.pending && now.phase === 'playing' && now.turn?.pid === pid && !now.turn.ending
    && Object.keys(now.pending.prompts).every(id => id === pid) && !now.pending.answers[pid]
  if (!(canAct(now, pid) || asking) || now.bg || before.turn?.pid !== pid || before.phase !== 'playing') return null
  const s: DcState = clone(before)
  delete s.undo
  s.log = clone(now.log)
  s.logCount = now.logCount
  s.promptCount = now.promptCount
  for (const id of s.seatOrder) if (now.players[id]) s.players[id].connected = now.players[id].connected
  log(s, 'undo', pid, undefined, undefined, { count: now.logCount - before.logCount })
  return s
}

// ── Moves ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** Whether a card stays in front of its player once played: a Location, or any Ongoing card. */
export const staysInPlay = (inst: string, st?: DcState) => { const c = cardOf(inst); return c.type === 'location' || !!c.ongoing || (!!st && !!rulesOf(st).staysInPlay?.(st, inst)) }

export function playCard(st: DcState, pid: string, inst: string): DcState | null {
  if (!canAct(st, pid) || !st.players[pid].hand.includes(inst)) return null
  if (rulesOf(st).canPlay && !rulesOf(st).canPlay!(st, pid, inst)) return null
  const s: DcState = clone(st)
  const p = P(s, pid)
  remove(p.hand, inst)
  if (staysInPlay(inst, s)) p.locations.push(inst)
  else turnOf(s).played.push(inst)
  rulesOf(s).play(s, pid, inst)
  run(s)
  return s
}

/** Play every card in hand (or only those of `only` still there), one after another, stopping at the first that asks
 *  something. `askAlone`: a card that asks something waits until no other card is left, and is then played on its own
 *  (the screen's Play All plays it once the others have landed, so its question doesn't cover them). A Weakness is left in hand
 *  in Justice League Dark, where playing it is a choice (returning it). */
export function playAll(st: DcState, pid: string, only?: readonly string[], askAlone = false): DcState | null {
  let s: DcState | null = canAct(st, pid) ? st : null
  if (!s || !s.players[pid].hand.length) return null
  const later = new Set<string>()
  const pick = (x: DcState) => nextToPlay(x, pid, (only ?? x.players[pid].hand).filter(c => !later.has(c)))
  let guard = 0
  for (let c = pick(s); s && c && canAct(s, pid) && guard++ < 40; c = pick(s)) {
    const next: DcState | null = playCard(s, pid, c)
    if (!next) break
    if (askAlone && !canAct(next, pid)) {
      // the others first; with none left, it goes on its own (now, if nothing has been played yet)
      later.add(c)
      if (pick(s)) continue
      if (s === st) s = next
      break
    }
    s = next
  }
  return s === st ? null : s
}

/** Play All's next card, of `only` if given (the screen plays one card per move, so each lands from your hand): a
 *  Location first, then hand order, passing over a card that asks something while any card that doesn't is left.
 *  `asks`: playing it asks you something (the screen waits for the cards before it to land). */
export function nextPlayAll(st: DcState, pid: string, only?: readonly string[]): { card: string; asks: boolean } | null {
  if (!canAct(st, pid)) return null
  const later: string[] = []
  for (let c = nextToPlay(st, pid, only); c; c = nextToPlay(st, pid, (only ?? st.players[pid].hand).filter(x => !later.includes(x)))) {
    const next = playCard(st, pid, c)
    if (next && canAct(next, pid)) return { card: c, asks: false }
    later.push(c)
  }
  return later.length ? { card: later[0], asks: true } : null
}

/** The card Play All plays next: a Location first (it draws on the cards after it), then the first card in hand; never
 *  a Justice League Dark Weakness, nor a card the set won't let you play now. */
export function nextToPlay(st: DcState, pid: string, only?: readonly string[]): string | undefined {
  const can = rulesOf(st).canPlay
  const cards = (st.players[pid]?.hand ?? []).filter(c => (!isWeakness(c) || st.set !== 'jld') && (!only || only.includes(c)) && (!can || can(st, pid, c)))
  return cards.find(c => cardOf(c).type === 'location') ?? cards[0]
}

export type DcBuy = { from: 'lineUp'; inst: string } | { from: 'kick' } | { from: 'superVillain' }
  /** Saltroad: a card from your own Reserve, at its cost */
  | { from: 'reserve'; inst: string }
  /** War of Light, Nekron's Open Graves: a card out of anyone's Crypt, at its printed cost, into your discard pile */
  | { from: 'crypt'; owner: string; inst: string }

export function superVillainCost(st: DcState): number | null {
  const rules = rulesOf(st)
  if (rules.price) return rules.price(st, { from: 'superVillain' })
  const top = st.superVillains[0]
  if (!top || !st.svFaceUp) return null
  return Math.max(0, cardOf(top).cost - (st.turn?.svDiscount ?? 0))
}

export function priceOf(st: DcState, b: DcBuy): number | null {
  const rules = rulesOf(st)
  if (rules.price) return rules.price(st, b)
  if (b.from === 'kick') return st.kicks.length ? cardOf(st.kicks[st.kicks.length - 1]).cost : null
  if (b.from === 'superVillain') return superVillainCost(st)
  if (b.from === 'crypt' || b.from === 'reserve') return null
  return st.lineUp.includes(b.inst) && b.inst ? Math.max(0, cardOf(b.inst).cost + (st.wol ? passiveLinePlus(st, b.inst) : 0)) : null
}

export function buyCard(st: DcState, pid: string, b: DcBuy): DcState | null {
  if (!canAct(st, pid)) return null
  const price = priceOf(st, b)
  if (price === null || price > turnOf(st).power) return null
  const s: DcState = clone(st)
  spend(s, price)
  if (b.from === 'kick') gain(s, pid, s.kicks.pop() as string, 'buy', { from: 'kick' })
  else if (b.from === 'lineUp') {
    const slot = takeFromLineUp(s, b.inst); agesTook(s); gain(s, pid, b.inst, 'buy', { from: 'lineUp', slot })
    // War of Light Balanced: what the villain on top does to a buy (Brainiac, Trigon)
    if (s.wol) passiveBuy(s, pid, b.inst)
  }
  else if (b.from === 'crypt') { if (!wolCryptBuy(s, pid, b.owner, b.inst)) return null }
  else if (b.from === 'reserve') {
    const p = P(s, pid)
    p.srReserve = (p.srReserve ?? []).filter(c => c !== b.inst)
    if (!p.srReserve.length) delete p.srReserve
    gain(s, pid, b.inst, 'buy', { from: 'reserve' })
  } else {
    // Saltroad: the Calamity's Omen toll
    srPayToll(s, pid, s.superVillains[0])
    defeatTop(s, pid)
  }
  run(s)
  return s
}

/** The top Super-Villain is defeated by `pid` (bought, or for free): out of the stack, the next one stays face down. */
export function defeatTop(st: DcState, pid: string) {
  const sv = st.superVillains.shift() as string
  st.svFaceUp = false
  turnOf(st).defeated = true
  rulesOf(st).defeated(st, pid, sv)
}

export function endTurn(st: DcState, pid: string): DcState | null {
  if (!canAct(st, pid) || st.bg) return null
  const s: DcState = clone(st)
  delete s.undo
  turnOf(s).ending = true
  s.queue.push({ k: 'cont', cont: rulesOf(s).endTurn(s) })
  run(s)
  return s
}

/** Answer your prompt. When it's the last answer the engine carries on. */
export function answerDc(st: DcState, pid: string, answer: DcAnswer): DcState | null {
  const found = promptOf(st, pid)
  if (!found) return null
  const a: DcAnswer = { cards: [...answer.cards], ...(answer.option ? { option: answer.option } : answer.cards.length ? {} : { none: true as const }) }
  if (!validAnswer(found.prompt, a)) return null
  const s: DcState = clone(st)
  ;((found.onTrack ? s.bg?.pending : s.pending) as DcPending).answers[pid] = a
  // on the attack track only the turn's phone carries on (see "The attack track"): another player only writes their answer
  return found.onTrack && pid !== s.turn?.pid ? s : settleDc(s) ?? s
}

/** The plainest answer to a prompt: no Defense, the fewest cards (the first ones), the first option. For an away
 *  player, answered by the host. */
export function defaultAnswer(pr: DcPrompt): DcAnswer {
  if (pr.kind === 'option') return { cards: [], option: pr.options?.[0]?.id }
  const n = pr.counts ? Math.min(...pr.counts) : pr.min
  if (pr.distinct) {
    const seen = new Set<string>()
    const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
    return { cards: pr.cards.filter(c => (seen.has(key(c)) ? false : (seen.add(key(c)), true))).slice(0, n) }
  }
  return { cards: pr.cards.slice(0, n) }
}

/** Answer for a player who's away (the host's button). */
export function answerForAway(st: DcState, pid: string): DcState | null {
  const found = promptOf(st, pid)
  return found ? answerDc(st, pid, defaultAnswer(found.prompt)) : null
}

/** The host's Skip for a player away on their turn: whatever they're being asked gets the plainest answer, then their
 *  turn ends. Never on a timer. Null when there's nothing to do. `host`: who pressed it, for the log (a 'skip' entry,
 *  so a turn that passed by itself can be told from one skipped). */
export function passAway(st: DcState, pid: string, host?: string): DcState | null {
  if (st.phase !== 'playing' || st.turn?.pid !== pid || st.turn.ending) return null
  let s: DcState = clone(st)
  log(s, 'skip', pid, undefined, host)
  for (let guard = 0; promptOf(s, pid) && guard < 20; guard++) {
    const next = answerForAway(s, pid)
    if (!next) break
    s = settleDc(next) ?? next
  }
  return endTurn(s, pid) ?? (s.logCount === st.logCount + 1 ? null : s)
}

/** Vote kick (the user, 2026-11-08): voter's vote to kick target, or taking it back. A majority of the other players
 *  still in (not the target, not anyone kicked) puts target out: their turns pass and the host answers for them. */
export function voteKick(st: DcState, voter: string, target: string): DcState | null {
  if (st.phase !== 'playing' || voter === target || !st.players[target] || st.players[target].bot || st.players[voter]?.bot || (st.kicked ?? []).includes(target) || (st.kicked ?? []).includes(voter)) return null
  const s: DcState = clone(st)
  const votes = new Set(s.kickVotes?.[target] ?? [])
  if (votes.has(voter)) votes.delete(voter); else votes.add(voter)
  s.kickVotes = { ...(s.kickVotes ?? {}), [target]: [...votes] }
  if (votes.size >= kickNeed(s, target)) {
    s.kicked = [...(s.kicked ?? []), target]
    delete s.kickVotes[target]
    log(s, 'kick', target)
  }
  return s
}
/** Votes needed to kick target: more than half the other players still in. */
export function kickNeed(st: DcState, target: string): number {
  const voters = st.seatOrder.filter(id => id !== target && !st.players[id]?.bot && !(st.kicked ?? []).includes(id)).length
  return Math.floor(voters / 2) + 1
}

/** The next player a prompt is waiting on answers (`pick` says how), and the game carries on if that was the last answer,
 *  as the phones would between them. For the tests and the motion lab, where one state stands for every phone. Null
 *  when nobody is being asked, or the answer is refused. */
export function answerNext(st: DcState, pick: (pr: DcPrompt, pid: string) => DcAnswer): DcState | null {
  const pid = waitingOn(st)[0]
  const found = pid ? promptOf(st, pid) : null
  if (!found) return null
  const next = answerDc(st, pid, pick(found.prompt, pid))
  return next && (settleDc(next) ?? next)
}

/** When every prompt is answered, carry on. Null when there's nothing to do (still waiting, or nothing pending). */
export function settleDc(st: DcState): DcState | null {
  const pend = st.pending
  if (pend) {
    if (Object.keys(pend.prompts).some(pid => !pend.answers[pid])) return null
    const s: DcState = clone(st)
    const { cont, answers, atk } = s.pending as DcPending
    delete s.pending
    maybeAtk(s, atk, () => step(s, cont, answers))
    run(s)
    return s
  }
  const track = st.bg?.pending
  if (!track || st.queue.length || Object.keys(track.prompts).some(pid => !track.answers[pid])) return null
  const s: DcState = clone(st)
  onThread(s, () => {
    const { cont, answers, atk } = s.pending as DcPending
    delete s.pending
    maybeAtk(s, atk, () => step(s, cont, answers))
  })
  run(s)
  return s
}

/** Which phone carries the attack track on: the turn's, or if that player is away the first player who isn't. */
export function trackSettler(st: DcState, isAway: (id: string) => boolean): string | undefined {
  const turnPid = st.turn?.pid
  return turnPid && !isAway(turnPid) ? turnPid : st.seatOrder.find(id => !isAway(id))
}

// ── For the screens ─────────────────────────────────────────────────────────────────────────────────────────────

/** The log without what an undo took back (the undo entries too). */
export function liveLog(entries: DcLogEntry[]): DcLogEntry[] {
  let cut = Infinity
  const out: DcLogEntry[] = []
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]
    if (e.n >= cut) continue
    if (e.kind === 'undo') { cut = e.n - (e.count ?? 0); continue }
    out.push(e)
  }
  return out.reverse()
}

/** `paid`: what the cards worth whatever the rest of the deck makes them (Green Arrow, Utility Belt, Suicide Squad,
 *  Bizarro) earned in this group, one line a card, so the count can say so. */
export interface VpGroup { id: string; label: string; vp: number; cards: string[]; paid: { card: string; vp: number; why: string }[] }

/** What a player's VP is made of, in the order the final count reveals it: the deck by kind, the score pile, the
 *  Weaknesses, and the Super-Villains last. The groups' VP add up to vpOf(owned cards). Bizarro's are counted with the
 *  Weaknesses, which make them. */
export function vpGroups(p: DcPlayer, night: boolean, weapons: readonly string[] = []): VpGroup[] {
  const owned = ownedCards(p)
  const all = owned.map(baseId)
  const worth = (inst: string): number => {
    const id = baseId(inst), c = cardOf(inst)
    if (weapons.includes(inst)) return WL_RULES.weaponVp
    if (c.vp !== null) return c.vp
    if (c.wl) return wlWorth(id, all)
    if (id === 'greenArrow') return all.filter(x => dcCard(x).type === 'hero').length - 1 >= 4 ? 5 : 0
    if (id === 'utilityBelt') return all.filter(x => dcCard(x).type === 'equipment').length - 1 >= 4 ? 5 : 0
    if (id === 'bizarro') return 2 * all.filter(x => x === 'weakness').length
    if (id === 'suicideSquad') return all.filter(x => x === 'suicideSquad').length
    return 0
  }
  const why = (inst: string): string => {
    const id = baseId(inst)
    if (weapons.includes(inst)) return `a weapon: ${cardOf(inst).vp} VP only as a trophy`
    if (cardOf(inst).wl) return wlWhy(id, all)
    if (id === 'greenArrow') return `${all.filter(x => dcCard(x).type === 'hero').length - 1} other heroes`
    if (id === 'utilityBelt') return `${all.filter(x => dcCard(x).type === 'equipment').length - 1} other Equipment`
    if (id === 'bizarro') return `+2 for each Weakness`
    return `${all.filter(x => x === 'suicideSquad').length} Suicide Squads`
  }
  const varies = (inst: string) => (weapons.includes(inst) || cardOf(inst).vp === null) && worth(inst) > 0
  const bizarros = owned.filter(c => baseId(c) === 'bizarro' && worth(c) > 0)
  const pile = new Set(night ? p.scorePile : [])
  const of = (id: string, label: string, is: (c: string) => boolean): VpGroup => {
    const cards = owned.filter(is)
    // Bizarro's VP go with the Weaknesses (below)
    const counted = cards.filter(c => baseId(c) !== 'bizarro')
    // copies of one card share a line
    const paid: VpGroup['paid'] = []
    for (const c of counted.filter(varies)) {
      const same = paid.find(x => baseId(x.card) === baseId(c))
      if (same) same.vp += worth(c)
      else paid.push({ card: c, vp: worth(c), why: why(c) })
    }
    return { id, label, cards, paid, vp: counted.reduce((n, c) => n + worth(c), 0) }
  }
  const sv = (c: string) => !!cardOf(c).superVillain
  const bought = (c: string) => baseId(c) === 'wlVp'
  const trophy = (c: string) => !!p.wlTrophies?.includes(c)
  const inDeck = (c: string, ...types: DcCardType[]) => !pile.has(c) && !sv(c) && !bought(c) && types.includes(cardOf(c).type)
  const weak = of('weak', 'Weaknesses', c => isWeakness(c) && !sv(c))
  if (bizarros.length) weak.paid.push({ card: bizarros[0], vp: bizarros.reduce((n, b) => n + worth(b), 0), why: why(bizarros[0]) })
  weak.vp += bizarros.reduce((n, b) => n + worth(b), 0)
  return [
    of('heroes', 'Heroes', c => inDeck(c, 'hero')),
    of('villains', 'Villains', c => inDeck(c, 'villain')),
    of('gear', 'Equipment & Super Powers', c => inDeck(c, 'equipment', 'superPower')),
    of('rest', 'Locations & the rest', c => inDeck(c, 'location', 'starter', 'none')),
    ...(night ? [of('pile', 'Score pile', c => pile.has(c) && !sv(c) && !isWeakness(c))] : []),
    // War of Light: the Victory Points bought with spare Power
    ...(p.wlVp ? [of('bought', 'Victory Points', bought)] : []),
    weak,
    ...(p.wlTrophies ? [of('trophies', 'Trophies', trophy)] : []),
    of('sv', p.wlTrophies ? 'Weapons' : 'Super-Villains', c => sv(c) && !trophy(c)),
    // War of Light: VP a Super-Villain's passive paid (the Anti-Monitor's Raid Boss, Nekron's Open Graves)
    ...(p.wlPassVp ? [{ id: 'passives', label: 'Super-Villain bonus', vp: p.wlPassVp, cards: [], paid: [] } as VpGroup] : []),
    // Saltroad: the Legend Inscribed from Omens
    ...(p.srInscribed ? [{ id: 'inscribed', label: 'Inscriptions', vp: p.srInscribed, cards: [], paid: [] } as VpGroup] : []),
  ]
}

/** What each player owns, counted, and the VP showing (for the end screen and a look at a player). */
export function playerSummary(st: DcState, pid: string) {
  const p = P(st, pid)
  return {
    deck: p.deck.length, hand: p.hand.length, discard: p.discard.length, discardTop: p.discard[p.discard.length - 1] ?? '',
    scorePile: p.scorePile.length, vp: vpIn(st, ownedCards(p)) + (p.wlPassVp ?? 0) + (p.srInscribed ?? 0),
  }
}

// ── Firebase ────────────────────────────────────────────────────────────────────────────────────────────────────

const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function diff(prev: unknown, next: unknown, path: string, out: Record<string, unknown>) {
  if (same(prev, next)) return
  if (plain(prev) && plain(next)) {
    for (const k of new Set([...Object.keys(prev), ...Object.keys(next)])) {
      if (/^players\/[^/]+\/connected$/.test(`${path}/${k}`)) continue
      diff(prev[k], next[k], `${path}/${k}`, out)
    }
    return
  }
  out[path] = next === undefined ? null : clone(next)
}

/** What changed between two states, as Firebase update paths, as deep as objects go (lists are written whole), so two
 *  phones answering at once each write only their own answer. A player's `connected` is never written. */
export function dcPatch(prev: DcState, next: DcState): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of new Set([...Object.keys(prev), ...Object.keys(next)])) {
    diff((prev as unknown as Record<string, unknown>)[k], (next as unknown as Record<string, unknown>)[k], k, out)
  }
  return out
}

function normalizePrompt(v: unknown): DcPrompt {
  const p = v as DcPrompt
  return {
    kind: p.kind, cardId: p.cardId ?? '', by: p.by ?? '', text: p.text ?? '', cards: arr(p.cards), min: p.min ?? 0, max: p.max ?? 0,
    ...(p.counts ? { counts: arr<number>(p.counts) } : {}),
    ...(p.options ? { options: arr(p.options) } : {}),
    ...(p.ordered ? { ordered: true as const } : {}),
    ...(p.distinct ? { distinct: p.distinct } : {}),
    ...(p.verb ? { verb: p.verb } : {}),
    ...(p.show ? { show: arr<string>(p.show) } : {}),
    ...(p.from ? { from: p.from } : {}),
  }
}

/** The Line-Up as stored: an array with holes, or an object by index when Firebase dropped empty slots. */
function slots(v: unknown, min: number): string[] {
  const src = (v && typeof v === 'object' ? v : {}) as Record<string, string | undefined>
  const len = Math.max(min, ...Object.keys(src).map(k => Number(k) + 1).filter(n => Number.isFinite(n)))
  return Array.from({ length: len }, (_, i) => src[i] ?? '')
}

/** Firebase drops empty lists and objects: put every one back. */
export function normalizeDc(raw: unknown): DcState {
  const g = raw as DcState
  syncWlPool(g)
  const players: Record<string, DcPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    players[id] = {
      id, name: p.name ?? '', isHost: !!p.isHost, connected: p.connected !== false, seatIndex: p.seatIndex ?? 0, hero: p.hero ?? '',
      deck: arr(p.deck), ...(p.topKnown?.length ? { topKnown: arr<string>(p.topKnown) } : {}), hand: arr(p.hand), discard: arr(p.discard), locations: arr(p.locations), underHero: arr(p.underHero),
      scorePile: arr(p.scorePile),
      ...(!g.set && (g.bn || g.wol) ? { crypt: arr<string>(p.crypt) } : {}),
      ...(!g.set && g.wol && !g.bn ? { wlVp: arr<string>(p.wlVp), wlTrophies: arr<string>(p.wlTrophies), ...(p.wlBeat ? { wlBeat: p.wlBeat } : {}), ...(p.wlPassVp ? { wlPassVp: p.wlPassVp } : {}), ...(p.wlBank ? { wlBank: p.wlBank } : {}) } : {}),
      ...(p.viaList ? { viaList: true as const } : {}),
      ...(p.bot ? { bot: p.bot } : {}),
      ...(p.heroDown ? { heroDown: true as const } : {}),
      ...(p.cmdTax ? { cmdTax: p.cmdTax } : {}),
      ...(p.cmdKo ? { cmdKo: p.cmdKo } : {}),
      ...(p.hero2 ? { hero2: p.hero2 } : {}),
      ...(p.dealt ? { dealt: arr<string>(p.dealt) } : {}),
      ...(p.sealedFrom && Object.keys(rec(p.sealedFrom)).length ? { sealedFrom: { ...rec<string>(p.sealedFrom) } } : {}),
      ...(g.wol && g.wlPool === 'saltroad' ? srPlayerFields(p) : {}),
      ...(g.wol && g.wlPool === 'forge' ? forgePlayerFields(p) : {}),
      ...(g.wol && g.wlPool === 'balanced' ? wlbPlayerFields(p) : {}),
    }
  }
  const t = g.turn
  const turn: DcTurn | undefined = t ? {
    ...t, power: t.power ?? 0, played: arr(t.played), playedIds: arr(t.playedIds), playedInsts: arr(t.playedInsts),
    borrowed: arr<DcBorrowed>(t.borrowed), types: arr(t.types), gained: arr(t.gained),
    played23: !!t.played23, villains: t.villains ?? 0, flashUsed: !!t.flashUsed, flashOwed: !!t.flashOwed, svDiscount: t.svDiscount ?? 0,
    topDeck: t.topDeck ?? 0, highTechOwed: t.highTechOwed ?? 0, darkKnightOwed: t.darkKnightOwed ?? 0, riddler: !!t.riddler,
    lanternDone: !!t.lanternDone, cyborgPower: !!t.cyborgPower, cyborgDraw: !!t.cyborgDraw, defeated: !!t.defeated, ending: !!t.ending,
  } : undefined
  if (turn) {
    const mem = rec<number>(t?.mem)
    if (Object.keys(mem).length) turn.mem = { ...mem }
    else delete turn.mem
    if (arr(t?.wlBorrowed).length) turn.wlBorrowed = arr<string>(t?.wlBorrowed)
    else delete turn.wlBorrowed
    if (!t?.wlRedirect) delete turn.wlRedirect
    if (!t?.wlLocked) delete turn.wlLocked
    if (!t?.srStash) delete turn.srStash
  }
  const normalizePending = (pend: DcPending | undefined): DcPending | undefined => (pend ? {
    id: pend.id ?? 0,
    prompts: Object.fromEntries(Object.entries(rec(pend.prompts)).map(([k, v]) => [k, normalizePrompt(v)])),
    answers: Object.fromEntries(Object.entries(rec<DcAnswer>(pend.answers)).map(([k, a]) => [k, { cards: arr<string>(a?.cards), ...(a?.option ? { option: a.option } : {}) }])),
    cont: pend.cont,
    ...(pend.atk !== undefined ? { atk: pend.atk } : {}),
  } : undefined)
  const pending = normalizePending(g.pending)
  const trackPending = normalizePending(g.bg?.pending)
  return {
    gameType: 'dc', roomCode: g.roomCode, phase: g.phase ?? 'lobby', hostId: g.hostId, createdAt: g.createdAt ?? 0,
    players, seatOrder: arr<string>(g.seatOrder).filter(id => players[id]),
    seed: g.seed ?? 1, mainDeck: arr(g.mainDeck),
    lineUp: slots(g.lineUp, g.phase === 'lobby' ? 0 : LINE_UP_SIZE), kicks: arr(g.kicks),
    weaknesses: arr(g.weaknesses), superVillains: arr(g.superVillains), svFaceUp: g.svFaceUp !== false, destroyed: arr(g.destroyed),
    queue: arr(g.queue), promptCount: g.promptCount ?? 0, log: arr(g.log), logCount: g.logCount ?? 0,
    ...(g.kicked ? { kicked: arr<string>(g.kicked) } : {}), ...(g.kickVotes ? { kickVotes: Object.fromEntries(Object.entries(rec<unknown>(g.kickVotes)).map(([k, v]) => [k, arr<string>(v)])) } : {}), ...(g.turnCount ? { turnCount: g.turnCount } : {}),
    ...(g.set === 'jld' ? { set: 'jld' as const, length: g.length ?? 'standard', transformZone: arr<string>(g.transformZone) } : {}),
    // the base set's options: Blackest Night (its base set revised, or as printed), the hero draft
    ...(!g.set && g.bn ? { bn: true as const } : {}),
    ...(!g.set && g.wol && !g.bn ? { wol: true as const, wlOrder: arr<string>(g.wlOrder), wlEvolve: { ...rec<number>(g.wlEvolve) }, wlWeapons: arr<string>(g.wlWeapons),
      // the Super-Villains' passives (wolPassives.ts): only what's in use is written
      ...(arr<string>(g.wlHoard).length ? { wlHoard: arr<string>(g.wlHoard) } : {}),
      ...(arr<string>(g.wlHoardFrom).length ? { wlHoardFrom: arr<string>(g.wlHoardFrom) } : {}),
      ...(Object.keys(rec(g.wlDamage)).length ? { wlDamage: { ...rec<number>(g.wlDamage) } } : {}),
      ...(g.wlFed ? { wlFed: g.wlFed } : {}),
      ...(g.wlClock ? { wlClock: g.wlClock } : {}),
      // War of Light Balanced: Menace, and the cards bottled under Brainiac (rebuilt: Firebase drops them empty)
      ...(arr<string>(g.wlbSvPool).length ? { wlbSvPool: arr<string>(g.wlbSvPool) } : {}),
      ...(typeof g.wlbSvPrice === 'number' ? { wlbSvPrice: g.wlbSvPrice } : {}),
      ...(typeof g.wlbSvWear === 'number' ? { wlbSvWear: g.wlbSvWear } : {}),
      ...(typeof g.wlbReign === 'number' ? { wlbReign: g.wlbReign } : {}),
      ...(g.wlbSvVp ? { wlbSvVp: g.wlbSvVp } : {}),
      ...(g.wlbSvLast ? { wlbSvLast: g.wlbSvLast } : {}),
      ...(g.wlbAge ? { wlbAge: g.wlbAge } : {}),
      ...(arr<string>(g.wlbBottle).length ? { wlbBottle: arr<string>(g.wlbBottle) } : {}),
      ...(typeof g.wlFirst === 'string' && g.wlFirst ? { wlFirst: g.wlFirst } : {}),
      ...(g.wlFinal ? { wlFinal: true as const } : {}),
      // Lantern Ages: the structure (each slot's cover list rebuilt: the bottom row's are empty) and the later Ages
      ...(g.wlAges ? { wlAges: true as const } : {}),
      // Saltroad: the pool, the Mirage stack and the Water Cached (both rebuilt: Firebase drops them empty)
      ...(g.wlPool === 'balanced' ? { wlPool: 'balanced' as const } : {}),
      ...(g.wlPool === 'saltroad' ? { wlPool: 'saltroad' as const, ...(g.phase !== 'lobby' ? { srMirages: arr<string>(g.srMirages), srCache: { ...rec<number>(g.srCache) } } : {}) } : {}),
      ...(g.wlPool === 'forge' ? { wlPool: 'forge' as const } : {}),
      ...(g.wlAges && g.wlAge ? { wlAge: g.wlAge } : {}),
      ...(g.wlAges && g.wlPyr ? { wlPyr: arr<WlPyrSlot>(g.wlPyr).map(x => ({ card: x.card ?? '', row: x.row ?? 0, x: x.x ?? 0, cover: arr<number>(x.cover), ...(x.up ? { up: true as const } : {}), ...(x.taken ? { taken: true as const } : {}) })) } : {}),
      ...(g.wlAges && g.wlPyr ? { wlAgeNext: arr<unknown>(g.wlAgeNext).map(a => arr<string>(a)) } : {}),
      ...(arr<string>(g.wlDark).length ? { wlDark: arr<string>(g.wlDark) } : {}),
      ...(Object.keys(rec(g.wlLastPower)).length ? { wlLastPower: { ...rec<number>(g.wlLastPower) } } : {}) } : {}),
    ...(!g.set && g.bnPrinted ? { bnPrinted: true as const } : {}),
    ...(!g.set && g.draft ? { draft: true as const } : {}),
    ...(!g.set && g.champHints ? { champHints: true as const } : {}),
    ...(!g.set && g.champGrades ? { champGrades: true as const } : {}),
    ...(turn ? { turn } : {}),
    ...(pending ? { pending } : {}),
    ...(g.bg ? { bg: { queue: arr<DcOp>(g.bg.queue).map(op => (op.k === 'attack' ? { ...op, targets: arr<string>(op.targets) } : op)), ...(trackPending ? { pending: trackPending } : {}) } } : {}),
    ...(g.undo && Object.keys(rec<string>(g.undo)).length ? { undo: { ...rec<string>(g.undo) } } : {}),
    ...(g.scores ? { scores: arr(g.scores) } : {}),
    ...(g.winners ? { winners: arr(g.winners) } : {}),
    ...(g.challenge?.kind ? { challenge: normChallenge(g.challenge) } : {}),
  }
}

/** A solo challenge's stamp as stored: the known keys only, the optional ones only when set. */
function normChallenge(c: DcChallenge): DcChallenge {
  return {
    kind: c.kind === 'daily' ? 'daily' : 'ladder', id: String(c.id ?? ''), set: c.set === 'wol' ? 'wol' : 'base',
    level: c.level === 'champion' || c.level === 'master' ? c.level : 'expert', seed: typeof c.seed === 'number' ? c.seed : 0,
    ...(typeof c.hero === 'string' && c.hero ? { hero: c.hero } : {}),
    ...(c.ranked === true ? { ranked: true as const } : {}),
  }
}

