import type { CSSProperties } from 'react'
import { StarterPanel, DuelScene, DuelBackdrop } from 'party-games-ds'

// Who starts the next Age: chosen by the player behind at the front (or who took the last card).
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
export const BehindAtTheFront = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={1} horizon={152} />
    <StarterPanel age={2} theirName="Priya" reason="You’re behind at the front, so you choose who starts the next Age." onYou={() => {}} onThem={() => {}} />
  </DuelScene></div>
)
export const LevelFront = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={2} horizon={152} />
    <StarterPanel age={3} theirName="Priya" reason="The front is level and you took the last card, so you choose." onYou={() => {}} onThem={() => {}} />
  </DuelScene></div>
)
