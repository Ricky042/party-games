import type { CSSProperties } from 'react'
import { DawnMasthead, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// Dawn's headline: who died in the night, from real games.
const box = { position: 'relative', width: 375, height: 260, overflow: 'hidden', transform: 'translateZ(0)' } as CSSProperties
function Dawn({ id }: { id: string }) {
  const gs = clocktower.situation(id)
  return (
    <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="dawn">
      <div style={box}><DawnMasthead gs={gs} myPlayerId={clocktower.you} killedIds={gs.killedLastNightIds ?? []} /></div>
    </GameThemeProvider></Frame>
  )
}
export const AfterTheFirstNight = () => <Dawn id="dawnInfo" />
export const BadMoonRisingDeaths = () => <Dawn id="bmrDay" />
