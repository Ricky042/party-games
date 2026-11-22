// Designs U and V: the screen state both layouts share (what is picked, the speed preview, the resolve step), built on the
// real helpers in src/utils/heat/.
import { useCallback, useMemo, useRef, useState } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatState } from '../../../types/heat'
import { isCluttered, planAllowed, shiftCost, submitPlan, trackOf } from '../../../utils/heat/heatLogic'
import { recallPlan, rememberPlan, useLive } from '../live'
import { cardSets, paceNotes, speedPreview } from '../../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../../utils/heat/heatDeck'
import { cardDef } from '../../../utils/heat/heatCards'
import { hashParam, ord } from './theme'
import { heatCue } from '../sound'
import { gearPitch } from '../../../audio/derive/heatCues'

let calmTimer = 0
/** The world's ambient loops (clouds, leaves, glows, road dashes) hold still for a moment around a tap, so the gear shift and the card lift get the whole frame. */
export function calm(ms = 900) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.add('heat-calm')
  window.clearTimeout(calmTimer)
  calmTimer = window.setTimeout(() => document.documentElement.classList.remove('heat-calm'), ms)
}

export function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>(), out: number[] = []
  for (const c of best) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

/** Places in `hand` for these cards (cards of a kind are alike). */
function idxOf(hand: HeatCard[], cards: HeatCard[]): number[] {
  const used = new Set<number>(), out: number[] = []
  for (const c of cards) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

export function usePlan(state: HeatState, me: string) {
  const p = state.players[me]
  const live = useLive()
  const was = live ? recallPlan(state.roomCode, state.round, me) : null
  const [gear, setGearS] = useState<HeatGear>((was?.gear as HeatGear | undefined) ?? p.gear)
  const [sel, setSel] = useState<number[]>(() => (was ? idxOf(p.hand, was.cards as HeatCard[]) : bestSet(p.hand, p.gear)))
  const [locked, setLocked] = useState(false)
  const [lastTap, setLastTap] = useState<number | null>(null)
  const cluttered = isCluttered(p.hand, gear)
  const chosenIdx = useMemo(() => {
    if (!cluttered) return sel.slice(0, gear)
    const play = p.hand.map((c, i) => (isPlayable(c) ? i : -1)).filter((i) => i >= 0)
    const need = Math.min(gear - play.length, p.hand.length - play.length)
    const hs = p.hand.map((c, i) => (c === 'H' ? i : -1)).filter((i) => i >= 0).slice(0, need)
    return [...play, ...hs]
  }, [cluttered, sel, gear, p.hand])
  const chosen = chosenIdx.map((i) => p.hand[i])
  const ok = planAllowed(p, gear, chosen, state.settings.modules.tournament)
  const prev = speedPreview(p, chosen)
  const tourney = state.settings.modules.tournament
  // Tournament with an empty engine: the shift is free but costs a card (up) or adds a "+" flip (down)
  const fallback = tourney && Math.abs(gear - p.gear) === 2 && p.engine < 1
  const shiftHeat = fallback ? 0 : shiftCost(p, gear, tourney) ?? 0
  const shiftWarn = fallback ? (gear > p.gear ? 'no Heat: loses a random card' : 'no Heat: adds a + flip') : ''
  const mid = prev.stuck ? 0 : Math.round((prev.min + prev.max) / 2)
  const notes = paceNotes(state, me, mid, shiftHeat)
  const setGear = (g: HeatGear) => {
    if (locked) return
    calm()
    if (g !== gear) {
      heatCue(g > gear ? 'shiftUp' : 'shiftDown', { pitch: gearPitch(g) })
      const cost = (gr: HeatGear) => (Math.abs(gr - p.gear) === 2 ? shiftCost(p, gr, tourney) ?? 0 : 0)
      if (cost(g) > 0 && cost(gear) === 0) heatCue('shiftHeat')
    }
    setGearS(g); setSel(bestSet(p.hand, g))
  }
  const tap = (i: number) => {
    calm()
    setLastTap(i)
    if (locked || cluttered || p.hand[i] === 'H') { heatCue('nope'); return }
    if (sel.includes(i)) heatCue('cardDown')
    else heatCue('cardUp', { pitch: Math.min(gear - 1, sel.length) * 2 })
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length >= gear ? [...s.slice(1), i] : [...s, i]))
  }
  const toggleLock = () => {
    if (!live) { heatCue(locked ? 'unlock' : cluttered ? 'stall' : 'lockIn'); setLocked((l) => !l); return }
    if (!ok) { heatCue('nope'); return }
    heatCue(cluttered ? 'stall' : 'lockIn')
    rememberPlan(state.roomCode, state.round, me, gear, chosen)
    void live.move((s) => submitPlan(s, me, gear, chosen))
  }
  const others = state.seatOrder.filter((id) => id !== me).map((id) => state.players[id])
  const lockedCount = others.filter((o) => o.plan).length + (locked ? 1 : 0)
  const heatLeft = Math.max(0, p.engine - shiftHeat)
  const speedTxt = prev.stuck ? '0' : prev.min !== prev.max ? `${prev.min}-${prev.max}` : `${prev.min}`
  const upNotes = [shiftWarn, prev.heat ? `upgrades −${prev.heat} Heat` : '', prev.limitAdj ? `limits ${prev.limitAdj > 0 ? '+' : ''}${prev.limitAdj}` : '', prev.unaffordable ? `${prev.unaffordable} too dear: flips` : ''].filter(Boolean).join(' · ')
  const status0 = cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`
  const status = upNotes && !cluttered ? `${status0} · ${upNotes}` : status0
  // a stable handler, so the hand does not redraw when the gear changes
  const tapRef = useRef(tap)
  tapRef.current = tap
  const stableTap = useCallback((i: number) => tapRef.current(i), [])
  return { lastTap, clearTap: () => setLastTap(null), upNotes, p, gear, setGear, sel, locked, setLocked, toggleLock, cluttered, chosenIdx, chosen, ok, prev, shiftHeat, mid, notes, tap: stableTap, others, lockedCount, heatLeft, speedTxt, status }
}

export type Step = 'pick' | 'react' | 'slipstream' | 'discard'

export function useResolve(state: HeatState, me: string) {
  const turn = state.turn
  const stepQ = hashParam('step') as Step | null
  const step: Step = stepQ ?? turn?.step ?? 'react'
  const whoOther = hashParam('who') === 'other'
  const mine = !whoOther && (turn?.pid === me || !!stepQ)
  const p = state.players[me]
  const moverId = mine ? me : turn?.pid && turn.pid !== me ? turn.pid : state.order.find((id) => id !== me) ?? me
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(false)
  const [cool, setCool] = useState(0)
  const [discard, setDiscard] = useState<number[]>([])
  const [pick, setPick] = useState<boolean | null>(null)
  const bonus = (boosted && !turn?.boosted ? 2 : 0) + (adr ? 1 : 0)
  const heatNow = Math.max(0, p.engine - (boosted && !turn?.boosted ? 1 : 0))
  return { turn, step, mine, p, moverId, mover: state.players[moverId], boosted, setBoosted, adr, setAdr, cool, setCool, discard, setDiscard, pick, setPick, bonus, heatNow, cd: turn ? turn.coolLeft : 0 }
}

export const logLine = (state: HeatState, e: HeatLogEntry): string => {
  const t = trackOf(state)
  const c = e.c >= 0 ? t.corners[e.c]?.name ?? 'corner' : ''
  switch (e.k) {
    case 'shift': return `shifted to gear ${e.v}`
    case 'flip': return e.c > 0 ? `flipped past ${e.c} card${e.c === 1 ? '' : 's'} to a ${e.v}` : `flipped a ${e.v}`
    case 'move': return `drove ${e.v}`
    case 'stuck': return 'stalled'
    case 'adr': return 'took adrenaline'
    case 'cool': return `cooled ${e.v}`
    case 'boost': return `boosted +${e.v}`
    case 'slip': return `slipstream +${e.v}`
    case 'corner': return `${c}: paid ${e.v} Heat`
    case 'spin': return `spun out at ${c}`
    case 'finish': return `finished ${ord(e.v)}`
    case 'pick': return `set the Speed to ${e.v}`
    case 'draft': return `drafted ${cardDef(`g${e.v}` as HeatCard)?.type ?? 'an upgrade'}`
    case 'pay': return e.v ? `paid ${e.v} Heat for an upgrade` : 'could not pay for an upgrade'
    case 'scrap': return `scrapped ${e.v} from the deck`
    case 'direct': return 'played an upgrade from the hand'
    case 'accel': return `accelerated +${e.v}`
    case 'destress': return `dropped ${e.v} Stress`
    case 'salvage': return `salvaged ${e.v}`
    case 'refresh': return `refreshed ${e.v}`
  }
}
