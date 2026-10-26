// Harmonies' set situations: a table played to a known moment through the real rules engine, for Claude Design's
// previews of the real screens (design-system/) and for a motion lab. Local only: nothing is written to Firebase.
// Rule (#140): a situation uses only engine moves, never hand-made state changes.
//
// The table: Sam (you, the host), Priya, and Dela (a medium bot). Every seat's moves are the bot's choice for that
// seat (botStep), seeded, so a seed always reaches the same moment.
import type { BoardSide, HarmoniesState } from '../types/harmonies'
import { buildHarmoniesBot, buildHarmoniesPlayer, buildInitialHarmoniesState, pickSpirit, startHarmonies } from '../utils/harmoniesLogic'
import { botStep } from '../utils/harmoniesBot'
import { seeded } from './duelLabScenarios'

export const HARMONIES_LAB_ME = 'sam'

/** The lobby: Sam hosting, Priya joined, a medium bot (Dela) added. */
export function harmoniesLobby(side: BoardSide = 'A', spirits = false): HarmoniesState {
  const st = buildInitialHarmoniesState('K7QM2X', HARMONIES_LAB_ME, 'Sam')
  st.createdAt = 0 // the room's clock, so a situation is the same every time it's built
  st.players.priya = buildHarmoniesPlayer('priya', 'Priya', false, 1)
  st.players.dela = buildHarmoniesBot('dela', 'Dela', 'medium', 2)
  st.seatOrder.push('priya', 'dela')
  // the host's settings, as the lobby's settings sheet writes them
  return { ...st, side, spirits }
}

/** Play from the lobby (Sam first) until `stop` holds (checked before each move), or null if the game ends first. */
export function playHarmoniesUntil(seed: number, stop: (st: HarmoniesState) => boolean, side: BoardSide = 'A', spirits = false): HarmoniesState | null {
  const r = seeded(seed)
  let st = startHarmonies(harmoniesLobby(side, spirits), r, 0)!
  for (let n = 0; n < 4000; n++) {
    if (stop(st)) return st
    if (st.phase === 'ended') return null
    if (st.phase === 'spirits') {
      // each player keeps one of the two Nature's Spirits they were dealt (the first, as a quick player would)
      const pid = st.seatOrder.find(id => st.players[id].spiritChoice)
      const next = pid ? pickSpirit(st, pid, st.players[pid].spiritChoice![0]) : null
      if (!next) return null
      st = next
      continue
    }
    const next = botStep(st, r)
    if (!next) return null
    st = next
  }
  return null
}

const myTurn = (st: HarmoniesState) => (st.phase === 'playing' || st.phase === 'lastRound') && st.turn === HARMONIES_LAB_ME
const tokensOnBoard = (st: HarmoniesState, pid: string) => st.players[pid].board.reduce((n, sp) => n + sp.stack.length, 0)

export interface HarmoniesSituation { id: string; title: string; note: string; build: () => HarmoniesState }

function must(st: HarmoniesState | null, id: string): HarmoniesState {
  if (!st) throw new Error(`harmonies situation ${id}: its seed no longer reaches it`)
  return st
}

export const HARMONIES_SITUATIONS: HarmoniesSituation[] = [
  { id: 'lobby', title: 'Lobby', note: 'Sam hosting, Priya joined, a bot added; side A.', build: () => harmoniesLobby('A') },
  { id: 'spirits', title: "Nature's Spirits", note: 'Side B with the Spirits: Sam keeps one of the two he was dealt.',
    build: () => must(playHarmoniesUntil(1, st => st.phase === 'spirits' && !!st.players[HARMONIES_LAB_ME].spiritChoice, 'B', true), 'spirits') },
  { id: 'firstTurn', title: 'The first turn', note: 'Sam starts: an empty board, five dishes to choose from.',
    build: () => must(playHarmoniesUntil(1, st => myTurn(st) && tokensOnBoard(st, HARMONIES_LAB_ME) === 0 && !st.hand?.spot && st.hand?.spot !== 0), 'firstTurn') },
  { id: 'placing', title: 'Placing tokens, mid-game', note: 'Sam has taken a dish and placed one of its three tokens.',
    build: () => must(playHarmoniesUntil(1, st => myTurn(st) && tokensOnBoard(st, HARMONIES_LAB_ME) >= 12 && st.hand?.placed.length === 1), 'placing') },
  { id: 'animals', title: 'Animal cards, mid-game', note: 'Sam holds animal cards and a habitat is ready for one.',
    build: () => must(playHarmoniesUntil(1, st => myTurn(st) && st.players[HARMONIES_LAB_ME].cards.some(c => c.cubesLeft > 0) && tokensOnBoard(st, HARMONIES_LAB_ME) >= 15 && st.hand?.spot == null), 'animals') },
  { id: 'watching', title: "Someone else's turn", note: "Priya's turn: Sam watches her board.",
    build: () => must(playHarmoniesUntil(1, st => st.phase === 'playing' && st.turn === 'priya' && tokensOnBoard(st, 'priya') >= 9 && (st.hand?.placed.length ?? 0) >= 1), 'watching') },
  { id: 'sideB', title: 'Side B, the islands', note: 'Side B with the Spirits, mid-game, Sam to play.',
    build: () => must(playHarmoniesUntil(1, st => myTurn(st) && tokensOnBoard(st, HARMONIES_LAB_ME) >= 12 && st.hand?.spot == null, 'B', true), 'sideB') },
  { id: 'lastRound', title: 'The last round', note: 'A board is nearly full: the round plays out to the first player. Sam started, so he watches.',
    build: () => must(playHarmoniesUntil(2, st => st.phase === 'lastRound' && st.hand?.spot == null), 'lastRound') },
  { id: 'ended', title: 'The count', note: 'The game over: every category counted.',
    build: () => must(playHarmoniesUntil(1, st => st.phase === 'ended'), 'ended') },
]

export function harmoniesSituation(id: string): HarmoniesState {
  const s = HARMONIES_SITUATIONS.find(x => x.id === id)
  if (!s) throw new Error(`no harmonies situation ${id}`)
  return s.build()
}
