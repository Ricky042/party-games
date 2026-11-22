// Tend's lobby: the host's room, the ledger look in components/tend/Lobby.tsx.
import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { TendLobby } from '../components/tend/Lobby'
import { lobbySeen, tendCue, tendReady } from '../components/tend/sound'
import { setTendAdvanced, startTend, TEND_MAX_PLAYERS, TEND_MIN_PLAYERS } from '../utils/tend/tendLogic'

type GameHook = ReturnType<typeof useGame>

export function TendLobbyScreen({ game }: { game: GameHook }) {
  const st = game.tendGameState
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const room = st?.roomCode
  const seatKey = st ? st.seatOrder.filter(id => st.players[id]).join(',') : null
  const seen = useRef<Set<string> | null>(null)
  useEffect(() => { if (room) lobbySeen.add(room) }, [room])
  // another seat appearing or going: compared with the seats at the first real value, so a reload is silent
  useEffect(() => {
    if (seatKey === null) return
    const now = new Set(seatKey ? seatKey.split(',') : [])
    const was = seen.current
    seen.current = now
    if (!was || !tendReady()) return
    try {
      if ([...now].some(id => !was.has(id))) tendCue('join')
      else if ([...was].some(id => !now.has(id))) tendCue('leave')
    } catch { /* sound is never worth a broken screen */ }
  }, [seatKey])
  if (!st) return null
  const amHost = game.tendAmHost
  const seats = st.seatOrder.filter(id => st.players[id]).map(id => {
    const p = st.players[id]
    return { id, name: p.name, isHost: p.isHost, away: p.connected === false }
  })

  async function start() {
    if (starting) return
    setStarting(true); setError(null)
    try {
      const ok = await game.tendMove(s => startTend(s))
      if (!ok) { tendCue('nope'); setError(`Tend seats ${TEND_MIN_PLAYERS} to ${TEND_MAX_PLAYERS} players.`) }
    } catch { tendCue('nope'); setError('Couldn’t start the game. Check your connection and try again.') } finally { setStarting(false) }
  }

  return (
    <>
      <TendLobby roomCode={st.roomCode} seats={seats} maxSeats={TEND_MAX_PLAYERS} minSeats={TEND_MIN_PLAYERS} meId={game.myPlayerId} amHost={amHost}
        advanced={st.settings.advanced} starting={starting} error={error}
        onLeave={() => setConfirming(amHost ? 'close' : 'leave')}
        onAdvanced={on => { void game.tendMove(s => setTendAdvanced(s, on)) }}
        onStart={start} />
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </>
  )
}
