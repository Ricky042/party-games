import { useEffect, useRef, useState, useCallback } from 'react'
import {
  ref, onValue, set, update, get, remove, query,
  orderByChild, startAt, endAt, serverTimestamp,
  onDisconnect as fbOnDisconnect, DataSnapshot
} from 'firebase/database'
import { db } from '../firebase'
import { BotcScript, GameEvent, GameState, NightEntry, NightInfoPayload, NightLogEntry, Nomination, Player, RoleId } from '../types/game'
import { FAGameState } from '../types/fakeArtist'
import { SkullGameState, SkullPlayer } from '../types/skull'
import { WOEGameState } from '../types/whatOnEarth'
import { SpyfallGameState } from '../types/spyfall'
import { TRBGameState } from '../types/twoRooms'
import { buildFAPlayer } from '../utils/faGameLogic'
import { buildSkullPlayer, buildInitialSkullState } from '../utils/skullLogic'
import type { HarmoniesState } from '../types/harmonies'
import { buildHarmoniesPlayer, buildInitialHarmoniesState, normalizeHarmonies, HARMONIES_MAX_PLAYERS } from '../utils/harmoniesLogic'
import type { DuelState } from '../types/duel'
import { buildDuelPlayer, buildInitialDuelState, normalizeDuel, DUEL_PLAYERS } from '../utils/duelLogic'
import { buildWOEPlayer, buildInitialWOEState, joinWOELate } from '../utils/woeGameLogic'
import { buildSpyfallPlayer, buildInitialSpyfallState } from '../utils/spyfallLogic'
import { buildTRBPlayer, buildInitialTRBState } from '../utils/twoRoomsLogic'
import {
  generateRoomCode, generatePlayerId, getStoredPlayerId, storeRoom, getStoredRoom, clearRoom, validateName,
  adoptPlayerId, rememberSeat, rememberedSeat, getLastRoom, clearLastRoom, getSoloRoom, storeSoloRoom,
} from '../utils/roomCode'
import {
  awaySeats, canJoinLate, emptyWithout, hostPaths, nextHost, nobodyElseConnected,
  shouldCloseRoom, EMPTY_SOLO_ROOM_MS, OLD_ROOM_MS,
} from '../utils/roomSeats'
import type { Room, Seat } from '../utils/roomSeats'

/** A started game was found with no seat for this phone: the seats it could take back, and whether it may join as new. */
export interface SeatChoice {
  code: string
  name: string
  seats: Seat[]
  canJoinLate: boolean
}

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
    nightChoices:       gs.nightChoices      ?? {},
    nightTimerEndsAt:   gs.nightTimerEndsAt  ?? null,
    nightResolved:      gs.nightResolved     ?? false,
    dawnTimerEndsAt:    gs.dawnTimerEndsAt   ?? null,
    nominations:        normalizeNominations(gs.nominations),
    nightLog:           normalizeNightLog(gs.nightLog),
    killedLastNightIds: Array.isArray(gs.killedLastNightIds) ? gs.killedLastNightIds : Object.values(gs.killedLastNightIds ?? {}),
    eventLog:           toArray<GameEvent>(gs.eventLog).map(ev =>
                          ev.t === 'nightDeaths' ? { ...ev, deaths: toArray<string>(ev.deaths) }
                          : ev.t === 'nomination' ? { ...ev, votes: toArray<string>(ev.votes) } : ev),
    soothsayerGuessedIds: toArray<string>(gs.soothsayerGuessedIds),
    nightTruth:         Object.fromEntries(Object.entries(gs.nightTruth ?? {}).map(([k, v]) =>
                          [k, { poisoned: toArray<string>(v?.poisoned), drunk: toArray<string>(v?.drunk) }])),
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
    const list = Array.isArray(entries) ? entries as NightLogEntry[] : Object.values(entries ?? {}) as NightLogEntry[]
    result[id] = list.map(entry => (entry?.e ? { ...entry, e: normalizeNightEntry(entry.e) } : entry))
  }
  return result
}

// Firebase drops empty arrays, so a structured night entry can come back without its lists (a Minion's team
// entry has no bluffs): put them back so the history can always map over them.
function normalizeNightEntry(e: NightEntry): NightEntry {
  switch (e.k) {
    case 'act': return { ...e, targets: toArray<string>(e.targets) }
    case 'oneOf': return { ...e, ids: toArray<string>(e.ids) }
    case 'yesNo': return { ...e, ids: toArray<string>(e.ids) }
    case 'count': return e.ids ? { ...e, ids: toArray<string>(e.ids) } : e
    case 'team': return { ...e, minionIds: toArray<string>(e.minionIds), bluffs: toArray<RoleId>(e.bluffs), ...(e.minionRoles ? { minionRoles: toArray<RoleId>(e.minionRoles) } : {}) }
    case 'grimoire': return { ...e, rows: toArray(e.rows) }
    case 'roles': return { ...e, roles: toArray<RoleId>(e.roles) }
    default: return e
  }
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

function normalizeFAGame(data: unknown): FAGameState {
  const gs = data as FAGameState
  return {
    ...gs,
    players:   gs.players   ?? {},
    strokes:   gs.strokes   ?? {},
    votes:     gs.votes     ?? {},
    seatOrder: Array.isArray(gs.seatOrder)  ? gs.seatOrder  : Object.values(gs.seatOrder  ?? {}),
    drawOrder: Array.isArray(gs.drawOrder)  ? gs.drawOrder  : Object.values(gs.drawOrder  ?? {}),
    fakeArtistGuess: gs.fakeArtistGuess ?? null,
    guessTimerEndsAt: gs.guessTimerEndsAt ?? null,
    voteTimerEndsAt:  gs.voteTimerEndsAt  ?? null,
    drawTimerEndsAt:  gs.drawTimerEndsAt  ?? null,
    winner:    gs.winner    ?? null,
    winReason: gs.winReason ?? null,
  }
}

function normalizeSkullGame(data: unknown): SkullGameState {
  const gs = data as SkullGameState
  const players: Record<string, SkullPlayer> = {}
  for (const [id, p] of Object.entries(gs.players ?? {})) {
    players[id] = {
      ...p,
      hand:  Array.isArray(p.hand)  ? p.hand  : Object.values(p.hand  ?? {}),
      stack: Array.isArray(p.stack) ? p.stack : Object.values(p.stack ?? {}),
    }
  }
  return {
    ...gs,
    players,
    seatOrder:     Array.isArray(gs.seatOrder) ? gs.seatOrder : Object.values(gs.seatOrder ?? {}),
    flippedCounts: gs.flippedCounts ?? {},
    roundResult:   gs.roundResult   ?? null,
    roundWinnerId: gs.roundWinnerId ?? null,
    skullOwnerId:  gs.skullOwnerId  ?? null,
    winner:        gs.winner        ?? null,
  }
}

function normalizeWOEGame(data: unknown): WOEGameState {
  const gs = data as WOEGameState
  let teams: WOEGameState['teams'] = null
  if (gs.teams) {
    teams = {} as NonNullable<WOEGameState['teams']>
    for (const [tid, team] of Object.entries(gs.teams)) {
      teams[tid as 'A' | 'B'] = {
        ...team,
        memberIds: Array.isArray(team.memberIds) ? team.memberIds : Object.values(team.memberIds ?? {}),
      }
    }
  }
  return {
    ...gs,
    mode: gs.mode ?? 'ffa',
    players:   gs.players   ?? {},
    seatOrder: Array.isArray(gs.seatOrder) ? gs.seatOrder : Object.values(gs.seatOrder ?? {}),
    deck:      Array.isArray(gs.deck)      ? gs.deck      : Object.values(gs.deck      ?? {}),
    alienIds:  Array.isArray(gs.alienIds)  ? gs.alienIds  : (gs.alienIds ? Object.values(gs.alienIds) : null),
    tiebreakerIds: Array.isArray(gs.tiebreakerIds) ? gs.tiebreakerIds : Object.values(gs.tiebreakerIds ?? {}),
    winnerIds: Array.isArray(gs.winnerIds) ? gs.winnerIds : Object.values(gs.winnerIds ?? {}),
    alienGuessCounts: gs.alienGuessCounts ?? {},
    currentConcept: gs.currentConcept ?? null,
    turnTimerEndsAt: gs.turnTimerEndsAt ?? null,
    triggeredAtTurnIndex: gs.triggeredAtTurnIndex ?? null,
    winReason: gs.winReason ?? null,
    teams,
    firstTeamId: gs.firstTeamId ?? null,
    currentTeamId: gs.currentTeamId ?? null,
    unlimitedSkips: gs.unlimitedSkips ?? false,
    finalRoundTriggered: gs.finalRoundTriggered ?? false,
    activeAbduction: gs.activeAbduction ?? null,
    activeInvasion: gs.activeInvasion ?? null,
    turnStartPositions: gs.turnStartPositions ?? { A: 0, B: 0 },
    turnRecap: gs.turnRecap ?? null,
  }
}

function normalizeSpyfallGame(data: unknown): SpyfallGameState {
  const gs = data as SpyfallGameState
  return {
    ...gs,
    players:   gs.players   ?? {},
    seatOrder: Array.isArray(gs.seatOrder) ? gs.seatOrder : Object.values(gs.seatOrder ?? {}),
    locationMode: gs.locationMode ?? 'custom',
    locations: Array.isArray(gs.locations) ? gs.locations : Object.values(gs.locations ?? {}),
    usedLocationIds: Array.isArray(gs.usedLocationIds) ? gs.usedLocationIds : Object.values(gs.usedLocationIds ?? {}),
    currentRound: gs.currentRound
      ? {
          ...gs.currentRound,
          timerEndsAt: gs.currentRound.timerEndsAt ?? null,
          roleAssignments: gs.currentRound.roleAssignments ?? {},
          bannedRoles: Array.isArray(gs.currentRound.bannedRoles) ? gs.currentRound.bannedRoles : Object.values(gs.currentRound.bannedRoles ?? {}),
        }
      : null,
    activeVote: gs.activeVote
      ? { ...gs.activeVote, votes: gs.activeVote.votes ?? {} }
      : null,
    lastVoteOutcome: gs.lastVoteOutcome ?? null,
    roundResult: gs.roundResult ?? null,
  }
}

function normalizeTRBGame(data: unknown): TRBGameState {
  const gs = data as TRBGameState
  return {
    ...gs,
    players:   gs.players   ?? {},
    seatOrder: Array.isArray(gs.seatOrder) ? gs.seatOrder : Object.values(gs.seatOrder ?? {}),
    roundIndex: gs.roundIndex ?? -1,
    roundTimerEndsAt: gs.roundTimerEndsAt ?? null,
  }
}

function gamesRef(roomCode: string) {
  return ref(db, `games/${roomCode}`)
}

// generateRoomCode() has no collision check of its own — with 33^6 ≈ 1.3B possible codes a
// collision is rare, but a raw set() on a collision would silently overwrite someone else's
// live game. Confirm the code is actually free before handing it back.
async function generateUniqueRoomCode(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const code = generateRoomCode()
    const snap = await get(gamesRef(code))
    if (!snap.exists()) return code
  }
  throw new Error('Could not generate a unique room code — please try again.')
}

// Look at rooms more than a day old that the idle sweep can't see (no idle stamp): ones from before the stamp
// existed, with nobody connected, and anything past the 30-day limit. Runs fire-and-forget on room creation.
async function cleanupStaleRooms() {
  const now = Date.now()
  try {
    const staleQ = query(ref(db, 'games'), orderByChild('createdAt'), endAt(now - OLD_ROOM_MS))
    const snap   = await get(staleQ)
    if (snap.exists()) {
      const deletions: Record<string, null> = {}
      snap.forEach(child => { if (shouldCloseRoom(child.val() as Room, now)) deletions[`games/${child.key}`] = null })
      if (Object.keys(deletions).length) await update(ref(db), deletions)
    }
  } catch { /* non-critical */ }
  sweepEmptyRooms()
}

// Delete rooms nobody has been connected to for long enough: 30 minutes for a lobby or a finished game,
// 7 days for a game in progress (a table that stopped for the night), 5 minutes for a solo test room.
// The last phone to drop leaves `idleAt` behind (onDisconnect), since by then no phone is around to delete the room itself.
async function sweepEmptyRooms() {
  const now = Date.now()
  try {
    const idleQ = query(ref(db, 'games'), orderByChild('idleAt'), startAt(1), endAt(now - EMPTY_SOLO_ROOM_MS))
    const snap  = await get(idleQ)
    if (!snap.exists()) return
    const deletions: Record<string, null> = {}
    snap.forEach(child => { if (shouldCloseRoom(child.val() as Room, now)) deletions[`games/${child.key}`] = null })
    if (Object.keys(deletions).length) await update(ref(db), deletions)
  } catch { /* non-critical */ }
}

// A solo test room this phone left open (the tab was closed mid-test): nothing can get back into it,
// so delete it unless another tab is still in it.
async function clearOrphanSoloRoom() {
  const code = getSoloRoom()
  if (!code || code === getStoredRoom()) return
  try {
    const snap = await get(ref(db, `games/${code}/idleAt`))
    if (snap.exists()) await remove(gamesRef(code))
    storeSoloRoom('')
  } catch { /* try again next time */ }
}

function loadSoloIds(): string[] {
  try { return JSON.parse(sessionStorage.getItem('botc_solo_players') ?? '[]') } catch { return [] }
}

function clearSoloStorage() {
  sessionStorage.removeItem('botc_solo_players')
  sessionStorage.removeItem('botc_solo_active')
}

export function useGame() {
  const [gameState, setGameState]         = useState<GameState | null>(null)
  const [faGameState, setFAGameState]     = useState<FAGameState | null>(null)
  const [skullGameState, setSkullGameState] = useState<SkullGameState | null>(null)
  const [harmoniesGameState, setHarmoniesGameState] = useState<HarmoniesState | null>(null)
  const [duelGameState, setDuelGameState] = useState<DuelState | null>(null)
  const [woeGameState, setWOEGameState]   = useState<WOEGameState | null>(null)
  const [spyfallGameState, setSpyfallGameState] = useState<SpyfallGameState | null>(null)
  const [trbGameState, setTRBGameState] = useState<TRBGameState | null>(null)
  // The room as stored, for what every game shares (seats, host, who's connected): see utils/roomSeats.ts
  const [room, setRoom]               = useState<Room | null>(null)
  const [roomCode, setRoomCode]       = useState<string>(getStoredRoom)
  // Fixed connection-owner ID (the real Firebase client identity for this tab)
  const [connectionOwnerId, setConnectionOwnerId] = useState<string>(getStoredPlayerId)
  const [seatChoice, setSeatChoice] = useState<SeatChoice | null>(null)
  // The room Home offers to go back to (this phone's last room, if it's still there with its seat in it)
  const [rejoinOffer, setRejoinOffer] = useState<{ code: string; name: string } | null>(null)
  // Solo mode: list of all fake player IDs and which one is currently "active"
  const [soloPlayerIds, setSoloPlayerIds]           = useState<string[]>(loadSoloIds)
  const [activeSoloPlayerId, setActiveSoloPlayerId] = useState<string>(
    () => sessionStorage.getItem('botc_solo_active') ?? ''
  )
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState<string | null>(null)
  const [roomClosed, setRoomClosed] = useState(false)
  // Set while this device is closing the room itself, so the host doesn't get the
  // "The host closed the room" screen for their own action.
  const closedByMeRef = useRef(false)
  const unsubRef     = useRef<(() => void) | null>(null)
  // Set while this phone is leaving, so presence doesn't mark it back in on its way out.
  const leavingRef   = useRef(false)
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
        closedByMeRef.current = false
        setRoomClosed(false)
        const raw = snap.val()
        setRoom(raw as Room)
        if (raw?.gameType === 'duel') {
          setDuelGameState(normalizeDuel(raw))
          setHarmoniesGameState(null)
          setGameState(null)
          setFAGameState(null)
          setSkullGameState(null)
          setWOEGameState(null)
          setSpyfallGameState(null)
          setTRBGameState(null)
          setLoading(false)
          return
        }
        setDuelGameState(null)
        if (raw?.gameType === 'harmonies') {
          setHarmoniesGameState(normalizeHarmonies(raw))
          setGameState(null)
          setFAGameState(null)
          setSkullGameState(null)
          setWOEGameState(null)
          setSpyfallGameState(null)
          setTRBGameState(null)
          setLoading(false)
          return
        }
        setHarmoniesGameState(null)
        if (raw?.gameType === 'fakeArtist') {
          setFAGameState(normalizeFAGame(raw))
          setGameState(null)
          setSkullGameState(null)
          setWOEGameState(null)
          setSpyfallGameState(null)
          setTRBGameState(null)
        } else if (raw?.gameType === 'skull') {
          setSkullGameState(normalizeSkullGame(raw))
          setGameState(null)
          setFAGameState(null)
          setWOEGameState(null)
          setSpyfallGameState(null)
          setTRBGameState(null)
        } else if (raw?.gameType === 'whatOnEarth') {
          setWOEGameState(normalizeWOEGame(raw))
          setGameState(null)
          setFAGameState(null)
          setSkullGameState(null)
          setSpyfallGameState(null)
          setTRBGameState(null)
        } else if (raw?.gameType === 'spyfall') {
          setSpyfallGameState(normalizeSpyfallGame(raw))
          setGameState(null)
          setFAGameState(null)
          setSkullGameState(null)
          setWOEGameState(null)
          setTRBGameState(null)
        } else if (raw?.gameType === 'twoRooms') {
          setTRBGameState(normalizeTRBGame(raw))
          setGameState(null)
          setFAGameState(null)
          setSkullGameState(null)
          setWOEGameState(null)
          setSpyfallGameState(null)
        } else {
          setGameState(normalize(raw))
          setFAGameState(null)
          setSkullGameState(null)
          setWOEGameState(null)
          setSpyfallGameState(null)
          setTRBGameState(null)
        }
      } else {
        setGameState(prev => {
          if (prev !== null && !closedByMeRef.current) setRoomClosed(true)
          return null
        })
        setFAGameState(prev => {
          if (prev !== null && !closedByMeRef.current) setRoomClosed(true)
          return null
        })
        setSkullGameState(prev => {
          if (prev !== null && !closedByMeRef.current) setRoomClosed(true)
          return null
        })
        setHarmoniesGameState(prev => {
          if (prev !== null && !closedByMeRef.current) setRoomClosed(true)
          return null
        })
        setDuelGameState(prev => {
          if (prev !== null && !closedByMeRef.current) setRoomClosed(true)
          return null
        })
        setWOEGameState(prev => {
          if (prev !== null && !closedByMeRef.current) setRoomClosed(true)
          return null
        })
        setSpyfallGameState(prev => {
          if (prev !== null && !closedByMeRef.current) setRoomClosed(true)
          return null
        })
        setTRBGameState(prev => {
          if (prev !== null && !closedByMeRef.current) setRoomClosed(true)
          return null
        })
        setRoom(null)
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

  // ── Presence / onDisconnect (every game) ─────────────────────────────────────
  // A seat is marked away when its phone's connection drops and back when it returns. The room itself
  // carries `idleAt`: every phone asks Firebase to stamp it as it drops and any connected phone clears it,
  // so it only stays set once nobody is connected (sweepEmptyRooms deletes the room some time later).
  const seated = !!room?.players?.[connectionOwnerId]
  const present = !!roomCode && (isSoloMode ? !!room : seated)
  useEffect(() => {
    if (!present) return
    const connRef   = ref(db, `games/${roomCode}/players/${connectionOwnerId}/connected`)
    const idleRef   = ref(db, `games/${roomCode}/idleAt`)
    const fbConnRef = ref(db, '.info/connected')

    function reestablishPresence() {
      if (leavingRef.current) return
      // solo test mode: one phone plays every seat, so there's no seat of its own to mark
      const here: Record<string, unknown> = isSoloMode
        ? { idleAt: null, solo: true }
        : { idleAt: null, [`players/${connectionOwnerId}/connected`]: true, [`players/${connectionOwnerId}/left`]: null }
      update(gamesRef(roomCode), here).catch(() => {})
      if (!isSoloMode) {
        fbOnDisconnect(connRef).cancel()
        fbOnDisconnect(connRef).set(false)
      }
      fbOnDisconnect(idleRef).cancel()
      fbOnDisconnect(idleRef).set(serverTimestamp())
    }

    reestablishPresence()

    // Firebase's own connection state — fires when SDK reconnects after a drop
    const unsubFbConn = onValue(fbConnRef, snap => {
      if (snap.val() === true) reestablishPresence()
    })

    // Belt-and-suspenders: also catch page visibility and network events
    const onVisible = () => { if (document.visibilityState === 'visible') reestablishPresence() }
    const onOnline  = () => reestablishPresence()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)

    prevPhaseRef.current = gameState?.phase ?? null
    return () => {
      unsubFbConn()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, connectionOwnerId, isSoloMode, present, room?.phase])

  // Someone else dropped while this phone is still here: the room isn't empty.
  const idleAt = room?.idleAt ?? null
  useEffect(() => {
    if (!present || idleAt === null || leavingRef.current) return
    set(ref(db, `games/${roomCode}/idleAt`), null).catch(() => {})
  }, [present, idleAt, roomCode])

  // Remember the seat on this phone, so closing the app (or the phone killing it) doesn't lose it.
  useEffect(() => {
    if (!roomCode) return
    if (isSoloMode) storeSoloRoom(roomCode)
    else if (seated) rememberSeat(roomCode, connectionOwnerId)
  }, [roomCode, isSoloMode, seated, connectionOwnerId])

  // On Home: tidy up rooms nobody is in, and see whether this phone's last room can be rejoined.
  useEffect(() => {
    setRejoinOffer(null)
    if (roomCode) return
    clearOrphanSoloRoom()
    sweepEmptyRooms()
    const code = getLastRoom()
    const seat = code ? rememberedSeat(code) : null
    if (!code || !seat) return
    let live = true
    get(gamesRef(code)).then(snap => {
      if (!live) return
      const found = (snap.val() as Room | null)?.players?.[seat]
      if (found) setRejoinOffer({ code, name: found.name })
      else clearLastRoom()
    }).catch(() => {})
    return () => { live = false }
  }, [roomCode])

  /** Step into a room, as an existing seat if one is given (the phone takes that seat's id). */
  const enterRoom = useCallback((code: string, asId?: string) => {
    if (asId) { adoptPlayerId(asId); setConnectionOwnerId(asId) }
    leavingRef.current = false
    setSeatChoice(null)
    storeRoom(code)
    setRoomCode(code)
  }, [])

  // ── Create 7 Wonders Duel game ──────────────────────────────────────────────
  const createDuelGame = useCallback(async (hostName: string): Promise<string> => {
    const code = await generateUniqueRoomCode()
    cleanupStaleRooms()
    await set(gamesRef(code), buildInitialDuelState(code, connectionOwnerId, hostName))
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create Harmonies game ────────────────────────────────────────────────────
  const createHarmoniesGame = useCallback(async (hostName: string): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const initialState = buildInitialHarmoniesState(code, connectionOwnerId, hostName)
    cleanupStaleRooms()
    await set(gamesRef(code), initialState)
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create a new game ────────────────────────────────────────────────────────
  const createGame = useCallback(async (hostName: string, initialScript?: BotcScript): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const hostPlayer: Player = {
      id: connectionOwnerId, name: hostName,
      role: 'washerwoman', displayRole: 'washerwoman',
      alive: true, ghostVoteUsed: false, poisoned: false, protected: false,
      seatIndex: 0, isHost: true, connected: true,
      roleRevealed: false, hasActedThisNight: false, butlerMasterId: null,
      neuromodCurrency: 1, installedTier: 0,
    }

    cleanupStaleRooms()
    await set(gamesRef(code), {
      roomCode: code, phase: 'lobby', dayNumber: 0, createdAt: Date.now(),
      ...(initialScript ? { script: initialScript } : {}),
      players: { [connectionOwnerId]: hostPlayer },
      seatOrder: [connectionOwnerId],
      nightStep: 0, nightActors: [], nightInfoMap: {}, nominations: {},
      nightChoices: {}, nightTimerEndsAt: null, nightResolved: false,
      dayTimerEndsAt: null, dayTimerPausedMs: null, executedTodayId: null, executedTodayRole: null,
      killedLastNightIds: [], eventLog: [], scarletWomanActivatedId: null,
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
    const code = await generateUniqueRoomCode()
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
        neuromodCurrency: 1, installedTier: 0,
      }
    })

    cleanupStaleRooms()
    await set(gamesRef(code), {
      roomCode: code, phase: 'lobby', dayNumber: 0, createdAt: Date.now(),
      players, seatOrder: playerIds,
      nightStep: 0, nightActors: [], nightInfoMap: {}, nominations: {},
      nightChoices: {}, nightTimerEndsAt: null, nightResolved: false,
      dayTimerEndsAt: null, dayTimerPausedMs: null, executedTodayId: null, executedTodayRole: null,
      killedLastNightIds: [], eventLog: [], scarletWomanActivatedId: null,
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

  // ── Create Fake Artist game ───────────────────────────────────────────────────
  const createFAGame = useCallback(async (hostName: string): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const hostPlayer = buildFAPlayer(connectionOwnerId, hostName, true, 0)
    const initialState: FAGameState = {
      gameType: 'fakeArtist',
      roomCode: code,
      phase: 'lobby',
      players: { [connectionOwnerId]: hostPlayer },
      seatOrder: [connectionOwnerId],
      hostId: connectionOwnerId,
      category: '',
      word: '',
      fakeArtistId: '',
      drawOrder: [],
      drawStep: 0,
      drawTimerEndsAt: null,
      strokes: {},
      fakeArtistGuess: null,
      guessTimerEndsAt: null,
      votes: {},
      voteTimerEndsAt: null,
      winner: null,
      winReason: null,
      createdAt: Date.now(),
    }
    cleanupStaleRooms()
    await set(gamesRef(code), initialState)
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create Skull game ────────────────────────────────────────────────────────
  const createSkullGame = useCallback(async (hostName: string): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const initialState = buildInitialSkullState(code, connectionOwnerId, hostName)
    cleanupStaleRooms()
    await set(gamesRef(code), initialState)
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create What On Earth Are You Talking About? game ──────────────────────────
  const createWOEGame = useCallback(async (hostName: string): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const initialState = buildInitialWOEState(code, connectionOwnerId, hostName)
    cleanupStaleRooms()
    await set(gamesRef(code), initialState)
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create solo test game for What On Earth ───────────────────────────────────
  const createWOESoloGame = useCallback(async (playerCount: number): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const playerIds = Array.from({ length: playerCount }, generatePlayerId)
    const initialState = buildInitialWOEState(code, playerIds[0], SOLO_NAMES[0] ?? 'Player 1')
    const players: WOEGameState['players'] = { ...initialState.players }
    playerIds.forEach((id, i) => {
      if (i === 0) return
      players[id] = buildWOEPlayer(id, SOLO_NAMES[i] ?? `Player ${i + 1}`, false, i)
    })

    cleanupStaleRooms()
    await set(gamesRef(code), { ...initialState, players, seatOrder: playerIds })

    sessionStorage.setItem('botc_solo_players', JSON.stringify(playerIds))
    sessionStorage.setItem('botc_solo_active', playerIds[0])
    setSoloPlayerIds(playerIds)
    setActiveSoloPlayerId(playerIds[0])
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [])

  // ── Create Spyfall game ───────────────────────────────────────────────────────
  const createSpyfallGame = useCallback(async (hostName: string): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const initialState = buildInitialSpyfallState(code, connectionOwnerId, hostName)
    cleanupStaleRooms()
    await set(gamesRef(code), initialState)
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create solo test game for Spyfall ──────────────────────────────────────────
  const createSpyfallSoloGame = useCallback(async (playerCount: number): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const playerIds = Array.from({ length: playerCount }, generatePlayerId)
    const initialState = buildInitialSpyfallState(code, playerIds[0], SOLO_NAMES[0] ?? 'Player 1')
    const players: SpyfallGameState['players'] = { ...initialState.players }
    playerIds.forEach((id, i) => {
      if (i === 0) return
      players[id] = buildSpyfallPlayer(id, SOLO_NAMES[i] ?? `Player ${i + 1}`, false, i)
    })

    cleanupStaleRooms()
    await set(gamesRef(code), { ...initialState, players, seatOrder: playerIds })

    sessionStorage.setItem('botc_solo_players', JSON.stringify(playerIds))
    sessionStorage.setItem('botc_solo_active', playerIds[0])
    setSoloPlayerIds(playerIds)
    setActiveSoloPlayerId(playerIds[0])
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [])

  // ── Create solo test game for Harmonies ───────────────────────────────────────
  const createHarmoniesSoloGame = useCallback(async (playerCount: number): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const playerIds = Array.from({ length: playerCount }, generatePlayerId)
    const initialState = buildInitialHarmoniesState(code, playerIds[0], SOLO_NAMES[0] ?? 'Player 1')
    const players: HarmoniesState['players'] = { ...initialState.players }
    playerIds.forEach((id, i) => {
      if (i === 0) return
      players[id] = buildHarmoniesPlayer(id, SOLO_NAMES[i] ?? `Player ${i + 1}`, false, i)
    })

    cleanupStaleRooms()
    await set(gamesRef(code), { ...initialState, players, seatOrder: playerIds })

    sessionStorage.setItem('botc_solo_players', JSON.stringify(playerIds))
    sessionStorage.setItem('botc_solo_active', playerIds[0])
    setSoloPlayerIds(playerIds)
    setActiveSoloPlayerId(playerIds[0])
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [])

  // ── 7 Wonders Duel, solo test mode: one phone plays both seats ─────────────────
  const createDuelSoloGame = useCallback(async (): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const playerIds = [generatePlayerId(), generatePlayerId()]
    const initialState = buildInitialDuelState(code, playerIds[0], SOLO_NAMES[0])
    const players: DuelState['players'] = { ...initialState.players, [playerIds[1]]: buildDuelPlayer(playerIds[1], SOLO_NAMES[1], false) }

    cleanupStaleRooms()
    await set(gamesRef(code), { ...initialState, players, seatOrder: playerIds })

    sessionStorage.setItem('botc_solo_players', JSON.stringify(playerIds))
    sessionStorage.setItem('botc_solo_active', playerIds[0])
    setSoloPlayerIds(playerIds)
    setActiveSoloPlayerId(playerIds[0])
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [])

  // ── Create Two Rooms and a Boom game ──────────────────────────────────────────
  const createTRBGame = useCallback(async (hostName: string): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const initialState = buildInitialTRBState(code, connectionOwnerId, hostName)
    cleanupStaleRooms()
    await set(gamesRef(code), initialState)
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create solo test game for Two Rooms and a Boom ────────────────────────────
  const createTRBSoloGame = useCallback(async (playerCount: number): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const playerIds = Array.from({ length: playerCount }, generatePlayerId)
    const initialState = buildInitialTRBState(code, playerIds[0], SOLO_NAMES[0] ?? 'Player 1')
    const players: TRBGameState['players'] = { ...initialState.players }
    playerIds.forEach((id, i) => {
      if (i === 0) return
      players[id] = buildTRBPlayer(id, SOLO_NAMES[i] ?? `Player ${i + 1}`, false, i)
    })

    cleanupStaleRooms()
    await set(gamesRef(code), { ...initialState, players, seatOrder: playerIds })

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
      const state = snap.val() as (GameState & { gameType?: string }) | FAGameState | SkullGameState | WOEGameState | SpyfallGameState | TRBGameState
      const isFARoom      = state.gameType === 'fakeArtist'
      const isSkullRoom   = state.gameType === 'skull'
      const isWOERoom     = state.gameType === 'whatOnEarth'
      const isSpyfallRoom = state.gameType === 'spyfall'
      const isTRBRoom     = state.gameType === 'twoRooms'
      const isHarmoniesRoom = (state as { gameType?: string }).gameType === 'harmonies'
      const isDuelRoom = (state as { gameType?: string }).gameType === 'duel'

      const found = state as unknown as Room
      if (state.players?.[connectionOwnerId]) {
        enterRoom(code)
        setLoading(false)
        return true
      }

      // This phone has sat in this room before (the app was closed, or the phone killed it): same seat again.
      // In a lobby only an away seat is taken back, so a second tab on one computer can still join as someone new.
      const mine = rememberedSeat(code)
      const mySeat = mine ? found.players?.[mine] : undefined
      if (mine && mySeat && !mySeat.bot && (state.phase !== 'lobby' || mySeat.connected === false)) {
        enterRoom(code, mine)
        setLoading(false)
        return true
      }

      if (state.phase !== 'lobby') {
        // A started game: offer the seats whose phones are away, and joining as new where the game allows it.
        const seats = awaySeats(found)
        const late = canJoinLate(found)
        if (seats.length === 0 && !late) setError('This game has already started.')
        else setSeatChoice({ code, name: playerName, seats, canJoinLate: late })
        setLoading(false)
        return false
      }

      const existingCount = Object.keys(state.players ?? {}).length
      const existingNames = Object.values(state.players ?? {}).map((p: any) => p.name as string)
      const nameErr = validateName(playerName, existingNames, code)
      if (nameErr) { setError(nameErr); setLoading(false); return false }

      if (isDuelRoom) {
        if (existingCount >= DUEL_PLAYERS) { setError('This table is full: 7 Wonders Duel is for two.'); setLoading(false); return false }
        await update(gamesRef(code), {
          [`players/${connectionOwnerId}`]: buildDuelPlayer(connectionOwnerId, playerName, false),
          seatOrder: [...(((state as unknown as DuelState).seatOrder as string[] | undefined) ?? []), connectionOwnerId],
        })
      } else if (isHarmoniesRoom) {
        if (existingCount >= HARMONIES_MAX_PLAYERS) { setError('This table is full: Harmonies seats four.'); setLoading(false); return false }
        await update(gamesRef(code), {
          [`players/${connectionOwnerId}`]: buildHarmoniesPlayer(connectionOwnerId, playerName, false, existingCount),
          seatOrder: [...(((state as unknown as HarmoniesState).seatOrder as string[] | undefined) ?? []), connectionOwnerId],
        })
      } else if (isFARoom) {
        const faPlayer = buildFAPlayer(connectionOwnerId, playerName, false, existingCount)
        await update(gamesRef(code), {
          [`players/${connectionOwnerId}`]: faPlayer,
          seatOrder: [...((state as FAGameState).seatOrder ?? []), connectionOwnerId],
        })
      } else if (isSkullRoom) {
        const skullPlayer = buildSkullPlayer(connectionOwnerId, playerName, false, existingCount)
        await update(gamesRef(code), {
          [`players/${connectionOwnerId}`]: skullPlayer,
          seatOrder: [...((state as SkullGameState).seatOrder ?? []), connectionOwnerId],
        })
      } else if (isWOERoom) {
        const woePlayer = buildWOEPlayer(connectionOwnerId, playerName, false, existingCount)
        await update(gamesRef(code), {
          [`players/${connectionOwnerId}`]: woePlayer,
          seatOrder: [...((state as WOEGameState).seatOrder ?? []), connectionOwnerId],
        })
      } else if (isSpyfallRoom) {
        const spyfallPlayer = buildSpyfallPlayer(connectionOwnerId, playerName, false, existingCount)
        await update(gamesRef(code), {
          [`players/${connectionOwnerId}`]: spyfallPlayer,
          seatOrder: [...((state as SpyfallGameState).seatOrder ?? []), connectionOwnerId],
        })
      } else if (isTRBRoom) {
        const trbPlayer = buildTRBPlayer(connectionOwnerId, playerName, false, existingCount)
        await update(gamesRef(code), {
          [`players/${connectionOwnerId}`]: trbPlayer,
          seatOrder: [...((state as TRBGameState).seatOrder ?? []), connectionOwnerId],
        })
      } else {
        const player: Player = {
          id: connectionOwnerId, name: playerName,
          role: 'washerwoman', displayRole: 'washerwoman',
          alive: true, ghostVoteUsed: false, poisoned: false, protected: false,
          seatIndex: existingCount, isHost: false, connected: true,
          roleRevealed: false, hasActedThisNight: false, butlerMasterId: null,
          neuromodCurrency: 1, installedTier: 0,
        }
        await update(gamesRef(code), {
          [`players/${connectionOwnerId}`]: player,
          seatOrder: [...((state as GameState).seatOrder ?? []), connectionOwnerId],
        })
      }

      enterRoom(code)
      return true
    } catch (err) {
      setError((err as Error).message)
      setLoading(false)
      return false
    }
  }, [connectionOwnerId, enterRoom])

  // ── Take back a seat in a started game (from another phone, or after this one forgot it) ──────
  const claimSeat = useCallback(async (code: string, seatId: string): Promise<boolean> => {
    try {
      const snap = await get(ref(db, `games/${code}/players/${seatId}`))
      const seat = snap.val() as Seat | null
      if (!seat) { setSeatChoice(null); setError('That seat is no longer in the game.'); return false }
      if (seat.connected !== false) { setSeatChoice(null); setError(`${seat.name} is back in the game on another phone.`); return false }
      enterRoom(code, seatId)
      return true
    } catch (err) {
      setError((err as Error).message)
      return false
    }
  }, [enterRoom])

  // ── Join a game in progress as a new player (only where the game allows it) ──────────────────
  const joinLate = useCallback(async (code: string, playerName: string): Promise<boolean> => {
    try {
      const snap = await get(gamesRef(code))
      if (!snap.exists()) { setSeatChoice(null); setError('Game not found. Check the room code.'); return false }
      const raw = snap.val()
      if (!canJoinLate(raw as Room)) { setSeatChoice(null); setError('This game has already started.'); return false }
      const woe = normalizeWOEGame(raw)
      const nameErr = validateName(playerName, Object.values(woe.players).map(p => p.name), code)
      if (nameErr) { setSeatChoice(null); setError(nameErr); return false }
      await update(gamesRef(code), joinWOELate(woe, buildWOEPlayer(connectionOwnerId, playerName, false, woe.seatOrder.length)))
      enterRoom(code)
      return true
    } catch (err) {
      setError((err as Error).message)
      return false
    }
  }, [connectionOwnerId, enterRoom])

  // ── Take over as host (offered once the host's phone has been away a while) ──────────────────
  const takeOverHost = useCallback(async () => {
    if (!roomCode || !room?.players?.[myPlayerId]) return
    await update(gamesRef(roomCode), hostPaths(room, myPlayerId))
  }, [roomCode, room, myPlayerId])

  // ── Leave game ───────────────────────────────────────────────────────────────
  const leaveGame = useCallback(async () => {
    if (isSoloMode) {
      leavingRef.current = true
      if (roomCode) {
        fbOnDisconnect(ref(db, `games/${roomCode}/idleAt`)).cancel()
        await remove(gamesRef(roomCode)).catch(() => {})
      }
      storeSoloRoom('')
      setRoom(null)
      clearRoom()
      clearSoloStorage()
      setSoloPlayerIds([])
      setActiveSoloPlayerId('')
      setRoomCode('')
      setGameState(null)
      return
    }

    if (!roomCode) { clearRoom(); setRoomCode(''); return }

    const activeState = gameState ?? faGameState ?? skullGameState ?? woeGameState ?? spyfallGameState ?? trbGameState ?? harmoniesGameState ?? duelGameState
    const isLobby = activeState?.phase === 'lobby'

    // Leaving on purpose: presence stops, and Home won't offer this room again (the code still gets back in).
    leavingRef.current = true
    clearLastRoom()
    fbOnDisconnect(ref(db, `games/${roomCode}/players/${myPlayerId}`)).cancel()
    fbOnDisconnect(ref(db, `games/${roomCode}/players/${myPlayerId}/connected`)).cancel()
    fbOnDisconnect(ref(db, `games/${roomCode}/idleAt`)).cancel()

    try {
      if (isLobby && activeState) {
        const currentPlayers = Object.keys(activeState.players ?? {})
        // bots don't keep a room open or take over as host
        const remaining = currentPlayers.filter(id => id !== myPlayerId && !(activeState.players[id] as { bot?: string }).bot)
        if (remaining.length === 0) {
          closedByMeRef.current = true
          await remove(gamesRef(roomCode))
        } else {
          const newSeatOrder = (activeState.seatOrder ?? []).filter(id => id !== myPlayerId)
          const updates: Record<string, unknown> = {
            [`players/${myPlayerId}`]: null,
            seatOrder: newSeatOrder,
          }
          if (activeState.players[myPlayerId]?.isHost) {
            updates[`players/${remaining[0]}/isHost`] = true
            if (faGameState || woeGameState || spyfallGameState || trbGameState || harmoniesGameState || duelGameState) updates['hostId'] = remaining[0]
          }
          if (room && nobodyElseConnected(room, myPlayerId)) updates.idleAt = serverTimestamp()
          await update(gamesRef(roomCode), updates)
        }
      } else if (room) {
        // Mid-game, in every game: the seat stays (shown as away) and can be taken back with the code.
        // The room closes once everyone has left; a host who leaves hands the room to the next player.
        if (emptyWithout(room, myPlayerId)) {
          closedByMeRef.current = true
          await remove(gamesRef(roomCode))
        } else {
          const updates: Record<string, unknown> = {
            [`players/${myPlayerId}/connected`]: false,
            [`players/${myPlayerId}/left`]: true,
          }
          const heir = room.players?.[myPlayerId]?.isHost ? nextHost(room, myPlayerId) : null
          if (heir) Object.assign(updates, hostPaths(room, heir.id))
          if (nobodyElseConnected(room, myPlayerId)) updates.idleAt = serverTimestamp()
          await update(gamesRef(roomCode), updates)
        }
      }
    } catch { }

    setRoom(null)
    clearRoom()
    setRoomCode('')
    setGameState(null)
    setFAGameState(null)
    setSkullGameState(null)
    setWOEGameState(null)
    setSpyfallGameState(null)
    setTRBGameState(null)
    setHarmoniesGameState(null)
    setDuelGameState(null)
  }, [roomCode, myPlayerId, room, gameState, faGameState, skullGameState, woeGameState, spyfallGameState, trbGameState, harmoniesGameState, duelGameState, isSoloMode])

  // ── Generic room update (used by FA screens) ──────────────────────────────────
  const updateRoom = useCallback(async (updates: Record<string, unknown>) => {
    if (!roomCode) return
    await update(gamesRef(roomCode), flattenForFirebase(updates))
  }, [roomCode])

  // ── Path update, as given (Harmonies: harmoniesPatch already names whole keys to replace or delete) ──
  const updateRoomPaths = useCallback(async (paths: Record<string, unknown>) => {
    if (!roomCode || Object.keys(paths).length === 0) return
    await update(gamesRef(roomCode), paths)
  }, [roomCode])

  // ── Close room (host only) ────────────────────────────────────────────────────
  const closeRoom = useCallback(async () => {
    if (!roomCode) return
    closedByMeRef.current = true
    leavingRef.current = true
    if (!isSoloMode) {
      fbOnDisconnect(ref(db, `games/${roomCode}/players/${myPlayerId}`)).cancel()
      fbOnDisconnect(ref(db, `games/${roomCode}/players/${myPlayerId}/connected`)).cancel()
    }
    fbOnDisconnect(ref(db, `games/${roomCode}/idleAt`)).cancel()
    await remove(gamesRef(roomCode))
    if (isSoloMode) storeSoloRoom('')
    clearLastRoom()
    setRoom(null)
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

  const myPlayer        = gameState?.players?.[myPlayerId] ?? null
  const amHost          = myPlayer?.isHost ?? false
  const faMyPlayer      = faGameState?.players?.[myPlayerId] ?? null
  const faAmHost        = faMyPlayer?.isHost ?? false
  const skullMyPlayer   = skullGameState?.players?.[myPlayerId] ?? null
  const skullAmHost     = skullMyPlayer?.isHost ?? false
  const woeMyPlayer     = woeGameState?.players?.[myPlayerId] ?? null
  const woeAmHost       = woeMyPlayer?.isHost ?? false
  const spyfallMyPlayer = spyfallGameState?.players?.[myPlayerId] ?? null
  const spyfallAmHost   = spyfallMyPlayer?.isHost ?? false
  const trbMyPlayer     = trbGameState?.players?.[myPlayerId] ?? null
  const trbAmHost       = trbMyPlayer?.isHost ?? false
  const harmoniesMyPlayer = harmoniesGameState?.players?.[myPlayerId] ?? null
  const harmoniesAmHost   = harmoniesMyPlayer?.isHost ?? false
  const duelMyPlayer = duelGameState?.players?.[myPlayerId] ?? null
  const duelAmHost   = duelMyPlayer?.isHost ?? false

  return {
    gameState, myPlayerId, myPlayer, amHost, roomCode,
    loading, error, roomClosed,
    isSoloMode, soloPlayerIds, activeSoloPlayerId,
    setError, setRoomClosed,
    createGame, createSoloGame, createFAGame, createSkullGame, createWOEGame, createWOESoloGame,
    createSpyfallGame, createSpyfallSoloGame, createTRBGame, createTRBSoloGame, joinGame, leaveGame, closeRoom,
    room, seatChoice, dismissSeatChoice: () => setSeatChoice(null), claimSeat, joinLate, takeOverHost,
    rejoinOffer, dismissRejoinOffer: () => { clearLastRoom(); setRejoinOffer(null) },
    setGame, updateGame, updateRoom, switchSoloPlayer,
    faGameState, faMyPlayer, faAmHost,
    skullGameState, skullMyPlayer, skullAmHost,
    woeGameState, woeMyPlayer, woeAmHost,
    spyfallGameState, spyfallMyPlayer, spyfallAmHost,
    trbGameState, trbMyPlayer, trbAmHost,
    harmoniesGameState, harmoniesMyPlayer, harmoniesAmHost, createHarmoniesGame, createHarmoniesSoloGame, updateRoomPaths,
    duelGameState, duelMyPlayer, duelAmHost, createDuelGame, createDuelSoloGame,
  }
}

// Firebase update() requires dot-notation paths for nested objects.
// Empty objects ({}) are treated as null so they delete the Firebase path
// rather than silently becoming a no-op (Firebase ignores empty subtrees).
function flattenForFirebase(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}/${key}` : key
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const nested = flattenForFirebase(value as Record<string, unknown>, path)
      if (Object.keys(nested).length === 0) {
        result[path] = null  // Empty object → delete Firebase path
      } else {
        Object.assign(result, nested)
      }
    } else {
      result[path] = value
    }
  }
  return result
}
