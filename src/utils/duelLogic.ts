// 7 Wonders Duel: the rules engine, base game (design_handoff_party_games/final_A/sevenwonders/HANDOFF_SEVENWONDERS.md
// §9 step 3). Pure functions: each move takes the state and returns the next one, or null if it isn't allowed. Moves
// that need chance take an `rng` (Math.random in play, a seeded one in tests). Nothing returned holds `undefined`
// (Firebase refuses it): every result goes through `tidy`.
//
// The rules, in brief:
//   - The draft: four Wonders face up, picked A, B, B, A (each one chosen, the last too); then four more,
//     picked B, A, A, B. A (seatOrder[0]) starts Age I.
//   - An Age: 20 cards in its shape (components/duel/shapes.ts), even rows face up. On your turn take a card no other
//     card covers and build it, discard it (2 coins + 1 per yellow card you have), or build a Wonder with it. A card
//     left uncovered turns face up.
//   - Paying: the printed coins, plus every resource you don't make, bought from the bank at 2 + what your opponent's
//     brown and grey cards make of it (1 with a yellow card that fixes the price). A chain makes a card free.
//   - Shields push the pawn towards the opponent's capital (crossing a military token costs them its coins; reaching
//     the capital wins). Two of the same science symbol: choose a progress token. Six different symbols win.
//   - After Age I and II, whoever is behind at the front (or, level, whoever took the last card) chooses who starts.
//     After Age III, the most points wins; level, the most blue points; still level, a shared win.

import type { Age, Card, CardColour, Cost, DuelPlayer, DuelState, Effect, Resource, Science, Wonder } from '../types/duel'
import type { CitySummary, CostView, SlotView, TradeLine } from '../components/duel/view'
import { AGE_SHAPES, coverMap, startsFaceUp } from '../components/duel/shapes'
import { militaryPoints } from '../components/duel/art'
import { AGE_CARDS, CARDS, GUILDS, PROGRESS_IDS, WONDERS, WONDER_IDS } from '../data/duelCards'

/** Exactly two: 7 Wonders Duel is a game for two. */
export const DUEL_PLAYERS = 2
export const START_COINS = 7
/** The pawn's distance from the middle to a capital. */
export const CAPITAL = 9
export const MAX_WONDERS = 7
export const PROGRESS_ON_BOARD = 5
/** Negative positions are on seatOrder[0]'s side: the pawn reaching one costs that player the coins. */
export const MILITARY_TOKENS: { at: number; coins: 2 | 5 }[] = [{ at: -6, coins: 5 }, { at: -3, coins: 2 }, { at: 3, coins: 2 }, { at: 6, coins: 5 }]

type Rng = () => number

// ── a room before the game ─────────────────────────────────────────────────────────────────────────

/** A player's name as the screens show it: the first word, 12 characters at most. */
export function shortName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? ''
  return first.length > 12 ? `${first.slice(0, 11)}…` : first
}

export function buildDuelPlayer(id: string, name: string, isHost: boolean): DuelPlayer {
  return { id, name, isHost, connected: true, coins: 0, city: [], wonders: [], progress: [] }
}

/** A bot's seat: a player with the `bot` flag (the host's phone plays it; it has no connection of its own). */
export function buildDuelBot(id: string, name: string): DuelPlayer {
  return { ...buildDuelPlayer(id, name, false), bot: true }
}

export function buildInitialDuelState(roomCode: string, hostId: string, hostName: string): DuelState {
  return {
    gameType: 'duel', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildDuelPlayer(hostId, hostName, true) },
    expansions: { pantheon: false, agora: false },
    draftStarts: 'random',
    age: 1,
    // a lobby has one or two seats; the tuple type describes a game in play
    seatOrder: [hostId] as unknown as [string, string],
    turn: hostId,
    structure: [], discard: [],
    pawn: 0, militaryTokens: [], progressOnBoard: [],
  }
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])

/** Firebase drops empty arrays and empty objects: put every list back. */
export function normalizeDuel(raw: unknown): DuelState {
  const g = raw as DuelState
  const players: Record<string, DuelPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    players[id] = {
      ...p, id, connected: p.connected !== false, coins: p.coins ?? 0,
      city: arr(p.city), wonders: arr(p.wonders), progress: arr(p.progress),
    }
  }
  return {
    ...g,
    players,
    expansions: { pantheon: !!g.expansions?.pantheon, agora: !!g.expansions?.agora },
    draftStarts: g.draftStarts ?? 'random',
    age: g.age ?? 1,
    seatOrder: arr<string>(g.seatOrder).filter(id => players[id]) as unknown as [string, string],
    structure: arr(g.structure).map(s => ({ ...(s as DuelState['structure'][number]), coveredBy: arr<number>((s as DuelState['structure'][number]).coveredBy) })),
    discard: arr(g.discard),
    pawn: g.pawn ?? 0,
    militaryTokens: arr(g.militaryTokens),
    progressOnBoard: arr(g.progressOnBoard),
    ...(g.progressBox ? { progressBox: arr<string>(g.progressBox) } : {}),
    ...(g.wonderPool ? { wonderPool: arr<string>(g.wonderPool) } : {}),
    ...(g.draft ? { draft: { ...g.draft, offer: arr<string>(g.draft.offer) } } : {}),
    ...(g.pending ? { pending: { ...g.pending, options: arr<string>(g.pending.options) } } : {}),
  }
}

// ── helpers ────────────────────────────────────────────────────────────────────────────────────────

/** A deep copy with every `undefined` gone (Firebase refuses them). */
const tidy = (st: DuelState): DuelState => JSON.parse(JSON.stringify(st))

function shuffled<T>(xs: T[], rng: Rng): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function opponentOf(st: DuelState, pid: string): string {
  return st.seatOrder[0] === pid ? st.seatOrder[1] : st.seatOrder[0]
}
/** The way this player's shields push the pawn: seatOrder[0] pushes it up (towards seatOrder[1]'s capital). */
const direction = (st: DuelState, pid: string) => (pid === st.seatOrder[0] ? 1 : -1)

const cardsOf = (p: DuelPlayer): Card[] => p.city.map(id => CARDS[id]).filter(Boolean)
const countColour = (p: DuelPlayer, colour: CardColour) => cardsOf(p).filter(c => c.colour === colour).length
const builtWonders = (p: DuelPlayer): Wonder[] => p.wonders.filter(w => w.builtWith).map(w => WONDERS[w.wonderId]).filter(Boolean)
const hasToken = (p: DuelPlayer, id: string) => p.progress.includes(id)
const wondersBuilt = (st: DuelState) => Object.values(st.players).reduce((n, p) => n + p.wonders.filter(w => w.builtWith).length, 0)

/** Science symbols a player holds: their green cards' and the Law token's. */
export function symbolsOf(p: DuelPlayer): Science[] {
  const out: Science[] = []
  for (const c of cardsOf(p)) for (const e of c.effects) if (e.kind === 'science') out.push(e.symbol)
  if (hasToken(p, 'law')) out.push('law')
  return out
}

/** What a player makes every turn: their brown and grey cards (fixed), and one-of choices (yellow cards, Wonders). */
export function productionOf(p: DuelPlayer): { fixed: Partial<Record<Resource, number>>; choices: Resource[][]; trade: Resource[] } {
  const fixed: Partial<Record<Resource, number>> = {}
  const choices: Resource[][] = []
  const trade = new Set<Resource>()
  const take = (e: Effect) => {
    if (e.kind === 'produce') e.resources.forEach(r => { fixed[r] = (fixed[r] ?? 0) + 1 })
    else if (e.kind === 'choice') choices.push(e.resources)
    else if (e.kind === 'trade') e.resources.forEach(r => trade.add(r))
  }
  cardsOf(p).forEach(c => c.effects.forEach(take))
  builtWonders(p).forEach(w => w.effects.forEach(take))
  return { fixed, choices, trade: [...trade] }
}

/** What one unit of a resource costs this player from the bank. */
export function tradePrice(st: DuelState, pid: string, r: Resource): number {
  const me = st.players[pid], them = st.players[opponentOf(st, pid)]
  if (productionOf(me).trade.includes(r)) return 1
  const theirs = cardsOf(them).filter(c => c.colour === 'brown' || c.colour === 'grey')
    .reduce((n, c) => n + c.effects.reduce((m, e) => m + (e.kind === 'produce' ? e.resources.filter(x => x === r).length : 0), 0), 0)
  return 2 + theirs
}

// ── prices ─────────────────────────────────────────────────────────────────────────────────────────

export interface Price {
  /** nothing printed and no resources */
  free: boolean
  /** the chain symbol that makes it free */
  chain?: string
  printed: number
  trade: TradeLine[]
  tradeCoins: number
  /** resources covered by your own production (or a progress token's discount) */
  own: Resource[]
  /** everything you'd pay: printed + trade (0 when free or chained) */
  coins: number
}

/**
 * The cheapest way for `pid` to pay `cost`: fixed production first, then each one-of choice where it helps most,
 * then `discount` units free (Masonry, Architecture) taken off the dearest purchases, then the rest bought.
 */
export function priceOf(st: DuelState, pid: string, cost: Cost, opts: { chainFrom?: string; discount?: number } = {}): Price {
  const me = st.players[pid]
  const printed = cost.coins ?? 0
  const need = [...(cost.resources ?? [])]
  if (printed === 0 && need.length === 0) return { free: true, printed: 0, trade: [], tradeCoins: 0, own: [], coins: 0 }
  if (opts.chainFrom && cardsOf(me).some(c => c.chainTo === opts.chainFrom)) {
    return { free: false, chain: opts.chainFrom, printed: 0, trade: [], tradeCoins: 0, own: [], coins: 0 }
  }
  const { fixed, choices } = productionOf(me)
  const left = { ...fixed }
  const own: Resource[] = []
  const rest: Resource[] = []
  for (const r of need) {
    if ((left[r] ?? 0) > 0) { left[r] = left[r]! - 1; own.push(r) } else rest.push(r)
  }
  const price = (r: Resource) => tradePrice(st, pid, r)
  const discount = opts.discount ?? 0
  let best: { coins: number; bought: Resource[]; covered: Resource[] } | null = null
  // every way of using the one-of choices (few cards, few options: a small search)
  const search = (i: number, remaining: Resource[], covered: Resource[]) => {
    if (i === choices.length) {
      const sorted = [...remaining].sort((a, b) => price(b) - price(a))
      const freed = sorted.slice(0, discount)
      const bought = sorted.slice(discount)
      const coins = bought.reduce((n, r) => n + price(r), 0)
      if (!best || coins < best.coins) best = { coins, bought, covered: [...covered, ...freed] }
      return
    }
    search(i + 1, remaining, covered)
    for (const r of new Set(choices[i])) {
      const k = remaining.indexOf(r)
      if (k >= 0) search(i + 1, [...remaining.slice(0, k), ...remaining.slice(k + 1)], [...covered, r])
    }
  }
  search(0, rest, [])
  const b = best as unknown as { coins: number; bought: Resource[]; covered: Resource[] }
  const lines = new Map<Resource, number>()
  b.bought.forEach(r => lines.set(r, (lines.get(r) ?? 0) + 1))
  const trade: TradeLine[] = [...lines].map(([resource, n]) => ({ resource, n, each: price(resource) }))
  return { free: false, printed, trade, tradeCoins: b.coins, own: [...own, ...b.covered], coins: printed + b.coins }
}

export function cardPrice(st: DuelState, pid: string, card: Card): Price {
  const masonry = card.colour === 'blue' && hasToken(st.players[pid], 'masonry')
  return priceOf(st, pid, card.cost, { chainFrom: card.chainFrom, discount: masonry ? 2 : 0 })
}

export function wonderPrice(st: DuelState, pid: string, wonderId: string): Price {
  const architecture = hasToken(st.players[pid], 'architecture')
  return priceOf(st, pid, { resources: WONDERS[wonderId].cost }, { discount: architecture ? 2 : 0 })
}

/** A price as the cost badge and the breakdown draw it. */
export function costViewOf(st: DuelState, pid: string, p: Price): CostView {
  const have = st.players[pid].coins
  if (p.free) return { kind: 'free', coins: 0 }
  if (p.chain) return { kind: 'chain', coins: 0, chain: p.chain }
  const base = { coins: p.coins, ...(p.printed ? { printed: p.printed } : {}), ...(p.trade.length ? { trade: p.trade } : {}), ...(p.own.length ? { own: p.own } : {}) }
  if (p.coins > have) return { kind: 'short', ...base, have }
  return { kind: p.tradeCoins > 0 ? 'trade' : 'own', ...base }
}

// ── the structure ──────────────────────────────────────────────────────────────────────────────────

export function isAccessible(st: DuelState, i: number): boolean {
  const s = st.structure[i]
  return !!s && !s.taken && s.coveredBy.every(j => st.structure[j]?.taken)
}

/** How many face-down cards taking slot i would turn over. */
export function revealsIfTaken(st: DuelState, i: number): number {
  return st.structure.filter(s => !s.taken && !s.faceUp && s.coveredBy.includes(i)
    && s.coveredBy.every(j => j === i || st.structure[j].taken)).length
}

function dealAge(s: DuelState, age: Age, rng: Rng) {
  const ids = age === 3
    ? shuffled([...shuffled(AGE_CARDS[3].map(c => c.id), rng).slice(0, 17), ...shuffled(GUILDS.map(c => c.id), rng).slice(0, 3)], rng)
    : shuffled(AGE_CARDS[age].map(c => c.id), rng).slice(0, 20)
  const cover = coverMap(age)
  s.age = age
  s.structure = AGE_SHAPES[age].map((sh, i) => ({ cardId: ids[i], row: sh.row, x: sh.x, faceUp: startsFaceUp(sh), taken: false, coveredBy: cover[i] }))
}

/** Take a slot: it's gone, and any card it was the last to cover turns face up. */
function takeSlot(s: DuelState, i: number) {
  s.structure[i].taken = true
  s.structure.forEach(t => { if (!t.taken && !t.faceUp && t.coveredBy.every(j => s.structure[j].taken)) t.faceUp = true })
}

// ── the game ───────────────────────────────────────────────────────────────────────────────────────

/** Start: seats, coins, the progress tokens, and the draft's first four Wonders. */
export function startDuel(st: DuelState, rng: Rng): DuelState | null {
  if (st.phase !== 'lobby') return null
  const ids = st.seatOrder.filter(id => st.players[id])
  if (ids.length !== DUEL_PLAYERS) return null
  const host = st.hostId, guest = ids.find(id => id !== host)!
  const first = st.draftStarts === 'host' ? host : st.draftStarts === 'guest' ? guest : rng() < 0.5 ? host : guest
  const second = first === host ? guest : host
  const players: Record<string, DuelPlayer> = {}
  for (const id of ids) players[id] = { ...st.players[id], coins: START_COINS, city: [], wonders: [], progress: [] }
  const tokens = shuffled(PROGRESS_IDS, rng)
  const wonders = shuffled(WONDER_IDS, rng)
  const s: DuelState = {
    ...st, phase: 'draft', players, seatOrder: [first, second], turn: first, age: 1,
    structure: [], discard: [], pawn: 0, militaryTokens: MILITARY_TOKENS.map(t => ({ ...t })),
    progressOnBoard: tokens.slice(0, PROGRESS_ON_BOARD), progressBox: tokens.slice(PROGRESS_ON_BOARD),
    draft: { round: 1, offer: wonders.slice(0, 4), picksLeft: 1, picker: first }, wonderPool: wonders.slice(4, 8),
  }
  delete s.pending; delete s.winner; delete s.last; delete s.again
  return tidy(s)
}

/** Picks in a draft round, in order. */
const draftOrder = (st: DuelState, round: 1 | 2) => {
  const [a, b] = st.seatOrder
  return round === 1 ? [a, b, b, a] : [b, a, a, b]
}

export function pickWonder(st: DuelState, pid: string, wonderId: string, rng: Rng): DuelState | null {
  const d = st.draft
  if (st.phase !== 'draft' || !d || d.picker !== pid || !d.offer.includes(wonderId)) return null
  const s = tidy(st)
  const order = draftOrder(s, d.round)
  s.players[pid].wonders.push({ wonderId })
  const offer = d.offer.filter(w => w !== wonderId)
  if (offer.length > 0) {
    const i = 4 - offer.length
    s.draft = { round: d.round, offer, picker: order[i], picksLeft: i < 2 && order[i] === order[i + 1] ? 2 : 1 }
    return tidy(s)
  }
  if (d.round === 1) {
    const next = draftOrder(s, 2)
    s.draft = { round: 2, offer: s.wonderPool ?? [], picker: next[0], picksLeft: 1 }
    delete s.wonderPool
    return tidy(s)
  }
  // the draft is done: Age I, and the first player starts
  delete s.draft
  s.phase = 'playing'
  dealAge(s, 1, rng)
  s.turn = s.seatOrder[0]
  return tidy(s)
}

const canMove = (st: DuelState, pid: string) => st.phase === 'playing' && st.turn === pid && !st.pending && !st.winner

/** Build the card in slot i. */
export function constructCard(st: DuelState, pid: string, i: number): DuelState | null {
  if (!canMove(st, pid) || !isAccessible(st, i) || !st.structure[i].faceUp) return null
  const card = CARDS[st.structure[i].cardId]
  const price = cardPrice(st, pid, card)
  if (price.coins > st.players[pid].coins) return null
  const s = tidy(st)
  pay(s, pid, price)
  takeSlot(s, i)
  s.players[pid].city.push(card.id)
  if (price.chain && hasToken(s.players[pid], 'urbanism')) s.players[pid].coins += 4
  cardEffects(s, pid, card)
  s.last = { by: pid, what: 'construct', cardId: card.id, coins: price.coins }
  return finish(s, pid)
}

/** Discard the card in slot i for 2 coins and 1 more for each yellow card. */
export function discardCard(st: DuelState, pid: string, i: number): DuelState | null {
  if (!canMove(st, pid) || !isAccessible(st, i) || !st.structure[i].faceUp) return null
  const s = tidy(st)
  const gain = discardValue(s, pid)
  s.players[pid].coins += gain
  s.discard.push(s.structure[i].cardId)
  takeSlot(s, i)
  s.last = { by: pid, what: 'discard', cardId: st.structure[i].cardId, coins: gain }
  return finish(s, pid)
}

export const discardValue = (st: DuelState, pid: string) => 2 + countColour(st.players[pid], 'yellow')

/** Whether a Wonder of this player's can still be built at all (theirs, not built, not out, fewer than 7 built). */
export function wonderOpen(st: DuelState, pid: string, wonderId: string): boolean {
  const w = st.players[pid]?.wonders.find(x => x.wonderId === wonderId)
  return !!w && !w.builtWith && !w.out && wondersBuilt(st) < MAX_WONDERS
}

/** Build one of your Wonders with the card in slot i (tucked under it). */
export function buildWonder(st: DuelState, pid: string, i: number, wonderId: string, rng: Rng): DuelState | null {
  if (!canMove(st, pid) || !isAccessible(st, i) || !st.structure[i].faceUp || !wonderOpen(st, pid, wonderId)) return null
  const price = wonderPrice(st, pid, wonderId)
  if (price.coins > st.players[pid].coins) return null
  const s = tidy(st)
  const cardId = s.structure[i].cardId
  pay(s, pid, price)
  takeSlot(s, i)
  s.players[pid].wonders.find(w => w.wonderId === wonderId)!.builtWith = cardId
  wonderEffects(s, pid, WONDERS[wonderId], rng)
  // the seventh Wonder: every one still unbuilt is out of the game
  if (wondersBuilt(s) >= MAX_WONDERS) for (const p of Object.values(s.players)) for (const w of p.wonders) if (!w.builtWith) w.out = true
  s.last = { by: pid, what: 'wonder', cardId, wonderId, coins: price.coins }
  return finish(s, pid)
}

/** Pay a price. With Economy, the opponent receives what you paid the bank for trading. */
function pay(s: DuelState, pid: string, price: Price) {
  s.players[pid].coins -= price.coins
  const them = s.players[opponentOf(s, pid)]
  if (price.tradeCoins > 0 && hasToken(them, 'economy')) them.coins += price.tradeCoins
}

/** A built card's effects that happen now (points, production and trading are read from the city when needed). */
function cardEffects(s: DuelState, pid: string, card: Card) {
  const p = s.players[pid]
  for (const e of card.effects) {
    if (e.kind === 'coins') p.coins += e.n
    else if (e.kind === 'coinsPer') p.coins += e.n * (e.per === 'wonder' ? p.wonders.filter(w => w.builtWith).length : countColour(p, e.per))
    else if (e.kind === 'shields') moveMilitary(s, pid, e.n + (card.colour === 'red' && hasToken(p, 'strategy') ? 1 : 0))
    else if (e.kind === 'science') gainedSymbol(s, pid, e.symbol)
    else if (e.kind === 'guild' && e.coins) p.coins += e.coins * guildCount(s, e.per)
  }
}

function wonderEffects(s: DuelState, pid: string, w: Wonder, rng: Rng) {
  const p = s.players[pid]
  const them = s.players[opponentOf(s, pid)]
  for (const e of w.effects) {
    if (e.kind === 'coins') p.coins += e.n
    else if (e.kind === 'opponentLoses') them.coins = Math.max(0, them.coins - e.n)
    else if (e.kind === 'shields') moveMilitary(s, pid, e.n)
    else if (e.kind === 'playAgain') s.again = true
    else if (e.kind === 'destroy') {
      const options = them.city.filter(id => CARDS[id]?.colour === e.colour)
      if (options.length) s.pending = { kind: 'destroy', for: pid, options }
    } else if (e.kind === 'fromDiscard') {
      if (s.discard.length) s.pending = { kind: 'fromDiscard', for: pid, options: [...new Set(s.discard)] }
    } else if (e.kind === 'progressFromBox') {
      const box = s.progressBox ?? []
      if (box.length) s.pending = { kind: 'progressFromBox', for: pid, options: shuffled(box, rng).slice(0, 3) }
    }
  }
  if (hasToken(p, 'theology')) s.again = true
}

/** For a guild: the count in whichever city has the most of what it counts. */
function guildCount(s: DuelState, per: CardColour | 'brownGrey' | 'wonder' | 'coins'): number {
  const count = (p: DuelPlayer) => per === 'wonder' ? p.wonders.filter(w => w.builtWith).length
    : per === 'coins' ? Math.floor(p.coins / 3)
    : per === 'brownGrey' ? countColour(p, 'brown') + countColour(p, 'grey')
    : countColour(p, per)
  return Math.max(...Object.values(s.players).map(count))
}

/** Shields: the pawn steps towards the opponent's capital, taking any military token it reaches. */
function moveMilitary(s: DuelState, pid: string, n: number) {
  const dir = direction(s, pid)
  const them = s.players[opponentOf(s, pid)]
  for (let k = 0; k < n; k++) {
    s.pawn += dir
    for (const t of [...s.militaryTokens]) {
      if ((dir > 0 && t.at > 0 && s.pawn >= t.at) || (dir < 0 && t.at < 0 && s.pawn <= t.at)) {
        them.coins = Math.max(0, them.coins - t.coins)
        s.militaryTokens = s.militaryTokens.filter(x => x !== t)
      }
    }
    if (Math.abs(s.pawn) >= CAPITAL) {
      s.pawn = dir * CAPITAL
      s.winner = { id: pid, by: 'military' }
      return
    }
  }
}

/** A science symbol was gained (the card is already in the city): a pair earns a progress token; six different win. */
function gainedSymbol(s: DuelState, pid: string, symbol: Science) {
  const mine = symbolsOf(s.players[pid])
  if (new Set(mine).size >= 6) { s.winner = { id: pid, by: 'science' }; return }
  if (mine.filter(x => x === symbol).length === 2 && s.progressOnBoard.length) {
    s.pending = { kind: 'progress', for: pid, options: [...s.progressOnBoard] }
  }
}

/** After a move or a choice: a win ends the game; a choice waits; otherwise the turn passes (or an Age ends). */
function finish(s: DuelState, pid: string): DuelState {
  if (s.winner) {
    s.phase = 'ended'
    delete s.pending; delete s.again
    return tidy(s)
  }
  if (s.pending) return tidy(s)
  if (s.structure.every(t => t.taken)) {
    delete s.again   // a Play again on the Age's last card is lost
    if (s.age === 3) return endGame(s)
    // whoever is behind at the front chooses who starts; level, whoever took the last card
    const chooser = s.pawn < 0 ? s.seatOrder[0] : s.pawn > 0 ? s.seatOrder[1] : pid
    s.pending = { kind: 'chooseStarter', for: chooser, options: [...s.seatOrder] }
    s.turn = chooser
    return tidy(s)
  }
  if (s.again) { delete s.again; s.turn = pid } else s.turn = opponentOf(s, pid)
  return tidy(s)
}

// ── choices a move can call for ────────────────────────────────────────────────────────────────────

const choosing = (st: DuelState, pid: string, kinds: string[], option: string) =>
  st.phase === 'playing' && !!st.pending && st.pending.for === pid && kinds.includes(st.pending.kind) && st.pending.options.includes(option)

/** Take a progress token: one from the board (a science pair) or one of three from the box (the Great Library). */
export function chooseProgress(st: DuelState, pid: string, tokenId: string): DuelState | null {
  if (!choosing(st, pid, ['progress', 'progressFromBox'], tokenId)) return null
  const s = tidy(st)
  const fromBox = s.pending!.kind === 'progressFromBox'
  delete s.pending
  const p = s.players[pid]
  p.progress.push(tokenId)
  if (fromBox) s.progressBox = (s.progressBox ?? []).filter(t => t !== tokenId)
  else s.progressOnBoard = s.progressOnBoard.filter(t => t !== tokenId)
  if (tokenId === 'agriculture' || tokenId === 'urbanism') p.coins += 6
  if (tokenId === 'law') gainedSymbol(s, pid, 'law')
  return finish(s, pid)
}

/** The Statue of Zeus, Circus Maximus: one of the opponent's cards of that colour goes to the discard pile. */
export function destroyCard(st: DuelState, pid: string, cardId: string): DuelState | null {
  if (!choosing(st, pid, ['destroy'], cardId)) return null
  const s = tidy(st)
  delete s.pending
  const them = s.players[opponentOf(s, pid)]
  them.city.splice(them.city.indexOf(cardId), 1)
  s.discard.push(cardId)
  return finish(s, pid)
}

/** The Mausoleum: build a card from the discard pile for free. */
export function buildFromDiscard(st: DuelState, pid: string, cardId: string): DuelState | null {
  if (!choosing(st, pid, ['fromDiscard'], cardId)) return null
  const s = tidy(st)
  delete s.pending
  s.discard.splice(s.discard.indexOf(cardId), 1)
  s.players[pid].city.push(cardId)
  cardEffects(s, pid, CARDS[cardId])
  return finish(s, pid)
}

/** Between Ages: the chooser names who starts, and the next Age is dealt. */
export function chooseStarter(st: DuelState, pid: string, starter: string, rng: Rng): DuelState | null {
  if (!choosing(st, pid, ['chooseStarter'], starter)) return null
  const s = tidy(st)
  delete s.pending
  dealAge(s, (s.age + 1) as Age, rng)
  s.turn = starter
  return tidy(s)
}

/** Play again: the same two seats, a new draft (the host's button on the end screen). */
export function playAgain(st: DuelState, rng: Rng): DuelState | null {
  if (st.phase !== 'ended') return null
  const lobby: DuelState = { ...tidy(st), phase: 'lobby' }
  delete lobby.winner; delete lobby.pending; delete lobby.last; delete lobby.again
  delete lobby.draft; delete lobby.wonderPool; delete lobby.progressBox
  return startDuel(lobby, rng)
}

// ── the count ──────────────────────────────────────────────────────────────────────────────────────

export interface DuelScore {
  blue: number; green: number; yellow: number; purple: number
  wonders: number; progress: number; military: number; coins: number
  total: number
}

const pointsOf = (effects: Effect[]) => effects.reduce((n, e) => n + (e.kind === 'points' ? e.n : 0), 0)

export function scoreFor(st: DuelState, pid: string): DuelScore {
  const p = st.players[pid]
  const cards = cardsOf(p)
  const by = (colour: CardColour) => cards.filter(c => c.colour === colour).reduce((n, c) => n + pointsOf(c.effects), 0)
  const purple = cards.filter(c => c.colour === 'purple').reduce((n, c) =>
    n + c.effects.reduce((m, e) => m + (e.kind === 'guild' ? e.points * guildCount(st, e.per) : 0), 0), 0)
  const wonders = builtWonders(p).reduce((n, w) => n + pointsOf(w.effects), 0)
  const progress = (hasToken(p, 'agriculture') ? 4 : 0) + (hasToken(p, 'philosophy') ? 7 : 0) + (hasToken(p, 'mathematics') ? 3 * p.progress.length : 0)
  const ahead = direction(st, pid) * st.pawn
  const military = ahead > 0 ? militaryPoints(Math.min(ahead, CAPITAL - 1)) : 0
  const coins = Math.floor(p.coins / 3)
  const parts = { blue: by('blue'), green: by('green'), yellow: by('yellow'), purple, wonders, progress, military, coins }
  return { ...parts, total: Object.values(parts).reduce((a, b) => a + b, 0) }
}

/** After Age III: the most points; level, the most blue points; still level, shared. */
function endGame(s: DuelState): DuelState {
  const [a, b] = s.seatOrder
  const sa = scoreFor(s, a), sb = scoreFor(s, b)
  if (sa.total !== sb.total) s.winner = { id: sa.total > sb.total ? a : b, by: 'civilian' }
  else if (sa.blue !== sb.blue) s.winner = { id: sa.blue > sb.blue ? a : b, by: 'civilian', tieBreak: true }
  else s.winner = { id: null, by: 'civilian', tieBreak: true }
  s.phase = 'ended'
  delete s.pending
  return tidy(s)
}

// ── views for the components ───────────────────────────────────────────────────────────────────────

/** The structure as `viewer` sees it: face-down cards hide their card, accessible ones carry their price for them. */
export function slotViews(st: DuelState, viewer: string): SlotView[] {
  return st.structure.map((s, index) => {
    const card = CARDS[s.cardId]
    const accessible = isAccessible(st, index)
    const cover = accessible ? revealsIfTaken(st, index) : 0
    return {
      index, faceUp: s.faceUp, taken: s.taken, accessible,
      ...(s.faceUp ? { card } : card?.colour === 'purple' ? { guild: true } : {}),
      ...(accessible && s.faceUp && st.players[viewer] ? { cost: costViewOf(st, viewer, cardPrice(st, viewer, card)) } : {}),
      ...(cover ? { cover } : {}),
    }
  })
}

/** One side's city, summarised for the status plate and the city view. */
export function citySummary(st: DuelState, pid: string, viewer: string): CitySummary {
  const p = st.players[pid]
  const { fixed, choices, trade } = productionOf(p)
  const colours: Partial<Record<CardColour, number>> = {}
  cardsOf(p).forEach(c => { colours[c.colour] = (colours[c.colour] ?? 0) + 1 })
  const shields = cardsOf(p).reduce((n, c) => n + c.effects.reduce((m, e) => m + (e.kind === 'shields' ? e.n : 0), 0), 0)
    + builtWonders(p).reduce((n, w) => n + w.effects.reduce((m, e) => m + (e.kind === 'shields' ? e.n : 0), 0), 0)
  return {
    name: shortName(p.name), you: pid === viewer, connected: p.connected !== false, coins: p.coins,
    produce: fixed, choices, trade, science: symbolsOf(p), shields,
    points: scoreFor(st, pid).total, colours, progress: [...p.progress],
    wonders: p.wonders.map(w => ({ id: w.wonderId, built: !!w.builtWith, ...(w.builtWith ? { builtWith: w.builtWith } : {}), ...(w.out ? { out: true } : {}) })),
  }
}

// ── saving ─────────────────────────────────────────────────────────────────────────────────────────

/** The player fields the game writes; `connected` and `left` belong to presence and are never written here. */
const PLAYER_FIELDS: (keyof DuelPlayer)[] = ['name', 'isHost', 'coins', 'city', 'wonders', 'progress']
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** What changed between two states, as Firebase update paths (whole keys; a key that's gone is written as null). */
export function duelPatch(prev: DuelState, next: DuelState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof DuelState>
  for (const k of keys) {
    if (k === 'players') continue
    if (!same(prev[k], next[k])) patch[k] = next[k] === undefined ? null : next[k]
  }
  for (const id of new Set([...Object.keys(prev.players), ...Object.keys(next.players)])) {
    const a = prev.players[id], b = next.players[id]
    if (!b) { patch[`players/${id}`] = null; continue }
    if (!a) { patch[`players/${id}`] = b; continue }
    for (const f of PLAYER_FIELDS) if (!same(a[f], b[f])) patch[`players/${id}/${f}`] = b[f] === undefined ? null : b[f]
  }
  return patch
}
