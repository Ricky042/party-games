import { useGame } from './hooks/useGame'
import { HomeScreen }       from './screens/HomeScreen'
import { LobbyScreen }      from './screens/LobbyScreen'
import { RoleRevealScreen } from './screens/RoleRevealScreen'
import { NightScreen }      from './screens/NightScreen'
import { DayScreen }        from './screens/DayScreen'
import { WinScreen }        from './screens/WinScreen'

export default function App() {
  const game = useGame()
  const { gameState, loading, error, roomClosed, setRoomClosed } = game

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

  switch (gameState.phase) {
    case 'lobby':      return <LobbyScreen game={game} />
    case 'roleReveal': return <RoleRevealScreen game={game} />
    case 'firstNight':
    case 'night':      return <NightScreen game={game} />
    case 'day':        return <DayScreen game={game} />
    case 'ended':      return <WinScreen game={game} />
    default:           return <HomeScreen game={game} />
  }
}
