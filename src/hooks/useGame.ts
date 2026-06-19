import { useEffect, useRef, useState, useCallback } from 'react'
import {
  ref, onValue, set, update, get, remove,
  onDisconnect as fbOnDisconnect, DataSnapshot
} from 'firebase/database'
import { db } from '../firebase'
import { GameState, NightInfoPayload, NightLogEntry, Nomination, Player } from '../types/game'
import { generateRoomCode, generatePlayerId, getStoredPlayerId, storeRoom, getStoredRoom, clearRoom } from '../utils/roomCode'

const SOLO_NAMES = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Hank', 'Iris', 'Jack', 'Kate', 'Liam', 'Mia', 'Noah', 'Olivia']

// Firebase omits empty objects/arrays; ensure we always have sensible defaults
function normalize(data: unknown): GameState {
  const gs = data as GameState
  return {
    ...gs,
    players:            gs.players           ?? {},
    seatOrder:          Array.isArray(gs.seatOrder)          ? gs.seatOrder          : Object.values(gs.seatOrder          ?? {}),
    nightActors:        Array.isArray(gs.nightActors)        ? gs.nightActors        : Object.values(gs.nightActors        ?? {}),
    nightInfoMap:       normalizeNightInfo(gs.nightInfoMap),
    nominations:        normalizeNominations(gs.nominations),
    nightLog:           normalizeNightLog(gs.nightLog),
    killedLastNightIds: Array.isArray(gs.killedLastNightIds) ? gs.killedLastNightIds : Object.values(gs.killedLastNightIds ?? {}),
    demonBluffs:        Array.isArray(gs.demonBluffs)        ? gs.demonBluffs        : Object.values(gs.demonBluffs        ?? {}),
  }
}

// Firebase silently drops empty arrays inside objects; this restores them
function toArray<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[]
  if (v && typeof v === 'object') return Object.values(v) as T[]
  return []
}

function normalizeNightInfo(raw: unknown): Record<string, NightInfoPayload> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, NightInfoPayload> = {}
  for (const [id, payload] of Object.entries(raw as Record<string, NightInfoPayload>)) {
    const p = payload
    if (!p) continue
    if (p.kind === 'evilReveal') {
      result[id] = {
        ...p,
        minionEntries: toArray(p.minionEntries),
        bluffs: toArray(p.bluffs),
      }
    } else if (p.kind === 'grimoire') {
      result[id] = {
        ...p,
        entries: toArray(p.entries),
      }
    } else {
      result[id] = p
    }
  }
  return result
}

function normalizeNightLog(raw: unknown): Record<string, NightLogEntry[]> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, NightLogEntry[]> = {}
  for (const [id, entries] of Object.entries(raw as Record<string, unknown>)) {
    result[id] = Array.isArray(entries) ? entries as NightLogEntry[] : Object.values(entries ?? {}) as NightLogEntry[]
  }
  return result
}

function normalizeNominations(raw: unknown): Record<string, Nomination> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, Nomination> = {}
  for (const [id, nom] of Object.entries(raw as Record<string, unknown>)) {
    const n = nom as Nomination
    result[id] = {
      ...n,
      votes: Array.isArray(n.votes) ? n.votes : Object.values((n.votes as unknown) ?? {}),
      voteDeadlineAt: n.voteDeadlineAt ?? null,
    }
  }
  return result
}

function gamesRef(roomCode: string) {
  return ref(db, `games/${roomCode}`)
}

function loadSoloIds(): string[] {
  try { return JSON.parse(sessionStorage.getItem('botc_solo_players') ?? '[]') } catch { return [] }
}

function clearSoloStorage() {
  sessionStorage.removeItem('botc_solo_players')
  sessionStorage.removeItem('botc_solo_active')
}

export function useGame() {
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [roomCode, setRoomCode]   = useState<string>(getStoredRoom)
  // Fixed connection-owner ID (the real Firebase client identity for this tab)
  const [connectionOwnerId]       = useState<string>(getStoredPlayerId)
  // Solo mode: list of all fake player IDs and which one is currently "active"
  const [soloPlayerIds, setSoloPlayerIds]           = useState<string[]>(loadSoloIds)
  const [activeSoloPlayerId, setActiveSoloPlayerId] = useState<string>(
    () => sessionStorage.getItem('botc_solo_active') ?? ''
  )
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState<string | null>(null)
  const [roomClosed, setRoomClosed] = useState(false)
  const unsubRef     = useRef<(() => void) | null>(null)
  const prevPhaseRef = useRef<string | null>(null)

  const isSoloMode = soloPlayerIds.length > 0
  // In solo mode myPlayerId tracks the currently-active fake player; otherwise it's the real tab owner
  const myPlayerId = (isSoloMode && activeSoloPlayerId) ? activeSoloPlayerId : connectionOwnerId

  // ── Subscribe to room ────────────────────────────────────────────────────────
  const subscribeToRoom = useCallback((code: string) => {
    if (unsubRef.current) unsubRef.current()
    prevPhaseRef.current = null

    const roomRef = gamesRef(code)
    const unsub = onValue(roomRef, (snap: DataSnapshot) => {
      if (snap.exists()) {
        setRoomClosed(false)
        setGameState(normalize(snap.val()))
      } else {
        setGameState(prev => {
          if (prev !== null) setRoomClosed(true)
          return null
        })
        clearRoom()
        clearSoloStorage()
        setSoloPlayerIds([])
        setActiveSoloPlayerId('')
        setRoomCode('')
      }
      setLoading(false)
    }, (err) => {
      setError(err.message)
      setLoading(false)
    })
    unsubRef.current = unsub
  }, [])

  useEffect(() => {
    if (roomCode) {
      setLoading(true)
      subscribeToRoom(roomCode)
    }
    return () => { if (unsubRef.current) unsubRef.current() }
  }, [roomCode, subscribeToRoom])

  // ── Presence / onDisconnect ──────────────────────────────────────────────────
  useEffect(() => {
    if (isSoloMode) return  // No disconnect handling needed in solo mode
    if (!roomCode || !gameState?.players?.[myPlayerId]) return

    const phase     = gameState.phase
    const playerRef = ref(db, `games/${roomCode}/players/${myPlayerId}`)
    const connRef   = ref(db, `games/${roomCode}/players/${myPlayerId}/connected`)

    set(connRef, true).catch(() => {})
    fbOnDisconnect(playerRef).cancel()
    fbOnDisconnect(connRef).cancel()

    if (phase === 'lobby') {
      fbOnDisconnect(playerRef).remove()
    } else {
      fbOnDisconnect(connRef).set(false)
    }

    prevPhaseRef.current = phase
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, myPlayerId, isSoloMode, gameState?.phase, gameState?.players?.[myPlayerId]?.connected])

  // ── Create a new game ────────────────────────────────────────────────────────
  const createGame = useCallback(async (hostName: string): Promise<string> => {
    const code = generateRoomCode()
    const hostPlayer: Player = {
      id: connectionOwnerId, name: hostName,
      role: 'washerwoman', displayRole: 'washerwoman',
      alive: true, ghostVoteUsed: false, poisoned: false, protected: false,
      seatIndex: 0, isHost: true, connected: true,
      roleRevealed: false, hasActedThisNight: false, butlerMasterId: null,
    }

    await set(gamesRef(code), {
      roomCode: code, phase: 'lobby', dayNumber: 0,
      players: { [connectionOwnerId]: hostPlayer },
      seatOrder: [connectionOwnerId],
      nightStep: 0, nightActors: [], nightInfoMap: {}, nominations: {},
      dayTimerEndsAt: null, executedTodayId: null, executedTodayRole: null,
      killedLastNightIds: [], scarletWomanActivatedId: null,
      winner: null, winReason: null, demonBluffs: [],
      fortuneTellerRedHerringId: null, impOwnerId: null,
      slayerUsed: false, virginNominated: false,
      ravenKeeperPromptId: null, ravenKeeperChoiceId: null, nightLog: {},
    })

    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create solo test game ─────────────────────────────────────────────────────
  const createSoloGame = useCallback(async (playerCount: number): Promise<string> => {
    const code = generateRoomCode()
    const playerIds = Array.from({ length: playerCount }, generatePlayerId)
    const players: Record<string, Player> = {}

    playerIds.forEach((id, i) => {
      players[id] = {
        id,
        name: SOLO_NAMES[i] ?? `Player ${i + 1}`,
        role: 'washerwoman', displayRole: 'washerwoman',
        alive: true, ghostVoteUsed: false, poisoned: false, protected: false,
        seatIndex: i, isHost: i === 0, connected: true,
        roleRevealed: false, hasActedThisNight: false, butlerMasterId: null,
      }
    })

    await set(gamesRef(code), {
      roomCode: code, phase: 'lobby', dayNumber: 0,
      players, seatOrder: playerIds,
      nightStep: 0, nightActors: [], nightInfoMap: {}, nominations: {},
      dayTimerEndsAt: null, executedTodayId: null, executedTodayRole: null,
      killedLastNightIds: [], scarletWomanActivatedId: null,
      winner: null, winReason: null, demonBluffs: [],
      fortuneTellerRedHerringId: null, impOwnerId: null,
      slayerUsed: false, virginNominated: false,
      ravenKeeperPromptId: null, ravenKeeperChoiceId: null, nightLog: {},
    })

    sessionStorage.setItem('botc_solo_players', JSON.stringify(playerIds))
    sessionStorage.setItem('botc_solo_active', playerIds[0])
    setSoloPlayerIds(playerIds)
    setActiveSoloPlayerId(playerIds[0])
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [])

  // ── Switch active solo player ─────────────────────────────────────────────────
  const switchSoloPlayer = useCallback((id: string) => {
    sessionStorage.setItem('botc_solo_active', id)
    setActiveSoloPlayerId(id)
  }, [])

  // ── Join an existing game ────────────────────────────────────────────────────
  const joinGame = useCallback(async (code: string, playerName: string): Promise<boolean> => {
    setLoading(true)
    try {
      const snap = await get(gamesRef(code))
      if (!snap.exists()) {
        setError('Game not found. Check the room code.')
        setLoading(false)
        return false
      }
      const state = snap.val() as GameState
      if (state.phase !== 'lobby') {
        if (state.players?.[connectionOwnerId]) {
          storeRoom(code)
          setRoomCode(code)
          setLoading(false)
          return true
        }
        setError('This game has already started.')
        setLoading(false)
        return false
      }

      if (state.players?.[connectionOwnerId]) {
        storeRoom(code)
        setRoomCode(code)
        setLoading(false)
        return true
      }

      const player: Player = {
        id: connectionOwnerId, name: playerName,
        role: 'washerwoman', displayRole: 'washerwoman',
        alive: true, ghostVoteUsed: false, poisoned: false, protected: false,
        seatIndex: Object.keys(state.players ?? {}).length,
        isHost: false, connected: true, roleRevealed: false,
        hasActedThisNight: false, butlerMasterId: null,
      }

      await update(gamesRef(code), {
        [`players/${connectionOwnerId}`]: player,
        seatOrder: [...(state.seatOrder ?? []), connectionOwnerId],
      })

      storeRoom(code)
      setRoomCode(code)
      return true
    } catch (err) {
      setError((err as Error).message)
      setLoading(false)
      return false
    }
  }, [connectionOwnerId])

  // ── Leave game ───────────────────────────────────────────────────────────────
  const leaveGame = useCallback(async () => {
    if (isSoloMode) {
      if (roomCode) await remove(gamesRef(roomCode)).catch(() => {})
      clearRoom()
      clearSoloStorage()
      setSoloPlayerIds([])
      setActiveSoloPlayerId('')
      setRoomCode('')
      setGameState(null)
      return
    }

    if (!roomCode) { clearRoom(); setRoomCode(''); return }

    fbOnDisconnect(ref(db, `games/${roomCode}/players/${myPlayerId}`)).cancel()
    fbOnDisconnect(ref(db, `games/${roomCode}/players/${myPlayerId}/connected`)).cancel()

    try {
      if (gameState?.phase === 'lobby') {
        const currentPlayers = Object.keys(gameState.players ?? {})
        const remaining = currentPlayers.filter(id => id !== myPlayerId)

        if (remaining.length === 0) {
          await remove(gamesRef(roomCode))
        } else {
          const newSeatOrder = (gameState.seatOrder ?? []).filter(id => id !== myPlayerId)
          const updates: Record<string, unknown> = {
            [`players/${myPlayerId}`]: null,
            seatOrder: newSeatOrder,
          }
          if (gameState.players[myPlayerId]?.isHost) {
            updates[`players/${remaining[0]}/isHost`] = true
          }
          await update(gamesRef(roomCode), updates)
        }
      } else {
        await set(ref(db, `games/${roomCode}/players/${myPlayerId}/connected`), false)
      }
    } catch { }

    clearRoom()
    setRoomCode('')
    setGameState(null)
  }, [roomCode, myPlayerId, gameState, isSoloMode])

  // ── Close room (host only) ────────────────────────────────────────────────────
  const closeRoom = useCallback(async () => {
    if (!roomCode) return
    if (!isSoloMode) {
      fbOnDisconnect(ref(db, `games/${roomCode}/players/${myPlayerId}`)).cancel()
      fbOnDisconnect(ref(db, `games/${roomCode}/players/${myPlayerId}/connected`)).cancel()
    }
    await remove(gamesRef(roomCode))
    clearRoom()
    clearSoloStorage()
    setSoloPlayerIds([])
    setActiveSoloPlayerId('')
    setRoomCode('')
    setGameState(null)
  }, [roomCode, myPlayerId, isSoloMode])

  // ── Full state write ──────────────────────────────────────────────────────────
  const setGame = useCallback(async (state: GameState) => {
    if (!roomCode) return
    await set(gamesRef(roomCode), state)
  }, [roomCode])

  // ── Partial update ────────────────────────────────────────────────────────────
  const updateGame = useCallback(async (updates: Partial<GameState>) => {
    if (!roomCode) return
    await update(gamesRef(roomCode), flattenForFirebase(updates))
  }, [roomCode])

  const myPlayer = gameState?.players?.[myPlayerId] ?? null
  const amHost   = myPlayer?.isHost ?? false

  return {
    gameState, myPlayerId, myPlayer, amHost, roomCode,
    loading, error, roomClosed,
    isSoloMode, soloPlayerIds, activeSoloPlayerId,
    setError, setRoomClosed,
    createGame, createSoloGame, joinGame, leaveGame, closeRoom,
    setGame, updateGame, switchSoloPlayer,
  }
}

// Firebase update() requires dot-notation paths for nested objects
function flattenForFirebase(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}/${key}` : key
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenForFirebase(value as Record<string, unknown>, path))
    } else {
      result[path] = value
    }
  }
  return result
}
