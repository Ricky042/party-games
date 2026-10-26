import { HexBoard, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// A player's board, from real games: side A (rivers) and side B (islands), mid-game.
function Board({ id, s = 30 }: { id: string; s?: number }) {
  const st = harmonies.situation(id)
  const lamp = getGame('harmonies')!.lamp
  return (
    <GameThemeProvider flavor={getGame('harmonies')}>
      <div style={{ background: lamp.table, width: 375, padding: '16px 0', display: 'flex', justifyContent: 'center' }}>
        <HexBoard side={st.side} board={st.players[harmonies.you].board} s={s} label="Your board" />
      </div>
    </GameThemeProvider>
  )
}
export const SideAMidGame = () => <Board id="animals" />
export const SideBMidGame = () => <Board id="sideB" />
export const Empty = () => <Board id="firstTurn" />
