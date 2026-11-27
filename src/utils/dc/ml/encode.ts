// War of Light ML bot (docs/ml.md): one decision as numbers. A context (globals plus the cards of each zone, as a
// multiset by zone) and a list of options, each with a kind, up to two cards and a few numbers. Built from the seat's
// View and public facts (prices) only, never the room's hidden state, so the net can't cheat.
import { PUNCH, VULNERABILITY, WEAKNESS } from '../../../data/dcCards'
import { WL_BACKS, WL_COMMANDERS, WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_VP } from '../../../data/dcWolCards'
import type { DcPrompt } from '../../../types/dc'
import type { View } from '../bots/types'
import { fnv } from './features'

export const G = 96
export const K = 8
export const NK = 32
export const SEATS = 5
/** me: hand, deck (unknown order), deck top I know, discard, crypt, locations, played, my commander;
 *  each foe (4): owned, discard, crypt, locations, commander; shared: Line-Up, next out, Super-Villain, the prompt's card, picked so far */
export const Z = 8 + 4 * 5 + 5
export const ZONE = { hand: 0, deck: 1, deckTop: 2, discard: 3, crypt: 4, locations: 5, played: 6, cmd: 7, foe: 8, lineUp: 28, nextOut: 29, sv: 30, prompt: 31, picked: 32 } as const
const FOE = { owned: 0, discard: 1, crypt: 2, locations: 3, cmd: 4 } as const

/** Every card id a War of Light game can hold, in a fixed order (the index the shards store). 0 is "none". */
export const CARD_IDS: readonly string[] = ['', PUNCH.id, VULNERABILITY.id, WEAKNESS.id, WL_VP.id,
  ...WL_MAIN_DECK.map(c => c.id), ...WL_BACKS.map(c => c.id), ...WL_SUPER_VILLAINS.map(c => c.id), ...WL_COMMANDERS.map(c => c.id)]
const INDEX = new Map(CARD_IDS.map((id, i) => [id, i]))
// a hero (the draft offers them) is its commander's card
for (const h of WL_HEROES) INDEX.set(h.id, INDEX.get(h.cmd)!)
/** A card, or 0 for an id that isn't one (a prompt's '_draft') */
const cardIndexOr0 = (id: string) => INDEX.get(id.includes('#') ? id.slice(0, id.indexOf('#')) : id) ?? 0
export function cardIndex(id: string | null | undefined): number {
  if (!id) return 0
  const i = INDEX.get(id.includes('#') ? id.slice(0, id.indexOf('#')) : id)
  if (i === undefined) throw new Error(`ml: card ${id} is not in CARD_IDS`)
  return i
}
const CMD_OF = new Map(WL_HEROES.map(h => [h.id, h.cmd]))

export const KIND = { play: 0, buyLineUp: 1, buySv: 2, buyKick: 3, buyCryptOwn: 4, buyCryptFoe: 5, ability: 6, riddler: 7, cycle: 8, end: 9, pick: 10, stop: 11, option: 12 } as const
const abilityKind = (prefix: string) => 13 + (fnv(`ab:${prefix}`) % 10)
const optionKind = (id: string) => 23 + (fnv(`op:${id}`) % 9)

export interface Opt { kind: number; c1: number; c2: number; num: Float32Array }
/** The context: globals, and (zone, card index) pairs; options to score. */
export interface Decision { glob: Float32Array; zones: Uint8Array; cards: Uint16Array; options: Opt[] }

/** What the room says that every seat can see, which the View doesn't carry. */
export interface Public { players: number; turnCount: number }

export type Ask = { kind: 'move' } | { kind: 'answer'; prompt: DcPrompt; picked: readonly string[] }

function context(v: View, pub: Public, ask: Ask): { glob: Float32Array; zones: number[]; cards: number[] } {
  const glob = new Float32Array(G)
  const zones: number[] = []
  const cards: number[] = []
  const put = (z: number, list: readonly string[]) => { for (const c of list) { zones.push(z); cards.push(cardIndex(c)) } }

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
  if (pr?.cardId && !cardIndexOr0(pr.cardId)) glob[g + (fnv(pr.cardId) % 8)] = 1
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
  put(ZONE.locations, v.locations)
  put(ZONE.played, v.played)
  const cmd = (hero: string) => { const c = CMD_OF.get(hero); return c ? [c] : [] }
  put(ZONE.cmd, cmd(seats[meAt].hero))
  for (let s = 1; s < seats.length; s++) {
    const p = rel(s)
    const base = ZONE.foe + (s - 1) * 5
    put(base + FOE.owned, p.owned)
    put(base + FOE.discard, p.discard)
    put(base + FOE.crypt, p.crypt)
    put(base + FOE.locations, p.locations)
    put(base + FOE.cmd, cmd(p.hero))
  }
  put(ZONE.lineUp, v.lineUp.filter(Boolean))
  put(ZONE.nextOut, v.nextOut)
  if (v.superVillain) put(ZONE.sv, [v.superVillain])
  if (pr?.cardId) {
    const ci = cardIndexOr0(pr.cardId)
    if (ci) { zones.push(ZONE.prompt); cards.push(ci) }
  }
  if (ask.kind === 'answer') put(ZONE.picked, ask.picked)
  return { glob, zones, cards }
}

export function decision(v: View, pub: Public, ask: Ask, options: Opt[]): Decision {
  const { glob, zones, cards } = context(v, pub, ask)
  // sorted, so the order of a hidden deck can't change a sum's rounding: the same knowledge, the same numbers
  const keys = zones.map((z, i) => z * 65536 + cards[i]).sort((a, b) => a - b)
  return { glob, zones: Uint8Array.from(keys, k => k >>> 16), cards: Uint16Array.from(keys, k => k & 0xffff), options }
}

export function opt(kind: number, c1: string | null, c2: string | null, nums: number[] = []): Opt {
  const num = new Float32Array(K)
  for (let i = 0; i < nums.length && i < K; i++) num[i] = nums[i]
  return { kind, c1: cardIndex(c1), c2: cardIndex(c2), num }
}

/** The card ids an ability key names ('rise:<inst>|<pay>', 'use:<inst>', 'call:<cmd>'...): the first two that are cards. */
function keyCards(key: string): [string | null, string | null] {
  const found: string[] = []
  for (const part of key.split(/[:|]/).slice(1)) {
    const id = part.includes('#') ? part.slice(0, part.indexOf('#')) : part
    if (INDEX.has(id)) found.push(id)
    if (found.length === 2) break
  }
  return [found[0] ?? null, found[1] ?? null]
}

/** A turn move as an option. `price`: what a buy costs now (public), else null. */
export function moveOpt(m: import('../bots/types').Move, v: View, price: number | null): Opt {
  const after = price === null ? v.power : v.power - price
  const n = [price === null ? 0 : price / 10, after / 10]
  switch (m.kind) {
    case 'play': return opt(KIND.play, m.inst, null, n)
    case 'buy': {
      const b = m.buy
      if (b.from === 'lineUp') return opt(KIND.buyLineUp, b.inst ?? null, null, n)
      if (b.from === 'superVillain') return opt(KIND.buySv, v.superVillain, null, n)
      if (b.from === 'kick') return opt(KIND.buyKick, WL_VP.id, null, n)
      if (b.from === 'crypt') return opt(b.owner === v.me ? KIND.buyCryptOwn : KIND.buyCryptFoe, b.inst ?? null, null, n)
      return opt(KIND.buyLineUp, null, null, n)
    }
    case 'ability': { const [a, b] = keyCards(m.key); return opt(abilityKind(m.key.split(':')[0]), a, b, n) }
    case 'riddler': return opt(KIND.riddler, null, null, n)
    case 'cycle': return opt(KIND.cycle, null, null, n)
    case 'end': return opt(KIND.end, null, null, n)
    case 'answer': return opt(KIND.stop, null, null, n)
  }
}

export const pickOpt = (card: string) => opt(KIND.pick, card, null)
export const stopOpt = () => opt(KIND.stop, null, null, [0, 0, 1])
export const optionOpt = (id: string) => opt(optionKind(id), null, null, [0, 0, 0, 1])

/** Two options the net can't tell apart (two copies of a card in hand): only the first is scored. */
export function optKey(o: Opt): string { return `${o.kind}|${o.c1}|${o.c2}|${Array.from(o.num).join(',')}` }
