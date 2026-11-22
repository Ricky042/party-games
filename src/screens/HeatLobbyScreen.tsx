// Heat's lobby: the Autumn Touge design (src/screens/heat/, spec in docs/design/heat-autumn-touge/SPEC.md) on the live room.
// Joining and creating a room is Home's job. The host picks the track, adds bots (tap the pips for their level) and starts;
// everyone else sees the grid and waits. The moves are the real ones (utils/heat/heatLogic.ts). docs/games/heat.md
import type { useGame } from '../hooks/useGame'
import { ListedChip } from '../components/openRooms/Listing'
import { Lobby } from './heat/u/Lobby'
import { HeatShell } from './heat/HeatShell'
import { useLobbySounds } from './heat/HeatAudio'

type GameHook = ReturnType<typeof useGame>

const LISTING_SKIN = { surface: '#3B0F14', under: '#1C0709', accent: '#8FE0BE', ink: '#FFE8D0', edge: 'rgba(232,190,100,.6)' }

export function HeatLobbyScreen({ game }: { game: GameHook }) {
  const st = game.heatGameState
  const canEdit = game.heatAmHost || game.isSoloMode
  useLobbySounds(st, game.myPlayerId, !!canEdit)
  if (!st) return null
  const closes = game.heatAmHost || game.isSoloMode
  return (
    <HeatShell game={game} st={st}>
      <Lobby state={st} me={game.myPlayerId}
        ui={{ canEdit, leaveLabel: closes ? 'Close the room' : 'Leave', onLeave: () => {}, extra: <ListedChip skin={LISTING_SKIN} /> }} />
    </HeatShell>
  )
}
