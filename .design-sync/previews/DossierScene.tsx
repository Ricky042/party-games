import type { CSSProperties } from 'react'
import { LobbyLayout, DossierScene, SettingsStrip, GameThemeProvider, getGame, openSeatCount } from 'party-games-ds'

// Spyfall's lobby, as SpyfallLobbyScreen draws it (the card is 423 × 860 so the phone inside its margins is 375 × 812).
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const noop = () => {}
const seats = ['Priya', 'Sam', 'Dela', 'Marcus', 'Jo'].map((name, i) => ({ id: `p${i}`, name, you: i === 2 }))

export const GuestsLobby = () => (
  <GameThemeProvider flavor={getGame('spyfall')}>
    <div style={phone}>
      <LobbyLayout code="K7QM2X" joined={seats.length} rangeText="3 to 10 players" isHost={false} hostName="Priya" onExit={noop}
        scene={<DossierScene code="K7QM2X" rangeText="3 to 10 players" joined={seats.length} seats={seats} open={openSeatCount(seats.length, 3, 10)} />}
        strip={<SettingsStrip summary="Built-in · 8 min" />} />
    </div>
  </GameThemeProvider>
)
