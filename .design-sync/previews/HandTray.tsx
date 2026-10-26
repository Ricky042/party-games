import { HandTray, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// Your three tokens this turn, from a real game: one placed, one chosen to place next.
const lamp = getGame('harmonies')!.lamp
const hand = harmonies.situation('placing').hand!
export const MidTurn = () => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.raised, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', justifyContent: 'center' }}>
      <HandTray tokens={hand.tokens} placed={hand.tokens.map((_, i) => hand.placedFrom.includes(i))} selected={hand.tokens.findIndex((_, i) => !hand.placedFrom.includes(i))} onSelect={() => {}} />
    </div>
  </GameThemeProvider>
)
