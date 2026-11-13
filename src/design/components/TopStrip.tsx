import type { ReactNode } from 'react'
import { C, T, chalkA } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme } from '../theme'
import { formatClock } from '../utils'
import { useStripRoomCode } from '../roomCodeContext'
import { ListedChip } from '../../components/openRooms/Listing'
import { WatchMark } from '../../components/WatchChip'

export interface StripClock {
  secondsLeft: number
  /** Remaining fraction, 0–1, for the drain bar. Omit to hide the bar. */
  fraction?: number
}

/**
 * Height 48: emblem (lamp.accent) · shortName · phase · room code (during a game) · clock or icon button.
 * Optional 4 px drain bar below. At ≤ 10 s the clock and bar turn Danger and a
 * polite live region announces "10 seconds left".
 */
export function TopStrip({
  phase, clock, right, name,
}: {
  phase?: ReactNode
  clock?: StripClock
  right?: ReactNode
  /** Overrides the game's shortName (hub screens have no flavor). */
  name?: string
}) {
  const { lamp, flavor, emblem } = useGameTheme()
  const urgent = clock != null && clock.secondsLeft <= 10
  const shortName = name ?? flavor?.shortName ?? 'Party Games'
  const roomCode = useStripRoomCode()
  return (
    <div style={{ flex: 'none' }}>
      <div style={{ height: 48, display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px' }}>
        <span style={{ color: lamp.accent, display: 'flex' }}><Icon name={emblem} size={20} /></span>
        <span style={{ ...T.label, fontSize: 15, fontWeight: 620, color: C.chalk, lineHeight: '20px', whiteSpace: 'nowrap' }}>
          {shortName}
        </span>
        <span style={{ ...T.label, fontSize: 15, fontWeight: 450, color: C.smoke, flex: '0 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {phase}
        </span>
        {/* Open rooms: in a listed lobby, the Listed chip follows the phase (nothing outside a lobby) */}
        <ListedChip />
        <span style={{ flex: 1 }} />
        {roomCode && (
          <span aria-label={'Room code ' + roomCode.split('').join(' ')} style={{ ...T.tally, fontSize: 12, lineHeight: '16px', fontWeight: 600, letterSpacing: '0.08em', color: C.smoke, padding: '2px 6px', borderRadius: 6, border: '1px solid ' + chalkA(0.22), flex: 'none' }}>
            {roomCode}
          </span>
        )}
        <WatchMark />
        {clock && (
          <span className={urgent ? 'pg-last-knock' : undefined} style={{ ...T.clock, fontSize: 21, lineHeight: '25px', display: 'inline-block', color: urgent ? C.evil : C.chalk, fontWeight: urgent ? 900 : 700 }}>
            {formatClock(clock.secondsLeft)}
          </span>
        )}
        {right}
      </div>
      {clock?.fraction != null && <DrainBar fraction={clock.fraction} urgent={urgent} />}
      {clock && (
        <span className="pg-sr" aria-live="polite">{urgent ? '10 seconds left' : ''}</span>
      )}
    </div>
  )
}

export function DrainBar({ fraction, urgent }: { fraction: number; urgent?: boolean }) {
  const pct = Math.max(0, Math.min(1, fraction)) * 100
  return (
    <div style={{ height: 4, background: chalkA(0.10), flex: 'none' }}>
      <div className={urgent ? 'pg-last-bar' : undefined} style={{ height: '100%', width: `${pct}%`, background: urgent ? C.evil : chalkA(0.70) }} />
    </div>
  )
}
