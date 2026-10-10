// Harmonies: help while playing (final_A/harmonies/HANDOFF_HARMONIES.md §6.4, §6.5).
//   HowToPlay          the rules sheet: six short, visual panels
//   ScoringReference   the one-screen scoring table
//   ScoreBreakdown     "What scores here": your board's points now, by category; tap a row to see it on the board
//   StackLegend        every legal stack, labelled (the stacking panel, and the art board)

import type { ReactNode } from 'react'
import type { BoardSide, TokenColour } from '../../types/harmonies'
import { C, T, chalkA } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { Icon } from '../../design/icons'
import { StackIcon, TokenDisc, Cube } from './TokenStack'
import { TOKENS, TOKEN_ORDER, stackName } from './art'
import { CategoryIcon, categoryName } from './ScoreTable'
import type { Category } from './ScoreTable'
import { AnimalCard } from './Cards'
import { CARD_BY_ID } from '../../data/harmoniesCards'

export const LEGAL_STACKS: TokenColour[][] = [
  ['water'], ['field'],
  ['mountain'], ['mountain', 'mountain'], ['mountain', 'mountain', 'mountain'],
  ['trunk'], ['trunk', 'trunk'],
  ['foliage'], ['trunk', 'foliage'], ['trunk', 'trunk', 'foliage'],
  ['building'], ['mountain', 'building'], ['trunk', 'building'], ['building', 'building'],
]

export function StackLegend({ stacks = LEGAL_STACKS, s = 20, cols = 5 }: { stacks?: TokenColour[][]; s?: number; cols?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '8px 4px' }}>
      {stacks.map((st, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <StackIcon stack={st} s={s} label="" />
          <span style={{ ...T.small, fontSize: 12, lineHeight: '14px', color: chalkA(0.75), textAlign: 'center' }}>{stackName(st).replace(' (no roof yet)', '')}</span>
        </div>
      ))}
    </div>
  )
}

function Panel({ n, title, children, art }: { n: number; title: string; children: ReactNode; art: ReactNode }) {
  const { lamp } = useGameTheme()
  return (
    <section aria-label={title} style={{ padding: '14px 0', borderTop: n > 1 ? `1px solid ${chalkA(0.1)}` : undefined }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ ...T.tally, fontSize: 16, lineHeight: '20px', color: lamp.accent }}>{n}</span>
        <h3 style={{ ...T.lead, color: C.chalk, margin: 0 }}>{title}</h3>
      </div>
      <div style={{ margin: '10px 0' }}>{art}</div>
      <div style={{ ...T.body, color: C.chalk }}>{children}</div>
    </section>
  )
}

export function HowToPlay({ side }: { side: BoardSide }) {
  return (
    <div>
      <Panel n={1} title="Your turn" art={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ display: 'flex', gap: 2, padding: 6, borderRadius: 999, background: '#3A2E1E' }}>{(['water', 'trunk', 'field'] as TokenColour[]).map(t => <TokenDisc key={t} colour={t} d={22} />)}</span>
          <Icon name="back" size={18} color={chalkA(0.6)} style={{ transform: 'scaleX(-1)' }} />
          <StackIcon stack={['trunk']} s={20} label="" /><StackIcon stack={['water']} s={20} label="" /><StackIcon stack={['field']} s={20} label="" />
        </div>}>
        Take the three tokens from one dish and place all three on your board. You may also take an animal card and place animals, before or after.
      </Panel>
      <Panel n={2} title="Stacking" art={<StackLegend stacks={[['mountain', 'mountain', 'mountain'], ['trunk', 'trunk', 'foliage'], ['mountain', 'building'], ['building'], ['water']]} s={20} />}>
        Grey stacks up to three. Green goes on one or two brown. Red goes on grey, brown or red; a red alone isn’t a building yet. Blue and ochre only go on an empty space.
      </Panel>
      <Panel n={3} title="Six landscapes" art={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{TOKEN_ORDER.map(t => (
          <span key={t} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, width: 48 }}>
            <TokenDisc colour={t} d={30} /><span style={{ ...T.small, fontSize: 12, color: chalkA(0.75) }}>{TOKENS[t].name}</span>
          </span>))}</div>}>
        Trees, mountains, fields and buildings score where they stand. {side === 'A' ? 'Water scores your longest river, end to end.' : 'Water scores each island it cuts off.'} The scoring sheet has every number.
      </Panel>
      <Panel n={4} title="Animals" art={
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* the ladybird: a field (its cube goes there) next to a bush */}
          <AnimalCard card={CARD_BY_ID.ladybug} size="held" cubesLeft={4} />
          <Icon name="back" size={18} color={chalkA(0.6)} style={{ transform: 'scaleX(-1)' }} />
          <span style={{ display: 'flex', gap: 2 }}><StackIcon stack={['field']} s={22} cube label="" /><StackIcon stack={['foliage']} s={22} label="" /></span>
        </div>}>
        Take a card from the row (you can hold four). When your board has its habitat, turned any way, put the card’s next cube on the outlined space. Each cube uncovers a higher score. Nothing can be built on a cube.
      </Panel>
      <Panel n={5} title="The end" art={<div style={{ display: 'flex', alignItems: 'center', gap: 8, ...T.label, color: C.chalk }}><Icon name="alert" size={20} /> Last round</div>}>
        When the bag can’t refill the dishes, or someone has two or fewer empty spaces, the round is finished so everyone has had the same number of turns. Most points wins.
      </Panel>
      <Panel n={6} title="Scores" art={<ScoringReference side={side} compact />}>
        Tap “What scores here” in the menu any time to see your board’s points as it stands.
      </Panel>
    </div>
  )
}

const RULES: Record<Category, (side: BoardSide) => { line: string; detail: string }> = {
  trees: () => ({ line: '1 · 3 · 7', detail: 'Green alone, on one brown, on two brown' }),
  mountains: () => ({ line: '1 · 3 · 7', detail: 'One, two, three high; only next to another mountain' }),
  fields: () => ({ line: '5 each', detail: 'Each group of two or more touching fields' }),
  buildings: () => ({ line: '5 each', detail: 'A roofed building with three colours around it' }),
  water: side => side === 'A'
    ? { line: '2 · 5 · 8 · 11 · 15', detail: 'Your longest river of 2–6, then +4 a token. Measured end to end the shortest way: loops don’t add.' }
    : { line: '5 each', detail: 'Each island of land cut off by water' },
  animals: () => ({ line: 'top value', detail: 'Each card: the highest value its cubes uncovered' }),
  spirit: () => ({ line: 'its rule', detail: 'Nature’s Spirit: what the card says' }),
}

export function ScoringReference({ side, compact, spirits }: { side: BoardSide; compact?: boolean; spirits?: boolean }) {
  const cats: Category[] = ['trees', 'mountains', 'fields', 'buildings', 'water', 'animals', ...(spirits ? ['spirit' as Category] : [])]
  return (
    <div role="table" aria-label="Scoring" style={{ display: 'flex', flexDirection: 'column' }}>
      {cats.map(c => {
        const r = RULES[c](side)
        return (
          <div role="row" key={c} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: compact ? '4px 0' : '8px 0', borderTop: `1px solid ${chalkA(0.08)}` }}>
            <CategoryIcon c={c} />
            <div role="rowheader" style={{ flex: 1, minWidth: 0 }}>
              <div style={{ ...T.label, color: C.chalk }}>{categoryName(c, side)}</div>
              {!compact && <div style={{ ...T.small, color: chalkA(0.75) }}>{r.detail}</div>}
            </div>
            <div role="cell" style={{ ...T.label, fontWeight: 650, color: C.chalk, textAlign: 'right', whiteSpace: 'nowrap' }}>{r.line}</div>
          </div>
        )
      })}
    </div>
  )
}

export interface BreakdownRow { c: Category; points: number; note: string }

/** "What scores here": your points now. The picked row is shown on the board (the screen passes the overlay). */
export function ScoreBreakdown({ rows, side, picked, onPick }: { rows: BreakdownRow[]; side: BoardSide; picked?: Category; onPick?: (c: Category) => void }) {
  const { lamp } = useGameTheme()
  const total = rows.reduce((t, r) => t + r.points, 0)
  return (
    <div>
      <div role="list">
        {rows.map(r => {
          const on = picked === r.c
          return (
            <button role="listitem" key={r.c} type="button" className="pg-focus" aria-pressed={on} onClick={() => onPick?.(r.c)}
              aria-label={`${categoryName(r.c, side)}: ${r.points} points. ${r.note}. Show on my board`}
              style={{ width: '100%', minHeight: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '4px 8px', borderRadius: 10,
                background: on ? lamp.pool : 'transparent', boxShadow: on ? `inset 0 0 0 1.5px ${lamp.accent}` : 'none', textAlign: 'left' }}>
              <CategoryIcon c={r.c} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ ...T.label, color: C.chalk, display: 'block' }}>{categoryName(r.c, side)}</span>
                <span style={{ ...T.small, color: chalkA(0.75), display: 'block' }}>{r.note}</span>
              </span>
              <span style={{ ...T.tally, fontSize: 18, color: C.chalk }}>{r.points}</span>
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '10px 8px 0', borderTop: `2px solid ${chalkA(0.25)}`, marginTop: 6 }}>
        <span style={{ ...T.lead, color: C.chalk }}>So far</span>
        <span style={{ ...T.tally, color: C.chalk }}>{total}</span>
      </div>
      <div style={{ ...T.small, color: chalkA(0.75), padding: '6px 8px 0', display: 'flex', alignItems: 'center', gap: 6 }}>
        <svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden><Cube cx={0} cy={0} e={5} /></svg>
        Animals count what your cards show now.
      </div>
    </div>
  )
}
