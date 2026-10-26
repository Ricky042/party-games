import type { CSSProperties } from 'react'
import { TownPlan, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The seating plan at night, from a real game: Sam (the Fortune Teller) picking two players to check.
const box = { position: 'relative', width: 375, height: 340, overflow: 'hidden', transform: 'translateZ(0)', padding: '16px 0', boxSizing: 'border-box' } as CSSProperties
const gs = clocktower.situation('nightChoice')
const others = gs.seatOrder.filter(id => id !== clocktower.you)

export const PickingTwo = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="night" lightsDown>
    <div style={box}><TownPlan gs={gs} myPlayerId={clocktower.you} selectable={gs.seatOrder} selected={[others[1], others[3]]} onToggle={() => {}} /></div>
  </GameThemeProvider></Frame>
)
export const TheDemonsPhone = () => {
  const g = clocktower.situation('demonNight')
  return (
    <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="night" lightsDown>
      <div style={box}><TownPlan gs={g} myPlayerId={clocktower.you} selectable={g.seatOrder.filter(id => g.players[id].alive)} selected={[g.seatOrder.filter(id => id !== clocktower.you && g.players[id].alive)[0]]} onToggle={() => {}} demonMark /></div>
    </GameThemeProvider></Frame>
  )
}
