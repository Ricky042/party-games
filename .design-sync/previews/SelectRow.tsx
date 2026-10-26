import type { ReactNode } from 'react'
import { SelectRow, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Pad({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 4 }}>{children}</div>
}
const noop = () => {}

export const CategoryAndWord = () => (
  <GameThemeProvider flavor={getGame('fakeArtist')}><Pad>
    <SelectRow label="Category" value="Animals" onChange={noop}
      options={[{ value: 'Random', label: 'Any category' }, { value: 'Animals', label: 'Animals' }]} />
    <SelectRow label="Word" value="Penguin" onChange={noop}
      options={[{ value: 'Random', label: 'Any word' }, { value: 'Penguin', label: 'Penguin' }]} />
  </Pad></GameThemeProvider>
)
export const Disabled = () => (
  <GameThemeProvider flavor={getGame('fakeArtist')}><Pad>
    <SelectRow label="Word" value="Random" onChange={noop} disabled options={[{ value: 'Random', label: 'Any word' }]} />
  </Pad></GameThemeProvider>
)
