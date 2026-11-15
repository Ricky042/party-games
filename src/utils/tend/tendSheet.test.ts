import { describe, expect, it } from 'vitest'
import { TASK_CARDS_A } from '../../data/tend/tasksA'
import { TASK_CARDS_B } from '../../data/tend/tasksB'
import { TEND_AREAS } from '../../data/tend/sheets'
import { TEND_ITEMS } from '../../data/tend/items'
import { conditionMet, conditionPredicate, parseConditionText } from './tendConditions'
import { completedLines, openSlots, spendOn, unlockCount } from './tendAreas'
import {
  actionsFor, badgePoints, claimRowTasks, decodeManifest, energyUsesLeft, giftNeighbor, levelUp, neighborPoints, newSheet,
  normalizeSheet, placeGood, sellValue, sheetMetrics, stallScores, useEnergy,
} from './tendSheet'
import type { TendSheet } from '../../types/tend'

function pay(s: TendSheet, areaId: string, line: number, goods: string[]): TendSheet {
  let cur = s
  for (const g of goods) {
    const r = spendOn(cur, areaId, line, g)
    if (!r) throw new Error(`cannot spend ${g} on ${areaId}`)
    cur = r.sheet
  }
  return cur
}

describe('sheet data', () => {
  it('every slot is a coin or a known item', () => {
    const ids = new Set(TEND_ITEMS.map((i) => i.id))
    for (const a of TEND_AREAS) for (const l of a.lines) for (const s of l.slots) expect(s === 'coin' || ids.has(s), `${a.id}: ${s}`).toBe(true)
  })
  it('has nine badges with the printed point values', () => {
    const b = TEND_AREAS.filter((a) => a.badge)
    expect(b).toHaveLength(9)
    expect(b.map((a) => a.badge!.points)).toEqual([5, 10, 5, 5, 10, 10, 15, 15, 20])
    expect(b.every((a) => a.lines.length === 3)).toBe(true)
  })
})

describe('cost areas', () => {
  it('crossing out a whole line gives its reward once', () => {
    const a = spendOn(newSheet(), 'animals-s', 0, 'coin')!
    expect(a.reward).toBeUndefined()
    const b = spendOn(a.sheet, 'animals-s', 0, 'coin')!
    expect(b.reward).toEqual({ unlock: 'animal-s' })
    expect(spendOn(b.sheet, 'animals-s', 0, 'coin')).toBeNull()
    expect(unlockCount(b.sheet, 'animal-s')).toBe(1)
  })
  it('the wrong good does not fit; coins fit many places', () => {
    const s = newSheet()
    expect(spendOn(s, 'trellis', 0, 'bone')).toBeNull()
    expect(openSlots(s, 'coin').length).toBeGreaterThan(10)
  })
  it('lures are exclusive: starting one blocks the other', () => {
    let s = pay(newSheet(), 'lure', 0, ['coin'])
    expect(spendOn(s, 'lure', 1, 'coin')).toBeNull()
    s = pay(s, 'lure', 0, ['coin', 'coin', 'pink-jar'])
    expect(unlockCount(s, 'lure-a')).toBe(1)
    expect(actionsFor(s, 'fish', false)).toBe(2)
  })
  it('a wild good fills any item slot of a badge, never a coin slot', () => {
    expect(spendOn(newSheet(), 'b-basic-woods', 0, 'wild')).not.toBeNull()
    expect(spendOn(newSheet(), 'trellis', 0, 'wild')).toBeNull()
  })
  it('two completed lines earn a badge; the Seasoned Explorer doubles one', () => {
    let s = pay(newSheet(), 'b-basic-mines', 0, ['blue-rock', 'blue-rock', 'blue-rock'])
    expect(badgePoints(s)).toBe(0)
    s = pay(s, 'b-basic-mines', 1, ['blue-rock', 'orange-rock', 'orange-rock'])
    expect(badgePoints(s)).toBe(10)
    s = pay(s, 'explorer', 0, ['exo-wood', 'fossil', 'bone', 'pink-jar'])
    expect(badgePoints(s)).toBe(20)
    expect(completedLines(s, TEND_AREAS.find((a) => a.id === 'b-basic-mines')!)).toBe(2)
  })
})

describe('tracks, gifts and energy', () => {
  it('levelling up pays the printed good and stops at ten', () => {
    let s = newSheet()
    const goods: string[] = []
    for (let i = 0; i < 10; i++) {
      const r = levelUp(s, 'chop')!
      s = r.sheet
      goods.push(r.good)
    }
    expect(goods.slice(0, 3)).toEqual(['coin', 'coin', 'wood'])
    expect(levelUp(s, 'chop')).toBeNull()
  })
  it('gifting crosses as many boxes as the bonus and pays their goods', () => {
    const r = giftNeighbor(newSheet(), 'left', 2)
    expect(r.goods).toEqual(['wood', 'purple-card'])
    expect(r.sheet.left).toBe('11000000')
  })
  it('neighbor points: 3 for each box the neighbor lacks', () => {
    const me = { ...newSheet(), left: '11000000', right: '10000000' }
    const left = { ...newSheet(), right: '10000000' }
    expect(neighborPoints(me, left, null)).toBe(3 + 3)
    expect(neighborPoints(me, null, null, true)).toBe(9)
  })
  it('energy bars give two uses each once bought', () => {
    let s = pay(newSheet(), 'energy-1', 0, ['coin', 'coin', 'coin'])
    expect(energyUsesLeft(s)).toBe(2)
    s = useEnergy(s)!
    s = useEnergy(s)!
    expect(useEnergy(s)).toBeNull()
    expect(actionsFor(s, 'mine', true)).toBe(2)
  })
})

describe('cargo manifest', () => {
  it('sells at the commissary value', () => {
    expect(sellValue('pineapple')).toBe(2)
    expect(sellValue('white-bucket')).toBe(4)
  })
  it('places a good on a rotation of its shape, not on a wrong shape', () => {
    const s = newSheet()
    expect(placeGood(s, 'pink-lotus', [[0, 0], [0, 1], [0, 2]])).not.toBeNull()
    expect(placeGood(s, 'pink-lotus', [[0, 0], [1, 0], [2, 0]])).not.toBeNull()
    expect(placeGood(s, 'pink-lotus', [[0, 0], [1, 0], [1, 1]])).toBeNull()
    expect(placeGood(s, 'wood', [[0, 0]])).toBeNull()
  })
  it('a full row pays its task once', () => {
    let s = newSheet()
    // row 1: bone x3, then alternate single boxes so same-family boxes never touch
    s = placeGood(s, 'bone', [[1, 0], [1, 1], [1, 2]])!
    const row: Array<[string, number]> = [['red-card', 3], ['blue-sea-creature', 4], ['red-card', 5]]
    for (const [item, c] of row) s = placeGood(s, item, [[1, c]])!
    expect(claimRowTasks(s).tasks).toEqual([])
    // fill the remaining six boxes with 1-box goods of three families, never two of one family side by side
    const rest = ['blue-rock', 'blue-sea-creature', 'red-card', 'blue-rock', 'blue-sea-creature', 'red-card']
    // the commissary rule says a placed good may not touch another of the same type; mining then fish then social repeats fine
    rest.forEach((item, i) => { s = placeGood(s, item, [[1, 6 + i]])! })
    const claimed = claimRowTasks(s)
    expect(claimed.tasks).toEqual(['fish']) // row 1 is a fishing row
    expect(claimRowTasks(claimed.sheet).tasks).toEqual([])
  })
  it('stalls score 1 a box except their own type', () => {
    let s = newSheet()
    s = placeGood(s, 'pink-lotus', [[0, 0], [0, 1], [0, 2]])! // farm x3 in stall 1 (farm 0)
    s = placeGood(s, 'bone', [[2, 0], [2, 1], [2, 2]])! // mining x3 in stall 1
    expect(stallScores(s)).toEqual([3, 0, 0])
    s = placeGood(s, 'pink-lotus', [[0, 4], [0, 5], [0, 6]])! // farm in stall 2 (farm 2)
    expect(stallScores(s)[1]).toBe(6)
    expect(decodeManifest(s.manifest)[0][0]).toBe('farm')
  })
})

describe('normalizing', () => {
  it('rebuilds fields Firebase drops', () => {
    const s = normalizeSheet({ chop: 3 })
    expect(s.dice).toEqual({})
    expect(s.farm).toHaveLength(12)
    expect(s.manifest).toHaveLength(8)
    expect(s.chop).toBe(3)
    expect(normalizeSheet(null)).toEqual(newSheet())
  })
})

describe('task card conditions', () => {
  const cards = [...TASK_CARDS_A, ...TASK_CARDS_B].filter((c) => c.condition)
  it('every printed condition is understood', () => {
    const bad = cards.filter((c) => !conditionPredicate(c.condition!)).map((c) => `${c.name}: ${JSON.stringify(c.condition)}`)
    expect(bad).toEqual([])
  })
  it('reads and/or text and checks the sheet', () => {
    const p = parseConditionText('1+ ANIMALS OWNED AND 2+ CHOPPING LEVELS')!
    let s = newSheet()
    expect(p(sheetMetrics(s))).toBe(false)
    s = pay(s, 'animals-s', 0, ['coin', 'coin'])
    s = levelUp(levelUp(s, 'chop')!.sheet, 'chop')!.sheet
    expect(p(sheetMetrics(s))).toBe(true)
    expect(parseConditionText('25+ TILLED SOIL OR 3+ ANIMALS OWNED')!(sheetMetrics(s))).toBe(false)
    expect(parseConditionText('NOT A CONDITION')).toBeNull()
  })
  it('a basic card has no bottom half', () => {
    expect(conditionMet(TASK_CARDS_A[0], sheetMetrics(newSheet()))).toBe(false)
  })
  it('counts the printed starting tilled soil', () => {
    expect(parseConditionText('6+ TILLED SOIL')!(sheetMetrics(newSheet()))).toBe(true)
    expect(parseConditionText('12+ TILLED SOIL')!(sheetMetrics(newSheet()))).toBe(false)
  })
})
