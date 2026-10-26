import { SettingRow, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Rows() {
  const { lamp } = useGameTheme()
  return (
    <div style={{ background: lamp.raised, width: 375, padding: '4px 16px', boxSizing: 'border-box' }}>
      <SettingRow label="Mode" value="Teams" />
      <SettingRow label="Skips" value="Limited" />
      <SettingRow label="Joining late" value="Allowed" />
    </div>
  )
}

export const ReadOnlySettings = () => <GameThemeProvider flavor={getGame('whatOnEarth')}><Rows /></GameThemeProvider>
