// Tend: the farm area. Tilling, fences, trellises, planting, watering, growth and animals (rulebook pp. 19-21).
// Squares are marked '.', '~' (tilled soil) or '=' (a fence). Crops and animals are dice standing on a square block.
// Pure: sheet in, sheet out (null when illegal); harvests come back as a list of good ids.
import { FARM_COLS, FARM_LAYOUT, FARM_ROWS, GROUNDSKEEPING, TEND_DICE } from '../../data/tend/sheets'
import type { TendDieKind } from '../../types/tendData'
import type { TendDie, TendSheet } from '../../types/tend'
import { unlockCount } from './tendAreas'

export const onBoard = (r: number, c: number) => r >= 0 && r < FARM_ROWS && c >= 0 && c < FARM_COLS && FARM_LAYOUT[r][c] === '#'
export const squareAt = (sheet: TendSheet, r: number, c: number) => (onBoard(r, c) ? sheet.farm[r][c] : '')
export const dieKey = (r: number, c: number) => `${r}_${c}`
const parseKey = (k: string): [number, number] => { const [r, c] = k.split('_').map(Number); return [r, c] }

function setSquares(sheet: TendSheet, squares: Array<[number, number]>, ch: string): TendSheet {
  const rows = sheet.farm.slice()
  for (const [r, c] of squares) rows[r] = rows[r].slice(0, c) + ch + rows[r].slice(c + 1)
  return { ...sheet, farm: rows }
}

export const dieSquares = (r: number, c: number, size: number): Array<[number, number]> => {
  const out: Array<[number, number]> = []
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) out.push([r + i, c + j])
  return out
}

function dieAt(sheet: TendSheet, r: number, c: number): { key: string; die: TendDie } | null {
  for (const [k, die] of Object.entries(sheet.dice)) {
    const [dr, dc] = parseKey(k)
    const size = TEND_DICE[die.k as TendDieKind].size
    if (r >= dr && r < dr + size && c >= dc && c < dc + size) return { key: k, die }
  }
  return null
}

const trellisAt = (sheet: TendSheet, r: number, c: number) =>
  Object.keys(sheet.trellis).some((k) => { const [tr, tc] = parseKey(k); return r >= tr && r < tr + 2 && c >= tc && c < tc + 2 })

export const countTilled = (sheet: TendSheet) => sheet.farm.reduce((n, row) => n + row.split('~').length - 1, 0)
export const countDice = (sheet: TendSheet, animal: boolean) =>
  Object.values(sheet.dice).filter((d) => TEND_DICE[d.k as TendDieKind].animal === animal).length

// ---------------------------------------------------------------- tilling and fences

/** Tend action 'Till': mark six empty squares of the farm area (or fewer if fewer are left, never fewer by choice). */
export function till(sheet: TendSheet, squares: Array<[number, number]>, count = 6): TendSheet | null {
  if (squares.length !== count || new Set(squares.map((s) => s.join(','))).size !== count) return null
  if (squares.some(([r, c]) => squareAt(sheet, r, c) !== '.')) return null
  return setSquares(sheet, squares, '~')
}

export const emptySquares = (sheet: TendSheet): Array<[number, number]> => {
  const out: Array<[number, number]> = []
  for (let r = 0; r < FARM_ROWS; r++) for (let c = 0; c < FARM_COLS; c++) if (squareAt(sheet, r, c) === '.') out.push([r, c])
  return out
}

/** Groundskeeping: turn in a good for soil or fences. `squares` are the empty squares chosen; kind says which. */
export function groundskeeping(sheet: TendSheet, good: string, kind: 'till' | 'fence', squares: Array<[number, number]>): TendSheet | null {
  const row = GROUNDSKEEPING.find((g) => g.goods.includes(good))
  if (!row) return null
  const allowed = kind === 'till' ? (row.tills ?? 0) : row.fences
  if (allowed === 0 || squares.length === 0 || squares.length > allowed) return null
  if (new Set(squares.map((s) => s.join(','))).size !== squares.length) return null
  if (squares.some(([r, c]) => squareAt(sheet, r, c) !== '.')) return null
  return setSquares(sheet, squares, kind === 'till' ? '~' : '=')
}

/** A bought trellis is drawn at once over an open 2x2: no fence, trellis, crop or animal on it. */
export function placeTrellis(sheet: TendSheet, r: number, c: number): TendSheet | null {
  if (Object.keys(sheet.trellis).length >= unlockCount(sheet, 'trellis')) return null
  for (const [sr, sc] of dieSquares(r, c, 2)) {
    if (!onBoard(sr, sc) || squareAt(sheet, sr, sc) === '=' || trellisAt(sheet, sr, sc) || dieAt(sheet, sr, sc)) return null
  }
  return { ...sheet, trellis: { ...sheet.trellis, [dieKey(r, c)]: 1 } }
}

// ---------------------------------------------------------------- planting and watering

export type CropKind = 'crop-s' | 'crop-m' | 'crop-l' | 'crop-t'

/** Why a crop cannot go on this block, or null. The block's top-left corner is (r, c). */
export function plantingProblem(sheet: TendSheet, kind: CropKind, r: number, c: number): string | null {
  const def = TEND_DICE[kind]
  for (const [sr, sc] of dieSquares(r, c, def.size)) {
    if (!onBoard(sr, sc)) return 'off the farm'
    if (squareAt(sheet, sr, sc) !== '~') return 'needs tilled soil'
    if (dieAt(sheet, sr, sc)) return 'already occupied'
  }
  if (kind === 'crop-t' && !sheet.trellis[dieKey(r, c)]) return 'needs a trellis'
  return null
}

export function plant(sheet: TendSheet, kind: CropKind, r: number, c: number): TendSheet | null {
  if (plantingProblem(sheet, kind, r, c)) return null
  return { ...sheet, dice: { ...sheet.dice, [dieKey(r, c)]: { k: kind, v: 0 } } }
}

export function plantingSpots(sheet: TendSheet, kind: CropKind): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let r = 0; r < FARM_ROWS; r++) for (let c = 0; c < FARM_COLS; c++) if (!plantingProblem(sheet, kind, r, c)) out.push([r, c])
  return out
}

/** Tick one die up by one. Harvest goods come back; X removes the die, R resets it to 1. */
function tickDie(sheet: TendSheet, key: string): { sheet: TendSheet; goods: string[] } {
  const die = sheet.dice[key]
  const def = TEND_DICE[die.k as TendDieKind]
  const v = die.v + 1
  if (v >= def.faces.length) return { sheet, goods: [] }
  const face = def.faces[v]
  const goods = face.yields ? [def.good] : []
  const dice = { ...sheet.dice }
  if (face.label === 'X') delete dice[key]
  else if (face.label === 'R') dice[key] = { k: die.k, v: 0 }
  else dice[key] = { k: die.k, v }
  return { sheet: { ...sheet, dice }, goods }
}

const touches = (a: [number, number, number], b: [number, number, number]) => {
  // blocks (row, col, size) share an edge
  const [ar, ac, as] = a, [br, bc, bs] = b
  const rowsOverlap = ar < br + bs && br < ar + as
  const colsOverlap = ac < bc + bs && bc < ac + as
  return (rowsOverlap && (ac + as === bc || bc + bs === ac)) || (colsOverlap && (ar + as === br || br + bs === ar))
}

/** Water: tick up the crop at (r, c) and every crop touching it orthogonally. Animals are not affected. */
export function water(sheet: TendSheet, r: number, c: number): { sheet: TendSheet; goods: string[] } | null {
  const hit = dieAt(sheet, r, c)
  if (!hit || TEND_DICE[hit.die.k as TendDieKind].animal) return null
  const block = (k: string, d: TendDie): [number, number, number] => { const [kr, kc] = parseKey(k); return [kr, kc, TEND_DICE[d.k as TendDieKind].size] }
  const origin = block(hit.key, hit.die)
  const targets = [hit.key]
  for (const [k, d] of Object.entries(sheet.dice)) {
    if (k === hit.key || TEND_DICE[d.k as TendDieKind].animal) continue
    if (touches(origin, block(k, d))) targets.push(k)
  }
  let cur = sheet
  const goods: string[] = []
  for (const k of targets) { const t = tickDie(cur, k); cur = t.sheet; goods.push(...t.goods) }
  return { sheet: cur, goods }
}

/** Growth phase: every crop and animal die ticks up once. */
export function grow(sheet: TendSheet): { sheet: TendSheet; goods: string[] } {
  let cur = sheet
  const goods: string[] = []
  for (const k of Object.keys(sheet.dice)) { const t = tickDie(cur, k); cur = t.sheet; goods.push(...t.goods) }
  return { sheet: cur, goods }
}

// ---------------------------------------------------------------- animals

export type AnimalKind = 'animal-s' | 'animal-m' | 'animal-l'

const NEIGH: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]]

/**
 * Is this block inside a fully fenced area? Walks the open squares around it (square to square, not diagonally, so a
 * fence that only meets at corners still closes the area) and fails if it ever reaches the edge of the farm.
 */
export function isFenced(sheet: TendSheet, r: number, c: number, size: number): boolean {
  const seen = new Set<string>()
  const stack: Array<[number, number]> = dieSquares(r, c, size)
  for (const [sr, sc] of stack) seen.add(`${sr},${sc}`)
  while (stack.length) {
    const [sr, sc] = stack.pop()!
    for (const [dr, dc] of NEIGH) {
      const nr = sr + dr, nc = sc + dc
      if (!onBoard(nr, nc)) return false // the edge of the farm is not a fence
      if (squareAt(sheet, nr, nc) === '=') continue
      if (seen.has(`${nr},${nc}`)) continue
      seen.add(`${nr},${nc}`)
      stack.push([nr, nc])
    }
  }
  return true
}

export function animalsBought(sheet: TendSheet, kind: AnimalKind): number {
  return unlockCount(sheet, kind)
}

export function animalProblem(sheet: TendSheet, kind: AnimalKind, r: number, c: number): string | null {
  const def = TEND_DICE[kind]
  const placed = Object.values(sheet.dice).filter((d) => d.k === kind).length
  if (placed >= animalsBought(sheet, kind)) return 'no animal of this size bought'
  for (const [sr, sc] of dieSquares(r, c, def.size)) {
    if (!onBoard(sr, sc)) return 'off the farm'
    if (squareAt(sheet, sr, sc) === '=') return 'on a fence'
    if (dieAt(sheet, sr, sc) || trellisAt(sheet, sr, sc)) return 'already occupied'
  }
  if (!isFenced(sheet, r, c, def.size)) return 'not fully fenced'
  return null
}

export function placeAnimal(sheet: TendSheet, kind: AnimalKind, r: number, c: number): TendSheet | null {
  if (animalProblem(sheet, kind, r, c)) return null
  return { ...sheet, dice: { ...sheet.dice, [dieKey(r, c)]: { k: kind, v: 0 } } }
}

/** An animal may be moved at any time to another fenced block of the same size, keeping its value. */
export function moveAnimal(sheet: TendSheet, fromKey: string, r: number, c: number): TendSheet | null {
  const die = sheet.dice[fromKey]
  if (!die || !TEND_DICE[die.k as TendDieKind].animal) return null
  const dice = { ...sheet.dice }
  delete dice[fromKey]
  const without = { ...sheet, dice }
  const kind = die.k as AnimalKind
  // the bought-count check counts the placed ones, so lift this one out and let it back in
  const squares = dieSquares(r, c, TEND_DICE[kind].size)
  for (const [sr, sc] of squares) {
    if (!onBoard(sr, sc) || squareAt(without, sr, sc) === '=' || dieAt(without, sr, sc) || trellisAt(without, sr, sc)) return null
  }
  if (!isFenced(without, r, c, TEND_DICE[kind].size)) return null
  return { ...without, dice: { ...dice, [dieKey(r, c)]: die } }
}
