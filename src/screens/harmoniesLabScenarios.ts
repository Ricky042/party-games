// Harmonies' set situations: a table played to a known moment through the real rules engine, for Claude Design's
// previews of the real screens (design-system/) and for a motion lab. Local only: nothing is written to Firebase.
// Rule (#140): a situation uses only engine moves, never hand-made state changes.
//
// The table: Sam (you, the host), Priya, and Dela (a medium bot). Every seat's moves are the bot's choice for that
// seat (botStep), seeded, so a seed always reaches the same moment.
import type { BoardSide, HarmoniesState } from '../types/harmonies'
import {
  buildHarmoniesBot, buildHarmoniesPlayer, buildInitialHarmoniesState, couldTakeCard, endTurn, habitatMatches, heldCount,
  legalSpaces, normalizeHarmonies, pickSpirit, placeCube, placeToken, startHarmonies, takeCard, takeDish, undo, MAX_HELD_CARDS,
} from '../utils/harmoniesLogic'
import { botFinishTurn, botStep } from '../utils/harmoniesBot'
import { CARD_BY_ID, isSpirit } from '../data/harmoniesCards'
import { seeded } from './duelLabScenarios'
import type { LabEntry } from './MotionLabPanel'

export const HARMONIES_LAB_ME = 'sam'
export const HARMONIES_LAB_THEM = 'priya'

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

// ── The motion lab (/#/harmonies-lab): the moments that show something, each set up through the engine ──────────────

/** Games already played, move by move, so a second situation from the same game costs nothing. */
const games = new Map<string, { states: HarmoniesState[]; r: () => number }>()

/** The first moment of a seeded game that `stop` holds. A move too slow to wait for twice on a phone is only made once. */
function reach(seed: number, stop: (st: HarmoniesState) => boolean, id: string, side: BoardSide = 'A', spirits = false): HarmoniesState {
  const key = [seed, side, spirits].join()
  let g = games.get(key)
  if (!g) {
    const r = seeded(seed)
    g = { r, states: [startHarmonies(harmoniesLobby(side, spirits), r, 0)!] }
    games.set(key, g)
  }
  for (let i = 0; i < 4000; i++) {
    if (i === g.states.length) {
      const st = g.states[i - 1]
      const pid = st.phase === 'spirits' ? st.seatOrder.find(x => st.players[x].spiritChoice) : undefined
      const next = st.phase === 'ended' ? null : pid ? pickSpirit(st, pid, st.players[pid].spiritChoice![0]) : botStep(st, g.r)
      if (!next) break
      g.states.push(next)
    }
    if (stop(g.states[i])) return normalizeHarmonies(JSON.parse(JSON.stringify(g.states[i])))
  }
  throw new Error(`harmonies lab ${id}: its seed no longer reaches it`)
}

const ME = HARMONIES_LAB_ME
/** Seeds in which the rarer moments happen on Sam's turn. */
const SPIRIT_SEED = 1, LAST_SEED = 2
const allDown = (st: HarmoniesState) => !!st.hand && st.hand.spot != null && st.hand.placed.length === st.hand.tokens.length
const openDish = (st: HarmoniesState) => st.supply.findIndex(d => d.length > 0)
const readyCard = (st: HarmoniesState, want: (cubesLeft: number, cardId: string) => boolean) =>
  st.players[ME].cards.find(c => c.cubesLeft > 0 && want(c.cubesLeft, c.cardId) && habitatMatches(st.side, st.players[ME].board, CARD_BY_ID[c.cardId]).length > 0)
const unplacedSlots = (st: HarmoniesState) => (st.hand?.tokens ?? []).map((_, i) => i).filter(i => !st.hand!.placedFrom.includes(i))

/** Sam puts down his next token that has somewhere to go. */
function placeNext(st: HarmoniesState) {
  const slot = unplacedSlots(st).find(i => legalSpaces(st.players[ME].board, st.hand!.tokens[i]).length > 0)
  if (slot === undefined) return null
  return placeToken(st, ME, slot, legalSpaces(st.players[ME].board, st.hand!.tokens[slot])[0])
}
/** Sam places the next cube of a card his board is ready for. */
function cubeOf(st: HarmoniesState, want: (cubesLeft: number, cardId: string) => boolean) {
  const held = readyCard(st, want)
  if (!held) return null
  return placeCube(st, ME, held.cardId, habitatMatches(st.side, st.players[ME].board, CARD_BY_ID[held.cardId])[0].animal)
}
const anyCard = () => true
/** Whoever's turn it is plays on, one action at a time, as a bot does. */
const turnStep = (seat: string, seed: number) => (st: HarmoniesState) => (st.turn === seat ? botStep(st, seeded(seed)) ?? st : st)

export const HARMONIES_LAB_ENTRIES: LabEntry<HarmoniesState>[] = [
  { id: 'deal', group: 'Getting started', title: 'The deal', build: () => harmoniesLobby('A'),
    note: 'From the lobby, the game deals. The table comes up with five full dishes, the row of animal cards and your empty board, and "Your turn" drops in.',
    steps: [{ wait: 500, run: st => startHarmonies(st, seeded(1), 0) }] },
  { id: 'spirit', group: 'Getting started', title: 'Keeping a Nature’s Spirit', build: () => reach(1, st => st.phase === 'spirits' && !!st.players[ME].spiritChoice, 'spirit', 'B', true),
    note: 'Two spirits and the large one. Tap between them, then Keep this spirit, or Run. Priya keeps hers, and the table comes up.',
    steps: [{ wait: 700, run: st => pickSpirit(st, ME, st.players[ME].spiritChoice![0]) }] },

  { id: 'your-turn', group: 'Your turn', title: 'Your turn comes round', build: () => reach(1, st => st.turn === 'dela' && st.round >= 1 && allDown(st), 'your-turn'),
    note: 'Dela finishes her turn: the dish she took refills, token by token, the row fills its gap, and "Your turn" drops in over your board.',
    steps: [{ wait: 400, run: st => (st.turn === 'dela' ? botFinishTurn(st, seeded(1)) : st) }] },
  { id: 'take-dish', group: 'Your turn', title: 'Taking a dish', build: () => reach(1, st => st.turn === ME && st.round >= 1 && st.hand?.spot == null && !st.hand?.tookCard, 'take-dish'),
    note: 'Tap a dish, or Run. The dishes fold away, your board grows into their room, and the three tokens are in the tray. Undo unfolds them again.',
    steps: [{ wait: 600, run: st => takeDish(st, ME, openDish(st)) }] },
  { id: 'place', group: 'Your turn', title: 'Placing tokens', build: () => reach(1, st => st.turn === ME && st.round >= 2 && st.hand?.spot != null && st.hand.placed.length === 0, 'place'),
    note: 'Each token drops onto its space and settles. Run places all three; or tap a token in the tray, then a marked space: spaces it can’t go on are dimmed.',
    steps: [{ wait: 700, run: placeNext }, { wait: 900, run: placeNext }, { wait: 900, run: placeNext }] },
  { id: 'take-card', group: 'Your turn', title: 'Taking an animal card', build: () => reach(1, st => st.turn === ME && st.round >= 1 && !st.hand?.tookCard && st.hand?.spot == null && heldCount(st.players[ME]) < MAX_HELD_CARDS && st.row.every(Boolean), 'take-card'),
    note: 'Tap a card in the row: it opens large, with Take this card. Press it, and its place in the row is empty until the end of your turn. Run takes the first card straight away.',
    steps: [{ wait: 700, run: st => takeCard(st, ME, st.row[0]) }] },
  { id: 'ready', group: 'Your turn', title: 'A habitat is ready', build: () => reach(1, st => st.turn === ME && readyCard(st, anyCard) !== undefined, 'ready'),
    note: 'A card you hold shows that its habitat is on your board. Tap it: the places for the animal are outlined. Tap one, or Run: the cube goes down and a message gives the points so far.',
    steps: [{ wait: 1000, run: st => cubeOf(st, anyCard) }] },
  { id: 'last-cube', group: 'Your turn', title: 'A card’s last cube', build: () => reach(1, st => st.turn === ME && readyCard(st, n => n === 1) !== undefined, 'last-cube'),
    note: 'This card’s last cube: once it’s down the card is finished. When your turn ends it leaves your hand for the finished pile, and frees a place for another card.',
    steps: [{ wait: 1000, run: st => cubeOf(st, n => n === 1) }] },
  { id: 'spirit-cube', group: 'Your turn', title: 'A Spirit’s cube', build: () => reach(SPIRIT_SEED, st => st.turn === ME && readyCard(st, (_, id) => isSpirit(id)) !== undefined, 'spirit-cube', 'B', true),
    note: 'Side B: your Nature’s Spirit’s habitat is on your board. Its one cube goes down, and its bonus scores at the end.',
    steps: [{ wait: 1000, run: st => cubeOf(st, (_, id) => isSpirit(id)) }] },
  { id: 'undo', group: 'Your turn', title: 'Undo', build: () => reach(1, st => st.turn === ME && st.round >= 2 && (st.hand?.placed.length ?? 0) === 2, 'undo'),
    note: 'Two tokens are down. Each press of the back arrow, or Run, takes back one thing: the tokens, last placed first, and last of all the dish, when the dishes unfold.',
    steps: [{ wait: 800, run: st => undo(st, ME) }, { wait: 900, run: st => undo(st, ME) }, { wait: 900, run: st => undo(st, ME) }] },
  { id: 'forgot', group: 'Your turn', title: 'Forgetting to take a card', build: () => reach(1, st => st.turn === ME && allDown(st) && couldTakeCard(st, ME), 'forgot'),
    note: 'Your tokens are down and you haven’t taken a card: a notice says so. Press End turn, and a sheet asks before the turn passes. There’s nothing to Run here.',
    steps: [] },
  { id: 'end-turn', group: 'Your turn', title: 'Ending your turn', build: () => reach(1, st => st.turn === ME && st.round >= 1 && allDown(st) && !!st.hand?.tookCard, 'end-turn'),
    note: 'End turn: the dishes unfold, the dish you took refills token by token, a new card slides into the gap in the row, and the turn passes to Priya.',
    steps: [{ wait: 800, run: st => endTurn(st, ME) }] },

  { id: 'watch', group: 'Someone else’s turn', title: 'Watching Priya’s turn', build: () => reach(1, st => st.turn === HARMONIES_LAB_THEM && st.round >= 2 && !st.hand, 'watch'),
    note: 'Priya plays while you watch your own board: the tray has her tiny board and what she’s doing, a line at a time. Tap it, or her name at the top, to see her board large. Her dish refills when she ends.',
    steps: [1, 2, 3, 4, 5, 6, 7].map(n => ({ wait: n === 1 ? 500 : 1000, run: turnStep(HARMONIES_LAB_THEM, n) })) },
  { id: 'bot', group: 'Someone else’s turn', title: 'A bot’s turn', build: () => reach(1, st => st.turn === 'dela' && st.round >= 2 && !st.hand, 'bot'),
    note: 'Dela, a bot, plays by herself on Sam’s phone, one action at a time, with her thinking dots first, and then it’s your turn. Skip ahead finishes her turn at once. Reset to see it again.',
    steps: [] },
  { id: 'board', group: 'Someone else’s turn', title: 'Reading someone’s board', build: () => reach(1, st => st.turn === HARMONIES_LAB_THEM && st.round >= 3 && !st.hand, 'board'),
    note: 'Tap a player at the top. Their board opens in a sheet, large, with their points so far and their cards; tabs switch between players. There’s nothing to Run here.',
    steps: [] },

  { id: 'last-round', group: 'The end', title: 'The last round begins', build: () => reach(LAST_SEED, st => st.turn === ME && st.phase === 'playing' && allDown(st) && endTurn(st, ME)?.phase === 'lastRound', 'last-round'),
    note: 'Your board is down to two empty spaces. End your turn: the Last round notice says why, and who still plays. Then it’s over.',
    steps: [{ wait: 900, run: st => endTurn(st, ME) }] },
  { id: 'count', group: 'The end', title: 'The count', build: () => reach(1, st => st.turn === 'dela' && allDown(st) && endTurn(st, 'dela')?.phase === 'ended', 'count'),
    note: 'Dela ends the last turn: the game is over, and the tally counts up, category by category, to who won.',
    steps: [{ wait: 400, run: st => (st.turn === 'dela' ? botFinishTurn(st, seeded(1)) : st) }] },
]
