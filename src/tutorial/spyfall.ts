// Spyfall's tutorial (/#/tutorials/spyfall): two rounds on the real screens. Table one: you're a regular at the Casino
// (Sam, the High Roller) and Jo is the Mole: look at your card, ask around, call a vote, name Jo, the Mole is caught,
// the scores. Table two: you're the Mole and name the location. Every other seat is scripted; hidden-role game, so only
// your own card is ever shown. The clock stands still (clock.ts): the vote's window is kept as "ms left" in
// `activeVote.deadline` (a key clock.ts doesn't know), and the kit gives the screen the present on its tick.
// registry.test.ts and spyfall.test.ts play the whole script.
import type { SpyfallGameState } from '../types/spyfall'
import { normalizeSpyfallGame } from '../hooks/normalize'
import { beginSpyfallSetup, callSpyfallVote, castSpyfallVote, guessSpyfallLocation, resolveSpyfallVoteTimeout, VOTE_WINDOW_MS } from '../utils/spyfallLogic'
import { SPY_SEEDS, applyRoom, lobby, withSeed } from '../screens/lampLabScenarios'
import { getStoredName } from '../utils/roomCode'
import { CLOCK_EPOCH, freeze } from './clock'
import type { TutorialDef, TutorialRules } from './types'

export const SPY_ME = 'sam'
const storedName = () => { try { return getStoredName().trim() || 'Sam' } catch { return 'Sam' } }

/** what a table holds as the database would hold it, with the clocks stood still: every deadline as "ms left", and the
 *  vote's window (`deadline`, which clock.ts doesn't know) as its length */
export function normalizeSpyfallTut(raw: unknown): SpyfallGameState {
  const gs = normalizeSpyfallGame(raw)
  const g = freeze(gs)
  return g.activeVote && g.activeVote.deadline >= CLOCK_EPOCH ? { ...g, activeVote: { ...g.activeVote, deadline: VOTE_WINDOW_MS } } : g
}

const ap = (st: SpyfallGameState, u: Partial<SpyfallGameState>): SpyfallGameState => normalizeSpyfallTut({ ...st, ...u })

/** The round under way (the lab's `spyfallRound`), preset locations, with you named as you are on Home. */
function table(seed: number): SpyfallGameState {
  return withSeed(seed, () => {
    let st = applyRoom(lobby('spyfall', normalizeSpyfallGame), { locationMode: 'preset' }, normalizeSpyfallGame)
    st = applyRoom(st, beginSpyfallSetup(st) as Record<string, unknown>, normalizeSpyfallGame)
    const me = st.players[SPY_ME]
    return normalizeSpyfallTut({ ...st, players: { ...st.players, [SPY_ME]: { ...me, name: storedName() } } })
  })
}
export const spyNotSpyStart = () => table(SPY_SEEDS.notSpy)
export const spySpyStart = () => table(SPY_SEEDS.spy)

export const spyOf = (st: SpyfallGameState) => st.currentRound!.spyId

/** the others at a vote: each non-Mole, in seat order, who hasn't voted yet votes for the Mole; then the window ends */
export function spyBot(st: SpyfallGameState): SpyfallGameState | null {
  const v = st.activeVote
  if (!v || st.roundResult || !st.currentRound) return null
  if (v.votes[SPY_ME] == null) return null
  const spy = spyOf(st)
  const voter = st.seatOrder.find(id => id !== SPY_ME && id !== spy && v.votes[id] == null)
  if (voter) return ap(st, castSpyfallVote(st, voter, spy))
  return ap(st, resolveSpyfallVoteTimeout(st))
}
export const spyMine = (st: SpyfallGameState) => spyBot(st) === null

export const SPYFALL_RULES: TutorialRules<SpyfallGameState> = {
  bot: spyBot,
  freeBot: () => null,
  myMove: spyMine,
  normalize: normalizeSpyfallTut,
  ended: st => st.roundResult != null,
  watchHint: 'The others are voting.',
}

const HUD_CARD = 'nav[aria-label="Game menu"] button:first-child'
const SHEET_OPEN = '[role="dialog"]:not([aria-label^="Learn to play"])'  // the guide panel is a dialog too

export const SPYFALL_TUTORIAL: TutorialDef<SpyfallGameState> = {
  game: 'spyfall',
  title: 'Spyfall: finding the Mole',
  start: spyNotSpyStart,
  steps: [
    { id: 'hi', go: 'next', title: 'One place, one Mole',
      text: 'Everyone at the table is told where you all are, except one player: the Mole. The Mole has to bluff. The rest have to find them without giving the place away.' },
    {
      id: 'card', go: 'move', title: 'Your card', hint: 'Tap My card, then hold the card.',
      text: 'Your phone shows only your own card. Hold it to see the place and your role there. Nobody else can see it, so keep it covered.',
      aim: () => [{ sel: ['[data-spy="card"] .pg-card'], hint: 'Hold the card until it turns over.' }, { sel: [HUD_CARD], hint: 'Tap My card.' }],
      until: '.pg-card[data-held="true"]',
    },
    {
      id: 'closeCard', go: 'move', title: 'Casino', hint: 'Tap the cross to close it.',
      text: 'You’re at the Casino, a High Roller. Let go and close the card; you can look again any time from My card.',
      aim: () => [{ sel: [`${SHEET_OPEN} button[aria-label="Close"]`] }],
      until: `body:not(:has(${SHEET_OPEN})) [data-tut="call-vote"]`,
    },
    { id: 'ask', go: 'next', title: 'Ask each other', aim: () => [{ sel: ['[data-spy="places"]'] }],
      text: 'Take turns asking anyone a question about the place, out loud, and answer so the others can tell you know it without telling the Mole. Every possible place is listed here; tap one to cross it out.' },
    {
      id: 'call', go: 'move', title: 'Call a vote', hint: 'Tap Call a vote.',
      text: 'Anyone can call a vote at any time. You’ve noticed Jo asking about the dealer’s name and nothing else. Call it.',
      aim: () => [{ sel: ['[data-tut="call-vote"]'] }],
      accept: (p, n) => !p.activeVote && !!n.activeVote, done: st => !!st.activeVote,
      play: st => ap(st, callSpyfallVote(st, SPY_ME)),
    },
    {
      id: 'vote', go: 'move', title: 'Name the Mole', hint: 'Tap Jo.',
      text: 'Pick who you think the Mole is. For the vote to count, everyone but the accused must pick the same player before the time is up: a right name catches the Mole, a wrong one lets them win.',
      aim: st => [{ sel: [`[data-spy="vote:${jo(st)}"]`] }],
      accept: (p, n) => n.activeVote?.votes[SPY_ME] === jo(n) && p.activeVote?.votes[SPY_ME] == null, done: st => st.activeVote?.votes[SPY_ME] === jo(st),
      play: st => ap(st, castSpyfallVote(st, SPY_ME, jo(st))),
    },
    { id: 'caught', go: 'watch', title: 'Everyone agrees', hint: 'The others are voting.',
      text: 'The others have been watching Jo too. When the time runs out the votes are counted.' },
    { id: 'scores', go: 'next', title: 'The Mole is caught', aim: () => [{ sel: ['[data-spy="scores"]'] }],
      text: 'Jo was the Mole. Everyone else scores a point, and each of you who named Jo scores another. The phone tells everyone who the Mole was and where you all were.' },
    {
      id: 'spy', go: 'next', title: 'Now you’re the Mole', table: spySpyStart,
      aim: () => [{ sel: ['[data-tut="guess"]'] }],
      text: 'A new round, and this time you’re the Mole. You don’t know the place. Listen to how the others answer, cross out the places that can’t be it, and bluff.',
    },
    {
      id: 'guess', go: 'move', title: 'Guess the place', hint: 'Tap Guess the location.',
      text: 'The Mole may name the place at any time, once. You’ve heard enough about cameras and a director: it’s the Movie Studio.',
      aim: st => [{ sel: [`[data-spy="guess:${st.currentRound?.location}"]`] }, { sel: ['[data-tut="guess"]'] }],
      accept: (_p, n) => n.roundResult?.kind === 'spyGuessedRight', done: st => st.roundResult?.kind === 'spyGuessedRight',
      play: st => ap(st, guessSpyfallLocation(st, st.currentRound!.location)),
    },
    { id: 'escape', go: 'next', title: 'Other ways to win', aim: () => [{ sel: ['[data-spy="scores"]'] }],
      text: 'A right guess is worth four points. The Mole can also win by lasting until the clock runs out, or if everyone wrongly accuses someone else. A wrong guess loses the round on the spot.' },
    { id: 'end', go: 'end', title: 'That’s Spyfall', text: 'The host starts the next round and a new Mole is chosen. Play on, or start again.' },
  ],
}

const jo = (st: SpyfallGameState) => spyOf(st)
