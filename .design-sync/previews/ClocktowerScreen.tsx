import type { CSSProperties } from 'react'
import { ClocktowerScreen } from 'party-games-ds'

// Clocktower's real screens, each in a game played through the rules engine to that moment (Sam is you, and
// hosts). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const Phone = ({ children }: { children: React.ReactNode }) => <div style={phone}>{children}</div>

export const TheSeance = () => <Phone><ClocktowerScreen situation="lobby" /></Phone>
export const TheSeanceBadMoonRising = () => <Phone><ClocktowerScreen situation="lobbyBmr" /></Phone>
export const YourRole = () => <Phone><ClocktowerScreen situation="reveal" /></Phone>
export const TheEvilTeam = () => <Phone><ClocktowerScreen situation="evilTeam" /></Phone>
export const NightChoice = () => <Phone><ClocktowerScreen situation="nightChoice" /></Phone>
export const DawnInformation = () => <Phone><ClocktowerScreen situation="dawnInfo" /></Phone>
export const DayNomination = () => <Phone><ClocktowerScreen situation="day" /></Phone>
export const TheDemonChooses = () => <Phone><ClocktowerScreen situation="demonNight" /></Phone>
export const BadMoonRisingNight = () => <Phone><ClocktowerScreen situation="bmrNight" /></Phone>
export const BadMoonRisingDay = () => <Phone><ClocktowerScreen situation="bmrDay" /></Phone>
export const GoodWins = () => <Phone><ClocktowerScreen situation="endGood" /></Phone>
export const EvilWins = () => <Phone><ClocktowerScreen situation="endEvil" /></Phone>
