import { createContext, useContext } from 'react'

/** The room code the top strip shows during a game, so it can be read out to someone joining ('' = none). */
export const RoomCodeContext = createContext('')
export const useStripRoomCode = () => useContext(RoomCodeContext)

/** Watching, as the players' screens see it: the count, the host's switch and `open` for the sheet. null outside a started game. */
export interface WatchInfo { watchers: number; off: boolean; isHost: boolean; show: boolean; open: () => void }
export const WatchContext = createContext<WatchInfo | null>(null)
export const useWatch = () => useContext(WatchContext)

const NOBODY: ReadonlySet<string> = new Set()
/**
 * Who is away during a game (their phone's connection has dropped, or they tapped Leave), as both player ids
 * and names: a Token only knows its name, and names are unique in a room. Empty in lobbies, which mark away
 * seats themselves, and in solo test mode.
 */
export const AwayContext = createContext<ReadonlySet<string>>(NOBODY)
/** `isAway(idOrName)` for anything that lists players during a game. A Token dims itself. */
export function useIsAway(): (idOrName: string | undefined) => boolean {
  const away = useContext(AwayContext)
  return key => !!key && away.has(key)
}
/** Opacity for an away player's row, chip or token. */
export const AWAY_OPACITY = 0.45

/**
 * A lobby's way to step out of a seat and watch (docs/rooms.md "Watching"): `heir` is who becomes host if this
 * player is the host. null when it isn't on offer (not a lobby, nobody else seated, watching off, solo).
 */
export interface LobbyWatch { onWatch: () => void; heir?: string }
export const LobbyWatchContext = createContext<LobbyWatch | null>(null)
