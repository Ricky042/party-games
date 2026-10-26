import { Token, OpenSeat, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Row() {
  const { lamp } = useGameTheme()
  return (
    <div style={{ background: lamp.table, padding: '28px 24px 24px', display: 'flex', gap: 24, alignItems: 'flex-start' }}>
      <Token name="Dela" initials="DE" />
      <Token name="Sam" initials="SA" you />
      <OpenSeat />
      <OpenSeat />
      <OpenSeat size={32} />
    </div>
  )
}

export const InALobby = () => <GameThemeProvider flavor={getGame('twoRooms')}><Row /></GameThemeProvider>
