import type { CSSProperties } from 'react'
import { LobbyLayout, BoardScene, BoardSide, TokenGrid, SettingsStrip, GameThemeProvider, getGame, openSeatCount, colors, type, chalkA } from 'party-games-ds'

// What On Earth's lobby, as WhatOnEarthLobbyScreen draws it (the card is 423 × 860 so the phone inside its margins is 375 × 812).
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const noop = () => {}
const names = ['Priya', 'Sam', 'Dela', 'Marcus', 'Jo', 'Kit']
// Teams: green is a circle flag, blue a square; each side in its team's deep colour
const DEEP = { A: '#173D25', B: '#172E55' }

export const FreeForAll = () => {
  const seats = names.map((name, i) => ({ id: `p${i}`, name, you: i === 0 }))
  return (
    <GameThemeProvider flavor={getGame('whatOnEarth')}>
      <div style={phone}>
        <LobbyLayout code="K7QM2X" joined={seats.length} rangeText="4 to 8+ players" isHost onExit={noop}
          scene={<BoardScene code="K7QM2X" rangeText="4 to 8+ players" joined={seats.length} note="You’re the host.">
            <TokenGrid seats={seats} openSeats={openSeatCount(seats.length, 4, 10)} padding="12px 0 0" />
          </BoardScene>}
          strip={<SettingsStrip summary="Free-for-all · Race to 20" onOpen={noop} />}
          start={{ label: 'Start game', onClick: noop }} />
      </div>
    </GameThemeProvider>
  )
}

export const Teams = () => {
  const side = (tid: 'A' | 'B') => {
    const ids = names.filter((_, i) => (i % 2 === 0) === (tid === 'A'))
    return (
      <BoardSide key={tid} label={tid === 'A' ? 'Green team' : 'Blue team'} color={tid === 'A' ? colors.teamGreen : colors.teamBlue} deep={DEEP[tid]} square={tid === 'B'}>
        {ids.length === 0
          ? <p style={{ ...type.small, color: chalkA(0.75), margin: '8px 8px 0' }}>No one yet</p>
          : <TokenGrid seats={ids.map(name => ({ id: name, name, you: name === 'Priya', team: tid === 'A' ? 'green' as const : 'blue' as const }))} columns={2} padding="8px 0 0" behind={DEEP[tid]} />}
      </BoardSide>
    )
  }
  return (
    <GameThemeProvider flavor={getGame('whatOnEarth')}>
      <div style={phone}>
        <LobbyLayout code="K7QM2X" joined={names.length} rangeText="4 to 8+ players" isHost onExit={noop}
          scene={<BoardScene code="K7QM2X" rangeText="4 to 8+ players" joined={names.length} note="You’re the host." teams>
            <div style={{ display: 'flex', gap: 10, padding: '10px 16px 0' }}>{side('A')}{side('B')}</div>
          </BoardScene>}
          strip={<SettingsStrip summary="Teams · Limited skips" onOpen={noop} />}
          start={{ label: 'Start game', onClick: noop }} />
      </div>
    </GameThemeProvider>
  )
}
