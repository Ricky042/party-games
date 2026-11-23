import { describe, expect, it } from 'vitest'
import { TASK_CARD_BY_ID } from './tendRound'
import { newSheet } from './tendSheet'
import { generateScratchCard, SCRATCH_MIX, SCRATCH_UPS, withScratchSeed } from './tendScratch'
import {
  addActions, applyGain, bottomDone, canClaimBottom, claimBottom, claimTop, endTask, energyUp, gainNeedsChoice, queueFree, skipTop, spendActions,
  dig, startTask, tendActionCost, topDone, type TendPlay,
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

describe('digging', () => {
  const sheet = withScratchSeed(newSheet(), 11)
  const card = generateScratchCard(11)
  const find = (area: 'woods' | 'mines', ch: string, rows: [number, number]) => {
    for (let r = rows[0]; r < rows[1]; r++) { const c = card[area][r].indexOf(ch); if (c >= 0) return [r, c] as const }
    return null
  }
  const chop = (left = 5) => play({ sheet, work: { task: 'chop', from: 'c0', left, energy: 0 } })

  it('needs the matching running task', () => {
    expect(dig(play({ sheet }), 'woods', 0, 0)).toBeNull()
    expect(dig(play({ sheet, work: { task: 'mine', from: 'c0', left: 5, energy: 0 } }), 'woods', 0, 0)).toBeNull()
  })
  it('top row costs 1, bottom costs 2, and needs the actions', () => {
    const top = dig(chop(), 'woods', 0, 0)!
    expect(top.play.work!.left).toBeLessThanOrEqual(5 - 1 + 2 + 1)
    expect(dig(chop(0), 'woods', 0, 0)).toBeNull()
    // a bottom-row square can't be reached from the top, so reveal a column down (cost check on a prepared sheet)
    const deep = { ...sheet, scratch: { ...sheet.scratch, woods: '1'.repeat(28) + '0'.repeat(28) } }
    const r = dig(play({ sheet: deep, work: { task: 'chop', from: 'c0', left: 1, energy: 0 } }), 'woods', 4, 0)
    expect(r).toBeNull() // 2 actions needed, 1 left
  })
  it('collects goods, geodes and the level-up arrow on top of the find', () => {
    const w = find('woods', 'w', [0, 1])
    if (w) { const r = dig(chop(), 'woods', w[0], w[1])!; expect(r.play.tray).toContain('wood'); expect(r.play.work!.left).toBe(4) }
    const W = find('woods', 'W', [0, 1])
    if (W) { const r = dig(chop(), 'woods', W[0], W[1])!; expect(r.play.tray).toContain('wood'); expect(r.play.sheet.chop).toBe(1) }
  })
  it('a revealed square cannot be revealed again', () => {
    const a = dig(chop(), 'woods', 0, 0)!
    expect(dig(a.play, 'woods', 0, 0)).toBeNull()
  })
})

describe('the scratch cards: the same finds every time, the route and the level-up arrows', () => {
  const tally = (rows: string[]) => {
    const t: Record<string, number> = {}
    for (const ch of rows.join('')) t[ch.toLowerCase()] = (t[ch.toLowerCase()] ?? 0) + 1
    return t
  }
  const half = (rows: string[], top: boolean) => rows.slice(top ? 0 : 4, top ? 4 : 8)
  it('deal every card of an area the same count of each find in each half, in new places, with 11 level-up arrows in the top half and 13 in the bottom', () => {
    const cards = Array.from({ length: 200 }, (_v, i) => generateScratchCard(i + 1))
    expect(new Set(cards.map((c) => c.woods.join(''))).size).toBeGreaterThan(150)
    for (const area of ['woods', 'mines'] as const) for (const top of [true, false]) {
      const mix = SCRATCH_MIX[area][top ? 'top' : 'bottom']
      expect(Object.values(mix).reduce((a, b) => a + b, 0)).toBe(28)
      for (const c of cards) {
        expect(tally(half(c[area], top))).toEqual(mix)
        expect([...half(c[area], top).join('')].filter((ch) => ch !== ch.toLowerCase())).toHaveLength(SCRATCH_UPS[top ? 'top' : 'bottom'])
      }
    }
  })
  it('put three +1 in the top half of the route, two +2 in its bottom half, no level-up arrow on it, and every extra action on it', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const card = generateScratchCard(seed)
      for (const [rows, path] of [[card.woods, card.woodsPath], [card.mines, card.minesPath]] as const) {
        expect(path.every(([, c]) => c >= 2 && c <= 4)).toBe(true)
        expect(path.length).toBeGreaterThanOrEqual(10) // at least two sideways jogs: never straight down one column
        expect(new Set(path.map(([, c]) => c)).size).toBeGreaterThanOrEqual(2)
        const route = new Set(path.map(([r, c]) => `${r},${c}`))
        const onRoute = path.map(([r, c]) => rows[r][c])
        expect(onRoute.filter((ch, i) => ch === '1' && path[i][0] < 4)).toHaveLength(3)
        expect(onRoute.filter((ch, i) => ch === '2' && path[i][0] >= 4)).toHaveLength(2)
        expect(onRoute.every((ch) => ch === ch.toLowerCase())).toBe(true)
        rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '1' || ch === '2') expect(route.has(`${r},${c}`)).toBe(true) }))
      }
    }
  })
})
