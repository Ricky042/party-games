import type { CSSProperties } from 'react'
import { DuelScreen } from 'party-games-ds'

// The real 7 Wonders Duel screens, each in a situation played through the rules engine (Sam is you, Priya the
// opponent). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const Phone = ({ children }: { children: React.ReactNode }) => <div style={phone}>{children}</div>

export const Lobby = () => <Phone><DuelScreen situation="lobby" /></Phone>
export const WonderDraft = () => <Phone><DuelScreen situation="draft" /></Phone>
export const AgeIBegins = () => <Phone><DuelScreen situation="ageI" /></Phone>
export const AgeIIMidAge = () => <Phone><DuelScreen situation="ageII" /></Phone>
export const AgeIIOpponentsTurn = () => <Phone><DuelScreen situation="ageII" seat="opponent" /></Phone>
export const AgeIIILate = () => <Phone><DuelScreen situation="ageIII" /></Phone>
export const APairOfSymbols = () => <Phone><DuelScreen situation="progress" /></Phone>
export const TheCount = () => <Phone><DuelScreen situation="endCivilian" /></Phone>
export const MilitaryVictory = () => <Phone><DuelScreen situation="endMilitary" /></Phone>
export const ScienceVictory = () => <Phone><DuelScreen situation="endScience" /></Phone>
