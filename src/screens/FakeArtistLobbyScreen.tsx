import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { FA_CATEGORIES, randomWord } from '../data/fakeArtistWords'
import { startFAGame } from '../utils/faGameLogic'

type GameHook = ReturnType<typeof useGame>

export function FakeArtistLobbyScreen({ game }: { game: GameHook }) {
  const { faGameState, faMyPlayer, faAmHost, updateRoom, leaveGame, closeRoom, roomCode } = game
  const [category, setCategory] = useState('Random')
  const [word, setWord]         = useState('Random')
  const [starting, setStarting] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [err, setErr]           = useState('')

  if (!faGameState) return null

  const count    = Object.keys(faGameState.players).length
  const canStart = faAmHost && count >= 4

  const categoryOptions = ['Random', ...Object.keys(FA_CATEGORIES)]
  const wordOptions     = category === 'Random' ? [] : ['Random', ...FA_CATEGORIES[category]]

  async function handleStart() {
    if (!faGameState || !canStart) return
    setStarting(true)
    try {
      let cat = category
      let w   = word
      if (cat === 'Random') {
        const rw = randomWord()
        cat = rw.category
        w   = rw.word
      } else if (w === 'Random') {
        const words = FA_CATEGORIES[cat]
        w = words[Math.floor(Math.random() * words.length)]
      }
      const updates = startFAGame(faGameState, cat, w)
      await updateRoom(updates)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setStarting(false)
    }
  }

  async function handleLeave() { setConfirming(null); await leaveGame() }
  async function handleClose() { setConfirming(null); await closeRoom() }

  return (
    <div className="screen items-center px-4 py-8 gap-6 animate-fade-in">
      <div className="stars" />

      {/* Room code */}
      <div className="text-center z-10">
        <div className="flex items-center justify-center gap-2 mb-1">
          <span className="text-xl">🎨</span>
          <p className="text-muted text-sm">Room Code</p>
        </div>
        <div className="text-gold font-gothic text-5xl font-bold tracking-widest"
             style={{ textShadow: '0 0 20px #c9a84c55' }}>
          {roomCode}
        </div>
        <p className="text-muted/60 text-xs mt-1">A Fake Artist Goes to New York</p>
      </div>

      {/* Player list */}
      <div className="w-full max-w-sm z-10">
        <p className="text-parchment/70 text-sm mb-3">
          Players ({count}) {count < 4 && <span className="text-muted text-xs">— need at least 4</span>}
        </p>
        <div className="flex flex-wrap gap-2">
          {faGameState.seatOrder.map(id => {
            const p = faGameState.players[id]
            if (!p) return null
            return (
              <div key={id} className="flex items-center gap-2 card py-2 px-3 flex-shrink-0">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0"
                  style={{ background: p.color }}
                >
                  {p.name[0].toUpperCase()}
                </div>
                <span className="text-parchment text-sm">{p.name}</span>
                {p.isHost && <span className="text-gold text-xs">Host</span>}
                {p.id === faMyPlayer?.id && <span className="text-muted text-xs">(you)</span>}
              </div>
            )
          })}
        </div>
      </div>

      {/* Host controls */}
      {faAmHost && (
        <div className="w-full max-w-sm z-10 flex flex-col gap-4">
          <div className="card flex flex-col gap-4">
            <p className="text-parchment/80 text-sm font-bold">Word Settings</p>

            <div>
              <label className="text-muted text-xs mb-1 block">Category</label>
              <select
                value={category}
                onChange={e => { setCategory(e.target.value); setWord('Random') }}
                className="w-full bg-gray-800 border border-gold/30 rounded-lg px-3 py-2 text-parchment text-sm focus:outline-none focus:border-gold/60"
                style={{ colorScheme: 'dark' }}
              >
                {categoryOptions.map(c => <option key={c} value={c}>{c === 'Random' ? '🎲 Random Category' : c}</option>)}
              </select>
            </div>

            <div>
              <label className="text-muted text-xs mb-1 block">Word</label>
              <select
                value={word}
                onChange={e => setWord(e.target.value)}
                disabled={category === 'Random'}
                className="w-full bg-gray-800 border border-gold/30 rounded-lg px-3 py-2 text-parchment text-sm focus:outline-none focus:border-gold/60 disabled:opacity-40"
                style={{ colorScheme: 'dark' }}
              >
                {category === 'Random'
                  ? <option value="Random">🎲 Random Word (auto)</option>
                  : wordOptions.map(w => <option key={w} value={w}>{w === 'Random' ? '🎲 Random Word' : w}</option>)
                }
              </select>
            </div>

            {category !== 'Random' && word !== 'Random' && (
              <p className="text-muted text-xs">
                Players will draw: <span className="text-gold font-bold">"{word}"</span>
                <span className="text-muted/60"> ({category})</span>
              </p>
            )}
          </div>

          {err && <p className="text-blood-light text-sm text-center">{err}</p>}

          <button
            className="btn-primary py-4 text-lg"
            onClick={handleStart}
            disabled={!canStart || starting}
          >
            {starting ? 'Assigning roles…' : `🎨 Start Game (${count} players)`}
          </button>
        </div>
      )}

      {!faAmHost && (
        <p className="text-muted text-sm z-10 text-center">
          Waiting for the host to start the game…
        </p>
      )}

      {/* Leave / Close */}
      <div className="w-full max-w-sm z-10 flex flex-col gap-2">
        {!faAmHost && (
          <button className="btn-secondary py-2 text-sm" onClick={() => setConfirming('leave')}>
            ← Leave Room
          </button>
        )}
        {faAmHost && (
          <button className="btn-danger py-2 text-sm" onClick={() => setConfirming('close')}>
            ✕ Close Room
          </button>
        )}
      </div>

      {/* Confirmation modal */}
      {confirming && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6"
             onClick={() => setConfirming(null)}>
          <div className="card w-full max-w-xs text-center flex flex-col gap-4"
               onClick={e => e.stopPropagation()}>
            <p className="text-parchment font-bold">
              {confirming === 'leave' ? 'Leave the room?' : 'Close the room for everyone?'}
            </p>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1 py-2 text-sm" onClick={() => setConfirming(null)}>Cancel</button>
              <button
                className={confirming === 'leave' ? 'btn-secondary flex-1 py-2 text-sm' : 'btn-danger flex-1 py-2 text-sm'}
                onClick={confirming === 'leave' ? handleLeave : handleClose}
              >
                {confirming === 'leave' ? 'Leave' : 'Close Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
