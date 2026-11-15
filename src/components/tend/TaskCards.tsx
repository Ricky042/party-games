// Tend's task cards on screen, and the round's first step: choose two of the five face-up cards. A card is a top half
// (one task, or a choice of tasks, or a gain) over an optional bottom half (a condition on your sheets and its reward).
import { useState, type ReactNode } from 'react'
import type { TendCondition, TendGain, TendTask, TendTaskCard } from '../../types/tendData'
import type { TendSheet } from '../../types/tend'
import { conditionMet } from '../../utils/tend/tendConditions'
import { TASK_CARD_BY_ID } from '../../utils/tend/tendRound'
import { actionsFor, sheetMetrics } from '../../utils/tend/tendSheet'
import { GoodChip } from './Goods'
import { TEND, TEND_FONT } from './theme'

const TASK_NAME: Record<TendTask, string> = { tend: 'Tend', fish: 'Fish', mine: 'Mine', chop: 'Chop' }
const TASK_COLOR: Record<TendTask, string> = { tend: '#3E8F4F', fish: '#2E9AA6', mine: '#5C7C9C', chop: '#8B6A3E' }

export function conditionText(c: TendCondition): string {
  switch (c.kind) {
    case 'chopLevels': return `${c.atLeast}+ chop levels`
    case 'mineLevels': return `${c.atLeast}+ mine levels`
    case 'animals': return `${c.atLeast}+ animals`
    case 'trellises': return `${c.atLeast}+ trellises`
    case 'cargoColumns': return `${c.atLeast}+ full cargo column${c.atLeast > 1 ? 's' : ''}`
    case 'cargoBoxes': return `${c.atLeast}+ cargo boxes filled`
    case 'neighborRewards': return `${c.atLeast}+ neighbor boxes`
    case 'energyBars': return `${c.atLeast}+ energy bar${c.atLeast > 1 ? 's' : ''}`
    case 'rodUpgrade': return 'upgraded rod'
    case 'other': return c.text.toLowerCase()
  }
}

function GainRow({ gain }: { gain: TendGain }) {
  const bits: ReactNode[] = []
  gain.items?.forEach((id, i) => bits.push(<GoodChip key={`i${i}`} id={id} size={24} />))
  if (gain.anyOf) gain.anyOf.forEach((set, i) => bits.push(
    <span key={`a${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{i > 0 && <b style={{ fontSize: 11 }}>or</b>}{set.map((id, j) => <GoodChip key={j} id={id} size={24} />)}</span>))
  if (gain.coins) bits.push(<span key="c" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 800 }}>{gain.coins}<GoodChip id="coin" size={22} /></span>)
  if (gain.task) bits.push(<span key="t" style={{ fontWeight: 800, fontSize: 12 }}>free {gain.task === 'any' ? 'task (any)' : TASK_NAME[gain.task]}</span>)
  gain.options?.forEach((o, i) => bits.push(
    <span key={`o${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>{i > 0 && <b style={{ fontSize: 11 }}>or</b>}<GainRow gain={o} /></span>))
  if (gain.cross) bits.push(<span key="x" style={{ fontWeight: 700, fontSize: 12 }}>cross out 1 good in {gain.cross === 'projects' ? 'any project' : gain.cross === 'generalist' ? 'your generalist badge' : 'your fishing or farming badges'}</span>)
  if (gain.other) bits.push(<span key="o" style={{ fontWeight: 700, fontSize: 12 }}>{gain.other}</span>)
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>{bits}</span>
}

function TaskTag({ t, actions }: { t: TendTask; actions?: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 6, background: TASK_COLOR[t], color: '#fff', fontWeight: 800, fontSize: 12, letterSpacing: '.04em', textTransform: 'uppercase' }}>
      {TASK_NAME[t]}{actions !== undefined && <span style={{ opacity: 0.85 }}>×{actions}</span>}
    </span>
  )
}

/** One task card. `sheet` shows the actions your upgrades give and whether the bottom half is met. */
export function TaskCard({ card, picked, onClick, sheet, disabled }: { card: TendTaskCard; picked?: boolean; onClick?: () => void; sheet?: TendSheet; disabled?: boolean }) {
  const met = sheet ? conditionMet(card, sheetMetrics(sheet)) : false
  const body = (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ flex: 1, fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 16, lineHeight: 1.1 }}>{card.name}</span>
        {card.advanced && <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '.1em', color: TEND.inkSoft }}>ADVANCED</span>}
        {picked && <span style={{ fontSize: 11, fontWeight: 800, color: TEND.leafDeep }}>✓ CHOSEN</span>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
        {card.top.map((t, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {i > 0 && <b style={{ fontSize: 11, color: TEND.inkSoft }}>OR</b>}
            {typeof t === 'string' ? <TaskTag t={t} actions={sheet ? actionsFor(sheet, t, false) : undefined} /> : <GainRow gain={t.gain} />}
          </span>
        ))}
        {card.topNote && <span style={{ fontSize: 11, fontWeight: 700, color: TEND.inkSoft }}>{card.topNote}</span>}
      </div>
      {card.condition && card.bottom && (
        <div style={{ marginTop: 7, paddingTop: 6, borderTop: `1.5px dashed ${TEND.paperRule}`, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: met ? TEND.leafDeep : TEND.inkSoft }}>{met ? '✓' : '○'} {conditionText(card.condition)}</span>
          <span style={{ fontWeight: 800, color: TEND.inkSoft }}>→</span>
          <GainRow gain={card.bottom} />
        </div>
      )}
    </>
  )
  const style = {
    appearance: 'none', textAlign: 'left', width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 12, background: TEND.paper, color: TEND.ink,
    border: `${picked ? 3 : 1.5}px solid ${picked ? TEND.mint : TEND.paperRule}`, fontFamily: TEND_FONT.ui, display: 'block',
  } as const
  return onClick
    ? <button type="button" disabled={disabled} onClick={onClick} aria-pressed={picked} aria-label={card.name} style={{ ...style, cursor: 'pointer', minHeight: 64 }}>{body}</button>
    : <div style={style}>{body}</div>
}

/** The round's first step: pick two of the face-up cards. */
export function TaskPicker({ faceUp, round, onConfirm }: { faceUp: string[]; round: number; onConfirm: (ids: string[]) => void }) {
  const [sel, setSel] = useState<string[]>([])
  const cards = faceUp.map((id) => TASK_CARD_BY_ID[id]).filter(Boolean)
  function toggle(id: string) { setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 2 ? [s[1], id] : [...s, id])) }
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8, padding: '0 10px 10px' }}>
      <div style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 20 }}>Choose two tasks <span style={{ fontSize: 13, color: TEND.paperTextSoft, fontFamily: TEND_FONT.ui }}>round {round}</span></div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7, WebkitOverflowScrolling: 'touch' }}>
        {cards.map((c, i) => <TaskCard key={`${c.id}-${i}`} card={c} picked={sel.includes(c.id)} onClick={() => toggle(c.id)} />)}
      </div>
      <button type="button" disabled={sel.length !== 2} onClick={() => onConfirm(sel)} style={{
        appearance: 'none', minHeight: 48, borderRadius: 12, border: 0, cursor: sel.length === 2 ? 'pointer' : 'default', opacity: sel.length === 2 ? 1 : 0.45,
        background: TEND.mint, color: TEND.field, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 15,
      }}>{sel.length === 2 ? 'Take these two' : `Pick ${2 - sel.length} more`}</button>
    </div>
  )
}
