import type { CSSProperties } from 'react'
import { RoleGuessSheet, GameThemeProvider, getGame } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// Your private guess at someone's character (shown on their token, only on your phone).
const box = { position: 'relative', width: 375, height: 760, overflow: 'hidden', transform: 'translateZ(0)' } as CSSProperties
export const GuessingPriya = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="day">
    <div style={box}><RoleGuessSheet name="Priya" script="troubleBrewing" current={'empath' as never} onPick={() => {}} onClose={() => {}} /></div>
  </GameThemeProvider></Frame>
)
