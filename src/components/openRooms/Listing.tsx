// The lobby's side of Open rooms (final_A/open-rooms SPEC "Lobby parts"): the host's listing switch, the first row
// above the lobby's settings, and the Listed chip everyone sees beside the lobby's name. App provides the state through
// ListingContext while a room is in its lobby; outside a lobby (and in solo test mode) it's null and nothing shows.
import { createContext, useContext, useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { C, T } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { viewH } from '../../design/simulate'
import type { ListingState } from '../../utils/openRooms'

export interface Listing {
  state: ListingState
  isHost: boolean
  hostName: string
  /** the host turns listing on or off */
  toggle: () => void
}

export const ListingContext = createContext<Listing | null>(null)
export const useListing = () => useContext(ListingContext)

/** A game that draws the parts in its own surface and face (7 Wonders Duel: its plate and Figtree). */
export interface ListingSkin {
  font?: string
  /** chip ground / switch row ground (default: the lamp's raised) */
  surface?: string
  /** chip lower edge and the switch's off track (default: the lamp's night) */
  under?: string
  accent?: string
  ink?: string
  soft?: string
}

/** The Listed icon: a dot and two pairs of arcs (24 grid, 2 px). `off` adds the slash (full / offline). `idle`: the outer
 *  arcs breathe while listed. */
export function ListedIcon({ size = 24, off, idle, color = 'currentColor' }: { size?: number; off?: boolean; idle?: boolean; color?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', display: 'block' }}>
      <circle cx="12" cy="12" r="1.6" fill={color} />
      <path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7" />
      <path className={idle && !off ? 'pg-listed-idle' : undefined} d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  )
}

/** Keeps a part mounted for its exit (`ms`) after `show` goes false. */
function useExit(show: boolean, ms: number): { mounted: boolean; leaving: boolean } {
  const [mounted, setMounted] = useState(show)
  useEffect(() => {
    if (show) { setMounted(true); return }
    const t = window.setTimeout(() => setMounted(false), ms)
    return () => window.clearTimeout(t)
  }, [show, ms])
  return { mounted: show || mounted, leaving: !show && mounted }
}

export const CHIP_TEXT: Record<ListingState, string> = { off: '', on: 'Listed', full: 'Full · not listed', offline: 'Offline · not listed' }

/** The Listed chip: 24 high, after the lobby's name in its top strip, for everyone in the room while it's listed. */
export function ListedChip({ skin }: { skin?: ListingSkin }) {
  const listing = useListing()
  const { lamp } = useGameTheme()
  const state = listing?.state ?? 'off'
  const [last, setLast] = useState(state)
  if (state !== 'off' && state !== last) setLast(state)
  const { mounted, leaving } = useExit(state !== 'off', 180)
  if (!mounted) return null
  const shown = state === 'off' ? last : state
  return (
    <span role="status" className={leaving ? 'pg-listed-chip-out' : 'pg-listed-chip-in'} style={{
      display: 'inline-flex', alignItems: 'center', gap: 4, height: 24, padding: '0 10px 0 6px', borderRadius: 12, flex: 'none',
      background: skin?.surface ?? lamp.raised, boxShadow: `0 2px 0 ${skin?.under ?? lamp.night}`, boxSizing: 'border-box',
      ...T.small, fontWeight: 500, ...(skin?.font ? { fontFamily: skin.font } : null), color: skin?.ink ?? C.chalk, whiteSpace: 'nowrap',
    }}>
      <ListedIcon size={16} off={shown !== 'on'} idle color={skin?.accent ?? lamp.accent} />
      {CHIP_TEXT[shown === 'off' ? 'on' : shown]}
    </span>
  )
}

/** The listing switch: 52 × 32, knob 24. Drawn only; the whole row is the control. */
function Switch({ on, skin }: { on: boolean; skin?: ListingSkin }) {
  const { lamp } = useGameTheme()
  return (
    <span aria-hidden className="pg-listing-switch" style={{
      position: 'relative', width: 52, height: 32, borderRadius: 16, flex: 'none',
      background: on ? skin?.accent ?? lamp.accent : skin?.under ?? lamp.night, boxShadow: on ? 'none' : `inset 0 0 0 2px ${C.smoke}`,
    }}>
      <span className="pg-listing-knob" style={{
        position: 'absolute', top: 4, left: on ? 24 : 4, width: 24, height: 24, borderRadius: '50%',
        background: on ? C.chalk : C.smoke, boxShadow: '0 2px 0 rgba(0,0,0,.45)',
      }} />
    </span>
  )
}

/**
 * The first row of the lobby's settings, 64 tall. The host's is the switch ("List in Open rooms"); everyone else sees a
 * read-only row while the room is listed, and nothing when it isn't. At 375 × 667 the host's sub-line hides except to
 * say why a listed room is off the list (full / offline).
 */
export function ListingRow({ skin, style }: { skin?: ListingSkin; style?: CSSProperties }) {
  const listing = useListing()
  const { lamp } = useGameTheme()
  if (!listing) return null
  const { state, isHost, hostName, toggle } = listing
  if (!isHost && state === 'off') return null
  const accent = skin?.accent ?? lamp.accent
  const font = skin?.font ? { fontFamily: skin.font } : null
  const title = { ...T.label, fontSize: 16, lineHeight: '24px', fontWeight: 600, ...font, color: skin?.ink ?? C.chalk }
  const subStyle = { ...T.small, ...font, color: accent, margin: 0 }
  const box: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, width: '100%', boxSizing: 'border-box', textAlign: 'left', ...style }
  if (!isHost) {
    return (
      <div style={box}>
        <span style={{ color: accent, display: 'flex' }}><ListedIcon off={state !== 'on'} idle /></span>
        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
          <span style={title}>Listed in Open rooms</span>
          <span style={subStyle}>{hostName} listed this room. New players can join with a tap.</span>
        </span>
      </div>
    )
  }
  const on = state !== 'off'
  const sub = {
    off: 'Anyone with the app can see it and join with a tap.',
    on: `Listed as ${hostName}’s room. It leaves the list when the game starts.`,
    full: 'All seats are taken, so it’s off the list. It comes back if a seat frees.',
    offline: 'You’re offline, so it’s off the list. It comes back when you reconnect.',
  }[state]
  const compact = viewH() < 700
  return (
    <button type="button" role="switch" aria-checked={on} className="pg-focus" onClick={toggle}
      style={{ padding: 0, background: 'none', border: 0, cursor: 'pointer', touchAction: 'manipulation', color: 'inherit', ...box }}>
      <span style={{ color: on ? accent : skin?.ink ?? C.chalk, display: 'flex' }}><ListedIcon off={state === 'full' || state === 'offline'} idle={state === 'on'} /></span>
      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
        <span style={title}>List in Open rooms</span>
        {(!compact || state === 'full' || state === 'offline') && <span style={subStyle}>{sub}</span>}
      </span>
      <Switch on={on} skin={skin} />
    </button>
  )
}
