import React from 'react'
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
import { WhatOnEarthLobbyScreen }   from './screens/WhatOnEarthLobbyScreen'
import { WhatOnEarthPlayScreen }    from './screens/WhatOnEarthPlayScreen'
import { SpyfallLobbyScreen }       from './screens/SpyfallLobbyScreen'
import { SpyfallLocationsScreen }   from './screens/SpyfallLocationsScreen'
import { SpyfallPlayScreen }        from './screens/SpyfallPlayScreen'
import { TwoRoomsLobbyScreen }      from './screens/TwoRoomsLobbyScreen'
import { TwoRoomsPlayScreen }       from './screens/TwoRoomsPlayScreen'
import { SoloSwitcher }             from './components/SoloSwitcher'

export default function App() {
  const game = useGame()
  const { gameState, faGameState, skullGameState, woeGameState, spyfallGameState, trbGameState, loading, error, roomClosed, setRoomClosed, isSoloMode } = game

  const soloOffset = isSoloMode && (gameState || woeGameState || spyfallGameState || trbGameState) ? { paddingTop: 'calc(44px + env(safe-area-inset-top))' } : {}

  if (loading) {
    return (
      <div className="screen items-center justify-center">
        <div className="text-gold text-xl animate-pulse-slow">Connecting…</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="screen items-center justify-center gap-4 px-6">
        <div className="text-blood-light text-lg text-center">{error}</div>
        <button className="btn-secondary" onClick={() => game.setError(null)}>Go Back</button>
      </div>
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
    return (
      <>
        {roomClosed && (
          <div className="fixed top-0 inset-x-0 z-50 bg-blood/90 text-parchment text-center py-3 px-4 text-sm animate-slide-up safe-top">
            The game room was closed.{' '}
            <button className="underline ml-1" onClick={() => setRoomClosed(false)}>Dismiss</button>
          </div>
        )}
        <HomeScreen game={game} />
      </>
    )
  }

  // ── Blood on the Clocktower routing ─────────────────────────────────────────
  let screen: React.ReactNode
  switch (gameState.phase) {
    case 'lobby':      screen = <LobbyScreen game={game} />;      break
    case 'roleReveal': screen = <RoleRevealScreen game={game} />; break
    case 'firstNight':
    case 'night':      screen = <NightScreen game={game} />;      break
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
