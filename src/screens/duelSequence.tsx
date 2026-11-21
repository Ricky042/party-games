// 7 Wonders Duel: a turn's consequences, one at a time (HANDOFF_SEVENWONDERS.md §5.3, §5.4, §9 step 10).
// `sequenceBetween` reads what a move changed (from the state before and after, on each phone, so the opponent's turn
// replays the same way). A sequence has two stages (`timingOf`): the SHOW (nile/TakeShow.tsx: the card rises, says what
// it was and flies to what it changed; cards that rise are still hidden, flipped tiles held face down, the front row
// held at its old places, the pawn walks on the War tab), then the SETTLE (the classes that turn the tiles over, bring
// the new cards into the row, bump the coins; their delays come from `--7w-at` on the wrapper, the end of the show).
// `useSequenceClock` runs the stages. A tap skips it (pg-7w-skip finishes every CSS animation).

import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Card, DuelState } from '../types/duel'
import { CARDS } from '../data/duelCards'
import { isAccessible } from '../utils/duelLogic'
import { HOLD_MINE, HOLD_THEIRS, RISE_THEIRS } from '../components/duel/nile/TakeShow'
import { frontSlotOrder } from '../components/duel/nile/plan'
import { frontRowRects } from '../components/duel/Pieces'
import type { TablePlan } from '../components/duel/Play'

/** Where a taken card's show flies. */
export type Beat = 'war' | 'sci' | 'brown' | 'grey' | 'coin' | 'vp' | 'any' | 'discard' | 'wonder'

export interface Sequence {
  /** who moved */
  actor: string
  what: 'construct' | 'discard' | 'wonder'
  /** the slot the card left, and the card */
  slot: number
  cardId: string
  /** the front row's slots before the move, in order (where the card was drawn) */
  openBefore: number[]
  /** the card now standing in a city (built, or built from the discard pile) */
  built?: string
  /** the Wonder built with the card */
  wonderId?: string
  /** the pawn before and after, from the viewer's side; and the tokens before, with the ones taken */
  pawnFrom: number
  pawnTo: number
  tokensBefore: { at: number; coins: 2 | 5 }[]
  tokensLost: number[]
  /** who lost coins at the front, and how many */
  tokenLoss?: { who: 'you' | 'them'; coins: number }
  /** slots that turned face up, and slots newly in the front row */
  flipped: number[]
  risen: number[]
  /** whose coins changed */
  coins: { you: boolean; them: boolean }
  /** this move ended the game, and how (the show runs to its end, then the ending: DuelGameScreen's finale) */
  winBy?: 'military' | 'science' | 'civilian' | 'politics'
}

/** What the last move did, from `me`'s side; null when nothing was taken from the structure (or the Age changed). */
export function sequenceBetween(prev: DuelState, next: DuelState, me: string): Sequence | null {
  if (prev.phase !== 'playing' || next.phase === 'draft' || next.age !== prev.age || !next.last || !next.players[me]) return null
  if (JSON.stringify(prev.last) === JSON.stringify(next.last)) return null
  const taken = next.structure.map((_, i) => i).filter(i => slotOf(i, next).taken && !slotOf(i, prev).taken)
  if (taken.length !== 1) return null
  const slot = taken[0]
  const dir = me === next.seatOrder[0] ? 1 : -1
  const actor = next.last.by
  const them = next.seatOrder.find(id => id !== me)!
  const cityGrew = (id: string) => next.players[id].city.find(c => !prev.players[id].city.includes(c))
  const wonderId = next.players[actor].wonders.find(w => w.builtWith && !prev.players[actor].wonders.find(x => x.wonderId === w.wonderId)?.builtWith)?.wonderId
  const lost = prev.militaryTokens.filter(t => !next.militaryTokens.some(u => u.at === t.at))
  const loser = lost[0] ? (lost[0].at < 0 ? next.seatOrder[0] : next.seatOrder[1]) : null
  return {
    actor, what: next.last.what === 'wonder' ? 'wonder' : next.last.what === 'discard' ? 'discard' : 'construct',
    slot, cardId: prev.structure[slot].cardId,
    // in the order the row is drawn (left to right by x), the order `frontRowRects` returns its rects in
    openBefore: frontSlotOrder(prev.age, prev.structure.map((_, i) => i).filter(i => isAccessible(prev, i))),
    built: cityGrew(actor), ...(wonderId ? { wonderId } : {}),
    pawnFrom: dir * prev.pawn || 0, pawnTo: dir * next.pawn || 0,
    tokensBefore: prev.militaryTokens.map(t => ({ ...t, at: dir * t.at })),
    tokensLost: lost.map(t => dir * t.at),
    ...(lost[0] && loser ? { tokenLoss: { who: loser === me ? 'you' as const : 'them' as const, coins: lost[0].coins } } : {}),
    flipped: next.structure.map((_, i) => i).filter(i => next.structure[i].faceUp && !prev.structure[i].faceUp),
    risen: next.structure.map((_, i) => i).filter(i => isAccessible(next, i) && !isAccessible(prev, i)),
    coins: { you: next.players[me].coins !== prev.players[me].coins, them: next.players[them].coins !== prev.players[them].coins },
    ...(next.winner ? { winBy: next.winner.by } : {}),
  }
}
const slotOf = (i: number, st: DuelState) => st.structure[i]

/** Where a taken card's show flies: by the card's colour (red the War tab, green Science, brown and grey the resource
 *  row, yellow the coin chip, blue the points chip, the rest the city), or the discard pile, or under a Wonder. */
export function beatOf(card: Card | undefined, what: Sequence['what']): Beat {
  if (what === 'discard') return 'discard'
  if (what === 'wonder') return 'wonder'
  if (!card) return 'any'
  switch (card.colour) {
    case 'red': return 'war'
    case 'green': return 'sci'
    case 'brown': return 'brown'
    case 'grey': return 'grey'
    case 'yellow': return card.effects.some(e => e.kind === 'coins' || e.kind === 'coinsPer') ? 'coin' : 'any'
    case 'blue': return 'vp'
    default: return 'any'
  }
}

/** The numbers a card's show reads out: shields, coins, points, and the resources it makes. */
export function gainOf(card: Card | undefined) {
  const sum = (k: 'shields' | 'coins' | 'points') => (card?.effects ?? []).reduce((n, e) => (e.kind === k ? n + e.n : n), 0)
  const resources = (card?.effects ?? []).flatMap(e => (e.kind === 'produce' ? e.resources : e.kind === 'choice' ? [e.resources[0]] : []))
  return { shields: sum('shields'), coins: sum('coins'), points: sum('points'), resources }
}

export interface Timing {
  /** the show, then the settle (the tiles turn, the new cards rise, the coins bump) */
  showMs: number; settleMs: number
  /** the War tab shows over the table from a to b of the show (null: no pawn move), and the pawn's and the token's own delays inside it */
  peek: [number, number] | null; pawnAt: number; tokenAt: number
  /** a lost token's cinematic follows: the War tab stays up after the show (the screen holds it) until the cinematic's fade covers it, and there is no settle */
  linger?: boolean
  /** the card leaves its big place for its target at this ms of the show */
  flyAt: number
}

/** The show runs about 3.2 s for their move and 2.2 s for yours (a Wonder a little longer); a Wonder has no settle, as its cinematic follows.
 *  A military card that moves the pawn runs longer: the card rises, the War tab fades in, the card flies onto the road and shrinks onto
 *  it (`LAND_MS` after `flyAt`), then the pawn walks, then a lost token lifts off, then the War tab fades away and the table comes back. */
export const LAND_MS = 650
export function timingOf(seq: Pick<Sequence, 'what' | 'flipped' | 'risen' | 'coins' | 'pawnFrom' | 'pawnTo' | 'cardId'> & { tokensLost?: number[]; winBy?: Sequence['winBy'] }, mine: boolean): Timing {
  const beat = beatOf(CARDS[seq.cardId], seq.what)
  const walks = beat === 'war' && seq.pawnFrom !== seq.pawnTo
  const busy = seq.flipped.length > 0 || seq.risen.length > 0 || seq.coins.you || seq.coins.them
  const settleMs = beat === 'wonder' ? 0 : busy ? 1300 : 300
  if (walks) {
    const peekStart = mine ? 350 : 700
    const flyAt = mine ? 700 : 1300
    const pawnStart = flyAt + LAND_MS
    const conquest = seq.winBy === 'military'
    const lost = !!seq.tokensLost?.length || conquest
    // a conquest dwells on the capital once the pawn is there, then the ending's cinematic fades in over the War tab (no settle, as after a lost token)
    const peekEnd = pawnStart + (lost ? 1170 : 800) + (conquest ? 700 : 0)
    return lost
      ? { showMs: peekEnd, flyAt, peek: [peekStart, peekEnd + 10], pawnAt: pawnStart - peekStart, tokenAt: pawnStart - peekStart + 350, settleMs: 0, linger: true }
      : { showMs: peekEnd + 200, flyAt, peek: [peekStart, peekEnd], pawnAt: pawnStart - peekStart, tokenAt: pawnStart - peekStart + 350, settleMs }
  }
  // a science win dwells on the Science tab with its last pillar lit before the ending
  // a plain take (not a war, a Wonder or a science card) flies after the TakeShow's short hold and is over about 1.15 s later
  const plain = beat !== 'wonder' && beat !== 'sci'
  const quick = (mine ? 0 : RISE_THEIRS) + (mine ? HOLD_MINE : HOLD_THEIRS)
  const base = plain ? quick + 1150 : beat === 'wonder' ? (mine ? 3000 : 3600) : mine ? 2200 : 3200
  const showMs = base + (seq.winBy === 'science' ? 900 : 0)
  const flyAt = plain ? quick : beat === 'wonder' ? (mine ? 1400 : 1700) : mine ? 700 : 1400
  return { showMs, flyAt, peek: null, pawnAt: mine ? 350 : 400, tokenAt: mine ? 800 : 950, settleMs }
}

/** The stages of one sequence, in order, with every timer guarded and cleared: `stage`, whether the War tab shows (`peek`),
 *  whether flipped tiles are still held face down (`holdFlip`: released 180 ms into the settle, as their flip turns edge-on), and `onEnd` when it is over (60 ms after a skip). */
export function useSequenceClock(seq: { n: number; t: Timing } | null, skipping: boolean, onEnd: () => void) {
  // the stages belong to one sequence (`n`): the render that first receives a new sequence reads the starting values, never the last one's end
  // (a post-render reset let one frame of the new state show settled: the flicker before a show)
  const START = { n: 0, stage: 'show' as 'show' | 'settle', peek: false, holdFlip: true }
  const [st, setSt] = useState(START)
  const end = useRef(onEnd)
  end.current = onEnd
  const n = seq?.n
  const t = seq?.t
  useEffect(() => {
    if (!t || !n) return
    const ids: number[] = []
    const at = (ms: number, f: () => void) => { ids.push(window.setTimeout(f, ms)) }
    const set = (patch: Partial<typeof START>) => setSt(c => (c.n === n ? { ...c, ...patch } : { ...START, n, ...patch }))
    set({})
    if (t.peek) { at(t.peek[0], () => set({ peek: true })); at(t.peek[1], () => set({ peek: false })) }
    at(t.showMs, () => set({ stage: 'settle' }))
    at(t.showMs + 180, () => set({ holdFlip: false }))
    at(t.showMs + t.settleMs, () => end.current())
    return () => ids.forEach(id => window.clearTimeout(id))
  }, [n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!skipping || !n) return
    setSt(() => ({ n, stage: 'settle', peek: false, holdFlip: false }))
    const id = window.setTimeout(() => end.current(), 60)
    return () => window.clearTimeout(id)
  }, [skipping, n])
  const cur = st.n === n ? st : START
  return { stage: cur.stage, peek: cur.peek, holdFlip: cur.holdFlip }
}

/** A front-row card's rect (scene coordinates) when `open` are in the row (`open` in drawn order: `frontSlotOrder`). */
export function rowRect(P: TablePlan, open: number[], slot: number) {
  const R = frontRowRects(open.length, P.row.w, P.row.h)
  const r = R.rects[open.indexOf(slot)]
  return r ? { x: P.row.x + r.x, y: P.row.y + r.y, w: r.w, h: r.h } : null
}

/** One card that stays in the row: put back where it stood (mode 'hold': a still offset, so it waits there through the show) or sliding
 *  to where the new row puts it (mode 'go', starting now: the screen switches to it when the settle begins, so a remount during the show
 *  cannot delay it). `openNow` is the row as drawn. */
export function reflowAt(P: TablePlan, openBefore: number[], openNow: number[], slot: number, mode: 'hold' | 'go', Pold: TablePlan = P): CSSProperties | undefined {
  const a = rowRect(Pold, openBefore, slot)
  const R = frontRowRects(openNow.length, P.row.w, P.row.h)
  const b = R.rects[openNow.indexOf(slot)]
  if (!a || !b) return undefined
  const dx = Math.round(a.x + a.w / 2 - (P.row.x + b.x + b.w / 2)), dy = Math.round(a.y + a.h / 2 - (P.row.y + b.y + b.h / 2)), s = a.w / b.w
  if (!dx && !dy && Math.abs(s - 1) < 0.005) return undefined
  if (mode === 'hold') return { transform: `translate(${dx}px, ${dy}px) scale(${s.toFixed(3)})` }
  return { ['--7w-from-x' as string]: `${dx}px`, ['--7w-from-y' as string]: `${dy}px`, ['--7w-from-s' as string]: s.toFixed(3),
    animation: 'pg-7w-reflow var(--pg-7w-reflow) var(--pg-7w-ease-move) 0ms both' } as CSSProperties
}

/** (`Pold`: the table's plan before the take, when the tree's row count changes the row's place.)
 *  Each card that stays in the row slides from where it stood to where the new row puts it. It is held at the old place
 *  until the settle (`--7w-at`, set on the wrapper), then it slides. */
export function reflowStyle(P: TablePlan, openBefore: number[], openNow: number[], slot: number, Pold: TablePlan = P): CSSProperties | undefined {
  const a = rowRect(Pold, openBefore, slot)
  const R = frontRowRects(openNow.length, P.row.w, P.row.h)
  const b = R.rects[openNow.indexOf(slot)]
  if (!a || !b) return undefined
  const dx = Math.round(a.x + a.w / 2 - (P.row.x + b.x + b.w / 2)), dy = Math.round(a.y + a.h / 2 - (P.row.y + b.y + b.h / 2)), s = a.w / b.w
  if (!dx && !dy && Math.abs(s - 1) < 0.005) return undefined
  return { ['--7w-from-x' as string]: `${dx}px`, ['--7w-from-y' as string]: `${dy}px`, ['--7w-from-s' as string]: s.toFixed(3),
    animation: 'pg-7w-reflow var(--pg-7w-reflow) var(--pg-7w-ease-move) var(--7w-at, 0ms) both' } as CSSProperties
}
