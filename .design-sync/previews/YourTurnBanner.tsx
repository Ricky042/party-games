import type { CSSProperties } from 'react'
import { YourTurnBanner, DcFrame } from 'party-games-ds'

// YOUR TURN! slams onto the screen, holds, and sinks. The card holds it mid-hold: the banner sinks out of sight
// 1.3 s in, so a still taken after that is empty. The slam is shown landed, the sink not yet begun.
const box = { position: 'relative', width: 375, height: 260, overflow: 'hidden', transform: 'translateZ(0)' } as CSSProperties
const hold = `
.ytb-hold .dc-sink { animation-delay: 0s !important; animation-play-state: paused !important; }
.ytb-hold .dc-slam { animation-delay: -2s !important; animation-play-state: paused !important; }
`
export const YourTurn = () => (
  <DcFrame style={box} className="ytb-hold">
    <style>{hold}</style>
    <YourTurnBanner />
  </DcFrame>
)
