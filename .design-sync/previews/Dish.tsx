import { Dish, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// One dish of three tokens, from a real supply; picked, and idle (not your turn).
const lamp = getGame('harmonies')!.lamp
const supply = harmonies.situation('firstTurn').supply
export const Dishes = () => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 16, justifyContent: 'center' }}>
      <Dish tokens={supply[0]} size={64} index={0} onClick={() => {}} />
      <Dish tokens={supply[1]} size={64} index={1} picked onClick={() => {}} />
      <Dish tokens={supply[2]} size={64} index={2} idle />
    </div>
  </GameThemeProvider>
)
