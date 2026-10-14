import type { ReactNode } from 'react'
import { DangerButton, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Table({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 24, width: 327 }}>{children}</div>
}

export const LeaveRoom = () => <Table><DangerButton label="Leave the room" icon="leave" /></Table>
export const CloseRoom = () => <Table><DangerButton label="Close room for everyone" /></Table>
export const Disabled = () => <Table><DangerButton label="Close room for everyone" disabled /></Table>
export const InClocktower = () => (
  <GameThemeProvider flavor={getGame('botc')}><Table><DangerButton label="Execute Dela" /></Table></GameThemeProvider>
)
