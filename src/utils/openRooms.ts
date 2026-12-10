// Open rooms (design_handoff_party_games/final_A/open-rooms): a host can list their lobby so others join with a tap
// instead of typing the code. The host's phone keeps a small entry at `openRooms/<code>` while the room is listed and in
// its lobby; Home reads only that list, never the rooms. Pure: openRoomsStore.ts does the reading and writing.
import type { Room } from './roomSeats'

/** One listed lobby, as stored at `openRooms/<code>`. */
export interface OpenRoom {
  /** the game's key (gameDefs `GameKey`, the same as its id in design/games.ts) */
  game: string
  /** Clocktower's script, so Prey shows as Prey */
  script?: string
  host: string
  players: number
  /** most players the game seats, where it has a limit */
  max?: number
  /** when the host listed it */
  at: number
  /** the game has started: the room can't be joined from the list, but it can be watched */
  live?: true
  /** not listed for joining: the ticket reads "Private" and offers Watch only (decision 636) */
  watchOnly?: true
  /** a lobby listed for joining whose host turned watching off */
  noWatch?: true
}

/** A listed lobby as the list reads it. `full`: every seat is taken, so it's off the list until one frees. */
export interface ListedRoom extends OpenRoom { code: string; full?: boolean }

/** Joinable lobbies first, then games in play, then private lobbies; each newest first. */
const rank = (r: OpenRoom): number => (r.live ? 1 : r.watchOnly ? 2 : 0)
export const roomOrder = (a: OpenRoom, b: OpenRoom): number => rank(a) - rank(b) || b.at - a.at

/** What the lobby shows about its listing. 'full' and 'offline' keep the switch on: the room comes back by itself. */
export type ListingState = 'off' | 'on' | 'full' | 'offline'

/** Clocktower seats up to 15 (its lobby won't start with more), though its join has no limit. */
const LIST_MAX: Record<string, number> = { botc: 15 }

/** The most players a game is listed with: its join limit, else LIST_MAX. */
export function listingMax(game: string, joinMax?: number): number | undefined {
  return joinMax ?? LIST_MAX[game]
}

/**
 * What the host's phone should keep at `openRooms/<code>`, or null when the room has no entry. Every room but a solo
 * one has one: a lobby the host listed can be joined; every other room is `watchOnly`. A room with watching off has
 * none, unless it is a lobby listed for joining (it carries `noWatch`).
 */
export function openRoomEntry(room: Room & { script?: string }, game: string, max?: number): OpenRoom | null {
  if (room.solo) return null
  const seats = Object.values(room.players ?? {})
  const host = seats.find(p => p.isHost)
  if (!host) return null
  const lobby = room.phase === 'lobby'
  const noWatch = room.watch === false
  // a started game keeps the time it was listed (`open` still set on a started game: the moment before the host's phone moves it to `live`)
  const listed = lobby ? room.open : room.live ?? room.open
  if (noWatch && !(lobby && listed)) return null
  const entry: OpenRoom = { game, host: host.name, players: seats.length, at: listed || room.createdAt || 0 }
  if (!lobby) entry.live = true
  if (!listed) entry.watchOnly = true
  if (lobby && noWatch) entry.noWatch = true
  if (room.script) entry.script = room.script
  if (max) entry.max = max
  return entry
}

/** The lobby's listing state. `hostOnline`: whether the host's phone is connected. */
export function listingState(room: Room, max: number | undefined, hostOnline: boolean): ListingState {
  if (!room.open || room.phase !== 'lobby') return 'off'
  if (!hostOnline) return 'offline'
  if (max && Object.keys(room.players ?? {}).length >= max) return 'full'
  return 'on'
}

/** Every well-formed entry, newest first, full ones marked (the list hides them; one that fills is seen leaving). */
export function listOpenRooms(raw: unknown): ListedRoom[] {
  if (!raw || typeof raw !== 'object') return []
  const out: ListedRoom[] = []
  for (const [code, v] of Object.entries(raw as Record<string, Partial<OpenRoom>>)) {
    if (!v || typeof v.game !== 'string' || typeof v.host !== 'string' || typeof v.players !== 'number' || typeof v.at !== 'number') continue
    const r: ListedRoom = { code, game: v.game, host: v.host, players: v.players, at: v.at }
    if (v.max) r.max = v.max
    if (v.script) r.script = v.script
    if (v.live === true) r.live = true
    if (v.watchOnly === true) r.watchOnly = true
    if (v.noWatch === true) r.noWatch = true
    if (!r.live && !r.watchOnly && v.max && v.players >= v.max) r.full = true
    out.push(r)
  }
  return out.sort(roomOrder)
}

/** The rooms someone can join: a lobby the host listed, not full. */
export const joinable = (rooms: ListedRoom[]): ListedRoom[] => rooms.filter(r => !r.full && !r.live && !r.watchOnly)
/** The rooms the list shows: those to join, and every other one to watch. */
export const listable = (rooms: ListedRoom[]): ListedRoom[] => rooms.filter(r => !r.full)

/** "5 playing" */
export const playingText = (players: number): string => `${players} playing`

/** "6 of 15", or "3 joined" where the game has no limit. */
export function seatsText(players: number, max?: number): string {
  return max ? `${players} of ${max}` : `${players} joined`
}

/** "just now", "5 min ago", "2 h ago" */
export function openedAgo(at: number, now: number = Date.now()): string {
  const min = Math.floor((now - at) / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  return `${Math.floor(min / 60)} h ago`
}

/** Why a room left the list (or can't be joined from it), as its ticket's second line says it. */
export type LeftReason = 'started' | 'filled' | 'unlisted'
export const LEFT_LINE: Record<LeftReason, string> = {
  started: 'Just started',
  filled: 'Just filled · leaving the list',
  unlisted: 'No longer listed',
}

/**
 * Whether a listed room can still be joined, from the room as it stands (`phase`, `open`, seats taken), or why not.
 * `room` null: it's gone.
 */
export function deadReason(room: { phase?: string; open?: number | null; players?: number } | null, max?: number): LeftReason | null {
  if (!room || !room.phase) return 'unlisted'
  if (room.phase !== 'lobby') return 'started'
  if (max && (room.players ?? 0) >= max) return 'filled'
  if (!room.open) return 'unlisted'
  return null
}
