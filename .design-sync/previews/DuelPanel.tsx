import type { CSSProperties } from 'react'
import { DuelPanel, DuelButton, DuelScene, DuelBackdrop, duelSkin, duelType } from 'party-games-ds'

// The game's own bottom sheet over the scene, with the Menu's real content. The phone inside the card is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
export const Menu = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={1} horizon={152} />
    <DuelPanel title="Menu" onClose={() => {}}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <DuelButton label="How to play" />
        <p style={{ fontSize: duelType.small, lineHeight: '20px', margin: '6px 2px', color: duelSkin.plateInkSoft }}>Room K7QM2X. Leaving keeps your seat: open the app again and you’re back at the table.</p>
        <DuelButton label={<span style={{ color: duelSkin.danger }}>Leave the room</span>} />
      </div>
    </DuelPanel>
  </DuelScene></div>
)
