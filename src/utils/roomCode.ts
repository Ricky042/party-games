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
