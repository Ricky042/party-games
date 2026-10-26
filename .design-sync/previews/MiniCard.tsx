import { MiniCard, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Corner({ label }: { label?: string }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 24, display: 'flex', justifyContent: 'flex-end' }}><MiniCard label={label} /></div>
}

export const MyCard = () => <GameThemeProvider flavor={getGame('spyfall')}><Corner /></GameThemeProvider>
export const MyRole = () => <GameThemeProvider flavor={getGame('twoRooms')}><Corner label="My role" /></GameThemeProvider>
