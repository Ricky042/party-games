import { DcNight, DcFrame, CardFace, Shout, dc } from 'party-games-ds'

// The night edition: wrap anything DC in <DcNight.Provider value> and it draws for Justice League Dark.
export const DayAndNight = () => (
  <div style={{ display: 'flex', width: 375 }}>
    <DcNight.Provider value={false}>
      <DcFrame style={{ height: 'auto',  flex: 1, padding: 12, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
        <Shout size={28}>BASE SET</Shout><CardFace card={dc.face('punch')} variant="mini" style={{ width: 70, height: 100 }} />
      </DcFrame>
    </DcNight.Provider>
    <DcNight.Provider value>
      <DcFrame on="ink" style={{ height: 'auto',  flex: 1, padding: 12, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
        <Shout size={28}>JLD</Shout><CardFace card={dc.face('punchJld')} variant="mini" style={{ width: 70, height: 100 }} />
      </DcFrame>
    </DcNight.Provider>
  </div>
)
