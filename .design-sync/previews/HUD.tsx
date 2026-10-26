import type { CSSProperties } from 'react'
import { HUD, GameThemeProvider, getGame } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The bottom bar of a Clocktower play screen: My card, All roles, the log, Rules, Settings.
const box = { position: 'relative', width: 375, height: 120, overflow: 'hidden', transform: 'translateZ(0)', display: 'flex', alignItems: 'flex-end' } as CSSProperties
export const ByDay = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="day">
    <div style={box}><div style={{ width: '100%' }}><HUD active={null} onSelect={() => {}} items={['myCard', 'allRoles', 'gameLog', 'rules', 'settings']} /></div></div>
  </GameThemeProvider></Frame>
)
export const AtNightRolesOpen = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="night" lightsDown>
    <div style={box}><div style={{ width: '100%' }}><HUD active="allRoles" onSelect={() => {}} items={['myCard', 'allRoles', 'gameLog', 'rules', 'settings']} /></div></div>
  </GameThemeProvider></Frame>
)
