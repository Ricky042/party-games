import type { ReactNode } from 'react'
import { SecondaryButton, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Table({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 24, width: 327 }}>{children}</div>
}

export const HowToPlay = () => <Table><SecondaryButton label="How to play" icon="book" /></Table>
export const Plain = () => <Table><SecondaryButton label="Edit locations" /></Table>
export const Disabled = () => <Table><SecondaryButton label="Next round" disabled /></Table>
export const Compact = () => <Table><SecondaryButton label="Vote no" icon="close" compact /></Table>
export const InSpyfall = () => (
  <GameThemeProvider flavor={getGame('spyfall')}><Table><SecondaryButton label="Back to the lobby" icon="back" /></Table></GameThemeProvider>
)
