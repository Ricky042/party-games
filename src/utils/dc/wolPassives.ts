// War of Light: the Super-Villains' passives (docs/games/dc-war-of-light.md, decision 470). While a Super-Villain is the
// face-up top one (st.wol && st.svFaceUp && st.superVillains[0]) his passive is active. It ends the moment he is
// defeated (wolDefeated calls `onLeave` first) and a new villain's starts when he is turned over (base.ts, 'refill'),
// so nothing is active between a defeat and the reveal.
//
// The engine never names a villain: it calls the generic functions at the bottom (passiveSvBase, passiveAbilities,
// passiveActivate, passiveTurnEnd, passiveClaimSwept, passiveLeave, passiveStep). A villain is one entry of PASSIVES,
// keyed by the card's id; a new one only needs an entry and a line in PASSIVE_OF. Ability keys start 'pv:'; a step
// asked for carries `data.pv`, the passive's id, so it finds its way back here.
// Imports only core, bn and the data: core imports wol.ts, which imports this, so everything here runs inside functions.
import type { DcAnswer, DcCont, DcLogEntry, DcState } from '../../types/dc'
import { WL_VP, WL_HEROES, wlCommander } from '../../data/dcWolCards'
import { P, ask, baseId, cardOf, destroy, foesOf, gain as gainCard, log, picked, remove, optionOf, turnOf } from './core'
import { bnBump, bnMem } from './bn'
import type { DcAbility } from './jld'

/** The passives' numbers, in one place: merged into WL_RULES (wol.ts) so a simulator patch can change them. */
export const WL_PASSIVE_RULES = {
  /** The Butcher: Power for a card destroyed from your hand, once a turn */
  feedPower: 3,
  /** Atrocitus: Power for each Weakness played (it goes to the player on your left) */
  plaguePower: 2,
  /** Superboy-Prime: more Power than this made in a turn and the dearest card gained is destroyed */
  tantrumOver: 10,
  /** Agent Orange: the Line-Up's slots while he is on top (the 5th isn't refilled) */
  hoardLineUp: 4,
  /** Agent Orange: the cards from under him the player who beats him takes (the rest go back to their owners) */
  hoardTake: 2,
  /** The Anti-Monitor: his health for each player in the game, in Power; his price is that less the damage dealt */
  amHealthPer: 11,
  /** Parallax: every parallaxEvery-th Power a player makes goes to the player who made the least */
  parallaxEvery: 5,
  /** The Anti-Monitor: VP for each other player tied for the most damage when he falls */
  amAssistVp: 4,
  /** Nekron: VP to a foe for each card bought out of their Crypt */
  graveVp: 1,
  /** Krona: the card that makes the clock strike (the cards played by anyone) */
  kronaClock: 24,
  /** Relic: he costs this much less for each different colour you played this turn */
  relicOff: 2,
}

type Rules = typeof WL_PASSIVE_RULES
/** The rules as the engine reads them now (wol.ts's WL_RULES, which a patch changes, holds the same keys). */
let rules: () => Rules = () => WL_PASSIVE_RULES
/** wol.ts hands over its merged WL_RULES, so a patch to it reaches here. */
export function wolPassiveRulesFrom(get: () => Rules) { rules = get }

export interface Passive {
  /** the price base in place of the printed cost (the surcharge and discount are added after) */
  svBase?: (st: DcState) => number
  /** abilities on the screen for pid (their keys start 'pv:') */
  abilities?: (st: DcState, pid: string) => DcAbility[]
  /** pid uses an ability: asks or does it; false when it can't be used */
  activate?: (st: DcState, pid: string, key: string) => boolean
  /** the end of pid's turn, before their hand and played cards go to the discard pile */
  onTurnEnd?: (st: DcState, pid: string) => void
  /** a card swept from the Line-Up: true when the passive keeps it */
  claimSwept?: (st: DcState, inst: string) => boolean
  /** the Line-Up's slots that refill while he is on top (5 when unset) */
  lineUp?: number
  /** `sv` was beaten by `by`: before the trophy-or-weapon question */
  onLeave?: (st: DcState, by: string, sv: string) => void
  /** a step this passive asked for; true when it was its own */
  step?: (st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) => boolean
  /** any player may buy a card out of any Crypt (a `DcBuy` from 'crypt'); a foe's Crypt pays its owner `graveVp` */
  buysCrypt?: true
  /** Parallax: every 5th Power made is taken as it is made (wolTithe) */
  tithe?: true
  /** the start of pid's turn (their bank is already paid) */
  onTurnStart?: (st: DcState, pid: string) => void
  /** pid played `inst` (any play: hand, Undying, Crypt, replays; not a commander call), before its effect */
  onPlay?: (st: DcState, pid: string, inst: string) => void
  /** pid's played card `inst` resolves: true when the passive did something in place of its effect */
  resolve?: (st: DcState, pid: string, inst: string) => boolean
  /** chips for the Super-Villain's tile on the screen */
  chips?: (st: DcState) => { text: string; warn?: boolean }[]
}

/** Which passive each Super-Villain has, by card id. */
const PASSIVE_OF: Record<string, string> = {
  wlSvButcher: 'butcher', wlSvAtrocitus: 'atrocitus', wlSvSuperboyPrime: 'superboyPrime', wlSvAgentOrange: 'agentOrange', wlSvAntiMonitor: 'antiMonitor',
  wlSvNekron: 'nekron', wlSvParallax: 'parallax', wlSvKrona: 'krona', wlSvRelic: 'relic', wlSvVolthoom: 'volthoom',
}

/** The colours of a card: its one Lantern colour, none for a colourless card (the base set's, a Weakness, a VP).
 *  A list so a card of two colours would count both. */
export const cardColours = (inst: string): string[] => { const c = inst ? cardOf(inst).wl?.colour : undefined; return c ? [c] : [] }
/** The different colours among the cards played this turn. */
const coloursPlayed = (st: DcState): string[] => [...new Set((st.turn?.playedIds ?? []).flatMap(cardColours))]

const ownTurn = (st: DcState, pid: string) => !!pid && !!st.turn && st.turn.pid === pid && !st.turn.ending
const gain = (st: DcState, pid: string, n: number) => { if (n > 0 && ownTurn(st, pid)) turnOf(st).power += n }
const topId = (st: DcState) => baseId(st.superVillains[0] ?? '')
const isWeakness = (c: string) => cardOf(c).type === 'weakness'
const total = (damage?: Record<string, number>) => Object.values(damage ?? {}).reduce((t, n) => t + (n || 0), 0)
/** The seat on pid's left still in the game. */
const leftSeat = (st: DcState, pid: string) => foesOf(st, pid).find(id => st.players[id] && !st.kicked?.includes(id))
/** The seat on pid's left still in the game (Atrocitus passes there; Volthoom's ring takes its commander). */
export const wolLeftSeat = (st: DcState, pid: string) => leftSeat(st, pid)
/** Blood Plague: the seat a card goes to when pid plays it (a Weakness, with Atrocitus on top); undefined otherwise. */
export const wolPlagueTo = (st: DcState, pid: string, inst: string): string | undefined =>
  wolPassive(st) === 'atrocitus' && isWeakness(inst) ? leftSeat(st, pid) : undefined
/** The seat on pid's right still in the game (Parallax pays it). */
export const wolRightSeat = (st: DcState, pid: string) => rightSeat(st, pid)
/** Superboy-Prime: the card a tantrum would destroy now, the dearest bought or gained this turn, never a Victory Point or
 *  a Super-Villain; ties: the first. Undefined with nothing gained. */
export function wolTantrumPick(st: DcState): string | undefined {
  let worst: string | undefined
  for (const c of st.turn?.gained ?? []) {
    if (baseId(c) === WL_VP.id || cardOf(c).superVillain) continue
    if (!worst || cardOf(c).cost > cardOf(worst).cost) worst = c
  }
  return worst
}
/** The Anti-Monitor's full health: amHealthPer for each player still in the game. */
export const wolAmMax = (st: DcState) => rules().amHealthPer * Math.max(1, st.seatOrder.filter(id => st.players[id] && !st.kicked?.includes(id)).length)
/** The Anti-Monitor's health left: the strikes' damage comes off it. Never below 1 while damage is all there is: a player
 *  voted out lowers his full health, and that alone must not make him free (strikes never take the last point either). */
export const wolAmHealth = (st: DcState) => Math.max(total(st.wlDamage) ? 1 : 0, wolAmMax(st) - total(st.wlDamage))
/** Parallax: the seat that gets a share of pid's Power, the one (not pid) who made the least on their last turn (none yet
 *  counts 0); ties go to the first of them on pid's left. */
export function wolShareTo(st: DcState, pid: string): string | undefined {
  const lp = st.wlLastPower ?? {}
  let to: string | undefined
  for (const id of foesOf(st, pid)) {
    if (!st.players[id] || st.kicked?.includes(id)) continue
    if (to === undefined || (lp[id] ?? 0) < (lp[to] ?? 0)) to = id
  }
  return to
}

const choose = (st: DcState, sv: string, pid: string, cards: string[], n: number, text: string, verb: string, step: string, data: Record<string, unknown>) =>
  ask(st, sv, pid, { [pid]: { kind: 'choose', min: Math.min(n, cards.length), max: Math.min(n, cards.length), cards, text, verb } }, { card: '_wl', step, by: pid, data })

export const PASSIVES: Record<string, Passive> = {
  // ── The Butcher: Feed the Beast ──
  butcher: {
    svBase: st => cardOf(st.superVillains[0]).cost + (st.wlFed ?? 0),
    abilities: (st, pid) => [{
      key: 'pv:feed', source: st.superVillains[0], label: `Feed the Beast: destroy a card in hand, +${rules().feedPower} Power`,
      ready: !bnMem(st, 'pv:feed') && P(st, pid).hand.length > 0,
    }],
    activate: (st, pid, key) => {
      if (key !== 'pv:feed' || bnMem(st, 'pv:feed') || !P(st, pid).hand.length) return false
      bnBump(st, 'pv:feed')
      choose(st, 'wlSvButcher', pid, [...P(st, pid).hand], 1, `The Butcher: feed him a card from your hand. Destroy it for +${rules().feedPower} Power.`, 'DESTROY', 'pv:feed', { pv: 'butcher' })
      return true
    },
    step: (st, cont, answers) => {
      if (cont.step !== 'pv:feed') return false
      const by = cont.by
      const c = picked(cont, answers, by)[0]
      if (c && remove(P(st, by).hand, c)) {
        destroy(st, by, c, 'hand')
        gain(st, by, rules().feedPower)
        st.wlFed = (st.wlFed ?? 0) + 1
      }
      return true
    },
    onLeave: st => { delete st.wlFed },
  },

  // ── Atrocitus: Blood Plague ──
  // Playing a Weakness is the whole of it (the user, 2026-11-28: "i just want to be able to play a weakness and it gives +2
  // and goes into the players pile"): its player gets the Power, and it goes to the discard pile of the player on their left.
  atrocitus: {
    resolve: (st, pid, inst) => {
      const to = wolPlagueTo(st, pid, inst)
      if (!to || !remove(turnOf(st).played, inst)) return false
      P(st, to).discard.push(inst)
      log(st, 'pass', pid, inst, to)
      gain(st, pid, rules().plaguePower)
      return true
    },
  },

  // ── Superboy-Prime: Tantrum ──
  superboyPrime: {
    onTurnEnd: (st, pid) => {
      const t = turnOf(st)
      if (t.power + (t.spent ?? 0) <= rules().tantrumOver) return
      const p = P(st, pid)
      // it goes from wherever it is (put on top of the deck, played); nothing if it has left your cards.
      const worst = wolTantrumPick(st)
      if (!worst) return
      const from = remove(p.discard, worst) ? 'discard' : remove(p.hand, worst) ? 'hand' : remove(p.deck, worst) ? 'deck' : remove(p.locations, worst) ? 'locations' : null
      if (!from) return
      const before = st.logCount
      destroy(st, pid, worst, from === 'deck' ? undefined : from)
      const e = st.log.find((x: DcLogEntry) => x.n > before && x.kind === 'destroy')
      if (e) e.note = 'tantrum'
    },
  },

  // ── Agent Orange: The Hoard ──
  // His First Appearance steals a random card from each hand and puts it under him (st.wlHoard, its owners in st.wlHoardFrom
  // at the same places, wol.ts 'hoardStolen'). While he is on top the Line-Up has hoardLineUp slots. The player who beats him
  // chooses hoardTake of the cards under him; the rest go back to their owners' discard piles (the user, 2026-12-01).
  agentOrange: {
    lineUp: 4,
    onLeave: (st, by) => {
      const hoard = st.wlHoard ?? []
      if (!hoard.length) { delete st.wlHoard; delete st.wlHoardFrom; return }
      const take = rules().hoardTake
      if (hoard.length <= take) {
        P(st, by).discard.push(...hoard)
        for (const c of hoard) log(st, 'take', by, c, undefined, { note: 'hoard' })
        delete st.wlHoard
        delete st.wlHoardFrom
        return
      }
      // the rest waits (still counted as the hoard) until the beater has chosen, after the spoils question
      st.queue.unshift({ k: 'cont', cont: { card: '_wl', step: 'pv:ao', by, data: { pv: 'agentOrange' } } })
    },
    step: (st, cont, answers) => {
      if (cont.step !== 'pv:ao' && cont.step !== 'pv:ao:take') return false
      const by = cont.by
      const hoard = st.wlHoard ?? []
      if (cont.step === 'pv:ao') {
        if (!hoard.length) return true
        choose(st, 'wlSvAgentOrange', by, [...hoard], rules().hoardTake, `Agent Orange's hoard: take ${rules().hoardTake} of these cards into your discard pile. The rest go back to their owners' discard piles.`, 'TAKE', 'pv:ao:take', { pv: 'agentOrange' })
        return true
      }
      const want = rules().hoardTake
      const mine = picked(cont, answers, by).filter(c => hoard.includes(c)).slice(0, want)
      for (const c of hoard) if (mine.length < want && !mine.includes(c)) mine.push(c)
      const from = st.wlHoardFrom ?? []
      const owner = (c: string) => from[(st.wlHoard ?? []).indexOf(c)]
      const back = hoard.filter(c => !mine.includes(c)).map(c => [c, owner(c)] as const)
      for (const c of mine) { P(st, by).discard.push(c); log(st, 'take', by, c, undefined, { note: 'hoard' }) }
      // the rest home again; a card with no owner left (a seat voted out) goes to the bottom of the main deck
      for (const [c, o] of back) {
        if (o && st.players[o] && !st.kicked?.includes(o)) { P(st, o).discard.push(c); log(st, 'take', o, c, undefined, { note: 'hoardBack' }) }
        else st.mainDeck.push(c)
      }
      delete st.wlHoard
      delete st.wlHoardFrom
      return true
    },
  },

  // ── The Anti-Monitor: Raid Boss ──
  antiMonitor: {
    svBase: st => wolAmHealth(st),
    abilities: st => [{
      key: 'pv:strike', source: st.superVillains[0], label: `Raid Boss: strike with your Power (${wolAmHealth(st)} health left)`, paid: true,
      ready: strikeCap(st) >= 1,
    }],
    activate: (st, pid, key) => {
      const cap = strikeCap(st)
      if (key !== 'pv:strike' || cap < 1) return false
      // 1, 2, 3, 5, 8 below what can be spent, and "all" for all of it
      const options = [...[1, 2, 3, 5, 8].filter(n => n < cap).map(n => ({ id: String(n), label: `${n} damage` })), { id: 'all', label: `All: ${cap} damage` }]
      const text = `The Anti-Monitor has ${wolAmHealth(st)} health left. Spend Power to strike him; it comes off his price, and stays off.`
      ask(st, 'wlSvAntiMonitor', pid, { [pid]: { kind: 'option', cards: [], min: 0, max: 0, options, text } }, { card: '_wl', step: 'pv:strike', by: pid, data: { pv: 'antiMonitor' } })
      return true
    },
    step: (st, cont, answers) => {
      if (cont.step !== 'pv:strike') return false
      const by = cont.by
      const o = optionOf(cont, answers, by)
      const cap = strikeCap(st)
      const n = o === 'all' ? cap : Math.min(cap, Number(o) || 0)
      if (n >= 1 && ownTurn(st, by)) {
        turnOf(st).power -= n
        turnOf(st).spent = (turnOf(st).spent ?? 0) + n
        st.wlDamage = { ...(st.wlDamage ?? {}), [by]: (st.wlDamage?.[by] ?? 0) + n }
      }
      return true
    },
    onLeave: (st, by) => {
      const damage = st.wlDamage ?? {}
      const others = st.seatOrder.filter(id => id !== by && st.players[id] && !st.kicked?.includes(id) && (damage[id] ?? 0) > 0)
      const top = Math.max(0, ...others.map(id => damage[id]))
      if (top > 0) for (const id of others) if (damage[id] === top) P(st, id).wlPassVp = (P(st, id).wlPassVp ?? 0) + rules().amAssistVp
      delete st.wlDamage
    },
  },

  // ── Nekron: The Open Graves ──
  nekron: { buysCrypt: true },

  // ── Parallax: The Fear Tithe ──
  // Every 5th Power (parallaxEvery) a player makes is taken off them as it is made (wolTithe, after each action) and goes to
  // the player who made the least on their last turn (wolShareTo), banked in wlBank and paid at the start of their next turn
  // (the user, 2026-12-01: first a fifth sent at the end of the turn, which cost the maker nothing; it replaced Possession).
  parallax: {
    chips: st => { const to = st.turn ? wolShareTo(st, st.turn.pid) : undefined; return to ? [{ text: `TITHE → ${st.players[to]?.name ?? ''}`.trim() }] : [] },
    tithe: true,
  },

  // ── Krona: The Shared Clock ──
  // Every card anyone plays ticks st.wlClock. The card that makes it strike resolves in full, then that player can play no more cards this
  // turn (turn.wlLocked; they still buy, use abilities, cycle and end the turn) and the clock starts again.
  // A turn in which the player played nothing resets it, so stopping one short for ever cannot hold the table.
  krona: {
    chips: st => [{ text: `CLOCK ${st.wlClock ?? 0}/${rules().kronaClock}`, warn: (st.wlClock ?? 0) >= rules().kronaClock - 1 }],
    onPlay: (st, pid) => {
      if (!ownTurn(st, pid)) return
      const n = (st.wlClock ?? 0) + 1
      if (n < rules().kronaClock) { st.wlClock = n; return }
      delete st.wlClock
      turnOf(st).wlLocked = true
      log(st, 'keyword', pid, undefined, undefined, { note: 'clock' })
    },
    onTurnEnd: st => { if (!turnOf(st).playedIds.length) delete st.wlClock },
    onLeave: st => { delete st.wlClock; if (st.turn) delete st.turn.wlLocked },
  },

  // ── Relic: Draining the Spectrum ──
  // The price falls relicOff for each different colour you played this turn (before the surcharge, never below 0). The colours
  // a player played go dark for the next player (st.wlDark, replaced at every clean-up): see wolDark, which wol.ts asks.
  relic: {
    svBase: st => Math.max(0, cardOf(st.superVillains[0]).cost - rules().relicOff * coloursPlayed(st).length),
    chips: st => (st.wlDark?.length ? [{ text: `DARK · ${st.wlDark.map(c => c.toUpperCase()).join(' ')}`, warn: true }] : []),
    onTurnEnd: (st, pid) => {
      const dark = coloursPlayed(st)
      if (dark.length) { st.wlDark = dark; log(st, 'keyword', pid, undefined, undefined, { note: 'dark:' + dark.join(',') }) } else delete st.wlDark
    },
    onLeave: st => { delete st.wlDark },
  },

  // ── Volthoom: Stolen Rings ──
  // Everyone uses the commander of the player on their left (wol.ts commanderOf asks wolStolenFrom). A commander called from the
  // wrong ring goes back beside its player when he is beaten (no tax).
  volthoom: {
    onLeave: st => {
      for (const id of st.seatOrder) {
        const p = st.players[id]
        if (!p) continue
        const own = `${wlOwnCmd(p.hero)}#${id}`
        for (const c of [...p.locations]) if (wlCommander(baseId(c)) && c !== own) remove(p.locations, c)
      }
    },
  },
}

const wlOwnCmd = (hero: string | undefined) => WL_HEROES.find(h => h.id === hero)?.cmd ?? ''

/** Volthoom on top: the seat whose commander pid uses (the player on their left); undefined otherwise. */
export function wolStolenFrom(st: DcState, pid: string): string | undefined {
  if (wolPassive(st) !== 'volthoom') return undefined
  return leftSeat(st, pid)
}

/** Relic: a card whose colour went dark for this turn: its colour keywords are off (wol.ts gates them in one place each). */
export function wolDark(st: DcState, inst: string): boolean {
  const dark = st.wlDark
  return !!st.wol && !!dark?.length && cardColours(inst).some(c => dark.includes(c))
}

/** The seat on pid's right still in the game: the one whose left is pid. */
const rightSeat = (st: DcState, pid: string) => {
  const n = st.seatOrder.length, i = st.seatOrder.indexOf(pid)
  for (let k = 1; k < n; k++) { const id = st.seatOrder[(i - k + n * 2) % n]; if (st.players[id] && !st.kicked?.includes(id)) return id }
  return undefined
}

/** The most Power one strike may spend: what's left, and never the last point of health (the final blow is a normal buy). */
const strikeCap = (st: DcState) => Math.max(0, Math.min(st.turn?.power ?? 0, wolAmHealth(st) - 1))

// ── What the engine calls ───────────────────────────────────────────────────────────────────────────────────────

/** The passive of a Super-Villain card, whether or not it is on top. */
const passiveOfCard = (sv: string): Passive | undefined => PASSIVES[PASSIVE_OF[baseId(sv)] ?? '']

/** The id of the active passive: the Super-Villain on top, face up, in a War of Light game. */
export function wolPassive(st: DcState): string | undefined {
  if (!st.wol || !st.svFaceUp || !st.superVillains?.length) return undefined
  return PASSIVE_OF[topId(st)]
}
const active = (st: DcState): Passive | undefined => PASSIVES[wolPassive(st) ?? '']

/** The top Super-Villain's price before the surcharge, when his passive sets it; null: the printed cost. */
export const passiveSvBase = (st: DcState): number | null => active(st)?.svBase?.(st) ?? null
export const passiveAbilities = (st: DcState, pid: string): DcAbility[] => active(st)?.abilities?.(st, pid) ?? []
export const passiveActivate = (st: DcState, pid: string, key: string): boolean => active(st)?.activate?.(st, pid, key) ?? false
export const passiveTurnEnd = (st: DcState, pid: string) => { active(st)?.onTurnEnd?.(st, pid) }
export const passiveClaimSwept = (st: DcState, inst: string): boolean => active(st)?.claimSwept?.(st, inst) ?? false
/** The Line-Up's slots that refill now (Agent Orange on top: hoardLineUp); undefined: all of them. */
export const passiveLineUp = (st: DcState): number | undefined => (active(st)?.lineUp !== undefined ? rules().hoardLineUp : undefined)
/** A Super-Villain was beaten (call it first, before the trophy-or-weapon question). The passive is found by the card, not by the table. */
export const passiveLeave = (st: DcState, by: string, sv: string) => { passiveOfCard(sv)?.onLeave?.(st, by, sv) }
/** Small chips for the Super-Villain's tile: what the passive on top is counting (Krona's clock, Parallax's possessed seat). */
export interface PassiveChip { text: string; warn?: boolean }
export const passiveChips = (st: DcState): PassiveChip[] => active(st)?.chips?.(st) ?? []

export const passiveTurnStart = (st: DcState, pid: string) => { active(st)?.onTurnStart?.(st, pid) }
export const passivePlayed = (st: DcState, pid: string, inst: string) => { active(st)?.onPlay?.(st, pid, inst) }
export const passiveResolve = (st: DcState, pid: string, inst: string): boolean => active(st)?.resolve?.(st, pid, inst) ?? false
/** Krona's clock struck this turn: no more cards can be played (everything else is as usual). */
export const wolLocked = (st: DcState): boolean => !!st.wol && !!st.turn?.wlLocked

/** What a card in `owner`'s Crypt costs to buy now (Nekron on top); null when it can't be bought. */
export function passiveCryptPrice(st: DcState, owner: string, inst: string): number | null {
  if (!active(st)?.buysCrypt || !inst || cardOf(inst).superVillain) return null
  return st.players[owner]?.crypt?.includes(inst) ? cardOf(inst).cost : null
}
/** pid buys `inst` out of `owner`'s Crypt into their own discard pile (the price is paid by the caller). A foe's Crypt pays
 *  its owner `graveVp`. The instance moves whole, so its Evolve counters and weapon mark stay. */
export function wolCryptBuy(st: DcState, pid: string, owner: string, inst: string): boolean {
  if (passiveCryptPrice(st, owner, inst) === null) return false
  const o = P(st, owner)
  if (!o.crypt || !remove(o.crypt, inst)) return false
  gainCard(st, pid, inst, 'buy', { from: 'crypt', victim: owner !== pid ? owner : undefined })
  if (owner !== pid) o.wlPassVp = (o.wlPassVp ?? 0) + rules().graveVp
  return true
}

/** Possession: the Power `n` a card made goes from pid's turn to `to`'s bank. */
export function wolRedirect(st: DcState, pid: string, to: string, n: number, card?: string) {
  turnOf(st).power -= n
  P(st, to).wlBank = (P(st, to).wlBank ?? 0) + n
  log(st, 'keyword', pid, card, to, { note: 'siphon', power: n })
}

/** The Power pid has made this turn: what they have and spent, with the tithe taken, less what was paid from the bank. */
export const wolMade = (t: NonNullable<DcState['turn']>) => t.power + (t.spent ?? 0) + (t.wlTithe ?? 0) - (t.wlGot ?? 0)
/** Parallax on top: the Power still owed of every 5th made this turn is taken off the turn's player now and banked for
 *  the player who made the least (called after every action, and before the turn's end is counted). */
export function wolTithe(st: DcState) {
  const t = st.turn
  if (!st.wol || !t || st.phase !== 'playing' || !active(st)?.tithe) return
  const to = wolShareTo(st, t.pid)
  const owed = Math.floor(wolMade(t) / rules().parallaxEvery) - (t.wlTithe ?? 0)
  const n = Math.min(owed, t.power)
  if (!to || n < 1) return
  t.power -= n
  t.wlTithe = (t.wlTithe ?? 0) + n
  P(st, to).wlBank = (P(st, to).wlBank ?? 0) + n
  log(st, 'keyword', t.pid, undefined, to, { note: 'share', power: n })
}

/** The start of pid's turn: banked Power is paid (even once Parallax is gone), then the passive on top starts. */
export function wolTurnStart(st: DcState, pid: string) {
  const bank = st.players[pid]?.wlBank ?? 0
  if (bank > 0 && ownTurn(st, pid)) {
    turnOf(st).power += bank
    turnOf(st).wlGot = (turnOf(st).wlGot ?? 0) + bank
    log(st, 'keyword', pid, undefined, undefined, { note: 'bank', power: bank })
  }
  if (st.players[pid]) delete st.players[pid].wlBank
  passiveTurnStart(st, pid)
}

/** The end of pid's turn: what they made is remembered for Possession, then the passive on top ends its turn. */
export function wolTurnEnded(st: DcState, pid: string) {
  wolTithe(st)
  const t = turnOf(st)
  st.wlLastPower = { ...(st.wlLastPower ?? {}), [pid]: wolMade(t) }
  passiveTurnEnd(st, pid)
}

/** A step named 'pv:…': its passive is in `data.pv`. */
export function passiveStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>): boolean {
  const pv = cont.data?.pv
  return typeof pv === 'string' && !!PASSIVES[pv]?.step?.(st, cont, answers)
}
