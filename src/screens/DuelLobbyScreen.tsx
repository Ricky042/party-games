import { useEffect, useRef, useState } from 'react'
import { cue as playCue } from '../audio/useSound'
import { lobbySeen } from '../components/duel/useDuelSfx'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { RulesPanel } from '../components/duel/Views'
import { NileLobby } from '../components/duel/nile/screens'
import { ListedChip } from '../components/openRooms/Listing'
import { buildDuelBot, duelPatch, shortName, startDuel } from '../utils/duelLogic'
import { DUEL_BOT_NAMES } from '../utils/duelBot'

type GameHook = ReturnType<typeof useGame>

/**
 * 7 Wonders Duel's lobby (HANDOFF_SEVENWONDERS.md §4 L1–L4, §9 step 4): two cities on one horizon, the room code in
 * the dawn sky. The host starts the draft once the other player has joined.
 */
export function DuelLobbyScreen({ game }: { game: GameHook }) {
  const { duelGameState: gs, duelAmHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const [rules, setRules] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | undefined>()
  // sound: a player joining or stepping away (compared with the render before, so what is already here on opening is silent), and an error as it appears
  const roomCode = gs?.roomCode
  useEffect(() => { if (roomCode) lobbySeen.add(roomCode) }, [roomCode])
  const roster = gs ? gs.seatOrder.filter(id => gs.players[id]).map(id => `${id}:${gs.players[id].connected === false ? 0 : 1}`) : []
  const rosterRef = useRef(roster.join())
  useEffect(() => {
    const was = new Map(rosterRef.current.split(',').filter(Boolean).map(s => s.split(':') as [string, string]))
    const now = new Map(roster.map(s => s.split(':') as [string, string]))
    rosterRef.current = roster.join()
    let joined = false, left = false
    now.forEach((on, id) => { if (!was.has(id) || (was.get(id) === '0' && on === '1')) joined = true })
    was.forEach((on, id) => { if (!now.has(id) || (on === '1' && now.get(id) === '0')) left = true })
    if (joined) playCue('duel', 'join')
    else if (left) playCue('duel', 'leave')
  }, [roster.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (error) playCue('duel', 'error') }, [error])
  if (!gs) return null
  const seats = gs.seatOrder.filter(id => gs.players[id])
  const host = gs.players[gs.hostId] ?? gs.players[seats[0]]
  const guest = seats.map(id => gs.players[id]).find(p => p.id !== host?.id)
  const other = myPlayerId === host?.id ? guest : host

  async function start() {
    if (!gs) return
    const next = startDuel(gs, Math.random)
    if (!next) { setError('Both players need to be here to start.'); return }
    setError(undefined)
    try { await updateRoomPaths(duelPatch(gs, next)) } catch { setError('Couldn’t start the game. Check your connection and try again.') }
  }

  /** The host seats a bot in the empty seat (it never has a connection of its own: nothing writes its `connected`). */
  async function addBot() {
    if (!gs || guest) return
    const used = new Set(Object.values(gs.players).map(p => p.name))
    const name = DUEL_BOT_NAMES.find(n => !used.has(n)) ?? 'Bot'
    const id = `bot${Date.now().toString(36)}`
    setError(undefined)
    try { await updateRoomPaths({ [`players/${id}`]: buildDuelBot(id, name), seatOrder: [...seats, id] }) } catch { setError('Couldn’t add the bot. Check your connection and try again.') }
  }
  async function removeBot() {
    if (!gs || !guest?.bot) return
    try { await updateRoomPaths({ [`players/${guest.id}`]: null, seatOrder: seats.filter(id => id !== guest.id) }) } catch { setError('Couldn’t remove the bot.') }
  }

  return (
    <>
      <NileLobby
        code={gs.roomCode} host={shortName(host?.name ?? '')} guest={guest && shortName(guest.name)} isHost={duelAmHost}
        away={other?.connected === false} error={error}
        extra={<div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0 0' }}><ListedChip skin={{ font: 'system-ui, sans-serif', surface: 'rgba(36,16,46,.74)', under: '#2a1636', ink: '#fbeed8' }} /></div>}
        guestBot={!!guest?.bot} onAddBot={addBot} onRemoveBot={removeBot}
        onStart={start} onRules={() => setRules(true)} onLeave={() => setConfirming(duelAmHost ? 'close' : 'leave')}
      />
      {rules && <RulesPanel onClose={() => setRules(false)} />}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
