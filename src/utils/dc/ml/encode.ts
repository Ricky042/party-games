// War of Light ML bot (docs/ml.md): one decision as numbers. A context (globals plus the cards of each zone, as a
// multiset by zone) and a list of options, each with a kind, up to two cards and a few numbers. Built from the seat's
// View and public facts (`Public`: prices, the Super-Villain passives' counters) only, never the room's hidden state,
// so the net can't cheat. A rule that changes what a player should do must show up here, or the net can't learn it.
// The same encoding plays the base set (BotSet 'base') on a card space of its own (cardSpaceFor): a card index means a
// card of the decision's space, and the inputs only War of Light has (the commander, the passives' counters, equal
// turns) read 0 there. The commander zones hold the heroes instead (a pseudo-card 'hero:<id>', features.ts).
import { KICK, MAIN_DECK, PUNCH, SUPER_VILLAINS, VULNERABILITY, WEAKNESS, dcCard } from '../../../data/dcCards'
import { WL_BACKS, WL_COMMANDERS, WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_VP } from '../../../data/dcWolCards'
import { WLB_VILLAINS } from '../../../data/wolbVillains'
import type { DcPrompt } from '../../../types/dc'
import { BASE_HEROES } from '../bots/baseOps'
import type { BotSet, View } from '../bots/types'
import { COLOURS, fnv, suits } from './features'

export const G = 176
export const K = 12
/** Where the inputs added by feature version 4 begin, among the globals and among an option's numbers: a version 3 net
 *  never saw anything there (ml/wolml/surgery.py zeroes those weights). */
export const V3_GLOBALS = 136
export const V3_NUMS = 10
/** Where feature version 5's globals begin (War of Light Balanced's seat facts, 0 elsewhere): a version 4 net has no
 *  columns there (ml/wolml/surgery.py pads them with zeros). */
export const V4_GLOBALS = 144
/** Balanced's facts per seat, from mine on: Will, held Madness, Constructs, the best commander unlock, recalled. */
export const WLB_SEAT = 5
export const NK = 32
export const SEATS = 5
/** me: hand, deck (unknown order), deck top I know, discard, crypt, locations, played, the commander I call;
 *  each foe (4): owned, discard, crypt, locations, commander; shared: Line-Up, next out, Super-Villain, the prompt's card,
 *  picked so far, the cards a foe has played this turn */
export const Z = 8 + 4 * 5 + 6
export const ZONE = { hand: 0, deck: 1, deckTop: 2, discard: 3, crypt: 4, locations: 5, played: 6, cmd: 7, foe: 8, lineUp: 28, nextOut: 29, sv: 30, prompt: 31, picked: 32, theirPlayed: 33 } as const
const FOE = { owned: 0, discard: 1, crypt: 2, locations: 3, cmd: 4 } as const

/** The sets the net plays. */
export type MlSet = 'wol' | 'base'

/** The cards one set's games can hold, in a fixed order (the index the shards and cards.bin use; 0 is "none"), and what
 *  stands for each seat's hero in the commander zones. `tag`: the net's caches keep each space apart by it. */
export interface CardSpace {
  set: MlSet
  tag: number
  ids: readonly string[]
  index: ReadonlyMap<string, number>
  /** a hero id → its card in the commander zones (War of Light: its commander; the base set: 'hero:<id>') */
  cmdOf: ReadonlyMap<string, string>
}

/** Every card id a War of Light game can hold, in a fixed order (the index the shards store). 0 is "none". Emerald Dawn's
 *  eighteen Super-Villains come last (decision 654): appended, so every older index stays, and a net reads them through
 *  their card features like any other card. */
export const CARD_IDS: readonly string[] = ['', PUNCH.id, VULNERABILITY.id, WEAKNESS.id, WL_VP.id,
  ...WL_MAIN_DECK.map(c => c.id), ...WL_BACKS.map(c => c.id), ...WL_SUPER_VILLAINS.map(c => c.id), ...WL_COMMANDERS.map(c => c.id), ...WLB_VILLAINS.map(c => c.id)]
const INDEX = new Map(CARD_IDS.map((id, i) => [id, i]))
// a hero (the draft offers them) is its commander's card
for (const h of WL_HEROES) INDEX.set(h.id, INDEX.get(h.cmd)!)
export const WOL_SPACE: CardSpace = { set: 'wol', tag: 0, ids: CARD_IDS, index: INDEX, cmdOf: new Map(WL_HEROES.map(h => [h.id, h.cmd])) }

/** The base set's cards: the stacks, the main deck, the Super-Villains, then the heroes as pseudo-cards. */
export const BASE_CARD_IDS: readonly string[] = ['', PUNCH.id, VULNERABILITY.id, WEAKNESS.id, KICK.id,
  ...MAIN_DECK.map(c => c.id), ...SUPER_VILLAINS.map(c => c.id), ...BASE_HEROES.map(h => `hero:${h}`)]
export const BASE_SPACE: CardSpace = {
  set: 'base', tag: 1, ids: BASE_CARD_IDS, index: new Map(BASE_CARD_IDS.map((id, i) => [id, i])), cmdOf: new Map(BASE_HEROES.map(h => [h, `hero:${h}`])),
}
export const CARD_SPACES: readonly CardSpace[] = [WOL_SPACE, BASE_SPACE]

/** The card space of a set the net plays. */
export function cardSpaceFor(set: BotSet): CardSpace {
  if (set === 'wol') return WOL_SPACE
  if (set === 'base') return BASE_SPACE
  throw new Error(`ml: the net plays War of Light and the base set, not ${set}`)
}
const spaceOf = (v: View) => cardSpaceFor(v.set)

const baseOf = (id: string) => (id.includes('#') ? id.slice(0, id.indexOf('#')) : id)
/** A card, or 0 for an id that isn't one (a prompt's '_draft') */
const cardIndexOr0 = (id: string, space: CardSpace = WOL_SPACE) => space.index.get(baseOf(id)) ?? 0
export function cardIndex(id: string | null | undefined, space: CardSpace = WOL_SPACE): number {
  if (!id) return 0
  const i = space.index.get(baseOf(id))
  if (i === undefined) throw new Error(`ml: card ${id} is not in the ${space.set} card space`)
  return i
}

export const KIND = { play: 0, buyLineUp: 1, buySv: 2, buyKick: 3, buyCryptOwn: 4, buyCryptFoe: 5, ability: 6, riddler: 7, cycle: 8, end: 9, pick: 10, stop: 11, option: 12 } as const
const abilityKind = (prefix: string) => 13 + (fnv(`ab:${prefix}`) % 10)
/** War of Light's option ids, each its own kind, so no two choices of one prompt look alike (trophy and weapon once
 *  shared a hashed bucket, and the net could only ever take the first). A number is `NUMBER` with its value; an id that
 *  is a card or a hero is that card; any other is hashed. */
const OPTION_KINDS: Record<string, number> = { trophy: 23, weapon: 24, all: 25 }
const NUMBER = 26
const otherKind = (id: string) => 27 + (fnv(`op:${id}`) % 5)

export interface Opt { kind: number; c1: number; c2: number; num: Float32Array }
/** The context: globals, and (zone, card index) pairs; options to score. `space`: what the card indices are cards of
 *  (none: War of Light's). */
export interface Decision { glob: Float32Array; zones: Uint8Array; cards: Uint16Array; options: Opt[]; space?: CardSpace }

/** What the room says that every seat can see, which the View doesn't carry (netBot.ts publicOf). */
export interface Public {
  players: number
  turnCount: number
  turnPid: string | null
  /** the Power the turn's player has made this turn (left and spent), and the cards they have played */
  made: number
  played: readonly string[]
  /** what the top Super-Villain costs now, affordable or not */
  svPrice: number | null
  /** the turn's counts that cards read: cards discarded from hand, cards played from the discard pile */
  discarded: number
  pilePlays: number
  /** the passives: Krona's clock and lock, Relic's dark colours, where a possessed card's Power goes, the cards fed to
   *  the Butcher, Agent Orange's hoard (how many), The Anti-Monitor's health */
  clock: number
  locked: boolean
  dark: readonly string[]
  redirect: string | null
  fed: number
  hoard: number
  amHealth: number
  /** Evolve counters, by instance with # written _ */
  evolve: Readonly<Record<string, number>>
  seats: Readonly<Record<string, { damage: number; lastPower: number; bank: number; tax: number; beaten: number }>>
  /** the commander this seat calls (Volthoom: the left seat's), and what calling it costs now */
  commander: string | null
  callCost: number | null
  /** equal turns: the last round has started; this seat still gets a turn after the one being played; and how many
   *  seats do (whether or not the last round has started) */
  final: boolean
  moreTurn: boolean
  seatsLeft: number
  /** the base set: the seats whose hero is face down (Captain Cold), not shown in the commander zones */
  down?: readonly string[]
  /** War of Light Balanced only: each seat's Will, held Madness, Constructs in play, best commander unlock (0..1, 1 once
   *  called) and whether it has recalled this turn; and what each commander this seat could call costs it, by card id */
  wlb?: Readonly<Record<string, { will: number; mad: number; constructs: number; unlock: number; recalled: boolean }>>
  callCosts?: Readonly<Record<string, number>>
}

export type Ask = { kind: 'move' } | { kind: 'answer'; prompt: DcPrompt; picked: readonly string[] }

/** The share of the cards I own, starters and commanders aside, that suit the commander I call. */
function deckFit(v: View, pub: Public): number {
  if (!pub.commander) return 0
  const space = spaceOf(v)
  let n = 0
  let fit = 0
  for (const c of v.owned) {
    const id = space.ids[cardIndex(c, space)]
    if (id.startsWith('wlc') || dcCard(id).type === 'starter') continue
    n += 1
    fit += suits(id, pub.commander)
  }
  return n ? fit / n : 0
}

/** The passives' counters and the turn's, from `g` on; returns where they end. */
function table(glob: Float32Array, g: number, v: View, pub: Public): number {
  glob[g++] = pub.made / 10
  glob[g++] = (pub.svPrice ?? 0) / 20
  glob[g++] = pub.callCost === null ? 0 : pub.callCost / 10
  glob[g++] = pub.discarded / 5
  glob[g++] = pub.pilePlays / 5
  glob[g++] = pub.clock / 10
  glob[g++] = pub.locked ? 1 : 0
  for (const c of COLOURS) glob[g++] = pub.dark.includes(c) ? 1 : 0
  glob[g++] = pub.redirect ? 1 : 0
  glob[g++] = pub.redirect === v.me ? 1 : 0
  glob[g++] = pub.fed / 5
  glob[g++] = pub.hoard / 20
  glob[g++] = pub.amHealth / 30
  glob[g++] = v.owned.reduce((n, c) => n + (pub.evolve[c.replace(/#/g, '_')] ?? 0), 0) / 10
  const meAt = v.players.findIndex(p => p.pid === v.me)
  for (let s = 0; s < SEATS; s++) {
    const pid = s < v.players.length ? v.players[(meAt + s) % v.players.length].pid : null
    const x = pid ? pub.seats[pid] : null
    glob[g++] = pid && pid === pub.turnPid ? 1 : 0
    glob[g++] = x ? x.damage / 20 : 0
    glob[g++] = x ? x.lastPower / 20 : 0
    glob[g++] = x ? x.bank / 10 : 0
    glob[g++] = x ? x.tax / 6 : 0
    glob[g++] = x ? x.beaten / 4 : 0
  }
  return g
}

function context(v: View, pub: Public, ask: Ask): { glob: Float32Array; zones: number[]; cards: number[] } {
  const glob = new Float32Array(G)
  const zones: number[] = []
  const cards: number[] = []
  const space = spaceOf(v)
  const put = (z: number, list: readonly string[]) => { for (const c of list) { zones.push(z); cards.push(cardIndex(c, space)) } }

  const seats = v.players
  const meAt = seats.findIndex(p => p.pid === v.me)
  const rel = (i: number) => seats[(meAt + i) % seats.length]
  const myVp = seats[meAt].vp
  let g = 0
  for (let n = 2; n <= 5; n++) glob[g++] = pub.players === n ? 1 : 0
  glob[g++] = pub.turnCount / 50
  glob[g++] = v.myTurn ? 1 : 0
  glob[g++] = v.power / 10
  glob[g++] = v.mill / 5
  glob[g++] = v.superVillainsLeft / 8
  glob[g++] = v.mainDeckSize / 100
  glob[g++] = v.kicksLeft / 10
  glob[g++] = v.myDeckSize / 30
  glob[g++] = v.hand.length / 7
  glob[g++] = v.deckTop.length / 5
  for (let s = 0; s < SEATS; s++) {
    const p = s < seats.length ? rel(s) : null
    glob[g++] = p ? 1 : 0
    glob[g++] = p ? p.vp / 20 : 0
    glob[g++] = p ? (p.vp - myVp) / 10 : 0
    glob[g++] = p ? p.handSize / 7 : 0
    glob[g++] = p ? p.deckSize / 30 : 0
    glob[g++] = p ? p.owned.length / 40 : 0
    glob[g++] = p ? p.crypt.length / 10 : 0
    glob[g++] = p ? p.discard.length / 20 : 0
  }
  const pr = ask.kind === 'answer' ? ask.prompt : null
  glob[g + (pr ? (pr.kind === 'choose' ? 1 : pr.kind === 'option' ? 2 : 3) : 0)] = 1
  g += 4
  glob[g++] = pr ? pr.min / 5 : 0
  glob[g++] = pr ? pr.max / 5 : 0
  glob[g++] = ask.kind === 'answer' ? ask.picked.length / 5 : 0
  glob[g++] = pr && pr.by === v.me ? 1 : 0
  glob[g++] = pr?.ordered ? 1 : 0
  glob[g++] = pr?.distinct ? 1 : 0
  if (pr?.verb) glob[g + (fnv(pr.verb) % 8)] = 1
  g += 8
  // a prompt that isn't about a card ('_draft'): its name
  if (pr?.cardId && !cardIndexOr0(pr.cardId, space)) glob[g + (fnv(pr.cardId) % 8)] = 1
  g += 8
  glob[g++] = seats.every(p => p.vp <= myVp) ? 1 : 0
  glob[g++] = v.lineUp.filter(Boolean).length / 5

  // my zones: the deck is what I own less what I can see elsewhere (and less the top I know)
  const seen = new Set([...v.hand, ...v.discard, ...v.locations, ...v.played, ...v.deckTop])
  put(ZONE.hand, v.hand)
  put(ZONE.deck, v.owned.filter(c => !seen.has(c)))
  put(ZONE.deckTop, v.deckTop)
  put(ZONE.discard, v.discard)
  put(ZONE.crypt, v.crypt)
  put(ZONE.locations, v.trophies?.length ? [...v.locations, ...v.trophies] : v.locations)
  put(ZONE.played, v.played)
  // War of Light: the commander I call and each foe's; the base set: each seat's hero while it is face up
  const cmd = (p: { pid: string; hero: string }) => { const c = space.cmdOf.get(p.hero); return c && !pub.down?.includes(p.pid) ? [c] : [] }
  put(ZONE.cmd, space.set === 'wol' ? (pub.commander ? [pub.commander] : []) : cmd(rel(0)))
  for (let s = 1; s < seats.length; s++) {
    const p = rel(s)
    const base = ZONE.foe + (s - 1) * 5
    put(base + FOE.owned, p.owned)
    put(base + FOE.discard, p.discard)
    put(base + FOE.crypt, p.crypt)
    put(base + FOE.locations, p.trophies?.length ? [...p.locations, ...p.trophies] : p.locations)
    put(base + FOE.cmd, cmd(p))
  }
  put(ZONE.lineUp, v.lineUp.filter(Boolean))
  put(ZONE.nextOut, v.nextOut)
  if (v.superVillain) put(ZONE.sv, [v.superVillain])
  if (pr?.cardId) {
    const ci = cardIndexOr0(pr.cardId, space)
    if (ci) { zones.push(ZONE.prompt); cards.push(ci) }
  }
  if (ask.kind === 'answer') put(ZONE.picked, ask.picked)
  if (pub.turnPid && pub.turnPid !== v.me) put(ZONE.theirPlayed, pub.played)

  g = table(glob, g + 2, v, pub)
  // feature version 4, from V3_GLOBALS on
  glob[g++] = pub.final ? 1 : 0
  glob[g++] = pub.moreTurn ? 1 : 0
  glob[g++] = deckFit(v, pub)
  glob[g++] = pub.seatsLeft / 4
  // feature version 5, from V4_GLOBALS on: War of Light Balanced's seat facts, from mine on (0 in War of Light)
  g = V4_GLOBALS
  for (let s = 0; s < SEATS; s++, g += WLB_SEAT) {
    const x = pub.wlb && s < seats.length ? pub.wlb[rel(s).pid] : undefined
    if (!x) continue
    glob[g] = x.will / 10
    glob[g + 1] = x.mad / 3
    glob[g + 2] = x.constructs / 3
    glob[g + 3] = x.unlock
    glob[g + 4] = x.recalled ? 1 : 0
  }
  if (g > G) throw new Error(`ml: ${g} globals, room for ${G}`)
  return { glob, zones, cards }
}

export function decision(v: View, pub: Public, ask: Ask, options: Opt[]): Decision {
  const { glob, zones, cards } = context(v, pub, ask)
  // sorted, so the order of a hidden deck can't change a sum's rounding: the same knowledge, the same numbers
  const keys = zones.map((z, i) => z * 65536 + cards[i]).sort((a, b) => a - b)
  const space = spaceOf(v)
  return { glob, zones: Uint8Array.from(keys, k => k >>> 16), cards: Uint16Array.from(keys, k => k & 0xffff), options, ...(space === WOL_SPACE ? {} : { space }) }
}

export function opt(kind: number, c1: string | null, c2: string | null, nums: number[] = [], space: CardSpace = WOL_SPACE): Opt {
  const num = new Float32Array(K)
  for (let i = 0; i < nums.length && i < K; i++) num[i] = nums[i]
  return { kind, c1: cardIndex(c1, space), c2: cardIndex(c2, space), num }
}

/** The card ids an ability key names ('rise:<inst>|<pay>', 'use:<inst>', 'call:<cmd>'...): the first two that are cards. */
function keyCards(key: string, space: CardSpace): [string | null, string | null] {
  const found: string[] = []
  for (const part of key.split(/[:|]/).slice(1)) {
    if (space.index.has(part.split('#')[0])) found.push(part)
    if (found.length === 2) break
  }
  return [found[0] ?? null, found[1] ?? null]
}

/** How many seats after mine `pid` sits (0: me). */
function seatsAfter(v: View, pid: string): number {
  const at = (p: string) => v.players.findIndex(x => x.pid === p)
  return (at(pid) - at(v.me) + v.players.length) % v.players.length
}
function commanderAt(v: View, after: number): string | null {
  const me = v.players.findIndex(x => x.pid === v.me)
  return spaceOf(v).cmdOf.get(v.players[(me + after) % v.players.length].hero) ?? null
}

/** Where a card to pick lies, as the seat can tell: `after`, whose it is (seats after mine; 0: mine, or nobody's), and
 *  three numbers: discard pile 1 or Line-Up -1; Crypt 1 or in play -1; hand 1 or top of the deck -1. All 0: elsewhere. */
function placeOf(v: View, card: string): { after: number; at: number[] } {
  const has = (list: readonly string[]) => list.includes(card)
  const mine = (...at: number[]) => ({ after: 0, at })
  if (has(v.hand)) return mine(0, 0, 1)
  if (has(v.deckTop)) return mine(0, 0, -1)
  if (has(v.discard)) return mine(1, 0, 0)
  if (has(v.crypt)) return mine(0, 1, 0)
  if (has(v.locations) || has(v.played)) return mine(0, -1, 0)
  if (has(v.lineUp)) return mine(-1, 0, 0)
  const foes = v.players.filter(p => p.pid !== v.me)
  for (const p of foes) {
    const after = seatsAfter(v, p.pid)
    if (has(p.discard)) return { after, at: [1, 0, 0] }
    if (has(p.crypt)) return { after, at: [0, 1, 0] }
    if (has(p.locations)) return { after, at: [0, -1, 0] }
  }
  // a foe's card shown from their hand or deck: whose it is, is public
  for (const p of foes) if (has(p.owned)) return { after: seatsAfter(v, p.pid), at: [0, 0, 0] }
  return mine(0, 0, 0)
}

/** What sets one copy of a card apart from another: its Evolve counters, and whether Relic has turned its colour dark. */
function marked(o: Opt, card: string | null | undefined, pub: Public, space: CardSpace): Opt {
  if (!card || !cardIndexOr0(card, space)) return o
  o.num[8] = (pub.evolve[card.replace(/#/g, '_')] ?? 0) / 5
  const colour = pub.dark.length ? dcCard(card.split('#')[0]).wl?.colour : undefined
  o.num[9] = colour && pub.dark.includes(colour) ? 1 : 0
  return o
}

/** Whether the option's card suits the commander this seat calls. */
function suited(o: Opt, card: string | null | undefined, pub: Public, space: CardSpace): Opt {
  const i = card ? cardIndexOr0(card, space) : 0
  if (i && pub.commander) o.num[V3_NUMS] = suits(space.ids[i], pub.commander)
  return o
}

/** A turn move as an option. `price`: what a buy costs now (public), else null. */
export function moveOpt(m: import('../bots/types').Move, v: View, pub: Public, price: number | null): Opt {
  // Balanced: any unlocked commander can be called, each at its own price
  if (m.kind === 'ability' && m.key.startsWith('call:')) price = pub.callCosts?.[m.key.slice(5).split('#')[0]] ?? pub.callCost
  const after = price === null ? v.power : v.power - price
  const n = [price === null ? 0 : price / 10, after / 10]
  const space = spaceOf(v)
  const op = (kind: number, c1: string | null, c2: string | null, nums: number[]) => opt(kind, c1, c2, nums, space)
  const card = (o: Opt, c: string | null | undefined) => suited(marked(o, c, pub, space), c, pub, space)
  switch (m.kind) {
    case 'play': return card(op(KIND.play, m.inst, null, n), m.inst)
    case 'buy': {
      const b = m.buy
      if (b.from === 'lineUp') return card(op(KIND.buyLineUp, b.inst ?? null, null, n), b.inst)
      if (b.from === 'superVillain') return suited(op(KIND.buySv, v.superVillain, null, n), v.superVillain, pub, space)
      // War of Light's stack is its Victory Points, the base set's the Kicks
      if (b.from === 'kick') { const k = space.set === 'wol' ? WL_VP.id : KICK.id; return suited(op(KIND.buyKick, k, null, n), k, pub, space) }
      if (b.from === 'crypt') {
        if (b.owner === v.me) return card(op(KIND.buyCryptOwn, b.inst ?? null, null, n), b.inst)
        const after = seatsAfter(v, b.owner)
        return card(op(KIND.buyCryptFoe, b.inst ?? null, commanderAt(v, after), [...n, 0, 0, 0, 0, 0, after / 4]), b.inst)
      }
      return op(KIND.buyLineUp, null, null, n)
    }
    case 'ability': { const [a, b] = keyCards(m.key, space); return marked(op(abilityKind(m.key.split(':')[0]), a, b, n), a, pub, space) }
    case 'riddler': return op(KIND.riddler, null, null, n)
    case 'cycle': return op(KIND.cycle, null, null, n)
    case 'end': return op(KIND.end, null, null, n)
    case 'answer': return op(KIND.stop, null, null, n)
  }
}

/** A card to pick, with where it lies and, for a foe's, their commander: two copies in two places are two choices. */
export function pickOpt(card: string, v: View, pub: Public): Opt {
  const { after, at } = placeOf(v, card)
  const space = spaceOf(v)
  return suited(marked(opt(KIND.pick, card, after ? commanderAt(v, after) : null, [0, 0, 0, 0, ...at, after / 4], space), card, pub, space), card, pub, space)
}
export const stopOpt = () => opt(KIND.stop, null, null, [0, 0, 1])
export function optionOpt(id: string, space: CardSpace = WOL_SPACE): Opt {
  if (cardIndexOr0(id, space)) return opt(KIND.option, id, null, [0, 0, 0, 1], space)
  const n = Number(id)
  if (Number.isFinite(n)) return opt(NUMBER, null, null, [n / 10, 0, 0, 1])
  return opt(OPTION_KINDS[id] ?? otherKind(id), null, null, [0, 0, 0, 1])
}

/** Two options the net can't tell apart (two copies of a card in hand): only the first is scored. */
export function optKey(o: Opt): string { return `${o.kind}|${o.c1}|${o.c2}|${Array.from(o.num).join(',')}` }
