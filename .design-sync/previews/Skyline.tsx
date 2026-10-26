import { Skyline, duel, duelSkin, duelSkinVars } from 'party-games-ds'

// The two cities of a late Age III: yours in the foreground, theirs on the horizon.
const st = duel.situation('ageIII')
const city = (id: string) => st.players[id].city.map(c => duel.cards[c]).filter(Boolean)
const built = (id: string) => st.players[id].wonders.filter(w => w.builtWith).map(w => duel.wonders[w.wonderId]).filter(Boolean)
const sky = duelSkin.ages[3].sky

export const YourCity = () => (
  <div style={{ ...duelSkinVars, background: `linear-gradient(${sky[0]}, ${sky[2]})`, width: 375 }}>
    <Skyline cards={city(duel.you)} wonders={built(duel.you)} width={375} height={120} near age={3} />
  </div>
)
export const TheirCityOnTheHorizon = () => (
  <div style={{ ...duelSkinVars, background: `linear-gradient(${sky[0]}, ${sky[2]})`, width: 375 }}>
    <Skyline cards={city(duel.them)} wonders={built(duel.them)} width={375} height={70} age={3} />
  </div>
)
