// The lobby's side of Open rooms (final_A/open-rooms SPEC "Lobby parts"): the host's listing switch, the first row
// above the lobby's settings, and the Listed chip everyone sees beside the lobby's name. App provides the state through
// ListingContext while a room is in its lobby; outside a lobby (and in solo test mode) it's null and nothing shows.
import { createContext, useContext, useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { C, T } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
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
  /** a ring round the pill (a game whose surface matches the ground it sits on) */
  edge?: string
}

function useExit(show: boolean, ms: number): { mounted: boolean; leaving: boolean } {
  const [mounted, setMounted] = useState(show)
  useEffect(() => {
    if (show) { setMounted(true); return }
    const t = window.setTimeout(() => setMounted(false), ms)
    return () => window.clearTimeout(t)
  }, [show, ms])
  return { mounted: show || mounted, leaving: !show && mounted }
}

export const CHIP_TEXT: Record<ListingState, string> = { off: 'Listed', on: 'Listed', full: 'Full', offline: 'Offline' }

/** The little light: lit (accent, glowing) while the room is on the list, a dark hollow lamp otherwise. */
function Light({ on, accent, dark }: { on: boolean; accent: string; dark: string }) {
  return (
    <span aria-hidden style={{
      width: 8, height: 8, borderRadius: '50%', flex: 'none', boxSizing: 'border-box', transition: 'background .2s, box-shadow .2s',
      background: on ? accent : 'transparent', boxShadow: on ? `0 0 6px 1px ${accent}` : `inset 0 0 0 1.5px ${dark}`,
    }} />
  )
}

/**
 * The Listed pill in the lobby's top bar: a label and a light. The host always sees it and taps it to open or close the
 * room to Open rooms (light on = listed); everyone else sees it, read-only, only while the room is listed.
 */
export function ListedChip({ skin }: { skin?: ListingSkin }) {
  const listing = useListing()
  const { lamp } = useGameTheme()
  const state = listing?.state ?? 'off'
  const isHost = !!listing?.isHost
  const [last, setLast] = useState(state)
  if (state !== 'off' && state !== last) setLast(state)
  const { mounted, leaving } = useExit(isHost || state !== 'off', 180)
  if (!listing || !mounted) return null
  const shown = state === 'off' && !isHost ? last : state
  const accent = skin?.accent ?? lamp.accent
  const style: CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 7, height: 28, padding: '0 11px', borderRadius: 14, flex: 'none',
    background: skin?.surface ?? lamp.raised, boxShadow: skin?.edge ? `inset 0 0 0 2px ${skin.edge}, 0 2px 0 ${skin?.under ?? lamp.night}` : `0 2px 0 ${skin?.under ?? lamp.night}`, boxSizing: 'border-box', border: 0,
    ...T.small, fontWeight: 600, ...(skin?.font ? { fontFamily: skin.font } : null), color: skin?.ink ?? C.chalk, whiteSpace: 'nowrap',
  }
  const cls = leaving ? 'pg-listed-chip-out' : 'pg-listed-chip-in'
  const inner = <>{CHIP_TEXT[shown]}<Light on={shown === 'on'} accent={accent} dark={C.smoke} /></>
  if (!isHost) return <span role="status" className={cls} style={style}>{inner}</span>
  return (
    <button type="button" role="switch" aria-checked={state !== 'off'} aria-label="List this room in Open rooms" className={cls + ' pg-focus'} onClick={listing.toggle}
      style={{ ...style, cursor: 'pointer', touchAction: 'manipulation' }}>{inner}</button>
  )
}
