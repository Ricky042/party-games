import { HangingLamp, IconButton, GameThemeProvider, tabletop, type, colors } from 'party-games-ds'

// Join room's top, as HomeScreen draws it: the flat lamp hangs in the corner over the back button and the title.
export const JoinRoomTop = () => (
  <GameThemeProvider>
    <div style={{ position: 'relative', background: tabletop.wall, width: 375, height: 130 }}>
      <HangingLamp y={30} style={{ right: 14 }} />
      <div style={{ display: 'flex', alignItems: 'center', height: 52, padding: '0 8px 0 4px' }}><IconButton icon="back" label="Back" /></div>
      <h1 style={{ ...type.title, color: colors.chalk, margin: '5px 0 0', padding: '0 16px', position: 'relative' }}>Join room</h1>
    </div>
  </GameThemeProvider>
)
