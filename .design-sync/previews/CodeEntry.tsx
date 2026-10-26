import type { ReactNode } from 'react'
import { CodeEntry, GameThemeProvider, useGameTheme } from 'party-games-ds'

function Pad({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: '20px 16px', boxSizing: 'border-box' }}>{children}</div>
}
const noop = () => {}

export const Typing = () => <GameThemeProvider><Pad><CodeEntry value="K7Q" onChange={noop} /></Pad></GameThemeProvider>
export const Complete = () => <GameThemeProvider><Pad><CodeEntry value="K7QM2X" onChange={noop} /></Pad></GameThemeProvider>
export const NoSuchRoom = () => <GameThemeProvider><Pad><CodeEntry value="K7QM2W" onChange={noop} error /></Pad></GameThemeProvider>
export const Compact = () => <GameThemeProvider><Pad><CodeEntry value="K7QM" onChange={noop} compact /></Pad></GameThemeProvider>
