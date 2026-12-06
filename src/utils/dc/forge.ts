// War of Light: Lantern Forge (docs/games/dc-war-of-light-forge.md): War of Light's own cards as an engine builder
// (st.wol with st.wlPool 'forge'). Each player has a Battery (DcPlayer.wlBattery), a zone of its own: on your turn a
// hand card with a Battery line (src/data/dcForgeLines.ts) may be charged into it instead of played. Its effect doesn't
// happen; its line then goes off every turn it stays there, set off by War of Light's own keywords (Devour, Madness,
// Undying plays, Resurrect, Dredge, Mill / Delirium / Tithe met, a colour played, a charge). wol.ts's fire() reads the
// Battery's lines beside the Ongoing cards' (forgeSources).
//
// The Battery is not `locations`: a charged card has no Ongoing power, no Defense, and nothing reaches it (Relic, the
// Anti-Monitor, Superboy-Prime, aimed Attacks). It is owned (it scores its printed VP) and never in the deck.
//
// wol.ts imports this module and this module imports wol.ts: neither uses the other at its top level.
import type { DcAnswer, DcCont, DcPlayer, DcState } from '../../types/dc'
import type { WlTrigger } from '../../data/dcWolCards'
import { wlCardOrNull } from '../../data/dcWolCards'
import { FORGE_LINES, forgeLine } from '../../data/dcForgeLines'
import { P, ask, baseId, canAct, cardOf, clone, log, picked, remove, run } from './core'
import { bnBump, bnMem } from './bn'
import { wolFire, wolSvExtra } from './wol'
import { passiveSvBase, wolDark } from './wolPassives'
import { srOpsYield } from './saltroad'

export const forgeOn = (st: { wlPool?: string }): boolean => st.wlPool === 'forge'

/** Lantern Forge's numbers (the sim may patch them). */
export const FORGE_RULES = {
  /** cards a Battery holds to start with, and the most it can hold (each charged Central Battery holds one more) */
  slots: 4, slotMax: 6,
  /** how often a Battery line with no printed limit goes off a turn */
  trigLimit: 1,
}

const ownTurn = (st: DcState, pid: string) => !!pid && !!st.turn && st.turn.pid === pid && !st.turn.ending

/** pid's Battery. */
export const batteryOf = (st: DcState, pid: string): string[] => st.players[pid]?.wlBattery ?? []
/** How many cards pid's Battery holds: 4, one more for each charged card that says so, 6 at most. */
export const batterySlots = (st: DcState, pid: string): number =>
  Math.min(FORGE_RULES.slotMax, FORGE_RULES.slots + batteryOf(st, pid).reduce((n, c) => n + (forgeLine(baseId(c))?.slots ?? 0), 0))
/** A card that has a Battery line. */
export const hasLine = (inst: string) => !!FORGE_LINES[baseId(inst)]
/** A hand card pid may charge now: it has a line, it's their own turn, and it isn't borrowed from a foe's Crypt. */
export const canCharge = (st: DcState, pid: string, inst: string): boolean =>
  forgeOn(st) && ownTurn(st, pid) && hasLine(inst) && (st.players[pid]?.hand ?? []).includes(inst) && !(st.turn?.wlBorrowed ?? []).some(b => b.startsWith(inst + '|'))

/** For fire(): the Battery's lines, as [card, triggers] pairs (a dark colour's lines are silent). */
export function forgeSources(st: DcState, pid: string): [string, WlTrigger[]][] {
  if (!forgeOn(st)) return []
  return batteryOf(st, pid).filter(c => !wolDark(st, c)).flatMap(c => {
    const line = forgeLine(baseId(c))
    return line?.on.length ? [[c, line.on] as [string, WlTrigger[]]] : []
  })
}
/** Whether a Battery card's line already went off this turn (the screen's ✓). */
export const forgeWent = (st: DcState, inst: string): boolean =>
  (forgeLine(baseId(inst))?.on ?? []).some((_, i) => bnMem(st, `tb:${inst}:${i}`) > 0)

/** Charge a hand card into pid's Battery: its effect doesn't happen (it isn't played or discarded). "When you charge
 *  another card" lines go off; an over-full Battery asks for a DISCHARGE. False when it can't be charged. */
export function forgeCharge(st: DcState, pid: string, inst: string): boolean {
  if (!canCharge(st, pid, inst)) return false
  const p = P(st, pid)
  if (!remove(p.hand, inst)) return false
  p.wlBattery = [...(p.wlBattery ?? []), inst]
  p.wlCharges = (p.wlCharges ?? 0) + 1
  log(st, 'keyword', pid, inst, undefined, { note: 'charge' })
  bnBump(st, 'charged')
  wolFire(st, pid, 'charge', { except: inst })
  askDischarge(st, pid)
  return true
}

/** A Battery over its slots sends a card to the discard pile (asked again while it still is: a Central Battery may go). */
function askDischarge(st: DcState, pid: string) {
  const b = batteryOf(st, pid)
  if (b.length <= batterySlots(st, pid)) return
  ask(st, '_fg', pid, { [pid]: { kind: 'choose', min: 1, max: 1, cards: [...b], verb: 'DISCHARGE',
    text: `Your Battery is full (${batterySlots(st, pid)} cards). Discharge one of its cards to your discard pile.` } },
  { card: '_fg', step: 'discharge', by: pid })
}

/** The '_fg' step: the card discharged goes to the discard pile. */
export function forgeStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>): boolean {
  if (cont.card !== '_fg') return false
  const by = cont.by
  if (cont.step === 'discharge') {
    const c = picked(cont, answers, by)[0]
    const p = P(st, by)
    if (c && p.wlBattery && remove(p.wlBattery, c)) {
      p.discard.push(c)
      log(st, 'discard', by, c, undefined, { from: 'locations' })
    }
    askDischarge(st, by)
  }
  return true
}

/** The start of pid's turn (after the turn-start lines): the Dredges made in their last clean-up draw count now. */
export function forgeBegan(st: DcState, pid: string) {
  if (!forgeOn(st)) return
  const p = st.players[pid]
  if (!p?.wlDredged) return
  delete p.wlDredged
  wolFire(st, pid, 'dredge')
}

/** A Dredge made by pid: on their own turn its lines go off; in their clean-up draw it is banked for their next turn. */
export function forgeDredged(st: DcState, pid: string) {
  if (!forgeOn(st) || !st.turn || st.turn.pid !== pid) return
  if (!st.turn.ending) { wolFire(st, pid, 'dredge'); return }
  const p = P(st, pid)
  p.wlDredged = (p.wlDredged ?? 0) + 1
}

/** The Forge fields a player's normalised seat keeps (Firebase drops empty ones). */
export const forgePlayerFields = (p: DcPlayer): Partial<DcPlayer> => {
  const b = p.wlBattery ? (Object.values(p.wlBattery) as string[]) : []
  return {
    ...(b.length ? { wlBattery: b } : {}),
    ...(p.wlCharges ? { wlCharges: p.wlCharges } : {}),
    ...(p.wlDredged ? { wlDredged: p.wlDredged } : {}),
  }
}

// ── Moves ───────────────────────────────────────────────────────────────────────────────────────────────────────

export interface ForgeMove { key: string; source: string; label: string; ready: boolean }

/** The charges pid can make now (shown beside the abilities; the card sheet's CHARGE button). */
export function forgeMoves(st: DcState, pid: string): ForgeMove[] {
  if (!forgeOn(st) || !canAct(st, pid) || !ownTurn(st, pid)) return []
  return [...new Set(P(st, pid).hand)].filter(c => canCharge(st, pid, c))
    .map(c => ({ key: `fg:charge:${c}`, source: c, label: `Charge ${cardOf(c).name} into your Battery`, ready: true }))
}

/** Make one of forgeMoves' moves: a new state, or null. */
export function forgeMove(st: DcState, pid: string, key: string): DcState | null {
  const [, kind, arg] = key.split(':')
  if (kind !== 'charge' || !forgeMoves(st, pid).some(m => m.key === `fg:charge:${arg}`)) return null
  const s: DcState = clone(st)
  if (!forgeCharge(s, pid, arg)) return null
  run(s)
  return s
}

// ── The bots ────────────────────────────────────────────────────────────────────────────────────────────────────

/** What in pid's cards feeds each trigger, as a token looked for in a card's data. */
const FEEDS: Partial<Record<WlTrigger['when'], RegExp>> = {
  madness: /"madness"/, pilePlay: /"undying"|"from":"pile"/, devour: /"k":"devour"/, destroyed: /"k":"devour"|"k":"destroy"/,
  resurrect: /"k":"resurrect"/, dredge: /"dredge"/, mill: /"k":"mill"|"k":"surveil"|"k":"discard"/, discard: /"k":"discard"|"madness"/,
  surveil: /"k":"surveil"/,
}
const KW_FEEDS: Record<string, RegExp> = { mill: /"mill":\d/, delirium: /"delirium":\d/, tithe: /"tithe":\d/, evolved: /"evolved":\d/ }

/** For the bots: what a card's Battery line is worth over the turns left, in Power, given the cards pid owns: each
 *  trigger's yield, times how likely their deck sets it off (the share of their cards that feed it), times the turns
 *  left (6 at most), at 0.7. A slot is worth 1.5. */
export function forgeLineWorth(st: DcState, pid: string, inst: string): number {
  const line = forgeLine(baseId(inst))
  if (!line) return 0
  const p = st.players[pid]
  const owned = p ? [...p.deck, ...p.hand, ...p.discard] : []
  const share = (re: RegExp) => {
    if (!owned.length) return 0
    let n = 0
    for (const c of owned) { const wl = wlCardOrNull(baseId(c))?.wl; if (wl && re.test(JSON.stringify(wl))) n += 1 }
    return n / owned.length
  }
  let y = 1.5 * (line.slots ?? 0)
  for (const tr of line.on) {
    let odds: number
    if (tr.when === 'turnStart') odds = 1
    else if (tr.when === 'charge') odds = 0.3
    else if (tr.when === 'play') odds = tr.house ? Math.min(1, 4 * owned.filter(c => cardOf(c).wl?.colour === tr.house).length / Math.max(1, owned.length)) : 1
    else if (tr.when === 'met') odds = Math.min(1, 0.2 + 3 * share(KW_FEEDS[tr.kw ?? ''] ?? /$^/))
    else odds = Math.min(1, 0.2 + 3 * share(FEEDS[tr.when] ?? /$^/))
    const lim = tr.limit ?? 1
    y += srOpsYield(tr.ops) * odds * (lim > 1 ? 1 + 0.5 * (Math.min(lim, 3) - 1) : 1)
  }
  const svLeft = st.superVillains.length
  const left = Math.max(2, Math.min(8, 2 * svLeft))
  return y * Math.min(6, left) * 0.7
}

/** For the bots: the hand card best charged now, or null. A card is charged when its Battery worth beats playing it by
 *  1 or more; never when playing it is what reaches the Super-Villain's price this turn; into a full Battery only when it
 *  beats the weakest charged card by 1.5 too. */
export function forgeBestCharge(st: DcState, pid: string): string | null {
  const p = P(st, pid)
  const power = st.turn?.power ?? 0
  const sv = st.superVillains[0]
  const price = sv ? (passiveSvBase(st) ?? cardOf(sv).cost) + wolSvExtra(st, pid).n - (st.turn?.svDiscount ?? 0) : Infinity
  const full = batteryOf(st, pid).length >= batterySlots(st, pid)
  const weakest = full ? Math.min(...batteryOf(st, pid).map(c => forgeLineWorth(st, pid, c))) : 0
  let best: string | null = null, bestGain = 1
  for (const c of new Set(p.hand)) {
    if (!canCharge(st, pid, c)) continue
    const fx = srOpsYield(wlCardOrNull(baseId(c))?.wl?.fx)
    if (fx > 0 && power < price && power + fx >= price) continue
    const worth = forgeLineWorth(st, pid, c)
    if (full && worth < weakest + 1.5) continue
    const gain = worth - fx
    if (gain > bestGain) { best = c; bestGain = gain }
  }
  return best
}

/** For the bots: the charge to make in place of `move`, else null. */
export function forgeBotKey(st: DcState, pid: string): string | null {
  if (!forgeOn(st) || !ownTurn(st, pid) || !canAct(st, pid)) return null
  const c = forgeBestCharge(st, pid)
  return c ? `fg:charge:${c}` : null
}

/** For the bots: the Battery card to discharge (the one worth least). */
export const forgeWorstCharged = (st: DcState, pid: string, cards: string[]): string | undefined =>
  [...cards].sort((a, b) => forgeLineWorth(st, pid, a) - forgeLineWorth(st, pid, b))[0]

/** For a bot's DISCHARGE answer (which sees only the cards): a Battery line's own worth, its yield a turn and its slots. */
export const forgeLineBase = (inst: string): number => {
  const line = forgeLine(baseId(inst))
  return line ? 1.5 * (line.slots ?? 0) + line.on.reduce((n, tr) => n + srOpsYield(tr.ops) * Math.min(3, tr.limit ?? 1) * (tr.when === 'turnStart' ? 1 : 0.6), 0) : 0
}
