import { GameBox, GameThemeProvider, getGame, games } from 'party-games-ds'

// Create room's hero box, one per game, on that game's table.
export const EveryGame = () => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 0, width: 375 }}>
    {games.map(g => (
      <GameThemeProvider key={g.id} flavor={g}>
        <div style={{ background: g.lamp.table, width: 125, height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <GameBox game={g} front={g.id === 'botc' ? g.lamp.table : g.lamp.raised} width={96} />
        </div>
      </GameThemeProvider>
    ))}
  </div>
)
export const CreateRoom = () => (
  <GameThemeProvider flavor={getGame('duel')}>
    <div style={{ background: getGame('duel')!.lamp.table, width: 375, padding: '24px 0', display: 'flex', justifyContent: 'center' }}>
      <GameBox game={getGame('duel')!} />
    </div>
  </GameThemeProvider>
)
