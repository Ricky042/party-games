import type { ReactNode } from 'react'
import { Field, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Pad({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}>{children}</div>
}
const noop = () => {}

export const Empty = () => (
  <GameThemeProvider><Pad><Field label="Your name" value="" onChange={noop} placeholder="Your name" helper="Everyone will see this." maxLength={20} /></Pad></GameThemeProvider>
)
export const Filled = () => (
  <GameThemeProvider><Pad><Field label="Your name" value="Priya" onChange={noop} helper="Everyone will see this." maxLength={20} /></Pad></GameThemeProvider>
)
export const Error = () => (
  <GameThemeProvider><Pad><Field label="Your name" value="Priya ✦" onChange={noop} error="Use letters, numbers, spaces, hyphens, apostrophes or full stops." /></Pad></GameThemeProvider>
)
export const ALocation = () => (
  <GameThemeProvider flavor={getGame('spyfall')}><Pad>
    <Field label="Location" value="" onChange={noop} maxLength={40} placeholder="Submarine, Grandma’s kitchen…" helper="12 of 30, at least 6 to start." />
  </Pad></GameThemeProvider>
)
