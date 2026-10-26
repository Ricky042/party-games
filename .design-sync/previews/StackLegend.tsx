import { StackLegend, GameThemeProvider, getGame } from 'party-games-ds'

// Which stacks can be built (How to play): every legal stack of tokens.
const lamp = getGame('harmonies')!.lamp
export const LegalStacks = () => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.raised, width: 375, padding: 16, boxSizing: 'border-box' }}><StackLegend /></div>
  </GameThemeProvider>
)
