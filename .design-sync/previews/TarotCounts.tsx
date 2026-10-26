import type { CSSProperties } from 'react'
import { TarotCounts, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// How many of each character type a table of that size gets, as tarot cards (the séance shows a line of text
// instead until there are enough players).
const box = { position: 'relative', width: 375, height: 150, overflow: 'hidden', transform: 'translateZ(0)', padding: 16, boxSizing: 'border-box', display: 'flex', justifyContent: 'center' } as CSSProperties
const note = 'Roles are dealt once there are 5 to 15 players.'
export const SevenPlayers = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="lobby"><div style={box}><TarotCounts counts={clocktower.roleCounts(7)} pending={note} /></div></GameThemeProvider></Frame>
)
export const TwelvePlayers = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="lobby"><div style={box}><TarotCounts counts={clocktower.roleCounts(12)} pending={note} tight /></div></GameThemeProvider></Frame>
)
