import { useCallback, useEffect, useState } from 'react'
import type { RoleId } from '../types/game'

/**
 * Clocktower: your private guesses at other players' roles (hold a token by day to set one).
 * They live only on this phone (localStorage, per room and per player), are never written to the game,
 * and are cleared when the room goes back to the lobby for a new game.
 *
 * Per player as well as per room because one phone can be several players: solo test mode plays every
 * seat from one phone, and a guess made as one player must not show up for the others.
 */
type Guesses = Record<string, RoleId>

const EVENT = 'pg-role-guesses'
const PREFIX = 'botc_guess_'
const key = (roomCode: string, ownerId: string) => `${PREFIX}${roomCode}_${ownerId}`

function read(roomCode: string, ownerId: string): Guesses {
  try {
    const raw = localStorage.getItem(key(roomCode, ownerId))
    return raw ? (JSON.parse(raw) as Guesses) : {}
  } catch { return {} }
}

function write(roomCode: string, ownerId: string, g: Guesses) {
  try {
    if (Object.keys(g).length === 0) localStorage.removeItem(key(roomCode, ownerId))
    else localStorage.setItem(key(roomCode, ownerId), JSON.stringify(g))
  } catch { /* storage blocked: guesses last until the page reloads */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: roomCode }))
}

/** Forget every guess for this room, whoever made it (a new game is starting). */
export function clearRoleGuesses(roomCode: string) {
  try {
    const mine = Object.keys(localStorage).filter(k => k === `${PREFIX}${roomCode}` || k.startsWith(`${PREFIX}${roomCode}_`))
    mine.forEach(k => localStorage.removeItem(k))
  } catch { /* nothing stored */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: roomCode }))
}

/** `ownerId`'s guesses for this room, kept in step across every component that shows a token. */
export function useRoleGuesses(roomCode: string | undefined, ownerId: string | undefined) {
  const [guesses, setGuesses] = useState<Guesses>(() => (roomCode && ownerId ? read(roomCode, ownerId) : {}))
  useEffect(() => {
    if (!roomCode || !ownerId) { setGuesses({}); return }
    setGuesses(read(roomCode, ownerId))
    const on = (e: Event) => { if ((e as CustomEvent).detail === roomCode) setGuesses(read(roomCode, ownerId)) }
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [roomCode, ownerId])
  const setGuess = useCallback((playerId: string, role: RoleId | null) => {
    if (!roomCode || !ownerId) return
    const next = { ...read(roomCode, ownerId) }
    if (role) next[playerId] = role
    else delete next[playerId]
    write(roomCode, ownerId, next)
  }, [roomCode, ownerId])
  return { guesses, setGuess }
}
