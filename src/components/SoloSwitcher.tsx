import type { useGame } from '../hooks/useGame'
import { SoloStrip } from '../design/components'

type GameHook = ReturnType<typeof useGame>

export function SoloSwitcher({ game }: { game: GameHook }) {
  const { gameState, woeGameState, spyfallGameState, trbGameState, harmoniesGameState, duelGameState, dcGameState, lotrGameState, wingspanGameState, tendGameState, heatGameState, lastLightGameState, crucibleGameState, soloPlayerIds, activeSoloPlayerId, switchSoloPlayer, leaveGame } = game
  // Solo mode supports BotC, What On Earth, Spyfall, Two Rooms and a Boom, Harmonies, 7 Wonders Duel and DC
  // (Fake Artist/Skull have no solo entry point in HomeScreen) — check whichever active game state exists.
  const activeState = gameState ?? woeGameState ?? spyfallGameState ?? trbGameState ?? harmoniesGameState ?? duelGameState ?? dcGameState ?? lotrGameState ?? wingspanGameState ?? tendGameState ?? heatGameState ?? lastLightGameState ?? crucibleGameState
  if (!activeState || soloPlayerIds.length === 0) return null

  const players = soloPlayerIds
    .map(id => ({ id, name: activeState.players[id]?.name as string | undefined }))
    .filter((p): p is { id: string; name: string } => !!p.name)

  return <SoloStrip players={players} activeId={activeSoloPlayerId} onSelect={switchSoloPlayer} onExit={leaveGame} />
}
