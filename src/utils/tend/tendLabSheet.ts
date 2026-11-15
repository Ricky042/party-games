// Tend lab: a farm sheet part-way through a game, built with the real engine moves so the lab shows what play makes.
import { spendOn } from './tendAreas'
import { groundskeeping, grow, placeAnimal, placeTrellis, plant, till } from './tendFarm'
import { claimRowTasks, newSheet, placeGood } from './tendSheet'
import type { TendSheet } from '../../types/tend'

export function buildLabSheet(): TendSheet {
  let s = newSheet()
  const cross = (area: string, good: string, n: number, line = 0) => { for (let i = 0; i < n; i++) s = spendOn(s, area, line, good)?.sheet ?? s }
  cross('trellis', 'wood', 2); cross('trellis', 'coin', 1)
  cross('animals-s', 'coin', 2)
  cross('animals-m', 'coin', 3)
  cross('energy-1', 'coin', 3)
  cross('rod-1', 'wood', 1)
  s = { ...s, chop: 4, mine: 3, left: '11000000', right: '10000000' }
  s = till(s, [[6, 5], [6, 6], [6, 7], [7, 5], [7, 6], [7, 7]]) ?? s
  s = till(s, [[8, 4], [8, 5], [8, 6], [9, 4], [9, 5], [9, 6]]) ?? s
  s = groundskeeping(s, 'orange-rock', 'fence', [[5, 2], [5, 3], [6, 1], [7, 1]]) ?? s
  s = groundskeeping(s, 'orange-rock', 'fence', [[6, 4], [7, 4], [8, 2], [8, 3]]) ?? s
  s = placeTrellis(s, 6, 5) ?? s
  s = plant(s, 'crop-t', 6, 5) ?? s
  s = plant(s, 'crop-s', 10, 4) ?? s
  s = plant(s, 'crop-m', 8, 4) ?? s
  s = placeAnimal(s, 'animal-s', 6, 2) ?? s
  s = grow(s).sheet
  const put = (id: string, cells: Array<[number, number]>) => { s = placeGood(s, id, cells) ?? s }
  put('yellow-fish', [[0, 0], [0, 1]]); put('bone', [[1, 0], [1, 1], [1, 2]]); put('purple-flower', [[2, 0], [3, 0], [3, 1]])
  put('pineapple', [[0, 3]]); put('blue-rock', [[0, 5]]); put('white-bucket', [[4, 4], [4, 5], [4, 6], [5, 4], [5, 6]]); put('blue-gem', [[2, 8], [3, 7], [3, 8], [3, 9]])
  s = claimRowTasks(s).sheet
  return s
}

/** The lab's mid-game sheet with row 1 of the manifest one box short (11 of 12): a Red card in (0, 11) completes it. */
export function buildLabRowSheet(): TendSheet {
  let s = buildLabSheet()
  const put = (id: string, cells: Array<[number, number]>) => { s = placeGood(s, id, cells) ?? s }
  put('red-card', [[0, 2]]); put('blue-sea-creature', [[0, 4]]); put('pink-lotus', [[0, 6], [0, 7], [0, 8]]); put('fossil', [[0, 9], [0, 10]])
  return s
}
