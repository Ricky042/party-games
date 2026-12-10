/**
 * What every game's room has in common, for rejoining, handing on the host and closing empty rooms:
 * a seat is a player record whose id never changes. A phone that comes back adopts the seat's id
 * (useGame.claimSeat), so no game has to move a player.
 */
export interface Seat {
  id: string
  name: string
  isHost?: boolean
  /** false once the phone's connection drops (Firebase onDisconnect) or the player taps Leave */
  connected?: boolean
  /** true after tapping Leave mid-game; cleared when the seat is taken again */
  left?: boolean
  bot?: string
}

export interface Room {
  gameType?: string
  phase: string
  players?: Record<string, Seat>
  seatOrder?: string[]
  hostId?: string
  allowLateJoin?: boolean
  /** set by Firebase as the last phone drops; cleared by any phone that is connected */
  idleAt?: number | null
  solo?: boolean
  createdAt?: number
  /** when the host listed the lobby in Open rooms (absent when not listed) */
  open?: number | null
  /** a started game that was listed when it began: it stays in Open rooms, to watch (holds when it was listed) */
  live?: number | null
  /** false once the host has turned watching off; absent (watching is on) otherwise */
  watch?: boolean | null
  /** false once the host has hidden hands from watchers of a DC game (they see the board only); absent = they see the player's screen */
  watchHands?: boolean | null
}

/** A phone has to be away this long before others are offered the host's seat. */
export const HOST_AWAY_MS = 2 * 60 * 1000
/** A lobby or a finished game nobody is connected to is deleted after this long (a solo test room sooner). */
export const EMPTY_ROOM_MS = 30 * 60 * 1000
export const EMPTY_SOLO_ROOM_MS = 5 * 60 * 1000
/** A game in progress is kept this long after the last phone goes, so a table can stop and pick it up another day. */
export const PAUSED_GAME_MS = 7 * 24 * 60 * 60 * 1000
/** Rooms older than this are looked at even without an idle stamp (rooms from before the stamp existed). */
export const OLD_ROOM_MS = 24 * 60 * 60 * 1000
/** No room outlives this, whatever its state. */
export const MAX_ROOM_MS = 30 * 24 * 60 * 60 * 1000

/** A game in progress: started, and not yet finished. (Spyfall has no end phase: it runs until the room closes.) */
export function inProgress(room: Room): boolean {
  return room.phase !== 'lobby' && room.phase !== 'ended'
}

/**
 * Whether an unattended room should be deleted now. `idleAt` is when the last phone dropped (unset while
 * anyone is connected). Closing the app pauses a game; only everyone tapping Leave ends one early.
 */
export function shouldCloseRoom(room: Room, now: number): boolean {
  if (room.createdAt != null && room.createdAt <= now - MAX_ROOM_MS) return true
  const idleAt = room.idleAt ?? null
  if (idleAt === null) {
    // No stamp: someone is connected, or the room predates the stamp. Old and with nobody marked connected = dead.
    const old = room.createdAt != null && room.createdAt <= now - OLD_ROOM_MS
    return old && !humans(room).some(p => p.connected === true)
  }
  const idleFor = now - idleAt
  if (room.solo) return idleFor >= EMPTY_SOLO_ROOM_MS
  return idleFor >= (inProgress(room) ? PAUSED_GAME_MS : EMPTY_ROOM_MS)
}

function ordered(room: Room): Seat[] {
  const players = room.players ?? {}
  const order = Array.isArray(room.seatOrder) ? room.seatOrder : Object.values(room.seatOrder ?? {}) as string[]
  const seen = new Set(order)
  return [...order.filter(id => players[id]), ...Object.keys(players).filter(id => !seen.has(id))].map(id => ({ ...players[id], id }))
}

/** The people at the table, in seat order (bots aren't people). */
export function humans(room: Room): Seat[] {
  return ordered(room).filter(p => !p.bot)
}

/** Seats someone can take back: only ones whose phone is away, so nobody can take a seat that's in use. */
export function awaySeats(room: Room): Seat[] {
  return humans(room).filter(p => p.connected === false)
}

export function hostOf(room: Room): Seat | null {
  return humans(room).find(p => p.isHost) ?? null
}

/** Who the host passes to: the next person in seat order after them whose phone is connected. */
export function nextHost(room: Room, fromId: string): Seat | null {
  const all = humans(room)
  const i = all.findIndex(p => p.id === fromId)
  const after = i < 0 ? all : [...all.slice(i + 1), ...all.slice(0, i)]
  return after.find(p => p.id !== fromId && p.connected !== false && !p.left) ?? null
}

/** The writes that make `toId` the host (some games also keep a hostId). */
export function hostPaths(room: Room, toId: string): Record<string, unknown> {
  const paths: Record<string, unknown> = {}
  for (const p of humans(room)) if (p.isHost && p.id !== toId) paths[`players/${p.id}/isHost`] = false
  paths[`players/${toId}/isHost`] = true
  if (room.hostId !== undefined) paths.hostId = toId
  return paths
}

/** True when, once `leaverId` goes, nobody is left who hasn't also left: the room can close. */
export function emptyWithout(room: Room, leaverId: string): boolean {
  return humans(room).every(p => p.id === leaverId || p.left)
}

/** True when nobody but `exceptId` has a phone connected. */
export function nobodyElseConnected(room: Room, exceptId: string): boolean {
  return humans(room).every(p => p.id === exceptId || p.connected === false)
}

/**
 * Joining a game in progress as a new player. Only games where arriving late is neither a head start
 * nor a handicap allow it, and only when the host left it on in the lobby.
 */
export function canJoinLate(room: Room): boolean {
  return room.gameType === 'whatOnEarth' && room.phase === 'playing' && room.allowLateJoin !== false
}

/**
 * Whether the player in `myId`'s seat can step out of a lobby to watch it: a lobby, watching not turned off, not a solo
 * test room, and another person at the table (so leaving never closes the room). Switching to watching is leaving the
 * seat and then watching the same code; the host's seat passes to `heirOf`, as it does on any leave.
 */
export function canWatchFromLobby(room: Room | null | undefined, myId: string): boolean {
  if (!room || room.phase !== 'lobby' || room.watch === false || room.solo || !room.players?.[myId]) return false
  return heirOf(room, myId) !== undefined
}

/** The seat that takes over as host if `myId` leaves a lobby: the first other person (bots never host). */
export function heirOf(room: Room, myId: string): Seat | undefined {
  return Object.entries(room.players ?? {}).find(([id, p]) => id !== myId && !p.bot)?.[1]
}
