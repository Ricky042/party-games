// Tend: the shared game, round by round (rulebook "round structure"). Pure: game in, game out; randomness comes in as
// `rand`. The phases that are each player's own (neighbor gifts, growth, tasks) live on the sheets; the game holds what
// everyone shares: the round, the task cards face up, the decks and the three season objectives.
//
// Rounds 1-5 are season 1, 6-9 season 2, 10-12 season 3. Season scoring happens when round 6 and round 10 begin and
// after round 12 (plus its extra neighbor phase), so `scoreSeason` tells the caller which season to score right now.
import { NEIGHBOR_CARDS } from '../../data/tend/neighbors'
import { OBJECTIVE_CARDS } from '../../data/tend/objectives'
import { SEASON_OF_ROUND } from '../../data/tend/sheets'
import { TASK_CARDS_A } from '../../data/tend/tasksA'
import { TASK_CARDS_B } from '../../data/tend/tasksB'
import type { TendTaskCard } from '../../types/tendData'
import type { TendSheet } from '../../types/tend'
import { seasonScore } from './tendObjectives'
import { badgePoints, neighborPoints, stallScores } from './tendSheet'

export const TEND_ROUNDS = 12
export const TASK_CARD_BY_ID: Record<string, TendTaskCard> = Object.fromEntries([...TASK_CARDS_A, ...TASK_CARDS_B].map((c) => [c.id, c]))

export interface TendGame {
  round: number // 1..12; 13 once the game is over
  /** Task card ids face up this round (5): three from the task deck, then one from each upcoming season deck. */
  faceUp: string[]
  taskDeck: string[] // top first
  taskDiscard: string[]
  /** The two upcoming season decks, top first. The top card of each is face up (shown as a preview). */
  seasonDecks: [string[], string[]]
  neighborDeck: string[]
  neighborDiscard: string[]
  /** Objective card id for seasons 1, 2, 3. */
  objectives: [string, string, string]
  /** Set when a season's scoring is due now (round 6 begins, round 10 begins, or the game ended); the caller clears it. */
  scoreSeason: 0 | 1 | 2 | 3
}

export function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const expand = (cards: TendTaskCard[]) => cards.flatMap((c) => Array<string>(c.copies).fill(c.id))

/** Draw n cards from a deck, reshuffling the discard pile into it when it runs out. */
function draw(deck: string[], discard: string[], n: number, rand: () => number): { drawn: string[]; deck: string[]; discard: string[] } {
  let d = [...deck]
  let pile = [...discard]
  const drawn: string[] = []
  while (drawn.length < n) {
    if (!d.length) {
      if (!pile.length) break
      d = shuffle(pile, rand)
      pile = []
    }
    drawn.push(d.shift()!)
  }
  return { drawn, deck: d, discard: pile }
}

/** Table setup: objectives, neighbor deck, the two season decks, the starter deck and the first five cards face up. */
export function newTendGame(rand: () => number, advanced = false): TendGame {
  const all = [...TASK_CARDS_A, ...TASK_CARDS_B].filter((c) => advanced || !c.advanced)
  const s1 = shuffle(expand(all.filter((c) => c.deck === 's1')), rand)
  const s2 = shuffle(expand(all.filter((c) => c.deck === 's2')), rand)
  const s3 = shuffle(expand(all.filter((c) => c.deck === 's3')), rand)
  const half = (cards: string[], k: number) => [cards.slice(0, k), cards.slice(k, 2 * k)]
  const [a3, b3] = half(s3, 3)
  const [a2, b2] = half(s2, 4)
  const [a1, b1] = half(s1, 4)
  const seasonDecks: [string[], string[]] = [[...a1, ...a2, ...a3], [...b1, ...b2, ...b3]]
  const starters = shuffle(expand(all.filter((c) => c.deck === 'starter')), rand)
  const first = draw(starters, [], 5, rand)
  const objective = (season: 1 | 2 | 3) => shuffle(OBJECTIVE_CARDS.filter((c) => c.season === season), rand)[0].id
  return {
    round: 1,
    faceUp: first.drawn,
    taskDeck: first.deck,
    taskDiscard: [],
    seasonDecks,
    neighborDeck: shuffle(NEIGHBOR_CARDS.flatMap((c) => Array<string>(c.copies).fill(c.id)), rand),
    neighborDiscard: [],
    objectives: [objective(1), objective(2), objective(3)],
    scoreSeason: 0,
  }
}

/** Firebase drops empty arrays: put them back. */
export function normalizeTendGame(raw: Partial<TendGame> | null | undefined): TendGame {
  const arr = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : v && typeof v === 'object' ? Object.values(v as Record<string, string>) : [])
  const decks = raw?.seasonDecks as unknown
  const deckAt = (i: number) => arr(Array.isArray(decks) ? decks[i] : (decks as Record<string, unknown> | undefined)?.[i])
  const objectives = arr(raw?.objectives)
  return {
    round: raw?.round ?? 1,
    faceUp: arr(raw?.faceUp),
    taskDeck: arr(raw?.taskDeck),
    taskDiscard: arr(raw?.taskDiscard),
    seasonDecks: [deckAt(0), deckAt(1)],
    neighborDeck: arr(raw?.neighborDeck),
    neighborDiscard: arr(raw?.neighborDiscard),
    objectives: [objectives[0] ?? '', objectives[1] ?? '', objectives[2] ?? ''],
    scoreSeason: (raw?.scoreSeason ?? 0) as TendGame['scoreSeason'],
  }
}

export const seasonOf = (game: TendGame): 1 | 2 | 3 => SEASON_OF_ROUND(Math.min(game.round, TEND_ROUNDS))
/** Round 13 is the extra neighbor phase after round 12 (no tasks); the game ends when it is finished. */
export const FINAL_NEIGHBOR_ROUND = TEND_ROUNDS + 1
export const isOver = (game: TendGame) => game.round >= FINAL_NEIGHBOR_ROUND

/** Is this a legal pair of task cards for the round: two different cards that are face up. */
export function validTaskChoice(game: TendGame, picks: string[]): boolean {
  return picks.length === 2 && picks[0] !== picks[1] && picks.every((p) => game.faceUp.includes(p))
}

/** Everyone has finished the task phase: begin the next round (setup phase), or end the game after round 12. */
export function nextRound(game: TendGame, rand: () => number): TendGame {
  if (isOver(game)) return game
  if (game.round >= TEND_ROUNDS) return { ...game, round: FINAL_NEIGHBOR_ROUND, faceUp: [], scoreSeason: 0 }
  const round = game.round + 1
  // Setup: all face-up cards to the discard pile, 3 new from the task deck, the top card of each season deck below.
  const taskDiscard = [...game.taskDiscard, ...game.faceUp]
  const d = draw(game.taskDeck, taskDiscard, 3, rand)
  const seasonDecks: [string[], string[]] = [[...game.seasonDecks[0]], [...game.seasonDecks[1]]]
  const fromSeason = seasonDecks.map((deck) => deck.shift()).filter((c): c is string => !!c)
  return {
    ...game,
    round,
    faceUp: [...d.drawn, ...fromSeason],
    taskDeck: d.deck,
    taskDiscard: d.discard,
    seasonDecks,
    scoreSeason: round === 6 ? 1 : round === 10 ? 2 : 0,
  }
}

/** Neighbor phase: draw two neighbor cards for a replacement. The player keeps one and discards the other. */
export function drawNeighborPair(game: TendGame, rand: () => number): { game: TendGame; pair: string[] } {
  const d = draw(game.neighborDeck, game.neighborDiscard, 2, rand)
  return { game: { ...game, neighborDeck: d.deck, neighborDiscard: d.discard }, pair: d.drawn }
}

/** Draw `n` neighbor cards one at a time (a replacement for a card you discarded). */
export function drawNeighborCards(game: TendGame, n: number, rand: () => number): { game: TendGame; cards: string[] } {
  const d = draw(game.neighborDeck, game.neighborDiscard, n, rand)
  return { game: { ...game, neighborDeck: d.deck, neighborDiscard: d.discard }, cards: d.drawn }
}

export const discardNeighbor = (game: TendGame, ids: string[]): TendGame => ({ ...game, neighborDiscard: [...game.neighborDiscard, ...ids] })

/** Points a sheet earns for a season's objective card. */
export function scoreSeasonFor(game: TendGame, season: 1 | 2 | 3, sheet: TendSheet): number {
  return seasonScore(season, game.objectives[season - 1], sheet)
}

export interface FinalScore { objectives: number; stalls: number; badges: number; neighbor: number; total: number }

/**
 * Final scoring for seats in table order: season points were taken at their scoring phases, so they are passed in.
 * A seat's left neighbor is the previous seat; with two players each is both neighbor of the other; alone, 3 per box.
 */
export function finalScores(sheets: TendSheet[], seasonPoints: number[][]): FinalScore[] {
  const n = sheets.length
  return sheets.map((sheet, i) => {
    const left = n > 1 ? sheets[(i + n - 1) % n] : null
    const right = n > 1 ? sheets[(i + 1) % n] : null
    const objectives = (seasonPoints[i] ?? []).reduce((a, b) => a + b, 0)
    const stalls = stallScores(sheet).reduce((a, b) => a + b, 0)
    const badges = badgePoints(sheet)
    const neighbor = neighborPoints(sheet, left, right, n === 1)
    return { objectives, stalls, badges, neighbor, total: objectives + stalls + badges + neighbor }
  })
}
