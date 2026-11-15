import { describe, expect, it } from 'vitest'
import { TASK_CARD_BY_ID } from './tendRound'
import { newSheet } from './tendSheet'
import {
  addActions, applyGain, bottomDone, canClaimBottom, claimBottom, claimTop, endTask, energyUp, gainNeedsChoice, queueFree, skipTop, spendActions,
  startTask, tendActionCost, topDone, type TendPlay,
} from './tendTask'

const play = (over: Partial<TendPlay> = {}): TendPlay => ({ sheet: newSheet(), tray: [], work: null, cards: '0000', free: [], ...over })
const card = (id: string) => TASK_CARD_BY_ID[id]
const tilled = (n: number) => { const s = newSheet(); const farm = s.farm.map((r) => r.split('')); let left = n; for (const row of farm) for (let i = 0; i < row.length && left; i++) if (row[i] === '.') { row[i] = '~'; left-- } return { ...s, farm: farm.map((r) => r.join('')) } }

describe('tend tasks', () => {
  it('runs one task at a time with the actions its upgrades give', () => {
    const p = startTask(play(), 'tend', 'c0')!
    expect(p.work).toEqual({ task: 'tend', from: 'c0', left: 1, energy: 0 })
    expect(startTask(p, 'fish', 'c0')).toBeNull() // finish this one first
    expect(spendActions(p, 2)).toBeNull()
    const spent = spendActions(p, 1)!
    expect(spent.work!.left).toBe(0)
    expect(spendActions(spent, 1)).toBeNull()
    expect(endTask(spent)!.work).toBeNull()
    expect(endTask(play())).toBeNull()
    expect(addActions(p, 2)!.work!.left).toBe(3)
  })
  it('an energy bar use needs an unlocked bar and a running task', () => {
    const p = startTask(play(), 'mine', 'c0')!
    expect(energyUp(p)).toBeNull() // no energy bar yet
    expect(energyUp(play())).toBeNull() // no task
  })
  it('free tasks wait in a queue, and "any" can be spent on any task', () => {
    let p = queueFree(play(), ['any', 'fish'])
    expect(startTask(p, 'mine', 'free')!.free).toEqual(['fish']) // the "any" was used
    p = startTask(p, 'fish', 'free')!
    expect(p.free).toEqual(['any']) // the exact fish task is used first
    expect(startTask(play(), 'mine', 'free')).toBeNull()
  })
  it('only planting, watering and tilling cost an action', () => {
    expect(['till', 'plant', 'water'].map((k) => tendActionCost(k as 'till'))).toEqual([1, 1, 1])
    expect(['trellis', 'animal', 'move', 'ground', 'grow'].every((k) => tendActionCost(k as 'till') === 0)).toBe(true)
  })
  it('gains go to the tray: goods, coins, a cross-out token, and a free task into the queue', () => {
    expect(applyGain(play(), { items: ['pineapple', 'pineapple'], coins: 2 })!.tray).toEqual(['pineapple', 'pineapple', 'coin', 'coin'])
    expect(applyGain(play(), { cross: 'projects' })!.tray).toEqual(['x:projects'])
    expect(applyGain(play(), { task: 'any' })!.free).toEqual(['any'])
    const either = { options: [{ task: 'tend' as const }, { items: ['orange-nest'] }] }
    expect(gainNeedsChoice(either)).toBe(true)
    expect(applyGain(play(), either, 1)!.tray).toEqual(['orange-nest'])
    expect(applyGain(play(), either, 0)!.free).toEqual(['tend'])
    expect(applyGain(play(), either, 5)).toBeNull()
  })
  it('a basic card starts its task once; a conditional card pays its bottom after the top, if the condition is met', () => {
    const basic = card('starter-tending-1')
    let p = claimTop(play(), basic, 0, 0)!
    expect(p.work!.task).toBe('tend')
    expect(topDone(p.cards, 0)).toBe(true)
    expect(claimTop(p, basic, 0, 0)).toBeNull() // once
    const farmMiner = card('s1-farm-miner') // 12+ tilled soil -> rainbow rock
    p = play()
    expect(canClaimBottom(p, farmMiner, 1)).toBe(false) // top not resolved
    p = skipTop(p, 1)!
    expect(topDone(p.cards, 1)).toBe(true)
    expect(claimBottom(p, farmMiner, 1)).toBeNull() // condition not met
    p = { ...p, sheet: tilled(12) }
    expect(canClaimBottom({ ...p, work: { task: 'mine', from: 'c1', left: 1, energy: 0 } }, farmMiner, 1)).toBe(false) // finish the task first
    p = claimBottom(p, farmMiner, 1)!
    expect(p.tray).toEqual(['rainbow-rock'])
    expect(bottomDone(p.cards, 1)).toBe(true)
    expect(bottomDone(p.cards, 0)).toBe(false)
    expect(claimBottom(p, farmMiner, 1)).toBeNull() // once
  })
})
