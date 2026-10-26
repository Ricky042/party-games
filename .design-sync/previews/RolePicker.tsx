import type { CSSProperties } from 'react'
import { RolePicker, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// Choosing a character (the Soothsayer's guess, a Cannibal's ability): Bad Moon Rising's townsfolk as tiles.
const box = { position: 'relative', width: 375, height: 420, overflow: 'hidden', transform: 'translateZ(0)', padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' } as CSSProperties
const roles = clocktower.scriptRoles('badMoonRising').townsfolk.map(id => ({ id, name: clocktower.roles[id].name }))
export const OneChosen = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="night" lightsDown>
    <div style={box}><RolePicker roles={roles} selected={roles[3].id} onPick={() => {}} style={{ flex: 1 }} /></div>
  </GameThemeProvider></Frame>
)
