import type { CSSProperties } from 'react'
import { DcScreen } from 'party-games-ds'

// The DC Deck-Building Game's real screens, in the motion lab's situations as built (base set, then Justice League
// Dark's night edition). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const Phone = ({ id }: { id: string }) => <div style={phone}><DcScreen situation={id} /></div>

export const Lobby = () => <Phone id="lobby" />
export const YourHand = () => <Phone id="play" />
export const PowerRolling = () => <Phone id="play-three" />
export const TheRack = () => <Phone id="buy" />
export const WatchingATurn = () => <Phone id="watch-play" />
export const AttackedBlockIt = () => <Phone id="attack-block" />
export const AttackedNoDefense = () => <Phone id="attack-take" />
export const ASuperVillainRevealed = () => <Phone id="reveal" />
export const DestroyACard = () => <Phone id="destroy" />
export const TheEnd = () => <Phone id="the-end" />
export const JldLobby = () => <Phone id="lobbyJld" />
export const JldTheRitualCircle = () => <Phone id="jld-circle" />
export const JldTransform = () => <Phone id="jld-transform" />
export const JldTheRack = () => <Phone id="jld-buy-grid" />
export const JldWatchingTheRibbon = () => <Phone id="jld-watch-ribbon" />
export const JldTheFinalCount = () => <Phone id="jld-final-count" />
