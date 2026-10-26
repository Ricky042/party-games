import { UnavoidableMark, DcFrame, DcNight } from 'party-games-ds'

// Justice League Dark's Unavoidable mark: a Super-Villain whose attack can't be defended against.
export const Sizes = () => (
  <DcNight.Provider value>
    <DcFrame on="ink" style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 16, alignItems: 'center', justifyContent: 'center' }}>
      <UnavoidableMark size={18} /><UnavoidableMark size={24} /><UnavoidableMark size={32} />
    </DcFrame>
  </DcNight.Provider>
)
