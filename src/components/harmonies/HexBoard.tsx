// Harmonies: a player's board (final_A/harmonies/HANDOFF_HARMONIES.md §5.3, spec/harmonies-geometry.md §2–3).
// Presentational only: it draws the spaces, the stacks, the cubes and whatever the screen says to highlight.
// It knows nothing about the rules; the screen passes `marks` (legal / match / …) and `onSpace`.
//
//   <HexBoard side="A" board={me.board} s={30} marks={legal} onSpace={place} />
//
// One <svg> draws every hex and stack (cheap on a mid-range phone); a layer of hex-shaped <button>s on top takes
// the taps (each ≥ 44 × 44: a hex is 2s × 1.73s, so s ≥ 26). Buttons exist only when `onSpace` is set.

import { useMemo } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { BoardSide, Space } from '../../types/harmonies'
import { C, T } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { boardLayout, hexPath } from './hexGrid'
import { StackGlyph, stackGeometry, topY, Cube } from './TokenStack'
import { BOARD, stackName, TOKENS } from './art'

/** How a space is marked right now. */
export type SpaceMark =
  | 'legal'      // the selected token may go here: a dashed accent ring
  | 'blocked'    // it may not (while a token is selected): the space dims
  | 'match'      // part of a matching habitat for the chosen card: a solid accent ring
  | 'animal'     // the match's animal space: solid ring + the ghost cube (tap to place the cube)
  | 'placed'     // placed this turn: a Chalk ring
  | 'scored'     // end of game: this space scored (with a label)
  | 'faded'      // end of game: didn't score in the category being shown

export interface BoardOverlay {
  /** a polyline through space centres (the longest river), drawn under the stacks */
  river?: number[]
  /** groups of spaces outlined together (fields, islands) */
  groups?: { spaces: number[]; label?: string }[]
  /** small number plates over stacks ("+7") */
  labels?: Record<number, string>
}

export interface HexBoardProps {
  side: BoardSide
  board: Space[]
  /** hex size, centre to corner */
  s: number
  marks?: Record<number, SpaceMark>
  onSpace?: (index: number) => void
  /** a token being placed: drawn faded on the space under the finger */
  preview?: { index: number; colour: Space['stack'][number] }
  overlay?: BoardOverlay
  /** the tray round the board (off for the mini boards in the strip) */
  tray?: boolean
  /** accessible name of the whole board, e.g. "Your board" */
  label?: string
  /** per-space className (motion: the space a token just landed on) */
  spaceClass?: Record<number, string>
  style?: CSSProperties
  children?: ReactNode
}

export const TRAY_PAD = 8

export function HexBoard({ side, board, s, marks = {}, onSpace, preview, overlay, tray = true, label, spaceClass = {}, style, children }: HexBoardProps) {
  const { lamp } = useGameTheme()
  const L = useMemo(() => boardLayout(side, s), [side, s])
  const pad = tray ? TRAY_PAD : 1
  const W = L.width + pad * 2, H = L.height + pad * 2
  const hex = hexPath(s, Math.max(1, s * 0.06))
  const ring = hexPath(s, Math.max(2, s * 0.1))
  const g = stackGeometry(s)
  const mini = s < 13
  const anyBlocked = Object.values(marks).some(m => m === 'blocked')

  return (
    <div role="group" aria-label={label} style={{ position: 'relative', width: W, height: H, flex: 'none', ...style }}>
      <svg width={W} height={H} viewBox={`${-pad} ${-pad} ${W} ${H}`} style={{ display: 'block', overflow: 'visible' }} aria-hidden>
        {tray && <rect x={-pad} y={-pad} width={W} height={H} rx={12} fill={BOARD.frame} />}
        {tray && <rect x={-pad + 2} y={-pad + 2} width={W - 4} height={H - 4} rx={10} fill={BOARD.face} />}
        {/* sockets */}
        {L.spaces.map(sp => (
          <path key={`s${sp.i}`} d={hex} transform={`translate(${sp.x} ${sp.y})`} fill={BOARD.socket} stroke={BOARD.socketRim} strokeWidth={1} />
        ))}
        {/* the river, under the stacks */}
        {overlay?.river && overlay.river.length > 1 && (
          <path d={'M' + overlay.river.map(i => `${L.spaces[i].x} ${L.spaces[i].y + g.ry * 0.2}`).join('L')}
            fill="none" stroke={TOKENS.water.top} strokeOpacity={0.55} strokeWidth={s * 0.5} strokeLinecap="round" strokeLinejoin="round" />
        )}
        {/* ring marks under the stacks */}
        {L.spaces.map(sp => {
          const m = marks[sp.i]
          if (!m || m === 'blocked' || m === 'faded' || m === 'scored') return null
          const col = m === 'placed' ? C.chalk : lamp.accent
          return (
            <g key={`m${sp.i}`} transform={`translate(${sp.x} ${sp.y})`}>
              <path d={ring} fill={m === 'legal' ? 'transparent' : col} fillOpacity={m === 'legal' ? 0 : 0.16}
                stroke={col} strokeWidth={m === 'legal' ? 2 : 2.5} strokeDasharray={m === 'legal' ? `${s * 0.22} ${s * 0.14}` : undefined} />
            </g>
          )
        })}
        {/* stacks */}
        {L.spaces.map(sp => {
          const space = board[sp.i] ?? { stack: [] }
          const m = marks[sp.i]
          const dim = (anyBlocked && m === 'blocked') || m === 'faded'
          const pv = preview?.index === sp.i ? preview.colour : undefined
          return (
            <g key={`t${sp.i}`} opacity={dim ? 0.38 : 1} className={spaceClass[sp.i]}>
              <StackGlyph stack={space.stack} s={s} x={sp.x} y={sp.y} cube={!!space.cube} preview={pv} rim={0.55} />
              {m === 'animal' && !mini && (
                <Cube cx={sp.x} cy={sp.y + (space.stack.length ? topY(g, space.stack.length) : 0) - g.ry * 0.15} e={s * 0.27} ghost />
              )}
            </g>
          )
        })}
        {/* group outlines (fields, islands) over the stacks */}
        {overlay?.groups?.map((grp, k) => (
          <g key={`g${k}`}>
            {grp.spaces.map(i => <path key={i} d={hexPath(s, 1.5)} transform={`translate(${L.spaces[i].x} ${L.spaces[i].y})`} fill="none" stroke={C.chalk} strokeWidth={2} strokeDasharray="5 3" />)}
          </g>
        ))}
      </svg>
      {/* number plates (end-of-game breakdown) */}
      {overlay?.labels && Object.entries(overlay.labels).map(([i, text]) => {
        const sp = L.spaces[+i]
        const n = board[+i]?.stack.length ?? 0
        const y = sp.y + (n ? topY(g, n) : 0) - g.ry - 10 + pad
        return (
          <span key={i} aria-hidden style={{ position: 'absolute', left: sp.x + pad, top: y, transform: 'translate(-50%, -50%)', ...T.small, fontSize: 12, lineHeight: '16px', fontWeight: 700,
            padding: '0 5px', borderRadius: 999, background: C.chalk, color: C.ink, whiteSpace: 'nowrap', boxShadow: `0 1px 0 rgba(0,0,0,.4)` }}>{text}</span>
        )
      })}
      {overlay?.groups?.map((grp, k) => grp.label && (() => {
        const sp = L.spaces[grp.spaces[0]]
        return <span key={`gl${k}`} aria-hidden style={{ position: 'absolute', left: sp.x + pad - s * 0.9, top: sp.y + pad - s * 0.95, ...T.small, fontSize: 12, lineHeight: '16px', fontWeight: 700, padding: '0 5px', borderRadius: 999, background: C.chalk, color: C.ink }}>{grp.label}</span>
      })())}
      {/* the tap layer */}
      {onSpace && L.spaces.map(sp => {
        const space = board[sp.i] ?? { stack: [] }
        const m = marks[sp.i]
        const what = stackName(space.stack) + (space.cube ? ', with an animal' : '')
        const state = m === 'legal' ? '. You can place here' : m === 'blocked' ? '. Not here' : m === 'animal' ? '. Place the animal here' : m === 'match' ? '. Part of the habitat' : ''
        return (
          <button key={`b${sp.i}`} type="button" data-hm={'space:' + sp.i} data-mark={m} data-sfx="none" className="pg-focus pg-hm-space" onClick={() => onSpace(sp.i)}
            aria-label={`Space ${sp.i + 1}: ${what}${state}`} aria-disabled={m === 'blocked' || undefined}
            style={{ position: 'absolute', left: sp.x + pad - s, top: sp.y + pad - (Math.sqrt(3) * s) / 2, width: 2 * s, height: Math.sqrt(3) * s,
              clipPath: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)', background: 'transparent', touchAction: 'manipulation',
              cursor: m === 'blocked' ? 'default' : 'pointer' }} />
        )
      })}
      {children}
    </div>
  )
}

/** A whole board, small, for the player strip and the end screen (no tray, no taps). */
export function MiniBoard({ side, board, s = 9, label }: { side: BoardSide; board: Space[]; s?: number; label?: string }) {
  const L = boardLayout(side, s)
  return (
    <svg width={L.width} height={L.height} viewBox={`0 0 ${L.width} ${L.height}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ display: 'block', flex: 'none' }}>
      {L.spaces.map(sp => <StackGlyph key={sp.i} stack={board[sp.i]?.stack ?? []} s={s} x={sp.x} y={sp.y} cube={!!board[sp.i]?.cube} />)}
    </svg>
  )
}

/** The board's size in px for a hex size (tray included). */
export function boardBox(side: BoardSide, s: number, tray = true): { w: number; h: number } {
  const L = boardLayout(side, s)
  const p = tray ? TRAY_PAD * 2 : 2
  return { w: L.width + p, h: L.height + p }
}

