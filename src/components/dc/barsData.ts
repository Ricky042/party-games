// What the TAP and ON bars and the commander's place show (PillBars.tsx), from the game: no rules here, only which
// cards go where. TAP: an in-play card with something to press (an Ongoing card's ability, The Unburied in your pile);
// ON: an in-play card that just works, a Haunt in your Crypt (Blackest Night), a card that works from your pile (War
// of Light's Sapphire Crystal). A War of Light commander has its own place, never a pill.
import type { DcState } from '../../types/dc'
import { abilityUsed, baseId, cardOf, dcAbilities, wolCallCost, wolCommanderInst, wolStolenFrom, hauntWent } from '../../utils/dcLogic'
import { wlCardOrNull, wlInfo } from '../../data/dcWolCards'
import type { CmdPlaceData, OnPillData, TapKind, TapPillData } from './PillBars'
import { CMD_SHORT, pillWords } from './pills'

/** Blackest Night's (and the revised base set's) Ongoing cards with a button: what it costs (✕ destroys the card). */
const BN_TAP: Record<string, TapKind> = {
  bnPrecognition: 'once', bnBlackMarket: 'once', bnMadLove: 'once', bnRisingDead: 'destroy', bnZsasz: 'any', bnKobra: 'once', bnEclipso: 'once',
  bnBlackLanternBattery: 'destroy', bnMountJustice: 'once', bnIcebergLounge: 'once', utilityBelt: 'once',
}

/** A card's button kind, or null when it just works. */
function tapKind(id: string): TapKind | null {
  const use = wlInfo(id)?.use
  if (use) return use.any ? 'any' : use.cost.k === 'self' ? 'destroy' : 'once'
  return BN_TAP[id] ?? null
}

const HAUNT = /Haunt —/

export function barsOf(gs: DcState, me: string, myTurn: boolean, power: number): { tap: TapPillData[]; on: OnPillData[]; cmd: CmdPlaceData | null } {
  const p = gs.players[me]
  if (!p) return { tap: [], on: [], cmd: null }
  const abilities = myTurn ? dcAbilities(gs, me) : []
  const cmdInst = gs.wol ? wolCommanderInst(gs, me) : undefined
  const tap: TapPillData[] = []
  const on: OnPillData[] = []
  for (const inst of p.locations) {
    if (inst === cmdInst) continue
    const id = baseId(inst)
    const c = cardOf(inst)
    const [name, fx] = pillWords(id, c.name)
    const kind = tapKind(id)
    if (kind && !(id === 'utilityBelt' && !abilities.some(a => a.source === inst))) {
      const a = abilities.find(x => x.source === inst && x.key.startsWith('use:'))
      const used = kind !== 'any' && abilityUsed(gs, inst)
      tap.push({ key: inst, inst, name, fx, kind: used ? 'used' : kind, ability: a?.key ?? 'use:' + inst, ready: !!a?.ready })
    } else on.push({ key: inst, inst, name, fx, icon: 'type', type: c.type, kind: 'plain' })
  }
  // Blackest Night: The Unburied works from your pile: its button is on the discard gauge and in the pile sheet (Round B 17)
  // Blackest Night: the Haunts in your Crypt
  if (gs.bn) for (const inst of p.crypt ?? []) {
    const c = cardOf(inst)
    if (!HAUNT.test(c.text)) continue
    const [name, fx] = pillWords(baseId(inst), c.name)
    // 15: one that went off this turn is lit, first in ON, saying so; it goes back to its place next turn
    if (hauntWent(gs, inst)) on.unshift({ key: 'h:' + inst, inst, name, fx: fx + ' ✓ went off', icon: 'haunt', type: c.type, kind: 'lit' })
    else on.push({ key: 'h:' + inst, inst, name, fx, icon: 'haunt', type: c.type, kind: 'haunt' })
  }
  // War of Light: a card that works from your pile (Sapphire Crystal)
  if (gs.wol) for (const inst of new Set(p.discard)) {
    if (!wlInfo(baseId(inst))?.pile) continue
    const [name, fx] = pillWords(baseId(inst), cardOf(inst).name)
    on.push({ key: 'p:' + inst, inst, name, fx, icon: 'pile', type: cardOf(inst).type, kind: 'haunt' })
  }
  let cmd: CmdPlaceData | null = null
  if (cmdInst) {
    const id = baseId(cmdInst)
    const card = wlCardOrNull(id)
    const cost = wolCallCost(gs, me) ?? 0
    const inPlay = p.locations.includes(cmdInst)
    const stolen = wolStolenFrom(gs, me)
    const active = !!card?.wl?.use
    const state: CmdPlaceData['state'] = !inPlay ? 'wait' : !active ? 'on' : abilityUsed(gs, cmdInst) ? 'used' : 'once'
    cmd = {
      inst: cmdInst, cardId: id, short: CMD_SHORT[id]?.[0] ?? (card?.name ?? '').toUpperCase(), corps: card?.wl?.colour ?? 'yellow', state, cost,
      ko: p.cmdKo ?? 0, can: myTurn && power >= cost, need: Math.max(0, cost - power),
      // Volthoom: the commander of the player on your left (Stolen Rings)
      ...(stolen ? { stolen: gs.players[stolen]?.name ?? '' } : {}),
    }
  }
  return { tap, on, cmd }
}
