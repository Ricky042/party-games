// War of Light Balanced's keyword rework (docs/games/dc-war-of-light-rework.md): the pure helpers wol.ts and base.ts call
// for Will, Delve, Recall, the Battery's Constructs, the return at a reshuffle, the commanders' unlocks and the clearing of
// starters. Every rule is read through `wlb(st, key)` (wolPatch.ts): off in War of Light, on in a Balanced room whose
// overlay turns it on. Imports only core.ts, wolPatch.ts, wolbRules.ts and the data (wol.ts and wolPassives.ts import each
// other in a cycle; this module stays out of it).
import type { DcPlayer, DcState } from '../../types/dc'
import { WL_COMMANDERS, wlCommander, type WlDelve, type WlInfo, type WlOp, type WlbKw, type WlbTerm, type WlbDeed } from '../../data/dcWolCards'
import { P, arr, baseId, cardOf, remove } from './core'
import { WLB_RULES } from './wolbRules'
import { wlb, wlbOn } from './wolPatch'

const info = (inst: string): WlInfo | undefined => (inst ? cardOf(inst).wl : undefined)
/** The most any of pid's cards in play gives of a number (the in-play keys add up: two Odyms Recall two more). */
const inPlaySum = (st: DcState, pid: string, k: 'recallPlus' | 'recallLess' | 'delvePlus') =>
  wlbInPlay(st, pid).reduce((t, l) => t + (info(l)?.[k] ?? 0), 0)

/** The Super-Villains pid has beaten, in a Balanced room with the new villains: they work every turn like Constructs, outside
 *  the Battery's slots, and nothing can destroy, move or steal them (they are not in `locations`, which every pool reads). */
export const wlbTrophies = (st: DcState, pid: string): string[] => (wlb(st, 'wlbSv') ? st.players[pid]?.wlTrophies ?? [] : [])
/** Every card of pid's working in play: their locations and their beaten Super-Villains. */
export const wlbInPlay = (st: DcState, pid: string): string[] => {
  const t = wlbTrophies(st, pid)
  const l = st.players[pid]?.locations ?? []
  return t.length ? [...l, ...t] : l
}

// ── The Battery and the Locations ───────────────────────────────────────────────────────────────────────────────

/** A Construct: an Ongoing card that is not a Location and not a commander. It sits in one of the Battery's slots. */
export const isConstruct = (inst: string): boolean => { const c = cardOf(inst); return !!c.ongoing && c.type !== 'location' && !wlCommander(baseId(inst)) }
/** pid's Constructs in play, oldest first. */
export const wlbConstructs = (st: DcState, pid: string): string[] => (st.players[pid]?.locations ?? []).filter(isConstruct)
/** A card in play nothing can take out: a Location, while Locations are safe. */
export const wlbSafe = (st: DcState, inst: string): boolean => wlb(st, 'wlbLocSafe') && cardOf(inst).type === 'location'

// ── Will ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The owners who have had their Will for the destroys of the batch under way (null: no batch). */
let batch: Set<string> | null = null
/** Destroy several cards as one: each owner gains 1 Will for the lot, not one a card (Delve, Entomb, a destroy of two, the
 *  Battery's 4th Construct, a First Appearance hitting everyone). Batches nest into the outer one. */
export function wlbBatch<T>(fn: () => T): T {
  const was = batch
  batch = was ?? new Set()
  try { return fn() } finally { batch = was }
}
/** pid's Will now. */
export const wlbWill = (st: DcState, pid: string): number => st.players[pid]?.wlbWill ?? 0
/** pid gains n Will, up to willMax: how much they gained. */
export function wlbGainWill(st: DcState, pid: string, n: number): number {
  if (!wlb(st, 'willMax') || n <= 0 || !st.players[pid]) return 0
  const p = P(st, pid)
  const was = p.wlbWill ?? 0
  const now = Math.min(WLB_RULES.willMax, was + n)
  if (now > was) p.wlbWill = now
  return now - was
}
/** pid spends n Will (false: they hold less). */
export function wlbSpendWill(st: DcState, pid: string, n: number): boolean {
  const p = st.players[pid]
  if (!p || (p.wlbWill ?? 0) < n) return false
  const left = (p.wlbWill ?? 0) - n
  if (left > 0) p.wlbWill = left
  else delete p.wlbWill
  return true
}
/** One of pid's cards was destroyed: 1 Will, once for the batch under way. How much was gained. */
export function wlbWillOnDestroy(st: DcState, pid: string): number {
  if (!wlb(st, 'willMax')) return 0
  if (batch) {
    if (batch.has(pid)) return 0
    batch.add(pid)
  }
  return wlbGainWill(st, pid, 1)
}

// ── Delve ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The cards pid may Delve: in their discard pile, costing 1 or more, never a starter or a Weakness. */
export const wlbDelveFodder = (st: DcState, pid: string): string[] =>
  [...new Set(st.players[pid]?.discard ?? [])].filter(c => { const k = cardOf(c); return k.cost >= 1 && k.type !== 'starter' && k.type !== 'weakness' })
/** What pid's Delve counts over the cards' cost (Mera). */
export const wlbDelvePlus = (st: DcState, pid: string): number => inPlaySum(st, pid, 'delvePlus')
/** The top step a Delve of this total cost meets (none: nothing happens). */
export function wlbDelveStep(d: WlDelve, total: number): { min: number; ops: WlOp[] } | undefined {
  return arr<{ min: number; ops: WlOp[] }>(d.steps).filter(s => total >= s.min).sort((a, b) => b.min - a.min)[0]
}
/** A Delve's steps in words ("3+ / 6+"), for the prompt and the bots. */
export const wlbDelveSteps = (d: WlDelve): string => arr<{ min: number }>(d.steps).map(s => `${s.min}+`).join(' / ')

// ── Recall ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** How many cards off the top of pid's deck Recalling this card discards (Blue Central Battery: one fewer, at least 1). */
export const wlbRecallNeed = (st: DcState, pid: string, inst: string): number => Math.max(1, (info(inst)?.recall ?? 0) - inPlaySum(st, pid, 'recallLess'))
/** How many cards pid may Recall at one draw (Odym: one more). */
export const wlbRecallMost = (st: DcState, pid: string): number => 1 + inPlaySum(st, pid, 'recallPlus')
/** Relic: a card whose colour went dark has no colour keywords (wolPassives.ts wolDark, which this module can't import). */
const dark = (st: DcState, inst: string): boolean => { const col = info(inst)?.colour; return !!st.wol && !!col && !!st.wlDark?.includes(col) }
/** The Recall cards in pid's discard pile they could take back now: the deck must hold the cards to discard (it's never
 *  reshuffled for it). */
export function wlbRecallCards(st: DcState, pid: string): string[] {
  if (!wlbOn(st) || !st.players[pid]) return []
  const p = P(st, pid)
  return [...new Set(p.discard)].filter(c => !!info(c)?.recall && p.deck.length >= wlbRecallNeed(st, pid, c) && !dark(st, c))
}

// ── The return at a reshuffle ───────────────────────────────────────────────────────────────────────────────────

/** The cards in pid's Crypt that may go back into the deck at a reshuffle: Ember cards and Black Lantern sides. */
export function wlbReturnCards(st: DcState, pid: string): string[] {
  if (!wlb(st, 'wlbReturn') || !st.players[pid]) return []
  return [...new Set(P(st, pid).crypt ?? [])].filter(c => !!info(c)?.ember || !!cardOf(c).blFront)
}

// ── Commanders ──────────────────────────────────────────────────────────────────────────────────────────────────

const has = (wl: WlInfo | undefined, k: string) => !!wl && JSON.stringify(wl).includes(`"k":"${k}"`)
/** The card carries the keyword a commander's unlock counts. */
export function wlbHasKw(inst: string, kw: WlbKw): boolean {
  const wl = info(inst)
  switch (kw) {
    case 'madness': return !!wl?.madness
    case 'undying': return !!wl?.undying
    case 'recall': return !!wl?.recall
    case 'delve': return !!wl?.delve
    case 'will': return !!wl?.will || has(wl, 'will')
    case 'resurrect': return has(wl, 'resurrect')
    case 'entomb': return has(wl, 'entomb')
    case 'ember': return !!wl?.ember
    case 'construct': return isConstruct(inst)
  }
}
/** The cards pid owns outside their Crypt (deck, hand, discard pile, played this turn, in play; not trophies nor VP). */
export function wlbOwned(st: DcState, pid: string): string[] {
  const p = st.players[pid]
  if (!p) return []
  const played = st.turn?.pid === pid ? st.turn.played : []
  return [...p.deck, ...p.hand, ...p.discard, ...played, ...p.locations.filter(l => !wlCommander(baseId(l)))]
}
/** A commander's unlock for pid: the cards they own with its keyword, and how many it needs (need 0: open). */
export function wlbUnlock(st: DcState, pid: string, cmd: string): { have: number; need: number; kw: WlbKw | null; terms: WlbProgress[] } {
  const u = wlCommander(baseId(cmd))?.wl?.unlock
  if (!u || !wlb(st, 'wlbCmdUnlock')) return { have: 0, need: 0, kw: null, terms: [] }
  const owned = wlbOwned(st, pid)
  const p = st.players[pid]
  const terms = (u.terms ?? [{ own: u.kw, n: u.n ?? 0 }]).map(t => {
    const have = 'own' in t ? owned.filter(c => wlbHasKw(c, t.own)).length
      : 'type' in t ? owned.filter(c => cardOf(c).type === t.type).length
        : 'cost' in t ? owned.filter(c => cardOf(c).cost >= t.cost).length
          : 'crypt' in t ? (p?.crypt ?? []).length
            : p?.wlbDid?.[t.did] ?? 0
    return { term: t, label: wlbTermLabel(t), have: Math.min(have, t.n), need: t.n }
  })
  // (each line counts only up to what it asks, so one can't stand in for another)
  return { have: terms.reduce((n, t) => n + t.have, 0), need: terms.reduce((n, t) => n + t.need, 0), kw: u.kw, terms }
}
export interface WlbProgress { term: WlbTerm; label: string; have: number; need: number }
const KW_WORD: Record<WlbKw, string> = { madness: 'Madness cards', undying: 'Undying cards', recall: 'Recall cards', delve: 'Delve cards', will: 'Will cards', resurrect: 'Resurrect cards', entomb: 'Entomb cards', ember: 'Ember cards', construct: 'Constructs' }
const TYPE_WORD: Record<string, string> = { hero: 'Heroes', villain: 'Villains', superPower: 'Super Powers', equipment: 'Equipment', location: 'Locations' }
const DEED_WORD: Record<WlbDeed, string> = { madness: 'Madness set off', construct: 'Constructs built', surveil: 'Surveils', recall: 'Cards Recalled', pilePlay: 'Played from discard', delve: 'Delves', entomb: 'Entombs', destroyed: 'Your cards destroyed', willSpent: 'Will spent', resurrect: 'Resurrects' }
export const wlbTermLabel = (t: WlbTerm): string => ('own' in t ? KW_WORD[t.own] : 'type' in t ? TYPE_WORD[t.type] ?? t.type : 'cost' in t ? `Cards costing ${t.cost}+` : 'crypt' in t ? 'Cards in your Crypt' : DEED_WORD[t.did])
/** pid did one of the things a commander may ask for. */
export function wlbDid(st: DcState, pid: string, deed: string) {
  const p = st.players[pid]
  if (p && wlbOn(st)) p.wlbDid = { ...p.wlbDid, [deed]: (p.wlbDid?.[deed] ?? 0) + 1 }
}
export const wlbUnlocked = (st: DcState, pid: string, cmd: string): boolean => { const u = wlbUnlock(st, pid, cmd); return u.have >= u.need }
/** Every commander a Balanced player may call (War of Light's twelve; a card cut by the overlay, copies 0, is not offered). */
export const wlbCommanderIds = (): string[] => WL_COMMANDERS.filter(c => c.copies > 0).map(c => c.id)
/** What calling this commander costs pid: its cost and their tax (knock-outs, Volthoom). */
export const wlbCallCost = (st: DcState, pid: string, cmd: string): number => cardOf(cmd).cost + (st.players[pid]?.cmdTax ?? 0)

/** Calling a commander clears pid's Punches and Vulnerabilities out of the game (not a destroy: no Will, no Crypt). The
 *  cards cleared. */
export function wlbClear(st: DcState, pid: string): string[] {
  const p = P(st, pid)
  const starter = (c: string) => baseId(c) === 'punch' || baseId(c) === 'vulnerability'
  const out: string[] = []
  const take = (list: string[]) => { for (const c of list.filter(starter)) if (remove(list, c)) out.push(c) }
  take(p.deck); take(p.hand); take(p.discard)
  if (st.turn?.pid === pid) take(st.turn.played)
  st.destroyed.push(...out)
  return out
}

// ── Firebase ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The Balanced fields a player's normalised seat keeps (Firebase drops empty ones; never undefined). */
export const wlbPlayerFields = (p: DcPlayer): Partial<DcPlayer> => {
  const mad = p.wlbMad ? (Object.values(p.wlbMad) as string[]) : []
  return {
    ...(p.wlbWill ? { wlbWill: p.wlbWill } : {}),
    ...(mad.length ? { wlbMad: mad } : {}),
    ...(p.wlbRecalled ? { wlbRecalled: p.wlbRecalled } : {}),
    ...(p.wlbCmd ? { wlbCmd: p.wlbCmd } : {}),
    ...(p.wlbDid && Object.keys(p.wlbDid).length ? { wlbDid: p.wlbDid } : {}),
  }
}
