// DC Deck-Building: Saltroad (docs/games/dc-saltroad.md), our own world played on the War of Light engine in place of
// its cards (st.wol with st.wlPool 'saltroad'). War of Light's interpreter (wol.ts) runs the cards; this module holds
// what Saltroad adds:
//   the Caravan (hitched cards in `locations`, the Boon aside; camels; a full Caravan sends one away), Align with the
//   neighbouring Houses, Trail, the Mirage stack, Cache and Unearth (st.srCache), Omens and Inscribing, the Calamities'
//   Omen toll, Stash, the Reserve, the Sands Hold (no reshuffle mid-turn), the Raid filter (only foes with as much
//   Legend or more, once each), and the Vows that unlock each Master's Boon.
// What it remembers of a turn is in `turn.mem` (bn.ts's): hitched, miragePlayed, offer, offerMax, trail, unearthMax,
// reserved, inscribed.
//
// wol.ts imports this module and this module imports wol.ts: neither uses the other at its top level.
import type { DcAnswer, DcCont, DcPlayer, DcState } from '../../types/dc'
import type { WlColour, WlOp, WlWhen } from '../../data/dcWolCards'
import { wlCardOrNull, wlCommander } from '../../data/dcWolCards'
import type { SrHouse, SrMaster } from '../../data/dcSaltroadCards'
import { SR_MASTERS, SR_NO_HOUSE, SR_RING, SR_CALAMITIES_IN_GAME } from '../../data/dcSaltroadCards'
import { P, ask, baseId, buyCard, canAct, cardOf, clone, log, ownedCards, picked, priceOf, remove, run, vpIn } from './core'
import { bnBump, bnMem } from './bn'
import { wlbInPlay } from './wolb'
import { srOffer, wolFire, wolLineUpOrder, wolNextIn, wolSvExtra } from './wol'
import { passiveSvBase, wolStolenFrom } from './wolPassives'

export const srOn = (st: { wlPool?: string }): boolean => st.wlPool === 'saltroad'

/** Saltroad's numbers, as the engine reads them (the sim's patches may change them). */
export const SR_RULES = {
  /** camels a Caravan starts with, and the most it can have */
  camels: 5, camelMax: 7,
  /** how often a Caravan line with no printed limit goes off a turn */
  trigLimit: 1,
  /** the most Water Cached on one card */
  cacheCap: 6,
  /** the most cards set aside in a Reserve */
  reserveMax: 2,
  /** Omens for 1 / 2 / 3 Legend, once a turn (P4 round 2; round 1 3 / 4 / 6, P1 2 / 4 / 6) */
  inscribe: [3, 5, 7],
  svInGame: SR_CALAMITIES_IN_GAME,
  /** Low Sun (on since P4, it makes the Omen economy run): the players with the fewest Legend gain this many Omens at the start of their turn */
  lowSun: 2,
}

/** The sim's tap on the Water a turn makes (srBalance.ts): `kind` 'power' (a card's +Water), 'unearth', or 'cache' (Water
 *  moved off the turn onto a Caravan card, as a negative). Unset in the app. */
export const SR_TRACE: { water?: (st: DcState, pid: string, src: string, n: number, kind: 'power' | 'unearth' | 'cache') => void } = {}

const mem = bnMem
const ownTurn = (st: DcState, pid: string) => !!pid && !!st.turn && st.turn.pid === pid && !st.turn.ending
const keyOf = (inst: string) => inst.replace(/#/g, '_')

// ── Houses, Align and Trail ─────────────────────────────────────────────────────────────────────────────────────

/** A card's Houses: its own and a pair card's second; none for starters, Thirst and Waterskins. */
export function housesOf(id: string): SrHouse[] {
  if (!id.startsWith('sr') || SR_NO_HOUSE.has(id)) return []
  const wl = wlCardOrNull(id)?.wl
  if (!wl || !SR_RING.includes(wl.colour as SrHouse)) return []
  return [wl.colour as SrHouse, ...(wl.pair && SR_RING.includes(wl.pair as SrHouse) ? [wl.pair as SrHouse] : [])]
}
export const isOfHouse = (id: string, house: WlColour) => housesOf(id).includes(house as SrHouse)
export const neighboursOf = (h: SrHouse): SrHouse[] => {
  const i = SR_RING.indexOf(h)
  return [SR_RING[(i + 3) % 4], SR_RING[(i + 1) % 4]]
}

/** Align's count for a House this turn: its own cards, plus half (rounded down) the cards of a neighbouring House
 *  that aren't its own. */
export function alignCount(st: DcState, house: SrHouse): number {
  const ids = st.turn?.playedIds ?? []
  const nb = neighboursOf(house)
  let own = 0, near = 0
  for (const id of ids) {
    const hs = housesOf(id)
    if (hs.includes(house)) own += 1
    else if (hs.some(h => nb.includes(h))) near += 1
  }
  return own + Math.floor(near / 2)
}
/** Align N on this card: met for any of its Houses (a pair card counts for both). */
export const srAligned = (st: DcState, src: string, n: number) => housesOf(baseId(src)).some(h => alignCount(st, h) >= n)

/** Trail on this card: the card played just before it this turn is a Dunerunner card. */
export function srTrailed(st: DcState, src: string): boolean {
  const ins = st.turn?.playedInsts ?? []
  const i = ins.lastIndexOf(src)
  return i > 0 && isOfHouse(baseId(ins[i - 1]), 'runners')
}

// ── The Caravan ─────────────────────────────────────────────────────────────────────────────────────────────────

export const isBoon = (inst: string) => baseId(inst).startsWith('srb') && !!wlCommander(baseId(inst))
/** pid's Caravan: the cards hitched, not the Boon. */
export const caravanOf = (st: DcState, pid: string): string[] => (st.players[pid]?.locations ?? []).filter(l => !isBoon(l))
/** How many camels pid has: 5, more for the cards (and the Boon) that give them, 7 at most. */
export const camelsOf = (st: DcState, pid: string): number =>
  Math.min(SR_RULES.camelMax, SR_RULES.camels + srInPlay(st, pid).reduce((n, l) => n + (wlCardOrNull(baseId(l))?.wl?.camels ?? 0), 0))
/** The cards pid has working in play: their locations; with Ul-Qamar risen, their Caravan and the Boon of the player on
 *  their left in place of their own (a Boon its owner hasn't unlocked isn't in play, so it stays locked). */
export function srInPlay(st: DcState, pid: string): string[] {
  const p = st.players[pid]
  if (!p) return []
  const from = srOn(st) ? wolStolenFrom(st, pid) : undefined
  // War of Light Balanced: the Super-Villains pid has beaten work in play too (wolb.ts wlbInPlay)
  if (!from || !st.players[from]) return p.wlTrophies?.length ? wlbInPlay(st, pid) : p.locations
  return [...caravanOf(st, pid), ...st.players[from].locations.filter(isBoon)]
}
/** A card that may go into the Caravan (a Caravan line), and one that can go nowhere else. */
export const canHitch = (inst: string) => !!wlCardOrNull(baseId(inst))?.wl?.caravan
export const caravanOnly = (inst: string) => !!wlCardOrNull(baseId(inst))?.wl?.caravanOnly

/** The Water Cached on a Caravan card, and on all of pid's. */
export const cachedOn = (st: DcState, inst: string) => st.srCache?.[keyOf(inst)] ?? 0
export const cachedTotal = (st: DcState, pid: string) => caravanOf(st, pid).reduce((n, c) => n + cachedOn(st, c), 0)
export const cachedCards = (st: DcState, pid: string) => caravanOf(st, pid).filter(c => cachedOn(st, c) > 0).length
function setCache(st: DcState, inst: string, n: number) {
  const k = keyOf(inst)
  const next = { ...(st.srCache ?? {}) }
  if (n > 0) next[k] = n
  else delete next[k]
  st.srCache = next
}
/** A card leaves the Caravan: the Water Cached on it is lost. */
export const srLeftCaravan = (st: DcState, inst: string) => { if (cachedOn(st, inst)) setCache(st, inst, 0) }
/** The Caravan cards a Cache can go onto (under the cap). */
export const cacheTargets = (st: DcState, pid: string, self?: string): string[] =>
  caravanOf(st, pid).filter(c => (!self || c === self) && cachedOn(st, c) < SR_RULES.cacheCap)
/** Put n Water on a Caravan card (up to the cap); what went on. */
export function srCacheOn(st: DcState, inst: string, n: number): number {
  const put = Math.max(0, Math.min(n, SR_RULES.cacheCap - cachedOn(st, inst)))
  if (put) setCache(st, inst, cachedOn(st, inst) + put)
  return put
}
/** Unearth: all of pid's Cached Water, off the cards; how much. */
export function srUnearthAll(st: DcState, pid: string): number {
  let n = 0
  for (const c of caravanOf(st, pid)) { n += cachedOn(st, c); srLeftCaravan(st, c) }
  return n
}

/** A card goes into pid's Caravan (from their hand, or a Ward from their discard pile): it counts as hitched. When the
 *  Caravan is then over its camels, pid sends one away (asked; `after` runs next). False when it wasn't there. */
export function srHitch(st: DcState, pid: string, inst: string, after?: DcCont): boolean {
  const p = P(st, pid)
  if (!remove(p.hand, inst) && !remove(p.discard, inst)) return false
  p.locations.push(inst)
  p.srHitches = (p.srHitches ?? 0) + 1
  log(st, 'keyword', pid, inst, undefined, { note: 'hitch' })
  if (ownTurn(st, pid)) bnBump(st, 'hitched')
  wolFire(st, pid, 'hitch', { except: inst })
  if (after) st.queue.unshift({ k: 'cont', cont: after })
  askSendAway(st, pid)
  return true
}

/** A Caravan over its camels sends a card away (asked again while it still is: a card that gave camels may go). */
function askSendAway(st: DcState, pid: string) {
  if (caravanOf(st, pid).length <= camelsOf(st, pid)) return
  ask(st, '_sr', pid, { [pid]: { kind: 'choose', min: 1, max: 1, cards: caravanOf(st, pid), verb: 'SEND AWAY',
    text: `Your Caravan is full (${camelsOf(st, pid)} camels). Send one of its cards to your discard pile.` } },
  { card: '_sr', step: 'sendAway', by: pid })
}

// ── The Mirage stack ────────────────────────────────────────────────────────────────────────────────────────────

export const isMirage = (inst: string) => baseId(inst) === 'srMirage'
/** Mirage N: N Mirages from the stack into pid's hand (fewer if the stack runs low). */
export function srMirage(st: DcState, pid: string, n: number) {
  const stack = st.srMirages ?? []
  const got = stack.splice(Math.max(0, stack.length - n))
  st.srMirages = stack
  if (!got.length) return
  P(st, pid).hand.push(...got)
  log(st, 'keyword', pid, got[0], undefined, { note: 'mirage', count: got.length })
}
/** The end of pid's turn: their Mirages go back to the stack, from play, hand and discard pile. */
export function srReturnMirages(st: DcState, pid: string) {
  const p = P(st, pid)
  const t = st.turn
  const back: string[] = []
  const strip = (list: string[]) => list.filter(c => (isMirage(c) ? (back.push(c), false) : true))
  if (t && t.pid === pid) t.played = strip(t.played)
  p.hand = strip(p.hand)
  p.discard = strip(p.discard)
  if (back.length) st.srMirages = [...(st.srMirages ?? []), ...back]
}

// ── Omens and Legend ────────────────────────────────────────────────────────────────────────────────────────────

export function srOmen(st: DcState, pid: string, n: number, note = 'omen') {
  if (n <= 0 || !st.players[pid]) return
  const p = P(st, pid)
  p.srOmen = (p.srOmen ?? 0) + n
  log(st, 'keyword', pid, undefined, undefined, { note, count: n })
}
/** pid's Legend now: their cards' printed Legend (trophies at their own, weapons at 1, Thirst -1) and their Inscriptions. */
export const srLegend = (st: DcState, pid: string) => {
  const p = st.players[pid]
  return p ? vpIn(st, ownedCards(p)) + (p.srInscribed ?? 0) + (p.wlPassVp ?? 0) : 0
}
/** The Inscribe tiers pid can take now (1, 2, 3 Legend): once a turn, on their own turn. */
export function srInscribeTiers(st: DcState, pid: string): number[] {
  if (!srOn(st) || !ownTurn(st, pid) || mem(st, 'inscribed')) return []
  const omens = P(st, pid).srOmen ?? 0
  return SR_RULES.inscribe.map((cost, i) => (omens >= cost ? i + 1 : 0)).filter(Boolean)
}

/** A Calamity's Omen toll (0 if it has none, or outside Saltroad). */
export const srToll = (st: DcState, sv?: string): number => (sv && srOn(st) ? wlCardOrNull(baseId(sv))?.wl?.toll ?? 0 : 0)
/** The toll is paid as the Calamity is beaten (buyCard, after the Water). */
export function srPayToll(st: DcState, pid: string, sv: string) {
  const n = srToll(st, sv)
  if (!n) return
  const p = P(st, pid)
  p.srOmen = Math.max(0, (p.srOmen ?? 0) - n)
  if (!p.srOmen) delete p.srOmen
}

// ── The Reserve ─────────────────────────────────────────────────────────────────────────────────────────────────

export const srCanReserve = (st: DcState, pid: string) =>
  srOn(st) && ownTurn(st, pid) && !mem(st, 'reserved') && (P(st, pid).srReserve ?? []).length < SR_RULES.reserveMax

/** Set a Bazaar card aside in pid's Reserve, free; the Bazaar's slot refills from the Road at once. */
function reserve(st: DcState, pid: string, inst: string): boolean {
  const slot = st.lineUp.indexOf(inst)
  if (slot < 0 || !inst) return false
  const p = P(st, pid)
  p.srReserve = [...(p.srReserve ?? []), inst]
  bnBump(st, 'reserved')
  log(st, 'keyword', pid, inst, undefined, { note: 'reserve', slot })
  const next = wolNextIn(st)
  st.lineUp[slot] = next ?? ''
  if (next) log(st, 'refill', '', undefined, undefined, { slots: [slot] })
  wolLineUpOrder(st)
  return true
}

/** The next card to come into the Bazaar, face up (the one the House cap would let in). */
export function srRoadNext(st: DcState): string | undefined {
  if (!srOn(st) || !st.mainDeck.length) return undefined
  const s = { ...st, mainDeck: [...st.mainDeck], lineUp: [...st.lineUp] }
  return wolNextIn(s)
}

// ── The Sands Hold ──────────────────────────────────────────────────────────────────────────────────────────────

/** No reshuffle in the middle of a turn: an empty deck draws nothing until the clean-up. */
export const srSandsHold = (st: DcState) => srOn(st) && !!st.turn && !st.turn.ending && st.phase === 'playing'

// ── Raids ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The foes a Raid may hit: only those with as much Legend as the raider or more. */
export const srRaidable = (st: DcState, pid: string, foes: string[]): string[] => {
  if (!srOn(st)) return foes
  const mine = srLegend(st, pid)
  return foes.filter(f => srLegend(st, f) >= mine)
}

// ── Vows ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const masterOf = (pid: string, st: DcState): SrMaster | undefined => SR_MASTERS.find(m => m.id === st.players[pid]?.hero)

/** pid's progress toward their Vow now (turn Vows count only on their own turn). */
export function vowProgress(st: DcState, pid: string): number {
  const m = masterOf(pid, st)
  if (!m) return 0
  const p = P(st, pid)
  const mine = st.turn?.pid === pid
  const tm = (k: string) => (mine ? mem(st, k) : 0)
  switch (m.vow.kind) {
    case 'caravanAt': return caravanOf(st, pid).length
    case 'hitchGame': return p.srHitches ?? 0
    case 'trailTurn': return tm('trail')
    case 'trailGame': return p.srTrails ?? 0
    case 'mirageTurn': return tm('miragePlayed')
    case 'playTurn': return mine ? st.turn!.playedIds.length : 0
    case 'tombAt': return (p.crypt ?? []).length
    case 'offerCost': return tm('offerMax')
    case 'offerTurn': return tm('offer')
    case 'cachedAt': return cachedTotal(st, pid)
    case 'cacheGame': return p.srCaches ?? 0
  }
}

/** After every move (core.ts run): each Master's Vow, kept the moment it's met. Its Boon goes into play for the rest
 *  of the game (no camel), and pays +1 Omen once. */
export function srVows(st: DcState) {
  if (!srOn(st) || st.phase !== 'playing') return
  for (const pid of st.seatOrder) {
    const p = st.players[pid]
    const m = masterOf(pid, st)
    if (!p || !m || p.srVowKept) continue
    const now = vowProgress(st, pid)
    if (now > (p.srVow ?? 0)) p.srVow = Math.min(now, m.vow.n)
    if (now < m.vow.n) continue
    p.srVowKept = true
    p.locations.push(`${m.cmd}#${pid}`)
    log(st, 'keyword', pid, `${m.cmd}#${pid}`, undefined, { note: 'vow' })
    srOmen(st, pid, 1)
  }
}

// ── Moves: hitch, reserve, Inscribe, buy from the Reserve ───────────────────────────────────────────────────────

export interface SrMove { key: string; source: string; label: string; ready: boolean }

/** Saltroad's own moves for pid now (shown beside the abilities). */
export function srMoves(st: DcState, pid: string): SrMove[] {
  if (!srOn(st) || !canAct(st, pid) || !st.turn || st.turn.pid !== pid) return []
  const p = P(st, pid)
  const hitch = p.hand.filter(canHitch).map(c => ({ key: `sr:hitch:${c}`, source: c, label: `Hitch ${cardOf(c).name} into your Caravan`, ready: true }))
  const reserve = srCanReserve(st, pid) ? st.lineUp.filter(Boolean).map(c => ({ key: `sr:reserve:${c}`, source: c, label: `Reserve ${cardOf(c).name}`, ready: true })) : []
  const tiers = srInscribeTiers(st, pid).map(k => ({ key: `sr:inscribe:${k}`, source: '', label: `Inscribe: ${SR_RULES.inscribe[k - 1]} Omens for ${k} Legend`, ready: true }))
  // the screen's way to buy from the Reserve (the bots buy it as a move: { from: 'reserve' })
  const buys = (p.srReserve ?? []).map(c => ({ key: `sr:buy:${c}`, source: c, label: `Buy ${cardOf(c).name} from your Reserve`, ready: (priceOf(st, { from: 'reserve', inst: c }) ?? 99) <= st.turn!.power }))
  return [...hitch, ...reserve, ...tiers, ...buys]
}

/** Make one of srMoves' moves: a new state, or null. */
export function srMove(st: DcState, pid: string, key: string): DcState | null {
  const [, kind, arg] = key.split(':')
  const m = srMoves(st, pid).find(x => x.key === `sr:${kind}:${arg}`)
  if (!m) return null
  if (kind === 'buy') return buyCard(st, pid, { from: 'reserve', inst: arg })
  const s: DcState = clone(st)
  if (kind === 'hitch') { if (!srHitch(s, pid, arg)) return null }
  else if (kind === 'reserve') { if (!reserve(s, pid, arg)) return null }
  else if (kind === 'inscribe') {
    const k = Number(arg)
    const p = P(s, pid)
    p.srOmen = (p.srOmen ?? 0) - SR_RULES.inscribe[k - 1]
    if (!p.srOmen) delete p.srOmen
    p.srInscribed = (p.srInscribed ?? 0) + k
    bnBump(s, 'inscribed')
    log(s, 'keyword', pid, undefined, undefined, { note: 'inscribe', count: k })
  } else return null
  run(s)
  return s
}

/** The '_sr' steps: a full Caravan sends a card away. */
export function srStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>): boolean {
  if (cont.card !== '_sr') return false
  const by = cont.by
  if (cont.step === 'sendAway') {
    const c = picked(cont, answers, by)[0]
    const p = P(st, by)
    if (c && remove(p.locations, c)) {
      srLeftCaravan(st, c)
      p.discard.push(c)
      log(st, 'discard', by, c, undefined, { from: 'locations' })
      // Funeral Procession (a rule for all): the card sent away may be Offered instead
      ask(st, '_sr', by, { [by]: { kind: 'choose', min: 0, max: 1, cards: [c], verb: 'OFFER',
        text: `${cardOf(c).name} leaves your Caravan. Offer it into your Tomb instead of discarding it${ownTurn(st, by) ? ' (your "When you Offer" lines go off)' : ''}?` } },
      { card: '_sr', step: 'offerSent', by })
    }
  } else if (cont.step === 'offerSent') {
    const c = picked(cont, answers, by)[0]
    if (c && remove(P(st, by).discard, c)) srOffer(st, by, c, 'discard')
    askSendAway(st, by)
  }
  return true
}

// ── The deal and the turn ───────────────────────────────────────────────────────────────────────────────────────

/** The start of pid's turn (wol.ts wolBegan): Low Sun, when it's on. */
export function srBegan(st: DcState, pid: string) {
  if (!srOn(st) || !SR_RULES.lowSun) return
  const least = Math.min(...st.seatOrder.map(id => srLegend(st, id)))
  if (srLegend(st, pid) === least) srOmen(st, pid, SR_RULES.lowSun, 'lowSun')
}

/** The Saltroad fields a player's normalised seat keeps (Firebase drops empty ones). */
export const srPlayerFields = (p: DcPlayer): Partial<DcPlayer> => ({
  ...(p.srOmen ? { srOmen: p.srOmen } : {}),
  ...(p.srInscribed ? { srInscribed: p.srInscribed } : {}),
  ...(Array.isArray(p.srReserve) || (p.srReserve && typeof p.srReserve === 'object') ? (Object.values(p.srReserve).length ? { srReserve: Object.values(p.srReserve) as string[] } : {}) : {}),
  ...(p.srHitches ? { srHitches: p.srHitches } : {}),
  ...(p.srTrails ? { srTrails: p.srTrails } : {}),
  ...(p.srCaches ? { srCaches: p.srCaches } : {}),
  ...(p.srVow ? { srVow: p.srVow } : {}),
  ...(p.srVowKept ? { srVowKept: true as const } : {}),
})

/** For a bot or the screen: how a Vow reads ("3 / 5"). */
export const vowText = (st: DcState, pid: string) => {
  const m = masterOf(pid, st)
  const p = st.players[pid]
  if (!m || !p) return ''
  return p.srVowKept ? 'VOW KEPT' : `${Math.min(p.srVow ?? 0, m.vow.n)} / ${m.vow.n}`
}

// ── The bots ────────────────────────────────────────────────────────────────────────────────────────────────────

/** For the bots: what ops are worth in Water, roughly (a draw a card and a half, an Omen 2, an "if" half). */
export function srOpsYield(ops: WlOp[] | undefined): number {
  let v = 0
  for (const o of ops ?? []) {
    switch (o.k) {
      case 'power': v += (o.n ?? 0) + (o.per ? Math.min(o.max ?? 2, 1.5) : 0); break
      case 'draw': v += 1.5 * o.n; break
      case 'omen': v += 2 * o.n; break
      case 'mirage': v += 0.8 * o.n; break
      case 'cache': v += 0.7 * o.n; break
      case 'unearth': v += 1.5; break
      case 'if': v += 0.5 * srOpsYield(o.then); break
      case 'devour': v += 0.3 + 0.5 * srOpsYield(o.then); break
      default: break
    }
  }
  return v
}
/** How often a Caravan line's trigger goes off in a turn, for the bots. */
const TRIGGER_ODDS: Partial<Record<WlWhen, number>> = { turnStart: 1, play: 0.9, hitch: 0.3, offer: 0.5, cache: 0.5, trail: 0.4, unearth: 0.4 }
/** For the bots: what a card is worth in pid's Caravan for the rest of the game, in Water: its lines' yield a turn (a
 *  camel 1) over the turns left (6 at most), at 0.7; a Vow that counts hitches or the Caravan adds 2 while unkept. */
export function camelValue(st: DcState, pid: string, inst: string): number {
  const wl = wlCardOrNull(baseId(inst))?.wl
  if (!wl?.caravan) return 0
  let y = wl.camels ?? 0
  for (const tr of wl.on ?? []) {
    let odds = TRIGGER_ODDS[tr.when] ?? 0.3
    if (tr.when === 'play') odds = tr.house ? 0.6 : tr.costMax === undefined ? 1 : 0.9
    y += srOpsYield(tr.ops) * odds * ((tr.limit ?? 1) > 1 ? 1.5 : 1)
  }
  const left = Math.max(1, 20 - (st.turnCount ?? 0) / Math.max(1, st.seatOrder.length))
  const m = masterOf(pid, st)
  const open = !!m && !st.players[pid]?.srVowKept
  const cacheVow = open && (m.vow.kind === 'cachedAt' || m.vow.kind === 'cacheGame')
  // a Cache Vow needs a card to Cache onto (an empty Caravan Caches nothing), and the Vizier's counts a Caching camel
  const vow = open && (m.vow.kind === 'caravanAt' || m.vow.kind === 'hitchGame') ? 2
    : cacheVow && (!caravanOf(st, pid).length || (m.vow.kind === 'cacheGame' && JSON.stringify(wl.on ?? []).includes('"k":"cache"'))) ? 2 : 0
  return y * Math.min(6, left) * 0.7 + vow
}

/** For the bots: whether a free Unearth (the Vizier's Boon, the House of Scales) is worth taking now rather than leaving
 *  the Water Cached: 5 or more Cached (the Omen), or the Cached Water reaches the risen Calamity's price, or a Bazaar
 *  card costing 4 or more that the turn's Water alone can't buy. */
export function srUnearthNow(st: DcState, pid: string): boolean {
  const cached = cachedTotal(st, pid)
  if (!cached) return false
  if (cached >= 5) return true
  const power = st.turn?.power ?? 0
  const sv = st.superVillains[0]
  const price = sv ? (passiveSvBase(st) ?? cardOf(sv).cost) + wolSvExtra(st, pid).n - (st.turn?.svDiscount ?? 0) : Infinity
  if (power < price && power + cached >= price) return true
  return st.lineUp.some(c => !!c && cardOf(c).cost >= 4 && cardOf(c).cost > power && cardOf(c).cost <= power + cached)
}
/** For the bots: the hand card best hitched now, or null. A card is hitched into a free camel when its Caravan worth
 *  beats playing it; never when playing it is what reaches the risen Calamity's price this turn. Never into a full
 *  Caravan: the SEND AWAY answer picks by the card's deck worth, not its Caravan worth, so it could send the new card
 *  (or Cached Water) away. */
export function srBestHitch(st: DcState, pid: string): string | null {
  const p = P(st, pid)
  const power = st.turn?.power ?? 0
  const sv = st.superVillains[0]
  const price = sv ? (passiveSvBase(st) ?? cardOf(sv).cost) + wolSvExtra(st, pid).n - (st.turn?.svDiscount ?? 0) : Infinity
  if (caravanOf(st, pid).length >= camelsOf(st, pid)) return null
  let best: string | null = null, bestGain = 0
  for (const c of p.hand) {
    if (!canHitch(c)) continue
    const fx = caravanOnly(c) ? 0 : srOpsYield(wlCardOrNull(baseId(c))?.wl?.fx)
    if (fx > 0 && power < price && power + fx >= price) continue
    const gain = camelValue(st, pid, c) - fx
    if (gain > bestGain) { best = c; bestGain = gain }
  }
  return best
}

/** Whether a bot makes a Saltroad move now in place of `move` (its ability key), else null:
 *  - the hand card best hitched (srBestHitch: its worth in the Caravan for the turns left against playing it);
 *  - before a buy or the end: it Reserves the dearest Bazaar card costing 5 or more it can't afford now;
 *  - before the end: it Inscribes the highest tier, keeping the Calamity's toll when the Calamity is within 4 Water. */
export function srBotKey(st: DcState, pid: string, move: { kind: string; inst?: string }): string | null {
  if (!srOn(st) || !ownTurn(st, pid) || !canAct(st, pid)) return null
  const p = P(st, pid)
  const power = st.turn?.power ?? 0
  const hitch = srBestHitch(st, pid)
  if (hitch) return `sr:hitch:${hitch}`
  if (move.kind !== 'buy' && move.kind !== 'end') return null
  if (srCanReserve(st, pid)) {
    const want = st.lineUp.filter(c => c && cardOf(c).cost >= 5 && cardOf(c).cost > power).sort((a, b) => cardOf(b).cost - cardOf(a).cost)[0]
    if (want) return `sr:reserve:${want}`
  }
  if (move.kind === 'end') {
    const omens = p.srOmen ?? 0
    const sv = st.superVillains[0]
    const toll = srToll(st, sv)
    // the Calamity's real price: its passive's (the Glutton's feeding, Zahir's discount, the Simoom's health), the surcharge
    const near = !!sv && (passiveSvBase(st) ?? cardOf(sv).cost) + wolSvExtra(st, pid).n - (st.turn?.svDiscount ?? 0) - power <= 4
    const tiers = srInscribeTiers(st, pid).filter(k => !near || omens - SR_RULES.inscribe[k - 1] >= toll)
    if (tiers.length) return `sr:inscribe:${tiers[tiers.length - 1]}`
  }
  return null
}
