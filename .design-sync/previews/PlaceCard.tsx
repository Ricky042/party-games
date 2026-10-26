import { PlaceCard, CodeEntry, GameThemeProvider, tabletop, type, colors } from 'party-games-ds'

// Join room's place card, as HomeScreen draws it: sized to its content.
export const JoinRoom = () => (
  <GameThemeProvider>
    <div style={{ background: tabletop.wall, width: 375, padding: '24px 12px', boxSizing: 'border-box' }}>
      <PlaceCard>
        <div style={{ padding: '12px 14px' }}>
          <div style={{ ...type.label, color: colors.chalk, marginBottom: 8 }}>Room code</div>
          <CodeEntry value="K7QM2X" onChange={() => {}} />
        </div>
      </PlaceCard>
    </div>
  </GameThemeProvider>
)
