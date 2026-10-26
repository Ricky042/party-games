import type { CSSProperties } from 'react'
import { LobbyLayout, DoorsScene, TokenGrid, SecondaryButton, GameThemeProvider, getGame, openSeatCount } from 'party-games-ds'

// Two Rooms' lobby, as TwoRoomsLobbyScreen draws it (the card is 423 × 860 so the phone inside its margins is 375 × 812).
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const noop = () => {}
const seats = ['Priya', 'Sam', 'Dela', 'Marcus', 'Jo', 'Kit', 'Noor', 'Theo'].map((name, i) => ({ id: `p${i}`, name, you: i === 0 }))

export const HostsLobby = () => (
  <GameThemeProvider flavor={getGame('twoRooms')}>
    <div style={phone}>
      <LobbyLayout code="K7QM2X" joined={seats.length} rangeText="6 or more players" isHost onExit={noop}
        scene={
          <DoorsScene code="K7QM2X" rangeText="6 or more players" joined={seats.length} note="You’re the host.">
            <TokenGrid seats={seats} openSeats={openSeatCount(seats.length, 6, 30)} padding="10px 8px 0" />
          </DoorsScene>
        }
        strip={<SecondaryButton compact icon="book" label="How to play" />}
        start={{ label: 'Start game', onClick: noop }} />
    </div>
  </GameThemeProvider>
)
