import { Pill, DcFrame } from 'party-games-ds'

// A small pill button (drawn ~30 high, a 44 hit area), with the game's own labels.
export const OnTheRack = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
    <Pill onPress={() => {}}>← Hand 5</Pill>
    <Pill onPress={() => {}}>← Look at the table</Pill>
    <Pill dark onPress={() => {}}>← Back</Pill>
  </DcFrame>
)
