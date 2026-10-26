import type { ReactNode } from 'react'
import { SettingsStrip, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Pad({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}>{children}</div>
}
const noop = () => {}

export const HostOpens = () => (
  <GameThemeProvider flavor={getGame('spyfall')}><Pad><SettingsStrip summary="Built-in · 8 min" onOpen={noop} /></Pad></GameThemeProvider>
)
export const GuestReadsIt = () => (
  <GameThemeProvider flavor={getGame('spyfall')}><Pad><SettingsStrip summary="Built-in · 8 min" /></Pad></GameThemeProvider>
)
export const WithASecondButton = () => (
  <GameThemeProvider flavor={getGame('fakeArtist')}><Pad><SettingsStrip summary="Animals · Any word" onOpen={noop} extra={{ label: 'Scores', onClick: noop }} /></Pad></GameThemeProvider>
)
