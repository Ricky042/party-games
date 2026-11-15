// Tend: performing tasks and claiming task cards. Pure: a `TendPlay` (what one player holds this round) in, the next one
// out, or null when the move isn't allowed. The screens send the result through setPlay (tendLogic.ts).
//
// A round: choose two task cards. Each card has a top half (do one of its tasks, or take its gain) and an optional bottom
// half (a condition on your sheets and its reward, claimed after the top is done or skipped). Tasks run one at a time; each
// gives actions (see actionsFor) and an energy bar adds one more, once per task. Goods gained wait in the tray and are spent
// at once. A free task (from a line reward, a manifest row or a card) waits in `free` until it is started.
import type { TendGain, TendTask, TendTaskCard } from '../../types/tendData'
import type { TendSheet, TendWork } from '../../types/tend'
import { conditionMet } from './tendConditions'
import { actionsFor, levelUp, sheetMetrics, useEnergy as spendEnergy } from './tendSheet'
import { reveal, type ScratchArea } from './tendScratch'

export interface TendPlay { sheet: TendSheet; tray: string[]; work: TendWork | null; cards: string; free: string[] }

const isTask = (t: unknown): t is TendTask => t === 'tend' || t === 'fish' || t === 'mine' || t === 'chop'
export const TASKS: TendTask[] = ['tend', 'fish', 'mine', 'chop']

/** What a tend action costs: planting, watering and tilling cost one; the rest of the farm work is free. */
export function tendActionCost(kind: 'till' | 'plant' | 'water' | 'trellis' | 'animal' | 'move' | 'ground' | 'grow'): number {
  return kind === 'till' || kind === 'plant' || kind === 'water' ? 1 : 0
}

// ---------------------------------------------------------------- running a task

/** Begin a task. `from` says where it came from; a free task is taken out of the queue. */
export function startTask(p: TendPlay, task: TendTask, from: TendWork['from']): TendPlay | null {
  if (p.work || !isTask(task)) return null
  let free = p.free
  if (from === 'free') {
    const at = p.free.findIndex((f) => f === task) >= 0 ? p.free.findIndex((f) => f === task) : p.free.findIndex((f) => f === 'any')
    if (at < 0) return null
    free = p.free.filter((_f, i) => i !== at)
  }
  return { ...p, free, work: { task, from, left: actionsFor(p.sheet, task, false), energy: 0 } }
}

/** Spend an energy bar use: +1 action for the current task, one per task. */
export function energyUp(p: TendPlay): TendPlay | null {
  if (!p.work || p.work.energy >= 1) return null
  const sheet = spendEnergy(p.sheet)
  return sheet ? { ...p, sheet, work: { ...p.work, left: p.work.left + 1, energy: 1 } } : null
}

/** Use `n` actions of the running task. */
export function spendActions(p: TendPlay, n: number): TendPlay | null {
  if (!p.work || p.work.left < n) return null
  return n === 0 ? p : { ...p, work: { ...p.work, left: p.work.left - n } }
}

/** Add actions to the running task (a scratch square that shows +1 action). */
export function addActions(p: TendPlay, n: number): TendPlay | null {
  return p.work ? { ...p, work: { ...p.work, left: p.work.left + n } } : null
}

/** Stop the task; any actions left are lost. */
export function endTask(p: TendPlay): TendPlay | null {
  return p.work ? { ...p, work: null } : null
}

// ---------------------------------------------------------------- digging (the scratch-off card)

export const digTask = (area: ScratchArea): TendTask => (area === 'woods' ? 'chop' : 'mine')

/**
 * Reveal a square of the woods (Chop task) or mines (Mine task): 1 action in the top rows, 2 in the bottom. The reward is
 * collected at once: goods and geodes into the tray, a level up crosses the next track box (its good into the tray), a
 * mushroom gives +1 action and a coin, '+1'/'+2' squares add actions. Null if no matching task runs, too few actions, or
 * the square can't be revealed.
 */
export function dig(p: TendPlay, area: ScratchArea, r: number, c: number): { play: TendPlay; text: string } | null {
  const task = digTask(area)
  if (!p.work || p.work.task !== task) return null
  const res = reveal(p.sheet, area, r, c)
  if (!res || p.work.left < res.cost) return null
  let sheet = res.sheet
  const tray = [...p.tray, ...res.goods]
  const bits: string[] = res.goods.length ? [`found ${res.goods.join(', ')}`] : []
  let extra = res.extraActions
  if (res.extraActions) bits.push(`+${res.extraActions} action${res.extraActions === 1 ? '' : 's'}`)
  if (res.mushroom) { extra += 1; tray.push('coin'); bits.push('mushroom: +1 action and a coin') }
  if (res.geode) { tray.push('geode'); bits.push('a geode') }
  if (res.levelUp) {
    const l = levelUp(sheet, task === 'chop' ? 'chop' : 'mine')
    if (l) { sheet = l.sheet; tray.push(l.good); bits.push(`level up (${l.good})`) } else bits.push('level up (track full)')
  }
  if (res.unlocked) bits.push(`${res.unlocked} unlocked`)
  return { play: { ...p, sheet, tray, work: { ...p.work, left: p.work.left - res.cost + extra } }, text: bits.length ? bits.join(', ') : 'nothing here' }
}

// ---------------------------------------------------------------- gains

/** Does taking this gain need a choice (one of several goods, or one of several things)? */
export const gainNeedsChoice = (g: TendGain): boolean => !!g.options?.length || (g.anyOf?.length ?? 0) > 1

/** Take a gain: goods and coins into the tray, free tasks queued, a cross-out as a token. `choice` picks among `options`/`anyOf`. */
export function applyGain(p: TendPlay, gain: TendGain, choice = 0): TendPlay | null {
  if (gain.options?.length) {
    const o = gain.options[choice]
    return o ? applyGain(p, o) : null
  }
  if (gain.anyOf && gain.anyOf.length > 1 && !gain.anyOf[choice]) return null
  const tray = [...p.tray]
  if (gain.items) tray.push(...gain.items)
  if (gain.anyOf?.length) tray.push(...gain.anyOf[Math.min(choice, gain.anyOf.length - 1)])
  if (gain.coins) tray.push(...Array<string>(gain.coins).fill('coin'))
  if (gain.cross) tray.push(`x:${gain.cross}`)
  return { ...p, tray, free: gain.task ? [...p.free, gain.task] : p.free }
}

/** Queue free tasks (a line reward, a completed manifest row). */
export const queueFree = (p: TendPlay, tasks: string[]): TendPlay => ({ ...p, free: [...p.free, ...tasks] })

// ---------------------------------------------------------------- task cards

const topKey = (pick: number) => pick * 2
const flag = (cards: string, i: number) => cards[i] === '1'
const setFlag = (cards: string, i: number) => cards.slice(0, i) + '1' + cards.slice(i + 1)

export const topDone = (cards: string, pick: number) => flag(cards, topKey(pick))
export const bottomDone = (cards: string, pick: number) => flag(cards, topKey(pick) + 1)

/**
 * Take the top half of a picked card: option `index` of its OR. A task starts (it can't while another runs); a gain is
 * taken (`choice` picks within it). Marks the top done.
 */
export function claimTop(p: TendPlay, card: TendTaskCard, pick: number, index: number, choice = 0): TendPlay | null {
  if (topDone(p.cards, pick)) return null
  const t = card.top[index]
  if (t === undefined) return null
  const next = typeof t === 'string' ? startTask(p, t, pick === 0 ? 'c0' : 'c1') : applyGain(p, t.gain, choice)
  return next ? { ...next, cards: setFlag(p.cards, topKey(pick)) } : null
}

/** Leave the top half unused (the bottom may still be claimed). */
export function skipTop(p: TendPlay, pick: number): TendPlay | null {
  return topDone(p.cards, pick) ? null : { ...p, cards: setFlag(p.cards, topKey(pick)) }
}

/** Can the bottom half be claimed: a condition and reward, top resolved, the condition met on your sheets now, no task running. */
export function canClaimBottom(p: TendPlay, card: TendTaskCard, pick: number): boolean {
  return !!card.condition && !!card.bottom && topDone(p.cards, pick) && !bottomDone(p.cards, pick) && !p.work && conditionMet(card, sheetMetrics(p.sheet))
}

/** Claim the bottom half's reward. */
export function claimBottom(p: TendPlay, card: TendTaskCard, pick: number, choice = 0): TendPlay | null {
  if (!canClaimBottom(p, card, pick) || !card.bottom) return null
  const next = applyGain(p, card.bottom, choice)
  return next ? { ...next, cards: setFlag(p.cards, topKey(pick) + 1) } : null
}
