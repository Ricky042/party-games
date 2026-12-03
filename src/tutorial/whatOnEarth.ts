// What On Earth's tutorial (/#/tutorials/whatOnEarth): one free-for-all turn on the real play screen, six at the table.
// Priya and Dela are the Aliens and can't see the Earth card; you're a Human, describing it with the Translator card.
// You mark their right answers, skip a card, and the turn is scored (a boost for every three). Time stands still
// (clock.ts): the turn clock is frozen, so "Get ready" ends and "time's up" are the bot's moves. Every move goes
// through the rules; registry.test.ts plays the whole script.
import type { WOEGameState } from '../types/whatOnEarth'
import { normalizeWOEGame } from '../hooks/normalize'
import { markWOEGuess, resolveWOETurn, skipWOEConcept, startWOEGame } from '../utils/woeGameLogic'
import { WOE_SEED, applyRoom, lobby, withSeed } from '../screens/lampLabScenarios'
import { freeze, onClock } from './clock'
import type { TutorialDef, TutorialRules, TutorialStep } from './types'

export const WOE_ME = 'sam'
const ALIENS = ['priya', 'dela']

/** the turn is on once its clock is down to the turn itself (the 4 s of "Get ready" gone, and a little over so the
 *  screen never flickers back to it) */
const turnLeft = (st: WOEGameState) => st.turnDurationSeconds * 1000 - 2000
const readyOver = (st: WOEGameState) => st.turnTimerEndsAt != null && st.turnTimerEndsAt <= st.turnDurationSeconds * 1000
const guessed = (st: WOEGameState) => Object.values(st.alienGuessCounts ?? {}).reduce((a, b) => a + b, 0)

/** you're a Human; Priya and Dela are the Aliens (seed WOE_SEED, the seat the window starts at moved on one) */
export function woeStart(): WOEGameState {
  return withSeed(WOE_SEED, () => {
    const lb = lobby('whatOnEarth', normalizeWOEGame)
    const st = applyRoom(lb, startWOEGame(lb, 20, 150) as Record<string, unknown>, normalizeWOEGame)
    return freeze({ ...st, startOffset: 1, alienIds: [...ALIENS] })
  })
}

const run = (st: WOEGameState, f: (g: WOEGameState) => object): WOEGameState | null =>
  onClock(st, g => applyRoom(g, f(g) as Record<string, unknown>, normalizeWOEGame))

/** the clock moved past "Get ready", or a new turn's */
const past = (st: WOEGameState): WOEGameState => ({ ...st, turnTimerEndsAt: turnLeft(st) })
/** the turn's time runs out: scored, the next turn dealt (and its "Get ready" over) */
const timeUp = (st: WOEGameState): WOEGameState | null => {
  const n = run(st, g => resolveWOETurn(g))
  return n && n.phase === 'playing' ? past(n) : n
}

/** the bot: "Get ready" ends; after three right answers the time runs out */
export function woeBot(st: WOEGameState): WOEGameState | null {
  if (st.phase !== 'playing') return null
  if (!readyOver(st)) return past(st)
  if (st.turnIndex === 0 && guessed(st) >= 3) return timeUp(st)
  return null
}
/** after the tutorial: the turns still end at three right answers; when you're an Alien, the Humans mark for you */
export function woeFreeBot(st: WOEGameState): WOEGameState | null {
  if (st.phase !== 'playing') return null
  if (!readyOver(st)) return past(st)
  if (guessed(st) >= 3) return timeUp(st)
  if (st.alienIds?.includes(WOE_ME)) return run(st, g => markWOEGuess(g, WOE_ME))
  return null
}
export const woeMine = (st: WOEGameState): boolean => st.phase === 'playing' && readyOver(st) && !(st.turnIndex === 0 && guessed(st) >= 3)

const count = (st: WOEGameState, id: string) => st.alienGuessCounts?.[id] ?? 0

function mark(id: string, alien: string, s: { title: string; text: string; done: (st: WOEGameState) => boolean }): TutorialStep<WOEGameState> {
  return {
    id, title: s.title, text: s.text, go: 'move', hint: 'Tap the lit button.',
    aim: () => [{ sel: [`[data-tut="woe-mark:${alien}"]`] }],
    accept: (p, n) => count(n, alien) === count(p, alien) + 1,
    done: s.done,
    play: st => run(st, g => markWOEGuess(g, alien)),
  }
}

export const WHAT_ON_EARTH_TUTORIAL: TutorialDef<WOEGameState> = {
  game: 'whatOnEarth',
  title: 'What On Earth: a turn',
  start: woeStart,
  steps: [
    { id: 'hi', go: 'next', title: 'Aliens and Humans',
      text: 'Each turn two players are Aliens, and everyone else is a Human. The Humans see an Earth card and describe it without saying its words. The Aliens, here Priya and Dela, race to guess it. You’re a Human.' },
    { id: 'ready', go: 'watch', title: 'Get ready', hint: 'The turn is about to start.', text: 'Everyone sees who they are for a moment, then the clock starts.' },
    { id: 'earth', go: 'next', title: 'The Earth card', aim: () => [{ sel: ['[data-woe="earth"]'] }],
      text: 'This is what the Aliens must guess. Only the Humans can see it. Describe it any way you like, but never say the words on it.' },
    { id: 'translator', go: 'next', title: 'The Translator card', aim: () => [{ sel: ['[data-woe="translator"]'] }],
      text: 'To make it harder, every word you say must start with the next letter on this card, in order. A dash means any word. Tap a letter when you’ve used it.' },
    mark('mark1', 'priya', { title: 'A right answer', done: st => count(st, 'priya') === 1,
      text: 'Say Priya calls out the right answer. Tap her button. Wrong guesses never cost anything, so Aliens just shout.' }),
    mark('mark2', 'dela', { title: 'Two Aliens racing', done: st => count(st, 'dela') === 1,
      text: 'The card flipped to its other side. This time Dela got it first: give it to her.' }),
    {
      id: 'skip', go: 'move', title: 'Too hard? Skip it', hint: 'Tap Skip this card.',
      text: 'A new card is up and it’s a stinker. Skip it: no score, just the next concept.',
      aim: () => [{ sel: ['[data-tut="woe-skip"]'] }],
      accept: (p, n) => guessed(n) === guessed(p) && n.currentConceptSide !== p.currentConceptSide,
      done: st => st.currentConceptSide === 'B' && guessed(st) === 2,
      play: st => run(st, g => skipWOEConcept(g)),
    },
    mark('mark3', 'priya', { title: 'A third', done: st => guessed(st) === 3,
      text: 'Priya gets another. That’s three right answers this turn between the Aliens, and every three earn the Humans a bonus.' }),
    { id: 'time', go: 'watch', title: 'Time’s up', hint: 'The turn is ending.',
      text: 'When the clock reaches zero, the turn is scored and the next pair of Aliens take over.' },
    { id: 'result', go: 'next', title: 'The standings', aim: () => [{ sel: ['[data-woe="standings"]'] }],
      text: 'Each Alien moves one space for every right answer: Priya two, Dela one. Three guessed means every Human moves one too, so you did too. First to 20 sets off the final round, so everyone gets equal turns.' },
    { id: 'end', go: 'end', title: 'That’s the game', text: 'Describe, skip, and mark. Play on for more turns (three right answers ends a turn here), or start over.' },
  ],
}

export const WHAT_ON_EARTH_RULES: TutorialRules<WOEGameState> = {
  bot: woeBot,
  freeBot: woeFreeBot,
  myMove: woeMine,
  normalize: raw => freeze(normalizeWOEGame(raw)),
  ended: st => st.phase === 'ended',
  watchHint: 'The turn is moving on.',
}
