import { Screen, TopStrip, ActionTray, PrimaryButton, Token, RoomCode, GameThemeProvider, getGame, type, colors } from 'party-games-ds'

const players = ['Dela', 'Noor', 'Iris', 'Sam', 'Milo']

export const SpyfallLobby = () => (
  <GameThemeProvider flavor={getGame('spyfall')}>
    <Screen style={{ minHeight: 619 }}>
      <TopStrip phase="Lobby" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, padding: '32px 16px' }}>
        <RoomCode code="K7QM2X" centered noShare />
        <p style={{ ...type.body, color: colors.smoke, margin: 0, textAlign: 'center' }}>Read the code aloud. Five players are in.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, justifyContent: 'center' }}>
          {players.map((p, i) => <Token key={p} name={p} initials={p.slice(0, 2).toUpperCase()} you={i === 3} />)}
        </div>
      </div>
      <ActionTray safeBottom={false}><PrimaryButton label="Open the case" /></ActionTray>
    </Screen>
  </GameThemeProvider>
)
