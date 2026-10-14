import type { ReactNode } from 'react'
import { TopStrip, IconButton, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Phone({ game, children }: { game?: string; children: ReactNode }) {
  return (
    <GameThemeProvider flavor={game ? getGame(game) : null}>
      <Bar>{children}</Bar>
    </GameThemeProvider>
  )
}
function Bar({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, paddingBottom: 16 }}>{children}</div>
}

export const WithClock = () => (
  <Phone game="spyfall"><TopStrip phase="Round 2" clock={{ secondsLeft: 312, fraction: 0.65 }} /></Phone>
)
export const LastSeconds = () => (
  <Phone game="whatOnEarth"><TopStrip phase="Your turn" clock={{ secondsLeft: 8, fraction: 0.07 }} /></Phone>
)
export const WithButton = () => (
  <Phone game="fakeArtist"><TopStrip phase="Lobby" right={<IconButton icon="sliders" label="Settings" secondary />} /></Phone>
)
export const Hub = () => (
  <Phone><TopStrip name="Party Games" right={<IconButton icon="close" label="Back" secondary />} /></Phone>
)
