// Heat's lobby: a PLACEHOLDER (plain text and buttons) so a room can be made and started while the real screens are
// built. The moves it calls are the real ones (utils/heat/heatLogic.ts). docs/games/heat.md
import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HeatBotLevel, HeatTrackId } from '../types/heat'
import { ConfirmRoomExit } from '../components/shared'
import { HEAT_TRACKS } from '../data/heat/tracks'
import { addBot, removeBot, setBotLevel, setTrack, startRace, HEAT_MAX_PLAYERS, HEAT_MIN_CARS } from '../utils/heat/heatLogic'
import { useGameTheme } from '../design/theme'
import { heatBox, heatButton, heatPage } from './heatPlaceholder'

type GameHook = ReturnType<typeof useGame>
const LEVELS: HeatBotLevel[] = ['easy', 'medium', 'hard']

export function HeatLobbyScreen({ game }: { game: GameHook }) {
  const st = game.heatGameState
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const { lamp } = useGameTheme()
  if (!st) return null
  const amHost = game.heatAmHost || game.isSoloMode
  const seats = st.seatOrder.filter(id => st.players[id]).map(id => st.players[id])
  const track = HEAT_TRACKS[st.settings.track]

  return (
    <div style={heatPage(lamp)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <strong>Heat: Pedal to the Metal</strong>
        <button style={heatButton(lamp, false)} onClick={() => setConfirming(game.heatAmHost ? 'close' : 'leave')}>{game.heatAmHost ? 'Close room' : 'Leave'}</button>
      </div>
      <div style={{ fontSize: 34, letterSpacing: '.2em', fontWeight: 700 }}>{st.roomCode}</div>

      <div style={heatBox}>
        <div>Track: <strong>{track.name}</strong> · {track.laps} laps of {track.spaces} spaces · {track.corners.length} corners</div>
        {amHost && (
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            {(Object.keys(HEAT_TRACKS) as HeatTrackId[]).map(id => (
              <button key={id} style={heatButton(lamp, st.settings.track === id)} onClick={() => { void game.heatMove(s => setTrack(s, id)) }}>{HEAT_TRACKS[id].name}</button>
            ))}
          </div>
        )}
      </div>

      <div style={{ ...heatBox, flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <div>Drivers ({seats.length} of {HEAT_MAX_PLAYERS})</div>
        {seats.map(p => (
          <div key={p.id} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
            <span style={{ flex: 1, minWidth: 90 }}>{p.name}{p.id === game.myPlayerId ? ' (you)' : ''}{p.isHost ? ' · host' : ''}{p.bot ? ' · bot' : ''}{p.connected === false && !p.bot ? ' · away' : ''}</span>
            {p.bot && amHost && LEVELS.map(l => (
              <button key={l} style={heatButton(lamp, p.bot === l)} onClick={() => { void game.heatMove(s => setBotLevel(s, p.id, l)) }}>{l}</button>
            ))}
            {p.bot && amHost && <button style={heatButton(lamp, false)} onClick={() => { void game.heatMove(s => removeBot(s, p.id)) }}>Remove</button>}
          </div>
        ))}
      </div>

      {amHost ? (
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ ...heatButton(lamp, false), flex: 1 }} disabled={seats.length >= HEAT_MAX_PLAYERS} onClick={() => { void game.heatMove(s => addBot(s, 'medium')) }}>Add a bot</button>
          <button style={{ ...heatButton(lamp, true), flex: 1 }} disabled={seats.length < HEAT_MIN_CARS} onClick={() => { void game.heatMove(s => startRace(s)) }}>
            {seats.length < HEAT_MIN_CARS ? 'Needs two cars' : 'Start the race'}
          </button>
        </div>
      ) : <div>Waiting for the host to start.</div>}

      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </div>
  )
}
