import { BoardSide, TokenGrid, GameThemeProvider, getGame, colors, board } from 'party-games-ds'

// One team's side of What On Earth's board, on the box lid
export const GreenTeam = () => (
  <GameThemeProvider flavor={getGame('whatOnEarth')}>
    <div style={{ background: board.lid, width: 375, padding: '12px 16px', boxSizing: 'border-box', display: 'flex' }}>
      <BoardSide label="Green team" color={colors.teamGreen} deep="#173D25">
        <TokenGrid seats={[{ id: 'a', name: 'Priya', you: true, team: 'green' }, { id: 'b', name: 'Dela', team: 'green' }, { id: 'c', name: 'Jo', team: 'green' }]}
          columns={2} padding="8px 0 0" behind="#173D25" />
      </BoardSide>
    </div>
  </GameThemeProvider>
)
