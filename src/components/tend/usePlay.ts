// Tend's play logic (state and handlers) behind the farm sheet shells: the farm grid (tap to till, fence, plant, water, place animals) and the ledger
// of cost boxes, chop/mine/neighbor tracks and energy bars. Presentational: the sheet comes in and every change goes
// out through onSheet, built with the engine in src/utils/tend/. Goods gained (a harvest, a track box, a finished
// line) wait in a tray until they are spent, so "a gained good is spent at once" stays true.
import { useMemo, useState } from 'react'
import {
  FARM_AREAS, GROUNDSKEEPING, TEND_DICE,
} from '../../data/tend/sheets'
import type { TendCostArea, TendDieKind, TendLineReward } from '../../types/tendData'
import type { TendSheet } from '../../types/tend'
import { dig, energyUp, tendActionCost, type TendPlay } from '../../utils/tend/tendTask'
import { areaMarks, spendOn, unlockCount } from '../../utils/tend/tendAreas'
import {
  animalProblem, grow, groundskeeping, moveAnimal, placeAnimal, placeTrellis, plant, plantingProblem, squareAt, till, water,
  emptySquares, type AnimalKind, type CropKind,
} from '../../utils/tend/tendFarm'
import { coveredSquares, dieAtSquare, moveSpots, sizeOf, spotCovering, spotsFor, type Placing, type Spot } from '../../utils/tend/tendFarmView'
import { claimRowTasks, placeGood } from '../../utils/tend/tendSheet'
import type { Cell } from '../../utils/tend/tendShapes'
import { type CargoPlace } from './CargoView'
import { } from '../../utils/tend/tendRound'
import { energyBarsOwned, giftNeighbor, levelUp, useEnergy as spendEnergy } from '../../utils/tend/tendSheet'
import { goodName } from './Goods'
import { payment } from '../../utils/tend/tendCross'
import { catchFish, resolveGeode, setFishTarget } from '../../utils/tend/tendFishing'
import type { FarmSheetProps } from './FarmSheet'
import { tendCue } from './sound'

/** The harvest chime a little after the move's own sound (a second cue, never part of the first). */
function harvestAfter(n: number) {
  if (n > 0) window.setTimeout(() => tendCue(n > 1 ? 'harvestBig' : 'harvest'), 160)
}

export type Mode =
  | { k: 'none' }
  | { k: 'till'; budget: number }
  | { k: 'ground'; good: string; kind: 'till' | 'fence'; budget: number }
  | { k: 'place'; kind: Placing }
  | { k: 'water' }
  | { k: 'move'; from?: string }

export type Snapshot = TendPlay
export type PlayChange = Partial<TendPlay>
export interface Note { text: string; bad: boolean }
export const UNLOCK_NAME: Record<string, string> = {
  trellis: 'Trellis', 'animal-s': 'Small animal', 'animal-m': 'Medium animal', 'animal-l': 'Large animal', 'tools-tend': 'Upgraded tools',
  'tools-chop': 'Upgraded hatchet', 'tools-mine': 'Upgraded pick axe', 'rod-1': 'Upgraded rod', 'rod-2': 'Upgraded rod 2', 'lure-a': 'Lure', 'lure-b': 'Lure',
  river: 'The river', 'energy-1': 'Energy bar', 'energy-2': 'Energy bar', 'energy-3': 'Energy bar',
}

/** `onStart`: a shell that travels (the Valley Road stage) takes a started task here instead of opening the dig or fishing overlay. */
export function usePlay({ sheet, tray, work, cards, free, onPlay, disabled, neighbors }: FarmSheetProps, opts: { onStart?: (next: TendPlay) => void } = {}) {
  const [showTasks, setShowTasks] = useState(false)
  const [showDig, setShowDig] = useState(false)
  // Edit: a local correction mode (never saved). Off, a box needs its good in hand and farm work needs a running Tend task.
  const [edit, setEdit] = useState(false)
  const [showFish, setShowFish] = useState<'fish' | 'geode' | null>(null)
  const [showNeighbors, setShowNeighbors] = useState(false)
  const [view, setView] = useState<'field' | 'ledger' | 'cargo'>('field')
  const [place, setPlace] = useState<CargoPlace | null>(null)
  const [picker, setPicker] = useState(false)
  const [note, setNote] = useState<Note | null>(null)
  const [mode, setMode] = useState<Mode>({ k: 'none' })
  const [picked, setPicked] = useState<Spot[]>([])
  const [history, setHistory] = useState<Snapshot[]>([])
  const [menu, setMenu] = useState<number | null>(null)

  const say = (text: string, bad = false) => { setNote({ text, bad }); if (bad) tendCue('nope') }

  function giveCard(side: 'left' | 'right') {
    const goods = neighbors?.onGift(side)
    if (!goods) return say('That card can’t be given right now.', true)
    // the track and the card changed in the room, so earlier steps can't be undone any more
    setHistory([])
    tendCue('gift')
    say(`Given to your ${side} neighbor: gained ${goods.map(goodName).join(', ') || 'nothing'}.`)
    setShowNeighbors(false)
  }

  const cur: TendPlay = { sheet, tray, work, cards, free }
  /** Every change goes through here: remember how things were, send what changed. */
  function send(next: TendPlay, text?: string) {
    setHistory((h) => [...h.slice(-40), cur])
    onPlay({ sheet: next.sheet, tray: next.tray, work: next.work, cards: next.cards, free: next.free })
    setPicked([])
    if (text !== undefined) say(text)
    else setNote(null)
  }
  function commit(next: TendSheet, nextTray: string[], text?: string, extra: Partial<TendPlay> = {}) {
    send({ ...cur, ...extra, sheet: next, tray: nextTray }, text)
  }
  /** Planting and watering use up one action of a running Tend task (no task running: refused unless Edit is on). */
  function charge(kind: Parameters<typeof tendActionCost>[0]): { ok: boolean; extra: Partial<TendPlay> } {
    const cost = tendActionCost(kind)
    if (!cost) return { ok: true, extra: {} }
    if (!work || work.task !== 'tend') {
      if (edit) return { ok: true, extra: {} }
      say('Start a Tend task first (Tasks). Edit lets you correct the sheet without one.', true)
      return { ok: false, extra: {} }
    }
    if (work.left < cost) { say('No Tend actions left. Use an energy bar, or finish the task.', true); return { ok: false, extra: {} } }
    return { ok: true, extra: { work: { ...work, left: work.left - cost } } }
  }
  function undo() {
    const last = history[history.length - 1]
    if (!last) return
    setHistory(history.slice(0, -1))
    onPlay({ sheet: last.sheet, tray: last.tray, work: last.work, cards: last.cards, free: last.free })
    setPicked([])
    tendCue('undo')
    say('Undone.')
  }

  /** What a finished line gives: goods into the tray, the rest said aloud. */
  function takeReward(reward: TendLineReward | undefined, base: string[]): { tray: string[]; text: string; free: string[] } {
    if (!reward) return { tray: base, text: '', free }
    const nextFree = reward.tasks ? [...free, reward.tasks === 'any' || reward.tasks.length > 1 ? 'any' : reward.tasks[0]] : free
    const out = [...base]
    const bits: string[] = []
    if (reward.unlock) bits.push(`${UNLOCK_NAME[reward.unlock] ?? reward.unlock} unlocked`)
    if (reward.goods) { out.push(...reward.goods); bits.push(`Gained ${reward.goods.map(goodName).join(', ')}`) }
    if (reward.coins) { out.push(...Array<string>(reward.coins).fill('coin')); bits.push(`Gained ${reward.coins} coins`) }
    if (reward.tasks) bits.push(`Free task: ${reward.tasks === 'any' ? 'any one' : reward.tasks.join(' or ')}`)
    if (reward.medal) { out.push(reward.medal); bits.push(`Gained ${goodName(reward.medal)}`) }
    if (reward.wild) { out.push('wild'); bits.push('Gained any one good') }
    if (reward.doubleBadge) bits.push('Double one badge (cargo sheet)')
    return { tray: out, text: bits.join('. ') + '.', free: nextFree }
  }

  function crossBox(area: TendCostArea, line: number) {
    if (disabled) return
    const marks = areaMarks(sheet, area)
    let start = 0
    for (let i = 0; i < line; i++) start += area.lines[i].slots.length
    const slots = area.lines[line].slots
    const open = slots.map((_g, i) => i).filter((i) => marks[start + i] === '0')
    if (!open.length) return say('That line is already crossed out.', true)
    // what pays: the good, a wild, or a cross token; Edit lets the pencil cross the next box with nothing in hand
    let use = -1
    let pay: ReturnType<typeof payment> = null
    for (const i of open) { pay = payment(tray, area, slots[i]); if (pay) { use = i; break } }
    if (use < 0) {
      if (!edit) return say(`You need ${goodName(slots[open[0]])} in hand to cross that box. Turn on Edit (Tasks) to correct your sheet.`, true)
      use = open[0]
    }
    const good = slots[use]
    const res = spendOn(sheet, area.id, line, good) ?? (pay?.kind === 'wild' ? spendOn(sheet, area.id, line, 'wild') : null)
    if (!res) return say(area.exclusive ? 'Only one of these can be chosen.' : 'That box can’t be crossed out.', true)
    const base = pay ? tray.filter((_g, i) => i !== pay!.index) : tray
    const r = takeReward(res.reward, base)
    if (res.reward) { tendCue('lineDone'); if (res.reward.unlock) window.setTimeout(() => tendCue('unlock'), 200) }
    commit(res.sheet, r.tray, r.text || `Crossed out ${goodName(good)}.`, { free: r.free })
  }

  function placeInCargo(cells: Cell[]) {
    if (!place || disabled) return
    const next = placeGood(sheet, place.itemId, cells)
    if (!next) return say('That doesn’t fit.', true)
    const claimed = claimRowTasks(next)
    const nextTray = place.from >= 0 && tray[place.from] === place.itemId ? tray.filter((_g, i) => i !== place.from) : tray
    setPlace(null)
    tendCue('place')
    commit(claimed.sheet, nextTray, claimed.tasks.length ? `Placed. Row complete: free ${claimed.tasks.join(' + ')} task.` : 'Placed in the manifest.', claimed.tasks.length ? { free: [...free, ...claimed.tasks] } : {})
  }

  function tapTrack(which: 'chop' | 'mine') {
    if (disabled) return
    const r = levelUp(sheet, which)
    if (!r) return
    const geode = r.good === 'geode'
    tendCue(geode ? 'geode' : 'levelUp')
    commit(r.sheet, [...tray, r.good], geode ? 'Geode: roll the Geode card’s dice for your prize.' : `Level ${r.sheet[which]}: gained ${goodName(r.good)}.`)
  }
  function tapNeighbor(side: 'left' | 'right') {
    if (disabled) return
    const r = giftNeighbor(sheet, side, 1)
    if (!r.goods.length) return
    tendCue('gain')
    commit(r.sheet, [...tray, ...r.goods], `Neighbor box crossed: gained ${r.goods.map(goodName).join(', ')}.`)
  }
  function tapEnergy() {
    if (disabled) return
    if (work) {
      if (work.energy >= 1) return say('Only one energy bar use per task.', true)
      const e = energyUp(cur)
      if (e) tendCue('energy')
      return e ? send(e, '+1 action for this task.') : say('No energy bar use left.', true)
    }
    const next = spendEnergy(sheet)
    if (!next) return say('No energy bar use left.', true)
    tendCue('energy')
    commit(next, tray, 'Energy used. Start a task to add its action.')
  }

  // ---------------------------------------------------------------- the field
  const placed = (kinds: string[]) => Object.values(sheet.dice).filter((d) => kinds.includes(d.k)).length
  const trellisLeft = unlockCount(sheet, 'trellis') - Object.keys(sheet.trellis).length
  const animalLeft = (k: AnimalKind) => unlockCount(sheet, k) - placed([k])
  const empties = useMemo(() => emptySquares(sheet).length, [sheet])

  const placing = mode.k === 'place' ? mode.kind : null
  const spots = useMemo(() => {
    if (placing) return spotsFor(sheet, placing)
    if (mode.k === 'move' && mode.from) return moveSpots(sheet, mode.from)
    return [] as Spot[]
  }, [sheet, placing, mode])
  const highlight = useMemo(() => {
    if (placing) return coveredSquares(spots, sizeOf(placing))
    if (mode.k === 'move' && mode.from) {
      const d = sheet.dice[mode.from]
      return coveredSquares(spots, d ? TEND_DICE[d.k as TendDieKind].size : 2)
    }
    return new Set<string>()
  }, [placing, spots, mode, sheet])

  const need = mode.k === 'till' ? mode.budget : mode.k === 'ground' ? mode.budget : 0

  function tapSquare(r: number, c: number) {
    if (disabled) return
    if (mode.k === 'till' || mode.k === 'ground') {
      const key = `${r},${c}`
      if (picked.some((p) => p.join(',') === key)) { tendCue('unselect'); return setPicked(picked.filter((p) => p.join(',') !== key)) }
      if (squareAt(sheet, r, c) !== '.') return say('Only an empty square can be marked.', true)
      if (picked.length >= need) return say(`That is all ${need}. Tap Apply, or tap a marked square to take it back.`, true)
      tendCue('select')
      return setPicked([...picked, [r, c]])
    }
    if (mode.k === 'place') {
      const kind = mode.kind
      const spot = spotCovering(spots, sizeOf(kind), r, c)
      if (!spot) {
        const why = kind === 'trellis' ? 'a trellis needs an open 2×2' : kind.startsWith('crop') ? plantingProblem(sheet, kind as CropKind, r, c) : animalProblem(sheet, kind as AnimalKind, r, c)
        return say(`Can’t go there: ${why ?? 'no room'}.`, true)
      }
      const next = kind === 'trellis' ? placeTrellis(sheet, spot[0], spot[1]) : kind.startsWith('crop') ? plant(sheet, kind as CropKind, spot[0], spot[1]) : placeAnimal(sheet, kind as AnimalKind, spot[0], spot[1])
      if (!next) return say('Can’t go there.', true)
      const ch = charge(kind.startsWith('crop') ? 'plant' : kind === 'trellis' ? 'trellis' : 'animal')
      if (!ch.ok) return
      tendCue(kind === 'trellis' ? 'trellis' : kind.startsWith('crop') ? 'plant' : 'animal')
      return commit(next, tray, kind === 'trellis' ? 'Trellis drawn.' : kind.startsWith('crop') ? 'Planted.' : 'Animal placed.', ch.extra)
    }
    if (mode.k === 'water') {
      const res = water(sheet, r, c)
      if (!res) return say('Tap a crop to water it.', true)
      const ch = charge('water')
      if (!ch.ok) return
      tendCue('water')
      harvestAfter(res.goods.length)
      return commit(res.sheet, [...tray, ...res.goods], res.goods.length ? `Watered: gained ${res.goods.map(goodName).join(', ')}.` : 'Watered.', ch.extra)
    }
    if (mode.k === 'move') {
      if (!mode.from) {
        const hit = dieAtSquare(sheet, r, c)
        if (!hit || !TEND_DICE[hit.die.k as TendDieKind].animal) return say('Tap an animal to move.', true)
        return setMode({ k: 'move', from: hit.key })
      }
      const size = TEND_DICE[sheet.dice[mode.from].k as TendDieKind].size
      const spot = spotCovering(spots, size, r, c)
      if (!spot) return say('That block isn’t fenced and open.', true)
      const next = moveAnimal(sheet, mode.from, spot[0], spot[1])
      if (!next) return say('Can’t move there.', true)
      setMode({ k: 'move' })
      tendCue('move')
      return commit(next, tray, 'Animal moved.')
    }
  }

  function apply() {
    if (mode.k === 'till') {
      const next = till(sheet, picked, mode.budget)
      if (!next) return say(`Mark exactly ${mode.budget} empty squares.`, true)
      const ch = charge('till')
      if (!ch.ok) return
      setMode({ k: 'none' })
      tendCue('till')
      return commit(next, tray, 'Tilled.', ch.extra)
    }
    if (mode.k === 'ground') {
      const next = groundskeeping(sheet, mode.good, mode.kind, picked)
      if (!next) return say('That doesn’t work there.', true)
      const at = tray.indexOf(mode.good)
      setMode({ k: 'none' })
      tendCue(mode.kind === 'till' ? 'till' : 'fence')
      return commit(next, at >= 0 ? tray.filter((_g, i) => i !== at) : tray, mode.kind === 'till' ? 'Soil marked.' : 'Fence drawn.')
    }
  }

  function doGrow() {
    if (disabled) return
    const res = grow(sheet)
    tendCue('grow')
    harvestAfter(res.goods.length)
    commit(res.sheet, [...tray, ...res.goods], res.goods.length ? `Growth: gained ${res.goods.map(goodName).join(', ')}.` : 'Growth: nothing ready yet.')
  }

  function pickTool(m: Mode) {
    setPicked([])
    setNote(null)
    setMode(m.k === mode.k && JSON.stringify(m) === JSON.stringify(mode) ? { k: 'none' } : m)
  }
  const isMode = (m: Mode) => JSON.stringify(m) === JSON.stringify(mode)

  function doStart(next: TendPlay | null, text: string) {
    if (!next) return say('Finish the task you are doing first.', true)
    tendCue('taskStart')
    send(next, text)
    setShowTasks(false)
    if (opts.onStart) return opts.onStart(next)
    if (next.work && (next.work.task === 'chop' || next.work.task === 'mine')) setShowDig(true)
    if (next.work?.task === 'fish') setShowFish('fish')
  }
  const digArea = (work?.task === 'mine' ? 'mines' : 'woods') as 'mines' | 'woods'
  const digOpen = showDig && !!work && (work.task === 'chop' || work.task === 'mine')
  const geodes = tray.filter((g) => g === 'geode').length
  const fishOpen = showFish === 'geode' || (showFish === 'fish' && work?.task === 'fish')
  const goodsText = (g: string | null) => (g ? goodName(g) : 'nothing')
  function fishTarget(loc: Parameters<typeof setFishTarget>[1], b: Parameters<typeof setFishTarget>[2], w: Parameters<typeof setFishTarget>[3], r: number, c: number) {
    const next = setFishTarget(cur, loc, b, w, r, c)
    if (!next) return say('That roll can’t be used here.', true)
    send(next, 'Rolled. Tap a square to catch what is there.')
  }
  function fishCatch(r: number, c: number) {
    const res = catchFish(cur, r, c)
    if (!res) return say('Nothing to catch there (or no fishing actions left).', true)
    send(res.play, `Caught: ${goodName(res.good)}.`)
  }
  function geodeOpen(b: Parameters<typeof setFishTarget>[2], w: Parameters<typeof setFishTarget>[3], r: number, c: number) {
    const res = resolveGeode(cur, b, w, r, c)
    if (!res) return say('That geode can’t be opened there.', true)
    tendCue('findRare')
    send(res.play, `Geode: ${goodsText(res.good)}.`)
  }
  function tapDig(r: number, c: number) {
    if (disabled) return
    const res = dig(cur, digArea, r, c)
    if (!res) return say('That square can’t be dug now.', true)
    send(res.play, `Dug: ${res.text}.`)
  }
  function doClaim(next: TendPlay | null, text: string) {
    if (!next) return say('That can’t be claimed right now.', true)
    tendCue('claim')
    send(next, text)
  }

  const hint = (() => {
    if (disabled) return 'This round is finished. Your sheet is saved.'
    switch (mode.k) {
      case 'till': return `Tap ${mode.budget} empty squares to till (${picked.length}/${mode.budget}).`
      case 'ground': return `${mode.kind === 'till' ? 'Till' : 'Fence'}: tap up to ${mode.budget} empty squares (${picked.length}/${mode.budget}).`
      case 'place': return mode.kind === 'trellis' ? 'Tap an open 2×2 for the trellis.' : mode.kind.startsWith('crop') ? 'Tap a tilled block to plant. Dotted squares fit.' : 'Tap a fenced block for the animal. Dotted squares fit.'
      case 'water': return 'Tap a crop. It and the crops touching it grow one.'
      case 'move': return mode.from ? 'Tap a fenced block to move it to.' : 'Tap an animal to move.'
      default: return 'Pick a tool below, or open the Ledger to cross out boxes.'
    }
  })()

  // ---------------------------------------------------------------- tray menu
  const menuGood = menu !== null ? tray[menu] : null
  const groundRow = menuGood ? GROUNDSKEEPING.find((g) => g.goods.includes(menuGood)) : undefined
  function closeMenu() { setMenu(null) }
  function dropAt(i: number, adds: string[] = []) { if (adds.includes('coin')) tendCue('sell'); const t = tray.filter((_g, k) => k !== i); commit(sheet, [...t, ...adds]); closeMenu() }

  const farmAreas = FARM_AREAS
  const group = (ids: string[]) => farmAreas.filter((a) => ids.some((p) => a.id === p || a.id.startsWith(p)))
  const energyBars = energyBarsOwned(sheet)
  return { showTasks, setShowTasks, showDig, setShowDig, edit, setEdit, showFish, setShowFish, showNeighbors, setShowNeighbors, view, setView, place, setPlace, picker, setPicker, note, setNote, mode, setMode, picked, setPicked, history, setHistory, menu, setMenu, say, giveCard, send, commit, charge, undo, takeReward, crossBox, placeInCargo, tapTrack, tapNeighbor, tapEnergy, placed, trellisLeft, animalLeft, empties, placing, spots, highlight, need, tapSquare, apply, doGrow, pickTool, isMode, doStart, digArea, digOpen, geodes, fishOpen, goodsText, fishTarget, fishCatch, geodeOpen, tapDig, doClaim, hint, menuGood, groundRow, closeMenu, dropAt, farmAreas, group, energyBars, cur }
}
