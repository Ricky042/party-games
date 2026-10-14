import type { ReactNode } from 'react'
import { PrimaryButton, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Table({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 24, width: 327 }}>{children}</div>
}

export const StartGame = () => <Table><PrimaryButton label="Start game" /></Table>
export const WithIcon = () => <Table><PrimaryButton label="Join room" icon="person" /></Table>
export const Disabled = () => <Table><PrimaryButton label="Waiting for 2 more players" disabled /></Table>
export const Compact = () => <Table><PrimaryButton label="Vote yes" icon="check" compact /></Table>
export const ClocktowerGold = () => (
  <GameThemeProvider flavor={getGame('botc')}>
    <Table><PrimaryButton label="Begin the first night" /></Table>
  </GameThemeProvider>
)
