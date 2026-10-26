import { VpMark, DcFrame } from 'party-games-ds'

// The victory-point mark, at the sizes the cards and the count use.
export const Sizes = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 14, alignItems: 'center', justifyContent: 'center' }}>
    <VpMark size={14} /><VpMark size={18} /><VpMark size={24} /><VpMark size={32} />
  </DcFrame>
)
