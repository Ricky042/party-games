// Harmonies: the scorer (final_A/harmonies/HANDOFF_HARMONIES.md §6, §11 step 3). Pure.
//
//   Trees      green alone 1 · on one trunk 3 · on two trunks 7
//   Mountains  1 / 2 / 3 high = 1 / 3 / 7, only when next to another mountain
//   Fields     5 for each group of two or more touching fields
//   Buildings  5 for each building (red on a mountain, trunk or building) with 3+ different colours round it
//   Water      side A: the longest river, 2 / 3 / 4 / 5 / 6 long = 2 / 5 / 8 / 11 / 15, then +4 each
//              side B: 5 for each island (land cut off by water)
//   Animals    each card's highest uncovered value
import type { BoardSide, HarmoniesPlayer, HarmoniesState, Space, TokenColour } from '../types/harmonies'
import { CARD_BY_ID, cardScore } from '../data/harmoniesCards'
import { neighbours } from '../components/harmonies/hexGrid'

export type ScoreCategory = 'trees' | 'mountains' | 'fields' | 'buildings' | 'water' | 'animals'
export const SCORE_CATEGORIES: ScoreCategory[] = ['trees', 'mountains', 'fields', 'buildings', 'water', 'animals']

const top = (sp: Space): TokenColour | undefined => sp.stack[sp.stack.length - 1]
const BY_HEIGHT = [0, 1, 3, 7]
const RIVER = [0, 0, 2, 5, 8, 11, 15]

export const riverPoints = (length: number) => (length <= 6 ? RIVER[Math.max(0, length)] : 15 + 4 * (length - 6))

export interface BoardScore {
  trees: number
  mountains: number
  fields: number
  buildings: number
  water: number
  /** per category, the points to print on each scoring space */
  labels: Record<'trees' | 'mountains' | 'buildings', Record<number, string>>
  /** side A: the spaces of the longest river, in order */
  river: number[]
  /** the field groups that scored */
  fieldGroups: number[][]
  /** side B: the islands that scored */
  islands: number[][]
}

/** Connected groups of the spaces that pass `pred`. */
function groupsOf(side: BoardSide, board: Space[], pred: (sp: Space) => boolean): number[][] {
  const seen = new Set<number>()
  const out: number[][] = []
  board.forEach((sp, i) => {
    if (seen.has(i) || !pred(sp)) return
    const group: number[] = []
    const queue = [i]
    seen.add(i)
    while (queue.length) {
      const k = queue.pop()!
      group.push(k)
      for (const j of neighbours(side, k)) if (!seen.has(j) && pred(board[j])) { seen.add(j); queue.push(j) }
    }
    out.push(group)
  })
  return out
}

/** The longest path through touching water spaces, no space used twice. */
function longestRiver(side: BoardSide, board: Space[]): number[] {
  const water = board.map(sp => top(sp) === 'water')
  let best: number[] = []
  const walk = (path: number[], used: Set<number>) => {
    if (path.length > best.length) best = [...path]
    for (const j of neighbours(side, path[path.length - 1])) {
      if (!water[j] || used.has(j)) continue
      used.add(j); path.push(j)
      walk(path, used)
      path.pop(); used.delete(j)
    }
  }
  board.forEach((_, i) => { if (water[i]) walk([i], new Set([i])) })
  return best
}

export function scoreBoard(side: BoardSide, board: Space[]): BoardScore {
  const labels: BoardScore['labels'] = { trees: {}, mountains: {}, buildings: {} }
  let trees = 0, mountains = 0, buildings = 0
  board.forEach((sp, i) => {
    const t = top(sp), n = sp.stack.length
    if (t === 'foliage') { const p = BY_HEIGHT[n]; trees += p; labels.trees[i] = `${p}` }
    if (t === 'mountain' && neighbours(side, i).some(j => top(board[j]) === 'mountain')) {
      const p = BY_HEIGHT[n]; mountains += p; labels.mountains[i] = `${p}`
    }
    if (t === 'building' && n >= 2) {
      const colours = new Set(neighbours(side, i).map(j => top(board[j])).filter(Boolean))
      if (colours.size >= 3) { buildings += 5; labels.buildings[i] = '5' }
    }
  })
  const fieldGroups = groupsOf(side, board, sp => top(sp) === 'field').filter(g => g.length >= 2)
  const river = side === 'A' ? longestRiver(side, board) : []
  // an island needs water to cut it off: a board with no water has none
  const anyWater = board.some(sp => top(sp) === 'water')
  const islands = side === 'B' && anyWater ? groupsOf(side, board, sp => sp.stack.length > 0 && top(sp) !== 'water') : []
  return {
    trees, mountains, fields: fieldGroups.length * 5, buildings,
    water: side === 'A' ? riverPoints(river.length) : islands.length * 5,
    labels, river, fieldGroups, islands,
  }
}

/** The points a player's animal cards are showing (held and finished). */
export function animalPoints(p: HarmoniesPlayer): number {
  const held = p.cards.reduce((t, c) => t + (CARD_BY_ID[c.cardId] ? cardScore(CARD_BY_ID[c.cardId], c.cubesLeft) : 0), 0)
  const done = p.finished.reduce((t, id) => t + (CARD_BY_ID[id] ? cardScore(CARD_BY_ID[id], 0) : 0), 0)
  return held + done
}

export interface PlayerScore {
  scores: Record<ScoreCategory, number>
  total: number
  board: BoardScore
}

export function scorePlayer(st: HarmoniesState, pid: string): PlayerScore {
  const p = st.players[pid]
  const board = scoreBoard(st.side, p.board)
  const scores: Record<ScoreCategory, number> = {
    trees: board.trees, mountains: board.mountains, fields: board.fields, buildings: board.buildings, water: board.water,
    animals: animalPoints(p),
  }
  return { scores, total: SCORE_CATEGORIES.reduce((t, c) => t + scores[c], 0), board }
}

/** Everyone's totals, and who has the most (more than one id for a tie). */
export function harmoniesWinners(st: HarmoniesState): { totals: Record<string, number>; winners: string[] } {
  const totals: Record<string, number> = {}
  for (const id of st.seatOrder) totals[id] = scorePlayer(st, id).total
  const best = Math.max(0, ...Object.values(totals))
  return { totals, winners: st.seatOrder.filter(id => totals[id] === best) }
}
