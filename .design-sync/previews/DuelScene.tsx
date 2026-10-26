import type { CSSProperties } from 'react'
import { DuelScene, DuelBackdrop, DuelBar, DuelMoment } from 'party-games-ds'

// The full-bleed scene every Duel screen sits in: the sky over the plain, the bar. The phone inside is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
export const AnAgeBegins = () => (
  <div style={phone}><DuelScene>
    <DuelBackdrop age={2} horizon={152} />
    <DuelBar age={2} code="K7QM2X" />
    <DuelMoment title="Age II" line="Priya starts." style={{ top: '36%' }} />
  </DuelScene></div>
)
