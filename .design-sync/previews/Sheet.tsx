import { Sheet, SecondaryButton, DangerButton, GameThemeProvider, getGame, type, colors } from 'party-games-ds'

export const RoomSettings = () => (
  <GameThemeProvider flavor={getGame('spyfall')}>
    <div style={{ background: getGame('spyfall')!.lamp.table, height: 592, transform: 'translateZ(0)', overflow: 'hidden' }}>
      <Sheet title="Room settings" onClose={() => {}}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '4px 0 8px' }}>
          <p style={{ ...type.body, color: colors.chalk, margin: 0 }}>Room K7Q M2X · 6 players · Dela is the host.</p>
          <p style={{ ...type.small, color: colors.smoke, margin: 0 }}>Leaving keeps your seat: type the code again to come back.</p>
          <SecondaryButton label="How to play" icon="book" />
          <DangerButton label="Leave the room" icon="leave" />
        </div>
      </Sheet>
    </div>
  </GameThemeProvider>
)
