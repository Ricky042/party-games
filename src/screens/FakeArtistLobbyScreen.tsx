import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { FA_CATEGORIES, randomWord } from '../data/fakeArtistWords'
import { startFAGame } from '../utils/faGameLogic'
import { ConfirmRoomExit } from '../components/shared'
import {
  LobbyLayout, SelectRow, SettingNote, SettingsStrip, SecondaryButton, Sheet, SketchbookScene, openSeatCount,
} from '../design/components'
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
  const [sheet, setSheet]       = useState<'settings' | 'scores' | null>(null)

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

  // Round 8: the settings live in a sheet behind one strip (the host's), the scores behind their own button
  const scores = (
    <div style={{ paddingTop: 4 }}>
      {byPoints.map(id => {
        const p = faGameState.players[id]
        return (
          <div key={id} style={{ display: 'flex', alignItems: 'center', minHeight: 44, borderBottom: `1px solid ${chalkA(0.08)}` }}>
            <span style={{ ...T.body, color: C.chalk, flex: 1 }}>{p.name}{p.id === faMyPlayer?.id ? ' (you)' : ''}</span>
            <span style={{ ...T.tally, fontSize: 18, color: C.chalk }}>{p.points ?? 0}</span>
          </div>
        )
      })}
    </div>
  )
  const settingsBody = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 8 }}>
      <SelectRow label="Category" value={category} options={categoryOptions} onChange={v => { setCategory(v); setWord('Random') }} />
      <SelectRow label="Word" value={word} options={wordOptions} onChange={setWord} disabled={category === 'Random'} />
      {category !== 'Random' && word !== 'Random' && (
        <SettingNote label={`Everyone but the Fake Artist will draw “${word}”`} detail={category} />
      )}
    </div>
  )
  const summary = `${category === 'Random' ? 'Any category' : category} · ${word === 'Random' ? 'Any word' : word}`
  const scoresButton = { label: 'Scores', onClick: () => setSheet('scores') }
  const strip = faAmHost
    ? <SettingsStrip summary={summary} onOpen={() => setSheet('settings')} extra={hasPoints ? scoresButton : undefined} />
    : hasPoints ? <SecondaryButton compact icon="person" label="Scores so far" onClick={() => setSheet('scores')} /> : undefined
  const seatList = seated.map(id => ({ id, name: faGameState.players[id].name, you: id === faMyPlayer?.id, away: faGameState.players[id].connected === false }))
  const rangeText = `${MIN_PLAYERS} to ${MAX_PLAYERS} players`

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={count}
        rangeText={rangeText}
        isHost={faAmHost}
        hostName={host?.name}
        onExit={() => setConfirming(faAmHost ? 'close' : 'leave')}
        scene={
          <SketchbookScene code={roomCode} rangeText={rangeText} joined={count} note={faAmHost ? 'You’re the host.' : undefined}
            seats={seatList} open={openSeatCount(count, MIN_PLAYERS, MAX_PLAYERS)} />
        }
        strip={strip}
        start={{
          label: starting ? 'Starting…' : count < MIN_PLAYERS ? `Need ${MIN_PLAYERS - count} more ${MIN_PLAYERS - count === 1 ? 'player' : 'players'}` : 'Start game',
          onClick: handleStart,
          disabled: !canStart || starting,
        }}
        error={err || null}
      />
      {sheet === 'settings' && <Sheet title="Game settings" onClose={() => setSheet(null)}>{settingsBody}</Sheet>}
      {sheet === 'scores' && <Sheet title="Scores so far" onClose={() => setSheet(null)}>{scores}</Sheet>}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)} onConfirm={confirming === 'leave' ? handleLeave : handleClose} />
      )}
    </>
  )
}
