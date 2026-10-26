import type { CSSProperties } from 'react'
import { SkullScreen } from 'party-games-ds'

// Skull's real game screen, at the start of a round (Sam is you and hosts). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties

export const Placing = () => <div style={phone}><SkullScreen situation="skullPlacing" /></div>
