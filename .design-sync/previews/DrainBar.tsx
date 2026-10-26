import type { ReactNode } from 'react'
import { DrainBar, GameThemeProvider, getGame, useGameTheme, type, colors } from 'party-games-ds'

function Row({ label, children }: { label: string; children: ReactNode }) {
  const { lamp } = useGameTheme()
  return (
    <div style={{ background: lamp.table, width: 375, padding: '14px 16px', boxSizing: 'border-box' }}>
      <div style={{ ...type.small, color: colors.smoke, marginBottom: 8 }}>{label}</div>
      {children}
    </div>
  )
}

export const PlentyLeft = () => (
  <GameThemeProvider flavor={getGame('spyfall')}><Row label="6:12 left"><DrainBar fraction={0.78} /></Row></GameThemeProvider>
)
export const Urgent = () => (
  <GameThemeProvider flavor={getGame('spyfall')}><Row label="0:14 left"><DrainBar fraction={0.06} urgent /></Row></GameThemeProvider>
)
