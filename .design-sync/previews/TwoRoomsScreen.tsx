import type { CSSProperties } from 'react'
import { TwoRoomsScreen } from 'party-games-ds'

// Two Rooms' real play screen, in a game played through its rules (Sam is you and hosts). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties

export const TheDeal = () => <div style={phone}><TwoRoomsScreen situation="trbPlaying" /></div>
export const RoundOne = () => <div style={phone}><TwoRoomsScreen situation="trbRound2" /></div>
