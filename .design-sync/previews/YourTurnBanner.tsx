import type { CSSProperties } from 'react'
import { YourTurnBanner, DcFrame } from 'party-games-ds'

// YOUR TURN! slams onto the screen, holds, and sinks.
const box = { position: 'relative', width: 375, height: 260, overflow: 'hidden', transform: 'translateZ(0)' } as CSSProperties
export const YourTurn = () => <DcFrame style={box}><YourTurnBanner /></DcFrame>
