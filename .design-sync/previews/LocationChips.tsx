import { LocationChips, DcFrame, DcNight, dc } from 'party-games-ds'

// Your Locations in play, as chips; in Justice League Dark, a Location borrowed for the turn.
export const BaseSet = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 12, boxSizing: 'border-box' }}><LocationChips locations={[dc.face('watchtower')]} onOpen={() => {}} /></DcFrame>
)
export const Borrowed = () => (
  <DcNight.Provider value>
    <DcFrame on="ink" style={{ height: 'auto',  width: 375, padding: 12, boxSizing: 'border-box' }}>
      <LocationChips locations={[dc.face('houseOfMystery')]} label={['IN FRONT', 'OF YOU']} borrowed={[{ card: dc.face('oblivionBar'), note: "Sam's · till end of turn" }]} onOpen={() => {}} />
    </DcFrame>
  </DcNight.Provider>
)
