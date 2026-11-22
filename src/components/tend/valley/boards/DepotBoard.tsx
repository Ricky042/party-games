// Tend "Valley Road": the Depot stop's board, Zenith Depot (SPEC.md section 4, group 3; decision 377). A two-way switch
// inside the stop: Manifest | Orders.
// Manifest: the 8 x 12 cargo manifest in three stalls of four columns, painted on the depot's plum: "Stall N" and its
// points over each stall (underlined in the stall's family colour), the stall's rule under it, each row's free task
// mark in the left gutter (green once the row is full). Placed goods are pieces in their family tint with an ink outline
// and the good's icon on their middle box. Placing uses CargoView's useCargoPlacing unchanged: every box a turn of the
// good can cover gets a gold dot, a tapped box shows a dashed gold ghost, Rotate steps through the turns, Place calls
// usePlay's placeInCargo. A row filled for the first time glows gold across, its mark pops, and a gold "Free Tend task"
// pill flies to the task card in the hand (reduced motion: the glow fades, no flight).
// Orders: the nine projects as rows, then the nine badges as cards with a purple awning, each line its real boxes and
// the medal it gives. Tapping a line crosses it through usePlay's crossBox with the Shop's Stamp (stamp.tsx).
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CARGO_AREAS, MANIFEST_ROW_TASKS, MANIFEST_STALLS } from '../../../../data/tend/sheets'
import type { TendCostArea, TendLineReward } from '../../../../types/tendData'
import type { TendSheet } from '../../../../types/tend'
import { areaMarks, lineDone, lineStart } from '../../../../utils/tend/tendAreas'
import { payableSlots } from '../../../../utils/tend/tendShop'
import { MANIFEST_COLS, MANIFEST_ROWS } from '../../../../utils/tend/tendShapes'
import { badgePoints, earnedBadges, placedGoods, stallScores } from '../../../../utils/tend/tendSheet'
import { boxesFilled, labelCell, nearestRow, newlyPaidRows, outlineSides } from '../../../../utils/tend/tendDepot'
import { useCargoPlacing } from '../../CargoView'
import { goodName } from '../../Goods'
import { TASK_NAME, type PlayApi } from '../../SheetParts'
import { TEND_FONT } from '../../theme'
import { GoodIcon } from '../icons/GoodIcon'
import { TASK_ICON } from '../sheets/Sheets'
import { tendCue } from '../../sound'
import { arc, EASE, reduced } from '../motion'
import { FAMILY, TINT, VR, type Family } from '../palette'
import { Box, STAMP_CSS, useStamp } from './stamp'

export const DEPOT_BG = '#3A2850'
const CELL_BG = '#4A3661'
const SOFT = '#D9CBE6'
const DONE_BG = '#DDEBC8'
const UI = TEND_FONT.ui

export type DepotPage = 'manifest' | 'orders'

export function DepotBoard({ play, sheet, tray, disabled, page, onPage }: {
  play: PlayApi; sheet: TendSheet; tray: string[]; disabled?: boolean; page: DepotPage; onPage: (p: DepotPage) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 420 })
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={root} className="tv-depot" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: '6px 4px 0', color: VR.cream, fontFamily: UI }}>
      <style>{STAMP_CSS}</style>
      <div role="tablist" aria-label="Depot pages" style={{ flex: 'none', display: 'flex', gap: 3, padding: 3, borderRadius: 13, background: 'rgba(247,241,227,.16)', margin: '0 4px' }}>
        {(['manifest', 'orders'] as const).map((v) => (
          <button key={v} role="tab" aria-selected={page === v} type="button" onClick={() => onPage(v)} style={{
            appearance: 'none', flex: 1, minHeight: 44, borderRadius: 10, border: 0, cursor: 'pointer', fontFamily: UI, fontWeight: 800, fontSize: 15,
            background: page === v ? VR.cream : 'transparent', color: page === v ? VR.ink : SOFT,
          }}>{v === 'manifest' ? 'Manifest' : 'Orders'}</button>
        ))}
      </div>
      {page === 'manifest'
        ? <Manifest play={play} sheet={sheet} disabled={disabled} w={size.w} h={size.h} />
        : <Orders play={play} sheet={sheet} tray={tray} disabled={disabled} w={size.w} />}
    </div>
  )
}

// ================================================================= the manifest

interface Glow { key: number; row: number }

function Manifest({ play, sheet, disabled, w, h }: { play: PlayApi; sheet: TendSheet; disabled?: boolean; w: number; h: number }) {
  const { place, setPlace, placeInCargo, say, edit, setPicker } = play
  const { manifest, item, idx, setIdx, candidates, chosen, hint, preview, pieceOf, tap, reset, anchor } = useCargoPlacing({ sheet, place, disabled, say })
  const GUT = 30
  const M = Math.max(22, Math.min(34, Math.floor((w - 8 - GUT) / MANIFEST_COLS), Math.floor((h - 56 - 26 - 6) / MANIFEST_ROWS)))
  const gridW = GUT + MANIFEST_COLS * M
  const stalls = stallScores(sheet)
  const labelAt = new Map<string, string>()
  placedGoods(sheet).forEach((p) => { const [r, c] = labelCell(p.cells); labelAt.set(`${r},${c}`, p.itemId) })
  const ghostLabel = chosen ? labelCell(chosen) : null

  // ---------------------------------------------------------------- the full-row flourish
  const grid = useRef<HTMLDivElement>(null)
  const seenRows = useRef(sheet.rowsPaid)
  const [glows, setGlows] = useState<Glow[]>([])
  const [pills, setPills] = useState<Array<{ key: number; text: string; icon: string; x: number; y: number; to: DOMRect | null }>>([])
  useLayoutEffect(() => {
    const before = seenRows.current
    seenRows.current = sheet.rowsPaid
    const fresh = newlyPaidRows(before, sheet.rowsPaid)
    if (!fresh.length || !grid.current) return
    tendCue('rowDone')
    const g = grid.current.getBoundingClientRect()
    const card = grid.current.closest('.tv-stage')?.querySelector('[data-task-card]') ?? null
    const now = Date.now()
    setGlows((all) => [...all, ...fresh.map((row, i) => ({ key: now + i, row }))])
    setPills((all) => [...all, ...fresh.map((row, i) => ({
      key: now + i, text: `Free ${TASK_NAME[MANIFEST_ROW_TASKS[row]]} task`, icon: TASK_ICON[MANIFEST_ROW_TASKS[row]],
      x: g.left + g.width / 2, y: g.top + row * M + M / 2 + 2, to: card ? card.getBoundingClientRect() : null,
    }))])
    fresh.forEach((row) => {
      const mark = grid.current?.querySelector(`[data-row-mark="${row}"]`) as HTMLElement | null
      if (mark?.animate && !reduced()) mark.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 360, delay: 200, easing: EASE.land })
    })
  }, [sheet.rowsPaid]) // eslint-disable-line react-hooks/exhaustive-deps

  const cells: ReactNode[] = []
  for (let r = 0; r < MANIFEST_ROWS; r++) {
    for (let c = 0; c < MANIFEST_COLS; c++) {
      const k = `${r},${c}`
      const fam = manifest[r][c] as Family | ''
      const sides = outlineSides(pieceOf, r, c)
      const lab = labelAt.get(k)
      const b = (on: boolean) => (on ? `2px solid ${VR.ink}` : '0')
      cells.push(
        <button key={k} type="button" onClick={() => tap(r, c)} disabled={disabled}
          aria-label={`Row ${r + 1}, column ${c + 1}${fam ? `, ${lab ? goodName(lab) : 'filled'}` : hint.has(k) ? ', fits here' : ''}`}
          style={{
            appearance: 'none', position: 'absolute', left: GUT + c * M, top: r * M, width: M, height: M, padding: 0, boxSizing: 'border-box', cursor: disabled ? 'default' : 'pointer',
            display: 'grid', placeItems: 'center', background: fam ? TINT[fam] : CELL_BG,
            border: 0, borderTop: fam ? b(sides.top) : 0, borderRight: fam ? b(sides.right) : 0, borderBottom: fam ? b(sides.bottom) : 0, borderLeft: fam ? b(sides.left) : 0,
            boxShadow: fam ? undefined : 'inset 0 0 0 1px rgba(247,241,227,.16)',
          }}>
          {lab && <GoodIcon id={lab} size={Math.round(M * 0.76)} label="" />}
          {!fam && hint.has(k) && !preview.has(k) && <i aria-hidden style={{ width: 7, height: 7, borderRadius: 4, background: VR.gold, opacity: 0.85 }} />}
        </button>,
      )
    }
  }
  const ghostSet = new Set(chosen?.map(([r, c]) => `${r},${c}`) ?? [])
  const ghost = (chosen ?? []).map(([r, c]) => {
    const on = (rr: number, cc: number) => !ghostSet.has(`${rr},${cc}`)
    const b = (x: boolean) => (x ? `2px dashed ${VR.gold}` : '0')
    const isLab = ghostLabel && ghostLabel[0] === r && ghostLabel[1] === c
    return (
      <span key={`g${r},${c}`} aria-hidden style={{
        position: 'absolute', left: GUT + c * M, top: r * M, width: M, height: M, boxSizing: 'border-box', pointerEvents: 'none', display: 'grid', placeItems: 'center',
        background: 'rgba(255,226,122,.3)', borderTop: b(on(r - 1, c)), borderRight: b(on(r, c + 1)), borderBottom: b(on(r + 1, c)), borderLeft: b(on(r, c - 1)),
      }}>{isLab && item && <GoodIcon id={item.id} size={Math.round(M * 0.76)} label="" />}</span>
    )
  })

  const near = nearestRow(manifest)
  const filled = boxesFilled(manifest)
  const placing = !!(place && item)
  const compact = h < 440
  const boxN = item?.shape ? item.shape.flat().filter(Boolean).length : 0
  const ways = anchor && candidates.length ? `${(idx % candidates.length) + 1} of ${candidates.length} way${candidates.length === 1 ? '' : 's'}` : hint.size ? 'tap a dotted box' : 'no room for it'
  const panelBtn = (kind: 'go' | 'quiet', off: boolean): CSSProperties => ({
    appearance: 'none', minHeight: 44, padding: '0 14px', borderRadius: 12, border: 0, cursor: off ? 'default' : 'pointer', opacity: off ? 0.45 : 1, fontFamily: UI, fontWeight: 800, fontSize: 15,
    background: kind === 'go' ? VR.gold : 'rgba(247,241,227,.16)', color: kind === 'go' ? VR.ink : VR.cream, boxShadow: kind === 'go' && !off ? `0 3px 0 ${VR.goldShadow}` : 'none', whiteSpace: 'nowrap',
  })

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 10 }}>
      <div style={{ width: gridW, margin: '0 auto', position: 'relative' }}>
        {/* the stall heads */}
        <div style={{ position: 'relative', height: 24 }}>
          {MANIFEST_STALLS.map((s, i) => (
            <div key={i} style={{
              position: 'absolute', left: GUT + s.cols[0] * M + 1, width: 4 * M - 2, top: 2, height: 20, boxSizing: 'border-box', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '0 3px', borderBottom: `2px solid ${FAMILY[s.family]}`, fontWeight: 800, fontSize: 12, whiteSpace: 'nowrap',
            }}><span>Stall {i + 1}</span><span>{stalls[i]} pts</span></div>
          ))}
        </div>
        {/* the grid */}
        <div ref={grid} role="group" aria-label="Cargo manifest" style={{ position: 'relative', height: MANIFEST_ROWS * M, touchAction: 'manipulation' }}>
          {MANIFEST_ROW_TASKS.map((t, r) => {
            const paid = sheet.rowsPaid[r] === '1'
            return (
              <span key={r} data-row-mark={r} aria-label={`Row ${r + 1}: a free ${TASK_NAME[t]} task${paid ? ', earned' : ''}`} role="img" style={{
                position: 'absolute', left: 0, top: r * M + 1, width: GUT - 4, height: M - 2, borderRadius: 7, display: 'grid', placeItems: 'center',
                background: paid ? FAMILY.farm : 'rgba(247,241,227,.14)',
              }}><GoodIcon id={TASK_ICON[t]} size={Math.min(18, M - 8)} label="" /></span>
            )
          })}
          {cells}
          {ghost}
          {[4, 8].map((x) => <i key={x} aria-hidden style={{ position: 'absolute', left: GUT + x * M - 1.5, top: 0, width: 3, height: MANIFEST_ROWS * M, background: VR.cream, pointerEvents: 'none' }} />)}
          {glows.map((g) => <RowGlow key={g.key} left={GUT} top={g.row * M} width={MANIFEST_COLS * M} height={M} onDone={() => setGlows((all) => all.filter((x) => x.key !== g.key))} />)}
        </div>
        {/* the stall rules */}
        <div style={{ position: 'relative', height: 34 }}>
          {MANIFEST_STALLS.map((s, i) => (
            <div key={i} style={{ position: 'absolute', left: GUT + s.cols[0] * M, width: 4 * M, top: 4, textAlign: 'center', fontSize: 12, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap' }}>
              <span style={{ color: FAMILY[s.family], fontWeight: 800 }}>{s.family} boxes ×{s.value}</span><br />others 1 each
            </div>
          ))}
        </div>
      </div>

      {/* the panel */}
      {!placing && (
        <div style={{ margin: '8px 6px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3 }}>
            Tap a good in your hand, then Place in cargo. A full row gives the free task on its left.
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontWeight: 800, fontSize: 13 }}>
            {near && <span>Row {near.row + 1} · {near.filled} of {MANIFEST_COLS}</span>}
            <span>Boxes filled {filled} of {MANIFEST_ROWS * MANIFEST_COLS}</span>
            <span>Badges {badgePoints(sheet)} pts</span>
          </div>
          {edit && <button type="button" disabled={disabled} onClick={() => setPicker(true)} style={{ ...panelBtn('go', !!disabled), alignSelf: 'flex-start' }}>Place a good…</button>}
        </div>
      )}
      </div>
      {/* placing: the buttons stay in view under the scrolling manifest; a short board drops the text line (the status line says it) */}
      {placing && (
        <div style={{ flex: 'none', padding: '6px 6px 8px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!compact && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15, lineHeight: 1.2 }}>
              <GoodIcon id={item!.id} size={30} label="" />
              <span>{goodName(item!.id)} · {boxN} box{boxN === 1 ? '' : 'es'}{' · '}{ways}</span>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {compact && <GoodIcon id={item!.id} size={30} label={goodName(item!.id)} />}
            <button type="button" disabled={candidates.length < 2} onClick={() => setIdx(idx + 1)} style={panelBtn('quiet', candidates.length < 2)}>Rotate ↻</button>
            <button type="button" disabled={!chosen || disabled} onClick={() => { placeInCargo(chosen!); reset() }} style={{ ...panelBtn('go', !chosen || !!disabled), flex: 1 }}>Place</button>
            <button type="button" onClick={() => { reset(); setPlace(null) }} style={panelBtn('quiet', false)}>Cancel</button>
          </div>
        </div>
      )}
      {pills.length > 0 && createPortal(
        <>{pills.map(({ key, ...p }) => <FreePill key={key} {...p} onDone={() => setPills((all) => all.filter((x) => x.key !== key))} />)}</>,
        document.body,
      )}
    </div>
  )
}

/** A gold glow running across a row that just filled (700 ms); reduced motion: a short fade. */
function RowGlow({ left, top, width, height, onDone }: { left: number; top: number; width: number; height: number; onDone: () => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el?.animate) { onDone(); return }
    const a = reduced()
      ? el.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 360 })
      : el.animate([{ transform: 'translateX(-60%)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.75 }, { transform: 'translateX(60%)', opacity: 0 }], { duration: 900, easing: EASE.settle })
    a.finished.then(onDone, onDone)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span aria-hidden style={{ position: 'absolute', left, top, width, height, overflow: 'hidden', pointerEvents: 'none', borderRadius: 4, boxShadow: `inset 0 0 0 2px ${VR.gold}` }}>
      <span ref={ref} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg,transparent,rgba(255,226,122,.75),transparent)' }} />
    </span>
  )
}

/** The gold "Free Tend task" pill: pops at the row, then arcs to the task card in the hand. Reduced motion: fades in place. */
function FreePill({ text, icon, x, y, to, onDone }: { text: string; icon: string; x: number; y: number; to: DOMRect | null; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el?.animate) { onDone(); return }
    if (reduced() || !to) {
      el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 1400, fill: 'forwards' }).finished.then(onDone, onDone)
      return
    }
    const r = el.getBoundingClientRect()
    const dx = to.left + to.width / 2 - (r.left + r.width / 2), dy = to.top + to.height / 2 - (r.top + r.height / 2)
    el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 320, delay: 200, easing: EASE.land, fill: 'backwards' })
    const fly = el.animate(arc(dx, dy, 70, 1, 0.6, 12), { duration: 560, delay: 1000, easing: EASE.settle, fill: 'forwards' })
    fly.finished.then(onDone, onDone)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ position: 'fixed', left: x, top: y, transform: 'translate(-50%,-50%)', zIndex: 1000, pointerEvents: 'none' }}>
      <div ref={ref} role="status" style={{
        display: 'flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 11, background: VR.gold, color: VR.ink, fontFamily: UI, fontWeight: 800, fontSize: 13,
        boxShadow: `0 3px 0 ${VR.goldShadow}`, whiteSpace: 'nowrap', border: `1.5px solid ${VR.ink}`,
      }}><GoodIcon id={icon} size={18} label="" />{text}</div>
    </div>
  )
}

// ================================================================= the orders

function rewardOf(r: TendLineReward): ReactNode {
  if (r.goods) return <>{r.goods.map((g, i) => <GoodIcon key={i} id={g} size={24} />)}</>
  if (r.medal) return <GoodIcon id={r.medal} size={22} />
  if (r.wild) return <><GoodIcon id="wild" size={22} label="" />wild</>
  if (r.tasks) return r.tasks === 'any' ? 'free task' : `free ${r.tasks.map((t) => TASK_NAME[t as keyof typeof TASK_NAME] ?? t).join(' / ')}`
  if (r.doubleBadge) return 'doubles a badge'
  if (r.coins) return <>{r.coins}<GoodIcon id="coin" size={20} /></>
  return null
}

function Orders({ play, sheet, tray, disabled, w }: { play: PlayApi; sheet: TendSheet; tray: string[]; disabled?: boolean; w: number }) {
  const root = useRef<HTMLDivElement>(null)
  const { crossBox, edit } = play
  const stamp = useStamp(root, CARGO_AREAS, sheet)
  const tapLine = (a: TendCostArea, line: number) => { if (!disabled) stamp.tapLine(a, line, tray, crossBox) }
  const inner = w - 20
  const narrow = inner < 350
  const colW = (inner - 8) / 2
  const bx = Math.max(24, Math.min(30, Math.floor((colW - 14 - 24 - 12) / 3)))
  const earned = new Set(earnedBadges(sheet).map((b) => b.id))
  const sect: CSSProperties = { fontWeight: 800, fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: SOFT, margin: '4px 2px 0' }

  const boxes = (a: TendCostArea, li: number, size: number) => {
    const marks = areaMarks(sheet, a)
    const start = lineStart(a, li)
    const can = new Set(payableSlots(sheet, tray, a, li))
    return a.lines[li].slots.map((g, s) => <Box key={s} id={`${a.id}:${start + s}`} good={g} size={size} state={marks[start + s] === '1' ? 'x' : can.has(s) && !disabled ? 'can' : 'open'} />)
  }
  const lineLabel = (a: TendCostArea, li: number) => `${a.title}${a.lines.length > 1 ? `, line ${li + 1}` : ''}: ${a.lines[li].slots.map(goodName).join(', ')}`

  return (
    <div ref={root} style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: '0 6px 14px', display: 'flex', flexDirection: 'column', gap: 6, color: VR.ink }}>
      <div style={sect}>Projects · once each</div>
      {CARGO_AREAS.filter((a) => !a.badge).map((a) => {
        const full = lineDone(sheet, a, 0)
        return (
          <button key={a.id} type="button" disabled={disabled || full} onClick={() => tapLine(a, 0)} aria-label={`${lineLabel(a, 0)}${full ? ', done' : ''}`} style={{
            appearance: 'none', display: 'flex', alignItems: 'center', gap: 3, width: '100%', minHeight: 46, padding: '4px 6px', borderRadius: 9, border: `1.5px solid ${VR.ink}`,
            background: full ? DONE_BG : VR.cream, color: VR.ink, cursor: disabled || full ? 'default' : 'pointer', textAlign: 'left', fontFamily: UI,
          }}>
            <span style={{ width: narrow ? 96 : 112, flex: 'none', fontWeight: 800, fontSize: 13, lineHeight: 1.05 }}>{a.title}</span>
            {boxes(a, 0, 30)}
            <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 3, fontWeight: 800, fontSize: 12, lineHeight: 1.05, textAlign: 'right', minWidth: 0 }}>
              {rewardOf(a.lines[0].reward)}
              {full && <GoodIcon id="check" size={16} label="done" />}
            </span>
          </button>
        )
      })}

      <div style={{ ...sect, marginTop: 8 }}>Badges · two lines earn one</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {CARGO_AREAS.filter((a) => a.badge).map((a) => {
          const won = earned.has(a.id)
          return (
            <div key={a.id} style={{ borderRadius: 10, background: VR.cream, border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${VR.ink}`, overflow: 'hidden', minWidth: 0 }}>
              <div style={{
                height: 26, background: FAMILY.badge, color: VR.cream, fontWeight: 800, fontSize: 14, lineHeight: '25px', padding: '0 8px', borderBottom: `1.5px solid ${VR.ink}`,
                display: 'flex', justifyContent: 'space-between', gap: 6, whiteSpace: 'nowrap',
              }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.title}</span>
                <small style={{ fontSize: 12, fontWeight: 800, color: won ? VR.gold : VR.cream }}>{won ? '★ ' : ''}{a.badge!.points} pts</small>
              </div>
              <div style={{ padding: '2px 0 4px' }}>
                {a.lines.map((line, li) => {
                  const full = lineDone(sheet, a, li)
                  return (
                    <button key={li} type="button" disabled={disabled || full} onClick={() => tapLine(a, li)} aria-label={`${lineLabel(a, li)} for ${goodName(line.reward.medal ?? '')}${full ? ', done' : ''}`} style={{
                      appearance: 'none', display: 'flex', alignItems: 'center', gap: 3, width: '100%', minHeight: 44, padding: '3px 6px', border: 0, background: 'none', cursor: disabled || full ? 'default' : 'pointer',
                    }}>
                      {boxes(a, li, bx)}
                      <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 2, flex: 'none' }}>
                        {line.reward.medal && <GoodIcon id={line.reward.medal} size={22} label="" />}
                        {full && <GoodIcon id="check" size={14} label="done" />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {edit && <div style={{ fontSize: 12, fontWeight: 700, color: SOFT }}>Edit is on: a tapped line crosses its next box even with nothing in hand.</div>}
      {stamp.layer}
    </div>
  )
}
