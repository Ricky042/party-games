import type { CSSProperties } from 'react'
import { LobbyLayout, SketchbookScene, SettingsStrip, GameThemeProvider, getGame, openSeatCount } from 'party-games-ds'

// Fake Artist's lobby, as FakeArtistLobbyScreen draws it (the card is 423 × 860 so the phone inside its margins is 375 × 812).
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const noop = () => {}
const seats = ['Priya', 'Sam', 'Dela', 'Marcus', 'Jo', 'Kit'].map((name, i) => ({ id: `p${i}`, name, you: i === 0 }))

export const HostsLobby = () => (
  <GameThemeProvider flavor={getGame('fakeArtist')}>
    <div style={phone}>
      <LobbyLayout code="K7QM2X" joined={seats.length} rangeText="4 to 10 players" isHost onExit={noop}
        scene={<SketchbookScene code="K7QM2X" rangeText="4 to 10 players" joined={seats.length} note="You’re the host." seats={seats} open={openSeatCount(seats.length, 4, 10)} />}
        strip={<SettingsStrip summary="Animals · Any word" onOpen={noop} />}
        start={{ label: 'Start game', onClick: noop }} />
    </div>
  </GameThemeProvider>
)
