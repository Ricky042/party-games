import type { CSSProperties } from 'react'
import { Deck, GameThemeProvider, getGame } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The script on the séance table, as a deck of cards; the host taps it to choose.
const box = { position: 'relative', width: 375, height: 200, overflow: 'hidden', transform: 'translateZ(0)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 32 } as CSSProperties
export const BothScripts = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="lobby">
    <div style={box}><Deck script="troubleBrewing" onClick={() => {}} /><Deck script="badMoonRising" onClick={() => {}} /></div>
  </GameThemeProvider></Frame>
)
