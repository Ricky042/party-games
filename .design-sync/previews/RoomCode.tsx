import type { ReactNode } from 'react'
import { RoomCode, GameThemeProvider, getGame, useGameTheme, colors } from 'party-games-ds'

function Table({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 24, width: 327 }}>{children}</div>
}

// the labelled Share button needs the full 375 px; narrower places use iconShare
export const WithShare = () => <div style={{ background: colors.house, padding: '24px 16px', width: 375 }}><RoomCode code="K7QM2X" /></div>
export const CodeOnly = () => (
  <GameThemeProvider flavor={getGame('fakeArtist')}><Table><RoomCode code="K7QM2X" centered noShare /></Table></GameThemeProvider>
)
export const IconShare = () => (
  <GameThemeProvider flavor={getGame('twoRooms')}><Table><RoomCode code="B4TR9W" iconShare /></Table></GameThemeProvider>
)
export const InkOnPaper = () => (
  <div style={{ background: colors.bone, padding: 24, width: 327 }}><RoomCode code="K7QM2X" tone="ink" iconShare /></div>
)
