// Harmonies' tutorial (/#/tutorials/harmonies): two turns against Priya on a rigged table, side A. Turn one: a dish of
// water and two fields, laid as the Flamingo's habitat; the Flamingo taken from the row and its animal placed. Turn
// two: a mountain, and a trunk with foliage on it (a tree: stacking). Then what scores. Every move goes through the
// rules engine; registry.test.ts plays the whole script.
import type { HarmoniesState, TokenColour } from '../types/harmonies'
import { CARD_BY_ID } from '../data/harmoniesCards'
import { patternSpaces } from '../components/harmonies/hexGrid'
import {
  buildHarmoniesPlayer, buildInitialHarmoniesState, endTurn, placeCube, placeToken, startHarmonies, takeCard, takeDish,
} from '../utils/harmoniesLogic'
import { botStep } from '../utils/harmoniesBot'
import { getStoredName } from '../utils/roomCode'
import type { TutorialDef, TutorialStep } from './types'

export const HM_ME = 'p0'
export const HM_THEM = 'p1'

const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }
export function hmRng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}

const BIRD = 'flamingo'
/** the Flamingo's habitat on your board: water (its animal), then the two fields, in the middle of the board */
export const HABITAT: number[] = (() => {
  const pattern = CARD_BY_ID[BIRD].pattern
  for (const anchor of [11, 10, 12, 6, 16]) {
    const sp = patternSpaces('A', anchor, pattern, 0)
    if (sp) return sp
  }
  throw new Error('no room for the Flamingo')
})()
const [WATER, FIELD1, FIELD2] = HABITAT
/** turn two: a tree and a mountain, clear of the Flamingo */
const TREE_AT = 2
const MOUNTAIN_AT = 20

const DISH_1: TokenColour[] = ['water', 'field', 'field']
const DISH_2: TokenColour[] = ['trunk', 'foliage', 'mountain']

/** Side A, two seats, your move; the dishes and the row set for the script. */
export function hmStart(): HarmoniesState {
  const lobby = buildInitialHarmoniesState('LEARN', HM_ME, storedName())
  lobby.createdAt = 0
  lobby.players[HM_THEM] = buildHarmoniesPlayer(HM_THEM, 'Priya', false, 1)
  lobby.seatOrder.push(HM_THEM)
  const st = startHarmonies({ ...lobby, side: 'A', spirits: false, runningScores: true }, hmRng(11), 0)!
  st.turn = HM_ME
  st.supply = [['mountain', 'mountain', 'building'], ['trunk', 'trunk', 'foliage'], [...DISH_1], ['water', 'mountain', 'field'], ['foliage', 'water', 'water']]
  st.row = [BIRD, ...st.row.filter(id => id !== BIRD).slice(0, 4)]
  st.deck = st.deck.filter(id => !st.row.includes(id))
  // what refills the dish you take on turn one, so turn two's is waiting: the bag's top three (taken from further down,
  // so the bag's counts stay true)
  const bag = [...st.bag]
  for (const c of DISH_2) bag.splice(bag.lastIndexOf(c), 1)
  st.bag = [...DISH_2, ...bag]
  st.bagCount = st.bag.length
  return st
}

/** Priya: she takes a dish other than the one your next turn needs, then plays on as the app's bot, one action at a time. */
export function hmPriya(st: HarmoniesState): HarmoniesState | null {
  if ((st.phase !== 'playing' && st.phase !== 'lastRound') || st.turn !== HM_THEM) return null
  if (st.hand?.spot == null) {
    const keep = dishOf(st, DISH_2)
    const spot = st.supply.findIndex((d, i) => i !== keep && d.length > 0)
    if (spot >= 0) return takeDish(st, HM_THEM, spot)
  }
  return botStep(st, hmRng(7 + st.round))
}
export const hmFreePriya = (st: HarmoniesState) => ((st.phase === 'playing' || st.phase === 'lastRound') && st.turn === HM_THEM ? botStep(st, Math.random) : null)
export const hmMine = (st: HarmoniesState) => (st.phase === 'playing' || st.phase === 'lastRound') && st.turn === HM_ME

const board = (st: HarmoniesState) => st.players[HM_ME].board
const dishOf = (st: HarmoniesState, want: TokenColour[]) => st.supply.findIndex(d => d.join() === want.join())
const slotOf = (st: HarmoniesState, colour: TokenColour) => st.hand ? st.hand.tokens.findIndex((t, i) => t === colour && !st.hand!.placedFrom.includes(i)) : -1

function dish(id: string, want: TokenColour[], s: { title: string; text: string }): TutorialStep<HarmoniesState> {
  return {
    id, ...s, go: 'move', hint: 'Tap the lit dish.',
    aim: st => [{ sel: [`[data-hm="dish:${dishOf(st, want)}"]`] }],
    accept: (p, n) => p.hand?.spot == null && n.hand?.spot != null,
    done: st => st.hand?.spot != null,
    play: st => takeDish(st, HM_ME, dishOf(st, want)),
  }
}

/** place a token of `colour` on `space` (the first of that colour in hand is the one the screen picks when tapped) */
function place(id: string, colour: TokenColour, space: number, s: { title: string; text: string; hint?: string }): TutorialStep<HarmoniesState> {
  const has = (st: HarmoniesState) => board(st)[space].stack.length
  return {
    id, title: s.title, text: s.text, go: 'move', hint: s.hint ?? 'Tap the lit space.',
    aim: st => {
      const slot = slotOf(st, colour)
      const first = st.hand ? st.hand.tokens.findIndex((_, i) => !st.hand!.placedFrom.includes(i)) : -1
      // the screen places the token chosen (the first left, unless another was tapped): pick this colour first if it isn't that one
      return slot === first ? [{ sel: [`[data-hm="space:${space}"]`] }] : [{ sel: [`body:has([data-hm="token:${slot}"][aria-pressed="true"]) [data-hm="space:${space}"]`] }, { sel: [`[data-hm="token:${slot}"]`], hint: 'Tap the token first.' }]
    },
    accept: (p, n) => has(n) === has(p) + 1 && board(n)[space].stack[has(n) - 1] === colour,
    done: st => (st.hand?.placed ?? []).includes(space) && board(st)[space].stack[board(st)[space].stack.length - 1] === colour,
    play: st => placeToken(st, HM_ME, slotOf(st, colour), space),
  }
}

const endMine = (id: string, text: string): TutorialStep<HarmoniesState> => ({
  id, title: 'End your turn', text, go: 'move', hint: 'Tap End turn.',
  aim: () => [{ sel: ['[data-tut="hm-no-card"]'], hint: 'Tap End turn without one.' }, { sel: ['[data-hm="endTurn"]'] }],
  accept: (p, n) => p.turn === HM_ME && n.turn !== HM_ME, done: st => st.turn !== HM_ME,
  play: st => endTurn(st, HM_ME),
})

const holds = (st: HarmoniesState, id: string) => st.players[HM_ME].cards.some(c => c.cardId === id)

export const HARMONIES_TUTORIAL: TutorialDef<HarmoniesState> = {
  game: 'harmonies',
  title: 'Harmonies: the basics',
  start: hmStart,
  steps: [
    { id: 'hi', go: 'next', title: 'A landscape',
      text: 'Each turn you lay three tokens on your board: rivers, fields, mountains, trees and buildings. Then animals come to live in what you’ve made.' },
    { id: 'board', go: 'next', title: 'Your board', aim: () => [{ sel: ['[aria-label="Your board"]', '[data-part="board"]'] }],
      text: 'Everything you place stays here, and scores at the end.' },
    { id: 'row', go: 'next', title: 'Animal cards', aim: () => [{ sel: [`[data-hm="card:${BIRD}"]`] }],
      text: 'The Flamingo wants a water space with two fields beside it, all three touching. Build that and it can move in.' },
    dish('dish1', DISH_1, { title: 'Take a dish', text: 'Each turn starts with one of the five dishes. This one has water and two fields: just what the Flamingo needs.' }),
    place('water', 'water', WATER, { title: 'Water', text: 'Water and fields lie flat: one to a space, nothing on top.' }),
    place('field1', 'field', FIELD1, { title: 'A field', text: 'Next to the water.' }),
    place('field2', 'field', FIELD2, { title: 'Another field', text: 'Touching both: that’s the Flamingo’s habitat.' }),
    {
      id: 'takeCard', go: 'move', title: 'Take the Flamingo', hint: 'Tap the Flamingo.',
      text: 'Once a turn you may take an animal card. You can hold four.',
      aim: () => [{ sel: ['[data-hm="takeCard"]'], hint: 'Tap Take this card.' }, { sel: [`[data-hm="card:${BIRD}"]`] }],
      accept: (p, n) => !holds(p, BIRD) && holds(n, BIRD), done: st => holds(st, BIRD),
      play: st => takeCard(st, HM_ME, BIRD),
    },
    {
      id: 'cube', go: 'move', title: 'Move it in', hint: 'Tap your Flamingo.',
      text: 'Its habitat is on your board, so the card is ready. Put its animal on the water.',
      aim: () => [{ sel: [`[data-hm="space:${WATER}"][data-mark="animal"]`], hint: 'Tap the water.' }, { sel: ['[data-hm="placeAnimal"]'], hint: 'Tap Place its animal.' }, { sel: [`[data-hm="held:${BIRD}"]`] }],
      accept: (_, n) => board(n)[WATER].cube === BIRD, done: st => board(st)[WATER].cube === BIRD,
      play: st => placeCube(st, HM_ME, BIRD, WATER),
    },
    { id: 'points', go: 'next', title: 'Points', aim: () => [{ sel: [`[data-hm="held:${BIRD}"]`] }],
      text: 'Each animal placed uncovers a bigger number on its card. Nothing more can go on the water now: the animal sits on top.' },
    endMine('end1', 'Your three tokens are down.'),
    { id: 'priya', go: 'watch', title: 'Priya’s turn', text: 'Priya takes a dish and builds on her own board.' },
    dish('dish2', DISH_2, { title: 'Stacking', text: 'This dish has a trunk, foliage and a mountain. Some tokens stack.' }),
    place('trunk', 'trunk', TREE_AT, { title: 'A trunk', text: 'A trunk on its own is the start of a tree.' }),
    place('foliage', 'foliage', TREE_AT, { title: 'A tree', text: 'Foliage on top of the trunk: a tree. Taller trees score more.' }),
    place('mountain', 'mountain', MOUNTAIN_AT, { title: 'A mountain', text: 'Mountains stack up to three, and score only when they touch another.' }),
    endMine('end2', 'That’s the turn.'),
    { id: 'end', go: 'end', title: 'That’s Harmonies',
      text: 'Play on until a board is nearly full or the bag runs low; then everyone counts. Or start again.' },
  ],
}
