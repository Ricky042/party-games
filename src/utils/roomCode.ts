const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no confusable chars (0/O, 1/I)
export const ROOM_CODE_CHARS = CHARS

export function generateRoomCode(): string {
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += CHARS[Math.floor(Math.random() * CHARS.length)]
  }
  return code
}

export function generatePlayerId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

// ── Player ID lives in sessionStorage (per-tab) ──────────────────────────────
// This means each browser tab is a different player, which enables multi-tab
// testing on one computer. On a real phone each tab is the same person anyway.
const SESSION_KEY_PLAYER = 'botc_player_id'

export function getStoredPlayerId(): string {
  // Only reuse a stored playerId when reconnecting to an active room.
  // No room = fresh tab or post-game home screen: always generate a new identity.
  const hasRoom = !!sessionStorage.getItem(SESSION_KEY_ROOM)
  if (hasRoom) {
    const existing = sessionStorage.getItem(SESSION_KEY_PLAYER)
    if (existing) return existing
  }
  const id = generatePlayerId()
  sessionStorage.setItem(SESSION_KEY_PLAYER, id)
  return id
}

// ── Player name lives in localStorage (persists so they don't retype it) ─────
const STORAGE_KEY_NAME = 'botc_player_name'

export function getStoredName(): string {
  return localStorage.getItem(STORAGE_KEY_NAME) ?? ''
}

export function storeName(name: string): void {
  localStorage.setItem(STORAGE_KEY_NAME, name)
  // mirrored into the player's profile (docs/phase1-plan.md); loaded on demand so this file stays free of Firebase
  import('./profileStore').then(m => m.mirrorName(name)).catch(() => {})
}

// ── Name validation ───────────────────────────────────────────────────────────
// Returns a sanitised name (trimmed, collapsed spaces) or null if it contains
// disallowed characters (emojis, control chars, symbols outside basic punctuation).
const ALLOWED_NAME = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 '\-.]{1,20}$/

export function sanitizeName(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s+/g, ' ')
  if (!ALLOWED_NAME.test(trimmed)) return null
  return trimmed
}

// Returns an error string, or null if the name is valid and available.
export function validateName(name: string, existingNames: string[], roomCode: string, ownCurrentName?: string): string | null {
  const clean = sanitizeName(name)
  if (!clean) return 'Name can only contain letters, numbers, spaces, hyphens, apostrophes, or periods (no emojis or symbols).'
  if (clean.length < 1) return 'Name cannot be empty.'
  const lower = clean.toLowerCase()
  if (lower === roomCode.trim().toLowerCase()) return 'Name cannot be the same as the room code.'
  const duplicate = existingNames.some(n => n.toLowerCase() === lower && n !== ownCurrentName)
  if (duplicate) return 'That name is already taken in this room.'
  return null
}

// ── Room code lives in sessionStorage (per-tab: new tab → home screen) ───────
const SESSION_KEY_ROOM = 'botc_room_code'

export function getStoredRoom(): string {
  return sessionStorage.getItem(SESSION_KEY_ROOM) ?? ''
}

export function storeRoom(code: string): void {
  sessionStorage.setItem(SESSION_KEY_ROOM, code)
}

export function clearRoom(): void {
  sessionStorage.removeItem(SESSION_KEY_ROOM)
}

/** This tab becomes an existing player (rejoining a seat): the id is the seat, so nothing in the game moves. */
export function adoptPlayerId(id: string): void {
  sessionStorage.setItem(SESSION_KEY_PLAYER, id)
}

// ── Seats this phone has held live in localStorage, so closing the app doesn't lose them ──
const STORAGE_KEY_SEATS = 'pg_seats'
const STORAGE_KEY_LAST_ROOM = 'pg_last_room'
const STORAGE_KEY_SOLO_ROOM = 'pg_solo_room'
const MAX_REMEMBERED_SEATS = 6

function readSeats(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY_SEATS) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch { return {} }
}

/** Remember that this phone is player `id` in room `code` (the newest few rooms are kept). */
export function rememberSeat(code: string, id: string): void {
  try {
    const seats = readSeats()
    if (seats[code] === id && localStorage.getItem(STORAGE_KEY_LAST_ROOM) === code) return
    delete seats[code]
    seats[code] = id
    const codes = Object.keys(seats)
    for (const old of codes.slice(0, Math.max(0, codes.length - MAX_REMEMBERED_SEATS))) delete seats[old]
    localStorage.setItem(STORAGE_KEY_SEATS, JSON.stringify(seats))
    localStorage.setItem(STORAGE_KEY_LAST_ROOM, code)
  } catch { /* storage blocked: rejoining falls back to picking a seat */ }
}

export function rememberedSeat(code: string): string | null {
  return readSeats()[code] ?? null
}

/** The room Home offers to rejoin: the last one this phone sat in and didn't leave on purpose. */
export function getLastRoom(): string {
  try { return localStorage.getItem(STORAGE_KEY_LAST_ROOM) ?? '' } catch { return '' }
}

export function clearLastRoom(): void {
  try { localStorage.removeItem(STORAGE_KEY_LAST_ROOM) } catch { /* nothing to clear */ }
}

/** A solo test room belongs to one phone, which clears it up itself the next time it opens the app. */
export function getSoloRoom(): string {
  try { return localStorage.getItem(STORAGE_KEY_SOLO_ROOM) ?? '' } catch { return '' }
}

export function storeSoloRoom(code: string): void {
  try {
    if (code) localStorage.setItem(STORAGE_KEY_SOLO_ROOM, code)
    else localStorage.removeItem(STORAGE_KEY_SOLO_ROOM)
  } catch { /* the sweep of empty rooms catches it instead */ }
}
