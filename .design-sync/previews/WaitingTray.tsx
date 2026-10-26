import type { ReactNode } from 'react'
import { ActionTray, WaitingTray, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Foot({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, paddingTop: 40 }}>{children}</div>
}
const Phone = ({ game, children }: { game: string; children: ReactNode }) => (
  <GameThemeProvider flavor={getGame(game)}><Foot>{children}</Foot></GameThemeProvider>
)

export const OnePlayer = () => (
  <Phone game="fakeArtist"><ActionTray safeBottom={false}><WaitingTray names={['Priya']} /></ActionTray></Phone>
)
export const Several = () => (
  <Phone game="spyfall"><ActionTray safeBottom={false}><WaitingTray names={['Priya', 'Sam', 'Dela', 'Marcus', 'Jo']} /></ActionTray></Phone>
)
export const ForTheHost = () => (
  <Phone game="whatOnEarth"><ActionTray safeBottom={false}><WaitingTray names={['Noor']} label="Waiting for Noor to start" /></ActionTray></Phone>
)
