// War of Light "az" encoder v6 (docs/az.md, "S4 as built"; v6 adds War of Light Balanced's seat facts): one decision as the net's inputs, from what the deciding
// seat may know and nothing else. A decision point is the room, the seat, what is asked (a turn move, or a part-made
// answer to a prompt) and the legal choices. Out come
//   - globals (G): the game, the turn and its memory, the Super-Villain and his passive's counters, the supply, the
//     seat's own prompt and its continuation, the engine's threads and queues, and every WL_RULES number;
//   - per-seat facts (SEATS × S), the seat itself first, then clockwise;
//   - card tokens: every card the seat can place, as (card, zone, extras), sorted so a hidden order can't show;
//   - options: a kind, up to two cards, the tokens they are (or -1) and K numbers.
// Cards are rows of the card table (cards.ts), described by their data, so a changed card means something at once.
// The log is never read (trimLog.ts cuts it in actors and search worlds). Deterministic, and the same for any order of
// what the seat can't see (encode.test.ts swaps it). Sim and training only: the app never loads az.
import type { DcPending, DcPrompt, DcState } from '../../../types/dc'
import { WL_VP } from '../../../data/dcWolCards'
import { knownTopOf, priceOf, promptOf, scoresOf } from '../core'
import { WL_RULES, wolCallCost, wolDeliriumLess, wolLineUpOpen, wolMillCount, wolSvExtra, wolUndyingLeft } from '../wol'
import { wolAmHealth, wolAmMax, wolMade, wolPassive, wolShareTo, wolStolenFrom } from '../wolPassives'
import type { Ask } from '../ml/encode'
import { wlbUnlockBest } from '../bots/wlb'
import { wlbConstructs, wlbWill } from '../wolb'
import { wlbOn } from '../wolPatch'
import type { Choice, Read } from './brain'
import { CARD_BACK, CARD_COLOUR, CARD_COST, CARD_HASH, CARD_TYPE, COLOURS, HERO_CMD, NCARDS, SV_IDX, TYPES, cardIdx, fnv, isCardId, rulesHash } from './cards'

export const ENCODER_VERSION = 6
/** globals; per-seat facts; option numbers; token extras; zones; option kinds */
export const G = 256
export const SEATS = 5
export const S = 45
export const K = 16
export const E = 13
export const Z = 64
export const NK = 48
export const MAX_TOK = 1024
export const MAX_OPT = 512

// ── The layout ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Named blocks of the globals, in order (docs/az.md lists them). */
export const LAYOUT: { name: string; at: number; n: number }[] = []
const block = (name: string, n: number) => {
  const at = LAYOUT.length ? LAYOUT[LAYOUT.length - 1].at + LAYOUT[LAYOUT.length - 1].n : 0
  LAYOUT.push({ name, at, n })
  return at
}
const B = {
  game: block('game', 20),
  turn: block('turn', 44),
  mem: block('turn.mem', 17),
  sv: block('superVillain', 42),
  supply: block('supply', 7),
  prompt: block('prompt', 56),
  data: block('cont.data', 16),
  threads: block('threads', 25),
  rules: block('rules', 20),
}
if (LAYOUT[LAYOUT.length - 1].at + LAYOUT[LAYOUT.length - 1].n > G) throw new Error('az encode: the globals overflow G')

/** Per-seat facts (S each). */
export const SEAT = {
  present: 0, kicked: 1, isTurn: 2, first: 3, moreTurn: 4, vp: 5, vpDiff: 6, hand: 7, deck: 8, discard: 9, crypt: 10,
  cryptCost: 11, deliriumTypes: 12, pileTypes: 13, deliriumLess: 14, locations: 15, owned: 16, wlVp: 17, trophies: 18,
  beat: 19, passVp: 20, bank: 21, cmdTax: 22, cmdKo: 23, heroDown: 24, cmdInPlay: 25, callCost: 26, damage: 27,
  lastPower: 28, knownTop: 29, svExtra: 30, draftPos: 31, hasHero: 32, waiting: 33, waitingDefend: 34, answered: 35,
  targeted: 36, cmdStolen: 37,
  // v6, War of Light Balanced (0 in War of Light): Will, held Madness, Constructs, the best commander unlock, recalled
  will: 38, heldMad: 39, constructs: 40, unlockBest: 41, recalled: 42,
} as const

/** Zones. Per seat (s = 0 the deciding seat, then clockwise), 9 each at s × 9; then the shared ones. */
export const SEAT_ZONE = { hand: 0, deck: 1, knownTop: 2, discard: 3, crypt: 4, inPlay: 5, trophies: 6, commander: 7, played: 8 } as const
export const ZONE = {
  lineUp: 45, mainDeck: 46, destroyed: 47, svTop: 48, svUnseen: 49, hoard: 50, borrowed: 51, promptCard: 52, promptShow: 53,
  promptOther: 54, queue: 55, bgQueue: 56, othersAsk: 57, answerShown: 58,
} as const

/** Token extras. */
export const X = { evolve: 0, weapon: 1, dark: 2, order: 3, top: 4, inPrompt: 5, picked: 6, gained: 7, mem: 8, from: 9, control: 10, returns: 11, lent: 12 } as const

/** Option kinds. */
export const KIND = {
  play: 0, buyLineUp: 1, buySv: 2, buyKick: 3, buyCryptOwn: 4, buyCryptFoe: 5, riddler: 6, cycle: 7, end: 8, answerMove: 9,
  pick: 10, stop: 11, optCard: 12, optHero: 13, optNumber: 14, optAll: 15, optTrophy: 16, optWeapon: 17, optSeat: 18,
  optOther: 19, // 8 hashed: 19-26
  undying: 27, call: 28, use: 29, pvFeed: 30, pvStrike: 31, pvOther: 32, rise: 33, risePay: 34, dredge: 35,
  abilityOther: 36, // 6 hashed: 36-41
  buyOther: 42,
} as const
/** Option numbers. */
export const NUM = { price: 0, hasPrice: 1, powerAfter: 2, stop: 3, value: 4, index: 5, pick: 6, evolve: 7, weapon: 8, dark: 9, order: 10, owner: 11, pay: 12 } as const

/** The rules' numbers, each over the value it had when v5 was laid out: a rules patch shows as a number away from 1. A
 *  new rule fails the type-check here until it has a scale (and a slot: 20 in all). */
export const RULE_SCALE = {
  koTax: 1, sweep: 2, colourCap: 2, cycleCost: 1, svInGame: 8, svSurcharge: 1, weaponVp: 1, sinestroMax: 3,
  feedPower: 3, plaguePower: 2, tantrumOver: 10, hoardLineUp: 4, hoardTake: 2, amHealthPer: 11, parallaxEvery: 5,
  amAssistVp: 4, graveVp: 1, kronaClock: 24, relicOff: 2,
} satisfies Record<keyof typeof WL_RULES, number>
const RULE_KEYS = Object.keys(RULE_SCALE) as (keyof typeof WL_RULES)[]
if (RULE_KEYS.length > 20) throw new Error('az encode: more rules than slots')

/** What a model is trained against: the encoder, its sizes, the cards and the rules (as they stand when asked). */
export const manifest = () => ({ encoder: ENCODER_VERSION, G, SEATS, S, K, E, Z, NK, cards: NCARDS, cardHash: CARD_HASH, rulesHash: rulesHash() })

/** One decision, encoded. Tokens are sorted; `optTok` points at a token (the first of its lookalikes) or is -1. */
export interface Enc {
  glob: Float32Array
  seat: Float32Array
  nTok: number
  tokCard: Uint16Array
  tokZone: Uint8Array
  tokX: Float32Array
  nOpt: number
  optKind: Uint8Array
  optCard: Uint16Array
  optTok: Int16Array
  optNum: Float32Array
  /** only when this encoding is short: the tokens left out past MAX_TOK, and the choices past MAX_OPT */
  cut?: { tokens: number; options: number }
}

/** Every encoding made in this process, and those cut short at MAX_TOK tokens or MAX_OPT choices (the actor reports
 *  them). */
export const encodeCounts = { encodes: 0, tokenCut: 0, optionCut: 0 }

// ── Scratch, reused by every call ──────────────────────────────────────────────────────────────────────────────────

const tCard = new Uint16Array(MAX_TOK)
const tZone = new Uint8Array(MAX_TOK)
const tX = new Float32Array(MAX_TOK * E)
const tInst: (string | null)[] = new Array(MAX_TOK).fill(null)
const order = new Int32Array(MAX_TOK)
const canonOf = new Int32Array(MAX_TOK) // a token (as emitted) → its sorted index, the first of its lookalikes
const seen = new Uint8Array(NCARDS)
const instTok = new Map<string, number>() // instances the seat can place → their token (as emitted)
const instOwner = new Map<string, number>() // any seat's card → that seat (relative) + 1
const oKind = new Uint8Array(MAX_OPT)
const oCard = new Uint16Array(MAX_OPT * 2)
const oInst: (string | null)[] = new Array(MAX_OPT * 2).fill(null)
const oNum = new Float32Array(MAX_OPT * K)
const oTok = new Int32Array(MAX_OPT * 2)

let nTok = 0
/** tokens left out of this call's encoding */
let tokLost = 0
// what the extras read, set at the start of each call
let cur: DcState
let evolve: Record<string, number> | undefined
let weapons: Set<string> | null
let darkMask = 0
let gained: Set<string> | null
let memInsts: Map<string, number> | null
let promptCards: Set<string> | null
let picked: readonly string[] = []
let lent: Map<string, { from: number; control: number; returns: number }> | null = null

function tok(zone: number, inst: string | null, card: number, visible: boolean): number {
  if (!card) return -1
  if (nTok >= MAX_TOK) { tokLost++; return -1 }
  const t = nTok++
  tCard[t] = card
  tZone[t] = zone
  tInst[t] = inst
  const x = t * E
  tX.fill(0, x, x + E)
  seen[card] = 1
  if (inst) {
    // Evolve counters sit on Black Lantern sides only
    if (evolve && CARD_BACK[card]) { const v = evolve[inst.replace(/#/g, '_')]; if (v) tX[x + X.evolve] = Math.min(5, v) / 5 }
    if (weapons?.has(inst)) tX[x + X.weapon] = 1
    if (darkMask && CARD_COLOUR[card] >= 0 && darkMask & (1 << CARD_COLOUR[card])) tX[x + X.dark] = 1
    if (promptCards?.has(inst)) tX[x + X.inPrompt] = 1
    if (picked.length) { const i = picked.indexOf(inst); if (i >= 0) tX[x + X.picked] = (i + 1) / 5 }
    if (gained?.has(inst)) tX[x + X.gained] = 1
    const m = visible ? memInsts?.get(inst) : undefined
    if (m !== undefined) tX[x + X.mem] = Math.max(1, Math.min(3, m)) / 3
    // a card borrowed for the turn, wherever it is: whose it is, and how it goes back
    const l = lent?.get(inst)
    if (l) { tX[x + X.lent] = 1; tX[x + X.from] = l.from; tX[x + X.control] = l.control; tX[x + X.returns] = l.returns }
    if (visible && !instTok.has(inst)) instTok.set(inst, t)
  }
  return t
}
const put = (zone: number, list: readonly string[] | undefined, visible: boolean, owner = 0) => {
  if (!list) return
  for (const c of list) { if (!c) continue; tok(zone, c, cardIdx(c), visible); if (owner) instOwner.set(c, owner) }
}

function cmpTok(a: number, b: number): number {
  if (tZone[a] !== tZone[b]) return tZone[a] - tZone[b]
  if (tCard[a] !== tCard[b]) return tCard[a] - tCard[b]
  const xa = a * E, xb = b * E
  for (let i = 0; i < E; i++) if (tX[xa + i] !== tX[xb + i]) return tX[xa + i] - tX[xb + i]
  return 0
}

// ── Hashing the engine's open-ended data (a continuation's step data, the queues, the turn's memory) ───────────────

let relOf: (pid: string) => number = () => 0
/** A string as the seat may know it: a seat as its place from the seat, a card it can place as its card id, any other
 *  card as '?' (it is hidden), anything else as it is. */
function known(s0: string): string {
  if (cur.players[s0]) return `s${relOf(s0)}`
  const s = s0.includes('#') ? s0 : memInst(s0) ?? s0
  const h = s.indexOf('#')
  if (h < 0) return s
  if (!instTok.has(s)) return '?'
  // a commander's instance names its seat (`wlcAtom#p2`): by place, as every seat is
  const who = s.slice(h + 1)
  return cur.players[who] ? `${s.slice(0, h)}@s${relOf(who)}` : s.slice(0, h)
}
/** An instance as the turn's memory (and Firebase keys) write it, '#' as '_' (bn.ts memKey): `wlOdym_0` → `wlOdym#0`,
 *  `wlcAtom_p1` → `wlcAtom#p1`. Null when `s` names no card. */
export function memInst(s: string): string | null {
  const u = s.indexOf('_')
  if (u <= 0) return null
  const id = s.slice(0, u)
  return isCardId(id) ? `${id}#${s.slice(u + 1)}` : null
}
let leaves = 0
function hashWalk(v: unknown, path: string, out: Float32Array, at: number, n: number) {
  if (leaves <= 0 || v === null || v === undefined) return
  const emit = (key: string, value: number) => { leaves--; const h = fnv(key); out[at + (h % n)] += (h & 0x80000000 ? -1 : 1) * value }
  if (typeof v === 'string') emit(`${path}=${known(v)}`, 1)
  else if (typeof v === 'number') emit(`${path}#`, Math.max(-3, Math.min(3, v / 5)))
  else if (typeof v === 'boolean') emit(`${path}?`, v ? 1 : -1)
  else if (Array.isArray(v)) { emit(`${path}[]`, v.length / 5); for (let i = 0; i < v.length; i++) hashWalk(v[i], `${path}[${Math.min(i, 7)}]`, out, at, n) }
  else if (typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      // another seat's answers are hidden; log positions and attack ids are bookkeeping
      if (k === 'answers' || k === 'logN' || k === 'atk') continue
      // a key can name a seat or a card too (Firebase keys write '#' as '_')
      hashWalk(x, `${path}.${known(k)}`, out, at, n)
    }
  }
}

// ── The encoder ────────────────────────────────────────────────────────────────────────────────────────────────────

const isMove = (c: Choice): c is Extract<Choice, { kind: string }> => 'kind' in c

/** `pid`'s decision in `st` over `choices`: the choices kept (lookalikes merged, the first of each) and the encoding. */
export function encode(st: DcState, pid: string, ask: Ask, choices: readonly Choice[]): Read<Enc> {
  cur = st
  const n = st.seatOrder.length
  const meAt = st.seatOrder.indexOf(pid)
  relOf = (id: string) => { const i = st.seatOrder.indexOf(id); return i < 0 ? 0 : (i - meAt + n) % n }
  const seatAt = (s: number) => st.seatOrder[(meAt + s) % n]
  const t = st.turn
  const glob = new Float32Array(G)
  const seat = new Float32Array(SEATS * S)

  // what the extras read
  nTok = 0
  tokLost = 0
  seen.fill(0)
  instTok.clear()
  instOwner.clear()
  evolve = st.wlEvolve && Object.keys(st.wlEvolve).length ? st.wlEvolve : undefined
  weapons = st.wlWeapons?.length ? new Set(st.wlWeapons) : null
  darkMask = 0
  for (const c of st.wlDark ?? []) { const i = COLOURS.indexOf(c as never); if (i >= 0) darkMask |= 1 << i }
  gained = t?.gained?.length ? new Set(t.gained) : null
  // the instances the turn's memory names (`u:wlOdym_0`: an ability used), and its counts on them
  memInsts = null
  if (t?.mem) {
    for (const key of Object.keys(t.mem)) {
      for (const part of key.split(/[:|]/)) {
        const inst = part.includes('#') ? part : memInst(part)
        if (inst) (memInsts ??= new Map()).set(inst, (memInsts.get(inst) ?? 0) + (t.mem[key] || 0))
      }
    }
  }
  const found = ask.kind === 'answer' ? promptOf(st, pid) : null
  const pr: DcPrompt | null = ask.kind === 'answer' ? ask.prompt : null
  promptCards = pr?.cards.length ? new Set(pr.cards) : null
  picked = ask.kind === 'answer' ? ask.picked : []
  lent = null
  for (const b of t?.borrowed ?? []) (lent ??= new Map()).set(b.inst, { from: b.owner && st.players[b.owner] ? (relOf(b.owner) + 1) / 5 : 0, control: b.control ? 1 : 0, returns: b.returns ? 1 : 0 })
  for (const w of t?.wlBorrowed ?? []) {
    const [inst, owner] = w.split('|')
    ;(lent ??= new Map()).set(inst, { from: owner && st.players[owner] ? (relOf(owner) + 1) / 5 : 0, control: 0, returns: 1 })
  }
  const myPendings: DcPending[] = [st.pending, st.bg?.pending].filter((q): q is DcPending => !!q && !!q.prompts[pid])

  // ── tokens: each seat's zones
  const draft = st.pending?.cont.card === '_draft' ? st.pending.cont.data : undefined
  for (let s = 0; s < n && s < SEATS; s++) {
    const id = seatAt(s)
    const p = st.players[id]
    if (!p) continue
    const z = s * 9
    const own = s + 1
    if (s === 0) {
      put(z + SEAT_ZONE.hand, p.hand, true, own)
      const top = knownTopOf(st, id)
      for (let i = 0; i < top.length; i++) { const k = tok(z + SEAT_ZONE.knownTop, top[i], cardIdx(top[i]), true); if (k >= 0) tX[k * E + X.order] = (i + 1) / 5; instOwner.set(top[i], own) }
      put(z + SEAT_ZONE.deck, p.deck.slice(top.length), false, own)
    } else {
      put(z + SEAT_ZONE.hand, p.hand, false, own)
      put(z + SEAT_ZONE.hand, p.deck, false, own)
    }
    for (let i = 0; i < p.discard.length; i++) {
      const k = tok(z + SEAT_ZONE.discard, p.discard[i], cardIdx(p.discard[i]), true)
      if (k >= 0 && i === p.discard.length - 1) tX[k * E + X.top] = 1
      instOwner.set(p.discard[i], own)
    }
    put(z + SEAT_ZONE.crypt, p.crypt, true, own)
    put(z + SEAT_ZONE.inPlay, p.locations, true, own)
    put(z + SEAT_ZONE.trophies, p.wlTrophies, true, own)
    const cmd = HERO_CMD.get(p.hero)
    if (cmd) {
      const inst = `${cmd}#${id}`
      const inPlay = p.locations.includes(inst)
      const k = tok(z + SEAT_ZONE.commander, inPlay ? null : inst, cardIdx(cmd), true)
      if (k >= 0 && inPlay) tX[k * E + X.control] = 1
    }
    if (t?.pid === id) put(z + SEAT_ZONE.played, t.played, true, own)
  }
  // shared zones
  const live = st.lineUp.filter(Boolean)
  const age = (st.wlOrder ?? []).filter(c => live.includes(c))
  for (const c of live) { const k = tok(ZONE.lineUp, c, cardIdx(c), true); if (k >= 0) tX[k * E + X.order] = (age.indexOf(c) + 1) / 5 }
  put(ZONE.mainDeck, st.mainDeck, false)
  put(ZONE.destroyed, st.destroyed, true)
  if (st.svFaceUp && st.superVillains[0]) put(ZONE.svTop, [st.superVillains[0]], true)
  const hoard = st.wlHoard ?? []
  for (let i = 0; i < hoard.length; i++) {
    const k = tok(ZONE.hoard, hoard[i], cardIdx(hoard[i]), true)
    const from = st.wlHoardFrom?.[i]
    if (k >= 0 && from && st.players[from]) tX[k * E + X.from] = (relOf(from) + 1) / 5
  }
  // the cards borrowed for the turn (tok marks each of them wherever it is; a Line-Up borrow keeps its slot here)
  for (const b of t?.borrowed ?? []) { const k = tok(ZONE.borrowed, b.inst, cardIdx(b.inst), true); if (k >= 0) tX[k * E + X.order] = (b.slot + 1) / 5 }
  for (const w of t?.wlBorrowed ?? []) { const inst = w.split('|')[0]; tok(ZONE.borrowed, inst, cardIdx(inst), true) }
  // my prompt: who asks, what it shows, and the cards it offers that I couldn't place otherwise (a foe's hand shown)
  if (pr) {
    tok(ZONE.promptCard, null, cardIdx(pr.cardId), false)
    put(ZONE.promptShow, pr.show, true)
    for (const c of pr.cards) if (!instTok.has(c)) { const k = tok(ZONE.promptOther, c, cardIdx(c), true); if (k >= 0) tX[k * E + X.from] = (instOwner.get(c) ?? 0) / 5 }
  }
  for (const h of draft && Array.isArray(draft.pool) ? (draft.pool as string[]) : []) tok(ZONE.promptOther, null, cardIdx(h), false)
  // the queues' cards, and the cards asking other seats
  const opCards = (zone: number, ops: DcState['queue']) => {
    for (const op of ops) {
      const c = op.k === 'play' ? op.inst : op.k === 'attack' ? op.cardId : op.k === 'cont' ? op.cont.card : ''
      if (c && (!c.includes('#') || instTok.has(c))) tok(zone, null, cardIdx(c), false)
    }
  }
  opCards(ZONE.queue, st.queue)
  if (st.bg) opCards(ZONE.bgQueue, st.bg.queue)
  for (const q of [st.pending, st.bg?.pending]) {
    if (!q) continue
    for (const [id, p] of Object.entries(q.prompts)) {
      if (id === pid || !st.players[id]) continue
      const k = tok(ZONE.othersAsk, null, cardIdx(p.cardId), false)
      if (k >= 0) tX[k * E + X.from] = (relOf(id) + 1) / 5
    }
    // what I asked of others, answered: the app shows the asker each answer's card as it comes (DcGameScreen's answer
    // band: "Blocked it with X", "Discarded X"), so it is public to me (and only to me)
    if (q.cont.by !== pid || q.prompts[pid]) continue
    for (const [id, a] of Object.entries(q.answers)) {
      const c = a.cards?.[0]
      if (id === pid || !c || !q.prompts[id] || !st.players[id]) continue
      const k = tok(ZONE.answerShown, c, cardIdx(c), true)
      if (k >= 0) tX[k * E + X.from] = (relOf(id) + 1) / 5
    }
  }
  // the Super-Villains no one has seen: in the stack face down, or not in this game
  let unseen = 0
  for (const sv of SV_IDX) if (!seen[sv]) { tok(ZONE.svUnseen, null, sv, false); unseen++ }

  // sort; each token's canonical index (the first of a run of lookalikes)
  for (let i = 0; i < nTok; i++) order[i] = i
  const sorted = order.subarray(0, nTok).sort(cmpTok)
  for (let j = 0; j < nTok; j++) canonOf[sorted[j]] = j > 0 && cmpTok(sorted[j], sorted[j - 1]) === 0 ? canonOf[sorted[j - 1]] : j

  // ── globals
  const players = n
  let g = B.game
  if (players >= 2 && players <= 5) glob[g + players - 2] = 1
  g += 4
  glob[g++] = (st.turnCount ?? 0) / 50
  glob[g++] = st.phase === 'playing' ? 1 : 0
  glob[g++] = draft ? 1 : 0
  glob[g++] = st.draft ? 1 : 0
  glob[g++] = t?.pid === pid ? 1 : 0
  if (t && st.players[t.pid]) glob[g + relOf(t.pid)] = 1
  g += 5
  glob[g++] = t ? 0 : 1
  glob[g++] = st.wlFinal ? 1 : 0
  const at = (id: string) => st.seatOrder.indexOf(id)
  const seatsLeft = t && st.wlFirst && at(st.wlFirst) >= 0 ? (at(st.wlFirst) - at(t.pid) - 1 + n) % n : 0
  glob[g++] = seatsLeft / 4
  glob[g++] = st.kicked?.length ? st.kicked.length / 4 : 0
  glob[g++] = st.svFaceUp ? 1 : 0

  g = B.turn
  if (t) {
    glob[g++] = t.power / 10
    glob[g++] = (t.spent ?? 0) / 10
    glob[g++] = wolMade(t) / 10
    glob[g++] = (t.wlTithe ?? 0) / 5
    glob[g++] = (t.wlGot ?? 0) / 10
    glob[g++] = t.played.length / 10
    glob[g++] = t.playedIds.length / 10
    glob[g++] = t.playedInsts.length / 10
    glob[g++] = t.borrowed.length / 3
    glob[g++] = (t.wlBorrowed?.length ?? 0) / 3
    for (const ty of t.types) glob[g + TYPES.indexOf(ty)] = 1
    g += TYPES.length
    glob[g++] = t.played23 ? 1 : 0
    glob[g++] = t.gained.length / 5
    glob[g++] = t.villains / 3
    glob[g++] = t.flashUsed ? 1 : 0
    glob[g++] = t.flashOwed ? 1 : 0
    glob[g++] = t.svDiscount / 5
    glob[g++] = t.topDeck / 3
    glob[g++] = t.highTechOwed / 3
    glob[g++] = t.darkKnightOwed / 3
    glob[g++] = t.riddler ? 1 : 0
    glob[g++] = t.lanternDone ? 1 : 0
    glob[g++] = t.cyborgPower ? 1 : 0
    glob[g++] = t.cyborgDraw ? 1 : 0
    glob[g++] = t.defeated ? 1 : 0
    glob[g++] = t.ending ? 1 : 0
    glob[g++] = t.wlLocked ? 1 : 0
    glob[g++] = t.wlRedirect ? 1 : 0
    if (t.wlRedirect && st.players[t.wlRedirect]) glob[g + relOf(t.wlRedirect)] = 1
    g += 5
    glob[g++] = wolMillCount(st) / 5
    const und = wolUndyingLeft(st, t.pid)
    glob[g++] = und === Infinity ? 1 : 0
    glob[g++] = und === Infinity ? 1 : Math.min(und, 5) / 5
  }
  // the turn's memory: counts and once-a-turn uses, by name (a card in a name as its card id)
  g = B.mem
  if (t?.mem) {
    const keys = Object.keys(t.mem)
    glob[g] = keys.length / 10
    for (const key of keys) {
      const norm = key.split(/([:|])/).map(part => (part === ':' || part === '|' ? part : known(part))).join('')
      const h = fnv(`mem:${norm}`)
      glob[g + 1 + (h % 16)] += (h & 0x80000000 ? -1 : 1) * Math.max(-3, Math.min(3, t.mem[key] / 3))
    }
  }

  g = B.sv
  glob[g++] = st.superVillains.length / 8
  glob[g++] = Math.max(0, st.superVillains.length - (st.svFaceUp ? 1 : 0)) / 8
  glob[g++] = unseen / 10
  const top = st.svFaceUp && st.superVillains[0] ? cardIdx(st.superVillains[0]) : 0
  const svAt = top ? SV_IDX.indexOf(top) : -1
  if (svAt >= 0 && svAt < 12) glob[g + svAt] = 1
  g += 12
  const passive = wolPassive(st)
  glob[g++] = passive ? 1 : 0
  const svPrice = priceOf(st, { from: 'superVillain' })
  glob[g++] = svPrice === null ? 0 : svPrice / 20
  glob[g++] = svPrice === null ? 0 : 1
  const vpPrice = priceOf(st, { from: 'kick' })
  glob[g++] = vpPrice === null ? 0 : vpPrice / 5
  glob[g++] = vpPrice === null ? 0 : 1
  glob[g++] = (st.wlClock ?? 0) / WL_RULES.kronaClock
  glob[g++] = (st.wlClock ?? 0) / 24
  glob[g++] = (st.wlFed ?? 0) / 5
  glob[g++] = hoard.length / 10
  const amMax = wolAmMax(st)
  glob[g++] = passive === 'antiMonitor' ? wolAmHealth(st) / amMax : 0
  glob[g++] = amMax / 55
  glob[g++] = Object.values(st.wlDamage ?? {}).reduce((a, b) => a + (b || 0), 0) / 30
  for (let i = 0; i < COLOURS.length; i++) glob[g + i] = darkMask & (1 << i) ? 1 : 0
  g += COLOURS.length
  const share = passive === 'parallax' && t ? wolShareTo(st, t.pid) : undefined
  if (share && st.players[share]) glob[g + relOf(share)] = 1
  g += 5

  g = B.supply
  glob[g++] = st.mainDeck.length / 100
  glob[g++] = st.kicks.length / 10
  glob[g++] = st.weaknesses.length / 10
  glob[g++] = st.destroyed.length / 20
  glob[g++] = live.length / 5
  glob[g++] = st.lineUp.length / 8
  glob[g++] = wolLineUpOpen(st) / 5

  // my prompt
  g = B.prompt
  glob[g + (pr ? (pr.kind === 'defend' ? 1 : pr.kind === 'choose' ? 2 : 3) : 0)] = 1
  g += 4
  glob[g++] = found?.onTrack ? 1 : 0
  if (pr) {
    glob[g++] = pr.min / 5
    glob[g++] = pr.max / 5
    glob[g++] = pr.counts ? 1 : 0
    for (const c of pr.counts ?? []) if (c >= 0 && c < 6) glob[g + c] = 1
    g += 6
    glob[g++] = pr.ordered ? 1 : 0
    glob[g++] = pr.distinct === 'name' ? 1 : 0
    glob[g++] = pr.distinct === 'type' ? 1 : 0
    glob[g++] = picked.length / 5
    glob[g++] = pr.cards.length / 10
    glob[g++] = (pr.show?.length ?? 0) / 5
    glob[g++] = (pr.options?.length ?? 0) / 8
    if (pr.by && st.players[pr.by]) glob[g + relOf(pr.by)] = 1
    else glob[g + 5] = 1
    g += 6
    glob[g++] = cardIdx(pr.cardId) ? 1 : 0
    if (!cardIdx(pr.cardId)) glob[g + (fnv(`ask:${pr.cardId}`) % 8)] = 1
    g += 8
    if (pr.verb) glob[g + (fnv(`verb:${pr.verb}`) % 8)] = 1
    g += 8
    const cont = found?.pending.cont
    if (cont) glob[g + (fnv(`step:${cardIdx(cont.card) ? cont.card.split('#')[0] : cont.card}/${cont.step}`) % 8)] = 1
    g += 8
    const q = found?.pending
    let answered = 0, waiting = 0
    if (q) for (const id of Object.keys(q.prompts)) if (id !== pid) { if (q.answers[id]) answered++; else waiting++ }
    glob[g++] = answered / 4
    glob[g++] = waiting / 4
    glob[g++] = q?.atk !== undefined ? 1 : 0
  }
  // the continuation's step data of the prompts I'm in: hidden cards as '?', seats by place
  g = B.data
  for (const q of myPendings) { leaves = 48; hashWalk({ by: q.cont.by, data: q.cont.data }, `${q.cont.step}`, glob, g, 16) }

  g = B.threads
  glob[g++] = st.pending ? 1 : 0
  glob[g++] = st.bg ? 1 : 0
  glob[g++] = st.bg?.pending ? 1 : 0
  glob[g++] = st.queue.length / 5
  glob[g++] = (st.bg?.queue.length ?? 0) / 5
  const kinds = ['play', 'after', 'cont', 'attack']
  for (const op of st.queue) glob[g + kinds.indexOf(op.k)] += 0.25
  g += 4
  for (const op of st.bg?.queue ?? []) glob[g + kinds.indexOf(op.k)] += 0.25
  g += 4
  leaves = 64
  for (let i = 0; i < st.queue.length; i++) hashWalk(st.queue[i], `q${Math.min(i, 3)}`, glob, g, 12)
  for (let i = 0; i < (st.bg?.queue.length ?? 0); i++) hashWalk(st.bg!.queue[i], `b${Math.min(i, 3)}`, glob, g, 12)
  g += 12

  g = B.rules
  for (let i = 0; i < RULE_KEYS.length; i++) glob[g + i] = WL_RULES[RULE_KEYS[i]] / RULE_SCALE[RULE_KEYS[i]]

  // ── per seat
  const scores = st.phase === 'playing' || st.phase === 'ended' ? scoresOf(st) : []
  const vpOf = (id: string) => scores.find(x => x.pid === id)?.vp ?? 0
  const myVp = vpOf(pid)
  const order0 = draft && Array.isArray(draft.order) ? (draft.order as string[]) : []
  const targeted = new Set<string>()
  for (const ops of [st.queue, st.bg?.queue ?? []]) for (const op of ops) if (op.k === 'attack') for (const x of op.targets) targeted.add(x)
  const balanced = wlbOn(st)
  for (let s = 0; s < n && s < SEATS; s++) {
    const id = seatAt(s)
    const p = st.players[id]
    if (!p) continue
    const o = s * S
    const tp = t ? (at(id) - at(t.pid) + n) % n : 0
    seat[o + SEAT.present] = 1
    seat[o + SEAT.kicked] = st.kicked?.includes(id) ? 1 : 0
    seat[o + SEAT.isTurn] = t?.pid === id ? 1 : 0
    seat[o + SEAT.first] = st.wlFirst === id ? 1 : 0
    seat[o + SEAT.moreTurn] = st.wlFinal && tp >= 1 && tp <= seatsLeft ? 1 : 0
    const vp = vpOf(id)
    seat[o + SEAT.vp] = vp / 20
    seat[o + SEAT.vpDiff] = (vp - myVp) / 10
    seat[o + SEAT.hand] = p.hand.length / 7
    seat[o + SEAT.deck] = p.deck.length / 30
    seat[o + SEAT.discard] = p.discard.length / 20
    seat[o + SEAT.crypt] = (p.crypt?.length ?? 0) / 10
    // Tithe's count (the Crypt's cost), and Delirium's (the types in the pile, and in the pile and Crypt together),
    // as wol.ts counts them (wolTithe, wolPileTypes, wolPileTypeList), from the card table
    let pileMask = 0, cryptMask = 0, cryptCost = 0
    for (const c of p.discard) pileMask |= 1 << CARD_TYPE[cardIdx(c)]
    for (const c of p.crypt ?? []) { const i = cardIdx(c); cryptMask |= 1 << CARD_TYPE[i]; cryptCost += CARD_COST[i] }
    seat[o + SEAT.cryptCost] = cryptCost / 20
    seat[o + SEAT.deliriumTypes] = bits(pileMask | cryptMask) / 8
    seat[o + SEAT.pileTypes] = bits(pileMask) / 8
    seat[o + SEAT.deliriumLess] = wolDeliriumLess(st, id) / 2
    seat[o + SEAT.locations] = p.locations.length / 5
    seat[o + SEAT.owned] = (p.hand.length + p.deck.length + p.discard.length + p.locations.length + (t?.pid === id ? t.played.length : 0)) / 40
    seat[o + SEAT.wlVp] = (p.wlVp?.length ?? 0) / 5
    seat[o + SEAT.trophies] = (p.wlTrophies?.length ?? 0) / 3
    seat[o + SEAT.beat] = (p.wlBeat ?? 0) / 4
    seat[o + SEAT.passVp] = (p.wlPassVp ?? 0) / 5
    seat[o + SEAT.bank] = (p.wlBank ?? 0) / 10
    seat[o + SEAT.cmdTax] = (p.cmdTax ?? 0) / 6
    seat[o + SEAT.cmdKo] = (p.cmdKo ?? 0) / 3
    seat[o + SEAT.heroDown] = p.heroDown ? 1 : 0
    const cmd = HERO_CMD.get(p.hero)
    seat[o + SEAT.cmdInPlay] = cmd && p.locations.includes(`${cmd}#${id}`) ? 1 : 0
    seat[o + SEAT.callCost] = (wolCallCost(st, id) ?? 0) / 10
    seat[o + SEAT.damage] = (st.wlDamage?.[id] ?? 0) / 20
    seat[o + SEAT.lastPower] = (st.wlLastPower?.[id] ?? 0) / 20
    seat[o + SEAT.knownTop] = s === 0 ? knownTopOf(st, id).length / 5 : 0
    seat[o + SEAT.svExtra] = st.phase === 'playing' ? wolSvExtra(st, id).n / 5 : 0
    const dp = order0.indexOf(id)
    seat[o + SEAT.draftPos] = dp >= 0 ? (dp + 1) / 5 : 0
    seat[o + SEAT.hasHero] = p.hero ? 1 : 0
    for (const q of [st.pending, st.bg?.pending]) {
      if (!q) continue
      const ask0 = q.prompts[id]
      if (ask0 && !q.answers[id]) { seat[o + SEAT.waiting] = 1; if (ask0.kind === 'defend') { seat[o + SEAT.waitingDefend] = 1; targeted.add(id) } }
      if (q.answers[id]) seat[o + SEAT.answered] = 1
    }
    seat[o + SEAT.targeted] = targeted.has(id) ? 1 : 0
    seat[o + SEAT.cmdStolen] = wolStolenFrom(st, id) ? 1 : 0
    if (balanced) {
      seat[o + SEAT.will] = wlbWill(st, id) / 10
      seat[o + SEAT.heldMad] = (p.wlbMad?.length ?? 0) / 3
      seat[o + SEAT.constructs] = wlbConstructs(st, id).length / 3
      seat[o + SEAT.unlockBest] = wlbUnlockBest(st, id)
      seat[o + SEAT.recalled] = (p.wlbRecalled ?? 0) > 0 ? 1 : 0
    }
  }

  // ── options
  const power = t?.pid === pid ? t.power : 0
  let nOpt = 0
  const tokOf = (inst: string | null) => { if (!inst) return -1; const k = instTok.get(inst); return k === undefined ? -1 : canonOf[k] }
  const option = (kind: number, c1: string | null, c2: string | null, price: number | null) => {
    const i = nOpt++
    oKind[i] = kind
    oInst[i * 2] = c1
    oInst[i * 2 + 1] = c2
    oCard[i * 2] = c1 ? cardIdx(c1) : 0
    oCard[i * 2 + 1] = c2 ? cardIdx(c2) : 0
    const x = i * K
    oNum.fill(0, x, x + K)
    if (price !== null) { oNum[x + NUM.price] = price / 10; oNum[x + NUM.hasPrice] = 1 }
    oNum[x + NUM.powerAfter] = (power - (price ?? 0)) / 10
    // what sets one copy of a card apart, read from its token
    const k = c1 ? instTok.get(c1) : undefined
    if (k !== undefined) {
      oNum[x + NUM.evolve] = tX[k * E + X.evolve]
      oNum[x + NUM.weapon] = tX[k * E + X.weapon]
      oNum[x + NUM.dark] = tX[k * E + X.dark]
      oNum[x + NUM.order] = tX[k * E + X.order]
    }
    if (c1) oNum[x + NUM.owner] = (instOwner.get(c1) ?? 0) / 5
    return x
  }
  let ci = 0
  for (; ci < choices.length && nOpt < MAX_OPT; ci++) {
    const c = choices[ci]
    if (isMove(c)) {
      switch (c.kind) {
        case 'play': option(KIND.play, c.inst, null, null); break
        case 'buy': {
          const b = c.buy
          const price = priceOf(st, b)
          if (b.from === 'lineUp') option(KIND.buyLineUp, b.inst, null, price)
          else if (b.from === 'superVillain') option(KIND.buySv, st.superVillains[0] ?? null, null, price)
          else if (b.from === 'kick') option(KIND.buyKick, WL_VP.id, null, price)
          else if (b.from === 'crypt') { const x = option(b.owner === pid ? KIND.buyCryptOwn : KIND.buyCryptFoe, b.inst, null, price); oNum[x + NUM.owner] = (relOf(b.owner) + 1) / 5 }
          else option(KIND.buyOther, null, null, price)
          break
        }
        case 'ability': {
          const [head, rest = ''] = splitOnce(c.key, ':')
          const [a, pay] = splitOnce(rest, '|')
          const inst = a && (a.includes('#') || isCardId(a)) ? a : null
          switch (head) {
            case 'undying': option(KIND.undying, inst, null, null); break
            case 'call': option(KIND.call, inst, null, wolCallCost(st, pid)); break
            case 'use': option(KIND.use, inst, null, null); break
            case 'dredge': option(KIND.dredge, inst, null, null); break
            case 'rise': { const x = option(pay ? KIND.risePay : KIND.rise, inst, pay || null, null); if (pay) oNum[x + NUM.pay] = 1; break }
            case 'pv': option(rest === 'feed' ? KIND.pvFeed : rest === 'strike' ? KIND.pvStrike : KIND.pvOther, null, null, null); break
            default: option(KIND.abilityOther + (fnv(`ab:${head}`) % 6), inst, null, null)
          }
          break
        }
        case 'riddler': option(KIND.riddler, null, null, 3); break
        case 'cycle': option(KIND.cycle, null, null, WL_RULES.cycleCost); break
        case 'end': option(KIND.end, null, null, null); break
        case 'answer': option(KIND.answerMove, null, null, null); break
      }
    } else if ('option' in c) {
      const id = c.option
      const num = Number(id)
      if (HERO_CMD.has(id)) option(KIND.optHero, HERO_CMD.get(id)!, null, null)
      else if (isCardId(id) || (id.includes('#') && cardIdx(id))) option(KIND.optCard, id, null, null)
      else if (st.players[id]) { const x = option(KIND.optSeat, null, null, null); oNum[x + NUM.owner] = (relOf(id) + 1) / 5 }
      else if (id !== '' && Number.isFinite(num)) { const x = option(KIND.optNumber, null, null, null); oNum[x + NUM.value] = num / 10 }
      else if (id === 'all') option(KIND.optAll, null, null, null)
      else if (id === 'trophy') option(KIND.optTrophy, null, null, null)
      else if (id === 'weapon') option(KIND.optWeapon, null, null, null)
      else { const x = option(KIND.optOther + (fnv(`op:${id}`) % 8), null, null, null); oNum[x + NUM.index] = (pr?.options?.findIndex(o => o.id === id) ?? 0) / 8 }
    } else if (c.card === null) { const x = option(KIND.stop, null, null, null); oNum[x + NUM.stop] = 1 }
    else { const x = option(KIND.pick, c.card, null, null); oNum[x + NUM.pick] = 1 }
  }

  // merge lookalikes: the same kind, cards, tokens and numbers
  const keep: number[] = []
  for (let i = 0; i < nOpt; i++) {
    oTok[i * 2] = tokOf(oInst[i * 2])
    oTok[i * 2 + 1] = tokOf(oInst[i * 2 + 1])
    let dup = false
    for (let j = 0; j < keep.length && !dup; j++) dup = sameOpt(i, keep[j])
    if (!dup) keep.push(i)
  }

  // ── out: compact copies
  const tokCard = new Uint16Array(nTok), tokZone = new Uint8Array(nTok), tokX = new Float32Array(nTok * E)
  for (let j = 0; j < nTok; j++) {
    const k = sorted[j]
    tokCard[j] = tCard[k]
    tokZone[j] = tZone[k]
    tokX.set(tX.subarray(k * E, k * E + E), j * E)
  }
  const m = keep.length
  const optKind = new Uint8Array(m), optCard = new Uint16Array(m * 2), optTok = new Int16Array(m * 2), optNum = new Float32Array(m * K)
  for (let j = 0; j < m; j++) {
    const i = keep[j]
    optKind[j] = oKind[i]
    optCard[j * 2] = oCard[i * 2]
    optCard[j * 2 + 1] = oCard[i * 2 + 1]
    optTok[j * 2] = oTok[i * 2]
    optTok[j * 2 + 1] = oTok[i * 2 + 1]
    optNum.set(oNum.subarray(i * K, i * K + K), j * K)
  }
  for (let i = 0; i < nTok; i++) tInst[i] = null
  for (let i = 0; i < nOpt * 2; i++) oInst[i] = null
  const enc: Enc = { glob, seat, nTok, tokCard, tokZone, tokX, nOpt: m, optKind, optCard, optTok, optNum }
  const choicesLost = choices.length - ci
  encodeCounts.encodes++
  if (tokLost) encodeCounts.tokenCut++
  if (choicesLost) encodeCounts.optionCut++
  if (tokLost || choicesLost) enc.cut = { tokens: tokLost, options: choicesLost }
  return { keep, enc }
}

/** Two options the net is shown alike: the same kind, cards, tokens and numbers. */
function sameOpt(a: number, b: number): boolean {
  if (oKind[a] !== oKind[b] || oCard[a * 2] !== oCard[b * 2] || oCard[a * 2 + 1] !== oCard[b * 2 + 1] || oTok[a * 2] !== oTok[b * 2] || oTok[a * 2 + 1] !== oTok[b * 2 + 1]) return false
  for (let j = 0; j < K; j++) if (oNum[a * K + j] !== oNum[b * K + j]) return false
  return true
}

const bits = (m: number) => { let n = 0; for (; m; m &= m - 1) n++; return n }

function splitOnce(s: string, sep: string): [string, string] {
  const i = s.indexOf(sep)
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]
}

/** The encoding as one byte string (tests and the manifest's checks: two encodings are the same input to the net). */
export function encBytes(e: Enc): string {
  const parts = [e.glob, e.seat, e.tokCard, e.tokZone, e.tokX, e.optKind, e.optCard, e.optTok, e.optNum]
  let out = `${e.nTok}/${e.nOpt}`
  for (const a of parts) {
    const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
    out += '|'
    for (let i = 0; i < b.length; i++) out += String.fromCharCode(b[i])
  }
  return out
}
