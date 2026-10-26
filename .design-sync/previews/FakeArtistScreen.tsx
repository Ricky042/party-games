import type { CSSProperties } from 'react'
import { FakeArtistScreen } from 'party-games-ds'

// Fake Artist's real play screens, in a game played through its rules (Sam is you and hosts; the word is Penguin). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties

export const YourWord = () => <div style={phone}><FakeArtistScreen situation="faWord" /></div>
export const TheFakeArtist = () => <div style={phone}><FakeArtistScreen situation="faFake" /></div>
export const Drawing = () => <div style={phone}><FakeArtistScreen situation="faDrawing" /></div>
export const TheGuess = () => <div style={phone}><FakeArtistScreen situation="faGuess" /></div>
export const TheVote = () => <div style={phone}><FakeArtistScreen situation="faVote" /></div>
