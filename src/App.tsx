import React, { useEffect, useRef, useState } from 'react'
import { useGame } from './hooks/useGame'
import { HomeScreen }               from './screens/HomeScreen'
import { LobbyScreen }              from './screens/LobbyScreen'
import { RoleRevealScreen }         from './screens/RoleRevealScreen'
import { NightScreen }              from './screens/NightScreen'
import { DayScreen }                from './screens/DayScreen'
import { WinScreen }                from './screens/WinScreen'
import { FakeArtistLobbyScreen }    from './screens/FakeArtistLobbyScreen'
import { FakeArtistDrawScreen }     from './screens/FakeArtistDrawScreen'
import { FakeArtistRevealScreen }   from './screens/FakeArtistRevealScreen'
import { SkullLobbyScreen }         from './screens/SkullLobbyScreen'
import { SkullGameScreen }          from './screens/SkullGameScreen'
import { HarmoniesLobbyScreen }     from './screens/HarmoniesLobbyScreen'
import { HarmoniesGameScreen }      from './screens/HarmoniesGameScreen'
import { HarmoniesEndScreen }       from './screens/HarmoniesEndScreen'
import { WhatOnEarthLobbyScreen }   from './screens/WhatOnEarthLobbyScreen'
import { WhatOnEarthPlayScreen }    from './screens/WhatOnEarthPlayScreen'
import { SpyfallLobbyScreen }       from './screens/SpyfallLobbyScreen'
import { SpyfallLocationsScreen }   from './screens/SpyfallLocationsScreen'
import { SpyfallPlayScreen }        from './screens/SpyfallPlayScreen'
import { TwoRoomsLobbyScreen }      from './screens/TwoRoomsLobbyScreen'
import { TwoRoomsPlayScreen }       from './screens/TwoRoomsPlayScreen'
import { SoloSwitcher }             from './components/SoloSwitcher'
import { Screen, ErrorState }       from './design/components'
import { C, T }                     from './design/tokens'
import { GameThemeProvider }        from './design/theme'
import type { ThemeSkyPhase }       from './design/theme'
import { ExecutionMoment }          from './components/botc/Execution'
import { getGame, flavorForBotc }   from './design/games'
import type { GameFlavor }          from './design/games'

type GameHook = ReturnType<typeof useGame>

/** Which game's lamp lights the current room (House when there's no room). */
function themeFor(game: GameHook, executing: boolean): { flavor: GameFlavor | null; lightsDown: boolean; skyPhase?: ThemeSkyPhase } {
  const { gameState, faGameState, skullGameState, woeGameState, spyfallGameState, trbGameState, harmoniesGameState } = game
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
  const executing = useExecutionMoment(game)
  const { flavor, lightsDown, skyPhase } = themeFor(game, !!executing)
  return (
    <GameThemeProvider flavor={flavor} lightsDown={lightsDown} skyPhase={skyPhase}>
      <AppRoutes game={game} executing={executing} />
    </GameThemeProvider>
  )
}

function AppRoutes({ game, executing }: { game: GameHook; executing: string | null }) {
  const { gameState, faGameState, skullGameState, woeGameState, spyfallGameState, trbGameState, harmoniesGameState, loading, error, roomClosed, setRoomClosed, isSoloMode } = game

  // The solo test strip sits above the game. Screens that fill the phone are pinned to the top (Screen
  // fixedHeight), so they read --pg-solo-top to start below the strip; the padding does the same for the rest.
  const soloTop = 'calc(44px + env(safe-area-inset-top))'
  const soloOffset = (isSoloMode && (gameState || woeGameState || spyfallGameState || trbGameState || harmoniesGameState)
    ? { paddingTop: soloTop, '--pg-solo-top': soloTop } : {}) as React.CSSProperties

  const inRoom = !!(gameState || faGameState || skullGameState || woeGameState || spyfallGameState || trbGameState || harmoniesGameState)
  useBackGuard(inRoom)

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
    if (roomClosed) {
      return (
        <Screen contentStyle={{ justifyContent: 'center', padding: 16 }}>
          <ErrorState
            title="The host closed the room"
            next="Start a new game or join another room."
            actionLabel="Back to games"
            onAction={() => setRoomClosed(false)}
          />
        </Screen>
      )
    }
    return <HomeScreen game={game} />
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
    default:           screen = <HomeScreen game={game} />;       break
  }

  return (
    <>
      <SoloSwitcher game={game} />
      <div style={soloOffset}>{screen}</div>
    </>
  )
}
