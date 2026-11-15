// Tend "Valley Road": the Farm stop's board, Homestead (SPEC.md section 4, group 1; decision 377). The printed farm as
// a pastel painted plot: grass in a soft checker, tilled soil with furrows, fences and trellises in wood violet, crops
// as one painted icon per square and animals in a pale pen, each block with its die (pips; gold when the face gives
// its good). Under it the tool belt (every tool with its icon and cost, scrolling) or, while a tool is in hand, the
// ink mode strip (what is happening, Cancel, and Till or Fence when squares are picked). State and handlers are
// usePlay's (shared with the ledger shell), so the rules are unchanged. The whole farm fits the width: the square is
// the board's width over 11, or less when the height is short (homesteadCell).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { FARM_COLS, FARM_LAYOUT, FARM_ROWS, TEND_DICE } from '../../../../data/tend/sheets'
import type { TendDieKind } from '../../../../types/tendData'
import type { TendSheet } from '../../../../types/tend'
import { onBoard, squareAt } from '../../../../utils/tend/tendFarm'
import { diePips, hedgeBushes, homesteadCell } from '../../../../utils/tend/tendHomestead'
import type { PlayApi } from '../../SheetParts'
import type { Mode } from '../../usePlay'
import { goodName } from '../../Goods'
import { TEND_FONT } from '../../theme'
import { FAMILY, VR } from '../palette'
import { GOOD_ART } from '../icons/goods'
import { TOOL_ICON, UI_ART } from '../icons/ui'
import { GoodIcon } from '../icons/GoodIcon'

/** Board colours (SPEC.md section 2: farm grass, tilled soil, the pen). */
const FARM = {
  hedge: '#5FA07C', bush: '#4E8A6E', bushLit: '#6FB088', grassA: '#80BE92', grassB: '#8CC79A',
  soil: '#B8797A', furrow: 'rgba(70,30,70,.24)', pen: '#B5DDA4', penEdge: 'rgba(255,255,255,.45)', trellis: '#D9E7B5', lattice: '#7A4A6A',
  water: '#5EB5DC', gold: '#FFE27A',
} as const

export const BELT_H = 48
const GAP = 6

const SIZE_WORD: Record<number, string> = { 2: 'small 2 × 2', 3: 'medium 3 × 3', 4: 'large 4 × 4' }
const ANIMAL_ICON: Record<string, string> = { 'animal-s': 'hen', 'animal-m': 'sheep', 'animal-l': 'cow' }

/** One drawing (a good or a mark) placed inside the board's SVG. */
function Art({ id, x, y, s, shadow }: { id: string; x: number; y: number; s: number; shadow?: boolean }) {
  const art = GOOD_ART[id] ?? UI_ART[id]
  if (!art) return null
  return (
    <svg x={x} y={y} width={s} height={s} viewBox="0 0 24 24" overflow="visible" style={shadow ? { filter: 'drop-shadow(2px 2px 0 rgba(70,30,90,.22))' } : undefined}>
      {art}
    </svg>
  )
}

/** A die as a painted piece: white (gold when its face gives the good), pips for 1 to 3, a cross for X, a loop for R. */
function Die({ x, y, d, label, gold }: { x: number; y: number; d: number; label: string; gold: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      <rect x={0} y={2} width={d} height={d} rx={d * 0.28} fill="rgba(35,32,47,.38)" />
      <rect x={0.75} y={0.75} width={d - 1.5} height={d - 1.5} rx={d * 0.27} fill={gold ? FARM.gold : '#FFFFFF'} stroke={VR.ink} strokeWidth={1.5} />
      {diePips(label).map(([px, py], i) => <circle key={i} cx={px * d} cy={py * d} r={d * 0.105} fill={VR.ink} />)}
      {label === 'X' && <path d={`M${d * 0.32} ${d * 0.32}L${d * 0.68} ${d * 0.68}M${d * 0.68} ${d * 0.32}L${d * 0.32} ${d * 0.68}`} stroke={VR.ink} strokeWidth={d * 0.12} strokeLinecap="round" />}
      {label === 'R' && (
        <>
          <path d={`M${d * 0.68} ${d * 0.4}A${d * 0.2} ${d * 0.2} 0 1 0 ${d * 0.7} ${d * 0.58}`} stroke={VR.ink} strokeWidth={d * 0.1} fill="none" strokeLinecap="round" />
          <path d={`M${d * 0.56} ${d * 0.3}L${d * 0.74} ${d * 0.42}L${d * 0.76} ${d * 0.22}z`} fill={VR.ink} />
        </>
      )}
    </g>
  )
}

export function HomesteadBoard({ play, sheet, disabled }: { play: PlayApi; sheet: TendSheet; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState({ w: 360, h: 480 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setRoom({ w: el.clientWidth, h: el.clientHeight })
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const C = homesteadCell(room.w, room.h, BELT_H + 3 + GAP)
  const W = C * FARM_COLS, H = C * FARM_ROWS
  const { mode, picked, spots, tapSquare } = play
  const inMode = mode.k !== 'none'

  // ---------------------------------------------------------------- the plot
  const ground: ReactNode[] = []
  const fences: ReactNode[] = []
  for (let r = 0; r < FARM_ROWS; r++) {
    for (let c = 0; c < FARM_COLS; c++) {
      if (FARM_LAYOUT[r][c] !== '#') continue
      const ch = squareAt(sheet, r, c)
      const x = c * C, y = r * C
      if (ch === '~') {
        ground.push(
          <g key={`s${r}_${c}`}>
            <rect x={x} y={y} width={C} height={C} fill={FARM.soil} />
            <path d={`M${x + C * 0.14} ${y + C * 0.27}h${C * 0.72}M${x + C * 0.14} ${y + C * 0.52}h${C * 0.72}M${x + C * 0.14} ${y + C * 0.77}h${C * 0.72}`} stroke={FARM.furrow} strokeWidth={Math.max(1.5, C * 0.055)} strokeLinecap="round" />
          </g>,
        )
      } else {
        ground.push(<rect key={`g${r}_${c}`} x={x} y={y} width={C} height={C} fill={(r + c) % 2 ? FARM.grassB : FARM.grassA} />)
      }
      if (ch === '=') fences.push(<Art key={`f${r}_${c}`} id="fence" x={x + C * 0.07} y={y + C * 0.07} s={C * 0.86} />)
    }
  }

  const trellises = Object.keys(sheet.trellis).map((k) => {
    const [r, c] = k.split('_').map(Number)
    const x = c * C, y = r * C, s = 2 * C
    const lines: string[] = []
    for (let i = -2; i <= 2; i++) {
      const o = (i * s) / 2.5
      lines.push(`M${x + o} ${y}L${x + o + s} ${y + s}M${x + s - o} ${y}L${x - o} ${y + s}`)
    }
    return (
      <g key={`t${k}`}>
        <clipPath id={`tv-tr-${k}`}><rect x={x + 1} y={y + 1} width={s - 2} height={s - 2} rx={5} /></clipPath>
        <rect x={x + 1} y={y + 1} width={s - 2} height={s - 2} rx={5} fill={FARM.trellis} />
        <path d={lines.join('')} stroke={FARM.lattice} strokeWidth={Math.max(1.4, C * 0.05)} opacity={0.55} clipPath={`url(#tv-tr-${k})`} />
      </g>
    )
  })

  const d = Math.max(18, Math.min(24, Math.round(C * 0.62)))
  const blocks: ReactNode[] = []
  const dice: ReactNode[] = []
  for (const [k, die] of Object.entries(sheet.dice)) {
    const def = TEND_DICE[die.k as TendDieKind]
    const [r, c] = k.split('_').map(Number)
    const n = def.size, x = c * C, y = r * C, s = n * C
    const face = def.faces[die.v] ?? def.faces[0]
    const picking = mode.k === 'move' && mode.from === k
    const ring = picking ? FARM.gold : mode.k === 'water' && !def.animal ? FARM.water : mode.k === 'move' && !mode.from && def.animal ? FARM.gold : null
    if (def.animal) {
      const a = s * 0.62
      blocks.push(
        <g key={`a${k}`}>
          <rect x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx={6} fill={FARM.pen} stroke={FARM.penEdge} strokeWidth={2} />
          <Art id={ANIMAL_ICON[die.k] ?? 'hen'} x={x + (s - a) / 2} y={y + (s - a) / 2 + C * 0.06} s={a} shadow />
        </g>,
      )
    } else {
      const icon = def.good
      const ic = C * 0.7
      const cells: ReactNode[] = []
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) cells.push(<Art key={`${i}_${j}`} id={icon} x={x + j * C + (C - ic) / 2} y={y + i * C + (C - ic) / 2} s={ic} shadow />)
      blocks.push(
        <g key={`c${k}`}>
          {die.k !== 'crop-t' && <rect x={x + 1} y={y + 1} width={s - 2} height={s - 2} rx={4} fill="none" stroke="rgba(70,30,70,.3)" strokeWidth={2} />}
          {cells}
        </g>,
      )
    }
    if (ring) blocks.push(<rect key={`r${k}`} x={x + 1.5} y={y + 1.5} width={s - 3} height={s - 3} rx={6} fill="none" stroke={ring} strokeWidth={3} strokeDasharray={picking ? undefined : mode.k === 'move' ? '7 5' : undefined} pointerEvents="none" />)
    const dx = Math.min(W - d - 1, x + s - d * 0.78), dy = Math.max(1, y - d * 0.22)
    dice.push(<Die key={`d${k}`} x={dx} y={dy} d={d} label={face.label} gold={face.yields} />)
  }

  const dots = spots.map(([r, c]) => (
    <circle key={`o${r}_${c}`} cx={c * C + C / 2} cy={r * C + C / 2} r={Math.max(5, C * 0.17)} fill={VR.cream} stroke={VR.ink} strokeWidth={2} pointerEvents="none" />
  ))
  const picks = picked.map(([r, c], i) => (
    <g key={`p${r}_${c}`} pointerEvents="none">
      <rect x={c * C + 2} y={r * C + 2} width={C - 4} height={C - 4} rx={5} fill="rgba(184,121,122,.82)" stroke={VR.cream} strokeWidth={2.5} strokeDasharray="5 3" />
      <text x={c * C + C / 2} y={r * C + C / 2} textAnchor="middle" dominantBaseline="central" fontSize={Math.round(C * 0.44)} fontWeight={800} fill={VR.cream} style={{ fontFamily: TEND_FONT.ui }}>{i + 1}</text>
    </g>
  ))
  const hedge = hedgeBushes().map(([bx, by, br], i) => (
    <g key={`h${i}`}>
      <circle cx={bx * C} cy={by * C} r={br * C} fill={FARM.bush} />
      <circle cx={bx * C + br * C * 0.45} cy={by * C - br * C * 0.35} r={br * C * 0.62} fill={FARM.bushLit} />
    </g>
  ))
  const targets: ReactNode[] = []
  for (let r = 0; r < FARM_ROWS; r++) for (let c = 0; c < FARM_COLS; c++) {
    if (onBoard(r, c)) targets.push(<rect key={`x${r}_${c}`} x={c * C} y={r * C} width={C} height={C} fill="transparent" style={{ cursor: disabled ? 'default' : 'pointer' }} onClick={() => tapSquare(r, c)} />)
  }

  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: GAP }}>
      <div style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'flex-start', justifyContent: 'center' }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Your farm" data-cell={C}
          style={{ display: 'block', flex: 'none', borderRadius: 8, background: FARM.hedge, touchAction: 'manipulation' }}>
          {hedge}
          {ground}
          {trellises}
          {fences}
          {blocks}
          {dots}
          {picks}
          {dice}
          {targets}
        </svg>
      </div>
      {inMode ? <ModeStrip play={play} disabled={disabled} /> : <Belt play={play} sheet={sheet} disabled={disabled} />}
    </div>
  )
}

// ---------------------------------------------------------------- the belt

interface Tool { key: string; label: string; cost: string; icon: string; mode?: Mode; off?: boolean; grow?: boolean }

function Belt({ play, sheet, disabled }: { play: PlayApi; sheet: TendSheet; disabled?: boolean }) {
  const { pickTool, isMode, doGrow, empties, trellisLeft, animalLeft } = play
  const till = Math.min(6, empties)
  const left = (n: number) => `${Math.max(0, n)} left`
  const noAnimals = Object.values(sheet.dice).every((x) => !TEND_DICE[x.k as TendDieKind].animal)
  const tools: Tool[] = [
    { key: 'till', label: `Till ${till}`, cost: '1 action', icon: TOOL_ICON.till, mode: { k: 'till', budget: till }, off: empties === 0 },
    { key: 'crop-s', label: 'Crop S', cost: '1 action', icon: TEND_DICE['crop-s'].good, mode: { k: 'place', kind: 'crop-s' } },
    { key: 'crop-m', label: 'Crop M', cost: '1 action', icon: TEND_DICE['crop-m'].good, mode: { k: 'place', kind: 'crop-m' } },
    { key: 'crop-l', label: 'Crop L', cost: '1 action', icon: TEND_DICE['crop-l'].good, mode: { k: 'place', kind: 'crop-l' } },
    { key: 'water', label: 'Water', cost: '1 action', icon: TOOL_ICON.water, mode: { k: 'water' } },
    { key: 'trellis', label: 'Trellis', cost: left(trellisLeft), icon: TOOL_ICON.trellis, mode: { k: 'place', kind: 'trellis' }, off: trellisLeft <= 0 },
    { key: 'crop-t', label: 'Berries', cost: '1 action', icon: TOOL_ICON['crop-t'], mode: { k: 'place', kind: 'crop-t' } },
    { key: 'animal-s', label: 'Animal S', cost: left(animalLeft('animal-s')), icon: TOOL_ICON['animal-s'], mode: { k: 'place', kind: 'animal-s' }, off: animalLeft('animal-s') <= 0 },
    { key: 'animal-m', label: 'Animal M', cost: left(animalLeft('animal-m')), icon: TOOL_ICON['animal-m'], mode: { k: 'place', kind: 'animal-m' }, off: animalLeft('animal-m') <= 0 },
    { key: 'animal-l', label: 'Animal L', cost: left(animalLeft('animal-l')), icon: TOOL_ICON['animal-l'], mode: { k: 'place', kind: 'animal-l' }, off: animalLeft('animal-l') <= 0 },
    { key: 'move', label: 'Move', cost: 'free', icon: TOOL_ICON.move, mode: { k: 'move' }, off: noAnimals },
    { key: 'grow', label: 'Grow', cost: 'phase', icon: TOOL_ICON.grow, grow: true, off: !Object.keys(sheet.dice).length },
  ]
  return (
    <div aria-label="Tools" style={{ flex: 'none', width: '100%', height: BELT_H + 3, display: 'flex', gap: 5, overflowX: 'auto', overflowY: 'hidden', padding: '0 6px', boxSizing: 'border-box', scrollbarWidth: 'none' }}>
      {tools.map((t) => {
        const off = disabled || t.off
        const on = !!t.mode && isMode(t.mode)
        return (
          <button key={t.key} type="button" disabled={off} aria-label={`${t.label}, ${t.cost}`} onClick={() => (t.grow ? doGrow() : t.mode && pickTool(t.mode))} style={{
            appearance: 'none', flex: 'none', width: 60, height: BELT_H, borderRadius: 12, border: 0, padding: '2px 0 0', cursor: off ? 'default' : 'pointer',
            background: on ? VR.ink : t.grow ? FAMILY.farm : VR.cream, color: on ? VR.cream : VR.ink, opacity: off ? 0.42 : 1,
            boxShadow: `0 3px 0 ${on ? '#000' : t.grow ? '#3F8F33' : '#D2B892'}`, fontFamily: TEND_FONT.ui,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: 0,
          }}>
            <GoodIcon id={t.icon} size={21} label="" />
            <span style={{ fontWeight: 800, fontSize: 12, lineHeight: '13px', whiteSpace: 'nowrap' }}>{t.label}</span>
            <span style={{ fontWeight: 600, fontSize: 12, lineHeight: '12px', whiteSpace: 'nowrap', opacity: 0.7, letterSpacing: '-.02em' }}>{t.cost}</span>
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- the mode strip

function ModeStrip({ play, disabled }: { play: PlayApi; disabled?: boolean }) {
  const { mode, setMode, setPicked, picked, need, apply, spots } = play
  const tap = spots.length ? 'Tap a dotted square' : 'No room for it now'
  let icon = 'hoe', title = '', sub = ''
  let go: { text: string; ok: boolean } | null = null
  switch (mode.k) {
    case 'till':
      icon = TOOL_ICON.till; title = 'Tilling'; sub = `${picked.length} of ${mode.budget} picked · 1 Tend action`
      go = { text: `Till ${mode.budget}`, ok: picked.length === mode.budget }
      break
    case 'ground':
      icon = mode.kind === 'till' ? TOOL_ICON.till : TOOL_ICON.fence
      title = mode.kind === 'till' ? 'Marking soil' : 'Fencing'
      sub = `${picked.length} of ${mode.budget} · pays ${goodName(mode.good)}`
      go = { text: `${mode.kind === 'till' ? 'Till' : 'Fence'} ${picked.length || ''}`.trim(), ok: picked.length > 0 }
      break
    case 'place': {
      const k = mode.kind
      icon = TOOL_ICON[k] ?? 'sprout'
      if (k === 'trellis') { title = 'Trellis'; sub = `${tap} · free` } else if (k === 'crop-t') { title = 'Berries on a trellis'; sub = `${tap} · 1 action` } else {
        const n = TEND_DICE[k].size
        title = `${k.startsWith('crop') ? 'Plant' : 'Animal'}: ${SIZE_WORD[n]}`
        sub = `${tap} · ${k.startsWith('crop') ? '1 action' : 'free'}`
      }
      break
    }
    case 'water':
      icon = TOOL_ICON.water; title = 'Watering'; sub = 'Tap a crop · 1 Tend action'
      break
    case 'move':
      icon = TOOL_ICON.move; title = 'Move an animal'; sub = mode.from ? 'Tap a dotted square · free' : 'Tap an animal'
      break
  }
  const btn = (gold: boolean, off = false): CSSProperties => ({
    appearance: 'none', flex: 'none', height: 40, padding: '0 12px', borderRadius: 10, border: 0, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14,
    background: gold ? FARM.gold : 'rgba(247,241,227,.14)', color: gold ? VR.ink : VR.cream, opacity: off ? 0.45 : 1, cursor: off ? 'default' : 'pointer', whiteSpace: 'nowrap',
  })
  return (
    <div role="group" aria-label={title} style={{
      flex: 'none', width: 'calc(100% - 8px)', height: BELT_H, borderRadius: 13, background: VR.ink, color: VR.cream, boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', gap: 8, padding: '0 4px 0 9px', boxShadow: '0 3px 0 rgba(0,0,0,.35)',
    }}>
      <GoodIcon id={icon} size={24} label="" />
      <span style={{ flex: 1, minWidth: 0, lineHeight: 1.15 }}>
        <b style={{ display: 'block', fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</b>
        <span style={{ display: 'block', fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', opacity: 0.85 }}>{sub}</span>
      </span>
      <button type="button" onClick={() => { setMode({ k: 'none' }); setPicked([]) }} style={btn(false)}>{go || mode.k === 'place' ? 'Cancel' : 'Stop'}</button>
      {go && <button type="button" disabled={disabled || !go.ok || need === 0} onClick={apply} style={btn(true, disabled || !go.ok)}>{go.text}</button>}
    </div>
  )
}
