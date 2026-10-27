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
  distinctRaces, opponentOf, playCard, regionsHeld, startLotr, stepRegions, takeLandmark,
} from '../utils/lotrLogic'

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
  { id: 'opening', title: 'Chapter I opens: Priya (Sauron) moves first', build: () => playTo(() => true) },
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
