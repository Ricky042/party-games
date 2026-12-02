// 7 Wonders Duel's tutorial (/#/tutorials/duel): Age I against Priya, on a rigged table. The Wonders are drafted for
// you (Piraeus among yours); the front row holds the cards the guide asks for. You take Lumber Yard (making wood),
// the Tavern (coins), the Guard Tower (the war), the Scriptorium (science), then build Piraeus with a card under it,
// buying the goods you lack from the bank, and its Play again gives you a turn to discard a card for coins. Priya takes
// what you leave. Every move goes through the rules engine; registry.test.ts plays the whole script.
import type { DuelState } from '../types/duel'
import { CARDS } from '../data/duelCards'
import {
  buildDuelPlayer, buildInitialDuelState, buildWonder, cardPrice, chooseProgress, chooseStarter, constructCard, destroyCard,
  buildFromDiscard, discardCard, isAccessible, pickWonder, startDuel,
} from '../utils/duelLogic'
import { duelBotStep, seatToAct } from '../utils/duelBot'
import { getStoredName } from '../utils/roomCode'
import type { TutorialDef, TutorialStep } from './types'

export const DUEL_ME = 'p0'
export const DUEL_THEM = 'p1'

const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }

/** a seeded hand, the same every time (the engine asks for one; nothing in this script leaves anything to it that shows) */
export function duelRng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}

// the Wonders each of you ends up with; the draft is played for you in this order (A, B, B, A, then B, A, A, B)
const OFFER_1 = ['piraeus', 'sphinx', 'colossus', 'greatLighthouse']
const OFFER_2 = ['templeOfArtemis', 'hangingGardens', 'mausoleum', 'circusMaximus']
const PICKS = ['piraeus', 'sphinx', 'colossus', 'greatLighthouse', 'templeOfArtemis', 'hangingGardens', 'mausoleum', 'circusMaximus']
/** the front row, left to right as the structure lists it: yours to take, and two for Priya */
const FRONT = ['lumberYard', 'tavern', 'theater', 'altar', 'guardTower', 'scriptorium']
/** what Priya leaves alone */
const YOURS = new Set(['lumberYard', 'tavern', 'guardTower', 'scriptorium'])

const front = (st: DuelState) => st.structure.map((_, i) => i).filter(i => isAccessible(st, i) && st.structure[i].faceUp)
export const slotOf = (st: DuelState, cardId: string) => st.structure.findIndex(s => s.cardId === cardId && !s.taken)

/** Age I's table: drafted, the front row rigged, your move. */
export function duelStart(): DuelState {
  const r = duelRng(17)
  const lobby = buildInitialDuelState('LEARN', DUEL_ME, storedName())
  lobby.createdAt = 0
  lobby.players[DUEL_THEM] = buildDuelPlayer(DUEL_THEM, 'Priya', false)
  ;(lobby.seatOrder as string[]).push(DUEL_THEM)
  let st = startDuel({ ...lobby, draftStarts: 'host' }, r)!
  st = { ...st, draft: { ...st.draft!, offer: [...OFFER_1] }, wonderPool: [...OFFER_2] }
  for (const id of PICKS) {
    if (st.draft?.round === 2 && st.draft.offer.length === 4 && !st.draft.offer.includes(id)) st = { ...st, draft: { ...st.draft, offer: [...OFFER_2] } }
    st = pickWonder(st, st.draft!.picker, id, r)!
  }
  // the front row: each card wanted swapped into its place (from wherever it lies in the Age, or in from the box)
  const structure = st.structure.map(s => ({ ...s }))
  front(st).forEach((slot, k) => {
    const want = FRONT[k]
    const at = structure.findIndex(s => s.cardId === want)
    if (at >= 0) structure[at].cardId = structure[slot].cardId
    structure[slot].cardId = want
  })
  st = { ...st, structure, turn: DUEL_ME }
  return st
}

/** Priya's move: a pending choice the bot's way; on her turn the first card you don't need, taken if she can pay, else
 *  sold. Null when it's yours. */
export function duelPriya(st: DuelState): DuelState | null {
  if (st.phase !== 'playing' || seatToAct(st) !== DUEL_THEM) return null
  if (st.pending) return duelBotStep(st, DUEL_THEM, duelRng(5))
  const open = front(st)
  const i = open.find(j => !YOURS.has(st.structure[j].cardId)) ?? open[0]
  if (i === undefined) return null
  const price = cardPrice(st, DUEL_THEM, CARDS[st.structure[i].cardId])
  return (price.coins <= st.players[DUEL_THEM].coins && constructCard(st, DUEL_THEM, i)) || discardCard(st, DUEL_THEM, i)
}

/** after the tutorial: Priya plays on as the app's bot */
export function duelFreePriya(st: DuelState): DuelState | null {
  if (st.phase === 'ended' || seatToAct(st) !== DUEL_THEM) return null
  return duelBotStep(st, DUEL_THEM, Math.random)
}

/** your move: your turn with nothing open, or a choice that's yours */
export const duelMine = (st: DuelState) => seatToAct(st) === DUEL_ME

// a pending choice of yours the replayer answers (none comes up in Age I's script; kept for Play on)
export function duelAnswer(st: DuelState): DuelState | null {
  const p = st.pending
  if (!p || p.for !== DUEL_ME) return null
  const o = p.options[0]
  return p.kind === 'chooseStarter' ? chooseStarter(st, DUEL_ME, o, duelRng(3))
    : p.kind === 'destroy' ? destroyCard(st, DUEL_ME, o)
    : p.kind === 'fromDiscard' ? buildFromDiscard(st, DUEL_ME, o)
    : chooseProgress(st, DUEL_ME, o)
}

const cityHas = (st: DuelState, id: string) => st.players[DUEL_ME].city.includes(id)

/** take one card from the front row: its lifted view, then Take card */
function take(id: string, s: { title: string; text: string; read: string }): TutorialStep<DuelState> {
  return {
    id: 'take-' + id, title: s.title, text: s.text, go: 'move', hint: 'Tap the lit card.',
    aim: st => [{ sel: ['[data-duel="take"]'], text: s.read, hint: 'Tap Take card.' }, { sel: [`[data-front="${slotOf(st, id)}"]`] }],
    accept: (p, n) => !cityHas(p, id) && cityHas(n, id),
    done: st => cityHas(st, id),
    play: st => constructCard(st, DUEL_ME, slotOf(st, id)),
  }
}

const watch = (id: string, title: string, text: string): TutorialStep<DuelState> => ({ id, title, text, go: 'watch' })
const built = (st: DuelState, w: string) => st.players[DUEL_ME].wonders.some(x => x.wonderId === w && x.builtWith)

export const DUEL_TUTORIAL: TutorialDef<DuelState> = {
  game: 'duel',
  title: '7 Wonders Duel: the basics',
  start: duelStart,
  steps: [
    { id: 'hi', go: 'next', title: 'Two cities',
      text: 'You and Priya each build a city over three Ages. Win on the spot by war or by science, or have the most points after Age III.' },
    { id: 'plates', go: 'next', title: 'Your city', aim: () => [{ sel: ['[data-duel="plate:me"]'] }],
      text: 'Your coins and points. You start with 7 coins and an empty city.' },
    { id: 'theirs', go: 'next', title: 'Hers', aim: () => [{ sel: ['[data-duel="plate:them"]'] }],
      text: 'Priya’s, at the top. Tap either one in a game to see the whole city.' },
    { id: 'row', go: 'next', title: 'The cards you can take', aim: () => [{ sel: ['[aria-label="The cards you can take"]'] }],
      text: 'Only cards nothing covers can be taken: this row. Each turn you take one.' },
    take('lumberYard', {
      title: 'Goods', text: 'Lumber Yard costs nothing and makes a wood every turn. Brown and grey cards make the goods other cards cost.',
      read: 'Free: take it.',
    }),
    watch('priya1', 'Priya’s turn', 'Then Priya takes one.'),
    take('tavern', {
      title: 'Coins', text: 'Yellow cards are trade. The Tavern is free and gives you 4 coins.',
      read: 'Take it: 4 coins.',
    }),
    watch('priya2', 'Priya’s turn', 'Priya again.'),
    take('guardTower', {
      title: 'War', text: 'Red cards have shields. Each shield moves the war pawn one step toward Priya’s capital.',
      read: 'Free, one shield.',
    }),
    { id: 'war', go: 'next', title: 'The war', aim: () => [{ sel: ['[data-tab="war"]'] }],
      text: 'Push the pawn into her capital and you win at once. Pass a token on the way and she loses coins.' },
    watch('priya3', 'Priya’s turn', 'Priya’s move.'),
    take('scriptorium', {
      title: 'Science', text: 'Green cards carry science symbols. The Scriptorium costs 2 coins.',
      read: '2 coins: a quill.',
    }),
    { id: 'science', go: 'next', title: 'Science', aim: () => [{ sel: ['[data-tab="science"]'] }],
      text: 'Two of one symbol and you choose a progress token. Six different symbols and you win at once.' },
    watch('priya4', 'Priya’s turn', 'Priya’s move.'),
    { id: 'wonders', go: 'next', title: 'Your Wonders', aim: () => [{ sel: ['[data-tab="cities"]'] }],
      text: 'You drafted four Wonders. To build one, you tuck a card from the row under it instead of taking it, and pay its goods.' },
    {
      id: 'piraeus', go: 'move', title: 'Build Piraeus', hint: 'Tap a card in the row.',
      text: 'Piraeus costs clay, stone and two wood. You make one wood; the rest you buy from the bank, 2 coins each while Priya makes none.',
      aim: () => [
        { sel: [`[data-duel="confirm"]:not([disabled])`], text: 'The bank sells what you lack.', hint: 'Tap Build Piraeus.' },
        { sel: ['[data-duel="wonder:piraeus"]'], text: 'The card goes under the Wonder.', hint: 'Pick Piraeus.' },
        { sel: ['[data-duel="wonder"]'], hint: 'Tap Build wonder.' },
        { sel: ['[data-front]'], hint: 'Tap a card in the row.' },
      ],
      accept: (p, n) => !built(p, 'piraeus') && built(n, 'piraeus'),
      done: st => built(st, 'piraeus'),
      play: st => { const i = front(st)[0]; return i === undefined ? null : buildWonder(st, DUEL_ME, i, 'piraeus', duelRng(9)) },
    },
    { id: 'again', go: 'next', title: 'Play again', aim: () => [{ sel: ['[data-duel="plate:me"]'] }],
      text: 'Piraeus is worth 2 points, makes papyrus or glass each turn, and gives you another turn right now.' },
    {
      id: 'discard', go: 'move', title: 'Sell a card', hint: 'Tap a card in the row.',
      text: 'Any card can be sold instead: 2 coins, plus 1 for each yellow card in your city.',
      aim: () => [{ sel: ['[data-duel="discard"]'], hint: 'Tap Discard.' }, { sel: ['[data-front]'], hint: 'Tap a card in the row.' }],
      accept: (p, n) => n.discard.length > p.discard.length && p.turn === DUEL_ME,
      done: st => st.turn !== DUEL_ME,
      play: st => { const i = front(st)[0]; return i === undefined ? null : discardCard(st, DUEL_ME, i) },
    },
    watch('priya5', 'Priya’s turn', 'Priya’s move.'),
    { id: 'end', go: 'end', title: 'That’s the game',
      text: 'Ages II and III play the same way, with bigger cards. Play on from here, or start again.' },
  ],
}
