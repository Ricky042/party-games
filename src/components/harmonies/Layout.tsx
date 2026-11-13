// Harmonies: the game screen's layout (final_A/harmonies/HANDOFF_HARMONIES.md §5.1, spec/harmonies-geometry.md §4).
// Layout 1, "the market above the board" (recommended): top strip, players, [notice], the supply, the card row,
// YOUR BOARD (all the height that's left), your cards, the tray. Nothing scrolls the page.
//
// layoutPlan() decides, from the screen's height, how big each part can be. It gives the board its comfortable size
// (hex 28–38 px) by stepping the other parts down, in this order, until the board fits:
//   1. the card row: full (92) → compact (76: no top value line)
//   2. your cards: full (88) → chips (48: glyph, ladder; tap for the card)
//   3. the notice: two lines (≤ 54) → one line (36, tap to read it all)
//   4. the dishes: 60 → 52
//   5. the card row: compact → chips (48: glyph, top value, ladder; tap a card for the large one)
// and never lets the board's hexes go under 26 px (a 52 × 45 tap target).
//
// While you place (you've taken your three tokens, until End turn) the dishes fold away: nothing on them can be
// tapped then. The card row moves up and the board grows into the space (up to 38 px hexes), the best of Layout 2
// with the cards still in view. The parts keep the variants they had while the dishes were open, so only the board's
// size changes; GameFrame animates it with transforms (FLIP), and the dishes fade out (pg-hm-fold, H11).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import type { BoardSide } from '../../types/harmonies'
import { Screen, ActionTray } from '../../design/components'
import { fitHexSize } from './hexGrid'
import { TRAY_PAD } from './HexBoard'

export const MIN_HEX = 26
export const GOOD_HEX = 28
export const MAX_HEX = 38

export type RowVariant = 'mini' | 'compact' | 'chip'
export type HeldVariant = 'held' | 'chip'
export type NoticeVariant = 'full' | 'line'
export interface LayoutPlan { dish: number; row: RowVariant; held: HeldVariant; notice: NoticeVariant; s: number }

/** Fixed heights (px) of everything but the board. */
export const PART_H = {
  strip: 48, players: 48, gapAfterPlayers: 6, noticeFull: 60, noticeLine: 42,
  supplyPad: 4, rowGap: 8, rowMini: 92, rowCompact: 72, rowChip: 48, held: 94, chip: 54, tray: 82, boardPad: 8,
} as const

export function layoutPlan(height: number, width: number, side: BoardSide, opts: { notice?: boolean; panel?: number; folded?: boolean; minHex?: number; maxHex?: number } = {}): LayoutPlan {
  const minHex = opts.minHex ?? MIN_HEX, maxHex = opts.maxHex ?? MAX_HEX
  const steps: Omit<LayoutPlan, 's'>[] = [
    { dish: 60, row: 'mini', held: 'held', notice: 'full' },
    { dish: 60, row: 'compact', held: 'held', notice: 'full' },
    { dish: 60, row: 'compact', held: 'chip', notice: 'full' },
    { dish: 60, row: 'compact', held: 'chip', notice: 'line' },
    { dish: 52, row: 'compact', held: 'chip', notice: 'line' },
    { dish: 52, row: 'chip', held: 'chip', notice: 'line' },
  ]
  const fit = (p: Omit<LayoutPlan, 's'>, folded = false) => {
    const rowH = p.row === 'mini' ? PART_H.rowMini : p.row === 'compact' ? PART_H.rowCompact : PART_H.rowChip
    const market = opts.panel ?? ((folded ? 0 : p.dish + PART_H.supplyPad + PART_H.rowGap) + rowH)
    const used = PART_H.strip + PART_H.players + PART_H.gapAfterPlayers + (opts.notice ? (p.notice === 'full' ? PART_H.noticeFull : PART_H.noticeLine) : 0)
      + market + (p.held === 'held' ? PART_H.held : PART_H.chip) + PART_H.tray + PART_H.boardPad
    return fitHexSize(side, width - 32 - TRAY_PAD * 2, height - used - TRAY_PAD * 2 - (opts.minHex !== undefined ? 8 : 0), maxHex)
  }
  // the variants come from the open layout, so folding the dishes only ever grows the board
  const open = steps.find(p => fit(p) >= GOOD_HEX) ?? steps[steps.length - 1]
  return { ...open, s: Math.max(minHex, fit(open, !!opts.folded && opts.panel === undefined)) }
}

function useBox<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, box] as const
}

const FOLD_MS = 260

function prefersReduced() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

/** FLIP: when `key` changes, each element starts at its old place and size (a transform) and eases to its new one. */
function useFlip(key: unknown, els: RefObject<HTMLElement | null>[]) {
  const last = useRef<(DOMRect | null)[]>([])
  const prevKey = useRef(key)
  useLayoutEffect(() => {
    const now = els.map(r => r.current?.getBoundingClientRect() ?? null)
    if (prevKey.current !== key && !prefersReduced()) {
      els.forEach((r, i) => {
        const el = r.current, a = last.current[i], b = now[i]
        if (!el || !a || !b || !b.width || !b.height) return
        const sx = a.width / b.width, sy = a.height / b.height
        const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2)
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01) return
        el.style.transition = 'none'
        el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`
        void el.offsetWidth
        el.style.transition = `transform ${FOLD_MS}ms cubic-bezier(.2,.7,.2,1)`
        el.style.transform = ''
      })
    }
    prevKey.current = key
    last.current = now
  })
}

export function GameFrame({ side, top, players, notice, supply, row, board, held, tray, yourTurn, overlay, panel, folded, minHex, maxHex }: {
  /** hex size limits: a watcher never taps the board, so it may be smaller than a tap target and larger than a player's */
  minHex?: number
  maxHex?: number
  side: BoardSide
  top: ReactNode
  players: ReactNode
  notice?: (v: NoticeVariant) => ReactNode
  supply: (dish: number) => ReactNode
  row: (v: RowVariant) => ReactNode
  /** the board, drawn at the fitted hex size */
  board: (s: number) => ReactNode
  held: (v: HeldVariant) => ReactNode
  tray: ReactNode
  yourTurn?: boolean
  /** replaces the supply and the row (e.g. "What scores here"); its height in px */
  panel?: { node: ReactNode; height: number }
  /** toasts, sheets */
  overlay?: ReactNode
  /** you're placing (tokens taken, until End turn): the dishes fold away and the board grows */
  folded?: boolean
}) {
  const [ref, box] = useBox<HTMLDivElement>()
  const isFolded = !!folded && !panel
  const plan = layoutPlan(box.h, box.w, side, { notice: !!notice, panel: panel?.height, folded: isFolded, minHex, maxHex })
  const open = layoutPlan(box.h, box.w, side, { notice: !!notice, panel: panel?.height, minHex, maxHex })
  // the dishes fade out over the card row as they fold (H11); they come back with the refill at End turn
  const [moving, setMoving] = useState<'fold' | 'unfold' | null>(null)
  const wasFolded = useRef(isFolded)
  useEffect(() => {
    if (isFolded === wasFolded.current) return
    wasFolded.current = isFolded
    if (prefersReduced()) return
    setMoving(isFolded ? 'fold' : 'unfold')
    const t = window.setTimeout(() => setMoving(null), FOLD_MS)
    return () => window.clearTimeout(t)
  }, [isFolded])
  const rowRef = useRef<HTMLDivElement | null>(null)
  const boardRef = useRef<HTMLDivElement | null>(null)
  useFlip(isFolded, [rowRef, boardRef])
  return (
    <Screen fixedHeight>
      <div ref={ref} style={{ position: 'absolute', left: 0, right: 0, top: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', bottom: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))', maxWidth: 480, visibility: 'hidden', pointerEvents: 'none' }} aria-hidden />
      {top}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 'none', paddingBottom: PART_H.gapAfterPlayers }}>
        {players}
        {notice?.(plan.notice)}
      </div>
      {box.h > 0 && (
        <>
          {panel ? <div style={{ height: panel.height, flex: 'none' }}>{panel.node}</div> : (
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: PART_H.rowGap, flex: 'none' }}>
              {isFolded
                ? moving === 'fold' && <div className="pg-hm-fold" aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, height: open.dish + PART_H.supplyPad, pointerEvents: 'none' }}>{supply(open.dish)}</div>
                : <div className={moving === 'unfold' ? 'pg-hm-unfold' : undefined} style={{ height: plan.dish + PART_H.supplyPad }}>{supply(plan.dish)}</div>}
              <div ref={rowRef} style={{ position: 'relative' }}>{row(plan.row)}</div>
            </div>
          )}
          <div data-part="board" style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: `${PART_H.boardPad / 2}px 0` }}>
            <div ref={boardRef} style={{ transformOrigin: '50% 50%' }}>{board(plan.s)}</div>
          </div>
          <div style={{ flex: 'none', paddingBottom: 6 }}>{held(plan.held)}</div>
        </>
      )}
      <ActionTray safeBottom yourTurn={yourTurn}>{tray}</ActionTray>
      {overlay}
    </Screen>
  )
}
