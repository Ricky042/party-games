// Duel for Middle-earth's set situations: a table played to a known moment through the rules, for the lab
// (/#/lotr-lab), the browser checks against design's frames and Claude Design's previews. Local only: nothing is
// written to Firebase. Rule (#140): only the moves the screens make; chance comes from a seeded rng, and a seeded
// player picks every move (`randomStep`), so a situation is a real game.
//
// The table: Sam (you, the host, the Fellowship) and Priya (Sauron), as in design's frames.
import type { Choice, LotrState, Step } from '../types/lotr'
import { CARDS, LANDMARKS, REGIONS, adjacent } from '../data/lotrCards'
import {
  buildInitialLotrState, buildLotrPlayer, cardPrice, choose, discardCard, isAvailable, landmarkPrice, normalizeLotr,
  distinctRaces, opponentOf, playCard, regionsHeld, revealsIfTaken, startLotr, stepRegions, takeLandmark,
} from '../utils/lotrLogic'
import type { LabEntry } from './MotionLabPanel'

export const LOTR_LAB_ME = 'sam'
export const LOTR_LAB_THEM = 'priya'

export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function lobby(withGuest: boolean, hostSide: LotrState['hostSide']): LotrState {
  const st = buildInitialLotrState('K7QM2X', LOTR_LAB_ME, 'Sam')
  st.createdAt = 0
  st.hostSide = hostSide
  if (withGuest) {
    st.players[LOTR_LAB_THEM] = buildLotrPlayer(LOTR_LAB_THEM, 'Priya', false)
    st.seatOrder = [LOTR_LAB_ME, LOTR_LAB_THEM]
  }
  return normalizeLotr(st)
}

/** A legal answer to the waiting step, picked by `rng`. */
export function randomChoice(st: LotrState, step: Step, rng: () => number): Choice {
  const pick = <T,>(xs: T[]) => xs[Math.floor(rng() * xs.length)]
  const enemy = opponentOf(st, step.by)
  switch (step.kind) {
    case 'units': case 'removeUnit': case 'removeFortress': return { region: pick(stepRegions(st, step)) }
    case 'move': {
      const from = pick(stepRegions(st, step))
      return { from, to: pick(REGIONS.filter(r => adjacent(from, r))) }
    }
    case 'tokens': return { token: pick(step.options) }
    case 'raceTokens': return { race: pick((Object.keys(st.tokenStacks) as (keyof LotrState['tokenStacks'])[]).filter(r => st.tokenStacks[r].length)) }
    case 'discardGrey': return { cardId: pick(st.players[enemy].cards.filter(id => CARDS[id].colour === 'grey')) }
    case 'fromDiscard': return { cardId: pick(st.discard) }
    case 'entsAction': return { action: pick(['move', 'loseCoin', 'removeUnit'] as const) }
    default: return { skip: true }
  }
}

/** One legal move or choice, picked by `rng` (prefers playing what it can afford). */
export function randomStep(st: LotrState, rng: () => number): LotrState {
  const step = st.steps[0]
  if (step) return choose(st, step.by, randomChoice(st, step, rng), rng) as LotrState
  const pid = st.turn
  const lm = st.landmarksOpen.find(id => landmarkPrice(st, pid, id).total <= st.players[pid].coins)
  if (lm && rng() < 0.25) { const n = takeLandmark(st, pid, lm, rng); if (n) return n }
  const open = st.layout.map((_, i) => i).filter(i => isAvailable(st, i) && st.layout[i].faceUp)
  const i = open[Math.floor(rng() * open.length)]
  const ok = cardPrice(st, pid, CARDS[st.layout[i].cardId]).total <= st.players[pid].coins
  return (ok && rng() < 0.85 ? playCard(st, pid, i, rng) : null) ?? discardCard(st, pid, i, rng) as LotrState
}

/** Play seeded games until `stop` holds (checked after every move); the first seed that gets there. */
function playTo(stop: (st: LotrState) => boolean, from = 1, to = 400): LotrState {
  for (let seed = from; seed <= to; seed++) {
    const rng = seeded(seed)
    let st = startLotr(lobby(true, 'fellowship'), rng) as LotrState
    for (let k = 0; k < 400 && st.phase === 'playing'; k++) {
      if (stop(st)) return st
      st = randomStep(st, rng)
    }
    if (stop(st)) return st
  }
  throw new Error('no seed reached this situation')
}

const samsTurn = (st: LotrState) => st.phase === 'playing' && st.turn === LOTR_LAB_ME && !st.steps.length
const samToChoose = (kind: Step['kind']) => (st: LotrState) => st.steps[0]?.kind === kind && st.steps[0].by === LOTR_LAB_ME
const ending = (by: NonNullable<LotrState['winner']>['by'], side?: 'fellowship' | 'sauron') => (st: LotrState) =>
  st.phase === 'ended' && st.winner?.by === by && (!side || (!!st.winner.id && st.players[st.winner.id].side === side))

export interface LotrSituation { id: string; title: string; build: () => LotrState }

export const LOTR_SITUATIONS: LotrSituation[] = [
  { id: 'lobby', title: 'The lobby: Sam hosts as the Fellowship, Priya has joined', build: () => lobby(true, 'fellowship') },
  { id: 'lobbyRandom', title: 'The lobby: sides drawn at random', build: () => lobby(true, 'random') },
  { id: 'lobbyAlone', title: 'The lobby: waiting for a second player', build: () => lobby(false, 'fellowship') },
  { id: 'opening', title: 'Chapter I opens and deals: Priya (Sauron) moves first', build: () => playTo(() => true) },
  { id: 'chapter1', title: 'Chapter I, Sam to play', build: () => playTo(st => st.chapter === 1 && st.turn === LOTR_LAB_ME && !st.steps.length && st.layout.filter(s => s.taken).length >= 6) },
  { id: 'chapter2', title: 'Chapter II, half taken, Sam to play (T1)', build: () => playTo(st => st.chapter === 2 && st.turn === LOTR_LAB_ME && !st.steps.length && st.layout.filter(s => s.taken).length >= 10) },
  { id: 'chapter3', title: 'Chapter III, Sam to play', build: () => playTo(st => st.chapter === 3 && st.turn === LOTR_LAB_ME && !st.steps.length && st.layout.filter(s => s.taken).length >= 4) },
  { id: 'priyaTurn', title: 'Chapter II, Priya to play (O1, from Sam\'s phone)', build: () => playTo(st => st.chapter === 2 && st.turn === LOTR_LAB_THEM && !st.steps.length && st.layout.filter(s => s.taken).length >= 9) },
  { id: 'choiceUnits', title: 'C1: Sam chooses where his units go', build: () => playTo(samToChoose('units')) },
  { id: 'choiceFight', title: 'C1, into a fight: one of the regions holds Priya’s units', build: () => playTo(st => samToChoose('units')(st) && st.steps[0].kind === 'units' && st.steps[0].regions.some(r => (st.units[r][LOTR_LAB_THEM] ?? 0) > 0) && st.steps[0].regions.length === 2) },
  { id: 'landmarkReady', title: 'Sam can afford a Landmark', build: () => playTo(st => st.turn === LOTR_LAB_ME && !st.steps.length && st.landmarksOpen.some(id => landmarkPrice(st, LOTR_LAB_ME, id).total <= st.players[LOTR_LAB_ME].coins && !!LANDMARKS[id].units)) },
  { id: 'lastCard', title: 'Chapter I’s last card, Sam to play (M14 next)', build: () => playTo(st => st.chapter === 1 && st.turn === LOTR_LAB_ME && !st.steps.length && st.layout.filter(t => !t.taken).length === 1) },
  { id: 'choiceMove', title: 'C2: Sam makes a movement', build: () => playTo(samToChoose('move')) },
  { id: 'choiceRemove', title: 'C3: Sam removes an enemy unit', build: () => playTo(samToChoose('removeUnit')) },
  { id: 'choiceAlliance', title: 'C4: Sam chooses an Alliance token', build: () => playTo(samToChoose('tokens')) },
  { id: 'choiceHavens', title: 'C5: the Grey Havens, Sam chooses a Race', build: () => playTo(samToChoose('raceTokens')) },
  { id: 'choiceIsengard', title: "C6: Isengard, one of Priya's grey cards", build: () => playTo(samToChoose('discardGrey')) },
  { id: 'choiceDiscard', title: 'C7: a card from the discard', build: () => playTo(samToChoose('fromDiscard')) },
  { id: 'choiceEnts', title: 'C8: the Ents, three actions', build: () => playTo(samToChoose('entsAction')) },
  { id: 'dangerRaces', title: 'D1: Priya one Race from winning, Sam to play', build: () => playTo(st => samsTurn(st) && distinctRaces(st.players[LOTR_LAB_THEM]) === 5) },
  { id: 'dangerQuest', title: 'D2: the Nazgûl close on Frodo and Sam, Sam to play', build: () => playTo(st => samsTurn(st) && st.players[LOTR_LAB_THEM].quest >= 12) },
  { id: 'dangerRegions', title: 'D3: Sam one Region from all seven, Sam to play', build: () => playTo(st => samsTurn(st) && regionsHeld(st, LOTR_LAB_ME).length === 6) },
  {
    // the longest name Home allows, late in a game: the name gives way before the resources
    id: 'longName', title: 'A 20-letter name, with plenty on the bar',
    build: () => {
      const st = playTo(s => s.chapter === 3 && samsTurn(s) && s.players[LOTR_LAB_THEM].cards.length >= 8)
      return { ...st, players: { ...st.players, [LOTR_LAB_THEM]: { ...st.players[LOTR_LAB_THEM], name: 'Bartholomew Feathers' } } }
    },
  },
  { id: 'sharedRegion', title: 'A Region held by both: the dot shows the other side’s colour', build: () => playTo(st => samsTurn(st) && heldByBoth(st)) },
  { id: 'endReach', title: 'E1: Frodo and Sam reach Mount Doom', build: () => playTo(ending('quest', 'fellowship')) },
  { id: 'endCatch', title: 'E2: the Nazgûl catch them', build: () => playTo(ending('quest', 'sauron')) },
  { id: 'endRaces', title: 'E3: six Races', build: () => playTo(ending('races')) },
  { id: 'endConquer', title: 'E4: all seven Regions', build: () => playTo(ending('conquest')) },
  { id: 'endMost', title: 'E5: most Regions after chapter III', build: () => playTo(ending('regions')) },
]

export function lotrSituation(id: string): LotrState {
  const s = LOTR_SITUATIONS.find(x => x.id === id) ?? LOTR_SITUATIONS[0]
  return s.build()
}

// ── the motion lab's moves (/#/lotr-lab): a table set up for one of Priya's moves, which Run then plays ─────────────
const priyasMove = (st: LotrState) => st.phase === 'playing' && st.turn === LOTR_LAB_THEM && !st.steps.length && st.layout.some(s => s.taken)
const frontOf = (st: LotrState) => st.layout.map((s, i) => ({ s, i })).filter(({ s, i }) => isAvailable(st, i) && s.faceUp)
  .sort((a, b) => a.s.x - b.s.x || a.s.row - b.s.row).map(({ i }) => i)
const afford = (st: LotrState, i: number) => cardPrice(st, LOTR_LAB_THEM, CARDS[st.layout[i].cardId]).total <= st.players[LOTR_LAB_THEM].coins
const rngFor = (st: LotrState) => seeded((st.seq ?? 0) + 1)

type Pick = (st: LotrState) => number | undefined
const ofColour = (colour: string): Pick => st => frontOf(st).find(i => CARDS[st.layout[i].cardId].colour === colour && afford(st, i))
/** a card that leaves `n` front cards in play, turning over `reveals` */
const taking = (n: number, reveals: number): Pick => st => {
  const front = frontOf(st)
  return front.length === n ? front.find(i => afford(st, i) && revealsIfTaken(st, i) === reveals) : undefined
}
/** a take that turns two cards over, so the row grows and the others shift once */
const revealsTwo: Pick = st => frontOf(st).find(i => afford(st, i) && revealsIfTaken(st, i) === 2)

function move(group: string, id: string, title: string, note: string, pick: Pick, discard = false): LabEntry<LotrState> {
  return {
    id, title, note, group,
    build: () => playTo(st => priyasMove(st) && pick(st) != null),
    steps: [{ wait: 600, run: st => {
      const i = pick(st)
      if (i == null) return null
      return discard ? discardCard(st, LOTR_LAB_THEM, i, rngFor(st)) : playCard(st, LOTR_LAB_THEM, i, rngFor(st))
    } }],
  }
}

const anyCard: Pick = st => frontOf(st)[0]
const givesTokens: Pick = st => frontOf(st).find(i => afford(st, i) && playCard(st, LOTR_LAB_THEM, i, rngFor(st))?.steps[0]?.kind === 'tokens')
const affordableLandmark = (st: LotrState) => st.landmarksOpen.find(id => landmarkPrice(st, LOTR_LAB_THEM, id).total <= st.players[LOTR_LAB_THEM].coins)

const POPUP = 'The popup: Priya\'s move'
const ROWS = 'The rows'
const DANGER = 'The danger strip'
const stepsLeft = (st: LotrState) => 14 - st.players[LOTR_LAB_THEM].quest
const oneRing: Pick = st => frontOf(st).find(i => CARDS[st.layout[i].cardId].rings === 1 && afford(st, i))
const notBlue: Pick = st => (stepsLeft(st) <= 2 && st.layout.filter(s => !s.taken).length > 4 ? frontOf(st).find(i => CARDS[st.layout[i].cardId].colour !== 'blue' && afford(st, i)) : undefined)
const heldByBoth = (st: LotrState) => regionsHeld(st, LOTR_LAB_ME).some(r => regionsHeld(st, LOTR_LAB_THEM).includes(r))
const unseenFaceUp: Pick = st => frontOf(st).find(i => afford(st, i) && st.layout.some((s, k) => !s.taken && s.faceUp && s.coveredBy.length > 0 && s.coveredBy.every(j => j === i || st.layout[j].taken) && k !== i))
export const LOTR_MOTION: LabEntry<LotrState>[] = [
  move(POPUP, 'pGreen', 'Priya plays a green card', 'The card flies from its slot into the popup, then on to its brazier when the popup times out (or on a tap).', ofColour('green')),
  move(POPUP, 'pBlue', 'Priya plays a blue card', 'From the popup to the Nazgûl\'s token; the road walks.', ofColour('blue')),
  move(POPUP, 'pYellow', 'Priya plays a yellow card', 'From the popup to mid-screen, where it breaks into coins.', ofColour('yellow')),
  move(POPUP, 'pGrey', 'Priya plays a grey card', 'From the popup into her skills on the top bar.', ofColour('grey')),
  move(POPUP, 'pRed', 'Priya plays a red card', 'Priya picks a Region about a second later: the popup must keep its full time anyway, then the map sheet follows.', ofColour('red')),
  move(POPUP, 'pPurple', 'Priya plays a purple card', 'Chapter III. The popup first, then her maneuvers.', ofColour('purple')),
  move(POPUP, 'pDiscard', 'Priya discards', 'The card burns where it stands in the popup; its coins rise from the burn onto her coin.', anyCard, true),
  {
    id: 'pLandmark', title: 'Priya builds a Landmark', group: POPUP, note: 'The Landmark in the popup, then the map sheet.',
    build: () => playTo(st => priyasMove(st) && affordableLandmark(st) != null),
    steps: [{ wait: 600, run: st => { const id = affordableLandmark(st); return id ? takeLandmark(st, LOTR_LAB_THEM, id, rngFor(st)) : null } }],
  },
  {
    id: 'pOpening', title: 'Priya moves during the opening', group: POPUP, note: 'A first move while the chapter opening is up: the popup waits until the opening and the deal have gone.',
    build: () => playTo(() => true),
    steps: [{ wait: 1200, run: st => { const i = frontOf(st).find(k => afford(st, k)); return i == null ? null : playCard(st, LOTR_LAB_THEM, i, rngFor(st)) } }],
  },
  move(POPUP, 'pAlliance', 'Priya chooses an Alliance token', 'After the popup, the token window on your phone too while Priya chooses (the lab gives her about 7 seconds), then the one kept is marked and its seal flies to Priya\'s bar.', givesTokens),
  move(POPUP, 'pThreeRings', 'Priya plays the 3-ring card', 'Three ring icons, on the card, in the tree and in the popup.', st => frontOf(st).find(i => CARDS[st.layout[i].cardId].rings === 3 && afford(st, i))),
  move(ROWS, 'rStay', 'Four cards, a take reveals one', 'Stays 2 × 2 throughout: the new card turns over in the tree, then flies down into the open place. The road never moves.', taking(4, 1)),
  move(ROWS, 'rShift', 'A take reveals two', 'The row grows by one: the others shift once, straight to their places in left-to-right order. (A take revealing one never reorders anything: its card always lands where the taken one was.)', revealsTwo),
  move(ROWS, 'rDown', 'Four cards, a take reveals none', 'Three are left: they become one row, larger, floating in the middle. The road stays where it is.', taking(4, 0)),
  move(ROWS, 'rThree', 'Three cards', 'One row, floating in the middle.', taking(3, 0)),
  move(ROWS, 'rTwo', 'Two cards', 'One row of two, larger still.', taking(2, 0)),
  move(ROWS, 'rUncovers', 'A take uncovers a face-up card', 'It has nothing to turn over: it flies straight down from the tree into the row.', unseenFaceUp),
  move(ROWS, 'rOne', 'One card', 'A card alone, at its largest.', taking(1, 0)),
  move(ROWS, 'rEnd', 'The chapter\'s last card', 'The last card goes, then the next chapter opens and deals. The road stays where it is.', st => (st.layout.filter(s => !s.taken).length === 1 ? frontOf(st).find(i => afford(st, i)) : undefined)),
  move(DANGER, 'dHold', 'A move with a danger strip up', 'The strip stays exactly where it is, all through the move: no wipe.', notBlue),
  {
    // the one situation not reached by play alone (#140): seeded games don't get a 1-ring card this late, so the road is set by hand
    id: 'dTick', title: 'The Nazgûl come a step closer', group: DANGER, note: 'The strip stays put, and once the move has played its number rolls from 2 to 1.',
    build: () => {
      const st = playTo(s => priyasMove(s) && oneRing(s) != null)
      return { ...st, players: { ...st.players, [LOTR_LAB_THEM]: { ...st.players[LOTR_LAB_THEM], quest: 12 } } }
    },
    steps: [{ wait: 600, run: st => { const i = oneRing(st); return i == null ? null : playCard(st, LOTR_LAB_THEM, i, rngFor(st)) } }],
  },
  {
    id: 'mCatchUp', title: 'Several moves land at once', group: 'Other', note: 'Catching up (M41): the summary, then Watch or Show the table.',
    build: () => playTo(st => priyasMove(st) && st.chapter === 1 && st.layout.filter(s => s.taken).length >= 4),
    steps: [{ wait: 800, run: st => { const r = seeded(3); let n = st; for (let k = 0; k < 5 && n.phase === 'playing'; k++) n = randomStep(n, r); return n } }],
  },
]

/** The lab's list: the moves above, then every set situation, to play by hand. */
export const LOTR_LAB_ENTRIES: LabEntry<LotrState>[] = [
  ...LOTR_MOTION,
  ...LOTR_SITUATIONS.map(s => ({ id: s.id, title: s.title, note: 'A set moment: play on from it by hand.', group: 'Set situations', build: s.build, steps: [] })),
]
