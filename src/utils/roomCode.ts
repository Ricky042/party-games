const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no confusable chars (0/O, 1/I)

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

const STORAGE_KEY_PLAYER = 'botc_player_id'
const STORAGE_KEY_NAME   = 'botc_player_name'
const STORAGE_KEY_ROOM   = 'botc_room_code'

export function getStoredPlayerId(): string {
  let id = localStorage.getItem(STORAGE_KEY_PLAYER)
  if (!id) {
    id = generatePlayerId()
    localStorage.setItem(STORAGE_KEY_PLAYER, id)
  }
  return id
}

export function getStoredName(): string {
  return localStorage.getItem(STORAGE_KEY_NAME) ?? ''
}

export function storeName(name: string): void {
  localStorage.setItem(STORAGE_KEY_NAME, name)
}

export function getStoredRoom(): string {
  return localStorage.getItem(STORAGE_KEY_ROOM) ?? ''
}

export function storeRoom(code: string): void {
  localStorage.setItem(STORAGE_KEY_ROOM, code)
}

export function clearRoom(): void {
  localStorage.removeItem(STORAGE_KEY_ROOM)
}
