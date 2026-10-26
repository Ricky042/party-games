import { TypeMark, VpMark, DcFrame, dc } from 'party-games-ds'

// Each card type's mark, and the VP mark.
const types = ['hero', 'villain', 'superPower', 'equipment', 'location', 'starter', 'weakness'] as const
export const EveryType = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 14, alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' }}>
    {types.map(t => (
      <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: dc.font.body, fontWeight: 700, fontSize: 12 }}><TypeMark type={t} size={22} />{t}</span>
    ))}
    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: dc.font.body, fontWeight: 700, fontSize: 12 }}><VpMark size={22} />VP</span>
  </DcFrame>
)
