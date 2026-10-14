import type { ReactNode } from 'react'
import { LampPool, RoomCode, GameThemeProvider, getGame, useGameTheme, type, colors } from 'party-games-ds'

function Stage({ night, children }: { night?: boolean; children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ position: 'relative', background: night ? lamp.night : lamp.table, width: 327, height: 220 }}>{children}</div>
}
const centre = { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' } as const

export const UnderTheRoomCode = () => (
  <GameThemeProvider flavor={getGame('twoRooms')}>
    <Stage><LampPool width={280} height={150}><div style={centre}><RoomCode code="K7QM2X" centered noShare /></div></LampPool></Stage>
  </GameThemeProvider>
)
export const UnderAMoment = () => (
  <GameThemeProvider flavor={getGame('whatOnEarth')}>
    <Stage><LampPool width={290} height={170}><div style={{ ...centre, ...type.title, color: colors.chalk }}>Blue wins</div></LampPool></Stage>
  </GameThemeProvider>
)
export const AtNight = () => (
  <GameThemeProvider flavor={getGame('prey')} lightsDown>
    <Stage night><LampPool width={200} height={120} night><div style={{ ...centre, ...type.lead, color: colors.chalk }}>Your seat</div></LampPool></Stage>
  </GameThemeProvider>
)
