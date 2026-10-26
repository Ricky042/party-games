import type { CSSProperties } from 'react'
import { LobbyLayout, PubScene, GameThemeProvider, getGame, openSeatCount } from 'party-games-ds'

// Skull's lobby, as SkullLobbyScreen draws it (the card is 423 × 860 so the phone inside its margins is 375 × 812).
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const noop = () => {}
const seats = ['Priya', 'Sam', 'Dela', 'Marcus'].map((name, i) => ({ id: `p${i}`, name, you: i === 0, away: i === 3 }))

export const HostsLobby = () => (
  <GameThemeProvider flavor={getGame('skull')}>
    <div style={phone}>
      <LobbyLayout code="K7QM2X" joined={seats.length} rangeText="2 to 6 players" isHost onExit={noop}
        scene={<PubScene code="K7QM2X" rangeText="2 to 6 players" joined={seats.length} note="You’re the host." seats={seats} open={openSeatCount(seats.length, 2, 6)} />}
        start={{ label: 'Start game', onClick: noop }} />
    </div>
  </GameThemeProvider>
)
