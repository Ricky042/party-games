// A Fake Artist Goes to New York's tutorial (/#/tutorials/fakeArtist): two tables of six, on the real screens.
// Table one: you're an artist (the word is Penguin): hold your card, draw your two lines, type a decoy guess, vote.
// Table two: you're the Fake Artist, the drawing done, and you type the guess. Hidden role: only your own card is ever
// shown; who the Fake Artist is stays a secret until the result screen says so. Time stands still (clock.ts): the
// draw, guess and vote timers are frozen, and everything the bots do goes through the real rules. registry.test.ts
// plays the whole script.
import type { FAGameState } from '../types/fakeArtist'
import { normalizeFAGame } from '../hooks/normalize'
import {
  endFAVoting, resolveFAGuessPhase, startFADrawing, startFAGame, submitFADecoy, submitFAGuess, submitFAStroke, submitFAVote,
} from '../utils/faGameLogic'
import { FA_SEEDS, applyRoom, lobby, withSeed } from '../screens/lampLabScenarios'
import { freeze, onClock } from './clock'
import type { TutorialDef, TutorialRules, TutorialStep } from './types'

export const FA_ME = 'sam'

/** What the table draws: a penguin, a stroke at a time (the same lines as the lab's drawing; 400 × 400 canvas). */
export const PENGUIN = [
  'M 200 70 C 150 70 130 120 140 170 C 120 230 125 300 160 330',
  'M 200 70 C 250 70 270 120 260 170 C 280 230 275 300 240 330',
  'M 175 120 L 180 125 M 220 120 L 225 125',
  'M 190 140 L 200 155 L 210 140',
  'M 165 180 C 150 230 160 290 200 300 C 240 290 250 230 235 180',
  'M 140 190 C 115 220 110 250 120 270',
  'M 260 190 C 285 220 290 250 280 270',
  'M 160 330 L 140 345 L 185 340',
  'M 240 330 L 260 345 L 215 340',
  'M 150 345 L 260 350',
]
/** the Fake bot's line: it has to draw something, but it doesn't know the word */
const FAKE_LINE = 'M 60 60 L 340 70'
const DECOY_GUESS = 'Duck'

/** run a rules function on the table: it reads the thawed clock, the table it makes is frozen again */
const run = (st: FAGameState, f: (g: FAGameState) => Record<string, unknown>): FAGameState | null =>
  onClock(st, g => applyRoom(g, f(g), normalizeFAGame))

const strokeFor = (st: FAGameState, id: string) => (id === st.fakeArtistId && id !== FA_ME ? FAKE_LINE : PENGUIN[st.drawStep % PENGUIN.length])
const drawer = (st: FAGameState) => (st.drawOrder.length ? st.drawOrder[st.drawStep % st.drawOrder.length] : '')
const typed = (st: FAGameState, id: string) => !!st.guessSubmitted?.[id]
const others = (st: FAGameState) => st.seatOrder.filter(id => id !== FA_ME)

/** Table one: Sam is an artist (seed FA_SEEDS.artist), the word card up. */
export function faTable1(): FAGameState {
  return withSeed(FA_SEEDS.artist, () => {
    const lb = lobby('fakeArtist', normalizeFAGame)
    return freeze(applyRoom(lb, startFAGame(lb, 'Animals', 'Penguin'), normalizeFAGame))
  })
}

/** Table two: Sam is the Fake Artist (seed FA_SEEDS.fake); the drawing is done and it's the guess. */
export function faTable2(): FAGameState {
  return withSeed(FA_SEEDS.fake, () => {
    const lb = lobby('fakeArtist', normalizeFAGame)
    let st = applyRoom(lb, startFAGame(lb, 'Animals', 'Penguin'), normalizeFAGame)
    st = applyRoom(st, startFADrawing(st), normalizeFAGame)
    while (st.phase === 'drawing') st = applyRoom(st, submitFAStroke(st, drawer(st), PENGUIN[st.drawStep % PENGUIN.length]), normalizeFAGame)
    return freeze(st)
  })
}

/** the bots: drawing, typing a decoy (the Fake bot a wrong guess), voting for the Fake (the Fake bot for someone else) */
export function faBot(st: FAGameState): FAGameState | null {
  if (st.phase === 'drawing') {
    const id = drawer(st)
    return id === FA_ME ? null : run(st, g => submitFAStroke(g, id, strokeFor(g, id)))
  }
  if (st.phase === 'reveal') {
    const id = others(st).find(x => !typed(st, x))
    if (!id) return null
    return run(st, g => (id === g.fakeArtistId ? submitFAGuess(id, DECOY_GUESS) : submitFADecoy(id)))
  }
  if (st.phase === 'voting') {
    const id = others(st).find(x => !st.votes?.[x])
    if (!id) return null
    const suspect = id === st.fakeArtistId ? others(st).find(x => x !== id)! : st.fakeArtistId
    return run(st, g => submitFAVote(g, id, suspect))
  }
  return null
}

/** the screen's own write once everyone has typed: the guess phase resolves (the host's screen does it in a room) */
export const faTidy = (st: FAGameState): FAGameState | null =>
  st.phase === 'reveal' && st.seatOrder.every(id => typed(st, id)) ? run(st, g => resolveFAGuessPhase(g)) : null

/** your move, and nothing left for a bot to do */
export function faMine(st: FAGameState): boolean {
  switch (st.phase) {
    case 'wordReveal': return true
    case 'drawing': return drawer(st) === FA_ME
    case 'reveal': return !typed(st, FA_ME) && others(st).every(id => typed(st, id))
    case 'voting': return others(st).every(id => !!st.votes?.[id])
    case 'ended': return true
    default: return false
  }
}

const drewMine = (p: FAGameState, n: FAGameState) =>
  n.drawStep === p.drawStep + 1 && Object.values(n.strokes ?? {}).some(s => s.stepIndex === p.drawStep && s.playerId === FA_ME)
const typedNow = (p: FAGameState, n: FAGameState) => !typed(p, FA_ME) && typed(n, FA_ME)

function draw(id: string, s: { title: string; text: string }): TutorialStep<FAGameState> {
  return {
    id, ...s, go: 'move', hint: 'Draw one line, then tap Done.',
    // the canvas until a line is down, then the button that passes it on
    aim: () => [
      { sel: ['[data-tut="fa-done"]:not(:disabled)'], hint: 'Tap Done, pass it on.' },
      { sel: ['[data-tut="fa-start"]'], hint: 'Tap Start drawing.' },
      { sel: ['[data-fa="canvas"]'], hint: 'Drag one line on the canvas. Anything you like.' },
    ],
    accept: drewMine,
    done: st => st.phase !== 'drawing' || drawer(st) !== FA_ME,
    play: st => run(st, g => submitFAStroke(g, FA_ME, strokeFor(g, FA_ME))),
  }
}

const typeIt = (id: string, s: { title: string; text: string; hint: string }, guess: string): TutorialStep<FAGameState> => ({
  id, title: s.title, text: s.text, go: 'move', hint: s.hint,
  aim: () => [
    { sel: ['[data-tut="fa-lock"]:not(:disabled)'], hint: 'Tap Lock in my guess.' },
    { sel: ['[data-fa="guess"]'], hint: 'Tap the box and type anything.' },
  ],
  accept: typedNow,
  done: st => typed(st, FA_ME),
  play: st => run(st, () => (guess ? submitFAGuess(FA_ME, guess) : submitFADecoy(FA_ME))),
})

export const FAKE_ARTIST_TUTORIAL: TutorialDef<FAGameState> = {
  game: 'fakeArtist',
  title: 'A Fake Artist Goes to New York: the basics',
  start: faTable1,
  // the host's screen resolves the guess phase itself once everyone has typed
  passes: (p, n) => p.phase === 'reveal' && n.phase !== 'reveal' && p.seatOrder.every(id => typed(p, id)),
  // the turn alert is the screen's own: the draw step points at its Start drawing (no hold, or the guide never shows)
  steps: [
    { id: 'hi', go: 'next', title: 'One of you is faking',
      text: 'Everyone draws the same word together, one line each. Except one player, the Fake Artist, who was never told it. Find them without giving the word away.' },
    {
      id: 'card', go: 'move', title: 'Your word', hint: 'Hold the card, then tap I’ve seen my word.',
      text: 'Press and hold your card to see it, and let go to hide it. Only you see yours. You’re an artist this round, so your word is Penguin. The Fake Artist sees only the category.',
      aim: () => [
        { sel: ['[data-tut="fa-seen"]:not(:disabled)'], hint: 'Tap I’ve seen my word.' },
        { sel: ['[data-fa="card"]'], hint: 'Press and hold the card.' },
      ],
      accept: (p, n) => p.phase === 'wordReveal' && n.phase === 'drawing',
      done: st => st.phase === 'drawing',
      play: st => run(st, g => startFADrawing(g)),
    },
    { id: 'order', go: 'next', title: 'Turn order', aim: () => [{ sel: ['[data-fa="order"]'] }],
      text: 'You draw in this order, one line each, and then once more round. Your lines show in your own colour.' },
    { id: 'jo', go: 'watch', title: 'Jo draws first', hint: 'Jo is drawing.', text: 'Watch each line go down: it tells you who knows the word.' },
    draw('draw1', { title: 'Your first line', text: 'Add a line that helps show a penguin, but don’t make it so obvious the Fake Artist can copy it.' }),
    { id: 'laps', go: 'watch', title: 'Round the table', hint: 'The others are drawing.', text: 'Everyone else adds a line. Does every line fit a penguin?' },
    draw('draw2', { title: 'Your second line', text: 'The second lap. Finish what you started: a line that only someone who knows the word would draw.' }),
    { id: 'finish', go: 'watch', title: 'The last lines', hint: 'The others are drawing, then typing.', text: 'The last few lines go down, and then everyone types a guess.' },
    { id: 'guessIntro', go: 'next', title: 'The drawing is done', aim: () => [{ sel: ['[data-fa="drawing"]'] }],
      text: 'Everyone types a guess at the word, artists included. Only the Fake Artist’s guess is real; yours is a decoy. That way nobody can tell who’s really guessing.' },
    typeIt('guess', { title: 'Type a decoy', text: 'You know the word, so type anything. Keep a straight face.', hint: 'Type a guess, then lock it in.' }, ''),
    { id: 'voteWatch', go: 'watch', title: 'Everyone votes', hint: 'The others are voting.', text: 'The Fake Artist got it wrong, so now the table votes on who it was.' },
    {
      id: 'vote', go: 'move', title: 'Who’s the Fake?', hint: 'Tap the player you suspect.',
      text: 'Look at whose lines don’t fit a penguin, and tap your suspect. You can change your vote until voting closes.',
      aim: () => [{ sel: ['[data-fa="votes"]'] }],
      accept: (p, n) => !!n.votes?.[FA_ME] && n.votes[FA_ME] !== p.votes?.[FA_ME],
      done: st => !!st.votes?.[FA_ME],
      play: st => run(st, g => submitFAVote(g, FA_ME, g.fakeArtistId)),
    },
    {
      id: 'close', go: 'move', title: 'Close the vote', hint: 'Tap Close voting.',
      text: 'You’re the host, so you can close voting early once everyone has voted.',
      aim: () => [{ sel: ['[data-tut="fa-close"]'] }],
      accept: (_p, n) => n.phase === 'ended', done: st => st.phase === 'ended',
      play: st => run(st, g => endFAVoting(g)),
    },
    { id: 'result', go: 'next', title: 'The result', aim: () => [{ sel: ['[data-fa="result"]'] }],
      text: 'The Fake Artist is shown, with the word and their guess. Name them and the artists win. If they escape the vote, or guess the word, the Fake Artist wins.' },
    {
      id: 'fakeIntro', go: 'next', title: 'Now you’re the Fake', table: faTable2, aim: () => [{ sel: ['[data-fa="drawing"]'] }],
      text: 'A new round, and this time you’re the Fake Artist. You only knew the category, Animals, and drew lines to blend in. Now the drawing is done.',
    },
    { id: 'decoys', go: 'watch', title: 'The artists type', hint: 'The artists are typing.', text: 'Everyone types, so nothing gives you away. The artists’ guesses are decoys.' },
    typeIt('fakeGuess', { title: 'Guess the word', text: 'This guess is the real one. Read the drawing: what are those lines? Guess it exactly and you win on the spot; get it wrong and the table votes.', hint: 'Type your guess, then lock it in.' }, 'Penguin'),
    { id: 'fakeResult', go: 'next', title: 'How it ends', text: 'Right word, and the Fake Artist wins straight away. Wrong word, and the others vote. Either way the host starts the next round.' },
    { id: 'end', go: 'end', title: 'That’s the game', text: 'Draw one line, blend in or call out the fake. Play on to try the table again, or start over.' },
  ],
}

export const FAKE_ARTIST_RULES: TutorialRules<FAGameState> = {
  bot: faBot,
  freeBot: faBot,
  myMove: faMine,
  normalize: raw => freeze(normalizeFAGame(raw)),
  ended: st => st.phase === 'ended',
  watchHint: 'The others are playing.',
  tidy: faTidy,
}
