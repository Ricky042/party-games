import type { CSSProperties } from 'react'
import { InfoCard, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// What you learn at night, as the engine worked it out in a real game.
const box = { position: 'relative', width: 375, height: 420, overflow: 'hidden', transform: 'translateZ(0)', padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' } as CSSProperties
function Card({ situation, infoKey, sky }: { situation: string; infoKey: string; sky: 'dawn' | 'night' }) {
  const gs = clocktower.situation(situation)
  const info = gs.nightInfoMap?.[infoKey]
  return (
    <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase={sky} lightsDown={sky === 'night'}>
      <div style={box}>{info && <InfoCard info={info} roleId={gs.players[clocktower.you].displayRole} />}</div>
    </GameThemeProvider></Frame>
  )
}
export const TheInvestigator = () => <Card situation="dawnInfo" infoKey={clocktower.you} sky="dawn" />
export const YourEvilTeam = () => <Card situation="evilTeam" infoKey={`evil_${clocktower.you}`} sky="night" />
