// Last Light's interpreter: War of Light's card ops (src/data/dcWolCards.ts) run on one player at a time. Never the
// War of Light engine (utils/dc/wol.ts): that one has one turn at a time and foes as seats; here everyone plays at once
// and the foe is a card. Everything here changes the one player it is given (a copy) and nothing else, so each phone
// writes only its own player.
//
// The ops still to run sit on the player's stack as paths into card data (types/lastLight.ts LlFrame). When an op needs
// a choice, `ask` is set and the stack waits; `answer` makes the choice and runs on.
import { dcCard, PUNCH, VULNERABILITY } from '../../data/dcCards'
import type { WlColour, WlCond, WlCount, WlInfo, WlOp, WlWhen } from '../../data/dcWolCards'
import type { DcCard, DcCardType } from '../../types/dc'
import type { LlAsk, LlFrame, LlPlayer, LlTally } from '../../types/lastLight'

export interface LlEnv {
  /** Relic: the colours that are dark this round */
  dark: readonly WlColour[]
}

export const baseId = (inst: string) => { const i = inst.indexOf('#'); return i < 0 ? inst : inst.slice(0, i) }
export const cardOf = (inst: string): DcCard => dcCard(baseId(inst))
const info = (inst: string): WlInfo | undefined => cardOf(inst).wl
export const colourOf = (inst: string): WlColour | undefined => info(inst)?.colour
export const isDark = (env: LlEnv, inst: string) => { const c = colourOf(inst); return !!c && env.dark.includes(c) }
export const isWeakness = (inst: string) => cardOf(inst).type === 'weakness'
export const STARTER_IDS = [PUNCH.id, VULNERABILITY.id]

// ── Randomness: each player shuffles with their own seed, so a move is the same on every phone ──
export function nextRand(seed: number): [number, number] {
  let t = (seed + 0x6d2b79f5) | 0
  const s = t
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s]
}
export function shuffleWith<T>(arr: T[], seed: number): [T[], number] {
  const a = [...arr]
  let s = seed
  for (let i = a.length - 1; i > 0; i--) {
    const [r, n] = nextRand(s); s = n
    const j = Math.floor(r * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return [a, s]
}

export const emptyTally = (): LlTally => ({ played: 0, ids: [], colours: {}, seen: {}, power: 0, madness: 0, undying: 0, devour: 0, resurrect: 0, attacks: 0, destroyed: 0, mill: 0, raid: 0 })

const mem = (p: LlPlayer, k: string) => p.mem[k] ?? 0
const bump = (p: LlPlayer, k: string, n = 1) => { p.mem[k] = mem(p, k) + n }

// ── Counts the cards read ──
/** Mill's count this round: cards that went from your deck or your hand into your discard pile. */
export const millCount = (p: LlPlayer) => mem(p, 'milled') + mem(p, 'discHand')
/** Delirium's count: the card types in your discard pile and Crypt together. */
export const deliriumCount = (p: LlPlayer) => new Set([...p.discard, ...p.crypt].map(x => cardOf(x).type)).size
/** Tithe's count: what the cards in your Crypt cost in total. */
export const titheCount = (p: LlPlayer) => p.crypt.reduce((n, c) => n + cardOf(c).cost, 0)
const pileTypes = (p: LlPlayer) => new Set(p.discard.map(x => cardOf(x).type)).size
const playedTypes = (p: LlPlayer) => new Set(p.tally.ids.map(id => dcCard(id).type)).size
const KEYWORD_CONDS = ['mill', 'delirium', 'tithe', 'evolved'] as const

function count(p: LlPlayer, c: WlCount, f: LlFrame | undefined): number {
  switch (c.of) {
    case 'pileType': return p.discard.filter(x => cardOf(x).type === c.type).length
    case 'pileTypes': return pileTypes(p)
    case 'pileCryptTypes': return deliriumCount(p)
    case 'crypt': return p.crypt.length
    case 'mem': return mem(p, c.key)
    case 'last': return f?.last ?? 0
    case 'lastCost': return f?.lastCost ?? 0
    case 'playedTypes': return playedTypes(p)
    case 'mill': return millCount(p)
    case 'pileUndying': return p.discard.filter(x => !!info(x)?.undying).length
    default: return 0
  }
}

export function holds(p: LlPlayer, env: LlEnv, src: string, c: WlCond): boolean {
  // Relic: a dark colour's keyword conditions never hold
  if (KEYWORD_CONDS.some(k => k in c) && isDark(env, src)) return false
  if ('mill' in c) return millCount(p) >= c.mill
  if ('delirium' in c) return deliriumCount(p) >= c.delirium
  if ('mem' in c) return mem(p, c.mem) >= (c.min ?? 1)
  if ('handEmpty' in c) return !p.hand.length
  if ('played' in c) {
    const ids = [...p.tally.ids]
    const i = ids.lastIndexOf(baseId(src))
    if (i >= 0) ids.splice(i, 1)
    return ids.filter(id => dcCard(id).type === c.played).length >= (c.min ?? 1)
  }
  if ('playedTypes' in c) return playedTypes(p) >= c.playedTypes
  if ('cryptMin' in c) return p.crypt.length >= c.cryptMin
  if ('tithe' in c) return titheCount(p) >= c.tithe
  return false
}

// ── Where a frame's ops are ──
/** The ops a path names in a card's War of Light data: `fx`, `madness`, `defend`, `fx/2/then`, `use`, `on/0`. */
export function opsAt(src: string, path: string): WlOp[] {
  let x: unknown = info(src)
  for (const seg of path.split('/')) {
    if (x == null) return []
    x = Array.isArray(x) ? x[Number(seg)] : (x as Record<string, unknown>)[seg]
  }
  if (x && !Array.isArray(x) && typeof x === 'object' && Array.isArray((x as { ops?: unknown }).ops)) x = (x as { ops: unknown }).ops
  return Array.isArray(x) ? x as WlOp[] : []
}
const push = (p: LlPlayer, src: string, path: string, from?: LlFrame) => {
  if (!opsAt(src, path).length) return
  // a then/else frame carries what its op did ("+1 Power for each card discarded"), as War of Light passes it on
  const fr: LlFrame = { src, path, i: 0 }
  if (from?.last !== undefined) fr.last = from.last
  if (from?.lastCost !== undefined) fr.lastCost = from.lastCost
  p.stack.push(fr)
}

// ── Moving cards ──
const take1 = (arr: string[], inst: string) => { const i = arr.indexOf(inst); if (i >= 0) arr.splice(i, 1); return i >= 0 }

/** Draw one card: the deck empty, the discard pile is shuffled into it first. False when there is nothing to draw. */
export function drawOne(p: LlPlayer): boolean {
  if (!p.deck.length) {
    if (!p.discard.length) return false
    const [d, s] = shuffleWith(p.discard, p.seed)
    p.deck = d; p.seed = s; p.discard = []
  }
  p.hand.push(p.deck.shift()!)
  return true
}
export function draw(p: LlPlayer, n: number) { for (let i = 0; i < n; i++) if (!drawOne(p)) break }

/** A commander's passives: its `on` triggers for this event, within their limits each round. */
function fire(p: LlPlayer, when: WlWhen) {
  if (!p.cmdCalled || !p.commander) return
  const on = info(p.commander)?.on ?? []
  on.forEach((t, i) => {
    if (t.when !== when) return
    const key = `t:${t.key ?? i}`
    if (mem(p, key) >= (t.limit ?? 1)) return
    bump(p, key)
    push(p, p.commander, `on/${i}`)
  })
}

/** Madness: a card with it went from your hand or deck into your discard pile. */
function madness(p: LlPlayer, env: LlEnv, inst: string) {
  if (!info(inst)?.madness?.length || isDark(env, inst)) return
  bump(p, 'madness')
  p.tally.madness++
  push(p, inst, 'madness')
  fire(p, 'madness')
}
export function discardFromHand(p: LlPlayer, env: LlEnv, inst: string) {
  if (!take1(p.hand, inst)) return
  p.discard.push(inst)
  bump(p, 'discHand')
  p.tally.mill++
  fire(p, 'discard')
  madness(p, env, inst)
}
function discardFromDeck(p: LlPlayer, env: LlEnv, inst: string) {
  if (!take1(p.deck, inst)) return
  p.discard.push(inst)
  bump(p, 'milled')
  p.tally.mill++
  madness(p, env, inst)
}
/** A card of yours destroyed: into your Crypt (a Weakness leaves the game). A foe's destroy (`byFoe`) happens on the
 *  foe's turn, as in War of Light: it counts for nothing and sets off no 'when destroyed' trigger. */
export function destroyCard(p: LlPlayer, inst: string, byFoe = false) {
  if (!take1(p.hand, inst) && !take1(p.discard, inst) && !take1(p.deck, inst) && !take1(p.inPlay, inst)) return
  if (!isWeakness(inst)) p.crypt.push(inst)
  if (byFoe) return
  bump(p, 'destroyed')
  p.tally.destroyed++
  fire(p, 'destroyed')
}

/** A card played (from the hand or the discard pile): the tally, the colour, the commander's triggers, its effect. */
export function countPlay(p: LlPlayer, env: LlEnv, inst: string, fromPile: boolean) {
  const id = baseId(inst)
  p.tally.played++
  p.tally.ids.push(id)
  const col = colourOf(inst)
  if (col && !isDark(env, inst)) p.tally.colours[col] = (p.tally.colours[col] ?? 0) + 1
  if (col) p.tally.seen[col] = (p.tally.seen[col] ?? 0) + 1
  starterPower(p, inst)
  push(p, inst, 'fx')
  const first = !mem(p, 'plays')
  bump(p, 'plays')
  if (first) fire(p, 'firstPlay')
  if (fromPile) { bump(p, 'pilePlay'); fire(p, 'pilePlay') }
}

// ── Running the stack ──
const typeOk = (inst: string, type?: DcCardType) => !type || cardOf(inst).type === type

/** Run the stack until it's empty or a choice is needed. */
export function run(p: LlPlayer, env: LlEnv) {
  let guard = 0
  while (!p.ask && p.stack.length && guard++ < 500) {
    const f = p.stack[p.stack.length - 1]
    const ops = opsAt(f.src, f.path)
    if (f.i >= ops.length) { p.stack.pop(); continue }
    exec(p, env, f, ops[f.i])
  }
}

function ask(p: LlPlayer, a: LlAsk) { p.ask = a }

function exec(p: LlPlayer, env: LlEnv, f: LlFrame, op: WlOp) {
  const at = f.i
  const sub = (k: 'then' | 'else') => `${f.path}/${at}/${k}`
  const title = cardOf(f.src).name
  switch (op.k) {
    case 'power': {
      f.i++
      const per = op.per ? Math.floor(count(p, op.per, f) / (op.div ?? 1)) : 0
      const n = (op.n ?? 0) + Math.min(op.max ?? Infinity, per)
      p.power += n; p.tally.power += n
      return
    }
    case 'draw': {
      f.i++
      const per = op.per ? count(p, op.per, f) : 0
      draw(p, op.n + Math.min(op.max ?? Infinity, per))
      return
    }
    case 'mill': {
      f.i++
      const n = op.n + (op.per ? count(p, op.per, f) : 0)
      let done = 0
      for (let k = 0; k < n && p.deck.length; k++) { discardFromDeck(p, env, p.deck[0]); done++ }
      f.last = done
      return
    }
    case 'surveil': {
      const top = p.deck.slice(0, op.n)
      if (!top.length) { f.i++; f.last = 0; fire(p, 'surveil'); return }
      return ask(p, { kind: 'surveil', cards: top, min: 0, max: top.length, src: f.src, title: `${title}: surveil ${op.n}. Discard any of these` })
    }
    case 'discard': {
      if (!p.hand.length) { f.i++; f.last = 0; return }
      const max = Math.min(op.n, p.hand.length)
      if (!op.may && p.hand.length <= op.n) { f.i++; answerDiscard(p, env, f, [...p.hand], op.then ? sub('then') : ''); return }
      return ask(p, { kind: 'discard', cards: [...p.hand], min: op.may ? 0 : max, max, src: f.src, title: `${title}: ${op.may ? 'you may discard' : 'discard'} ${op.n === 1 ? 'a card' : `${op.may ? 'up to ' : ''}${op.n} cards`}` })
    }
    case 'destroy': {
      const from = op.from === 'hand' ? p.hand : op.from === 'pile' ? p.discard : [...p.hand, ...p.discard]
      if (!from.length) { f.i++; f.last = 0; return }
      const max = Math.min(op.n, from.length)
      return ask(p, { kind: 'destroy', cards: [...from], min: op.may ? 0 : max, max, src: f.src, title: `${title}: ${op.may ? 'you may destroy' : 'destroy'} ${op.n === 1 ? 'a card' : `${op.n} cards`}` })
    }
    case 'devour': {
      const cards = [...p.hand, ...p.discard]
      if (!cards.length) { f.i++; return }
      return ask(p, { kind: 'devour', cards, min: 0, max: 1, src: f.src, need: op.n, title: `${title}: Devour ${op.n}` })
    }
    case 'resurrect': {
      const cards = isDark(env, f.src) ? [] : p.crypt.filter(c => cardOf(c).cost <= op.n)
      if (!cards.length) { f.i++; return }
      return ask(p, { kind: 'resurrect', cards, min: 0, max: 1, src: f.src, title: `${title}: Resurrect ${op.n}` })
    }
    case 'take': {
      const cards = (op.from === 'pile' ? p.discard : p.crypt).filter(c => typeOk(c, op.type))
      if (!cards.length) { f.i++; return }
      const max = Math.min(op.n, cards.length)
      return ask(p, { kind: 'take', cards, min: op.may ? 0 : max, max, src: f.src, title: `${title}: ${op.may ? 'you may put' : 'put'} a card from your ${op.from === 'pile' ? 'discard pile' : 'Crypt'} ${op.to === 'top' ? 'on top of your deck' : 'into your hand'}` })
    }
    case 'play': {
      const cards = p.discard.filter(c => c !== f.src && !isWeakness(c) && typeOk(c, op.type) && (op.costMax === undefined || cardOf(c).cost <= op.costMax))
      if (!cards.length) { f.i++; return }
      return ask(p, { kind: 'play', cards, min: op.may ? 0 : 1, max: 1, src: f.src, title: `${title}: play a card${op.costMax !== undefined ? ` costing ${op.costMax} or less` : ''} from your discard pile` })
    }
    case 'toTop': {
      if (!p.hand.length) { f.i++; return }
      const max = Math.min(op.n, p.hand.length)
      return ask(p, { kind: 'topdeck', cards: [...p.hand], min: max, max, src: f.src, title: `${title}: put ${op.n === 1 ? 'a card' : `${op.n} cards`} from your hand on top of your deck` })
    }
    case 'if': {
      f.i++
      if (holds(p, env, f.src, op.c)) push(p, f.src, sub('then'), f)
      else if (op.else) push(p, f.src, sub('else'), f)
      return
    }
    case 'undying': {
      f.i++
      if (op.all) p.mem.undyingAll = 1
      if (op.more) bump(p, 'undyingMore', op.more)
      return
    }
    case 'attack': { f.i++; p.tally.attacks++; return }
    default: f.i++  // eachFoe (the foe is a card here), destroySelf (done by defend), anything this slice leaves out
  }
}

function answerDiscard(p: LlPlayer, env: LlEnv, f: LlFrame, picks: string[], then: string) {
  for (const c of picks) discardFromHand(p, env, c)
  f.last = picks.length
  if (then && picks.length) push(p, f.src, then, f)
}

/** Make the choice the player was asked for. False when the picks aren't allowed. */
export function answer(p: LlPlayer, env: LlEnv, picks: string[]): boolean {
  const a = p.ask
  if (!a) return false
  if (new Set(picks).size !== picks.length || picks.some(c => !a.cards.includes(c))) return false
  if (picks.length < a.min || picks.length > a.max) return false
  delete p.ask
  // a foe's Reaction (Maxwell Lord, Captain Cold): no frame
  if (!a.src && a.kind === 'topdeck') {
    for (const c of picks) if (take1(p.hand, c)) p.deck.unshift(c)
    run(p, env)
    return true
  }
  const f = p.stack[p.stack.length - 1]
  if (!f) return true
  const at = f.i
  const op = opsAt(f.src, f.path)[at]
  f.i++
  const then = `${f.path}/${at}/then`
  switch (op?.k) {
    case 'surveil':
      for (const c of picks) discardFromDeck(p, env, c)
      f.last = picks.length
      fire(p, 'surveil')
      break
    case 'discard': answerDiscard(p, env, f, picks, op.then ? then : ''); break
    case 'destroy':
      for (const c of picks) { f.lastCost = cardOf(c).cost; destroyCard(p, c) }
      f.last = picks.length
      if (op.then && picks.length) push(p, f.src, then, f)
      break
    case 'devour':
      if (picks.length) {
        const cost = cardOf(picks[0]).cost
        destroyCard(p, picks[0])
        if (cost >= op.n && !isDark(env, f.src)) { f.last = 1; f.lastCost = cost; p.tally.devour++; push(p, f.src, then, f) }
      }
      break
    case 'resurrect':
      for (const c of picks) if (take1(p.crypt, c)) { p.hand.push(c); bump(p, 'resurrect'); p.tally.resurrect++; fire(p, 'resurrect') }
      break
    case 'take':
      for (const c of picks) {
        if (!take1(op.from === 'pile' ? p.discard : p.crypt, c)) continue
        if (op.to === 'top') p.deck.unshift(c); else p.hand.push(c)
      }
      break
    case 'play':
      for (const c of picks) {
        if (!take1(p.discard, c)) continue
        // where it goes once played: the bottom of the deck, the Crypt, or back to the discard pile
        if (op.after === 'bottom') p.deck.push(c)
        else if (op.after === 'destroy') p.crypt.push(c)
        else p.inPlay.push(c)
        countPlay(p, env, c, true)
      }
      break
    case 'toTop':
      for (const c of picks) if (take1(p.hand, c)) p.deck.unshift(c)
      break
  }
  run(p, env)
  return true
}

// ── Moves the screen makes ──
/** How many more Undying cards the player may play from the discard pile this round. */
export const undyingLeft = (p: LlPlayer) => (mem(p, 'undyingAll') ? Infinity : Math.max(0, 1 + mem(p, 'undyingMore') - mem(p, 'undying')))
/** A card in the discard pile that Undying lets you play now. */
export const canUndying = (p: LlPlayer, env: LlEnv, inst: string) =>
  p.discard.includes(inst) && !!info(inst)?.undying && !isDark(env, inst) && !isWeakness(inst) && undyingLeft(p) > 0

/** A starter has no War of Light data: Punch is its printed +1 Power (as utils/dc/base.ts plays it). */
function starterPower(p: LlPlayer, inst: string) {
  if (baseId(inst) === PUNCH.id) { p.power += 1; p.tally.power += 1 }
}

/** Play a card from the hand. */
export function playCard(p: LlPlayer, env: LlEnv, inst: string): boolean {
  if (p.ask || p.done || !p.hand.includes(inst) || isWeakness(inst)) return false
  take1(p.hand, inst)
  p.inPlay.push(inst)
  countPlay(p, env, inst, false)
  run(p, env)
  return true
}
/** Undying: play a card from the discard pile as if from the hand. */
export function playUndying(p: LlPlayer, env: LlEnv, inst: string): boolean {
  if (p.ask || p.done || !canUndying(p, env, inst)) return false
  take1(p.discard, inst)
  p.inPlay.push(inst)
  bump(p, 'undying')
  p.tally.undying++
  countPlay(p, env, inst, true)
  run(p, env)
  return true
}
/** A called commander's ability (The Entity's Champion, Star Sapphire): once a round. */
export function useCommander(p: LlPlayer, env: LlEnv): boolean {
  if (p.ask || p.done || !p.cmdCalled || !info(p.commander)?.use || mem(p, 'use')) return false
  bump(p, 'use')
  push(p, p.commander, 'use')
  run(p, env)
  return true
}
/** A Defense used against a Reaction: discarded (or destroyed, Red Lantern Oath), then its effect. */
export function defend(p: LlPlayer, env: LlEnv, inst: string): boolean {
  if (!p.hand.includes(inst) || !cardOf(inst).defense) return false
  const ops = opsAt(inst, 'defend')
  take1(p.hand, inst)
  if (ops.some(o => o.k === 'destroySelf')) p.crypt.push(inst)
  else p.discard.push(inst)
  push(p, inst, 'defend')
  run(p, env)
  return true
}
