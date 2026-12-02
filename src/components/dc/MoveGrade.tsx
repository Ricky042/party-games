// Move grades (docs/games/dc-war-of-light.md "Move grades"): the chess-style mark for a move you made. A round badge in
// the Newsstand look (ink rim, hard shadow), its colour and glyph telling the grade at a glance; the pop that rises above
// the bottom bar about a second after the move; the badge on the move's row in the log. The hint blue is the hints' own.
import { useEffect, useLayoutEffect, useState } from 'react'
import type { GradeKind } from '../../utils/dc/ml/grades'
import { viewH, viewW } from '../../design/simulate'
import { color, font } from './tokens'
import { POP_MS, popNow, type Mark } from './moveGrades'

export const GRADE_LOOK: Record<GradeKind, { word: string; bg: string; fg: string; glyph: string }> = {
  brilliant: { word: 'BRILLIANT', bg: '#1baca6', fg: '#fff', glyph: '!!' },
  great: { word: 'GREAT', bg: '#5b8bb0', fg: '#fff', glyph: '!' },
  best: { word: 'BEST', bg: '#81b64c', fg: '#fff', glyph: '★' },
  excellent: { word: 'EXCELLENT', bg: '#81b64c', fg: '#fff', glyph: 'thumb' },
  good: { word: 'GOOD', bg: '#8fae6f', fg: '#fff', glyph: '✓' },
  book: { word: 'BOOK', bg: '#a88865', fg: '#fff', glyph: 'book' },
  inaccuracy: { word: 'INACCURACY', bg: color.gold, fg: '#2b2119', glyph: '?!' },
  mistake: { word: 'MISTAKE', bg: '#e8892b', fg: '#2b2119', glyph: '?' },
  miss: { word: 'MISS', bg: '#ee6b55', fg: '#fff', glyph: '✕' },
  blunder: { word: 'BLUNDER', bg: color.alarm, fg: '#fff', glyph: '??' },
}

const gradeName = (k: GradeKind) => GRADE_LOOK[k].word[0] + GRADE_LOOK[k].word.slice(1).toLowerCase()

function Glyph({ kind, size }: { kind: GradeKind; size: number }) {
  const { glyph, fg } = GRADE_LOOK[kind]
  const s = Math.round(size * 0.62)
  if (glyph === 'thumb') return (
    <svg width={s} height={s} viewBox="0 0 16 16" aria-hidden><path fill={fg} d="M2 7h2.6v7H2zM5.6 14V7.2L8.4 2.3c.3-.5.9-.7 1.4-.4.6.3.8.9.7 1.5L10 6.2h3.3c.9 0 1.6.8 1.4 1.7l-1 5c-.1.6-.7 1.1-1.4 1.1z" /></svg>
  )
  if (glyph === 'book') return (
    <svg width={s} height={s} viewBox="0 0 16 16" aria-hidden><path fill={fg} d="M1 3.2C2.9 2.4 5.4 2.4 7.4 3.6V14c-2-1.1-4.4-1.1-6.4-.4zM8.6 3.6c2-1.2 4.5-1.2 6.4-.4v10.4c-2-.7-4.4-.7-6.4.4z" /></svg>
  )
  const two = glyph.length > 1
  return <span aria-hidden style={{ fontFamily: font.display, fontSize: size * (two ? 0.56 : 0.66), lineHeight: 1, letterSpacing: two ? '-.04em' : 0, color: fg, transform: 'translateY(.04em)' }}>{glyph}</span>
}

/** The round mark of one grade. */
export function GradeBadge({ kind, size = 20 }: { kind: GradeKind; size?: number }) {
  const thin = size < 22
  return (
    <span role="img" aria-label={gradeName(kind)} data-grade={kind} style={{ flex: 'none', width: size, height: size, boxSizing: 'border-box', borderRadius: '50%', background: GRADE_LOOK[kind].bg,
      border: `${thin ? 1.5 : 2}px solid ${color.ink}`, boxShadow: `${thin ? 1 : 1.5}px ${thin ? 1 : 1.5}px 0 ${color.ink}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Glyph kind={kind} size={size} />
    </span>
  )
}

/** Where the pop sits: just above the hint strip, or the bottom bar. */
function bottomOf(): number {
  const el = document.querySelector('[data-hint="champion"]') ?? document.querySelector('[data-dc="bottomBar"]')
  const top = el?.getBoundingClientRect().top
  return top && top > 0 ? Math.max(8, viewH() - top + 8) : 120
}

/** The newest mark, risen above the bar for a moment once it has come. `pinned`: the lab's, kept up. */
export function MoveGradePop({ marks, pinned }: { marks: readonly Mark[]; pinned?: Mark }) {
  const [now, setNow] = useState(() => Date.now())
  const live = pinned ?? popNow(now, marks)
  // wait out the move's own motion: no sooner than 0.7 s after the tap
  const wait = live && !pinned ? Math.max(0, live.movedAt + 700 - now) : 0
  useEffect(() => {
    if (!marks.length || pinned) return
    const m = marks[marks.length - 1]
    const end = m.at + POP_MS
    const t = window.setTimeout(() => setNow(Date.now()), Math.max(16, Math.min(wait || Infinity, end - Date.now())))
    return () => clearTimeout(t)
  }, [marks, pinned, now, wait])
  const [bottom, setBottom] = useState(120)
  const up = !!live
  useLayoutEffect(() => {
    if (!up) return
    // the strip can fold or the bar change while it is up: follow it
    setBottom(bottomOf())
    const t = window.setInterval(() => setBottom(bottomOf()), 150)
    return () => clearInterval(t)
  }, [up, live?.after])
  if (!live || wait > 0) return null
  const look = GRADE_LOOK[live.kind]
  const leaving = !pinned && Date.now() - live.at > POP_MS - 300
  return (
    <div role="status" aria-live="polite" aria-label={`${gradeName(live.kind)}: ${live.label}${live.best ? `. Best was ${live.best}` : ''}`} key={live.after}
      className="dc-anim dc-rise dc-ease-out"
      style={{ position: 'fixed', right: 12, bottom, zIndex: 57, pointerEvents: 'none', width: 'max-content', maxWidth: Math.min(300, viewW() - 24), boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', gap: 9, padding: '7px 13px 7px 8px', background: color.card, border: '2px solid ' + color.ink, borderRadius: 26,
        boxShadow: '2px 2px 0 ' + color.ink, transition: 'opacity .3s', opacity: leaving ? 0 : 1 }}>
      <GradeBadge kind={live.kind} size={30} />
      <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', lineHeight: 1, color: color.ink }}>{look.word}</span>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1.2, color: color.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{live.label}</span>
      </span>
    </div>
  )
}
