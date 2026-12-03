// Two Rooms and a Boom's tutorial (/#/tutorials/twoRooms): six at the table, you're Sam on the Blue team in Room A.
// Look at your card, go to your room, then the host's three rounds: start one, the leaders send hostages, time runs
// out (scripted), start the next, then the reveal. Hidden-role game: only your own card is shown. The round clock
// stands still (clock.ts); "time runs out" is a scripted watch step that sets the frozen clock to 0.
// registry.test.ts and twoRooms.test.ts play the whole script.
import type { TRBGameState } from '../types/twoRooms'
import { normalizeTRBGame } from '../hooks/normalize'
import { advanceTRBRound, startTRBGame } from '../utils/twoRoomsLogic'
import { TRB_SEED, applyRoom, lobby, withSeed } from '../screens/lampLabScenarios'
import { getStoredName } from '../utils/roomCode'
import { freeze } from './clock'
import type { TutorialDef, TutorialRules } from './types'

export const TRB_ME = 'sam'
const storedName = () => { try { return getStoredName().trim() || 'Sam' } catch { return 'Sam' } }

/** a table as the database would hold it, with the round clock stood still ("ms left") */
export const normalizeTRBTut = (raw: unknown): TRBGameState => freeze(normalizeTRBGame(raw))

const ap = (st: TRBGameState, u: Partial<TRBGameState>): TRBGameState => normalizeTRBTut({ ...st, ...u })

/** Six players, roles and rooms dealt (the lab's `trbPlaying`): Sam is a Blue team member in Room A. */
export function trbStart(): TRBGameState {
  return withSeed(TRB_SEED, () => {
    const lb = lobby('twoRooms', normalizeTRBGame)
    const st = applyRoom(lb, startTRBGame(lb) as Record<string, unknown>, normalizeTRBGame)
    const me = st.players[TRB_ME]
    return normalizeTRBTut({ ...st, players: { ...st.players, [TRB_ME]: { ...me, name: storedName() } } })
  })
}

/** the round's time has run out: the frozen clock reads 0 */
const timeUp = (st: TRBGameState) => st.phase === 'playing' && st.roundIndex >= 0 && st.roundTimerEndsAt === 0

/** the time runs out, once, when a round is on */
export function trbBot(st: TRBGameState): TRBGameState | null {
  if (st.phase !== 'playing' || st.roundIndex < 0 || timeUp(st)) return null
  return ap(st, { roundTimerEndsAt: 0 })
}

export const TRB_RULES: TutorialRules<TRBGameState> = {
  bot: trbBot,
  freeBot: () => null,
  myMove: st => trbBot(st) === null,
  normalize: normalizeTRBTut,
  ended: st => st.phase === 'ended',
  watchHint: 'The round is running.',
}

const advance = (st: TRBGameState) => ap(st, advanceTRBRound(st))
const CONTINUE = '[data-tut="continue"]'

function startRound(id: string, n: number, s: { title: string; text: string }) {
  return {
    id, go: 'move' as const, title: s.title, text: s.text, hint: `Tap Start round ${n}.`,
    aim: () => [{ sel: [CONTINUE] }],
    accept: (p: TRBGameState, nx: TRBGameState) => nx.roundIndex === p.roundIndex + 1 && nx.phase === 'playing',
    done: (st: TRBGameState) => st.roundIndex === n - 1,
    play: advance,
  }
}

const TIME = 'Nobody knows who is on which team, so the talking is the game.'

export const TWO_ROOMS_TUTORIAL: TutorialDef<TRBGameState> = {
  game: 'twoRooms',
  title: 'Two Rooms and a Boom: three rounds',
  start: trbStart,
  steps: [
    { id: 'hi', go: 'next', title: 'Two teams, two rooms',
      text: 'Six players are split into two rooms. There is a Blue team led by the President and a Red team led by the Bomber. If the Bomber ends up in the same room as the President, Red wins. Otherwise Blue does.' },
    {
      id: 'card', go: 'move', title: 'Your card', hint: 'Hold the card.',
      text: 'The phone deals you a room and a role, and only you see them. Hold the card to look. You’re Blue team, in Room A: you don’t know who the President or the Bomber is.',
      aim: () => [{ sel: ['[data-trb="card"] .pg-card'] }],
      until: '.pg-card[data-held="true"]',
    },
    { id: 'room', go: 'next', title: 'Go to your room', aim: () => [{ sel: ['[data-trb="room"]'] }],
      text: 'Your room is public: go and stand with everyone else in Room A. Your team and role stay on the card.' },
    { id: 'share', go: 'next', title: 'Sharing', text: 'You can show your card to someone, or just tell them your team: you can say anything, true or not. The Blue team wants to find the President and keep them away from the Bomber. Red wants the opposite.' },
    startRound('round1', 1, { title: 'Start round 1', text: 'The host starts each round, and that’s you. The clock is for the whole table: three minutes for round one.' }),
    { id: 'hostages', go: 'next', title: 'Hostages', aim: () => [{ sel: ['[data-trb="hostages"]'] }],
      text: `Each room picks a leader, and the leader chooses who to send across when the round ends: with six players, one hostage each way. ${TIME}` },
    { id: 'time1', go: 'watch', title: 'Time runs out', hint: 'The round is running.', text: 'Three minutes pass. Talk, trade information, and decide who to trust.' },
    startRound('round2', 2, { title: 'Start round 2', text: 'The hostages have crossed over. Round two is shorter: two minutes.' }),
    { id: 'time2', go: 'watch', title: 'Time runs out', hint: 'The round is running.', text: 'Two minutes pass, and the leaders swap their hostages again.' },
    startRound('round3', 3, { title: 'Start round 3', text: 'The last round is one minute. This is when the Bomber must reach the President’s room, or the Blue team must stop it.' }),
    { id: 'time3', go: 'watch', title: 'Time runs out', hint: 'The round is running.', text: 'The final hostages cross.' },
    {
      id: 'result', go: 'move', title: 'Show the result', hint: 'Tap Show the result.',
      text: 'When the last timer ends, the host reveals. Everyone shows their card.',
      aim: () => [{ sel: [CONTINUE] }],
      accept: (_p, n) => n.phase === 'ended', done: st => st.phase === 'ended',
      play: advance,
    },
    { id: 'win', go: 'next', title: 'Who won?', aim: () => [{ sel: ['[data-trb="result"]'] }],
      text: 'Everyone reveals now. Are the President and the Bomber in the same room? If so, Red wins, otherwise Blue. The phone doesn’t track who stood where: you check it at the table.' },
    { id: 'end', go: 'end', title: 'That’s Two Rooms and a Boom', text: 'With an odd number of players there is also a Gambler, who bets on the winner. Play on, or start again.' },
  ],
}
