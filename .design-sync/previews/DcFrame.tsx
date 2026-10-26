import { DcFrame, DcNight, Shout, Caption, Pill, dc } from 'party-games-ds'

// The Newsstand's ground: newsprint by day, ink for Justice League Dark's night edition.
export const Newsprint = () => (
  <DcFrame style={{ width: 375, height: 200, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', justifyContent: 'center' }}>
    <Shout size={54}>YOUR TURN!</Shout>
    <Caption>{dc.face('blackManta').name}: {dc.face('blackManta').text}</Caption>
  </DcFrame>
)
export const NightEdition = () => (
  <DcNight.Provider value>
    <DcFrame on="ink" style={{ width: 375, height: 200, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', justifyContent: 'center' }}>
      <Shout size={44}>INCOMING!</Shout>
      <Pill onPress={() => {}}>← Hand 5</Pill>
    </DcFrame>
  </DcNight.Provider>
)
