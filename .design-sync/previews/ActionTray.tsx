import type { ReactNode } from 'react'
import { ActionTray, PrimaryButton, SecondaryButton, GameThemeProvider, getGame, useGameTheme, type, colors } from 'party-games-ds'

function Foot({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, paddingTop: 40 }}>{children}</div>
}
const Phone = ({ game, children }: { game: string; children: ReactNode }) => (
  <GameThemeProvider flavor={getGame(game)}><Foot>{children}</Foot></GameThemeProvider>
)

export const OneAction = () => (
  <Phone game="fakeArtist"><ActionTray safeBottom={false}><PrimaryButton label="Start drawing" /></ActionTray></Phone>
)
export const YourTurn = () => (
  <Phone game="botc">
    <ActionTray safeBottom={false} yourTurn>
      <p style={{ ...type.small, color: colors.smoke, margin: '0 0 10px' }}>Choose a player to protect tonight.</p>
      <PrimaryButton label="Protect Dela" />
    </ActionTray>
  </Phone>
)
export const TwoChoices = () => (
  <Phone game="spyfall">
    <ActionTray safeBottom={false}>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}><SecondaryButton label="Vote no" icon="close" /></div>
        <div style={{ flex: 1 }}><PrimaryButton label="Vote yes" icon="check" /></div>
      </div>
    </ActionTray>
  </Phone>
)
