// Duel for Middle-earth's tutorial (/#/tutorials/lotr): chapter I with a rigged front row, four guided moves of yours
// between Priya's scripted ones, then the rest of the chapter to play on. Every move goes through the rules engine, and
// lotr.test.ts plays the whole script, so a change to the rules that breaks a step fails a test.
import type { LotrState, Step } from '../types/lotr'
import { CARDS, RACES, REGIONS } from '../data/lotrCards'
import { buildInitialLotrState, buildLotrPlayer, cardPrice, choose, discardCard, isAvailable, normalizeLotr, playCard, startLotr } from '../utils/lotrLogic'
import { randomChoice, seeded } from '../screens/lotrLabScenarios'
import { getStoredName } from '../utils/roomCode'
import type { TutorialDef, TutorialStep } from './types'

export const TUT_ME = 'you'
export const TUT_THEM = 'priya'

/** The front row, left to right: Priya's two, then yours in the order you play them. */
const FRONT = ['c1-units-helmet', 'c1-coins-c', 'c1-units-sword', 'c1-leadership', 'c1-hobbits', 'c1-quest-horse']
// part two's too (lotr2.ts): Priya never takes a card the tutorial will ask you to play
const YOURS = ['c1-units-sword', 'c1-leadership', 'c1-hobbits', 'c1-quest-horse', 'c2-units-axe', 'c2-hobbits', 'c3-maneuver-gate', 'c3-units-dragon']
/** Priya's picks while they're there; after them, whatever she can take that isn't one of yours */
const HERS = ['c1-coins-c', 'c1-units-helmet']

const rngOf = (st: LotrState) => seeded((st.seq ?? 0) + 11)
/** the name Home remembers, for the opening's "· you" */
export const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }

/** Chapter I dealt from seed 1, then the six cards above put in the front row (swapped with wherever they were). */
export function lotrTutorialStart(name: string): LotrState {
  const lobby = buildInitialLotrState('LEARN1', TUT_ME, name)
  lobby.createdAt = 0
  lobby.hostSide = 'fellowship'
  lobby.players[TUT_THEM] = buildLotrPlayer(TUT_THEM, 'Priya', false)
  lobby.seatOrder = [TUT_ME, TUT_THEM]
  const st = startLotr(normalizeLotr(lobby), seeded(1)) as LotrState
  const layout = st.layout.map(s => ({ ...s }))
  const discard = [...st.discard]
  const front = layout.map((s, i) => ({ s, i })).filter(({ i }) => isAvailable(st, i)).sort((a, b) => a.s.x - b.s.x).map(({ i }) => i)
  FRONT.forEach((id, k) => {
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

/** Priya's next move or choice, or null when it isn't hers to make. */
export function priyaMove(st: LotrState): LotrState | null {
  if (st.phase !== 'playing') return null
  const rng = rngOf(st)
  const step: Step | undefined = st.steps[0]
  if (step) return step.by === TUT_THEM ? choose(st, TUT_THEM, randomChoice(st, step, rng), rng) : null
  if (st.turn !== TUT_THEM) return null
  const open = st.layout.map((s, i) => ({ s, i })).filter(({ s, i }) => isAvailable(st, i) && s.faceUp && !YOURS.includes(s.cardId))
  const afford = (i: number) => cardPrice(st, TUT_THEM, CARDS[st.layout[i].cardId]).total <= st.players[TUT_THEM].coins
  const planned = HERS.map(id => open.find(o => o.s.cardId === id)).find(o => o && afford(o.i))
  const pick = planned ?? open.find(o => afford(o.i))
  if (pick) return playCard(st, TUT_THEM, pick.i, rng)
  return open.length ? discardCard(st, TUT_THEM, open[0].i, rng) : null
}

const slotOf = (st: LotrState, id: string) => st.layout.findIndex(s => s.cardId === id)
/** a row of braziers with the marks drawn under them, and the row's count when it's the whole row */
const bowls = (ids: readonly string[], count?: 'Races' | 'Regions') => [
  ...ids.flatMap(r => [`[data-brazier="${r}"]`, `[data-brazier="${r}"] em`]),
  ...(count ? [`[role="group"][aria-label^="${count}:"]`] : []),
]
const ROAD = 'button[aria-label^="The Quest of the Ring"]'
const mineDone = (st: LotrState) => !st.steps.some(s => s.by === TUT_ME)

function play(id: string, s: { title: string; text: string; read: string; hint?: string }): TutorialStep<LotrState> {
  return {
    id: `play-${id}`, title: s.title, text: s.text, go: 'move', hint: s.hint ?? 'Tap the lit card.',
    aim: st => [{ sel: ['[data-play]'], text: s.read, hint: 'Tap Play.' }, { sel: [`[data-slot="${slotOf(st, id)}"]`] }],
    accept: (_, n) => n.last?.by === TUT_ME && n.last.what === 'play' && n.last.cardId === id,
    done: st => st.players[TUT_ME].cards.includes(id),
  }
}

const watch = (id: string, title: string, text: string): TutorialStep<LotrState> => ({ id, title, text, go: 'watch' })

export const LOTR_TUTORIAL: TutorialDef<LotrState> = {
  game: 'lotr',
  title: 'Duel for Middle-earth',
  start: () => lotrTutorialStart(storedName()),
  steps: [
    { id: 'welcome', go: 'next', title: 'The war for Middle-earth',
      text: 'You play the Fellowship, Priya plays Sauron. There are three ways to win at once, and the sky above the table keeps count of all three.' },
    { id: 'races', go: 'next', title: 'Races', aim: () => [{ sel: bowls(RACES, 'Races') }],
      text: 'Each green card brings a Race and lights its brazier. Light six different Races and you win.' },
    { id: 'regions', go: 'next', title: 'Regions', aim: () => [{ sel: bowls(REGIONS, 'Regions') }],
      text: 'Have a unit or a Fortress in all seven Regions and you win. You start in Arnor, Priya in Mordor. If nobody has won after chapter III, the most Regions wins.' },
    { id: 'quest', go: 'next', title: 'The Quest of the Ring', aim: () => [{ sel: [ROAD] }],
      text: 'Frodo and Sam walk the road to Mount Doom with the Nazgûl behind them. If Frodo and Sam get there, you win. If the Nazgûl catch them, Priya does.' },
    watch('priya1', 'Sauron moves first', 'Watch Priya’s turn. A popup shows everything her move did.'),
    { id: 'front', go: 'next', title: 'The cards you can take', aim: () => [{ sel: ['.cd[data-slot]'] }],
      text: 'You can take only a card with nothing on top of it: these, the front row. The face-down cards above turn over once nothing covers them.' },
    play('c1-units-sword', {
      title: 'Take a card', text: 'Each card’s price is on its tab. This red one is free. Tap it to read it.',
      read: 'Play puts the card in front of you; Discard would give you coins instead.',
    }),
    { id: 'units', go: 'move', title: 'Place your unit', hint: 'Tap a lit Region on the map, then Place.',
      text: 'Red cards bring units, in one of the two Regions the card shows. Pick one.',
      accept: () => true, done: mineDone },
    { id: 'fights', go: 'next', title: 'Units and fights', aim: () => [{ sel: bowls(REGIONS, 'Regions') }],
      text: 'Where both sides have units, one of each is removed until only one side is left. Being there is what counts towards your Regions.' },
    watch('priya2', 'Priya’s turn', 'Sauron plays again. Watch what she does.'),
    play('c1-leadership', {
      title: 'Skills', text: 'Many cards ask for skills. A grey card gives you one every turn, for the rest of the game. This one gives Leadership.',
      read: 'It’s free. Play it to keep Leadership from now on.',
    }),
    watch('priya3', 'Priya’s turn', 'Over to Sauron again.'),
    play('c1-hobbits', {
      title: 'A Race', text: 'The Hobbits ask for Leadership. You have it now, so they cost nothing.',
      read: 'Play it to light the Hobbits’ brazier.',
    }),
    { id: 'alliances', go: 'next', title: 'Alliances', aim: () => [{ sel: bowls(['hobbits']) }],
      text: 'A second card of a Race you have lets you keep one of two Alliance tokens, a power for the rest of the game. The first time you hold three different Races, you take one of each.' },
    watch('priya4', 'Priya’s turn', 'One more from Sauron.'),
    play('c1-quest-horse', {
      title: 'Paying for what you lack', text: 'This blue card asks for Strength, which you don’t have. Each skill you lack costs 1 coin, so it costs 1.',
      read: 'Play it to move Frodo and Sam a step along the road.',
    }),
    { id: 'bonuses', go: 'next', title: 'One step closer', aim: () => [{ sel: [ROAD] }],
      text: 'Bonuses wait along the road for both sides: a coin at step 3, a unit at 6, another turn at 9, and at 12 you knock down an enemy Fortress.' },
    { id: 'coins', go: 'next', title: 'Coins', aim: () => [{ sel: ['[data-bar="me"] [data-coin]'] }],
      text: 'Your coins are here. Short of them? Discard any card you could take instead: 1 coin in chapter I, 2 in II, 3 in III.' },
    { id: 'landmarks', go: 'next', title: 'Landmarks', aim: () => [{ sel: ['nav.tabs'] }, { sel: ['button[aria-label="Views"]'] }],
      text: 'Instead of a card you can build a Landmark, from the Landmarks view. It places a Fortress in its Region, and costs 1 coin more for each Fortress you already have.' },
    { id: 'danger', go: 'next', title: 'Watch the sky',
      text: 'When anyone is one Race, one Region or two Quest steps from winning, a strip across the table says so. Block them, or race them.' },
    { id: 'end', go: 'end', title: 'That’s how it’s played',
      text: 'Chapters II and III work the same way, with stronger cards. Play on to finish the chapter against Priya, or start again.' },
  ],
}
