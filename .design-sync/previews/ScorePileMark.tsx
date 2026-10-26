import { ScorePileMark, DcFrame, DcNight } from 'party-games-ds'

// Justice League Dark's score pile mark, at the sizes the medal and the count use.
export const Sizes = () => (
  <DcNight.Provider value>
    <DcFrame on="ink" style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 16, alignItems: 'center', justifyContent: 'center' }}>
      <ScorePileMark size={18} /><ScorePileMark size={24} /><ScorePileMark size={32} />
    </DcFrame>
  </DcNight.Provider>
)
