import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { submitFAGuess, skipToFAVoting, submitFAVote } from '../utils/faGameLogic'
import type { FAGameState } from '../types/fakeArtist'

type GameHook = ReturnType<typeof useGame>

function DrawingDisplay({ faGameState, maxWidth = 'max-w-xs' }: { faGameState: FAGameState; maxWidth?: string }) {
  const strokes = Object.values(faGameState.strokes).sort((a, b) => a.stepIndex - b.stepIndex)
  return (
    <svg
      viewBox="0 0 400 400"
      className={`w-full ${maxWidth} aspect-square bg-white rounded-2xl mx-auto shadow-lg`}
    >
      {strokes.map(s => (
        <path
          key={s.stepIndex}
          d={s.path || 'M 0 0'}
          stroke={s.color}
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  )
}

function ColorLegend({ faGameState }: { faGameState: FAGameState }) {
  const { drawOrder, players } = faGameState
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 w-full max-w-xs justify-center">
      {drawOrder.map((id, i) => {
        const p = players[id]
        if (!p) return null
        return (
          <div key={id} className="flex items-center gap-1.5 text-xs">
            <span className="text-muted/40">#{i + 1}</span>
            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: p.color }} />
            <span className="text-parchment">{p.name}</span>
          </div>
        )
      })}
    </div>
  )
}

export function FakeArtistRevealScreen({ game }: { game: GameHook }) {
  const { faGameState, faMyPlayer, faAmHost, updateRoom, closeRoom } = game

  // ── ALL HOOKS UNCONDITIONALLY AT THE TOP ─────────────────────────────────────
  const [guess, setGuess]           = useState('')
  const [timeLeft, setTimeLeft]     = useState<number | null>(null)
  const [myVoteSent, setMyVoteSent] = useState(false)
  const faGameRef   = useRef(faGameState)
  const faAmHostRef = useRef(faAmHost)

  // Derive values safely — optional-chain so they work even when faGameState is null
  const phase            = faGameState?.phase ?? 'lobby'
  const fakeArtistId     = faGameState?.fakeArtistId ?? ''
  const players          = faGameState?.players ?? {}
  const guessTimerEndsAt = faGameState?.guessTimerEndsAt ?? null
  const votes            = faGameState?.votes ?? {}
  const isFakeArtist     = faMyPlayer?.id === fakeArtistId
  const myVote           = faMyPlayer ? votes[faMyPlayer.id] : null

  // Keep refs in sync
  useEffect(() => { faGameRef.current = faGameState })
  useEffect(() => { faAmHostRef.current = faAmHost })

  // Sync local vote-sent flag from Firebase (e.g. after page refresh)
  useEffect(() => {
    if (myVote) setMyVoteSent(true)
  }, [myVote])

  // Guess-phase countdown — host auto-skips to voting on expiry
  useEffect(() => {
    if (phase !== 'reveal' || !guessTimerEndsAt) { setTimeLeft(null); return }
    let skipped = false
    const tick = () => {
      const left = Math.max(0, Math.ceil((guessTimerEndsAt - Date.now()) / 1000))
      setTimeLeft(left)
      if (left === 0 && faAmHostRef.current && !skipped) {
        skipped = true
        const gs = faGameRef.current
        if (gs) updateRoom(skipToFAVoting(gs)).catch(() => {})
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, guessTimerEndsAt])

  // ── CONDITIONAL RETURNS AFTER ALL HOOKS ─────────────────────────────────────
  if (!faGameState) return null

  const fakeArtistPlayer = players[fakeArtistId]
  const voteCount        = Object.keys(votes).length
  const totalPlayers     = Object.keys(players).length

  async function handleGuess() {
    if (!guess.trim() || !faGameState) return
    await updateRoom(submitFAGuess(faGameState, guess.trim()))
  }

  async function handleVote(suspectId: string) {
    if (!faMyPlayer || !faGameState || myVoteSent) return
    setMyVoteSent(true)
    await updateRoom(submitFAVote(faGameState, faMyPlayer.id, suspectId))
  }

  // ── Ended ─────────────────────────────────────────────────────────────────
  if (phase === 'ended') {
    return (
      <div className="screen items-center px-4 py-8 gap-5 animate-fade-in overflow-y-auto">
        <div className="stars" />

        <div className="text-center z-10">
          <div className="text-5xl mb-3">
            {faGameState.winner === 'fakeArtist' ? '🎨' : '🎉'}
          </div>
          <p className="text-gold font-gothic text-xl font-bold leading-snug text-center px-2">
            {faGameState.winReason}
          </p>
        </div>

        <div className="card w-full max-w-xs z-10 flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0"
              style={{ background: fakeArtistPlayer?.color ?? '#888' }}
            >
              {fakeArtistPlayer?.name[0]?.toUpperCase()}
            </div>
            <div>
              <p className="text-parchment font-bold text-sm">
                {fakeArtistPlayer?.name} was the Fake Artist 🎭
              </p>
              <p className="text-muted text-xs mt-0.5">
                The word was: <span className="text-gold font-bold">{faGameState.word}</span>
                <span className="text-muted/60 ml-1">({faGameState.category})</span>
              </p>
            </div>
          </div>
          {faGameState.fakeArtistGuess && (
            <p className="text-muted text-xs border-t border-gold/10 pt-2 mt-1">
              Their guess: "<span className="text-parchment">{faGameState.fakeArtistGuess}</span>"
              {' '}
              {faGameState.fakeArtistGuess.trim().toLowerCase() === faGameState.word.trim().toLowerCase()
                ? <span className="text-green-400">✓ Correct!</span>
                : <span className="text-red-400">✗ Wrong</span>}
            </p>
          )}
        </div>

        <DrawingDisplay faGameState={faGameState} />
        <ColorLegend faGameState={faGameState} />

        {faAmHost ? (
          <button className="btn-danger py-3 px-8 z-10" onClick={closeRoom}>
            End Game
          </button>
        ) : (
          <p className="text-muted/60 text-xs z-10">Waiting for host to end the game…</p>
        )}
      </div>
    )
  }

  // ── Voting ─────────────────────────────────────────────────────────────────
  if (phase === 'voting') {
    return (
      <div className="screen items-center px-4 py-6 gap-5 animate-fade-in">
        <div className="stars" />

        <div className="text-center z-10">
          <p className="text-gold font-gothic text-2xl font-bold">Who is the Fake Artist?</p>
          <p className="text-muted text-sm mt-1">{voteCount} / {totalPlayers} voted</p>
        </div>

        <DrawingDisplay faGameState={faGameState} maxWidth="max-w-[220px]" />

        <div className="w-full max-w-sm z-10 flex flex-col gap-2">
          {Object.values(players).map(p => {
            const isMyChoice = myVote === p.id
            const hasVoted   = p.id in votes
            const locked     = myVoteSent
            return (
              <button
                key={p.id}
                className={`card flex items-center gap-3 text-left transition-all
                  ${isMyChoice ? 'border-red-400/80 bg-red-950/30' : 'hover:border-gold/50'}
                  ${locked && !isMyChoice ? 'opacity-50' : ''}
                  ${!locked ? 'active:scale-95' : ''}
                `}
                onClick={() => !locked && handleVote(p.id)}
                disabled={locked}
              >
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0"
                  style={{ background: p.color }}
                >
                  {p.name[0].toUpperCase()}
                </div>
                <span className="text-parchment flex-1">{p.name}</span>
                {p.id === faMyPlayer?.id && <span className="text-muted/60 text-xs">(you)</span>}
                {hasVoted && !isMyChoice && <span className="text-muted text-xs">voted</span>}
                {isMyChoice && <span className="text-red-400 text-xs font-bold">your vote</span>}
              </button>
            )
          })}
        </div>

        {myVoteSent && (
          <p className="text-muted text-sm z-10 text-center">
            Vote cast! Waiting for others…
          </p>
        )}
      </div>
    )
  }

  // ── Reveal (fake artist guesses) ───────────────────────────────────────────
  return (
    <div className="screen items-center px-4 py-6 gap-5 animate-fade-in">
      <div className="stars" />

      <div className="flex justify-between items-start w-full max-w-sm z-10">
        <div>
          <p className="text-gold font-gothic text-xl font-bold">The Drawing is Done!</p>
          <p className="text-muted text-sm mt-0.5">Category: {faGameState.category}</p>
        </div>
        {timeLeft !== null && (
          <div className={`text-3xl font-bold font-gothic flex-shrink-0 ${timeLeft <= 10 ? 'text-red-400 animate-pulse' : 'text-gold'}`}>
            {timeLeft}s
          </div>
        )}
      </div>

      <DrawingDisplay faGameState={faGameState} />
      <ColorLegend faGameState={faGameState} />

      {isFakeArtist ? (
        <div className="w-full max-w-sm z-10 flex flex-col gap-3">
          <div className="card border-red-500/40">
            <p className="text-red-400 font-bold text-sm mb-3">
              You are the Fake Artist — guess the word to win!
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={guess}
                onChange={e => setGuess(e.target.value)}
                placeholder="What was being drawn?"
                onKeyDown={e => e.key === 'Enter' && handleGuess()}
                className="flex-1"
                autoFocus
              />
              <button className="btn-primary px-4" onClick={handleGuess} disabled={!guess.trim()}>
                Guess
              </button>
            </div>
            {timeLeft !== null && timeLeft <= 10 && timeLeft > 0 && (
              <p className="text-red-400 text-xs mt-2">Hurry — {timeLeft}s left!</p>
            )}
          </div>
        </div>
      ) : (
        <div className="card w-full max-w-sm z-10 text-center">
          <p className="text-parchment text-sm">
            {timeLeft !== null && timeLeft > 0
              ? `The Fake Artist has ${timeLeft}s to guess the word…`
              : 'Time\'s up — moving to voting!'}
          </p>
          <p className="text-muted/60 text-xs mt-1">Can they figure out what everyone was drawing?</p>
        </div>
      )}
    </div>
  )
}
