// Harmonies: what the screens show, worked out from the room's state (no rules here; those are harmoniesLogic.ts).
import type { HarmoniesState, TokenColour } from '../types/harmonies'
import type { SeatView } from '../components/harmonies/Table'
import type { BoardOverlay, SpaceMark } from '../components/harmonies/HexBoard'
import type { Category } from '../components/harmonies/ScoreTable'
import type { BreakdownRow } from '../components/harmonies/Help'
import { TOKENS } from '../components/harmonies/art'
import { initialsFor } from '../design/utils'
import { scorePlayer, riverPoints, SCORE_CATEGORIES, categoriesFor } from './harmoniesScore'
import { SPIRIT_BY_ID } from '../data/harmoniesCards'
import type { PlayerScore, ScoreCategory } from './harmoniesScore'
import { turnsLeft } from './harmoniesLogic'

export const HARMONIES_CATEGORIES: Category[] = SCORE_CATEGORIES
/** This game's tally rows (a Spirit row when the variant is on). */
export const harmoniesCategories = (st: Pick<HarmoniesState, 'spirits'>): Category[] => categoriesFor(st)

/** Every seat in turn order, as the strip, the tabs and the tally draw them. Others get a seat mark, in order. */
export function harmoniesSeats(st: HarmoniesState, myId: string, opts: { scores?: boolean } = {}): SeatView[] {
  const ids = st.seatOrder.filter(id => st.players[id])
  const initials = initialsFor(ids.map(id => st.players[id].name))
  const left = turnsLeft(st)
  const live = st.phase === 'playing' || st.phase === 'lastRound'
  let mark = 0
  return ids.map((id, i) => {
    const p = st.players[id]
    const you = id === myId
    return {
      id, name: p.name, initials: initials[i] ?? p.name.charAt(0),
      ...(you ? { you: true } : { mark: mark++ }),
      ...(p.bot ? { bot: p.bot } : {}),
      // a bot "thinks" before it takes its dish
      ...(p.bot && live && st.turn === id && st.hand?.spot == null ? { thinking: true } : {}),
      // your own score is always yours to see; the others' follow the room's setting
      ...(opts.scores || you ? { score: scorePlayer(st, id).total } : {}),
      ...(live && st.turn === id ? { playing: true } : {}),
      ...(p.connected === false ? { away: true } : {}),
      ...(left.includes(id) ? { turnLeft: true } : {}),
    }
  })
}

const tokenName = (c: TokenColour) => TOKENS[c].name.toLowerCase()
export const listWords = (words: string[]) => words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`

/** The line under a player's name while you watch their turn. */
export function watchLine(st: HarmoniesState): string {
  const h = st.hand
  if (!h || h.spot == null) return h?.tookCard ? 'Took a card. Choosing a dish.' : 'Choosing a dish.'
  return `Took ${listWords(h.tokens.map(tokenName))}. ${h.placed.length} of ${h.tokens.length} placed.`
}

/** The marks on a board for one scoring category: the spaces that score stay bright, the rest fade. */
export function scoredView(score: PlayerScore, category: ScoreCategory, spaces: number, cubes: Record<number, string> = {}): { marks: Record<number, SpaceMark>; overlay: BoardOverlay } {
  const b = score.board
  const bright = new Set<number>()
  const overlay: BoardOverlay = {}
  if (category === 'trees' || category === 'mountains' || category === 'buildings') {
    overlay.labels = b.labels[category]
    Object.keys(b.labels[category]).forEach(i => bright.add(Number(i)))
  } else if (category === 'fields') {
    overlay.groups = b.fieldGroups.map(g => ({ spaces: g, label: '+5' }))
    b.fieldGroups.flat().forEach(i => bright.add(i))
  } else if (category === 'water') {
    if (b.river.length) { overlay.river = b.river; b.river.forEach(i => bright.add(i)) }
    if (b.islands.length) { overlay.groups = b.islands.map(g => ({ spaces: g, label: '+5' })); b.islands.flat().forEach(i => bright.add(i)) }
  } else if (category === 'spirit') {
    // the spirit's own cube
    Object.entries(cubes).forEach(([i, id]) => { if (id in SPIRIT_BY_ID) bright.add(Number(i)) })
  } else {
    Object.entries(cubes).forEach(([i, id]) => { if (!(id in SPIRIT_BY_ID)) bright.add(Number(i)) })
  }
  const marks: Record<number, SpaceMark> = {}
  for (let i = 0; i < spaces; i++) marks[i] = bright.has(i) ? 'scored' : 'faded'
  return { marks, overlay }
}

/** One line on how a category's points came about. */
export function categoryNote(st: HarmoniesState, score: PlayerScore, c: ScoreCategory): string {
  const b = score.board
  switch (c) {
    case 'trees': return 'Green alone 1, on one trunk 3, on two trunks 7.'
    case 'mountains': return '1, 3 or 7 by height, when next to another mountain.'
    case 'fields': return `${b.fieldGroups.length} ${b.fieldGroups.length === 1 ? 'group' : 'groups'} of 2 or more: 5 each.`
    case 'buildings': return '5 for each building with 3 or more colours round it.'
    case 'water': return st.side === 'A'
      ? (b.river.length >= 2 ? `River of ${b.river.length}: ${riverPoints(b.river.length)}.` : 'Your longest river: 2 long scores 2, then 5, 8, 11, 15.')
      : `${b.islands.length} ${b.islands.length === 1 ? 'island' : 'islands'}: 5 each.`
    case 'animals': return 'Each card’s highest uncovered value.'
    case 'spirit': return 'Your Nature’s Spirit, once its cube is on your board.'
  }
}

export function breakdownRows(st: HarmoniesState, score: PlayerScore): BreakdownRow[] {
  return categoriesFor(st).map(c => ({ c, points: score.scores[c], note: categoryNote(st, score, c) }))
}
