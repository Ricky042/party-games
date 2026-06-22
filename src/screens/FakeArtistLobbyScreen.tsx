import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { FA_CATEGORIES, randomWord } from '../data/fakeArtistWords'
import { startFAGame } from '../utils/faGameLogic'
import { HomeIndicator, BackNav, GoldCTA } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

const BG_FA = 'radial-gradient(ellipse 120% 60% at 50% -8%, #0d1428 0%, #060810 58%)'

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

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_FA }}>
      {/* Blue top glow */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(46,125,212,.12), transparent 70%)',
      }} />
      <div className="starfield absolute inset-0 pointer-events-none" />

      <BackNav
        label="A Fake Artist Goes to New York"
        right={`${count} player${count !== 1 ? 's' : ''}`}
        onBack={() => setConfirming('leave')}
        arrowColor="rgba(159,195,238,.8)"
        labelColor="#9fc3ee"
      />

      <div className="flex-1 flex flex-col overflow-y-auto z-10">
        {/* Room code */}
        <div className="text-center px-[18px] pt-2 pb-1 flex-shrink-0">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase' }}>
            Room Code
          </p>
          <div className="mt-1" style={{
            fontFamily: '"Courier New", Courier, monospace', fontWeight: 700, fontSize: 38, letterSpacing: 10,
            background: 'linear-gradient(180deg, #9fc3ee, #4a90d9 55%, #1a5ca8)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
          }}>
            {roomCode}
          </div>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.7)', marginTop: 2 }}>
            Share to invite players
          </p>
        </div>

        {/* Player list */}
        <div className="px-[18px] mt-3 flex-shrink-0">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
            Players ({count} / 10) {count < 4 && <span style={{ color: '#8878a8' }}>— need at least 4</span>}
          </p>
          {(() => {
            const hasPoints = Object.values(faGameState.players).some(p => (p.points ?? 0) > 0)
            const sorted = hasPoints
              ? [...faGameState.seatOrder].sort((a, b) => ((faGameState.players[b]?.points ?? 0) - (faGameState.players[a]?.points ?? 0)))
              : faGameState.seatOrder
            return (
              <div className="flex flex-col gap-2">
                {sorted.map((id, rank) => {
                  const p = faGameState.players[id]
                  if (!p) return null
                  return (
                    <div key={id} className="flex items-center gap-2 px-3 py-2 rounded-[20px]"
                         style={{ background: 'rgba(14,20,40,.6)', border: '1px solid rgba(46,125,212,.25)' }}>
                      {hasPoints && (
                        <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, color: rank === 0 ? '#e2c97e' : '#8878a8', minWidth: 18 }}>
                          {rank === 0 ? '👑' : `#${rank + 1}`}
                        </span>
                      )}
                      <div className="flex items-center justify-center flex-shrink-0"
                           style={{ width: 22, height: 22, borderRadius: '50%', background: p.color, fontFamily: '"Cinzel", Georgia, serif', fontSize: 10, color: 'white', fontWeight: 700 }}>
                        {p.name[0].toUpperCase()}
                      </div>
                      <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#e8d5b0', flex: 1 }}>{p.name}</span>
                      {p.isHost && <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#9fc3ee' }}>HOST</span>}
                      {p.id === faMyPlayer?.id && <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8' }}>(you)</span>}
                      {hasPoints && (
                        <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 13, color: (p.points ?? 0) > 0 ? '#9fc3ee' : 'rgba(136,120,168,.4)', minWidth: 28, textAlign: 'right' }}>
                          {p.points ?? 0}pt
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })()}
        </div>

        {/* Host word settings */}
        {faAmHost && (
          <div className="px-[18px] mt-4 flex flex-col gap-3">
            <div className="rounded-[16px] p-4 flex flex-col gap-4"
                 style={{ background: 'rgba(14,20,40,.6)', border: '1px solid rgba(46,125,212,.2)' }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#9fc3ee' }}>Word Settings</p>

              <div>
                <label style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 2, color: '#8878a8', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Category</label>
                <select
                  value={category}
                  onChange={e => { setCategory(e.target.value); setWord('Random') }}
                  className="w-full rounded-[14px] px-3 py-2 text-sm focus:outline-none"
                  style={{ background: 'rgba(28,18,56,.8)', border: '1px solid rgba(46,125,212,.3)', color: '#e8d5b0', colorScheme: 'dark' }}
                >
                  {categoryOptions.map(c => <option key={c} value={c}>{c === 'Random' ? '🎲 Random Category' : c}</option>)}
                </select>
              </div>

              <div>
                <label style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 2, color: '#8878a8', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Word</label>
                <select
                  value={word}
                  onChange={e => setWord(e.target.value)}
                  disabled={category === 'Random'}
                  className="w-full rounded-[14px] px-3 py-2 text-sm focus:outline-none disabled:opacity-40"
                  style={{ background: 'rgba(28,18,56,.8)', border: '1px solid rgba(46,125,212,.3)', color: '#e8d5b0', colorScheme: 'dark' }}
                >
                  {category === 'Random'
                    ? <option value="Random">🎲 Random Word (auto)</option>
                    : wordOptions.map(w => <option key={w} value={w}>{w === 'Random' ? '🎲 Random Word' : w}</option>)
                  }
                </select>
              </div>

              {category !== 'Random' && word !== 'Random' && (
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
                  Players will draw: <span style={{ color: '#9fc3ee', fontWeight: 700 }}>"{word}"</span>
                  <span style={{ color: 'rgba(136,120,168,.5)' }}> ({category})</span>
                </p>
              )}
            </div>

            {err && <p style={{ color: '#ef4444', fontFamily: 'Georgia, serif', fontSize: 13, textAlign: 'center' }}>{err}</p>}
          </div>
        )}

        {!faAmHost && (
          <p className="text-center mt-4" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
            Waiting for the host to start the game…
          </p>
        )}
      </div>

      {/* Start button */}
      <div className="px-[18px] pb-[10px] pt-3 flex flex-col gap-3 z-10 flex-shrink-0">
        {faAmHost && count < 4 && (
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', textAlign: 'center' }}>
            Need {4 - count} more player{4 - count !== 1 ? 's' : ''}…
          </p>
        )}
        {faAmHost && (
          <GoldCTA
            label={starting ? 'Assigning roles…' : `Start Game (${count} players)`}
            onClick={handleStart}
            disabled={!canStart || starting}
          />
        )}
        <button
          className="touch-manipulation py-1"
          style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}
          onClick={() => setConfirming(faAmHost ? 'close' : 'leave')}
        >
          {faAmHost ? '✕ Close Room' : '← Leave Room'}
        </button>
      </div>

      <HomeIndicator />

      {confirming && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6"
             onClick={() => setConfirming(null)}>
          <div className="w-full max-w-xs rounded-[22px] p-6 flex flex-col gap-4 text-center"
               style={{ background: '#0d1428', border: '1px solid rgba(46,125,212,.25)' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 15, color: '#e8d5b0' }}>
              {confirming === 'leave' ? 'Leave the room?' : 'Close the room for everyone?'}
            </p>
            <div className="flex gap-2">
              <button
                className="flex-1 py-3 rounded-[14px] touch-manipulation"
                style={{ border: '1px solid rgba(159,195,238,.4)', color: '#9fc3ee', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
                onClick={() => setConfirming(null)}
              >Cancel</button>
              <button
                className="flex-1 py-3 rounded-[14px] touch-manipulation"
                style={{ background: confirming === 'leave' ? 'rgba(46,125,212,.15)' : 'rgba(139,26,26,.4)', border: confirming === 'leave' ? '1px solid rgba(159,195,238,.4)' : '1px solid rgba(239,68,68,.4)', color: confirming === 'leave' ? '#9fc3ee' : '#f87171', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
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
