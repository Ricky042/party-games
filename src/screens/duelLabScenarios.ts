// 7 Wonders Duel's set situations: a table played to a known moment through the real rules engine, for Claude
// Design's previews of the real screens (design-system/) and for a Duel motion lab. Local only: nothing is written
// to Firebase. Rule (#140): a situation uses only engine moves, never hand-made state changes.
//
// The table: Sam (you, the host) and Priya. Play is seeded, so a seed always reaches the same moment.
import type { DuelState } from '../types/duel'
import {
  buildDuelPlayer, buildInitialDuelState, buildFromDiscard, buildWonder, chooseProgress, chooseStarter, constructCard,
  destroyCard, discardCard, isAccessible, normalizeDuel, pickWonder, startDuel, wonderOpen,
} from '../utils/duelLogic'

export const DUEL_LAB_ME = 'sam'
export const DUEL_LAB_THEM = 'priya'

export function seeded(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}

/** The lobby: Sam hosting, Priya joined. */
export function duelLobby(): DuelState {
  const st = buildInitialDuelState('K7QM2X', DUEL_LAB_ME, 'Sam')
  st.createdAt = 0 // the room's clock, so a situation is the same every time it's built
  st.players[DUEL_LAB_THEM] = buildDuelPlayer(DUEL_LAB_THEM, 'Priya', false)
  ;(st.seatOrder as string[]).push(DUEL_LAB_THEM)
  return st
}

/** One move by whoever must move, chosen by the seeded hand (as the rules tests' whole games play). */
function step(st: DuelState, r: () => number): DuelState {
  if (st.phase === 'draft') return pickWonder(st, st.draft!.picker, st.draft!.offer[Math.floor(r() * st.draft!.offer.length)], r)!
  const pend = st.pending
  if (pend) {
    const o = pend.options[Math.floor(r() * pend.options.length)]
    return (pend.kind === 'chooseStarter' ? chooseStarter(st, pend.for, o, r)
      : pend.kind === 'destroy' ? destroyCard(st, pend.for, o)
      : pend.kind === 'fromDiscard' ? buildFromDiscard(st, pend.for, o)
      : chooseProgress(st, pend.for, o))!
  }
  const me = st.turn
  const open = st.structure.map((_, i) => i).filter(i => isAccessible(st, i) && st.structure[i].faceUp)
  const i = open[Math.floor(r() * open.length)]
  const wonder = st.players[me].wonders.find(w => wonderOpen(st, me, w.wonderId))
  return (r() < 0.25 && wonder && buildWonder(st, me, i, wonder.wonderId, r))
    || (r() < 0.8 && constructCard(st, me, i))
    || discardCard(st, me, i)!
}

/** Play from the lobby until `stop` holds (checked before each move), or null if the game ends first. */
export function playUntil(seed: number, stop: (st: DuelState) => boolean, startWith: 'host' | 'guest' = 'host'): DuelState | null {
  const r = seeded(seed)
  let st = startDuel({ ...duelLobby(), draftStarts: startWith }, r)!
  for (let n = 0; n < 2000; n++) {
    if (stop(st)) return normalizeDuel(JSON.parse(JSON.stringify(st)))
    if (st.phase === 'ended') return null
    st = step(st, r)
  }
  return null
}

const taken = (st: DuelState) => st.structure.filter(s => s.taken).length
const myMove = (st: DuelState) => st.phase === 'playing' && st.turn === DUEL_LAB_ME && !st.pending

export interface DuelSituation {
  id: string
  title: string
  /** what it shows, for the design card and the lab */
  note: string
  build: () => DuelState
}

function must(st: DuelState | null, id: string): DuelState {
  if (!st) throw new Error(`duel situation ${id}: its seed no longer reaches it`)
  return st
}

// Seeds found once by searching (duelLabScenarios.test.ts checks each still reaches its moment).
export const DUEL_SITUATIONS: DuelSituation[] = [
  { id: 'lobby', title: 'Lobby', note: 'Sam is hosting; Priya has joined.', build: duelLobby },
  { id: 'draft', title: 'The Wonder draft', note: 'Round 1: Priya has taken one Wonder; Sam picks two.',
    build: () => must(playUntil(3, st => st.phase === 'draft' && st.draft!.picker === DUEL_LAB_ME && st.draft!.round === 1 && st.draft!.offer.length === 3, 'guest'), 'draft') },
  { id: 'ageI', title: 'Age I begins', note: 'The first card of the game: the bottom row open, every price at its start.',
    build: () => must(playUntil(5, st => myMove(st) && st.age === 1 && taken(st) === 0), 'ageI') },
  { id: 'ageII', title: 'Age II, mid-Age', note: 'Seven cards gone from the upside-down pyramid: the front row mixes rows, some takes reveal cards.',
    build: () => must(playUntil(5, st => myMove(st) && st.age === 2 && taken(st) >= 7), 'ageII') },
  { id: 'ageIII', title: 'Age III, late', note: 'Most of Age III gone; both cities full, the guilds in play.',
    build: () => must(playUntil(5, st => myMove(st) && st.age === 3 && taken(st) >= 12), 'ageIII') },
  { id: 'progress', title: 'A pair of science symbols', note: 'Sam has matched two symbols and chooses a progress token.',
    build: () => must(playUntil(PROGRESS_SEED, st => st.pending?.kind === 'progress' && st.pending.for === DUEL_LAB_ME), 'progress') },
  { id: 'endCivilian', title: 'The count', note: 'Age III over: points counted, a winner on points.',
    build: () => must(playUntil(CIVILIAN_SEED, st => st.phase === 'ended' && st.winner?.by === 'civilian'), 'endCivilian') },
  { id: 'endMilitary', title: 'Military victory', note: 'The pawn reached a capital.',
    build: () => must(playUntil(MILITARY_SEED, st => st.phase === 'ended' && st.winner?.by === 'military'), 'endMilitary') },
  { id: 'endScience', title: 'Science victory', note: 'Six different science symbols.',
    build: () => must(playUntil(SCIENCE_SEED, st => st.phase === 'ended' && st.winner?.by === 'science'), 'endScience') },
]

export const PROGRESS_SEED = 5
export const CIVILIAN_SEED = 1
export const MILITARY_SEED = 7
export const SCIENCE_SEED = 23

export function duelSituation(id: string): DuelState {
  const s = DUEL_SITUATIONS.find(x => x.id === id)
  if (!s) throw new Error(`no duel situation ${id}`)
  return s.build()
}
