import type { ReactNode } from 'react'
import { IconButton, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Row({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 24, display: 'flex', gap: 20, alignItems: 'center' }}>{children}</div>
}

export const Primary = () => (
  <Row><IconButton icon="share" label="Share the room code" /><IconButton icon="plus" label="Add a player" /></Row>
)
export const Secondary = () => (
  <Row>
    <IconButton icon="sliders" label="Settings" secondary />
    <IconButton icon="close" label="Close" secondary />
    <IconButton icon="book" label="Rules" secondary />
  </Row>
)
export const Disabled = () => (
  <Row><IconButton icon="minus" label="Fewer" secondary disabled /><IconButton icon="plus" label="More" secondary /></Row>
)
export const Sizes = () => (
  <GameThemeProvider flavor={getGame('twoRooms')}>
    <Row>
      <IconButton icon="back" label="Back" secondary size={36} />
      <IconButton icon="back" label="Back" secondary />
      <IconButton icon="back" label="Back" secondary size={56} />
    </Row>
  </GameThemeProvider>
)
