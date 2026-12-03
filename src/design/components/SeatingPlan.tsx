import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { C } from '../tokens'
import { planLayout } from '../utils'
import { Token } from './Token'
import type { RoleId } from '../../types/game'

export interface PlanSeat {
  id: string
  name: string
  initials: string
  dead?: boolean
  ghostVote?: boolean
  /** your private guess at their role (Clocktower); its medallion replaces the initials */
  guess?: RoleId
  /** an evil teammate of yours: the token is marked red */
  evilMate?: 'demon' | 'minion'
}

/**
 * #4 / #5: the pick mark round a chosen token. A Chalk ring draws round it (240 ms); on the Demon's phone a
 * red arc and notch tick into the rim (300 ms). Both are absolutely placed over a `size` token.
 */
export function PickMark({ size, demon }: { size: number; demon?: boolean }) {
  const d = size + 16, c = size / 2 + 8, r = size / 2 + 6
  return (
    <span aria-hidden style={{ position: 'absolute', left: '50%', top: 0, width: size, height: size, transform: 'translateX(-50%)', pointerEvents: 'none' }}>
      <svg width={d} height={d} viewBox={`0 0 ${d} ${d}`} style={{ position: 'absolute', left: -8, top: -8, overflow: 'visible' }}>
        <circle className="pg-choice-ring" pathLength={100} cx={c} cy={c} r={r} fill="none" stroke={C.chalk} strokeWidth={2} transform={`rotate(-90 ${c} ${c})`} />
        {demon && <circle className="pg-demon-arc" pathLength={100} cx={c} cy={c} r={r} fill="none" stroke={C.evil} strokeWidth={3} transform={`rotate(-97 ${c} ${c})`} />}
      </svg>
      {demon && <span className="pg-demon-notch" style={{ position: 'absolute', left: '50%', top: -10, width: 4, height: 9, marginLeft: -2, borderRadius: 2, background: C.evil }} />}
    </span>
  )
}

/**
 * The night seating plan (round 6, spec/night-screens.md §2). Everyone except you, in seat order clockwise
 * from your left, in a balanced grid: floor(width / 56) columns at most, rows differ by one, last row centred.
 * Tokens are 44 up to 12 players and 36 for 13–15 (as the circle); every cell's tap area is ≥ 52 × 64.
 * `width` skips measuring (static renders); otherwise the plan measures its own width.
 */
export function SeatingPlan({
  seats, tokenSize, selected = [], selectable = [], onToggle, demonMark, dyingIds = [], behind, width: fixedWidth, style, className,
}: {
  seats: PlanSeat[]
  tokenSize: 44 | 36
  selected?: string[]
  selectable?: string[]
  onToggle?: (id: string) => void
  /** #5: this phone is the Demon's, so picks get the red notch */
  demonMark?: boolean
  /** dawn prompts: these tokens turn face down in order (#6) */
  dyingIds?: string[]
  /** colour directly behind the tokens (for rings) */
  behind?: string
  width?: number
  style?: CSSProperties
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [measured, setMeasured] = useState(0)
  useLayoutEffect(() => {
    if (fixedWidth != null) return
    const el = ref.current
    if (!el) return
    const m = () => setMeasured(el.clientWidth)
    m()
    const ro = new ResizeObserver(m)
    ro.observe(el)
    return () => ro.disconnect()
  }, [fixedWidth])
  const width = fixedWidth ?? measured
  const L = planLayout(width || 1, seats.length, tokenSize)

  return (
    <div ref={ref} role="group" aria-label="Players, clockwise from your left" data-part="plan" className={className}
      style={{ width: fixedWidth ?? '100%', height: L.height, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'flex-start', ...style }}>
      {width > 0 && seats.map((s, i) => {
        const pick = selected.includes(s.id)
        const can = !!onToggle && selectable.includes(s.id)
        const dying = dyingIds.indexOf(s.id)
        // while choosing, a living player you can't pick (e.g. yourself for some roles, the Exorcist's last target) is dimmed
        const off = !!onToggle && selectable.length > 0 && !can && !s.dead
        return (
          <div key={s.id} className={dying >= 0 ? 'pg-death-in' : 'pg-plan-seat'}
            style={{ width: L.cellWidth, height: L.rowHeight, display: 'flex', justifyContent: 'center', paddingTop: 8, boxSizing: 'border-box',
              '--i': i, ...(dying >= 0 ? { '--pg-death-delay': `${1200 + dying * 300}ms` } : {}) } as CSSProperties}>
            <div data-botc={`seat:${s.id}`} style={{ position: 'relative', height: 'fit-content', opacity: off ? 0.45 : undefined }}>
              <Token
                size={tokenSize} name={s.name} initials={s.initials} dead={s.dead} ghostVote={s.ghostVote} guess={s.guess} evilMate={s.evilMate}
                selected={pick} behind={behind} labelWidth={L.labelWidth}
                onClick={can ? () => onToggle!(s.id) : undefined}
                disabled={!can}
              />
              {pick && <PickMark key={`pick-${s.id}`} size={tokenSize} demon={demonMark} />}
            </div>
          </div>
        )
      })}
    </div>
  )
}
