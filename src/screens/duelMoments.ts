// 7 Wonders Duel: what deserves a moment (HANDOFF_SEVENWONDERS.md §5.3, §9 step 8). Worked out on each phone by
// comparing the state before a change with the state after, so both players see the same moments whoever moved,
// and nothing is announced on a reload (there's no "before").

import type { DuelState, Science } from '../types/duel'
import { SCIENCE } from '../components/duel/art'
import { CARDS, WONDERS } from '../data/duelCards'
import type { CinemaKey } from '../components/duel/nile/Cinema'
import { CAPITAL, opponentOf, shortName, symbolsOf } from '../utils/duelLogic'

/** A Wonder taken in the draft, and the offer it was taken from (the screen keeps showing that until it has landed). */
export interface DraftPick { id: string; by: string; offer: string[]; round: 1 | 2; picksLeft: 1 | 2 }

/** The Wonders one write took, in order; each phone reads them from the states, so both see every one. */
export function picksBetween(prev: DuelState, next: DuelState): DraftPick[] {
  if (!prev.draft) return []
  const taken = prev.seatOrder.flatMap(by => (next.players[by]?.wonders ?? []).slice(prev.players[by]?.wonders.length ?? 0).map(w => ({ id: w.wonderId, by })))
  let { offer, round } = prev.draft
  const { picksLeft } = prev.draft
  return taken.map(t => {
    if (!offer.includes(t.id)) { offer = prev.wonderPool ?? [t.id]; round = 2 }
    const pick = { ...t, offer, round, picksLeft }
    offer = offer.filter(id => id !== t.id)
    return pick
  })
}

export interface MomentSpec {
  key: string
  title: string
  line?: string
  tone?: 'plain' | 'alert' | 'gold'
  /** A cinematic to play instead of the banner (the Nile scenes in components/duel/nile/Cinema). */
  cinema?: CinemaKey
  /** whose scene it is when it is the opponent's (a pair they made): the cinematic is cast the other way round, so its hero is them */
  by?: 'them'
  /** the pair scene when the pair gave no token to pick: the symbol it was a pair of (a pair that does offer tokens is the progress pick screen, not a moment) */
  symbol?: Science
  /** the coin-loss scenes: whether the viewer lost the coins, and the loser's coins afterwards */
  coinLoss?: { you: boolean; to: number }
}

/** Age I's start, once the draft is done: played only on a phone that watched the draft (it comes from "Begin Age I"), never on a reload. */
export const openingMoment = (): MomentSpec => ({ key: 'age-1', title: 'Age I · Dawn', line: 'The draft is done.', cinema: 'age1' })

/** The opponent finished a progress pick: which token they took, and the options they chose from (read from the two states, so a reload shows nothing). */
export interface WatchedPick { id: string; by: string; kind: 'progress' | 'progressFromBox'; options: string[] }
export function watchedPick(prev: DuelState, next: DuelState, me: string): WatchedPick | null {
  const pend = prev.pending
  if (!pend || pend.for === me || (pend.kind !== 'progress' && pend.kind !== 'progressFromBox')) return null
  const had = prev.players[pend.for]?.progress ?? []
  const id = next.players[pend.for]?.progress.find(t => !had.includes(t))
  return id ? { id, by: pend.for, kind: pend.kind, options: pend.options } : null
}

const AGE_NAMES = { 1: 'Age I · Dawn', 2: 'Age II · Day', 3: 'Age III · Dusk' } as const

/** The moments between two states of the same game, from `me`'s side, in the order they happened. */
export function momentsBetween(prev: DuelState, next: DuelState, me: string): MomentSpec[] {
  // a game that has just ended still has its last move's moments (the coins lost on the way to a conquest), before the ending
  if (prev.phase === 'lobby' || prev.phase === 'draft' || prev.phase === 'ended' || (next.phase !== 'playing' && next.phase !== 'ended') || !next.players[me]) return []
  const out: MomentSpec[] = []
  const name = (id: string) => (id === me ? 'You' : next.players[id] ? shortName(next.players[id].name) : 'They')
  const them = opponentOf(next, me)

  for (const id of next.seatOrder) {
    const a = prev.players[id], b = next.players[id]
    if (!a || !b) continue
    // a Wonder built
    for (const w of b.wonders) {
      const was = a.wonders.find(x => x.wonderId === w.wonderId)
      if (w.builtWith && !was?.builtWith) {
        out.push({ key: `w-${w.wonderId}`, title: WONDERS[w.wonderId]?.name.replace(/^The /, '') ?? 'A Wonder', line: `${name(id)} built ${id === me ? 'it' : 'a Wonder'}.`, tone: id === me ? 'gold' : 'plain', cinema: `wonder:${w.wonderId}` })
      }
    }
    // a science pair
    const before = symbolsOf(a), after = symbolsOf(b)
    for (const s of new Set(after)) {
      if (after.filter(x => x === s).length === 2 && before.filter(x => x === s).length === 1) {
        // a pair that offers tokens goes to the pick screen (the scene itself, DuelGameScreen's PairPick), not a timed cinematic
        if (next.pending?.kind === 'progress' && next.pending.for === id) continue
        out.push({ key: `p-${id}-${s}`, symbol: s, title: 'A pair', line: `${name(id)} ${id === me ? 'have' : 'has'} two ${SCIENCE[s].name.toLowerCase()}s: a progress token.`, tone: id === me ? 'gold' : 'plain', cinema: 'pair', ...(id === me ? {} : { by: 'them' as const }) })
      }
    }
    // one symbol from a scientific win
    if (new Set(after).size === 5 && new Set(before).size < 5) {
      out.push({ key: `sc-${id}`, title: 'Careful', line: id === me ? 'One more science symbol and you win.' : `${name(id)} is one science symbol from winning.`, tone: id === me ? 'gold' : 'alert' })
    }
  }

  // a military token crossed: its coins are lost
  const lost = prev.militaryTokens.filter(t => !next.militaryTokens.some(u => u.at === t.at))
  for (const t of lost) {
    const loser = t.at < 0 ? next.seatOrder[0] : next.seatOrder[1]
    out.push({ key: `t-${t.at}`, title: `−${t.coins} coins`, line: loser === me ? 'The front crossed a token: you lose the coins.' : `${name(loser)} loses ${t.coins} coins at the front.`, tone: loser === me ? 'alert' : 'gold', ...(t.coins === 2 || t.coins === 5 ? { cinema: t.coins === 2 ? 'coins2' as const : 'coins5' as const, coinLoss: { you: loser === me, to: next.players[loser]?.coins ?? 0 } } : {}) })
  }

  // one step from a military win
  const mine = (me === next.seatOrder[0] ? 1 : -1)
  const towardsThem = (st: DuelState) => mine * st.pawn
  if (CAPITAL - towardsThem(next) === 1 && CAPITAL - towardsThem(prev) > 1) out.push({ key: 'm-you', title: 'Careful', line: `One more shield and you take ${name(them)}’s capital.`, tone: 'gold' })
  if (CAPITAL + towardsThem(next) === 1 && CAPITAL + towardsThem(prev) > 1) out.push({ key: 'm-them', title: 'Careful', line: `${name(them)} is one shield from your capital.`, tone: 'alert' })

  // the seventh Wonder: the rest are out
  const outCount = (st: DuelState) => Object.values(st.players).reduce((n, p) => n + p.wonders.filter(w => w.out).length, 0)
  if (outCount(next) > outCount(prev)) out.push({ key: 'seventh', title: 'The seventh Wonder', line: 'Only seven are built: the last one is out of the game.', cinema: 'eighth' })

  // a new Age
  if (next.age !== prev.age) out.push({ key: `age-${next.age}`, title: AGE_NAMES[next.age], line: `${name(next.turn)} ${next.turn === me ? 'start' : 'starts'}.`, ...(next.age === 2 ? { cinema: 'age2' as const } : { cinema: 'age3' as const }) })

  return out
}

type Winner = NonNullable<DuelState['winner']>
/** The ending's cinematic and what it says. A win plays the scene for how it was won (and, on points, "winner to loser");
 *  a shared win (no winner id: the points and the blue points are equal) plays the civilian scene as "A draw". */
export function endingCinema(w: Winner, me: string, mine: number, theirs: number): { cinema: CinemaKey; winner?: number; loser?: number; draw?: number } {
  const won = w.id === me
  const byPoints = w.by === 'civilian' || w.by === 'politics'
  if (w.id === null) return { cinema: 'civW', draw: mine }
  const cinema: CinemaKey = w.by === 'military' ? (won ? 'warW' : 'warL') : w.by === 'science' ? (won ? 'sciW' : 'sciL') : won ? 'civW' : 'civL'
  return byPoints ? { cinema, winner: Math.max(mine, theirs), loser: Math.min(mine, theirs) } : { cinema }
}

/** Which symbol the pair being chosen on is a pair of: the one a city has just made two of (from the state before), or, on a reload, any it has twice. */
export function pairSymbol(prev: DuelState | null, next: DuelState, pid: string): Science {
  const after = symbolsOf(next.players[pid]), before = prev?.players[pid] ? symbolsOf(prev.players[pid]) : []
  const twice = [...new Set(after)].filter(s => after.filter(x => x === s).length >= 2)
  return twice.find(s => before.filter(x => x === s).length === 1) ?? twice[0] ?? 'wheel'
}

/** The science symbol the last card taken made (the one that completed six, in a scientific win). */
export function lastSymbol(st: DuelState): Science | undefined {
  const card = st.last?.cardId ? CARDS[st.last.cardId] : undefined
  const e = card?.effects.find(x => x.kind === 'science')
  return e && e.kind === 'science' ? e.symbol : undefined
}
