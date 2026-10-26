import { EmptyState, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Pad() {
  const { lamp } = useGameTheme()
  return (
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}>
      <EmptyState title="No locations yet" next="Everyone adds places the round could happen. Six are needed to start." />
    </div>
  )
}

export const NothingYet = () => <GameThemeProvider flavor={getGame('spyfall')}><Pad /></GameThemeProvider>
