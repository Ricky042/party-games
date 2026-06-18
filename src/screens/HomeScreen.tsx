import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { storeName } from '../utils/roomCode'

type GameHook = ReturnType<typeof useGame>

export function HomeScreen({ game }: { game: GameHook }) {
  const [view, setView] = useState<'home' | 'create' | 'join' | 'solo'>('home')
  const [name, setName]       = useState('')
  const [code, setCode]       = useState('')
  const [soloCount, setSoloCount] = useState(5)
  const [busy, setBusy]       = useState(false)
  const [localErr, setLocalErr] = useState('')

  async function handleCreate() {
    if (!name.trim()) { setLocalErr('Enter your name'); return }
    setBusy(true)
    storeName(name.trim())
    try {
      await game.createGame(name.trim())
    } catch (e) {
      setLocalErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSolo() {
    setBusy(true)
    try {
      await game.createSoloGame(soloCount)
    } catch (e) {
      setLocalErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function handleJoin() {
    if (!name.trim()) { setLocalErr('Enter your name'); return }
    if (code.trim().length < 4) { setLocalErr('Enter the room code'); return }
    setBusy(true)
    storeName(name.trim())
    try {
      const ok = await game.joinGame(code.trim().toUpperCase(), name.trim())
      if (!ok) setLocalErr(game.error ?? 'Failed to join')
    } catch (e) {
      setLocalErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen items-center justify-center px-6 gap-8 animate-fade-in">
      <div className="stars" />

      <div className="text-center z-10">
        <div className="text-6xl mb-3">🕰️</div>
        <h1 className="text-gold font-gothic text-3xl font-bold tracking-widest mb-1"
            style={{ textShadow: '0 0 30px #c9a84c66' }}>
          Blood on the<br />Clocktower
        </h1>
        <p className="text-muted text-sm mt-2">Trouble Brewing · Fully Automated</p>
      </div>

      {view === 'home' && (
        <div className="flex flex-col gap-4 w-full max-w-xs z-10">
          <button className="btn-primary text-lg py-4" onClick={() => setView('create')}>
            ⚔️ Create Game
          </button>
          <button className="btn-secondary text-lg py-4" onClick={() => setView('join')}>
            🚪 Join Game
          </button>
          <button
            className="py-3 px-4 rounded-xl border border-dashed border-gold/30 text-gold/60 text-sm hover:border-gold/60 hover:text-gold/80 transition-colors"
            onClick={() => setView('solo')}
          >
            🧪 Solo Test Mode
          </button>
        </div>
      )}

      {(view === 'create' || view === 'join') && (
        <div className="flex flex-col gap-4 w-full max-w-xs z-10 animate-slide-up">
          <button className="text-muted text-sm self-start" onClick={() => { setView('home'); setLocalErr('') }}>
            ← Back
          </button>

          <div>
            <label className="text-parchment/70 text-sm block mb-1">Your Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter your name"
              maxLength={20}
              autoFocus
            />
          </div>

          {view === 'join' && (
            <div>
              <label className="text-parchment/70 text-sm block mb-1">Room Code</label>
              <input
                type="text"
                value={code}
                onChange={e => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. ABC123"
                maxLength={6}
              />
            </div>
          )}

          {localErr && <p className="text-blood-light text-sm">{localErr}</p>}

          <button
            className="btn-primary py-4 mt-2"
            onClick={view === 'create' ? handleCreate : handleJoin}
            disabled={busy}
          >
            {busy ? 'Connecting…' : view === 'create' ? 'Create Game' : 'Join Game'}
          </button>
        </div>
      )}

      {view === 'solo' && (
        <div className="flex flex-col gap-4 w-full max-w-xs z-10 animate-slide-up">
          <button className="text-muted text-sm self-start" onClick={() => { setView('home'); setLocalErr('') }}>
            ← Back
          </button>
          <div className="text-center">
            <p className="text-gold font-gothic text-lg">Solo Test Mode</p>
            <p className="text-muted text-xs mt-1">Play as all players from one tab</p>
          </div>
          <div>
            <label className="text-parchment/70 text-sm block mb-2">Number of players: <span className="text-gold font-bold">{soloCount}</span></label>
            <input
              type="range"
              min={5} max={15} step={1}
              value={soloCount}
              onChange={e => setSoloCount(Number(e.target.value))}
              className="w-full accent-yellow-500"
            />
            <div className="flex justify-between text-muted text-xs mt-1">
              <span>5</span><span>10</span><span>15</span>
            </div>
          </div>
          <div className="card text-xs text-muted/70 leading-relaxed">
            Creates a local game with {soloCount} fake players. Use the switcher bar at the top to act as each player in turn.
          </div>
          {localErr && <p className="text-blood-light text-sm">{localErr}</p>}
          <button className="btn-primary py-4" onClick={handleSolo} disabled={busy}>
            {busy ? 'Setting up…' : `🧪 Start with ${soloCount} players`}
          </button>
        </div>
      )}

      <p className="text-muted/50 text-xs z-10">5–15 players · Trouble Brewing</p>
    </div>
  )
}
