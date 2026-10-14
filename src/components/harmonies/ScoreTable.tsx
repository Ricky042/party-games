// Harmonies: the end-of-game tally (final_A/harmonies/HANDOFF_HARMONIES.md §6.1).
// A table that fits up to six players on a phone (five and six since #127): a row per category, a column per player, the total underneath.
// The tally counts up one category at a time (`shown` rows are filled; the next one counts, class pg-hm-count).
// The winner's column is marked by its total plate (Chalk, with a laurel) and the word "Winner"; ties say "Tied".

import type { ReactNode } from 'react'
import type { BoardSide, TokenColour } from '../../types/harmonies'
import { C, T, chalkA } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { StackIcon, Cube } from './TokenStack'
import { AnimalGlyph } from './Cards'
import { PlayerAvatar } from './Table'
import type { SeatView } from './Table'

export type Category = 'trees' | 'mountains' | 'fields' | 'buildings' | 'water' | 'animals' | 'spirit'
export const CATEGORIES: Category[] = ['trees', 'mountains', 'fields', 'buildings', 'water', 'animals', 'spirit']

export function categoryName(c: Category, side: BoardSide): string {
  switch (c) {
    case 'trees': return 'Trees'
    case 'mountains': return 'Mountains'
    case 'fields': return 'Fields'
    case 'buildings': return 'Buildings'
    case 'water': return side === 'A' ? 'River' : 'Islands'
    case 'animals': return 'Animals'
    case 'spirit': return 'Spirit'
  }
}

const ICON_STACK: Partial<Record<Category, TokenColour[]>> = {
  trees: ['trunk', 'foliage'], mountains: ['mountain', 'mountain'], fields: ['field'], buildings: ['mountain', 'building'], water: ['water'],
}

export function CategoryIcon({ c, size = 26 }: { c: Category; size?: number }) {
  const st = ICON_STACK[c]
  if (st) return <StackIcon stack={st} s={size / 2} socket={false} label="" />
  if (c === 'animals') return <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} aria-hidden style={{ display: 'block' }}><Cube cx={0} cy={0} e={size * 0.34} /></svg>
  return <span style={{ display: 'flex', width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><AnimalGlyph glyph="stag" size={20} color={C.chalk} /></span>
}

export interface TallyColumn { seat: SeatView; scores: Partial<Record<Category, number>>; total: number }

const Laurel = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 20c-4-1-7-4.5-7-9.5M12 20c4-1 7-4.5 7-9.5M5 10.5c1.5.3 2.6 1.3 3 2.8M4.5 6.5c1.4.6 2.2 1.7 2.3 3.2M19 10.5c-1.5.3-2.6 1.3-3 2.8M19.5 6.5c-1.4.6-2.2 1.7-2.3 3.2M12 20v2" />
  </svg>
)

/** The tally. `shown`: how many category rows are counted so far (all of them = the final table). */
export function ScoreTable({ side, columns, categories, shown = categories.length, counting, onOpen }: {
  side: BoardSide
  columns: TallyColumn[]
  categories: Category[]
  shown?: number
  /** the row currently counting up (its cells get .pg-hm-count) */
  counting?: number
  /** tap a player's column head to see their scored board */
  onOpen?: (id: string) => void
}) {
  const { lamp } = useGameTheme()
  const done = shown >= categories.length
  const best = Math.max(...columns.map(c => c.total))
  const winners = done ? columns.filter(c => c.total === best).map(c => c.seat.id) : []
  const tie = winners.length > 1
  const col = `repeat(${columns.length}, minmax(0, 1fr))`
  const many = columns.length > 4   // five or six players (#127): a narrower label column and narrower heads
  const cell = (children: ReactNode, key: string, extra?: React.CSSProperties) =>
    <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', ...extra }}>{children}</div>
  return (
    <div role="table" aria-label="Scores" style={{ display: 'grid', gridTemplateColumns: `${many ? 80 : 104}px ${col}`, rowGap: 0, columnGap: 4 }}>
      <div role="row" style={{ display: 'contents' }}>
        <div role="columnheader" style={{ ...T.small, color: chalkA(0.75), alignSelf: 'end', paddingBottom: 6 }}>{side === 'A' ? 'Side A' : 'Side B'}</div>
        {columns.map(c => (
          <div role="columnheader" key={c.seat.id} style={{ display: 'flex', justifyContent: 'center' }}>
            <button type="button" className="pg-focus" onClick={() => onOpen?.(c.seat.id)} aria-label={`${c.seat.you ? 'Your' : `${c.seat.name}'s`} board, with what scored`}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '4px 2px 6px', minWidth: many ? 36 : 44, minHeight: 44, background: 'transparent' }}>
              <PlayerAvatar seat={{ ...c.seat, playing: false }} size={28} />
              <span style={{ ...T.small, fontSize: 12, lineHeight: '14px', fontWeight: 620, color: C.chalk, maxWidth: many ? 40 : 64, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.seat.you ? 'You' : c.seat.name}</span>
            </button>
          </div>
        ))}
      </div>
      {categories.map((k, r) => (
        <div role="row" key={k} style={{ display: 'contents' }}>
          <div role="rowheader" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 38, borderTop: `1px solid ${chalkA(0.08)}` }}>
            <CategoryIcon c={k} />
            <span style={{ ...T.label, color: r < shown ? C.chalk : chalkA(0.55) }}>{categoryName(k, side)}</span>
          </div>
          {columns.map(c => cell(
            r < shown
              ? <span className={counting === r ? 'pg-hm-count' : undefined} style={{ ...T.tally, fontSize: 18, lineHeight: '22px', color: C.chalk }}>{c.scores[k] ?? 0}</span>
              : <span aria-label="not counted yet" style={{ width: 14, height: 2, background: chalkA(0.25), borderRadius: 1 }} />,
            `${k}-${c.seat.id}`, { height: 38, borderTop: `1px solid ${chalkA(0.08)}` }))}
        </div>
      ))}
      <div role="row" style={{ display: 'contents' }}>
        <div role="rowheader" style={{ ...T.lead, color: C.chalk, display: 'flex', alignItems: 'center', height: 52, borderTop: `2px solid ${chalkA(0.3)}` }}>Total</div>
        {columns.map(c => {
          const win = winners.includes(c.seat.id)
          return cell(
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <span style={{ ...T.tally, fontSize: 22, lineHeight: '26px', minWidth: 46, textAlign: 'center', padding: '2px 6px', borderRadius: 8,
                background: win ? C.chalk : 'transparent', color: win ? C.ink : done ? C.chalk : chalkA(0.55) }}>{done ? c.total : '…'}</span>
              {win && <span style={{ display: 'flex', alignItems: 'center', gap: 3, ...T.small, fontSize: 12, lineHeight: '14px', fontWeight: 700, color: lamp.accent }}><Laurel />{tie ? 'Tied' : 'Winner'}</span>}
            </span>, `t-${c.seat.id}`, { minHeight: 52, borderTop: `2px solid ${chalkA(0.3)}` })
        })}
      </div>
    </div>
  )
}
