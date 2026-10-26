import { JoinedRow, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Pad({ note }: { note?: string }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}><JoinedRow joined={5} note={note} /></div>
}

export const Host = () => <GameThemeProvider flavor={getGame('skull')}><Pad note="You’re the host." /></GameThemeProvider>
export const Guest = () => <GameThemeProvider flavor={getGame('skull')}><Pad /></GameThemeProvider>
