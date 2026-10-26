import type { CSSProperties } from 'react'
import { GameStory, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The end-of-game story: who was what, and what happened, from a real game.
const box = { position: 'relative', width: 375, height: 640, overflow: 'auto', transform: 'translateZ(0)', padding: 16, boxSizing: 'border-box' } as CSSProperties
export const GoodWon = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="resultGood">
    <div style={box}><GameStory gameState={clocktower.situation('endGood')} myPlayerId={clocktower.you} /></div>
  </GameThemeProvider></Frame>
)
