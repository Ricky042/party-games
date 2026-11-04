// Duel for Middle-earth's tutorial, part two (/#/tutorials/lotr/2): chapters II and III on two tables reached through
// the rules (seeded play from part one's start), then rigged. Chapter II: a red card free by the sword chain, a second
// Hobbits card free by the pot chain and the Alliance it brings, Minas Tirith built. Chapter III: one Region from all
// seven with the danger strip up, a purple maneuver, then the red card that takes the seventh Region and wins.
import type { LotrState, Region } from '../types/lotr'
import { REGIONS } from '../data/lotrCards'
import { isAvailable } from '../utils/lotrLogic'
import { randomStep, seeded } from '../screens/lotrLabScenarios'
import type { TutorialDef, TutorialStep } from './types'
import { TUT_ME, TUT_THEM, lotrTutorialStart, storedName } from './lotr'

/** Seeded play from part one's table until `chapter` has just been dealt; then it's your move. */
function reach(chapter: 2 | 3): LotrState {
  for (let seed = 1; seed < 200; seed++) {
    const rng = seeded(seed)
    let st = lotrTutorialStart(storedName())
    for (let k = 0; k < 400 && st.phase === 'playing'; k++) {
      if (st.chapter === chapter && st.layout.every(s => !s.taken) && !st.steps.length) return { ...st, turn: TUT_ME }
      st = randomStep(st, rng)
    }
  }
  throw new Error('no seed reached chapter ' + chapter)
}

/** The front row, left to right, swapped in from wherever those cards were. */
function rigFront(st: LotrState, ids: string[]): LotrState {
  const layout = st.layout.map(s => ({ ...s }))
  const discard = [...st.discard]
  const front = layout.map((s, i) => ({ s, i })).filter(({ i }) => isAvailable(st, i)).sort((a, b) => a.s.x - b.s.x).map(({ i }) => i)
  ids.forEach((id, k) => {
    const to = front[k]
    const from = layout.findIndex(s => s.cardId === id)
    if (from === to) return
    const was = layout[to].cardId
    if (from >= 0) layout[from].cardId = was
    else discard[discard.indexOf(id)] = was
    layout[to].cardId = id
  })
  return { ...st, layout, discard }
}

const emptyBoard = () => ({
  units: Object.fromEntries(REGIONS.map(r => [r, {}])) as LotrState['units'],
  fortresses: Object.fromEntries(REGIONS.map(r => [r, []])) as unknown as LotrState['fortresses'],
})

/** Chapter II: what you played in chapter I (the sword, Leadership, the Hobbits with the pot, skills), 8 coins. */
export function lotrChapter2(): LotrState {
  const st = rigFront(reach(2), ['c2-units-axe', 'c2-hobbits'])
  const { units, fortresses } = emptyBoard()
  units.arnor[TUT_ME] = 2
  units.lindon[TUT_ME] = 1
  units.mordor[TUT_THEM] = 2
  units.rhovanion[TUT_THEM] = 1
  const p = st.players
  return {
    ...st, units, fortresses, steps: [],
    landmarksOpen: ['minasTirith', 'bree', 'helmsDeep'],
    landmarkStack: st.landmarkStack.filter(id => !['minasTirith', 'bree', 'helmsDeep'].includes(id)).concat(st.landmarksOpen.filter(id => !['minasTirith', 'bree', 'helmsDeep'].includes(id))),
    players: {
      [TUT_ME]: { ...p[TUT_ME], coins: 8, quest: 3, tokens: [], landmarks: [],
        cards: ['c1-units-sword', 'c1-leadership', 'c1-hobbits', 'c1-quest-horse', 'c1-ruse-a', 'c1-strength-a', 'c1-courage-a'] },
      [TUT_THEM]: { ...p[TUT_THEM], coins: 4, quest: 2, tokens: [], landmarks: [],
        cards: ['c1-coins-c', 'c1-units-helmet', 'c1-knowledge', 'c1-ruse-b', 'c1-quest-tankard', 'c1-elves'] },
    },
  }
}

/** Chapter III: you're in six Regions (Rhovanion is Priya's), Minas Tirith built; 20 coins for the dear cards. */
export function lotrChapter3(): LotrState {
  const st = rigFront(reach(3), ['c3-maneuver-gate', 'c3-units-dragon'])
  const { units, fortresses } = emptyBoard()
  const mine: Region[] = ['lindon', 'arnor', 'enedwaith', 'rohan', 'gondor']
  for (const r of mine) units[r][TUT_ME] = 2
  fortresses.gondor = [TUT_ME]
  fortresses.mordor = [TUT_ME]
  units.mordor[TUT_THEM] = 2
  units.rhovanion[TUT_THEM] = 2
  const p = st.players
  return {
    ...st, units, fortresses, steps: [],
    players: {
      [TUT_ME]: { ...p[TUT_ME], coins: 20, quest: 7, tokens: ['hobbitsEagle'], landmarks: ['minasTirith'],
        cards: ['c1-units-sword', 'c1-leadership', 'c1-hobbits', 'c1-quest-horse', 'c1-ruse-a', 'c1-strength-a', 'c1-courage-a', 'c2-units-axe', 'c2-hobbits', 'c2-courage', 'c2-ruse'] },
      [TUT_THEM]: { ...p[TUT_THEM], coins: 6, quest: 6, tokens: [], landmarks: [],
        cards: ['c1-coins-c', 'c1-units-helmet', 'c1-knowledge', 'c1-ruse-b', 'c1-quest-tankard', 'c1-elves', 'c2-coins', 'c2-strength', 'c2-units-bow'] },
    },
  }
}

const slotOf = (st: LotrState, id: string) => st.layout.findIndex(s => s.cardId === id)
const mineDone = (st: LotrState) => !st.steps.some(s => s.by === TUT_ME)
const bowls = (ids: readonly string[]) => ids.flatMap(r => [`[data-brazier="${r}"]`, `[data-brazier="${r}"] em`])

function play(id: string, s: { title: string; text: string; read: string }): TutorialStep<LotrState> {
  return {
    id: `play-${id}`, title: s.title, text: s.text, go: 'move', hint: 'Tap the lit card.',
    aim: st => [{ sel: ['[data-play]'], text: s.read, hint: 'Tap Play.' }, { sel: [`[data-slot="${slotOf(st, id)}"]`] }],
    accept: (_, n) => n.last?.by === TUT_ME && n.last.what === 'play' && n.last.cardId === id,
    done: st => st.players[TUT_ME].cards.includes(id),
  }
}
const choice = (id: string, title: string, text: string, hint: string): TutorialStep<LotrState> =>
  ({ id, title, text, go: 'move', hint, accept: () => true, done: mineDone })
const watch = (id: string, title: string, text: string): TutorialStep<LotrState> => ({ id, title, text, go: 'watch' })

export const LOTR_TUTORIAL_2: TutorialDef<LotrState> = {
  game: 'lotr2',
  title: 'Duel for Middle-earth: chapters II and III',
  start: lotrChapter2,
  steps: [
    { id: 'ch2', go: 'next', title: 'Chapter II',
      text: 'A new chapter is dealt when the last card of one is taken. Its cards are stronger and ask for more skills, and a discard is now worth 2 coins.' },
    play('c2-units-axe', {
      title: 'A chain', text: 'This red card asks for three skills you lack, but its corner shows the sword, and you played the sword in chapter I. A chained card costs nothing.',
      read: 'Free, by the sword. Play it.',
    }),
    choice('units', 'Into battle', 'Two units, in Mordor or Rohan. In Mordor they fight Priya’s two, one for one.', 'Choose a Region, then Place.'),
    watch('priya1', 'Priya’s turn', 'Sauron plays.'),
    play('c2-hobbits', {
      title: 'A second Race card', text: 'Another Hobbits card, free by the pot you got from the first. A second card of a Race you have brings an Alliance.',
      read: 'Free, by the pot. Play it.',
    }),
    choice('tokens', 'Alliance tokens', 'Keep one of the Hobbits’ two tokens: a power for the rest of the game. The other goes back.', 'Tap a token, then Keep.'),
    { id: 'kept', go: 'next', title: 'Your token', aim: () => [{ sel: ['[data-bar="me"]'] }],
      text: 'It sits on your bar. Tap it any time to read it. The first time you hold three different Races, you take a token of each, once a game.' },
    watch('priya2', 'Priya’s turn', 'Sauron again.'),
    {
      id: 'landmark', go: 'move', title: 'Build a Landmark', hint: 'Open the Landmarks.',
      text: 'Instead of a card, build Minas Tirith: a Fortress and a unit in Gondor, and two Quest steps. It asks for skills like a card does.',
      aim: () => [
        { sel: ['[data-build]'], text: 'Build it. Each Fortress you have makes the next Landmark cost 1 coin more.', hint: 'Tap Build.' },
        { sel: ['[data-lm="minasTirith"]'], hint: 'Tap Minas Tirith.' },
        { sel: ['[data-tab="landmarks"]'] },
        { sel: ['[data-view="landmarks"]'] },
        { sel: ['button[aria-label="Views"]'] },
      ],
      accept: (_, n) => n.last?.by === TUT_ME && n.last.what === 'landmark',
      done: st => st.players[TUT_ME].landmarks.includes('minasTirith'),
    },
    { id: 'fortress', go: 'next', title: 'Fortresses', aim: () => [{ sel: bowls(['gondor']) }],
      text: 'A Fortress counts as being in its Region, like a unit, but it never fights and never blocks.' },
    // ── chapter III ──────────────────────────────────────────────────────────────────────────────────────────
    { id: 'ch3', go: 'next', title: 'Chapter III', table: lotrChapter3,
      text: 'The last chapter. If nobody has won when its last card is taken, the most Regions wins, and level is a shared win.' },
    { id: 'danger', go: 'next', title: 'One Region to go', aim: () => [{ sel: ['.dstrip'] }],
      text: 'You’re in six Regions. One more, Rhovanion, and you win at once. The strip says so; when it’s Priya who’s close, it says that too.' },
    play('c3-maneuver-gate', {
      title: 'A purple card', text: 'Purple cards come in chapter III. This one removes an enemy unit, then takes a coin from Priya, twice.',
      read: 'Play it, then pick Priya’s unit in Rhovanion.',
    }),
    choice('remove', 'Remove a unit', 'Take one of Priya’s units out of Rhovanion.', 'Choose a Region, then Remove.'),
    watch('priya3', 'Priya’s turn', 'She can’t stop you now.'),
    play('c3-units-dragon', {
      title: 'The seventh Region', text: 'Three units, for Rhovanion or Gondor.',
      read: 'Play it, and put them in Rhovanion.',
    }),
    choice('win', 'Into Rhovanion', 'Three of yours against Priya’s one: two stay, and Rhovanion is yours.', 'Choose Rhovanion, then Place.'),
    { id: 'end', go: 'end', title: 'Victory', place: 'top',
      text: 'Seven Regions: you win at once. Every way to win works like this, the moment it happens: the Quest’s end, six Races, or all seven Regions.' },
  ],
}
