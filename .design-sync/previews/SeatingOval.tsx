import type { CSSProperties } from 'react'
import { SeatingOval, Token, ClockFace, GameThemeProvider, getGame } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The town round the table, by day: tokens in seat order round an oval, the day's clock in the middle.
const box = { position: 'relative', width: 375, height: 480, overflow: 'hidden', transform: 'translateZ(0)', display: 'flex' } as CSSProperties
const names = ['Sam', 'Priya', 'Dela', 'Marcus', 'Jo', 'Kit', 'Noor', 'Theo', 'Iris', 'Ben']
function Oval({ n }: { n: number }) {
  return (
    <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="day">
      <div style={box}>
        <SeatingOval
          seats={names.slice(0, n).map((name, i) => ({ id: name, node: <Token name={i === 0 ? 'Sam' : name} initials={name.slice(0, 2).toUpperCase()} you={i === 0} dead={i === 3} ghostVote={i === 3} nominated={i === 5} voted={i === 2} /> }))}
          center={<ClockFace secondsLeft={94} elapsedFraction={0.38} />} />
      </div>
    </GameThemeProvider></Frame>
  )
}
export const SevenPlayers = () => <Oval n={7} />
export const TenPlayers = () => <Oval n={10} />
