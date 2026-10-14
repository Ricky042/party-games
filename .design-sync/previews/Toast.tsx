import { Toast, GameThemeProvider, getGame } from 'party-games-ds'

export const PlayerJoined = () => (
  <GameThemeProvider flavor={getGame('spyfall')}>
    <div style={{ background: getGame('spyfall')!.lamp.table, minHeight: '100vh' }}>
      <Toast message="Dela joined the room" icon="person" duration={600000} />
    </div>
  </GameThemeProvider>
)
