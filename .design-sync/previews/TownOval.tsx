import type { CSSProperties } from 'react'
import { TownOval, ClockFace, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The town on the day screen, from a real game: Day 1, a nomination made and its votes cast.
const box = { position: 'relative', width: 375, height: 480, overflow: 'hidden', transform: 'translateZ(0)', display: 'flex' } as CSSProperties
const gs = clocktower.situation('day')
const nom = Object.values(gs.nominations)[0]

export const ANomination = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="day">
    <div style={box}>
      <TownOval gs={gs} myPlayerId={clocktower.you} nominatedIds={nom ? [nom.nominatedId] : []} votedIds={nom?.votes ?? []}
        line={nom ? { key: nom.id, from: nom.nominatorId, to: nom.nominatedId } : undefined}
        center={<ClockFace secondsLeft={94} elapsedFraction={0.38} />} />
    </div>
  </GameThemeProvider></Frame>
)
