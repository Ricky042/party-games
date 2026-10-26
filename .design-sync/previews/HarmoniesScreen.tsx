import type { CSSProperties } from 'react'
import { HarmoniesScreen } from 'party-games-ds'

// Harmonies' real screens, each in a game played through the rules engine to that moment (Sam is you and hosts,
// Priya, and Dela a bot). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const Phone = ({ children }: { children: React.ReactNode }) => <div style={phone}>{children}</div>

export const Lobby = () => <Phone><HarmoniesScreen situation="lobby" /></Phone>
export const NaturesSpirits = () => <Phone><HarmoniesScreen situation="spirits" /></Phone>
export const TheFirstTurn = () => <Phone><HarmoniesScreen situation="firstTurn" /></Phone>
export const PlacingTokens = () => <Phone><HarmoniesScreen situation="placing" /></Phone>
export const AnimalCards = () => <Phone><HarmoniesScreen situation="animals" /></Phone>
export const WatchingPriya = () => <Phone><HarmoniesScreen situation="watching" /></Phone>
export const SideBTheIslands = () => <Phone><HarmoniesScreen situation="sideB" /></Phone>
export const TheLastRound = () => <Phone><HarmoniesScreen situation="lastRound" /></Phone>
export const TheCount = () => <Phone><HarmoniesScreen situation="ended" /></Phone>
