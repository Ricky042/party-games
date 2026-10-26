import type { CSSProperties } from 'react'
import { SpiritBoard, GameThemeProvider, getGame } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The séance's spirit board, the room code spelt out on it.
const box = { position: 'relative', width: 375, height: 300, overflow: 'hidden', transform: 'translateZ(0)', padding: 16, boxSizing: 'border-box' } as CSSProperties
export const TheBoard = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="lobby"><div style={box}><SpiritBoard code="K7QM2X" /></div></GameThemeProvider></Frame>
)
export const Compact = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="lobby"><div style={box}><SpiritBoard code="K7QM2X" compact /></div></GameThemeProvider></Frame>
)
