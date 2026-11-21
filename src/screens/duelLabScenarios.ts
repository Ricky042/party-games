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
import { CARDS } from '../data/duelCards'
import type { CardColour } from '../types/duel'
import type { LabEntry } from './MotionLabPanel'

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
export function duelStep(st: DuelState, r: () => number): DuelState {
  // the last Wonder takes no draw, so every seed reaches the moment it always did
  if (st.phase === 'draft') return pickWonder(st, st.draft!.picker, st.draft!.offer.length === 1 ? st.draft!.offer[0] : st.draft!.offer[Math.floor(r() * st.draft!.offer.length)], r)!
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
    st = duelStep(st, r)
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
  { id: 'draftLast', title: 'The last Wonder', note: 'Round 2: one Wonder left, and Sam still has to take it. Then both sets, before Age I.',
    build: () => must(playUntil(3, st => st.phase === 'draft' && st.draft!.round === 2 && st.draft!.offer.length === 1, 'guest'), 'draftLast') },
  { id: 'ageI', title: 'Age I begins', note: 'The first card of the game: the bottom row open, every price at its start.',
    build: () => must(playUntil(5, st => myMove(st) && st.age === 1 && taken(st) === 0), 'ageI') },
  { id: 'ageII', title: 'Age II, mid-Age', note: 'Seven cards gone from the upside-down pyramid: the front row mixes rows, some takes reveal cards.',
    build: () => must(playUntil(5, st => myMove(st) && st.age === 2 && taken(st) >= 7), 'ageII') },
  { id: 'ageIII', title: 'Age III, late', note: 'Most of Age III gone; both cities full, the guilds in play.',
    build: () => must(playUntil(5, st => myMove(st) && st.age === 3 && taken(st) >= 12), 'ageIII') },
  { id: 'progress', title: 'A pair of science symbols', note: 'Sam has matched two symbols and chooses a progress token.',
    build: () => must(playUntil(PROGRESS_SEED, st => st.pending?.kind === 'progress' && st.pending.for === DUEL_LAB_ME), 'progress') },
  { id: 'starter', title: 'Who plays first?', note: 'An Age is about to begin and Sam, who is behind in the war, chooses who starts it.',
    build: () => must(playUntil(2, st => st.pending?.kind === 'chooseStarter' && st.pending.for === DUEL_LAB_ME), 'starter') },
  { id: 'war', title: 'The pawn past a token', note: 'Age II: the pawn has passed a 2-coin token (it shows as taken); the other tokens are still lit.',
    build: () => must(playUntil(9, st => myMove(st) && st.age === 2 && Math.abs(st.pawn) >= 3 && st.militaryTokens.length < 4), 'war') },
  { id: 'oneCard', title: 'One card left in the front row', note: 'Sam to move with a single open card: the revealed cards and the lone card must still read big (note 18).',
    build: () => firstSeed(st => myMove(st) && frontOf(st).length === 1, 'oneCard') },
  { id: 'sciBoth', title: 'Science on both sides', note: 'Both cities hold different science symbols: open the Science tab and check both rows of symbols and the pillars at full height.',
    build: () => firstSeed(st => myMove(st) && sciSymbols(st, DUEL_LAB_ME) >= 2 && sciSymbols(st, DUEL_LAB_THEM) >= 2, 'sciBoth') },
  { id: 'theirProgress', title: 'Priya chooses a progress token', note: 'Priya has matched a pair and is choosing. Watch mode: the ring, then the token flies to her plate (she answers after about 6.5 s).',
    build: () => firstSeed(st => st.pending?.kind === 'progress' && st.pending.for === DUEL_LAB_THEM, 'theirProgress') },
  { id: 'blueHand', title: 'Blue cards to lift', note: 'Sam to move with blue cards in the front row and in his city, and at least three cards open: tap a blue card, then Put it back, and watch it fly home at its own size (no pop).',
    build: () => firstSeed(st => myMove(st) && frontOf(st).length >= 3 && frontOf(st).some(i => CARDS[st.structure[i].cardId].colour === 'blue') && st.players[DUEL_LAB_ME].city.some(id => CARDS[id]?.colour === 'blue'), 'blueHand') },
  { id: 'tradeBoth', title: 'Trade in both cities', note: 'Both cities make brown or grey goods: tap the opponent plate, then yours, and read the TRADING block (what the other player pays per resource).',
    build: () => firstSeed(st => myMove(st) && [DUEL_LAB_ME, DUEL_LAB_THEM].every(id => st.players[id].city.filter(c => ['brown', 'grey'].includes(CARDS[c]?.colour)).length >= 2), 'tradeBoth') },
  { id: 'conquestMine', title: 'Sam can take the capital', note: 'Sam to move with a red card that carries the pawn into Priya’s capital: take it and watch the card, the War tab ticking up to the capital, then the cinematic and the Conquest end screen (note 7, 8).',
    build: () => firstSeed(st => myMove(st) && winsBy(st, DUEL_LAB_ME, 'military'), 'conquestMine') },
  { id: 'scienceMine', title: 'Sam can finish six symbols', note: 'Sam to move with a green card that is his sixth symbol: take it and watch the card go to the Science tab, the last pillar light, then the cinematic and the Science victory end screen (note 7, 8).',
    build: () => firstSeed(st => myMove(st) && winsBy(st, DUEL_LAB_ME, 'science'), 'scienceMine') },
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

// ── the motion lab's moves (/#/duel-lab): a table set up for one of Priya's moves, which Run then plays ─────────────
const priyasMove = (st: DuelState) => st.phase === 'playing' && st.turn === DUEL_LAB_THEM && !st.pending
const frontOf = (st: DuelState) => st.structure.map((_, i) => i).filter(i => isAccessible(st, i) && st.structure[i].faceUp)
type Move = (st: DuelState) => DuelState | null

/** Priya's first front card that, built, does what `test` asks */
const builds = (test: (next: DuelState, st: DuelState, i: number) => boolean): Move => st => {
  for (const i of frontOf(st)) {
    const next = constructCard(st, DUEL_LAB_THEM, i)
    if (next && test(next, st, i)) return next
  }
  return null
}

/** Whether one of `pid`'s front cards, built, ends the game that way */
function winsBy(st: DuelState, pid: string, by: 'military' | 'science'): boolean {
  return frontOf(st).some(i => { const n = constructCard(st, pid, i); return !!n && n.phase === 'ended' && n.winner?.by === by })
}

function firstSeed(stop: (st: DuelState) => boolean, id: string): DuelState {
  for (let seed = 1; seed <= 300; seed++) {
    const st = playUntil(seed, stop)
    if (st) return st
  }
  throw new Error(`duel lab ${id}: no seed reaches it`)
}

function move(id: string, title: string, note: string, mv: Move, group = 'Priya\'s moves'): LabEntry<DuelState> {
  return { id, title, note, group, build: () => firstSeed(st => priyasMove(st) && !!mv(st), id), steps: [{ wait: 600, run: mv }] }
}

const sciSymbols = (st: DuelState, pid: string) => new Set(st.players[pid].city.flatMap(id => (CARDS[id]?.effects ?? []).flatMap(e => (e.kind === 'science' ? [e.symbol] : [])))).size
const faceUp = (st: DuelState) => st.structure.filter(s => s.faceUp && !s.taken).length

export const DUEL_MOTION: LabEntry<DuelState>[] = [
  move('mBuild', 'Priya builds a card', 'The banner names it; the card flies to her skyline and its building rises.', builds((n, st) => n.pawn === st.pawn && !n.pending)),
  move('mDiscard', 'Priya discards', 'The card is thrown off the edge; her coins bump.', st => { const i = frontOf(st)[0]; return i == null ? null : discardCard(st, DUEL_LAB_THEM, i) }),
  move('mWonder', 'Priya builds a Wonder', 'The card folds under her status plate; the moment follows.', st => {
    const w = st.players[DUEL_LAB_THEM].wonders.find(x => wonderOpen(st, DUEL_LAB_THEM, x.wonderId))
    const i = frontOf(st)[0]
    return w && i != null ? buildWonder(st, DUEL_LAB_THEM, i, w.wonderId, seeded(3)) : null
  }),
  move('mPawn', 'The pawn steps', 'A red card: the pawn walks along the front line.', builds((n, st) => n.pawn !== st.pawn && n.militaryTokens.length === st.militaryTokens.length && n.phase === 'playing')),
  move('mToken', 'A military token goes', 'The pawn reaches a token: it goes, and Sam loses the coins.', builds((n, st) => n.militaryTokens.length < st.militaryTokens.length && n.phase === 'playing')),
  ...(['brown', 'grey', 'yellow', 'blue', 'green', 'purple'] as CardColour[]).map(c => move('mTake' + (c === 'purple' ? 'Other' : c[0].toUpperCase() + c.slice(1)), c === 'purple' ? 'Priya takes a guild (other colours)' : `Priya takes a ${c} card`,
    `The card rises, "Priya played" shows, then it flies to a target by colour (${c === 'purple' ? 'a guild: other colours' : c}).`,
    builds((n, st, i) => CARDS[st.structure[i].cardId].colour === c && n.phase === 'playing' && !n.pending && n.age === st.age))),
  move('mRevealTwo', 'A take turns two cards over', 'After the show both tiles turn edge-on together and open 80 ms apart, then each card slots into the front row from its tile while the others slide aside.',
    st => { for (const i of frontOf(st)) { const n = constructCard(st, DUEL_LAB_THEM, i); if (n && n.age === st.age && n.structure.filter((t, k) => t.faceUp && !st.structure[k].faceUp).length >= 2 && !n.pending) return n } return null }),
  move('mPair', 'A pair of science symbols', 'The moment, then Priya takes a progress token.', builds(n => n.pending?.kind === 'progress')),
  move('mReveal', 'A take turns a card over', 'The map\'s card flips, then it rises into the front row.', builds((n, st) => n.age === st.age && faceUp(n) >= faceUp(st))),
  move('mAge', 'The Age\'s last card', 'The new Age\'s light fades in over the old, and its cards are dealt.', builds((n, st) => n.age !== st.age || n.pending?.kind === 'chooseStarter')),
  move('mMilitary', 'Priya takes the capital', 'The card, the War tab ticking up to your capital, the cinematic, then the Overrun end screen.', builds(n => n.phase === 'ended' && n.winner?.by === 'military')),
  move('mScience', 'Six symbols', 'The card goes to the Science tab and the last pillar lights, the cinematic, then the end screen.', builds(n => n.phase === 'ended' && n.winner?.by === 'science')),
]

/** The lab's list: the moves above, then every set situation, to play by hand. */
export const DUEL_LAB_ENTRIES: LabEntry<DuelState>[] = [
  ...DUEL_MOTION,
  ...DUEL_SITUATIONS.map(s => ({ id: s.id, title: s.title, note: s.note, group: 'Set situations', build: s.build, steps: [] })),
]
