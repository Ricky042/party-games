// Tend's farm sheet, "the farm ledger": the farm grid (tap to till, fence, plant, water, place animals) and the ledger
// of cost boxes, chop/mine/neighbor tracks and energy bars. Presentational: the sheet comes in and every change goes
// out through onSheet, built with the engine in src/utils/tend/. Goods gained (a harvest, a track box, a finished
// line) wait in a tray until they are spent, so "a gained good is spent at once" stays true.
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import {
  CARGO_AREAS, CHOP_TRACK, FARM_AREAS, FARM_COLS, FARM_LAYOUT, FARM_ROWS, GROUNDSKEEPING, LEFT_NEIGHBOR_TRACK, MINE_TRACK, RIGHT_NEIGHBOR_TRACK, TEND_DICE,
} from '../../data/tend/sheets'
import type { TendCostArea, TendDieKind, TendLineReward } from '../../types/tendData'
import type { TendSheet, TendWork } from '../../types/tend'
import type { TendGain, TendTask } from '../../types/tendData'
import { canClaimBottom, claimBottom, claimTop, dig, endTask, energyUp, gainNeedsChoice, skipTop, startTask, tendActionCost, topDone, bottomDone, type TendPlay } from '../../utils/tend/tendTask'
import { areaMarks, lineFilled, spendOn, unlockCount } from '../../utils/tend/tendAreas'
import {
  animalProblem, grow, groundskeeping, moveAnimal, onBoard, placeAnimal, placeTrellis, plant, plantingProblem, squareAt, till, water,
  emptySquares, type AnimalKind, type CropKind,
} from '../../utils/tend/tendFarm'
import { coveredSquares, dieAtSquare, moveSpots, sizeOf, spotCovering, spotsFor, type Placing, type Spot } from '../../utils/tend/tendFarmView'
import { TEND_ITEMS, TEND_ITEM_BY_ID } from '../../data/tend/items'
import { claimRowTasks, placeGood } from '../../utils/tend/tendSheet'
import type { Cell } from '../../utils/tend/tendShapes'
import { CargoView, type CargoPlace } from './CargoView'
import { TaskCard } from './TaskCards'
import { TASK_CARD_BY_ID } from '../../utils/tend/tendRound'
import { actionsFor, fishingRod, energyBarsOwned, energyUsesLeft, giftNeighbor, levelUp, sellValue, useEnergy as spendEnergy } from '../../utils/tend/tendSheet'
import { GoodChip, goodName } from './Goods'
import { NeighborCardView } from './NeighborCards'
import { Dig } from './Dig'
import { Fish } from './Fish'
import { payment } from '../../utils/tend/tendCross'
import { catchFish, fishUnlocked, resolveGeode, setFishTarget } from '../../utils/tend/tendFishing'
import { HAND_VARIATION, TEND, TEND_FONT } from './theme'

type Mode =
  | { k: 'none' }
  | { k: 'till'; budget: number }
  | { k: 'ground'; good: string; kind: 'till' | 'fence'; budget: number }
  | { k: 'place'; kind: Placing }
  | { k: 'water' }
  | { k: 'move'; from?: string }

type Snapshot = TendPlay
export type PlayChange = Partial<TendPlay>
interface Note { text: string; bad: boolean }

/** Giving neighbor cards away: the cards beside the two tracks, and the move (it returns the goods the crossed boxes gave). */
export interface FarmNeighbors { hand: string[]; onGift: (side: 'left' | 'right') => string[] | null }

export interface FarmSheetProps {
  sheet: TendSheet
  /** Goods in hand, the task being performed, which card halves are claimed and the free tasks waiting (all saved with the player). */
  tray: string[]
  work: TendWork | null
  cards: string
  free: string[]
  /** Any change, sent together as one update. */
  onPlay: (change: PlayChange) => void
  /** Frozen: the round is finished, or this is a spectator. */
  disabled?: boolean
  /** The two task cards chosen this round (ids). */
  picks?: string[]
  neighbors?: FarmNeighbors
}

const UNLOCK_NAME: Record<string, string> = {
  trellis: 'Trellis', 'animal-s': 'Small animal', 'animal-m': 'Medium animal', 'animal-l': 'Large animal', 'tools-tend': 'Upgraded tools',
  'tools-chop': 'Upgraded hatchet', 'tools-mine': 'Upgraded pick axe', 'rod-1': 'Upgraded rod', 'rod-2': 'Upgraded rod 2', 'lure-a': 'Lure', 'lure-b': 'Lure',
  river: 'The river', 'energy-1': 'Energy bar', 'energy-2': 'Energy bar', 'energy-3': 'Energy bar',
}

function rewardLabel(r: TendLineReward): string {
  if (r.unlock) return UNLOCK_NAME[r.unlock] ?? r.unlock
  if (r.goods) return r.goods.map(goodName).join(' + ')
  if (r.coins) return `${r.coins} coins`
  if (r.tasks) return r.tasks === 'any' ? 'Any free task' : `Free ${r.tasks.join(' / ')}`
  if (r.medal) return goodName(r.medal)
  if (r.wild) return 'Any good'
  if (r.doubleBadge) return 'Double a medal'
  return ''
}

const TASK_NAME: Record<TendTask, string> = { tend: 'Tend', fish: 'Fish', mine: 'Mine', chop: 'Chop' }
const TASK_LIST: TendTask[] = ['tend', 'fish', 'mine', 'chop']

/** A gain in words, for a button. */
function gainLabel(g: TendGain): string {
  const bits: string[] = []
  if (g.items) bits.push(g.items.map(goodName).join(' + '))
  if (g.anyOf?.length === 1) bits.push(g.anyOf[0].map(goodName).join(' + '))
  if (g.coins) bits.push(`${g.coins} coins`)
  if (g.task) bits.push(g.task === 'any' ? 'any free task' : `a free ${TASK_NAME[g.task]} task`)
  if (g.cross) bits.push('a cross-out')
  return bits.join(' + ') || 'it'
}
/** The ways to take a gain that needs a choice, in words (one per choice, in order). */
const choicesOf = (g: TendGain): string[] => (g.options ? g.options.map(gainLabel) : (g.anyOf ?? []).map((set) => set.map(goodName).join(' + ')))

const label: CSSProperties = { fontSize: 11, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase' }

function Btn({ children, on, disabled, onClick, style, aria }: { children: ReactNode; on?: boolean; disabled?: boolean; onClick: () => void; style?: CSSProperties; aria?: string }) {
  return (
    <button type="button" aria-label={aria} disabled={disabled} onClick={onClick} style={{
      appearance: 'none', flex: 'none', minHeight: 44, minWidth: 44, padding: '0 12px', borderRadius: 10, cursor: disabled ? 'default' : 'pointer',
      fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
      background: on ? TEND.mint : TEND.fieldRaised, color: on ? TEND.field : TEND.paperText, opacity: disabled ? 0.4 : 1,
      border: `1.5px solid ${on ? TEND.mint : TEND.fieldEdge}`, ...style,
    }}>{children}</button>
  )
}

// ================================================================= the farm grid

function FarmGrid({ sheet, picked, highlight, selectedDie, onTap }: {
  sheet: TendSheet; picked: Spot[]; highlight: Set<string>; selectedDie?: string; onTap: (r: number, c: number) => void
}) {
  const cells: ReactNode[] = []
  for (let r = 0; r < FARM_ROWS; r++) {
    for (let c = 0; c < FARM_COLS; c++) {
      if (FARM_LAYOUT[r][c] !== '#') continue
      const ch = squareAt(sheet, r, c)
      const fill = ch === '~' ? 'url(#tend-soil)' : ch === '=' ? '#7A5A34' : TEND.paper
      cells.push(<rect key={`${r}_${c}`} x={c} y={r} width={1} height={1} fill={fill} stroke={TEND.paperRule} strokeWidth={0.04} />)
      if (ch === '=') cells.push(<path key={`f${r}_${c}`} d={`M${c + 0.18} ${r + 0.2}V${r + 0.8}M${c + 0.5} ${r + 0.2}V${r + 0.8}M${c + 0.82} ${r + 0.2}V${r + 0.8}M${c + 0.1} ${r + 0.38}H${c + 0.9}M${c + 0.1} ${r + 0.64}H${c + 0.9}`} stroke="#D9BE8A" strokeWidth={0.07} strokeLinecap="round" fill="none" />)
    }
  }
  return (
    <svg viewBox={`-0.12 -0.12 ${FARM_COLS + 0.24} ${FARM_ROWS + 0.24}`} preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'manipulation' }} role="img" aria-label="Your farm">
      <defs>
        <pattern id="tend-soil" width="0.34" height="0.34" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
          <rect width="0.34" height="0.34" fill="#E3D2A4" />
          <rect width="0.34" height="0.1" fill={TEND.soil} opacity="0.75" />
        </pattern>
        <pattern id="tend-lattice" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
          <path d="M0 0L0.5 0.5M0.5 0L0 0.5" stroke={TEND.leaf} strokeWidth="0.06" />
        </pattern>
      </defs>
      {cells}
      {Object.keys(sheet.trellis).map((k) => {
        const [r, c] = k.split('_').map(Number)
        return <rect key={`t${k}`} x={c + 0.04} y={r + 0.04} width={1.92} height={1.92} rx={0.12} fill="url(#tend-lattice)" stroke={TEND.leaf} strokeWidth={0.07} />
      })}
      {Object.entries(sheet.dice).map(([k, die]) => {
        const def = TEND_DICE[die.k as TendDieKind]
        const [r, c] = k.split('_').map(Number)
        const s = def.size
        const face = def.faces[die.v]?.label ?? '1'
        const mark = die.k === 'crop-t' ? 'B' : die.k.endsWith('-s') ? 'S' : die.k.endsWith('-m') ? 'M' : 'L'
        return (
          <g key={`d${k}`}>
            <rect x={c + 0.1} y={r + 0.1} width={s - 0.2} height={s - 0.2} rx={0.2} fill={def.animal ? '#B5532E' : '#FFFDF2'}
              stroke={selectedDie === k ? TEND.you : def.animal ? '#7C3416' : TEND.leaf} strokeWidth={selectedDie === k ? 0.14 : 0.08} />
            <text x={c + s / 2} y={r + s / 2} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(1.1, s * 0.5)} fontWeight={800}
              fill={def.animal ? '#FFF3E6' : TEND.ink} style={{ fontFamily: TEND_FONT.hand, fontVariationSettings: HAND_VARIATION }}>{face}</text>
            <text x={c + 0.2} y={r + 0.34} fontSize={0.3} fontWeight={800} fill={def.animal ? '#FFD9BF' : TEND.leaf} style={{ fontFamily: TEND_FONT.ui }}>{mark}</text>
          </g>
        )
      })}
      {[...highlight].map((key) => {
        const [r, c] = key.split(',').map(Number)
        return <rect key={`h${key}`} x={c + 0.06} y={r + 0.06} width={0.88} height={0.88} rx={0.1} fill="rgba(46,166,120,.16)" stroke="#1F8F6B" strokeWidth={0.05} strokeDasharray="0.14 0.1" pointerEvents="none" />
      })}
      {picked.map(([r, c]) => <rect key={`p${r}_${c}`} x={c + 0.05} y={r + 0.05} width={0.9} height={0.9} rx={0.12} fill="rgba(97,215,178,.45)" stroke="#16795B" strokeWidth={0.1} pointerEvents="none" />)}
      {Array.from({ length: FARM_ROWS * FARM_COLS }, (_, i) => {
        const r = Math.floor(i / FARM_COLS), c = i % FARM_COLS
        return onBoard(r, c) ? <rect key={`x${i}`} x={c} y={r} width={1} height={1} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onTap(r, c)} /> : null
      })}
    </svg>
  )
}

// ================================================================= the ledger

function Slot({ good, crossed, onClick }: { good: string; crossed: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={`${crossed ? 'Crossed out' : 'Cross out'} ${goodName(good)}`} disabled={crossed} onClick={onClick} style={{
      appearance: 'none', padding: 0, margin: 0, minWidth: 36, height: 44, display: 'grid', placeItems: 'center', borderRadius: 7, cursor: crossed ? 'default' : 'pointer',
      background: crossed ? TEND.paperShade : '#FBF6E4', border: `1.5px solid ${crossed ? TEND.paperRule : TEND.inkSoft}`,
    }}><GoodChip id={good} size={24} crossed={crossed} /></button>
  )
}

function AreaCard({ area, sheet, onCross }: { area: TendCostArea; sheet: TendSheet; onCross: (area: TendCostArea, line: number) => void }) {
  const marks = areaMarks(sheet, area)
  let at = 0
  const done = area.lines.filter((_l, i) => lineFilled(sheet, area, i) === area.lines[i].slots.length).length
  return (
    <div style={{ background: TEND.paper, color: TEND.ink, borderRadius: 12, padding: '10px 12px 12px', border: `1.5px solid ${TEND.paperRule}`, boxShadow: '0 1px 0 rgba(0,0,0,.25)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
        <span style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 16 }}>{area.title}</span>
        <span style={{ ...label, color: done === area.lines.length ? TEND.leafDeep : TEND.inkSoft }}>{done}/{area.lines.length}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {area.lines.map((line, li) => {
          const start = at
          at += line.slots.length
          return (
            <div key={li} style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              {line.slots.map((g, si) => <Slot key={si} good={g} crossed={marks[start + si] === '1'} onClick={() => onCross(area, li)} />)}
              <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: TEND.leafDeep }}>→ {rewardLabel(line.reward)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Track({ title, goods, crossed, onNext, note }: { title: string; goods: string[]; crossed: (i: number) => boolean; onNext: () => void; note?: string }) {
  const next = goods.findIndex((_g, i) => !crossed(i))
  return (
    <div style={{ background: TEND.paper, color: TEND.ink, borderRadius: 12, padding: '10px 12px 12px', border: `1.5px solid ${TEND.paperRule}` }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 16 }}>{title}</span>
        <span style={{ ...label, color: TEND.inkSoft }}>{note ?? `${goods.filter((_g, i) => crossed(i)).length}/${goods.length}`}</span>
      </div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {goods.map((g, i) => {
          const isNext = i === next
          return (
            <button key={i} type="button" disabled={!isNext} aria-label={`${crossed(i) ? 'Crossed' : isNext ? 'Cross next' : 'Locked'}: ${goodName(g)}`} onClick={onNext} style={{
              appearance: 'none', padding: 0, minWidth: 33, height: 44, flex: 1, maxWidth: 44, display: 'grid', placeItems: 'center', borderRadius: 7, cursor: isNext ? 'pointer' : 'default',
              background: crossed(i) ? TEND.paperShade : '#FBF6E4', border: `${isNext ? 2.5 : 1.5}px solid ${isNext ? TEND.leaf : crossed(i) ? TEND.paperRule : TEND.inkSoft}`,
            }}><GoodChip id={g} size={22} crossed={crossed(i)} /></button>
          )
        })}
      </div>
    </div>
  )
}

// ================================================================= the sheet

export function FarmSheet({ sheet, tray, work, cards, free, onPlay, disabled, picks = [], neighbors }: FarmSheetProps) {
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

  const say = (text: string, bad = false) => setNote({ text, bad })

  function giveCard(side: 'left' | 'right') {
    const goods = neighbors?.onGift(side)
    if (!goods) return say('That card can’t be given right now.', true)
    // the track and the card changed in the room, so earlier steps can't be undone any more
    setHistory([])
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
    commit(res.sheet, r.tray, r.text || `Crossed out ${goodName(good)}.`, { free: r.free })
  }

  function placeInCargo(cells: Cell[]) {
    if (!place || disabled) return
    const next = placeGood(sheet, place.itemId, cells)
    if (!next) return say('That doesn’t fit.', true)
    const claimed = claimRowTasks(next)
    const nextTray = place.from >= 0 && tray[place.from] === place.itemId ? tray.filter((_g, i) => i !== place.from) : tray
    setPlace(null)
    commit(claimed.sheet, nextTray, claimed.tasks.length ? `Placed. Row complete: free ${claimed.tasks.join(' + ')} task.` : 'Placed in the manifest.', claimed.tasks.length ? { free: [...free, ...claimed.tasks] } : {})
  }

  function tapTrack(which: 'chop' | 'mine') {
    if (disabled) return
    const r = levelUp(sheet, which)
    if (!r) return
    const geode = r.good === 'geode'
    commit(r.sheet, [...tray, r.good], geode ? 'Geode: roll the Geode card’s dice for your prize.' : `Level ${r.sheet[which]}: gained ${goodName(r.good)}.`)
  }
  function tapNeighbor(side: 'left' | 'right') {
    if (disabled) return
    const r = giftNeighbor(sheet, side, 1)
    if (!r.goods.length) return
    commit(r.sheet, [...tray, ...r.goods], `Neighbor box crossed: gained ${r.goods.map(goodName).join(', ')}.`)
  }
  function tapEnergy() {
    if (disabled) return
    if (work) {
      if (work.energy >= 1) return say('Only one energy bar use per task.', true)
      const e = energyUp(cur)
      return e ? send(e, '+1 action for this task.') : say('No energy bar use left.', true)
    }
    const next = spendEnergy(sheet)
    if (!next) return say('No energy bar use left.', true)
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
      if (picked.some((p) => p.join(',') === key)) return setPicked(picked.filter((p) => p.join(',') !== key))
      if (squareAt(sheet, r, c) !== '.') return say('Only an empty square can be marked.', true)
      if (picked.length >= need) return say(`That is all ${need}. Tap Apply, or tap a marked square to take it back.`, true)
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
      return commit(next, tray, kind === 'trellis' ? 'Trellis drawn.' : kind.startsWith('crop') ? 'Planted.' : 'Animal placed.', ch.extra)
    }
    if (mode.k === 'water') {
      const res = water(sheet, r, c)
      if (!res) return say('Tap a crop to water it.', true)
      const ch = charge('water')
      if (!ch.ok) return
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
      return commit(next, tray, 'Tilled.', ch.extra)
    }
    if (mode.k === 'ground') {
      const next = groundskeeping(sheet, mode.good, mode.kind, picked)
      if (!next) return say('That doesn’t work there.', true)
      const at = tray.indexOf(mode.good)
      setMode({ k: 'none' })
      return commit(next, at >= 0 ? tray.filter((_g, i) => i !== at) : tray, mode.kind === 'till' ? 'Soil marked.' : 'Fence drawn.')
    }
  }

  function doGrow() {
    if (disabled) return
    const res = grow(sheet)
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
    send(next, text)
    setShowTasks(false)
    if (next.work && (next.work.task === 'chop' || next.work.task === 'mine')) setShowDig(true)
    if (next.work?.task === 'fish') setShowFish('fish')
  }
  const digArea = work?.task === 'mine' ? 'mines' : 'woods'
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
  function dropAt(i: number, adds: string[] = []) { const t = tray.filter((_g, k) => k !== i); commit(sheet, [...t, ...adds]); closeMenu() }

  const farmAreas = FARM_AREAS
  const group = (ids: string[]) => farmAreas.filter((a) => ids.some((p) => a.id === p || a.id.startsWith(p)))
  const energyBars = energyBarsOwned(sheet)

  const tool = (m: Mode, text: string, sub: string | null, off = false) => (
    <Btn key={text} on={isMode(m)} disabled={disabled || off} onClick={() => pickTool(m)} style={{ flexDirection: 'column', gap: 0, padding: '0 2px', minHeight: 46, minWidth: 0, fontSize: 11, whiteSpace: 'nowrap' }}>
      <span>{text}</span>
      {sub !== null && <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.8 }}>{sub}</span>}
    </Btn>
  )

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8, padding: '0 10px 10px', position: 'relative' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div role="tablist" style={{ flex: 1, display: 'flex', background: TEND.fieldRaised, borderRadius: 10, border: `1.5px solid ${TEND.fieldEdge}`, padding: 2 }}>
          {(['field', 'ledger', 'cargo'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} type="button" onClick={() => { setView(v); setMenu(null) }} style={{
              appearance: 'none', flex: 1, minHeight: 44, borderRadius: 8, border: 0, cursor: 'pointer', fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14,
              background: view === v ? TEND.paper : 'transparent', color: view === v ? TEND.ink : TEND.paperTextSoft,
            }}>{v === 'field' ? 'Field' : v === 'ledger' ? 'Ledger' : 'Cargo'}</button>
          ))}
        </div>
        {neighbors && <Btn aria="Neighbor cards" on={showNeighbors} onClick={() => setShowNeighbors(!showNeighbors)}>Cards</Btn>}
        {<Btn aria="This round's tasks" on={showTasks} onClick={() => setShowTasks(!showTasks)}>Tasks{free.length > 0 ? ` +${free.length}` : ''}</Btn>}
        <Btn aria="Undo" disabled={disabled || !history.length} onClick={undo}>Undo</Btn>
      </div>

      {/* the content */}
      {view === 'field' ? (
        <div style={{ flex: 1, minHeight: 0, position: 'relative', borderRadius: 12, background: TEND.fieldRaised, border: `1.5px solid ${TEND.fieldEdge}` }}>
          <FarmGrid sheet={sheet} picked={picked} highlight={highlight} selectedDie={mode.k === 'move' ? mode.from : undefined} onTap={tapSquare} />
        </div>
      ) : view === 'cargo' ? (
        <CargoView sheet={sheet} place={place} disabled={disabled} onPlace={placeInCargo} onCancel={() => setPlace(null)} onPick={() => (edit ? setPicker(true) : say('Place goods from your hand (tap a good, Place in cargo). Edit lets you place any good.', true))} say={say} />
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 4, WebkitOverflowScrolling: 'touch' }}>
          <Track title="Chop" goods={CHOP_TRACK} crossed={(i) => i < sheet.chop} onNext={() => tapTrack('chop')} />
          <Track title="Mine" goods={MINE_TRACK} crossed={(i) => i < sheet.mine} onNext={() => tapTrack('mine')} />
          <Track title="Left neighbor" goods={LEFT_NEIGHBOR_TRACK} crossed={(i) => sheet.left[i] === '1'} onNext={() => tapNeighbor('left')} />
          <Track title="Right neighbor" goods={RIGHT_NEIGHBOR_TRACK} crossed={(i) => sheet.right[i] === '1'} onNext={() => tapNeighbor('right')} />
          {group(['trellis', 'animals']).map((a) => <AreaCard key={a.id} area={a} sheet={sheet} onCross={crossBox} />)}
          {group(['tools', 'rod', 'lure', 'bridge']).map((a) => <AreaCard key={a.id} area={a} sheet={sheet} onCross={crossBox} />)}
          {group(['energy']).map((a) => <AreaCard key={a.id} area={a} sheet={sheet} onCross={crossBox} />)}
          <div style={{ background: TEND.paper, color: TEND.ink, borderRadius: 12, padding: '10px 12px', border: `1.5px solid ${TEND.paperRule}`, display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 16 }}>Energy</div>
              <div style={{ fontSize: 12, color: TEND.inkSoft, fontWeight: 600 }}>{energyBars ? `${energyUsesLeft(sheet)} use${energyUsesLeft(sheet) === 1 ? '' : 's'} left on ${energyBars} bar${energyBars === 1 ? '' : 's'}` : 'Cross out an Energy bar to earn uses.'}</div>
            </div>
            <Btn disabled={disabled || energyUsesLeft(sheet) === 0} onClick={tapEnergy} style={{ background: TEND.leafDeep, color: TEND.paper, border: 0 }}>Use +1</Btn>
          </div>
          <div style={{ ...label, color: TEND.paperTextSoft, padding: '6px 2px 0' }}>Cargo sheet · projects</div>
          {CARGO_AREAS.filter((a) => !a.badge).map((a) => <AreaCard key={a.id} area={a} sheet={sheet} onCross={crossBox} />)}
          <div style={{ ...label, color: TEND.paperTextSoft, padding: '6px 2px 0' }}>Cargo sheet · badges (two lines each)</div>
          {CARGO_AREAS.filter((a) => a.badge).map((a) => <AreaCard key={a.id} area={a} sheet={sheet} onCross={crossBox} />)}
        </div>
      )}

      {/* the task being performed */}
      {work && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', background: TEND.fieldRaised, border: `1.5px solid ${TEND.mint}`, borderRadius: 10, padding: '4px 4px 4px 10px' }} aria-label="Task being performed">
          <span style={{ flex: 1, minWidth: 90, fontWeight: 800, fontSize: 13 }}>
            <span style={{ ...label, color: TEND.mint }}>{TASK_NAME[work.task as TendTask] ?? work.task}</span> · {work.left} action{work.left === 1 ? '' : 's'} left
          </span>
          {(work.task === 'chop' || work.task === 'mine') && <Btn onClick={() => setShowDig(true)}>{work.task === 'chop' ? 'Woods' : 'Mines'}</Btn>}
          {work.task === 'fish' && <Btn onClick={() => setShowFish('fish')}>Fishing</Btn>}
          <Btn disabled={disabled || work.energy >= 1 || energyUsesLeft(sheet) === 0} onClick={tapEnergy}>Energy +1</Btn>
          <Btn disabled={disabled} on onClick={() => { const e = endTask(cur); if (e) send(e, 'Task finished.') }}>Done</Btn>
        </div>
      )}

      {edit && <button type="button" onClick={() => setEdit(false)} style={{ appearance: 'none', minHeight: 44, border: `1.5px dashed ${TEND.warn}`, borderRadius: 10, background: 'transparent', color: TEND.warn, fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Edit mode on: corrections are not checked. Tap to turn off.</button>}

      {/* what just happened */}
      <div style={{ minHeight: 20, fontSize: 13, fontWeight: 700, color: note?.bad ? TEND.warn : note ? TEND.mint : TEND.paperTextSoft, lineHeight: 1.25 }} role="status" aria-live="polite">
        {note ? note.text : view === 'field' ? hint : view === 'cargo' ? (place ? 'Tap a box where it should go. Dotted boxes fit.' : 'Fill rows for free tasks and stalls for points.') : 'Tap a box to cross it out. Goods you gain wait below.'}
      </div>

      {/* goods waiting to be spent */}
      {tray.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', paddingBottom: 2 }} aria-label="Goods in hand">
          <span style={{ ...label, color: TEND.paperTextSoft, flex: 'none' }}>In hand</span>
          {tray.map((g, i) => (
            <button key={i} type="button" onClick={() => setMenu(menu === i ? null : i)} aria-label={`${goodName(g)}: options`} style={{
              appearance: 'none', flex: 'none', padding: 4, minWidth: 44, minHeight: 44, borderRadius: 10, display: 'grid', placeItems: 'center', cursor: 'pointer',
              background: menu === i ? TEND.paper : TEND.fieldRaised, border: `1.5px solid ${menu === i ? TEND.mint : TEND.fieldEdge}`,
            }}><GoodChip id={g} size={28} /></button>
          ))}
        </div>
      )}
      {menuGood && menu !== null && (
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, zIndex: 3, boxShadow: '0 -6px 24px rgba(0,0,0,.45)', background: TEND.paper, color: TEND.ink, borderRadius: 12, padding: 10, border: `1.5px solid ${TEND.paperRule}`, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 16 }}>{goodName(menuGood)}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {groundRow?.tills ? <Btn disabled={disabled || empties === 0} onClick={() => { setView('field'); setMode({ k: 'ground', good: menuGood, kind: 'till', budget: groundRow.tills! }); setPicked([]); closeMenu() }}>Till {groundRow.tills}</Btn> : null}
            {groundRow ? <Btn disabled={disabled || empties === 0} onClick={() => { setView('field'); setMode({ k: 'ground', good: menuGood, kind: 'fence', budget: groundRow.fences }); setPicked([]); closeMenu() }}>Fence up to {groundRow.fences}</Btn> : null}
            {menuGood === 'geode' ? <Btn disabled={disabled} onClick={() => { setShowFish('geode'); setNote(null); closeMenu() }}>Open geode</Btn> : null}
            {menuGood !== 'coin' && sellValue(menuGood) > 0 ? <Btn disabled={disabled} onClick={() => dropAt(menu, Array<string>(sellValue(menuGood)).fill('coin'))}>Sell for {sellValue(menuGood)}¢</Btn> : null}
            {TEND_ITEM_BY_ID[menuGood]?.shape && TEND_ITEM_BY_ID[menuGood].family !== 'wood' ? <Btn disabled={disabled} onClick={() => { setPlace({ itemId: menuGood, from: menu }); setView('cargo'); closeMenu() }}>Place in cargo</Btn> : null}
            <Btn disabled={disabled} onClick={() => dropAt(menu)}>Drop</Btn>
            <Btn onClick={closeMenu}>Close</Btn>
          </div>
          {!groundRow && menuGood !== 'coin' && menuGood !== 'geode' && <div style={{ fontSize: 12, color: TEND.inkSoft, fontWeight: 600 }}>Tap a matching box in the Ledger to cross it out.</div>}
        </div>
      )}

      {fishOpen && <Fish key={showFish === 'geode' ? `g${geodes}` : 'f'} mode={showFish === 'geode' ? 'geode' : 'fish'} work={work} rod={fishingRod(sheet)} places={fishUnlocked(cur)} geodes={geodes} note={note} disabled={disabled}
        onTarget={fishTarget} onCatch={fishCatch} onGeode={geodeOpen} onClose={() => setShowFish(null)} />}
      {digOpen && <Dig note={note} sheet={sheet} area={digArea} work={work} disabled={disabled} onReveal={tapDig} onClose={() => setShowDig(false)} />}

      {showTasks && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 4, background: TEND.field, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: 1, fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 20 }}>This round’s tasks</span>
            <Btn aria="Edit mode" on={edit} onClick={() => setEdit(!edit)}>{edit ? 'Edit: on' : 'Edit'}</Btn>
            <Btn onClick={() => setShowTasks(false)}>Close</Btn>
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, color: TEND.paperTextSoft, lineHeight: 1.3 }}>×N is how many actions the task gives you now, with your upgrades. An energy bar adds one more, once per task. Do one task at a time. Edit corrects your own sheet (crossing a box without the good, farm work without a task, placing any good); it is not saved and turns off when you reload.</div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {free.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ ...label, color: TEND.paperTextSoft }}>Free tasks waiting</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {free.map((f, i) => (f === 'any' ? TASK_LIST : [f as TendTask]).map((t) => (
                    <Btn key={`${i}-${t}`} disabled={disabled || !!work} onClick={() => doStart(startTask({ ...cur, free: free.map((x, k) => (k === i ? t : x)) }, t, 'free'), `Free ${TASK_NAME[t]} task started.`)}>
                      {f === 'any' ? 'Any: ' : 'Free '}{TASK_NAME[t]} ×{actionsFor(sheet, t, false)}
                    </Btn>
                  )))}
                </div>
              </div>
            )}
            {picks.map((id, i) => {
              const card = TASK_CARD_BY_ID[id]
              if (!card) return null
              const topClaimed = topDone(cards, i)
              return (
                <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <TaskCard card={card} sheet={sheet} />
                  {!topClaimed ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {card.top.map((t, ti) => typeof t === 'string'
                        ? <Btn key={ti} disabled={disabled || !!work} onClick={() => doStart(claimTop(cur, card, i, ti), `${TASK_NAME[t]} started.`)}>Do {TASK_NAME[t]} ×{actionsFor(sheet, t, false)}</Btn>
                        : gainNeedsChoice(t.gain)
                          ? choicesOf(t.gain).map((lab, ci) => <Btn key={`${ti}-${ci}`} disabled={disabled} onClick={() => doClaim(claimTop(cur, card, i, ti, ci), 'Taken.')}>Take {lab}</Btn>)
                          : <Btn key={ti} disabled={disabled} onClick={() => doClaim(claimTop(cur, card, i, ti), 'Taken.')}>Take {gainLabel(t.gain)}</Btn>)}
                      {card.condition && <Btn disabled={disabled} onClick={() => doClaim(skipTop(cur, i), 'Top half skipped.')}>Skip the top</Btn>}
                    </div>
                  ) : <div style={{ fontSize: 12, fontWeight: 700, color: TEND.mint }}>✓ Top half done</div>}
                  {card.condition && card.bottom && (bottomDone(cards, i)
                    ? <div style={{ fontSize: 12, fontWeight: 700, color: TEND.mint }}>✓ Reward claimed</div>
                    : canClaimBottom(cur, card, i)
                      ? (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {gainNeedsChoice(card.bottom)
                            ? choicesOf(card.bottom).map((lab, ci) => <Btn key={ci} disabled={disabled} on onClick={() => doClaim(claimBottom(cur, card, i, ci), 'Reward claimed.')}>Claim {lab}</Btn>)
                            : <Btn disabled={disabled} on onClick={() => doClaim(claimBottom(cur, card, i), 'Reward claimed.')}>Claim {gainLabel(card.bottom)}</Btn>}
                        </div>
                      )
                      : <div style={{ fontSize: 12, fontWeight: 600, color: TEND.paperTextSoft }}>{!topClaimed ? 'Do or skip the top half first.' : work ? 'Finish your task first.' : 'The condition isn’t met yet.'}</div>)}
                </div>
              )
            })}
          </div>
        </div>
      )}
      {showNeighbors && neighbors && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 4, background: TEND.field, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: 1, fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 20 }}>Neighbor cards</span>
            <Btn onClick={() => setShowNeighbors(false)}>Close</Btn>
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, color: TEND.paperTextSoft, lineHeight: 1.3 }}>Gained a good that a card shows? Give the card to that neighbor instead: cross its bonus in boxes on the track and gain the goods there. They collect their good next round.</div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(['left', 'right'] as const).map((side, i) => (
              <div key={side} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {neighbors.hand[i]
                  ? (
                    <>
                      <NeighborCardView id={neighbors.hand[i]} label={`${side === 'left' ? 'Left' : 'Right'} neighbor`} />
                      <Btn disabled={disabled} onClick={() => giveCard(side)} style={{ background: TEND.mint, color: TEND.field, border: 0 }}>Give to your {side} neighbor</Btn>
                    </>
                  )
                  : <div style={{ borderRadius: 12, border: `2px dashed ${TEND.fieldEdge}`, padding: 14, textAlign: 'center', color: TEND.paperTextSoft, fontSize: 13, fontWeight: 700 }}>{side === 'left' ? 'Left' : 'Right'}: given away. A new card comes next round.</div>}
              </div>
            ))}
          </div>
        </div>
      )}
      {picker && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 4, background: TEND.field, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: 1, fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 20 }}>Place which good?</span>
            <Btn onClick={() => setPicker(false)}>Close</Btn>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6, alignContent: 'start' }}>
            {TEND_ITEMS.filter((i) => i.shape && i.family !== 'wood').map((i) => (
              <button key={i.id} type="button" onClick={() => { setPlace({ itemId: i.id, from: -1 }); setPicker(false) }} style={{
                appearance: 'none', minHeight: 48, display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px', borderRadius: 10, cursor: 'pointer', textAlign: 'left',
                background: TEND.fieldRaised, color: TEND.paperText, border: `1.5px solid ${TEND.fieldEdge}`, fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 12, lineHeight: 1.15,
              }}><GoodChip id={i.id} size={28} /><span style={{ flex: 1 }}>{i.name}</span><span style={{ color: TEND.paperTextSoft }}>{i.shape!.flat().filter(Boolean).length}▪</span></button>
            ))}
          </div>
        </div>
      )}

      {/* the tools (field only) */}
      {view === 'field' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(mode.k === 'till' || mode.k === 'ground') && (
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn style={{ flex: 1 }} on disabled={disabled || (mode.k === 'till' ? picked.length !== mode.budget : picked.length === 0)} onClick={apply}>Apply ({picked.length}/{need})</Btn>
              <Btn onClick={() => { setMode({ k: 'none' }); setPicked([]) }}>Cancel</Btn>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }} aria-label="Tools">
            {tool({ k: 'till', budget: Math.min(6, empties) }, 'Till', `${Math.min(6, empties)} sq`, empties === 0)}
            {tool({ k: 'place', kind: 'trellis' }, 'Trellis', `${Math.max(0, trellisLeft)} left`, trellisLeft <= 0)}
            {tool({ k: 'place', kind: 'crop-s' }, 'Crop S', '2×2')}
            {tool({ k: 'place', kind: 'crop-m' }, 'Crop M', '3×3')}
            {tool({ k: 'place', kind: 'crop-l' }, 'Crop L', '4×4')}
            {tool({ k: 'place', kind: 'crop-t' }, 'Berries', 'trellis')}
            {tool({ k: 'water' }, 'Water', null)}
            {tool({ k: 'place', kind: 'animal-s' }, 'Animal S', `${Math.max(0, animalLeft('animal-s'))} left`, animalLeft('animal-s') <= 0)}
            {tool({ k: 'place', kind: 'animal-m' }, 'Animal M', `${Math.max(0, animalLeft('animal-m'))} left`, animalLeft('animal-m') <= 0)}
            {tool({ k: 'place', kind: 'animal-l' }, 'Animal L', `${Math.max(0, animalLeft('animal-l'))} left`, animalLeft('animal-l') <= 0)}
            {tool({ k: 'move' }, 'Move', 'animal', Object.values(sheet.dice).every((d) => !TEND_DICE[d.k as TendDieKind].animal))}
            <Btn disabled={disabled || !Object.keys(sheet.dice).length} onClick={doGrow} style={{ flexDirection: 'column', gap: 0, minHeight: 46, minWidth: 0, padding: '0 2px', fontSize: 12, background: TEND.leafDeep, color: TEND.paper, border: 0 }}>
              <span>Grow</span><span style={{ fontSize: 10, fontWeight: 700, opacity: 0.85 }}>phase</span>
            </Btn>
          </div>
        </div>
      )}
    </div>
  )
}
