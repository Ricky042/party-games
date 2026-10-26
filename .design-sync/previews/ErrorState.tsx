import { ErrorState, GameThemeProvider, useGameTheme } from 'party-games-ds'

function Pad({ children }: { children: React.ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}>{children}</div>
}

export const RoomClosed = () => (
  <GameThemeProvider><Pad>
    <ErrorState title="The room was closed" next="Start a new game or join another room." actionLabel="Back to games" />
  </Pad></GameThemeProvider>
)
export const SomethingWentWrong = () => (
  <GameThemeProvider><Pad>
    <ErrorState title="Something went wrong" next="The room couldn’t be reached. Check your connection." actionLabel="Dismiss" />
  </Pad></GameThemeProvider>
)
