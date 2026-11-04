import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { C, T, chalkA, CLOCKTOWER } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme } from '../theme'
import { initialsFor } from '../utils'
import type { TeamId } from '../games'
import { Screen } from './Screen'
import { TopStrip } from './TopStrip'
import { IconButton, PrimaryButton } from './Buttons'
import { ActionTray, WaitingTray } from './ActionTray'
import { RoomCode } from './RoomCode'
import { Token, OpenSeat } from './Token'
import { ListingRow } from '../../components/openRooms/Listing'

const Divider = ({ top = 16 }: { top?: number }) => (
  <div style={{ margin: `${top}px 16px 0`, height: 1, background: chalkA(0.1), flex: 'none' }} />
)

export interface LobbyStart {
  label: string
  onClick: () => void
  disabled?: boolean
}

/**
 * The Lobby template: top strip with the exit icon, the room code to read aloud, "{n} joined"
 * with the player range, the seats, an optional settings block, then the host's Start game
 * or a waiting tray naming the host.
 *
 * Round 8 (HANDOFF_LOBBY2.md §3): nothing scrolls the page any more.
 * - `scene`: the game's own object (LobbyObjects.tsx). It replaces the code block, the joined row
 *   and the seats, and takes all the height between the top strip and the settings strip.
 * - `strip`: one row (SettingsStrip, or "How to play") above the tray, the settings themselves in a sheet.
 * - `settings` (the old list) still renders under the seats, inside the seats area, for anything not migrated.
 */
export function LobbyLayout({
  code, joined, rangeText, isHost, hostName, onExit, seats, settings, start, error, phase = 'Lobby', scene, strip,
}: {
  code: string
  joined: number
  /** e.g. "5 to 15 players" */
  rangeText: string
  isHost: boolean
  hostName?: string
  onExit: () => void
  seats?: ReactNode
  settings?: ReactNode
  start?: LobbyStart
  error?: string | null
  phase?: string
  scene?: ReactNode
  strip?: ReactNode
}) {
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const hostNote = isHost ? 'You’re the host.' : undefined
  return (
    <Screen fixedHeight>
      <TopStrip phase={phase} right={<IconButton icon="leave" secondary label={isHost ? 'Close room' : 'Leave room'} onClick={onExit} />} />
      {scene ? (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{scene}</div>
      ) : (
        <>
          {ct ? (
            // Clocktower (S04): the room code sits centred in the lamp pool
            <div style={{ position: 'relative', margin: '5px 6px 0', height: 150, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, flex: 'none' }}>
              <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: CLOCKTOWER.pool, boxShadow: `0 0 0 1px ${CLOCKTOWER.brassA}` }} />
              <div style={{ ...T.label, lineHeight: '18px', color: C.smoke, position: 'relative' }}>Room code</div>
              <div style={{ position: 'relative' }}><RoomCode code={code} centered noShare /></div>
            </div>
          ) : (
            <>
              <div style={{ padding: '10px 16px 0', flex: 'none' }}>
                <div style={{ ...T.label, color: C.smoke }}>Room code</div>
                <div style={{ marginTop: 2 }}><RoomCode code={code} noShare /></div>
              </div>
              <Divider />
            </>
          )}
          <div data-part="status" style={{ padding: '14px 16px 0', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flex: 'none' }}>
            <span style={{ ...T.lead, color: C.chalk }}>{joined} joined</span>
            <span style={{ ...T.small, color: C.smoke, textAlign: 'right' }}>
              {`${rangeText}.${hostNote ? ` ${hostNote}` : ''}`}
            </span>
          </div>
          <div data-part="seats" style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: 8, display: 'flex', flexDirection: 'column' }}>
            <div>
              {seats}
              {settings && (
                <>
                  <Divider top={18} />
                  <div style={{ padding: '8px 16px 0', display: 'flex', flexDirection: 'column', gap: 4 }}>{settings}</div>
                </>
              )}
            </div>
          </div>
        </>
      )}
      {/* Open rooms: the listing switch (host) or the read-only listed row, first above the settings */}
      <ListingRow style={{ padding: '0 16px', flex: 'none' }} />
      {strip && <div data-part="strip" style={{ padding: '10px 16px 0', flex: 'none' }}>{strip}</div>}
      <ActionTray safeBottom>
        {error && (
          <div role="alert" style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
            <Icon name="alert" size={18} color={C.evil} strokeWidth={2} />
            <span style={{ ...T.small, color: C.chalk }}>{error}</span>
          </div>
        )}
        {isHost && start
          ? <PrimaryButton label={start.label} onClick={start.onClick} disabled={start.disabled} />
          : <WaitingTray names={hostName ? [hostName] : []} label={hostName ? `Waiting for ${hostName} to start` : 'Waiting for the host to start'} />}
      </ActionTray>
    </Screen>
  )
}

/**
 * Round 8: the settings as one row above the tray. The host's is a button (raised, 52 tall, sliders icon, the
 * current values, a chevron) that opens the settings sheet; everyone else's is the same row read-only (no
 * chevron, Smoke values). `extra`: a second, smaller button on the right (e.g. "Scores").
 */
export function SettingsStrip({ summary, onOpen, extra, label = 'Game settings' }: {
  summary: string
  onOpen?: () => void
  /** a second button on the right (text only, e.g. "Scores"); the sliders icon is dropped to make room */
  extra?: { label: string; onClick: () => void }
  label?: string
}) {
  const { lamp } = useGameTheme()
  const row = (
    <>
      {!extra && <Icon name="sliders" size={20} color={onOpen ? C.chalk : chalkA(0.75)} />}
      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, textAlign: 'left' }}>
        <span style={{ ...T.small, fontSize: 12, lineHeight: '14px', color: chalkA(0.75) }}>{label}</span>
        <span style={{ ...T.label, color: onOpen ? C.chalk : chalkA(0.75), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{summary}</span>
      </span>
      {onOpen && <Icon name="chevron" size={18} color={chalkA(0.75)} />}
    </>
  )
  const box: React.CSSProperties = {
    flex: 1, minWidth: 0, height: 52, borderRadius: 10, background: lamp.raised, display: 'flex', alignItems: 'center', gap: 10,
    padding: '0 12px', boxSizing: 'border-box', boxShadow: `inset 0 0 0 1px ${chalkA(0.08)}`,
  }
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {onOpen
        ? <button type="button" className="pg-focus" aria-haspopup="dialog" onClick={onOpen} aria-label={`${label}: ${summary}`} style={{ ...box, touchAction: 'manipulation', cursor: 'pointer' }}>{row}</button>
        : <div style={box}>{row}</div>}
      {extra && (
        <button type="button" className="pg-focus" aria-haspopup="dialog" onClick={extra.onClick}
          style={{ height: 52, padding: '0 16px', borderRadius: 10, background: lamp.raised, boxShadow: `inset 0 0 0 1px ${chalkA(0.08)}`, display: 'flex', alignItems: 'center', gap: 6, flex: 'none', ...T.label, color: C.chalk, touchAction: 'manipulation' }}>
          {extra.label}
        </button>
      )}
    </div>
  )
}

export interface SeatInfo {
  id: string
  name: string
  you?: boolean
  /** Disconnected: shown dimmed. */
  away?: boolean
  team?: TeamId
}

/** How many dashed "Open" seats to show: fill the current row of 5, and at least up to the minimum. */
export function openSeatCount(joined: number, min: number, max: number): number {
  const fillRow = (5 - (joined % 5)) % 5
  return Math.max(0, Math.min(max - joined, Math.max(min - joined, fillRow)))
}

/**
 * 5-per-row token grid in seat order, padded with open seats. `onReorder` lets the host drag a
 * token onto another seat; `onTap` fires for a tap without a drag on any token.
 */
export function TokenGrid({
  seats, openSeats = 0, onReorder, onTap, columns = 5, padding = '14px 8px 0', behind,
}: {
  seats: SeatInfo[]
  openSeats?: number
  onReorder?: (from: number, to: number) => void
  onTap?: (id: string) => void
  columns?: number
  padding?: string
  /** Round 8: the colour behind the tokens when it isn't the table (a team's side of the board) */
  behind?: string
}) {
  const { lamp } = useGameTheme()
  const initials = initialsFor(seats.map(s => s.name))
  const cellRefs = useRef<(HTMLDivElement | null)[]>([])
  const drag = useRef<{ from: number; x: number; y: number; moved: boolean; pointerId: number } | null>(null)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dropAt, setDropAt] = useState<number | null>(null)
  // #23: a seat taken. Only players who arrive after the grid first appears drop in.
  const firstIds = useRef<Set<string> | null>(null)
  if (firstIds.current === null) firstIds.current = new Set(seats.map(s => s.id))

  function nearest(x: number, y: number): number {
    let best = 0, bestD = Infinity
    seats.forEach((_, i) => {
      const r = cellRefs.current[i]?.getBoundingClientRect()
      if (!r) return
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2))
      if (d < bestD) { bestD = d; best = i }
    })
    return best
  }

  function down(e: React.PointerEvent, i: number) {
    if (!onReorder && !onTap) return
    drag.current = { from: i, x: e.clientX, y: e.clientY, moved: false, pointerId: e.pointerId }
    if (onReorder) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  function move(e: React.PointerEvent) {
    const d = drag.current
    if (!d || !onReorder) return
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return
    d.moved = true
    setDragFrom(d.from)
    setDropAt(nearest(e.clientX, e.clientY))
  }
  function up(e: React.PointerEvent) {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.moved && onReorder) {
      const to = nearest(e.clientX, e.clientY)
      if (to !== d.from) onReorder(d.from, to)
    } else if (onTap) {
      onTap(seats[d.from].id)
    }
    setDragFrom(null); setDropAt(null)
  }
  function cancel() { drag.current = null; setDragFrom(null); setDropAt(null) }

  return (
    <div style={{ padding }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, rowGap: 14, justifyItems: 'center' }}>
        {seats.map((s, i) => {
          const interactive = !!onReorder || !!onTap
          return (
            <div
              key={s.id}
              ref={el => { cellRefs.current[i] = el }}
              onPointerDown={interactive ? e => down(e, i) : undefined}
              onPointerMove={interactive ? move : undefined}
              onPointerUp={interactive ? up : undefined}
              onPointerCancel={interactive ? cancel : undefined}
              tabIndex={onTap ? 0 : undefined}
              role={onTap ? 'button' : undefined}
              className={onTap ? 'pg-focus' : undefined}
              onKeyDown={onTap ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(s.id) } } : undefined}
              style={{
                opacity: dragFrom === i ? 0.4 : s.away ? 0.4 : 1,
                borderRadius: 12,
                outline: dropAt === i && dragFrom !== null && dragFrom !== i ? `2px dashed ${lamp.accent}` : undefined,
                outlineOffset: 2,
                touchAction: onReorder ? 'none' : undefined,
                cursor: onReorder ? 'grab' : onTap ? 'pointer' : undefined,
                userSelect: 'none',
              }}
            >
              <div className={firstIds.current?.has(s.id) ? undefined : 'pg-seat-drop'}>
                <Token name={s.name} initials={initials[i]} you={s.you} team={s.team} behind={behind} ariaLabel={s.away ? `${s.name}, away` : undefined} />
              </div>
            </div>
          )
        })}
        {Array.from({ length: openSeats }, (_, i) => <OpenSeat key={`open-${i}`} />)}
      </div>
    </div>
  )
}

/** Title-less settings row: label left, value right (read-only version of SelectRow). */
export function SettingRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <span style={{ ...T.label, color: C.chalk, flex: 1 }}>{label}</span>
      <span style={{ ...T.label, color: C.smoke }}>{value}</span>
    </div>
  )
}

/** A two-line settings note: label, then detail. */
export function SettingNote({ label, detail }: { label: string; detail?: ReactNode }) {
  return (
    <div style={{ padding: '6px 0' }}>
      <div style={{ ...T.label, color: C.chalk }}>{label}</div>
      {detail && <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{detail}</div>}
    </div>
  )
}
