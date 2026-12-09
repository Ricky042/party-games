// What the TAP and ON bars and the commander's place show (PillBars.tsx), from the game: no rules here, only which
// cards go where. TAP: an in-play card with something to press (an Ongoing card's ability, The Unburied in your pile), and
// War of Light's Super-Villain passive when it's one you press (the Butcher, the Anti-Monitor: they come first);
// ON: an in-play card that just works, a Haunt in your Crypt (Blackest Night), a card that works from your pile (War
// of Light's Sapphire Crystal). A War of Light commander has its own place, never a pill.
import type { DcState } from '../../types/dc'
import { WL_RULES, abilityUsed, wolWent, baseId, cardOf, dcAbilities, wolAmHealth, wolCallCost, wolCommanderInst, wolStolenFrom, hauntWent } from '../../utils/dcLogic'
import type { DcAbility } from '../../utils/dc/jld'
import { wlCardOrNull, wlInfo } from '../../data/dcWolCards'
import { SR_NO_HOUSE } from '../../data/dcSaltroadCards'
import type { CmdPlaceData, OnPillData, TapKind, TapPillData } from './PillBars'
import { cmdShort, pillWords } from './pills'
import { batteryOf, forgeOn, forgeWent } from '../../utils/dc/forge'
import { forgeLineText } from '../../data/dcForgeLines'
import { wlbOn } from '../../utils/dc/wolPatch'
import { isConstruct, wlbCommanderIds, wlbCallCost, wlbTrophies, wlbUnlock } from '../../utils/dc/wolb'
import { wolSlots } from '../../utils/dc/wol'
import type { BatteryData, CommanderRow } from './Battery'
import { SR_RULES, cachedOn, camelsOf, caravanOf, isBoon, masterOf, srOn } from '../../utils/dc/saltroad'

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

/** The passive's pill: what it says on the bar, in its note and on the tray's button. */
function passivePill(gs: DcState, me: string, a: DcAbility): TapPillData | null {
  const base = { key: a.key, inst: a.source, ability: a.key, ready: a.ready }
  if (a.key === 'pv:feed') {
    const used = !!gs.turn?.mem?.['pv:feed']
    return { ...base, name: 'FEED HIM', fx: `+${WL_RULES.feedPower} Power`, kind: used ? 'used' : 'once', passive: {
      sub: 'The Butcher’s passive', press: `FEED HIM · +${WL_RULES.feedPower}`,
      text: `Once on your turn: destroy a card from your hand for +${WL_RULES.feedPower} Power. He costs 1 more each time anyone does.`,
      hint: used ? 'Used this turn · or read the card' : gs.players[me]?.hand.length ? 'Feed him from the tray, then pick the card' : 'No card in your hand to feed him' } }
  }
  if (a.key === 'pv:strike') {
    const left = wolAmHealth(gs)
    return { ...base, name: 'STRIKE HIM', fx: `${left} health`, kind: 'any', passive: {
      sub: 'The Anti-Monitor’s passive', press: 'STRIKE HIM',
      text: `Spend any Power to strike him: it comes off his price for good. ${left} health left.`,
      hint: a.ready ? 'Strike from the tray, then pick how much' : 'Play cards to make Power, then strike' } }
  }
  return null
}

/** Saltroad's TAP pills: Inscribe (each tier you can pay for) and a buy for each Reserve card. Hitch and Reserve are
 *  on the card's own page (the hand, the Bazaar). Pressed like a passive: a note, then the tray's button. */
function srPill(gs: DcState, me: string, a: DcAbility, cmdInst?: string): TapPillData | null {
  const [, kind, arg] = a.key.split(':')
  const base = { key: a.key, ability: a.key, ready: a.ready }
  if (kind === 'inscribe' && cmdInst) {
    const k = Number(arg), cost = SR_RULES.inscribe[k - 1]
    const omens = gs.players[me]?.srOmen ?? 0
    return { ...base, inst: cmdInst, name: 'INSCRIBE', fx: `${cost}→${k}`, kind: 'once', sr: { mark: 'inscribe' }, passive: {
      sub: `Once a turn · you have ${omens} Omen${omens === 1 ? '' : 's'}`, press: `INSCRIBE · +${k} LEGEND`,
      text: `Spend ${cost} Omens for ${k} Legend, kept for good. Once each turn: ${SR_RULES.inscribe.map((n, i) => `${n} Omens for ${i + 1}`).join(', ')}. A Calamity also takes Omens as its toll.`,
      hint: 'Inscribe from the tray' } }
  }
  if (kind === 'buy') {
    const c = cardOf(a.source)
    return { ...base, inst: a.source, name: srShort(c.name), fx: String(c.cost), kind: 'any', sr: { mark: 'reserve', type: c.type, ...(srHouse(a.source) ? { house: srHouse(a.source)! } : {}) }, passive: {
      sub: 'Set aside in your Reserve', press: `BUY FOR ${c.cost}`,
      text: `${c.name}, waiting in your Reserve: buy it at its cost whenever you have the Water.`,
      hint: a.ready ? 'Buy it from the tray' : `${c.cost - (gs.turn?.power ?? 0)} more Water to buy it` } }
  }
  return null
}

/** Saltroad: a card's House, for its pill's glyph (none for a card of no House) */
const srHouse = (inst: string) => {
  const h = SR_NO_HOUSE.has(baseId(inst)) ? undefined : cardOf(inst).wl?.colour
  return h === 'wardens' || h === 'runners' || h === 'embers' || h === 'ledgers' ? h : undefined
}

/** Saltroad: a Master's name for their place's header, the first word that names them ("Ishkar the Pyre-Sworn": ISHKAR,
 *  "The Vizier of Scales": VIZIER), so it reads whole in 68 px. */
const srShort = (name: string) => (name.split(/[\s,]+/).find(w => w && !['Old', 'The', 'the', 'of'].includes(w)) ?? name).toUpperCase()

/** Saltroad's Master's place: the Vow's progress until it is kept (the best so far, p.srVow, as vowText and the seats
 *  read it), the Omens, and the Caravan's camels. */
function srPlace(gs: DcState, me: string): NonNullable<CmdPlaceData['sr']> {
  const m = masterOf(me, gs)
  const p = gs.players[me]
  return { kept: !!p?.srVowKept, at: Math.min(m?.vow.n ?? 0, p?.srVow ?? 0), n: m?.vow.n ?? 0, vow: m?.vow.text ?? '', omens: p?.srOmen ?? 0,
    caravan: caravanOf(gs, me).length, camels: camelsOf(gs, me) }
}

export function barsOf(gs: DcState, me: string, myTurn: boolean, power: number): { tap: TapPillData[]; on: OnPillData[]; cmd: CmdPlaceData | null } {
  const p = gs.players[me]
  if (!p) return { tap: [], on: [], cmd: null }
  const abilities = myTurn ? dcAbilities(gs, me) : []
  const cmdInst = gs.wol ? wolCommanderInst(gs, me) : undefined
  const tap: TapPillData[] = []
  const on: OnPillData[] = []
  for (const a of abilities) {
    const pill = a.key.startsWith('pv:') ? passivePill(gs, me, a) : a.key.startsWith('sr:') ? srPill(gs, me, a, cmdInst) : null
    if (pill) tap.push(pill)
  }
  // Saltroad: the Reserve's buys come first, after a passive's pill, so RESERVE is never behind the bar's sideways scroll
  // (two Inscribe tiers filled a 375 phone's bar on their own)
  if (srOn(gs)) {
    const rank = (k: string) => (k.startsWith('pv:') ? 0 : k.startsWith('sr:buy:') ? 1 : 2)
    tap.sort((a, b) => rank(a.key) - rank(b.key))
  }
  for (const inst of p.locations) {
    if (inst === cmdInst) continue
    // Saltroad, Ul-Qamar risen: your own Boon is off (you use the one on your left, in the Master's place)
    if (srOn(gs) && isBoon(inst) && wolStolenFrom(gs, me)) continue
    const id = baseId(inst)
    const c = cardOf(inst)
    const [name, fx0] = pillWords(id, c.name, c.text)
    // Saltroad: the Water Cached on a Caravan card
    const fx = srOn(gs) && cachedOn(gs, inst) ? `${fx0} · ${cachedOn(gs, inst)} Water cached` : fx0
    const kind = tapKind(id)
    const house = srOn(gs) ? srHouse(inst) : undefined
    if (kind && !(id === 'utilityBelt' && !abilities.some(a => a.source === inst))) {
      const a = abilities.find(x => x.source === inst && x.key.startsWith('use:'))
      const used = kind !== 'any' && abilityUsed(gs, inst)
      tap.push({ key: inst, inst, name, fx, kind: used ? 'used' : kind, ability: a?.key ?? 'use:' + inst, ready: !!a?.ready })
    } else if (wlbOn(gs)) continue
    else if (wlInfo(id)?.on && wolWent(gs, inst)) on.unshift({ key: inst, inst, name, fx: fx + ' ✓ went off', icon: 'type', type: c.type, kind: 'lit', ...(house ? { house } : {}) })
    else on.push({ key: inst, inst, name, fx, icon: 'type', type: c.type, kind: 'plain', ...(house ? { house } : {}) })
  }
  // War of Light Balanced, a beaten Super-Villain's button (Darkseid, the Controllers, Lex Luthor) works from your trophies, outside the Battery's slots
  if (wlbOn(gs)) for (const inst of wlbTrophies(gs, me)) {
    const id = baseId(inst)
    const kind = tapKind(id)
    if (!kind) continue
    const c = cardOf(inst)
    const [name, fx] = pillWords(id, c.name, c.text)
    const a = abilities.find(x => x.source === inst && x.key.startsWith('use:'))
    tap.push({ key: inst, inst, name, fx, kind: kind !== 'any' && abilityUsed(gs, inst) ? 'used' : kind, ability: a?.key ?? 'use:' + inst, ready: !!a?.ready })
  }
  // Lantern Forge: the cards in your Battery, lit once their line has gone off this turn
  if (forgeOn(gs)) for (const inst of batteryOf(gs, me)) {
    const c = cardOf(inst)
    const name = pillWords(baseId(inst), c.name, c.text)[0]
    const fx = forgeLineText(baseId(inst)).replace(/[.]$/, '')
    if (forgeWent(gs, inst)) on.unshift({ key: 'b:' + inst, inst, name, fx: fx + ' ✓ went off', icon: 'battery', type: c.type, kind: 'lit' })
    else on.push({ key: 'b:' + inst, inst, name, fx, icon: 'battery', type: c.type, kind: 'plain' })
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
    // Saltroad, Ul-Qamar: the Boon on your left works for you once its owner has unlocked it
    const lender = srOn(gs) ? wolStolenFrom(gs, me) : undefined
    const inPlay = lender ? (gs.players[lender]?.locations ?? []).some(l => baseId(l) === id) : p.locations.includes(cmdInst)
    const stolen = wolStolenFrom(gs, me)
    const active = !!card?.wl?.use
    const state: CmdPlaceData['state'] = !inPlay ? 'wait' : !active ? 'on' : abilityUsed(gs, lender ? `${id}#${lender}` : cmdInst) ? 'used' : 'once'
    cmd = {
      inst: cmdInst, cardId: id, short: cmdShort(id)?.[0] ?? (srOn(gs) ? srShort(card?.name ?? '') : (card?.name ?? '').toUpperCase()), corps: card?.wl?.colour ?? 'yellow', state, cost,
      ko: p.cmdKo ?? 0, can: myTurn && power >= cost, need: Math.max(0, cost - power),
      // Volthoom: the commander of the player on your left (Stolen Rings); Ul-Qamar: the Boon on your left
      ...(stolen ? { stolen: gs.players[stolen]?.name ?? '' } : {}),
      ...(srOn(gs) ? { sr: srPlace(gs, me) } : {}),
    }
  }
  return { tap, on, cmd }
}

/** War of Light Balanced: the Battery's three slots (your Constructs, oldest first, lit when their line went off, used when
 *  their button has been pressed), your Locations as chips, your Will and the commanders you could call now. */
export function batteryOf2(gs: DcState, me: string, myTurn: boolean, power: number): BatteryData {
  const p = gs.players[me]
  const abilities = myTurn ? dcAbilities(gs, me) : []
  const slots = (p?.locations ?? []).filter(isConstruct).map(inst => {
    const c = cardOf(inst)
    const kind = tapKind(baseId(inst))
    const a = abilities.find(x => x.source === inst && x.key.startsWith('use:'))
    return { inst, id: baseId(inst), name: c.name, fx: pillWords(baseId(inst), c.name, c.text)[1], corps: (wlCardOrNull(baseId(inst))?.wl?.colour ?? 'green') as BatteryData['slots'][0]['corps'], type: c.type,
      lit: !!wlInfo(baseId(inst))?.on && wolWent(gs, inst), ready: !!a?.ready, used: !!kind && kind !== 'any' && abilityUsed(gs, inst) }
  })
  const locations = (p?.locations ?? []).filter(l => cardOf(l).type === 'location').map(inst => ({ inst, id: baseId(inst), name: cardOf(inst).name, type: cardOf(inst).type }))
  // the Super-Villains you have beaten: they work every turn outside the slots (a ready dot when a button is live, lit when a line went off)
  const villains = wlbTrophies(gs, me).map(inst => {
    const id = baseId(inst), kind = tapKind(id), a = abilities.find(x => x.source === inst && x.key.startsWith('use:'))
    return { inst, id, name: cardOf(inst).name, vp: cardOf(inst).vp ?? 0, corps: (wlCardOrNull(id)?.wl?.colour ?? 'black') as BatteryData['slots'][0]['corps'],
      lit: !!wlInfo(id)?.on && wolWent(gs, inst), ready: !!a?.ready, used: !!kind && kind !== 'any' && abilityUsed(gs, inst) }
  })
  const rows = wlbCommanderRows(gs, me, myTurn, power)
  const cInst = p?.wlbCmd ? p.wlbCmd + '#' + me : ''
  const cmdIn = !!cInst && (p?.locations ?? []).includes(cInst)
  const cKind = cmdIn ? tapKind(baseId(cInst)) : undefined
  const cmd = cmdIn ? { inst: cInst, id: baseId(cInst), name: cardOf(cInst).name, corps: (wlCardOrNull(baseId(cInst))?.wl?.colour ?? 'green') as BatteryData['slots'][0]['corps'],
    ready: !!abilities.find(x => x.source === cInst && x.key.startsWith('use:'))?.ready, used: !!cKind && cKind !== 'any' && abilityUsed(gs, cInst), once: !!cKind } : undefined
  return { slots, max: wolSlots(gs, me), locations, villains, ...(cmd ? { cmd } : {}), called: !!p?.wlbCmd, callable: rows.filter(r => r.state === 'open' && r.unlocked && r.cost <= power && myTurn).length }
}

/** War of Light Balanced: every commander with its unlock's progress, the cost to call it and whether CALL is live. */
export function wlbCommanderRows(gs: DcState, me: string, myTurn: boolean, power: number): CommanderRow[] {
  const p = gs.players[me]
  if (!p) return []
  const abilities = myTurn ? dcAbilities(gs, me) : []
  const ids = p.wlbCmd ? [p.wlbCmd, ...wlbCommanderIds().filter(id => id !== p.wlbCmd)] : wlbCommanderIds()
  return ids.map(id => {
    const inst = id + '#' + me
    const card = wlCardOrNull(id)
    const u = wlbUnlock(gs, me, inst)
    const cost = wlbCallCost(gs, me, inst)
    const ready = !!abilities.find(a => a.key === 'call:' + inst)?.ready
    const state: CommanderRow['state'] = !p.wlbCmd ? 'open' : p.wlbCmd === id ? 'mine' : 'shut'
    return { id, inst, name: card?.name ?? id, short: cmdShort(id)?.[0] ?? (card?.name ?? '').toUpperCase(), corps: card?.wl?.colour ?? 'green', words: cmdShort(id)?.[1] ?? '', kw: u.kw, have: u.have, need: u.need, terms: u.terms.map(({ label, have, need }) => ({ label, have, need })),
      unlocked: u.have >= u.need, cost, ready, short_: Math.max(0, cost - power), state, inPlay: p.locations.includes(inst) }
  })
}
