import { SettingNote, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Pad() {
  const { lamp } = useGameTheme()
  return (
    <div style={{ background: lamp.raised, width: 375, padding: '4px 16px', boxSizing: 'border-box' }}>
      <SettingNote label="Everyone but the Fake Artist will draw “Penguin”" detail="Animals" />
    </div>
  )
}

export const TheWord = () => <GameThemeProvider flavor={getGame('fakeArtist')}><Pad /></GameThemeProvider>
