import { Caption, DcFrame, dc } from 'party-games-ds'

// A comic caption box: what an attack does to you, as the attack screen says it.
const manta = dc.face('blackManta')
export const AnAttack = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box' }}>
    <Caption>{manta.name}: {manta.text}</Caption>
  </DcFrame>
)
