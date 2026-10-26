import type { CSSProperties } from 'react'
import { SpyfallScreen } from 'party-games-ds'

// Spyfall's real play screen, in a round played through its rules (Sam is you and hosts). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties

export const YourLocation = () => <div style={phone}><SpyfallScreen situation="spyLocation" /></div>
export const YouAreTheSpy = () => <div style={phone}><SpyfallScreen situation="spySpy" /></div>
export const AVote = () => <div style={phone}><SpyfallScreen situation="spyVote" /></div>
export const TheRoundEnds = () => <div style={phone}><SpyfallScreen situation="spyResult" /></div>
