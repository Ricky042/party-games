// Open rooms (temporary, before design's round): a host can list their lobby so others join with a tap instead of
// typing the code. The host's phone keeps a small entry at `openRooms/<code>` while the room is open and in its
// lobby; Home reads only that list, never the rooms. Pure: openRoomsStore.ts does the reading and writing.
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
  /** when the host opened it */
  at: number
}

export interface ListedRoom extends OpenRoom { code: string }

/** What the host's phone should keep at `openRooms/<code>`, or null when the room shouldn't be listed. */
export function openRoomEntry(room: Room & { script?: string }, game: string, max?: number): OpenRoom | null {
  if (!room.open || room.phase !== 'lobby' || room.solo) return null
  const seats = Object.values(room.players ?? {})
  const host = seats.find(p => p.isHost)
  if (!host) return null
  const entry: OpenRoom = { game, host: host.name, players: seats.length, at: room.open }
  if (room.script) entry.script = room.script
  if (max) entry.max = max
  return entry
}

/** The list Home shows: well-formed rooms with a seat free, newest first. */
export function listOpenRooms(raw: unknown): ListedRoom[] {
  if (!raw || typeof raw !== 'object') return []
  const out: ListedRoom[] = []
  for (const [code, v] of Object.entries(raw as Record<string, Partial<OpenRoom>>)) {
    if (!v || typeof v.game !== 'string' || typeof v.host !== 'string' || typeof v.players !== 'number' || typeof v.at !== 'number') continue
    if (v.max && v.players >= v.max) continue
    out.push({ code, game: v.game, host: v.host, players: v.players, at: v.at, ...(v.max ? { max: v.max } : {}), ...(v.script ? { script: v.script } : {}) })
  }
  return out.sort((a, b) => b.at - a.at)
}

/** "just now", "5 min ago", "2 h ago" */
export function openedAgo(at: number, now: number = Date.now()): string {
  const min = Math.floor((now - at) / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  return `${Math.floor(min / 60)} h ago`
}
