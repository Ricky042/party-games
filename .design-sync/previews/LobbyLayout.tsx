import type { CSSProperties, ReactNode } from 'react'
import { LobbyLayout, TokenGrid, SettingsStrip, SketchbookScene, GameThemeProvider, getGame, openSeatCount } from 'party-games-ds'

// LobbyLayout is a fixed-height screen: hold it in a phone-sized box (the card is 423 × 860, so inside its margins it is 375 × 812).
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const Phone = ({ game, children }: { game: string; children: ReactNode }) => (
  <GameThemeProvider flavor={getGame(game)}><div style={phone}>{children}</div></GameThemeProvider>
)
const noop = () => {}
const seats = ['Priya', 'Sam', 'Dela', 'Marcus'].map((name, i) => ({ id: `p${i}`, name, you: i === 1 }))

export const PlainHost = () => (
  <Phone game="harmonies">
    <LobbyLayout code="K7QM2X" joined={seats.length} rangeText="1 to 6 players" isHost onExit={noop}
      seats={<TokenGrid seats={seats} openSeats={openSeatCount(seats.length, 1, 6)} />}
      strip={<SettingsStrip summary="Side A · rivers · Spirits off · Scores shown" onOpen={noop} extra={{ label: 'Rules', onClick: noop }} />}
      start={{ label: 'Start game', onClick: noop }} />
  </Phone>
)
export const WithItsObjectGuest = () => (
  <Phone game="fakeArtist">
    <LobbyLayout code="K7QM2X" joined={seats.length} rangeText="4 to 10 players" isHost={false} hostName="Priya" onExit={noop}
      scene={<SketchbookScene code="K7QM2X" rangeText="4 to 10 players" joined={seats.length} seats={seats} open={openSeatCount(seats.length, 4, 10)} />}
      strip={<SettingsStrip summary="Animals · Any word" />} />
  </Phone>
)
