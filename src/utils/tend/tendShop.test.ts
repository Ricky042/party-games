import { describe, expect, it } from 'vitest'
import { TEND_AREA_BY_ID } from '../../data/tend/sheets'
import { newSheet, sheetMetrics } from './tendSheet'
import { spendOn } from './tendAreas'
import { conditionHave, linePayment, lineRows, newlyCrossed, payableSlots } from './tendShop'

const trellis = TEND_AREA_BY_ID.trellis
const lure = TEND_AREA_BY_ID.lure

describe('payableSlots', () => {
  it('lists the open slots a good in hand pays', () => {
    expect(payableSlots(newSheet(), ['wood', 'coin'], trellis, 0)).toEqual([0, 1, 2])
    expect(payableSlots(newSheet(), ['coin'], trellis, 0)).toEqual([2])
    expect(payableSlots(newSheet(), [], trellis, 0)).toEqual([])
  })
  it('skips crossed slots and blocked lines', () => {
    const s = spendOn(newSheet(), 'trellis', 0, 'wood')!.sheet
    expect(payableSlots(s, ['wood'], trellis, 0)).toEqual([1])
    // a choose-one area: once one line is started, the other takes nothing
    const l = spendOn(newSheet(), 'lure', 0, 'coin')!.sheet
    expect(payableSlots(l, ['coin'], lure, 1)).toEqual([])
    expect(payableSlots(l, ['coin'], lure, 0)).toEqual([1, 2])
  })
})

describe('linePayment', () => {
  it('names the slot and the tray good crossBox would spend', () => {
    expect(linePayment(newSheet(), ['pineapple', 'coin'], trellis, 0)).toEqual({ slot: 2, from: 1, good: 'coin' })
    expect(linePayment(newSheet(), ['coin', 'wood'], trellis, 0)).toEqual({ slot: 0, from: 1, good: 'wood' })
    expect(linePayment(newSheet(), ['pineapple'], trellis, 0)).toBeNull()
  })
})

describe('newlyCrossed', () => {
  it('finds the boxes crossed since', () => {
    expect(newlyCrossed('0100', '1110')).toEqual([0, 2])
    expect(newlyCrossed('1110', '0100')).toEqual([])
  })
})

describe('lineRows', () => {
  it('wraps long lines evenly', () => {
    expect(lineRows(3)).toEqual([3])
    expect(lineRows(4)).toEqual([4])
    expect(lineRows(5)).toEqual([3, 2])
    expect(lineRows(6)).toEqual([3, 3])
    expect(lineRows(8)).toEqual([4, 4])
  })
})

describe('conditionHave', () => {
  it('reads the number a condition asks about', () => {
    const m = sheetMetrics({ ...newSheet(), mine: 2 })
    expect(conditionHave({ kind: 'mineLevels', atLeast: 3 }, m)).toBe(2)
    expect(conditionHave({ kind: 'rodUpgrade' }, m)).toBe(0)
    expect(conditionHave({ kind: 'other', text: 'x' }, m)).toBeNull()
  })
})
