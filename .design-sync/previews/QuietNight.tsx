import type { CSSProperties } from 'react'
import { QuietNight, GameThemeProvider, getGame } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// A night with nothing for you to do.
const box = { position: 'relative', width: 375, height: 360, overflow: 'hidden', transform: 'translateZ(0)', display: 'flex', flexDirection: 'column' } as CSSProperties
export const NothingTonight = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="night" lightsDown>
    <div style={box}><QuietNight nightNumber={2} /></div>
  </GameThemeProvider></Frame>
)
