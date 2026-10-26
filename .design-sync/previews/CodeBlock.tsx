import { CodeBlock, GameThemeProvider, getGame, useGameTheme, sketchPad } from 'party-games-ds'

function OnTable() {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}><CodeBlock code="K7QM2X" rangeText="6 to 16 players" /></div>
}

export const OnTheTable = () => <GameThemeProvider flavor={getGame('twoRooms')}><OnTable /></GameThemeProvider>
export const OnPaper = () => (
  <GameThemeProvider flavor={getGame('fakeArtist')}>
    <div style={{ background: sketchPad.paper, width: 375, padding: 16, boxSizing: 'border-box' }}>
      <CodeBlock code="K7QM2X" rangeText="4 to 10 players" tone="ink" ink={sketchPad.graphite} labelColor={sketchPad.graphiteSoft} />
    </div>
  </GameThemeProvider>
)
