import { useEffect, useRef, useState, useCallback } from 'react'
import { ref, onValue, set, update, get, serverTimestamp, onDisconnect as fbOnDisconnect, DataSnapshot, goOffline, goOnline } from 'firebase/database'
import { currentUid, db } from '../firebase'
import { recStamp } from '../utils/records/adapters'
import type { RecStamp } from '../utils/records/adapters'
import { isGameOver } from '../utils/records/fromRoom'
import { stampResults } from '../utils/records/stampResults'
import type { BotcScript, GameState } from '../types/game'
import { buildWOEPlayer, joinWOELate } from '../utils/woeGameLogic'
import { generatePlayerId, getStoredPlayerId, storeRoom, getStoredRoom, clearRoom, validateName, adoptPlayerId, rememberSeat, rememberedSeat, getLastRoom, clearLastRoom, storeSoloRoom } from '../utils/roomCode'
import { awaySeats, canJoinLate, emptyWithout, hostPaths, nextHost, nobodyElseConnected } from '../utils/roomSeats'
import type { Room, Seat } from '../utils/roomSeats'
import { GAME_DEFS, NO_GAME, activeGameKey, gameKeyOf, retiredGameOf } from './gameDefs'
import type { GameKey, GameStates, RetiredGameKey } from './gameDefs'
import { normalizeWOEGame } from './normalize'
import type { WingspanState } from '../types/wingspan'
import { wingspanPatch } from '../utils/wingspan/wingspanLogic'
import type { TendState } from '../types/tend'
import { tendPatch } from '../utils/tend/tendLogic'
import type { HeatState } from '../types/heat'
import { heatPatch } from '../utils/heat/heatLogic'
import type { LlState } from '../types/lastLight'
import { llPatch } from '../utils/lastLight/llLogic'
import type { CrState } from '../types/crucible'
import { applyCrMove, crPatch } from '../utils/crucible/crucibleLogic'
import type { CrMove } from '../utils/crucible/crucibleLogic'
import { useDcTalk } from './useDcTalk'
import { publishOpenRoom, releaseOpenRoom, unpublishOpenRoom } from './openRoomsStore'
import { listingMax, openRoomEntry } from '../utils/openRooms'
import { useWatcherCount } from './spectateStore'
import { useSpectateMirror } from './useSpectateMirror'
import { useBotTrashTalk } from '../components/dc/emotes/useBotTrashTalk'
import { SOLO_NAMES, gamesRef, removeRoom, generateUniqueRoomCode, cleanupStaleRooms, sweepEmptyRooms, clearOrphanSoloRoom, loadSoloIds, clearSoloStorage, flattenForFirebase } from './roomStore'

// One hook for every game: it follows the room in Firebase and hands each screen the state and the room actions
// (create, join, leave, host changes). What differs per game is in gameDefs.ts; rules live in src/utils.

/** A started game was found with no seat for this phone: the seats it could take back, and whether it may join as new. */
export interface SeatChoice {
  code: string
  name: string
  seats: Seat[]
  canJoinLate: boolean
}

/** How long a room write may go unanswered by the server before the connection is taken as dead (ms). */
const WRITE_STUCK_MS = 4000
/** Hidden longer than this, the connection is remade on coming back, before anything is written on it (ms). */
const HIDDEN_RECONNECT_MS = 10_000
/** How often an open app checks its connection still answers, and how long it waits for the answer (ms). */
const HEARTBEAT_MS = 20_000
const HEARTBEAT_WAIT_MS = 6000
let lastReconnect = 0
/** Drop Firebase's connection and make a new one: queued writes go, listeners re-attach. At most once in 3 s. */
function reconnectFirebase() {
  if (Date.now() - lastReconnect < 3000) return
  lastReconnect = Date.now()
  goOffline(db)
  goOnline(db)
}

export function useGame() {
  // The game this room holds, as its screens read it (one is set, the rest are null): see gameDefs.ts
  const [states, setStates] = useState<GameStates>(NO_GAME)
  const {
    botc: gameState, fakeArtist: faGameState, skull: skullGameState, whatOnEarth: woeGameState,
    spyfall: spyfallGameState, twoRooms: trbGameState, harmonies: harmoniesGameState, duel: duelGameState, dc: dcGameState, lotr: lotrGameState,
    wingspan: wingspanGameState, tend: tendGameState, heat: heatGameState, lastLight: lastLightGameState, crucible: crucibleGameState,
  } = states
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
  // A room this phone was in whose game has been taken out of the app (gameDefs.ts RETIRED_GAME_KEYS): App shows
  // the retired screen instead of the room
  const [retiredGame, setRetiredGame] = useState<RetiredGameKey | null>(null)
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
        const retired = retiredGameOf(raw)
        if (retired) {
          // a retired game's room is never opened (nor read as Clocktower): leave it, and say why
          setRetiredGame(retired)
          setStates(NO_GAME)
          setRoom(null)
          clearRoom()
          clearLastRoom()
          clearSoloStorage()
          setSoloPlayerIds([])
          setActiveSoloPlayerId('')
          setRoomCode('')
          setLoading(false)
          return
        }
        setRoom(raw as Room)
        const key = gameKeyOf(raw)
        setStates({ ...NO_GAME, [key]: GAME_DEFS[key].normalize(raw) })
      } else {
        setStates(prev => {
          if (!activeGameKey(prev)) return prev
          if (!closedByMeRef.current) setRoomClosed(true)
          return NO_GAME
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
      // the seat's account, so other players' records of this game can name it (docs/phase1-plan.md). Written with
      // presence, which runs on joining, taking a seat back and every reconnect, and again when the phase changes
      // (Clocktower's start rewrites the whole room).
      const uid = currentUid()
      if (!isSoloMode && uid) here[`players/${connectionOwnerId}/uid`] = uid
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
    // back after a while away (the lock screen, another app): the old connection is often dead without the SDK knowing
    let hiddenAt = 0
    const onVisible = () => {
      if (document.visibilityState !== 'visible') { hiddenAt = Date.now(); return }
      if (hiddenAt && Date.now() - hiddenAt > HIDDEN_RECONNECT_MS) reconnectFirebase()
      hiddenAt = 0
      reestablishPresence()
    }
    const onOnline  = () => reestablishPresence()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)

    // A heartbeat, while the app is open: a phone only watching writes nothing, so a dead connection showed as the room
    // simply stopping (it never heard its turn had come) until the app was closed and opened. A read of a path nothing
    // listens to (so it can't be answered from the cache) that gets no answer means the connection is dead: remade.
    const beat = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      let answered = false
      const late = window.setTimeout(() => { if (!answered) reconnectFirebase() }, HEARTBEAT_WAIT_MS)
      get(ref(db, `stats/ping/${Math.random().toString(36).slice(2)}`))
        .then(() => { answered = true; clearTimeout(late) })
        .catch(() => { answered = true; clearTimeout(late) })
    }, HEARTBEAT_MS)

    prevPhaseRef.current = gameState?.phase ?? null
    return () => {
      clearInterval(beat)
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
      const found = retiredGameOf(snap.val()) ? undefined : (snap.val() as Room | null)?.players?.[seat]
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

  // ── Create a room ────────────────────────────────────────────────────────────
  // Every game's room is made the same way; what differs (its first state, its players) is in gameDefs.ts.
  const createRoom = useCallback(async (key: GameKey, hostName: string, extra?: Record<string, unknown>): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const initialState = GAME_DEFS[key].initial(code, connectionOwnerId, hostName)
    cleanupStaleRooms()
    await set(gamesRef(code), extra ? { ...initialState, ...extra } : initialState)
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [connectionOwnerId])

  // ── Create a solo test room: one phone plays every seat ───────────────────────
  const createSoloRoom = useCallback(async (key: GameKey, playerCount: number, extra?: Record<string, unknown>): Promise<string> => {
    const code = await generateUniqueRoomCode()
    const playerIds = Array.from({ length: playerCount }, generatePlayerId)
    const def = GAME_DEFS[key]
    const initialState = def.initial(code, playerIds[0], SOLO_NAMES[0] ?? 'Player 1') as { players: Record<string, unknown> }
    const players = { ...initialState.players }
    playerIds.forEach((id, i) => {
      if (i === 0) return
      players[id] = def.player(id, SOLO_NAMES[i] ?? `Player ${i + 1}`, false, i)
    })

    cleanupStaleRooms()
    await set(gamesRef(code), { ...initialState, ...extra, players, seatOrder: playerIds })

    sessionStorage.setItem('botc_solo_players', JSON.stringify(playerIds))
    sessionStorage.setItem('botc_solo_active', playerIds[0])
    setSoloPlayerIds(playerIds)
    setActiveSoloPlayerId(playerIds[0])
    storeRoom(code)
    setRoomCode(code)
    return code
  }, [])

  const createGame = useCallback((hostName: string, initialScript?: BotcScript) =>
    createRoom('botc', hostName, initialScript ? { script: initialScript } : undefined), [createRoom])
  const createFAGame        = useCallback((hostName: string) => createRoom('fakeArtist', hostName), [createRoom])
  const createSkullGame     = useCallback((hostName: string) => createRoom('skull', hostName), [createRoom])
  const createWOEGame       = useCallback((hostName: string) => createRoom('whatOnEarth', hostName), [createRoom])
  const createSpyfallGame   = useCallback((hostName: string) => createRoom('spyfall', hostName), [createRoom])
  const createTRBGame       = useCallback((hostName: string) => createRoom('twoRooms', hostName), [createRoom])
  const createHarmoniesGame = useCallback((hostName: string) => createRoom('harmonies', hostName), [createRoom])
  const createDuelGame      = useCallback((hostName: string) => createRoom('duel', hostName), [createRoom])
  // `extra` starts the room in a mode: Lantern Ages is { wol, draft, wlAges } (docs/games/wol-ages.md)
  const createDcGame        = useCallback((hostName: string, extra?: Record<string, unknown>) => createRoom('dc', hostName, extra), [createRoom])
  const createLotrGame      = useCallback((hostName: string) => createRoom('lotr', hostName), [createRoom])
  const createWingspanGame  = useCallback((hostName: string) => createRoom('wingspan', hostName), [createRoom])
  const createTendGame       = useCallback((hostName: string) => createRoom('tend', hostName), [createRoom])
  const createHeatGame       = useCallback((hostName: string) => createRoom('heat', hostName), [createRoom])
  const createLastLightGame  = useCallback((hostName: string) => createRoom('lastLight', hostName), [createRoom])
  const createCrucibleGame   = useCallback((hostName: string) => createRoom('crucible', hostName), [createRoom])

  const createSoloGame          = useCallback((playerCount: number) => createSoloRoom('botc', playerCount), [createSoloRoom])
  const createWOESoloGame       = useCallback((playerCount: number) => createSoloRoom('whatOnEarth', playerCount), [createSoloRoom])
  const createSpyfallSoloGame   = useCallback((playerCount: number) => createSoloRoom('spyfall', playerCount), [createSoloRoom])
  const createTRBSoloGame       = useCallback((playerCount: number) => createSoloRoom('twoRooms', playerCount), [createSoloRoom])
  const createHarmoniesSoloGame = useCallback((playerCount: number) => createSoloRoom('harmonies', playerCount), [createSoloRoom])
  const createDuelSoloGame      = useCallback(() => createSoloRoom('duel', 2), [createSoloRoom])
  const createDcSoloGame        = useCallback((playerCount: number, extra?: Record<string, unknown>) => createSoloRoom('dc', playerCount, extra), [createSoloRoom])
  const createLotrSoloGame      = useCallback(() => createSoloRoom('lotr', 2), [createSoloRoom])
  const createWingspanSoloGame  = useCallback((playerCount: number) => createSoloRoom('wingspan', playerCount), [createSoloRoom])
  const createTendSoloGame      = useCallback((playerCount: number) => createSoloRoom('tend', playerCount), [createSoloRoom])
  const createHeatSoloGame      = useCallback((playerCount: number) => createSoloRoom('heat', playerCount), [createSoloRoom])
  const createLastLightSoloGame = useCallback((playerCount: number) => createSoloRoom('lastLight', playerCount), [createSoloRoom])
  const createCrucibleSoloGame  = useCallback((playerCount: number) => createSoloRoom('crucible', playerCount), [createSoloRoom])

  // ── Switch active solo player ─────────────────────────────────────────────────
  const switchSoloPlayer = useCallback((id: string) => {
    sessionStorage.setItem('botc_solo_active', id)
    setActiveSoloPlayerId(id)
  }, [])

  // ── Join an existing game ────────────────────────────────────────────────────
  /** `viaList`: joined from an Open rooms ticket (the DC lobby tags that seat VIA OPEN ROOMS). */
  const joinGame = useCallback(async (code: string, playerName: string, viaList = false): Promise<boolean> => {
    setLoading(true)
    try {
      const snap = await get(gamesRef(code))
      if (!snap.exists()) {
        setError('Game not found. Check the room code.')
        setLoading(false)
        return false
      }
      const state = snap.val() as Room
      if (retiredGameOf(state)) {
        setError('That room is a game that has been retired from the app.')
        setLoading(false)
        return false
      }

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

      const def = GAME_DEFS[gameKeyOf(state)]
      if (def.maxPlayers && existingCount >= def.maxPlayers) { setError(def.fullMessage ?? 'This table is full.'); setLoading(false); return false }
      await update(gamesRef(code), {
        [`players/${connectionOwnerId}`]: { ...def.player(connectionOwnerId, playerName, false, existingCount), ...(viaList ? { viaList: true } : {}) },
        seatOrder: [...(state.seatOrder ?? []), connectionOwnerId],
      })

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
        await removeRoom(roomCode).catch(() => {})
      }
      storeSoloRoom('')
      setRoom(null)
      clearRoom()
      clearSoloStorage()
      setSoloPlayerIds([])
      setActiveSoloPlayerId('')
      setRoomCode('')
      setStates(s => ({ ...s, botc: null }))
      return
    }

    if (!roomCode) { clearRoom(); setRoomCode(''); return }

    const activeKey = activeGameKey(states)
    const activeState = activeKey
      ? states[activeKey] as { phase?: string; players: Record<string, { isHost?: boolean; bot?: string }>; seatOrder?: string[] }
      : null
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
          await removeRoom(roomCode)
        } else {
          const newSeatOrder = (activeState.seatOrder ?? []).filter(id => id !== myPlayerId)
          const updates: Record<string, unknown> = {
            [`players/${myPlayerId}`]: null,
            seatOrder: newSeatOrder,
          }
          if (activeState.players[myPlayerId]?.isHost) {
            updates[`players/${remaining[0]}/isHost`] = true
            if (activeKey && GAME_DEFS[activeKey].hostIdOnRoom) updates['hostId'] = remaining[0]
          }
          if (room && nobodyElseConnected(room, myPlayerId)) updates.idleAt = serverTimestamp()
          await update(gamesRef(roomCode), updates)
        }
      } else if (room) {
        // Mid-game, in every game: the seat stays (shown as away) and can be taken back with the code.
        // The room closes once everyone has left; a host who leaves hands the room to the next player.
        if (emptyWithout(room, myPlayerId)) {
          closedByMeRef.current = true
          await removeRoom(roomCode)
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
    setStates(NO_GAME)
  }, [roomCode, myPlayerId, room, states, isSoloMode])

  // ── Generic room update (used by FA screens) ──────────────────────────────────
  const updateRoom = useCallback(async (updates: Record<string, unknown>) => {
    if (!roomCode) return
    await update(gamesRef(roomCode), flattenForFirebase(updates))
  }, [roomCode])

  // ── Path update, as given (Harmonies: harmoniesPatch already names whole keys to replace or delete) ──
  const updateRoomPaths = useCallback(async (paths: Record<string, unknown>) => {
    if (!roomCode || Object.keys(paths).length === 0) return
    const sent = update(gamesRef(roomCode), paths)
    // A write the server hasn't taken after a few seconds is sitting on a dead connection (a phone back from the lock
    // screen often has one the SDK still thinks is open): this phone already shows it, nobody else gets it. Reconnecting
    // sends what was queued.
    const watchdog = window.setTimeout(reconnectFirebase, WRITE_STUCK_MS)
    try { await sent } finally { clearTimeout(watchdog) }
  }, [roomCode])

  // ── Wingspan: apply one engine move to the room as this phone sees it, and send only what changed ──
  // `move` is a wingspanLogic function partly applied (st => playPokemon(st, me, i, pay)); false when it's refused.
  const wingspanRef = useRef(wingspanGameState)
  wingspanRef.current = wingspanGameState
  const wingspanMove = useCallback(async (move: (st: WingspanState) => WingspanState | null): Promise<boolean> => {
    const st = wingspanRef.current
    if (!st) return false
    const next = move(st)
    if (!next) return false
    wingspanRef.current = next
    await updateRoomPaths(wingspanPatch(st, next))
    return true
  }, [updateRoomPaths])

  // ── Tend: apply one engine move to the room as this phone sees it, and send only what changed ──
  const tendRef = useRef(tendGameState)
  tendRef.current = tendGameState
  const tendMove = useCallback(async (move: (st: TendState) => TendState | null): Promise<boolean> => {
    const st = tendRef.current
    if (!st) return false
    const next = move(st)
    if (!next) return false
    tendRef.current = next
    await updateRoomPaths(tendPatch(st, next))
    return true
  }, [updateRoomPaths])

  // ── Heat: the same (a phone writes its own plan; the car whose turn it is, or the host for a bot, writes the turn) ──
  const heatRef = useRef(heatGameState)
  heatRef.current = heatGameState
  const heatMove = useCallback(async (move: (st: HeatState) => HeatState | null): Promise<boolean> => {
    const st = heatRef.current
    if (!st) return false
    const next = move(st)
    if (!next) return false
    heatRef.current = next
    await updateRoomPaths(heatPatch(st, next))
    return true
  }, [updateRoomPaths])

  // ── Last Light: a phone writes only its own player; the host writes the shared resolution ──
  const llRef = useRef(lastLightGameState)
  llRef.current = lastLightGameState
  const llMove = useCallback(async (move: (st: LlState) => LlState | null): Promise<boolean> => {
    const st = llRef.current
    if (!st) return false
    const next = move(st)
    if (!next) return false
    llRef.current = next
    await updateRoomPaths(llPatch(st, next))
    return true
  }, [updateRoomPaths])

  // ── Crucible: a phone writes its own moves (CrMove); the host also writes lobby changes and its tick (crUpdate) ──
  const crRef = useRef(crucibleGameState)
  crRef.current = crucibleGameState
  const crUpdate = useCallback(async (fn: (st: CrState) => CrState | null): Promise<boolean> => {
    const st = crRef.current
    if (!st) return false
    const next = fn(st)
    if (!next) return false
    crRef.current = next
    await updateRoomPaths(crPatch(st, next))
    return true
  }, [updateRoomPaths])
  const crMove = useCallback((move: CrMove) => crUpdate(st => applyCrMove(st, move)), [crUpdate])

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
    await removeRoom(roomCode)
    if (isSoloMode) storeSoloRoom('')
    clearLastRoom()
    setRoom(null)
    clearRoom()
    clearSoloStorage()
    setSoloPlayerIds([])
    setActiveSoloPlayerId('')
    setRoomCode('')
    setStates(s => ({ ...s, botc: null }))
  }, [roomCode, myPlayerId, isSoloMode])

  // ── Full state write ──────────────────────────────────────────────────────────
  // Clocktower's start replaces the whole room, so what the room keeps beside the game is carried over: the host's
  // watching switch, and a listed lobby staying on the list to be watched (`live`, see below).
  const roomRef = useRef(room)
  roomRef.current = room
  const setGame = useCallback(async (state: GameState) => {
    if (!roomCode) return
    const was = roomRef.current
    const keep: Record<string, unknown> = {}
    if (was?.watch === false) keep.watch = false
    if (was?.watchHands === false) keep.watchHands = false
    const listed = was?.live ?? was?.open
    if (listed && state.phase !== 'lobby') keep.live = listed
    await set(gamesRef(roomCode), { ...state, ...keep })
  }, [roomCode])

  // ── Open rooms: the host keeps the lobby's entry in the list while it's listed ─────────────────────────
  // Written again whenever the host's connection comes back, since Firebase removes it when the host drops.
  const openKey = room && roomCode ? gameKeyOf(room) : null
  const amRoomHost = !!room?.players?.[myPlayerId]?.isHost && !isSoloMode
  const openEntry = room && openKey && amRoomHost
    ? openRoomEntry(room as Room & { script?: string }, openKey, listingMax(openKey, GAME_DEFS[openKey].maxPlayers))
    : null
  const openEntryJson = openEntry ? JSON.stringify(openEntry) : ''
  const listedRef = useRef('')
  useEffect(() => {
    if (!roomCode) return
    if (!openEntryJson) {
      if (listedRef.current === roomCode) {
        // no longer the host (someone took over): the entry is theirs now, so only stop removing it when this phone drops
        if (amRoomHost) unpublishOpenRoom(roomCode); else releaseOpenRoom(roomCode)
        listedRef.current = ''
      }
      return
    }
    const entry = JSON.parse(openEntryJson)
    listedRef.current = roomCode
    return onValue(ref(db, '.info/connected'), snap => { if (snap.val() === true) publishOpenRoom(roomCode, entry) })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, openEntryJson])

  // Listing ends when the game starts: the switch is off again for the next lobby. The started game stays on the list
  // to be watched (`live` holds when it was listed) until it is back in its lobby.
  const staleListing = amRoomHost && !!room?.open && room.phase !== 'lobby'
  const listedAt = room?.open ?? null
  useEffect(() => {
    if (staleListing && roomCode && listedAt) update(gamesRef(roomCode), { open: null, live: listedAt }).catch(() => {})
  }, [staleListing, roomCode, listedAt])
  const staleLive = amRoomHost && !!room?.live && room.phase === 'lobby'
  useEffect(() => {
    if (staleLive && roomCode) update(gamesRef(roomCode), { live: null }).catch(() => {})
  }, [staleLive, roomCode])

  // ── Watching (docs/spectate-leaderboards-plan.md) ─────────────────────────────────────────────────────
  // On unless the host turns it off. Every phone in a started game counts the watchers (the eye chip); the phone
  // that runs the room writes them the public view, only while there is one.
  const watchOff = room?.watch === false
  const watchHandsOff = room?.watchHands === false
  const watchers = useWatcherCount(roomCode, present && !watchOff && !!room)
  const runsRoom = !!room && (isSoloMode || !!room.players?.[myPlayerId]?.isHost)
  useSpectateMirror(roomCode, runsRoom, openKey, states, watchOff, watchers)
  /** The host turns watching off, or back on. */
  const setRoomWatch = useCallback(async (on: boolean) => {
    if (!roomCode) return
    await update(gamesRef(roomCode), { watch: on ? null : false })
  }, [roomCode])
  /** The host of a DC game lets watchers see the shown player's hand and screen (the default), or only the open board. */
  const setRoomWatchHands = useCallback(async (on: boolean) => {
    if (!roomCode) return
    await update(gamesRef(roomCode), { watchHands: on ? null : false })
  }, [roomCode])

  // The game record's stamp (docs/phase1-plan.md): when the game first ends the host writes `rec: { id, at }` on the room,
  // so every phone files its record under one id (useGameRecord), and clears it once play resumes. The ref stops a
  // second stamp, with a new id, going out before the first one has come back.
  const recKey = openKey
  const recOver = recKey ? isGameOver(recKey, states[recKey]) : false
  const recOnRoom = (room as { rec?: RecStamp | null } | null)?.rec ?? null
  const recSentRef = useRef('')
  useEffect(() => {
    if (!roomCode || !amRoomHost) return
    if (!recOver) recSentRef.current = ''
    else if (recSentRef.current === roomCode) return
    const write = recStamp({ roomCode, rec: recOnRoom, solo: !!room?.solo }, recOver, Date.now(), recKey ? stampResults(recKey, states[recKey]) : null)
    if (!write) return
    if (write.rec) recSentRef.current = roomCode
    updateRoomPaths(write).catch(() => {})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, amRoomHost, recOver, recOnRoom?.id, room?.solo, updateRoomPaths])

  /** The host lists the lobby in Open rooms, or takes it off. */
  const setRoomOpen = useCallback(async (open: boolean) => {
    if (!roomCode) return
    await update(gamesRef(roomCode), { open: open ? Date.now() : null })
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
  const dcMyPlayer = dcGameState?.players?.[myPlayerId] ?? null
  const dcAmHost   = dcMyPlayer?.isHost ?? false
  // table talk (emotes, chat) beside the room, while a DC game is open
  const dcTalk = useDcTalk(roomCode, myPlayerId, !!dcGameState)
  // the Champion bots talk trash (2026-12-10): the host's phone speaks for them, as it plays them
  useBotTrashTalk(dcGameState, dcTalk, dcAmHost)
  const lotrMyPlayer = lotrGameState?.players?.[myPlayerId] ?? null
  const lotrAmHost   = lotrMyPlayer?.isHost ?? false
  const wingspanMyPlayer = wingspanGameState?.players?.[myPlayerId] ?? null
  const wingspanAmHost   = wingspanMyPlayer?.isHost ?? false
  const tendMyPlayer = tendGameState?.players?.[myPlayerId] ?? null
  const tendAmHost   = tendMyPlayer?.isHost ?? false
  const heatMyPlayer = heatGameState?.players?.[myPlayerId] ?? null
  const heatAmHost   = heatMyPlayer?.isHost ?? false
  const lastLightMyPlayer = lastLightGameState?.players?.[myPlayerId] ?? null
  const lastLightAmHost   = lastLightMyPlayer?.isHost ?? false
  const crucibleMyPlayer = crucibleGameState?.players?.[myPlayerId] ?? null
  const crucibleAmHost   = crucibleMyPlayer?.isHost ?? false

  return {
    gameState, myPlayerId, myPlayer, amHost, roomCode,
    loading, error, roomClosed, retiredGame, dismissRetiredGame: () => setRetiredGame(null),
    isSoloMode, soloPlayerIds, activeSoloPlayerId,
    setError, setRoomClosed,
    createGame, createSoloGame, createFAGame, createSkullGame, createWOEGame, createWOESoloGame,
    createSpyfallGame, createSpyfallSoloGame, createTRBGame, createTRBSoloGame, joinGame, leaveGame, closeRoom,
    room, setRoomOpen, watchers, watchOff, setRoomWatch, watchHandsOff, setRoomWatchHands, seatChoice, dismissSeatChoice: () => setSeatChoice(null), claimSeat, joinLate, takeOverHost,
    rejoinOffer, dismissRejoinOffer: () => { clearLastRoom(); setRejoinOffer(null) },
    setGame, updateGame, updateRoom, switchSoloPlayer,
    faGameState, faMyPlayer, faAmHost,
    skullGameState, skullMyPlayer, skullAmHost,
    woeGameState, woeMyPlayer, woeAmHost,
    spyfallGameState, spyfallMyPlayer, spyfallAmHost,
    trbGameState, trbMyPlayer, trbAmHost,
    harmoniesGameState, harmoniesMyPlayer, harmoniesAmHost, createHarmoniesGame, createHarmoniesSoloGame, updateRoomPaths,
    duelGameState, duelMyPlayer, duelAmHost, createDuelGame, createDuelSoloGame,
    dcGameState, dcMyPlayer, dcAmHost, dcTalk, createDcGame, createDcSoloGame,
    lotrGameState, lotrMyPlayer, lotrAmHost, createLotrGame, createLotrSoloGame,
    wingspanGameState, wingspanMyPlayer, wingspanAmHost, createWingspanGame, createWingspanSoloGame, wingspanMove,
    tendGameState, tendMyPlayer, tendAmHost, createTendGame, createTendSoloGame, tendMove,
    heatGameState, heatMyPlayer, heatAmHost, createHeatGame, createHeatSoloGame, heatMove,
    lastLightGameState, lastLightMyPlayer, lastLightAmHost, createLastLightGame, createLastLightSoloGame, llMove,
    crucibleGameState, crucibleMyPlayer, crucibleAmHost, createCrucibleGame, createCrucibleSoloGame, crMove, crUpdate,
  }
}
