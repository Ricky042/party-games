import type { useGame } from '../hooks/useGame'

type GameHook = ReturnType<typeof useGame>

export function SoloSwitcher({ game }: { game: GameHook }) {
  const { gameState, woeGameState, spyfallGameState, trbGameState, soloPlayerIds, activeSoloPlayerId, switchSoloPlayer, leaveGame } = game
  // Solo mode currently only supports BotC, What On Earth, Spyfall, and Two Rooms and a Boom
  // (Fake Artist/Skull have no solo entry point in HomeScreen) — check whichever active game state exists.
  const activeState = gameState ?? woeGameState ?? spyfallGameState ?? trbGameState
  if (!activeState || soloPlayerIds.length === 0) return null

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-night-bg/95 border-b border-gold/30 px-3 flex items-center gap-2"
         style={{ backdropFilter: 'blur(8px)', paddingTop: 'calc(env(safe-area-inset-top) + 8px)', paddingBottom: 8 }}>
      <span className="text-gold/50 text-xs whitespace-nowrap shrink-0">🧪 Testing:</span>
      <div className="flex gap-1.5 overflow-x-auto flex-1 pb-0.5">
        {soloPlayerIds.map(id => {
          const player = activeState.players[id]
          if (!player) return null
          const isActive = id === activeSoloPlayerId
          const isAlive = !('alive' in player) || player.alive
          return (
            <button
              key={id}
              onClick={() => switchSoloPlayer(id)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 transition-all
                ${isActive
                  ? 'bg-gold text-night-bg border-gold font-bold'
                  : 'bg-night-surface border-night-border text-muted'}`}
            >
              {player.name}
              {player.isHost ? ' 👑' : ''}
              {!isAlive ? ' 💀' : ''}
            </button>
          )
        })}
      </div>
      <button
        onClick={leaveGame}
        className="shrink-0 text-muted/50 text-xs px-2 py-1 rounded border border-night-border hover:text-blood-light transition-colors"
      >
        Exit
      </button>
    </div>
  )
}
