import { CardFace, DcFrame, DcNight, dc } from 'party-games-ds'

// DC cards from the real card data (dc.face(id)): full to read, tiles as in the hand, minis as played; then Justice
// League Dark's in the night edition.
const Ground = ({ children, night }: { children: React.ReactNode; night?: boolean }) => (
  <DcNight.Provider value={!!night}>
    <DcFrame on={night ? 'ink' : 'newsprint'} style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start' }}>{children}</DcFrame>
  </DcNight.Provider>
)
// a tile sizes its type from its own box (a CSS size container), so it fills a sized cell, as in the hand's grid
const Tile = ({ id }: { id: string }) => <div style={{ width: 166, height: 118, display: 'flex' }}><CardFace card={dc.face(id)} variant="tile" style={{ flex: 1 }} /></div>

export const FullCards = () => (
  <Ground>
    <CardFace card={dc.face('superStrength')} variant="full" style={{ width: 160 }} />
    <CardFace card={dc.face('robin')} variant="full" style={{ width: 160 }} />
  </Ground>
)
export const ASuperVillain = () => <Ground><CardFace card={dc.face('blackManta')} variant="full" style={{ width: 200 }} /></Ground>
export const HandTiles = () => <Ground>{['punch', 'kick', 'superStrength', 'kidFlash', 'vulnerability', 'utilityBelt'].map(id => <Tile key={id} id={id} />)}</Ground>
export const PlayedMinis = () => (
  <Ground>{['punch', 'kick', 'superStrength', 'xRayVision', 'watchtower'].map(id => <CardFace key={id} card={dc.face(id)} variant="mini" style={{ width: 56, height: 80 }} />)}</Ground>
)
export const JusticeLeagueDarkFull = () => (
  <Ground night>
    <CardFace card={dc.face('zatannaZataraJld')} variant="full" style={{ width: 160 }} />
    <CardFace card={dc.face('mysticRitual')} variant="full" style={{ width: 160 }} />
  </Ground>
)
export const JusticeLeagueDarkTiles = () => <Ground night>{['punchJld', 'vulnerabilityJld', 'swampThingJld', 'incantation'].map(id => <Tile key={id} id={id} />)}</Ground>
