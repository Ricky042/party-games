import type { ReactNode } from 'react'
import { Segmented, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Pad({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}>{children}</div>
}
const noop = () => {}

export const Mode = () => (
  <GameThemeProvider flavor={getGame('whatOnEarth')}><Pad>
    <Segmented label="Mode" value="teams" onChange={noop} options={[{ value: 'teams', label: 'Teams' }, { value: 'ffa', label: 'Free-for-all' }]} />
  </Pad></GameThemeProvider>
)
export const Locations = () => (
  <GameThemeProvider flavor={getGame('spyfall')}><Pad>
    <Segmented label="Locations" value="preset" onChange={noop}
      options={[{ value: 'custom', label: 'Build your own' }, { value: 'preset', label: 'Built-in' }]} />
  </Pad></GameThemeProvider>
)
export const ThreeWays = () => (
  <GameThemeProvider flavor={getGame('harmonies')}><Pad>
    <Segmented label="Level" value="medium" onChange={noop}
      options={[{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }]} />
  </Pad></GameThemeProvider>
)
