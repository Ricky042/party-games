import type { ReactNode } from 'react'
import { Stepper, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Pad({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}>{children}</div>
}
const noop = () => {}

export const Minutes = () => (
  <GameThemeProvider flavor={getGame('spyfall')}><Pad><Stepper label="Discussion minutes" value={8} onChange={noop} min={4} max={15} /></Pad></GameThemeProvider>
)
export const AtTheLimit = () => (
  <GameThemeProvider flavor={getGame('whatOnEarth')}><Pad><Stepper label="Race to (spaces)" value={30} onChange={noop} min={10} max={30} /></Pad></GameThemeProvider>
)
