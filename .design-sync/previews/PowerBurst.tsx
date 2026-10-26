import { PowerBurst, DcFrame } from 'party-games-ds'

// The Power you have this turn, in its comic burst.
export const Values = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 16, alignItems: 'center', justifyContent: 'center' }}>
    <PowerBurst value={0} size={80} /><PowerBurst value={8} size={98} /><PowerBurst value={14} size={80} noTag />
  </DcFrame>
)
