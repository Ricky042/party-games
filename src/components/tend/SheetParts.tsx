// Tend's farm sheet in parts, shared by both shells: the ledger shell (FarmSheet, the live game today) and the Valley
// Road stage (valley/ValleyStage.tsx, decision 377). Each part reads the state and handlers from usePlay; the shells
// only decide where a part sits (a tab, a stop, a sheet). The look is the farm ledger's, unchanged.
import { type CSSProperties, type ReactNode } from 'react'
import {
  CARGO_AREAS, CHOP_TRACK, FARM_COLS, FARM_LAYOUT, FARM_ROWS, LEFT_NEIGHBOR_TRACK, MINE_TRACK, RIGHT_NEIGHBOR_TRACK, TEND_DICE,
} from '../../data/tend/sheets'
import type { TendCostArea, TendDieKind, TendLineReward } from '../../types/tendData'
import type { TendSheet, TendWork } from '../../types/tend'
import type { TendGain, TendTask, TendTaskCard } from '../../types/tendData'
import { canClaimBottom, claimBottom, claimTop, gainNeedsChoice, skipTop, startTask, topDone, bottomDone } from '../../utils/tend/tendTask'
import { areaMarks, lineFilled } from '../../utils/tend/tendAreas'
import { onBoard, squareAt } from '../../utils/tend/tendFarm'
import type { Spot } from '../../utils/tend/tendFarmView'
import { TEND_ITEMS, TEND_ITEM_BY_ID } from '../../data/tend/items'
import { TaskCard } from './TaskCards'
import { TASK_CARD_BY_ID } from '../../utils/tend/tendRound'
import { actionsFor, energyUsesLeft, sellValue } from '../../utils/tend/tendSheet'
import { GoodChip, goodName } from './Goods'
import { NeighborCardView } from './NeighborCards'
import { HAND_VARIATION, TEND, TEND_FONT } from './theme'
import { UNLOCK_NAME, type Mode, type usePlay } from './usePlay'
import type { FarmNeighbors } from './FarmSheet'

/** Everything usePlay hands a shell. */
export type PlayApi = ReturnType<typeof usePlay>

export function rewardLabel(r: TendLineReward): string {
  if (r.unlock) return UNLOCK_NAME[r.unlock] ?? r.unlock
  if (r.goods) return r.goods.map(goodName).join(' + ')
  if (r.coins) return `${r.coins} coins`
  if (r.tasks) return r.tasks === 'any' ? 'Any free task' : `Free ${r.tasks.join(' / ')}`
  if (r.medal) return goodName(r.medal)
  if (r.wild) return 'Any good'
  if (r.doubleBadge) return 'Double a medal'
  return ''
}

export const TASK_NAME: Record<TendTask, string> = { tend: 'Tend', fish: 'Fish', mine: 'Mine', chop: 'Chop' }
const TASK_LIST: TendTask[] = ['tend', 'fish', 'mine', 'chop']

/** A gain in words, for a button. */
export function gainLabel(g: TendGain): string {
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

export const label: CSSProperties = { fontSize: 11, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase' }

export function Btn({ children, on, disabled, onClick, style, aria }: { children: ReactNode; on?: boolean; disabled?: boolean; onClick: () => void; style?: CSSProperties; aria?: string }) {
  return (
    <button type="button" aria-label={aria} disabled={disabled} onClick={onClick} style={{
      appearance: 'none', flex: 'none', minHeight: 44, minWidth: 44, padding: '0 12px', borderRadius: 10, cursor: disabled ? 'default' : 'pointer',
      fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
      background: on ? TEND.mint : TEND.fieldRaised, color: on ? TEND.field : TEND.paperText, opacity: disabled ? 0.4 : 1,
      border: `1.5px solid ${on ? TEND.mint : TEND.fieldEdge}`, ...style,
    }}>{children}</button>
  )
}

/** A panel that covers its parent (the tasks, the neighbor cards, the good picker). */
const cover: CSSProperties = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 4, background: TEND.field, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }

// ================================================================= the farm grid

export function FarmGrid({ sheet, picked, highlight, selectedDie, onTap }: {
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

// ================================================================= the tools (the field's foot)

/** The tool grid, six by two; `row` lays it out as one row that scrolls sideways (the short phone's Farm stop). */
export function ToolBelt({ play, sheet, disabled, row = false }: { play: PlayApi; sheet: TendSheet; disabled?: boolean; row?: boolean }) {
  const { mode, setMode, picked, setPicked, need, apply, doGrow, pickTool, isMode, empties, trellisLeft, animalLeft } = play
  const cell: CSSProperties = row ? { flex: 'none', minWidth: 56 } : {}
  const tool = (m: Mode, text: string, sub: string | null, off = false) => (
    <Btn key={text} on={isMode(m)} disabled={disabled || off} onClick={() => pickTool(m)} style={{ flexDirection: 'column', gap: 0, padding: '0 2px', minHeight: 46, minWidth: 0, fontSize: 11, whiteSpace: 'nowrap', ...cell }}>
      <span>{text}</span>
      {sub !== null && <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.8 }}>{sub}</span>}
    </Btn>
  )
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {(mode.k === 'till' || mode.k === 'ground') && (
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn style={{ flex: 1 }} on disabled={disabled || (mode.k === 'till' ? picked.length !== mode.budget : picked.length === 0)} onClick={apply}>Apply ({picked.length}/{need})</Btn>
          <Btn onClick={() => { setMode({ k: 'none' }); setPicked([]) }}>Cancel</Btn>
        </div>
      )}
      <div style={row ? { display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 } : { display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }} aria-label="Tools">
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
        <Btn disabled={disabled || !Object.keys(sheet.dice).length} onClick={doGrow} style={{ flexDirection: 'column', gap: 0, minHeight: 46, minWidth: 0, padding: '0 2px', fontSize: 12, background: TEND.leafDeep, color: TEND.paper, border: 0, ...cell }}>
          <span>Grow</span><span style={{ fontSize: 10, fontWeight: 700, opacity: 0.85 }}>phase</span>
        </Btn>
      </div>
    </div>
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

/** The cargo sheet's projects and badges (the Orders). */
export function OrdersList({ play, sheet }: { play: PlayApi; sheet: TendSheet }) {
  return (
    <>
      <div style={{ ...label, color: TEND.paperTextSoft, padding: '6px 2px 0' }}>Cargo sheet · projects</div>
      {CARGO_AREAS.filter((a) => !a.badge).map((a) => <AreaCard key={a.id} area={a} sheet={sheet} onCross={play.crossBox} />)}
      <div style={{ ...label, color: TEND.paperTextSoft, padding: '6px 2px 0' }}>Cargo sheet · badges (two lines each)</div>
      {CARGO_AREAS.filter((a) => a.badge).map((a) => <AreaCard key={a.id} area={a} sheet={sheet} onCross={play.crossBox} />)}
    </>
  )
}

/** The ledger, scrolling: the four tracks, the farm's cost areas, energy, then (unless `orders` is off) the Orders. */
export function LedgerList({ play, sheet, disabled, orders = true }: { play: PlayApi; sheet: TendSheet; disabled?: boolean; orders?: boolean }) {
  const { tapTrack, tapNeighbor, group, crossBox, energyBars, tapEnergy } = play
  return (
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
      {orders
        ? <OrdersList play={play} sheet={sheet} />
        : <div style={{ ...label, color: TEND.paperTextSoft, padding: '6px 2px 4px' }}>Orders (projects and badges) are at the Depot</div>}
    </div>
  )
}

// ================================================================= a good in hand

/** Where a good's choice leads: the farm (till, fence), the cargo manifest, or the Geode card. */
export type GoodGo = 'field' | 'cargo' | 'geode'

/**
 * What can be done with the good whose menu is open, for either look to draw: till (only a coin tills; `n` 0 means it
 * can't), fence, open a geode, sell, place in cargo (`n` boxes), drop. Each option's `run` does it.
 */
export interface GoodOption { key: 'till' | 'fence' | 'geode' | 'sell' | 'cargo' | 'drop'; n: number; off: boolean; run: () => void }

export function goodOptions(play: PlayApi, disabled: boolean | undefined, go: (to: GoodGo) => void): GoodOption[] {
  const { menuGood, menu, groundRow, empties, setMode, setPicked, closeMenu, setNote, dropAt, setPlace } = play
  if (!menuGood || menu === null) return []
  const out: GoodOption[] = []
  const item = TEND_ITEM_BY_ID[menuGood]
  if (groundRow) {
    out.push({ key: 'till', n: groundRow.tills ?? 0, off: !!disabled || empties === 0 || !groundRow.tills, run: () => { go('field'); setMode({ k: 'ground', good: menuGood, kind: 'till', budget: groundRow.tills! }); setPicked([]); closeMenu() } })
    out.push({ key: 'fence', n: groundRow.fences, off: !!disabled || empties === 0, run: () => { go('field'); setMode({ k: 'ground', good: menuGood, kind: 'fence', budget: groundRow.fences }); setPicked([]); closeMenu() } })
  }
  if (menuGood === 'geode') out.push({ key: 'geode', n: 0, off: !!disabled, run: () => { go('geode'); setNote(null); closeMenu() } })
  if (menuGood !== 'coin' && sellValue(menuGood) > 0) out.push({ key: 'sell', n: sellValue(menuGood), off: !!disabled, run: () => dropAt(menu, Array<string>(sellValue(menuGood)).fill('coin')) })
  if (item?.shape && item.family !== 'wood') out.push({ key: 'cargo', n: item.shape.flat().filter(Boolean).length, off: !!disabled, run: () => { setPlace({ itemId: menuGood, from: menu }); go('cargo'); closeMenu() } })
  out.push({ key: 'drop', n: 0, off: !!disabled, run: () => dropAt(menu) })
  return out
}

export function GoodMenu({ play, disabled, go, style }: { play: PlayApi; disabled?: boolean; go: (to: GoodGo) => void; style?: CSSProperties }) {
  const { menuGood, menu, groundRow, closeMenu } = play
  if (!menuGood || menu === null) return null
  const opts = goodOptions(play, disabled, go)
  const text = (o: GoodOption) => (o.key === 'till' ? `Till ${o.n}` : o.key === 'fence' ? `Fence up to ${o.n}` : o.key === 'geode' ? 'Open geode' : o.key === 'sell' ? `Sell for ${o.n}¢` : o.key === 'cargo' ? 'Place in cargo' : 'Drop')
  return (
    <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, zIndex: 3, boxShadow: '0 -6px 24px rgba(0,0,0,.45)', background: TEND.paper, color: TEND.ink, borderRadius: 12, padding: 10, border: `1.5px solid ${TEND.paperRule}`, display: 'flex', flexDirection: 'column', gap: 6, ...style }}>
      <div style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 16 }}>{goodName(menuGood)}</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {/* the ledger look shows Till only for a good that tills */}
        {opts.filter((o) => o.key !== 'till' || o.n > 0).map((o) => <Btn key={o.key} disabled={o.off} onClick={o.run}>{text(o)}</Btn>)}
        <Btn onClick={closeMenu}>Close</Btn>
      </div>
      {!groundRow && menuGood !== 'coin' && menuGood !== 'geode' && <div style={{ fontSize: 12, color: TEND.inkSoft, fontWeight: 600 }}>Tap a matching box in the Ledger to cross it out.</div>}
    </div>
  )
}

// ================================================================= the panels

/** One thing a task card lets you do now, for either look to draw: do a task, take a gain, skip the top, claim the bottom. */
export interface TaskAct { key: string; kind: 'do' | 'take' | 'skip' | 'claim'; task?: TendTask; n?: number; text: string; choice: boolean; off: boolean; run: () => void }

/** The top half's acts (none once it's done). */
export function topActs(play: PlayApi, sheet: TendSheet, card: TendTaskCard, i: number, work: TendWork | null, disabled?: boolean): TaskAct[] {
  const { doStart, doClaim, cur } = play
  const out: TaskAct[] = []
  card.top.forEach((t, ti) => {
    if (typeof t === 'string') {
      const n = actionsFor(sheet, t, false)
      out.push({ key: `${ti}`, kind: 'do', task: t, n, text: `Do ${TASK_NAME[t]} ×${n}`, choice: false, off: !!disabled || !!work, run: () => doStart(claimTop(cur, card, i, ti), `${TASK_NAME[t]} started.`) })
    } else if (gainNeedsChoice(t.gain)) {
      choicesOf(t.gain).forEach((lab, ci) => out.push({ key: `${ti}-${ci}`, kind: 'take', text: `Take ${lab}`, choice: true, off: !!disabled, run: () => doClaim(claimTop(cur, card, i, ti, ci), 'Taken.') }))
    } else {
      out.push({ key: `${ti}`, kind: 'take', text: `Take ${gainLabel(t.gain)}`, choice: false, off: !!disabled, run: () => doClaim(claimTop(cur, card, i, ti), 'Taken.') })
    }
  })
  if (card.condition) out.push({ key: 'skip', kind: 'skip', text: 'Skip the top', choice: false, off: !!disabled, run: () => doClaim(skipTop(cur, i), 'Top half skipped.') })
  return out
}

/** The bottom half's claim (one per choice), whether it can be claimed now. */
export function bottomActs(play: PlayApi, card: TendTaskCard, i: number, disabled?: boolean): TaskAct[] {
  const { doClaim, cur } = play
  if (!card.condition || !card.bottom) return []
  const ok = canClaimBottom(cur, card, i)
  if (gainNeedsChoice(card.bottom)) {
    return choicesOf(card.bottom).map((lab, ci) => ({ key: `${ci}`, kind: 'claim' as const, text: `Claim ${lab}`, choice: true, off: !!disabled || !ok, run: () => doClaim(claimBottom(cur, card, i, ci), 'Reward claimed.') }))
  }
  return [{ key: '0', kind: 'claim', text: `Claim ${gainLabel(card.bottom)}`, choice: false, off: !!disabled || !ok, run: () => doClaim(claimBottom(cur, card, i), 'Reward claimed.') }]
}

/** Why the bottom half can't be claimed yet (null when it can, or is done). */
export function bottomWhy(play: PlayApi, card: TendTaskCard, i: number, cards: string, work: TendWork | null): string | null {
  if (!card.condition || !card.bottom || bottomDone(cards, i) || canClaimBottom(play.cur, card, i)) return null
  return !topDone(cards, i) ? 'Do or skip the top half first.' : work ? 'Finish your task first.' : 'The condition isn’t met yet.'
}

/** The free tasks waiting, one act per task you could start ('any' gives four). */
export function freeActs(play: PlayApi, sheet: TendSheet, free: string[], work: TendWork | null, disabled?: boolean): Array<TaskAct & { any: boolean }> {
  const { doStart, cur } = play
  return free.flatMap((f, i) => (f === 'any' ? TASK_LIST : [f as TendTask]).map((t) => {
    const n = actionsFor(sheet, t, false)
    return {
      key: `${i}-${t}`, kind: 'do' as const, task: t, n, any: f === 'any', choice: false, text: `${f === 'any' ? 'Any: ' : 'Free '}${TASK_NAME[t]} ×${n}`, off: !!disabled || !!work,
      run: () => doStart(startTask({ ...cur, free: free.map((x, k) => (k === i ? t : x)) }, t, 'free'), `Free ${TASK_NAME[t]} task started.`),
    }
  }))
}

export function TasksPanel({ play, sheet, work, cards, free, picks, disabled }: {
  play: PlayApi; sheet: TendSheet; work: TendWork | null; cards: string; free: string[]; picks: string[]; disabled?: boolean
}) {
  const { edit, setEdit, setShowTasks } = play
  return (
    <div style={cover}>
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
              {freeActs(play, sheet, free, work, disabled).map((a) => <Btn key={a.key} disabled={a.off} onClick={a.run}>{a.text}</Btn>)}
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
                  {topActs(play, sheet, card, i, work, disabled).map((a) => <Btn key={a.key} disabled={a.off} onClick={a.run}>{a.text}</Btn>)}
                </div>
              ) : <div style={{ fontSize: 12, fontWeight: 700, color: TEND.mint }}>✓ Top half done</div>}
              {card.condition && card.bottom && (bottomDone(cards, i)
                ? <div style={{ fontSize: 12, fontWeight: 700, color: TEND.mint }}>✓ Reward claimed</div>
                : !bottomWhy(play, card, i, cards, work)
                  ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {bottomActs(play, card, i, disabled).map((a) => <Btn key={a.key} disabled={a.off} on onClick={a.run}>{a.text}</Btn>)}
                    </div>
                  )
                  : <div style={{ fontSize: 12, fontWeight: 600, color: TEND.paperTextSoft }}>{bottomWhy(play, card, i, cards, work)}</div>)}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function NeighborsPanel({ play, neighbors, disabled }: { play: PlayApi; neighbors: FarmNeighbors; disabled?: boolean }) {
  const { setShowNeighbors, giveCard } = play
  return (
    <div style={cover}>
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
  )
}

/** Edit only: place any good that has a shape. */
export function PickerPanel({ play }: { play: PlayApi }) {
  const { setPicker, setPlace } = play
  return (
    <div style={cover}>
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
  )
}
