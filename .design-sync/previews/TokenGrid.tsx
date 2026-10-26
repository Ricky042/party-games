import { TokenGrid, GameThemeProvider, getGame, useGameTheme, openSeatCount } from 'party-games-ds'

const names = ['Priya', 'Sam', 'Dela', 'Marcus', 'Jo', 'Kit', 'Noor']
function Grid({ count, min, max, teams }: { count: number; min: number; max: number; teams?: boolean }) {
  const { lamp } = useGameTheme()
  const seats = names.slice(0, count).map((name, i) => ({
    id: `p${i}`, name, you: i === 1, away: i === 4,
    ...(teams ? { team: (i % 2 ? 'blue' : 'green') as 'blue' | 'green' } : {}),
  }))
  return <div style={{ background: lamp.table, width: 375, paddingBottom: 16 }}><TokenGrid seats={seats} openSeats={openSeatCount(count, min, max)} /></div>
}

export const FillingUp = () => <GameThemeProvider flavor={getGame('twoRooms')}><Grid count={7} min={6} max={16} /></GameThemeProvider>
export const BelowTheMinimum = () => <GameThemeProvider flavor={getGame('spyfall')}><Grid count={2} min={3} max={10} /></GameThemeProvider>
export const Teams = () => <GameThemeProvider flavor={getGame('whatOnEarth')}><Grid count={6} min={4} max={16} teams /></GameThemeProvider>
