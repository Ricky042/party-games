import type { CSSProperties } from 'react'
import { ClockFace, GameThemeProvider, getGame } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The day's clock: time left as digits and a hand that sweeps; red in the last ten seconds.
const box = { position: 'relative', width: 375, height: 200, overflow: 'hidden', transform: 'translateZ(0)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24 } as CSSProperties
export const DayClock = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="day">
    <div style={box}>
      <ClockFace secondsLeft={120} elapsedFraction={0.2} />
      <ClockFace secondsLeft={8} elapsedFraction={0.95} />
      <ClockFace secondsLeft={45} elapsedFraction={0.7} compact />
    </div>
  </GameThemeProvider></Frame>
)
