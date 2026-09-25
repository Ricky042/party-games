import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { FA_CATEGORIES, randomWord } from '../data/fakeArtistWords'
import { startFAGame } from '../utils/faGameLogic'
import { ConfirmRoomExit } from '../components/shared'
import { LobbyLayout, TokenGrid, SelectRow, SettingNote, openSeatCount } from '../design/components'
import { C, T, chalkA } from '../design/tokens'

type GameHook = ReturnType<typeof useGame>

const MIN_PLAYERS = 4
const MAX_PLAYERS = 10

export function FakeArtistLobbyScreen({ game }: { game: GameHook }) {
  const { faGameState, faMyPlayer, faAmHost, updateRoom, leaveGame, closeRoom, roomCode } = game
  const [category, setCategory] = useState('Random')
  const [word, setWord]         = useState('Random')
  const [starting, setStarting] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [err, setErr]           = useState('')

  if (!faGameState) return null

  const count    = Object.keys(faGameState.players).length
  const canStart = faAmHost && count >= MIN_PLAYERS
  const seated   = faGameState.seatOrder.filter(id => faGameState.players[id])
  const host     = Object.values(faGameState.players).find(p => p.isHost)

  const categoryOptions = [{ value: 'Random', label: 'Any category' }, ...Object.keys(FA_CATEGORIES).map(c => ({ value: c, label: c }))]
  const wordOptions = category === 'Random'
    ? [{ value: 'Random', label: 'Any word' }]
    : [{ value: 'Random', label: 'Any word' }, ...FA_CATEGORIES[category].map(w => ({ value: w, label: w }))]

  // Points carry over between games in the same room.
  const hasPoints = Object.values(faGameState.players).some(p => (p.points ?? 0) > 0)
  const byPoints = [...seated].sort((a, b) => (faGameState.players[b]?.points ?? 0) - (faGameState.players[a]?.points ?? 0))

  async function handleStart() {
    if (!faGameState || !canStart) return
    setStarting(true)
    try {
      let cat = category, w = word
      if (cat === 'Random') {
        const rw = randomWord(); cat = rw.category; w = rw.word
      } else if (w === 'Random') {
        const words = FA_CATEGORIES[cat]
        w = words[Math.floor(Math.random() * words.length)]
      }
      await updateRoom(startFAGame(faGameState, cat, w))
    } catch (e) {
      setErr((e as Error).message)
    } finally { setStarting(false) }
  }

  async function handleLeave() { setConfirming(null); await leaveGame() }
  async function handleClose() { setConfirming(null); await closeRoom() }

  const settings = (
    <>
      {hasPoints && (
        <div style={{ padding: '6px 0' }}>
          <div style={{ ...T.label, color: C.chalk, marginBottom: 4 }}>Scores so far</div>
          {byPoints.map(id => {
            const p = faGameState.players[id]
            return (
              <div key={id} style={{ display: 'flex', alignItems: 'center', minHeight: 32, borderBottom: `1px solid ${chalkA(0.08)}` }}>
                <span style={{ ...T.small, color: C.chalk, flex: 1 }}>{p.name}{p.id === faMyPlayer?.id ? ' (you)' : ''}</span>
                <span style={{ ...T.tally, fontSize: 16, color: C.chalk }}>{p.points ?? 0}</span>
              </div>
            )
          })}
        </div>
      )}
      {faAmHost && (
        <>
          <SelectRow label="Category" value={category} options={categoryOptions} onChange={v => { setCategory(v); setWord('Random') }} />
          <SelectRow label="Word" value={word} options={wordOptions} onChange={setWord} disabled={category === 'Random'} />
          {category !== 'Random' && word !== 'Random' && (
            <SettingNote label={`Everyone but the Fake Artist will draw “${word}”`} detail={category} />
          )}
        </>
      )}
    </>
  )

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={count}
        rangeText={`${MIN_PLAYERS} to ${MAX_PLAYERS} players`}
        isHost={faAmHost}
        hostName={host?.name}
        onExit={() => setConfirming(faAmHost ? 'close' : 'leave')}
        seats={
          <TokenGrid
            seats={seated.map(id => ({ id, name: faGameState.players[id].name, you: id === faMyPlayer?.id }))}
            openSeats={openSeatCount(count, MIN_PLAYERS, MAX_PLAYERS)}
          />
        }
        settings={hasPoints || faAmHost ? settings : undefined}
        start={{
          label: starting ? 'Starting…' : count < MIN_PLAYERS ? `Need ${MIN_PLAYERS - count} more ${MIN_PLAYERS - count === 1 ? 'player' : 'players'}` : 'Start game',
          onClick: handleStart,
          disabled: !canStart || starting,
        }}
        error={err || null}
      />
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)} onConfirm={confirming === 'leave' ? handleLeave : handleClose} />
      )}
    </>
  )
}
