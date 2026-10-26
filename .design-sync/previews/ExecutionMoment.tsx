import type { CSSProperties } from 'react'
import { ExecutionMoment, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The execution moment at the end of a day: the nominee's token turns face down. The phone inside is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const gs = clocktower.situation('day')
const nom = Object.values(gs.nominations)[0]
export const TheTownExecutes = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="execution">
    <div style={phone}><ExecutionMoment gs={gs} myPlayerId={clocktower.you} executedId={nom?.nominatedId ?? gs.seatOrder[1]} /></div>
  </GameThemeProvider></Frame>
)
