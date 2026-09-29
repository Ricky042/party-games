import { useCallback, useEffect, useState } from 'react'
import type { RoleId } from '../types/game'

/**
 * Clocktower: your private guesses at other players' roles (hold a token by day to set one).
 * They live only on this phone (localStorage, per room), are never written to the game, and are
 * cleared when the room goes back to the lobby for a new game.
 */
type Guesses = Record<string, RoleId>

const EVENT = 'pg-role-guesses'
const key = (roomCode: string) => `botc_guess_${roomCode}`

function read(roomCode: string): Guesses {
  try {
    const raw = localStorage.getItem(key(roomCode))
    return raw ? (JSON.parse(raw) as Guesses) : {}
  } catch { return {} }
}

function write(roomCode: string, g: Guesses) {
  try {
    if (Object.keys(g).length === 0) localStorage.removeItem(key(roomCode))
    else localStorage.setItem(key(roomCode), JSON.stringify(g))
  } catch { /* storage blocked: guesses last until the page reloads */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: roomCode }))
}

/** Forget every guess for this room (a new game is starting). */
export function clearRoleGuesses(roomCode: string) {
  write(roomCode, {})
}

/** The guesses for this room, kept in step across every component that shows a token. */
export function useRoleGuesses(roomCode: string | undefined) {
  const [guesses, setGuesses] = useState<Guesses>(() => (roomCode ? read(roomCode) : {}))
  useEffect(() => {
    if (!roomCode) return
    setGuesses(read(roomCode))
    const on = (e: Event) => { if ((e as CustomEvent).detail === roomCode) setGuesses(read(roomCode)) }
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [roomCode])
  const setGuess = useCallback((playerId: string, role: RoleId | null) => {
    if (!roomCode) return
    const next = { ...read(roomCode) }
    if (role) next[playerId] = role
    else delete next[playerId]
    write(roomCode, next)
  }, [roomCode])
  return { guesses, setGuess }
}
