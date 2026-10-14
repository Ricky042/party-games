import type { ReactNode } from 'react'
import { Tally, GameThemeProvider, getGame, useGameTheme, colors } from 'party-games-ds'

function Table({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 24, width: 327 }}>{children}</div>
}

export const ThreeVotes = () => <Table><Tally count={3} /></Table>
export const SevenOfNine = () => (
  <GameThemeProvider flavor={getGame('botc')}><Table><Tally count={7} of={9} label="7 of 9 votes to execute" /></Table></GameThemeProvider>
)
export const Twelve = () => <Table><Tally count={12} /></Table>
export const NoVotesYet = () => <Table><Tally count={0} of={5} /></Table>
export const InDanger = () => <Table><Tally count={4} color={colors.evil} label="4 votes against you" /></Table>
