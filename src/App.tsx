import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useGame } from './hooks/useGame'
import { useGameRecord } from './hooks/useGameRecord'
import { useConnectionNotice } from './hooks/useConnectionNotice'
import { ErrorBoundary }            from './components/ErrorBoundary'
import {
  FakeArtistLobbyScreen, FakeArtistDrawScreen, FakeArtistRevealScreen,
  SkullLobbyScreen, SkullGameScreen,
  HarmoniesLobbyScreen, HarmoniesGameScreen, HarmoniesEndScreen,
  DuelLobbyScreen, DuelDraftThenTable, DuelEndScreen,
  LotrLobbyScreen, LotrGameScreen,
  DcLobbyScreen, DcGameScreen, DcEndScreen,
  WhatOnEarthLobbyScreen, WhatOnEarthPlayScreen,
  SpyfallLobbyScreen, SpyfallLocationsScreen, SpyfallPlayScreen,
  TwoRoomsLobbyScreen, TwoRoomsPlayScreen,
} from './lazyScreens'
import { HomeScreen }               from './screens/HomeScreen'
import { LobbyScreen }              from './screens/LobbyScreen'
import { RoleRevealScreen }         from './screens/RoleRevealScreen'
import { NightScreen }              from './screens/NightScreen'
import { DayScreen }                from './screens/DayScreen'
import { WinScreen }                from './screens/WinScreen'
import { SoloSwitcher }             from './components/SoloSwitcher'
import { Screen, ErrorState } from './design/components'
import { ConnectionBar, RecapBanner } from './components/StatusBars'
import { C, T }                     from './design/tokens'
import { GameThemeProvider }        from './design/theme'
import type { ThemeSkyPhase }       from './design/theme'
import { ExecutionMoment }          from './components/botc/Execution'
import { getGame, flavorForBotc }   from './design/games'
import type { GameFlavor }          from './design/games'
import { RoomCodeContext, AwayContext } from './design/roomCodeContext'
import { hostOf, awaySeats, HOST_AWAY_MS } from './utils/roomSeats'
import { PrimaryButton }            from './design/components'
import { UpdateNotice }             from './appUpdate'
import { ListingContext }           from './components/openRooms/Listing'
import type { Listing }             from './components/openRooms/Listing'
import { useOnline }                from './hooks/openRoomsStore'
import { listingMax, listingState } from './utils/openRooms'
import { GAME_DEFS, gameKeyOf }     from './hooks/gameDefs'
import { SpectateScreen }           from './screens/SpectateScreen'
import { getWatchedRoom, storeWatchedRoom } from './hooks/spectateStore'
import { WatchChip }                from './components/WatchChip'

type GameHook = ReturnType<typeof useGame>

/** Which game's lamp lights the current room (House when there's no room). */
function themeFor(game: GameHook, executing: boolean): { flavor: GameFlavor | null; lightsDown: boolean; skyPhase?: ThemeSkyPhase } {
  const { gameState, faGameState, skullGameState, woeGameState, spyfallGameState, trbGameState, harmoniesGameState, duelGameState, dcGameState, lotrGameState, reworkGameState, originsGameState } = game
  if (lotrGameState)    return { flavor: getGame('lotr')!, lightsDown: false }
  if (reworkGameState)  return { flavor: getGame('dcRework')!, lightsDown: false }
  if (originsGameState) return { flavor: getGame('dcOrigins')!, lightsDown: false }
  if (dcGameState)      return { flavor: getGame('dc')!, lightsDown: false }
  if (duelGameState)    return { flavor: getGame('duel')!, lightsDown: false }
  if (harmoniesGameState) return { flavor: getGame('harmonies')!, lightsDown: false }
  if (skullGameState)   return { flavor: getGame('skull')!, lightsDown: false }
  if (woeGameState)     return { flavor: getGame('whatOnEarth')!, lightsDown: false }
  if (spyfallGameState) return { flavor: getGame('spyfall')!, lightsDown: false }
  if (trbGameState)     return { flavor: getGame('twoRooms')!, lightsDown: false }
  if (faGameState)      return { flavor: getGame('fakeArtist')!, lightsDown: false }
  if (gameState) {
    // Lights down for the night; dawn (nightResolved) is the lights coming back up.
    const isNight = gameState.phase === 'night' || gameState.phase === 'firstNight'
    const night = isNight && !gameState.nightResolved && !executing
    // CV3 sky (HANDOFF_A §10); Prey keeps its flat lamp and ignores it
    const skyPhase: ThemeSkyPhase =
      executing ? 'execution'
      : gameState.phase === 'day' ? 'day'
      : isNight ? (gameState.nightResolved ? 'dawn' : 'night')
      : gameState.phase === 'ended' ? (gameState.winner === 'good' ? 'resultGood' : 'resultEvil')
      : gameState.phase === 'roleReveal' ? 'reveal' : 'lobby'
    return { flavor: flavorForBotc(gameState.script), lightsDown: night, skyPhase }
  }
  return { flavor: null, lightsDown: false }
}

/**
 * The execution moment (#11): when the day ends with an execution, every phone shows who was
 * executed for about 2.5 s before nightfall. Derived from executedTodayId, which endDay already
 * writes; a phone that reloads mid-night simply doesn't see it.
 */
function useExecutionMoment(game: GameHook): string | null {
  const gs = game.gameState
  const phase = gs?.phase
  const prev = useRef(phase)
  const [shown, setShown] = useState<string | null>(null)
  useEffect(() => {
    const was = prev.current
    prev.current = phase
    if (!gs || was !== 'day' || phase !== 'night') return
    const id = gs.executedTodayId
    if (!id || gs.players[id]?.alive || gs.survivedExecutionId === id) return
    setShown(id)
  }, [phase, gs])
  useEffect(() => {
    if (!shown) return
    const t = window.setTimeout(() => setShown(null), 2500)
    return () => window.clearTimeout(t)
  }, [shown])
  return gs?.phase === 'night' && !gs.nightResolved ? shown : null
}

/**
 * Android's Back button (and a browser's) used to close the whole app mid-game, because screens
 * are chosen by game phase and never touch the history. While in a room, keep one extra history
 * entry ahead of the current page and put it back on every Back press, so Back is swallowed
 * instead of leaving; leaving a room stays an explicit action in the UI.
 */
function useBackGuard(active: boolean) {
  useEffect(() => {
    if (!active) return
    window.history.pushState({ roomGuard: true }, '')
    const onPop = () => window.history.pushState({ roomGuard: true }, '')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [active])
}

export default function App() {
  const game = useGame()
  const { recap, clearRecap } = useGameRecord(game)
  const conn = useConnectionNotice(!!game.room)
  const executing = useExecutionMoment(game)
  const { flavor, lightsDown, skyPhase } = themeFor(game, !!executing)
  // The top strip shows the room code during a game (lobbies show it large already; solo test rooms aren't joinable).
  const stripCode = game.room && game.room.phase !== 'lobby' && !game.isSoloMode ? game.roomCode : ''
  // Who's away, for anything that lists players during a game (lobbies mark away seats themselves).
  const inGame = !!game.room && game.room.phase !== 'lobby' && !game.isSoloMode
  const awayKey = inGame ? awaySeats(game.room!).flatMap(s => [s.id, s.name]).join('\n') : ''
  const away = useMemo(() => new Set(awayKey ? awayKey.split('\n') : []), [awayKey])
  const listing = useListingState(game)
  // Watching a game (docs/spectate-leaderboards-plan.md): the room this phone watches, kept apart from the room it
  // plays in (useGame never hears of it). A room this phone sits in always wins.
  const [watchCode, setWatchCode] = useState(getWatchedRoom)
  const watch = useCallback((code: string) => { storeWatchedRoom(code); setWatchCode(code) }, [])
  useEffect(() => { if (game.roomCode && watchCode) watch('') }, [game.roomCode, watchCode, watch])
  return (
    <GameThemeProvider flavor={flavor} lightsDown={lightsDown} skyPhase={skyPhase}>
      <RoomCodeContext.Provider value={stripCode}>
        <AwayContext.Provider value={away}>
          <ListingContext.Provider value={listing}>
            <ErrorBoundary>
              {/* each game's screens are separate chunks; the fallback shows only while one downloads */}
              <Suspense fallback={<Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}><div role="status" style={{ ...T.lead, color: C.smoke }}>Loading…</div></Screen>}>
                <AppRoutes game={game} executing={executing} watchCode={game.roomCode ? '' : watchCode} onWatch={watch} />
              </Suspense>
            </ErrorBoundary>
          </ListingContext.Provider>
          <HostAwayBar game={game} />
          {/* someone is watching (and, for the host, the switch that turns watching off): over any started game */}
          {game.room && game.room.phase !== 'lobby' && (game.isSoloMode || !!game.room.players?.[game.myPlayerId]) && (
            <WatchChip watchers={game.watchers} off={game.watchOff} isHost={game.isSoloMode || hostOf(game.room)?.id === game.myPlayerId}
              onSet={on => { game.setRoomWatch(on).catch(() => {}) }} />
          )}
          <ConnectionBar notice={conn} />
          {recap && <RecapBanner id={recap.id} message={recap.message} detail={recap.detail} onDone={clearRecap} />}
          <UpdateNotice />
        </AwayContext.Provider>
      </RoomCodeContext.Provider>
    </GameThemeProvider>
  )
}

/**
 * A host whose phone has been away for two minutes may not be coming back (a closed app looks the same as
 * a locked phone), and only the host can move most games on. So everyone still connected is offered the
 * host's seat. It's a button, never automatic: a locked phone during a long discussion is normal.
 * A host who taps Leave hands the room on straight away instead (useGame.leaveGame).
 */
function HostAwayBar({ game }: { game: GameHook }) {
  const { room, myPlayerId, isSoloMode, takeOverHost } = game
  const host = room ? hostOf(room) : null
  const hostAway = !!host && host.connected === false && host.id !== myPlayerId
  const seated = !!room?.players?.[myPlayerId]
  const watching = hostAway && seated && !isSoloMode
  const hostId = host?.id
  const [offer, setOffer] = useState(false)
  useEffect(() => {
    setOffer(false)
    if (!watching) return
    const t = window.setTimeout(() => setOffer(true), HOST_AWAY_MS)
    return () => window.clearTimeout(t)
  }, [watching, hostId])
  if (!offer || !watching || !host) return null
  return (
    <div role="status" style={{ position: 'fixed', top: 'calc(56px + var(--pg-safe-top, env(safe-area-inset-top, 0px)))', left: 12, right: 12, zIndex: 40, boxSizing: 'border-box', padding: '8px 8px 8px 12px', borderRadius: 10, background: 'var(--pg-raised)', boxShadow: '0 8px 10px rgba(10,8,6,.55)', display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ ...T.small, color: C.chalk, flex: 1, minWidth: 0 }}>{host.name} (the host) is away.</div>
      <PrimaryButton compact label="Take over as host" onClick={takeOverHost} style={{ width: 'auto', minWidth: 0, flex: 'none', padding: '0 14px' }} />
    </div>
  )
}

/** Open rooms in a lobby: the listing's state for the host's switch and everyone's Listed chip (components/openRooms). */
function useListingState(game: GameHook): Listing | null {
  const { room, myPlayerId, isSoloMode, setRoomOpen } = game
  const online = useOnline()
  return useMemo(() => {
    if (!room || room.phase !== 'lobby' || isSoloMode || !room.players?.[myPlayerId]) return null
    const host = hostOf(room)
    const isHost = host?.id === myPlayerId
    const key = gameKeyOf(room)
    const max = listingMax(key, GAME_DEFS[key].maxPlayers)
    const state = listingState(room, max, isHost ? online : host?.connected !== false)
    return { state, isHost, hostName: host?.name ?? '', toggle: () => { setRoomOpen(!room.open).catch(() => {}) } }
  }, [room, myPlayerId, isSoloMode, setRoomOpen, online])
}

function AppRoutes({ game, executing, watchCode, onWatch }: { game: GameHook; executing: string | null; watchCode: string; onWatch: (code: string) => void }) {
  const { gameState, faGameState, skullGameState, woeGameState, spyfallGameState, trbGameState, harmoniesGameState, duelGameState, dcGameState, lotrGameState, reworkGameState, originsGameState, loading, error, roomClosed, setRoomClosed } = game

  // Solo test mode's switcher floats over the game and takes no space (SoloStrip), so every screen keeps the size it
  // has in real play. (Screens still read --pg-solo-top, which is now never set: 0.)
  const soloOffset = {} as React.CSSProperties

  const inRoom = !!(gameState || faGameState || skullGameState || woeGameState || spyfallGameState || trbGameState || harmoniesGameState || duelGameState || dcGameState || lotrGameState || reworkGameState || originsGameState)
  useBackGuard(inRoom || !!watchCode)

  // While a join or create is in flight there's no room code yet, so Home stays mounted and
  // shows its own busy state and inline errors. "Connecting…" is for (re)connecting to a room.
  if (loading && (game.roomCode || inRoom)) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <div role="status" style={{ ...T.lead, color: C.smoke }}>Connecting…</div>
      </Screen>
    )
  }

  // With no room open, HomeScreen shows errors inline (e.g. under the room code).
  if (error && inRoom) {
    return (
      <Screen contentStyle={{ justifyContent: 'center', padding: 16 }}>
        <ErrorState title="Something went wrong" next={error} actionLabel="Back to the game" onAction={() => game.setError(null)} />
      </Screen>
    )
  }

  // ── DC Deck-Building Game routing ──────────────────────────────────────────
  if (dcGameState) {
    // keyed by myPlayerId so solo test mode's switcher gives each seat a fresh screen (no-op in real play)
    const dcScreen = dcGameState.phase === 'lobby' ? <DcLobbyScreen game={game} />
      : dcGameState.phase === 'playing' ? <DcGameScreen key={game.myPlayerId} game={game} />
      : <DcEndScreen key={game.myPlayerId} game={game} />
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{dcScreen}</div>
      </>
    )
  }

  // ── The Rework routing: its own game, played by the DC screens (they read dcGameState) ──────────────────────
  if (reworkGameState) {
    const rwGame = { ...game, dcGameState: reworkGameState, dcMyPlayer: game.reworkMyPlayer, dcAmHost: game.reworkAmHost }
    const rwScreen = reworkGameState.phase === 'lobby' ? <DcLobbyScreen game={rwGame} />
      : reworkGameState.phase === 'playing' ? <DcGameScreen key={game.myPlayerId} game={rwGame} />
      : <DcEndScreen key={game.myPlayerId} game={rwGame} />
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{rwScreen}</div>
      </>
    )
  }

  // ── DC Origins routing: its own game, played by the DC screens until design's own (they read dcGameState) ─
  if (originsGameState) {
    const orGame = { ...game, dcGameState: originsGameState, dcMyPlayer: game.originsMyPlayer, dcAmHost: game.originsAmHost }
    const orScreen = originsGameState.phase === 'lobby' ? <DcLobbyScreen game={orGame} />
      : originsGameState.phase === 'playing' ? <DcGameScreen key={game.myPlayerId} game={orGame} />
      : <DcEndScreen key={game.myPlayerId} game={orGame} />
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{orScreen}</div>
      </>
    )
  }

  // ── Duel for Middle-earth routing ─────────────────────────────────────────
  if (lotrGameState) {
    // keyed by myPlayerId so solo test mode's switcher gives each seat a fresh screen (no-op in real play)
    const lotrScreen = lotrGameState.phase === 'lobby' ? <LotrLobbyScreen key={game.myPlayerId} game={game} />
      : <LotrGameScreen key={game.myPlayerId} game={game} />
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{lotrScreen}</div>
      </>
    )
  }

  // ── 7 Wonders Duel routing ─────────────────────────────────────────────────
  if (duelGameState) {
    // keyed by myPlayerId so solo test mode's switcher gives each seat a fresh screen (no-op in real play)
    const duelScreen = duelGameState.phase === 'lobby' ? <DuelLobbyScreen game={game} />
      : duelGameState.phase === 'draft' || duelGameState.phase === 'playing' ? <DuelDraftThenTable key={game.myPlayerId} game={game} />
      : <DuelEndScreen key={game.myPlayerId} game={game} />
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{duelScreen}</div>
      </>
    )
  }

  // ── Harmonies routing ────────────────────────────────────────────────────────
  if (harmoniesGameState) {
    // Keyed by myPlayerId so solo test mode's switcher gives each fake player a fresh screen (their own picked
    // token, open sheet and so on); a no-op in real play, where myPlayerId never changes.
    const harmoniesScreen = harmoniesGameState.phase === 'lobby' ? <HarmoniesLobbyScreen game={game} />
      : harmoniesGameState.phase === 'ended' ? <HarmoniesEndScreen key={game.myPlayerId} game={game} />
      : <HarmoniesGameScreen key={game.myPlayerId} game={game} />
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{harmoniesScreen}</div>
      </>
    )
  }

  // ── Skull game routing ───────────────────────────────────────────────────────
  if (skullGameState) {
    if (skullGameState.phase === 'lobby') {
      return <SkullLobbyScreen game={game} />
    }
    return <SkullGameScreen game={game} />
  }

  // ── What On Earth Are You Talking About? routing ────────────────────────────
  if (woeGameState) {
    const woeScreen = woeGameState.phase === 'lobby'
      ? <WhatOnEarthLobbyScreen game={game} />
      : <WhatOnEarthPlayScreen game={game} />
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{woeScreen}</div>
      </>
    )
  }

  // ── Spyfall routing ──────────────────────────────────────────────────────────
  if (spyfallGameState) {
    let spyfallScreen: React.ReactNode
    if (spyfallGameState.phase === 'lobby') {
      spyfallScreen = <SpyfallLobbyScreen game={game} />
    } else if (spyfallGameState.phase === 'locations') {
      // Keyed by myPlayerId so Solo Test Mode's POV switcher remounts this screen (and its local
      // draft-text state) fresh per fake player, instead of leaking one player's unsubmitted
      // input into the next player's view — a no-op key in real play, since myPlayerId never
      // changes for a real device once joined.
      spyfallScreen = <SpyfallLocationsScreen key={game.myPlayerId} game={game} />
    } else {
      spyfallScreen = <SpyfallPlayScreen key={game.myPlayerId} game={game} />
    }
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{spyfallScreen}</div>
      </>
    )
  }

  // ── Two Rooms and a Boom routing ────────────────────────────────────────────
  if (trbGameState) {
    const trbScreen = trbGameState.phase === 'lobby'
      ? <TwoRoomsLobbyScreen game={game} />
      : <TwoRoomsPlayScreen key={game.myPlayerId} game={game} />
    return (
      <>
        <SoloSwitcher game={game} />
        <div style={soloOffset}>{trbScreen}</div>
      </>
    )
  }

  // ── Fake Artist game routing ─────────────────────────────────────────────────
  if (faGameState) {
    const faPhase = faGameState.phase
    let faScreen: React.ReactNode
    if (faPhase === 'lobby') {
      faScreen = <FakeArtistLobbyScreen game={game} />
    } else if (faPhase === 'wordReveal' || faPhase === 'drawing') {
      faScreen = <FakeArtistDrawScreen game={game} />
    } else {
      faScreen = <FakeArtistRevealScreen game={game} />
    }
    return <>{faScreen}</>
  }

  // ── No active game → Home ────────────────────────────────────────────────────
  if (!gameState) {
    // watching a room: one screen for every game, fed by the host's public view
    if (watchCode && !loading) return <SpectateScreen key={watchCode} code={watchCode} onLeave={() => onWatch('')} />
    if (roomClosed) {
      return (
        <Screen contentStyle={{ justifyContent: 'center', padding: 16 }}>
          <ErrorState
            title="The room was closed"
            next="Start a new game or join another room."
            actionLabel="Back to games"
            onAction={() => setRoomClosed(false)}
          />
        </Screen>
      )
    }
    return <HomeScreen game={game} onWatch={onWatch} />
  }

  // ── Blood on the Clocktower routing ─────────────────────────────────────────
  let screen: React.ReactNode
  switch (gameState.phase) {
    case 'lobby':      screen = <LobbyScreen game={game} />;      break
    case 'roleReveal': screen = <RoleRevealScreen key={game.myPlayerId} game={game} />; break
    case 'firstNight':
    case 'night':      screen = executing
      ? <ExecutionMoment gs={gameState} myPlayerId={game.myPlayerId} executedId={executing} />
      : <NightScreen game={game} />;      break
    case 'day':        screen = <DayScreen game={game} />;        break
    case 'ended':      screen = <WinScreen game={game} />;        break
    default:           screen = <HomeScreen game={game} onWatch={onWatch} />; break
  }

  return (
    <>
      <SoloSwitcher game={game} />
      <div style={soloOffset}>{screen}</div>
    </>
  )
}
