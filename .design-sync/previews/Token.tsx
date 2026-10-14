import type { ReactNode } from 'react'
import { Token, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Table({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: '28px 24px 24px', display: 'flex', gap: 28, alignItems: 'flex-start' }}>{children}</div>
}

export const Players = () => (
  <Table>
    <Token name="Dela" initials="DE" />
    <Token name="Noor" initials="NO" />
    <Token name="Iris" initials="IR" />
  </Table>
)
export const You = () => (
  <Table>
    <Token name="Sam" initials="SA" you />
    <Token name="Dela" initials="DE" />
  </Table>
)
export const NominatedAndVoted = () => (
  <Table>
    <Token name="Noor" initials="NO" nominated />
    <Token name="Dela" initials="DE" voted />
    <Token name="Iris" initials="IR" selected />
  </Table>
)
export const Dead = () => (
  <Table>
    <Token name="Milo" initials="MI" dead />
    <Token name="Asha" initials="AS" dead ghostVote />
  </Table>
)
export const Teams = () => (
  <Table>
    <Token name="Dela" initials="DE" team="red" />
    <Token name="Noor" initials="NO" team="blue" />
    <Token name="Iris" initials="IR" team="green" />
    <Token name="Sam" initials="SA" team="grey" />
  </Table>
)
export const SizesInClocktower = () => (
  <GameThemeProvider flavor={getGame('botc')}>
    <Table>
      <Token name="Dela" initials="DE" size={44} you />
      <Token name="Noor" initials="NO" size={36} showName />
      <Token name="Iris" initials="IR" size={32} />
      <Token name="Sam" initials="SA" size={22} />
    </Table>
  </GameThemeProvider>
)
