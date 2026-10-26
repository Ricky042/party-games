import { TokenDisc, GameThemeProvider, getGame } from 'party-games-ds'

// The six token colours, flat; lifted (chosen) and faded (placed).
const lamp = getGame('harmonies')!.lamp
const colours = ['water', 'mountain', 'trunk', 'foliage', 'field', 'building'] as const
export const EveryColour = () => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 12, justifyContent: 'center' }}>
      {colours.map(c => <TokenDisc key={c} colour={c} d={36} />)}
    </div>
  </GameThemeProvider>
)
export const LiftedAndFaded = () => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 12, justifyContent: 'center' }}>
      <TokenDisc colour="water" d={36} lifted /><TokenDisc colour="trunk" d={36} /><TokenDisc colour="field" d={36} faded />
    </div>
  </GameThemeProvider>
)
