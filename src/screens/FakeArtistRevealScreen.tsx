import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { submitFAGuess, submitFADecoy, resolveFAGuessPhase, submitFAVote, endFAVoting, returnToFALobby } from '../utils/faGameLogic'
import type { FAGameState } from '../types/fakeArtist'
import { GoldCTA, SignalTopBar } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

function DrawingDisplay({ faGameState, height = 154 }: { faGameState: FAGameState; height?: number }) {
  const strokes = Object.values(faGameState.strokes).sort((a, b) => a.stepIndex - b.stepIndex)
  return (
    <div className="mx-[18px] overflow-hidden"
         style={{ height, borderRadius: 14, background: '#f8f7f4', boxShadow: '0 4px 16px rgba(0,0,0,.3)' }}>
      <svg viewBox="0 0 400 400" style={{ width: '100%', height: '100%' }}>
        {strokes.map(s => (
          <path key={s.stepIndex} d={s.path || 'M 0 0'} stroke={s.color} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
    </div>
  )
}

export function FakeArtistRevealScreen({ game }: { game: GameHook }) {
  const { faGameState, faMyPlayer, faAmHost, updateRoom, closeRoom } = game

  const [guess, setGuess]           = useState('')
  const [guessSubmittedLocally, setGuessSubmittedLocally] = useState(false)
  const [decoyGuess, setDecoyGuess] = useState('')
  const [decoySubmitted, setDecoySubmitted] = useState(false)
  const [timeLeft, setTimeLeft]     = useState<number | null>(null)
  const [voteTimeLeft, setVoteTimeLeft] = useState<number | null>(null)
  const faGameRef   = useRef(faGameState)
  const faAmHostRef = useRef(faAmHost)

  const phase            = faGameState?.phase ?? 'lobby'
  const fakeArtistId     = faGameState?.fakeArtistId ?? ''
  const players          = faGameState?.players ?? {}
  const guessTimerEndsAt = faGameState?.guessTimerEndsAt ?? null
  const voteTimerEndsAt  = faGameState?.voteTimerEndsAt ?? null
  const votes            = faGameState?.votes ?? {}
  const isFakeArtist     = faMyPlayer?.id === fakeArtistId
  const myVote           = faMyPlayer ? votes[faMyPlayer.id] : null

  useEffect(() => { faGameRef.current = faGameState })
  useEffect(() => { faAmHostRef.current = faAmHost })

  // Resolves once every seated player has submitted (real guess or decoy) OR the timer runs
  // out — never the instant any one person submits, so nothing about the timing of the phase
  // change can single out the real Fake Artist to anyone watching the table.
  useEffect(() => {
    if (phase !== 'reveal' || !guessTimerEndsAt) { setTimeLeft(null); return }
    let resolved = false
    const tick = () => {
      const left = Math.max(0, Math.ceil((guessTimerEndsAt - Date.now()) / 1000))
      setTimeLeft(left)
      if (resolved || !faAmHostRef.current) return
      const gs = faGameRef.current
      if (!gs) return
      const seatOrder = gs.seatOrder ?? []
      const submitted = gs.guessSubmitted ?? {}
      const allSubmitted = seatOrder.length > 0 && seatOrder.every(id => submitted[id])
      if (left === 0 || allSubmitted) {
        resolved = true
        updateRoom(resolveFAGuessPhase(gs)).catch(() => {})
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, guessTimerEndsAt])

  useEffect(() => {
    if (phase !== 'voting' || !voteTimerEndsAt) { setVoteTimeLeft(null); return }
    let locked = false
    const tick = () => {
      const left = Math.max(0, Math.ceil((voteTimerEndsAt - Date.now()) / 1000))
      setVoteTimeLeft(left)
      if (left === 0 && faAmHostRef.current && !locked) {
        locked = true
        const gs = faGameRef.current
        if (gs) updateRoom(endFAVoting(gs)).catch(() => {})
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, voteTimerEndsAt])

  if (!faGameState) return null

  const fakeArtistPlayer = players[fakeArtistId]
  const voteCount        = Object.keys(votes).length
  const totalPlayers     = Object.keys(players).length
  const playerList       = Object.values(players)

  // Sort players by vote count (descending) for the tally
  const voteTally = playerList.map(p => ({
    ...p,
    voteCount: Object.values(votes).filter(v => v === p.id).length,
  })).sort((a, b) => b.voteCount - a.voteCount)

  async function handleGuess() {
    if (!guess.trim() || !faGameState || !faMyPlayer || guessSubmittedLocally) return
    setGuessSubmittedLocally(true)
    await updateRoom(submitFAGuess(faMyPlayer.id, guess.trim()))
  }

  function handleDecoySubmit() {
    if (!decoyGuess.trim() || decoySubmitted || !faMyPlayer) return
    setDecoySubmitted(true)
    updateRoom(submitFADecoy(faMyPlayer.id)).catch(() => {})
  }

  async function handleVote(suspectId: string) {
    if (!faMyPlayer || !faGameState) return
    await updateRoom(submitFAVote(faGameState, faMyPlayer.id, suspectId))
  }

  // ── Ended ──────────────────────────────────────────────────────────────────
  if (phase === 'ended') {
    const isFA = faGameState.winner === 'fakeArtist'
    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="absolute inset-0 pointer-events-none" style={{
          background: isFA
            ? 'radial-gradient(ellipse 80% 50% at 50% 42%, rgba(239,68,68,.2), transparent 65%)'
            : 'radial-gradient(ellipse 80% 50% at 50% 42%, rgba(46,125,212,.2), transparent 65%)',
        }} />
        <div className="pt-3 relative z-10">
          <SignalTopBar game="FAKE ARTIST" phase="Game Over" />
        </div>
        <div className="flex-1 flex flex-col items-center gap-5 px-[18px] pt-6 z-10 overflow-y-auto pb-6">
          <div className="text-center">
            <div style={{ fontSize: 50 }}>{isFA ? '🎨' : '🎉'}</div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: '#f0dca0', marginTop: 8, letterSpacing: 1, lineHeight: 1.4, textAlign: 'center' }}>
              {faGameState.winReason}
            </p>
          </div>

          {/* Fake artist reveal */}
          <div className="w-full rounded-[16px] p-4 flex items-center gap-3"
               style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)', borderLeft: `3px solid ${fakeArtistPlayer?.color ?? '#888'}` }}>
            <div className="flex items-center justify-center flex-shrink-0"
                 style={{ width: 44, height: 44, borderRadius: '50%', background: fakeArtistPlayer?.color ?? '#888', fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: 'white', fontWeight: 700 }}>
              {fakeArtistPlayer?.name[0]?.toUpperCase()}
            </div>
            <div>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#e8d5b0', fontWeight: 700 }}>
                {fakeArtistPlayer?.name} was the Fake Artist 🎭
              </p>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 2 }}>
                The word was: <span style={{ color: '#9fc3ee', fontWeight: 700 }}>{faGameState.word}</span>
                <span style={{ color: 'rgba(136,120,168,.5)' }}> ({faGameState.category})</span>
              </p>
              {faGameState.fakeArtistGuess && (
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', marginTop: 4 }}>
                  Their guess: "<span style={{ color: '#e8d5b0' }}>{faGameState.fakeArtistGuess}</span>"
                  {' '}
                  {faGameState.fakeArtistGuess.trim().toLowerCase() === faGameState.word.trim().toLowerCase()
                    ? <span style={{ color: '#4ade80' }}>✓ Correct!</span>
                    : <span style={{ color: '#f87171' }}>✗ Wrong</span>}
                </p>
              )}
            </div>
          </div>

          <DrawingDisplay faGameState={faGameState} height={220} />

          {/* Color legend */}
          <div className="flex flex-wrap gap-2 justify-center">
            {faGameState.drawOrder.map((id, i) => {
              const p = players[id]
              if (!p) return null
              return (
                <div key={id} className="flex items-center gap-1.5">
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8' }}>#{i + 1}</span>
                  <div style={{ width: 12, height: 12, borderRadius: '50%', background: p.color }} />
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, color: '#e8d5b0' }}>{p.name}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="px-[18px] pb-[10px] pt-3 z-10 flex-shrink-0 flex flex-col gap-3">
          {faAmHost ? (
            <>
              <GoldCTA label="Play Again" onClick={() => updateRoom(returnToFALobby(faGameState)).catch(() => {})} />
              <button
                className="touch-manipulation py-1"
                style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}
                onClick={closeRoom}
              >
                ✕ Close Room
              </button>
            </>
          ) : (
            <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
              Waiting for host…
            </p>
          )}
        </div>

      </div>
    )
  }

  // ── Voting ──────────────────────────────────────────────────────────────────
  if (phase === 'voting') {
    const topVote = voteTally[0]?.voteCount ?? 0

    return (
      <div className="min-h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="pt-3">
          <SignalTopBar
            game="FAKE ARTIST"
            phase="Vote"
            right={voteTimeLeft !== null ? `${voteTimeLeft}s · ${voteCount} / ${totalPlayers} voted` : `${voteCount} / ${totalPlayers} voted`}
            rightGold={!!voteTimeLeft && voteTimeLeft <= 10}
          />
        </div>

        <div className="flex-1 flex flex-col gap-4 px-[18px] pt-2 pb-4 z-10 overflow-y-auto">
          <div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, letterSpacing: 1, color: '#f0dca0' }}>
              Who is the Fake Artist?
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.8)', marginTop: 2 }}>
              Study the drawing, then cast your vote — you can change it until the vote locks.
            </p>
          </div>

          {/* Mini drawing */}
          <DrawingDisplay faGameState={faGameState} />

          {/* Vote tally */}
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>
            Vote Tally
          </p>

          <div className="flex flex-col gap-1.5">
            {voteTally.map(p => {
              const isLeader  = p.voteCount === topVote && p.voteCount > 0
              const isMyVote  = myVote === p.id
              const barWidth  = totalPlayers > 0 ? Math.round((p.voteCount / totalPlayers) * 100) : 0

              return (
                <button
                  key={p.id}
                  className="flex items-center gap-3 touch-manipulation transition-all"
                  style={{
                    height: 44,
                    borderRadius: 8,
                    padding: '0 12px',
                    borderLeft: isLeader ? '4px solid #c9a84c' : `3px solid ${p.color}`,
                    background: isLeader ? 'rgba(201,168,76,.07)' : 'rgba(255,255,255,.025)',
                    cursor: 'pointer',
                  }}
                  onClick={() => handleVote(p.id)}
                >
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: isLeader ? '#f0dca0' : '#e8d5b0', flex: 1, textAlign: 'left' }}>
                    {p.name}
                    {p.id === faMyPlayer?.id && <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8' }}> (you)</span>}
                  </span>

                  {/* Mini bar */}
                  {p.voteCount > 0 && (
                    <div style={{ width: 60, height: 4, borderRadius: 20, background: 'rgba(255,255,255,.06)', flexShrink: 0 }}>
                      <div style={{ width: `${barWidth}%`, height: 4, borderRadius: 20, background: isLeader ? '#c9a84c' : 'rgba(136,120,168,.5)' }} />
                    </div>
                  )}

                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 14, color: isLeader ? '#c9a84c' : '#8878a8', flexShrink: 0, minWidth: 16, textAlign: 'right' }}>
                    {p.voteCount}
                  </span>

                  {isMyVote && <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c' }}>✓</span>}
                </button>
              )
            })}
          </div>

          {myVote && (
            <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 12, color: '#8878a8' }}>
              Vote cast — tap another name any time to change it.
            </p>
          )}
        </div>

        <div className="px-[18px] pb-[10px] pt-3 z-10 flex-shrink-0">
          {faAmHost && (
            <GoldCTA label="Lock Votes Now" onClick={() => updateRoom(endFAVoting(faGameState)).catch(() => {})} />
          )}
        </div>

      </div>
    )
  }

  // ── Reveal (fake artist guesses) ────────────────────────────────────────────
  const guessSubmitted = faGameState.guessSubmitted ?? {}
  const submittedCount = Object.keys(guessSubmitted).length

  return (
    <div className="min-h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="pt-3">
        <SignalTopBar
          game="FAKE ARTIST"
          phase="Reveal"
          right={timeLeft !== null ? `${timeLeft}s · ${submittedCount} / ${totalPlayers} typed` : `${submittedCount} / ${totalPlayers} typed`}
          rightGold={!!timeLeft && timeLeft <= 10}
        />
      </div>

      <div className="flex-1 flex flex-col gap-4 px-[18px] pt-2 z-10 overflow-y-auto pb-6">
        {/* Header */}
        <div>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: '#f0dca0' }}>
            The Drawing is Done!
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 2 }}>
            Category: {faGameState.category}
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 11, color: '#8878a8', marginTop: 6 }}>
            Everyone types a guess below — this keeps it a secret who's really guessing. We move on once everyone's submitted.
          </p>
        </div>

        <DrawingDisplay faGameState={faGameState} height={220} />

        {/* Color legend */}
        <div className="flex flex-wrap gap-2 justify-center">
          {faGameState.drawOrder.map((id, i) => {
            const p = players[id]
            if (!p) return null
            return (
              <div key={id} className="flex items-center gap-1.5">
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8' }}>#{i + 1}</span>
                <div style={{ width: 12, height: 12, borderRadius: '50%', background: p.color }} />
                <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, color: '#e8d5b0' }}>{p.name}</span>
              </div>
            )
          })}
        </div>

        {/* Fake artist guess input — deliberately the SAME box styling, layout, and button
            treatment for both branches, so a glance at someone's screen can't tell who's got
            the red "you're the imposter" box and who doesn't. The two prompts still say
            different things (the real guess has real stakes), but nothing about color or shape
            gives it away any more. */}

        {isFakeArtist ? (
          <div className="rounded-[16px] p-4 flex flex-col gap-3"
               style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#8878a8' }}>
              Someone's guessing the word right now — jot down your own guess too, so no one can tell who the real Fake Artist is.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={guess}
                onChange={e => setGuess(e.target.value)}
                placeholder="What was being drawn?"
                onKeyDown={e => e.key === 'Enter' && handleGuess()}
                disabled={guessSubmittedLocally}
                autoFocus
                className="input-ds flex-1"
              />
              <button
                className="px-4 rounded-[14px] touch-manipulation font-bold"
                style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, background: 'rgba(255,255,255,.06)', color: '#e8d5b0', opacity: guessSubmittedLocally ? 0.5 : 1 }}
                onClick={handleGuess}
                disabled={!guess.trim() || guessSubmittedLocally}
              >
                Guess
              </button>
            </div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>
              {guessSubmittedLocally
                ? 'Locked in — keep a straight face!'
                : (timeLeft !== null && timeLeft > 0
                    ? `${timeLeft}s left…`
                    : "Time's up — moving on!")}
            </p>
          </div>
        ) : (
          <div className="rounded-[16px] p-4 flex flex-col gap-3"
               style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#8878a8' }}>
              Someone's guessing the word right now — jot down your own guess too, so no one can tell who the real Fake Artist is.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={decoyGuess}
                onChange={e => setDecoyGuess(e.target.value)}
                placeholder="Your guess (just for fun)"
                onKeyDown={e => e.key === 'Enter' && handleDecoySubmit()}
                disabled={decoySubmitted}
                className="input-ds flex-1"
              />
              <button
                className="px-4 rounded-[14px] touch-manipulation font-bold"
                style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, background: 'rgba(255,255,255,.06)', color: '#e8d5b0', opacity: decoySubmitted ? 0.5 : 1 }}
                onClick={handleDecoySubmit}
                disabled={!decoyGuess.trim() || decoySubmitted}
              >
                Guess
              </button>
            </div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>
              {decoySubmitted
                ? 'Locked in — keep a straight face!'
                : (timeLeft !== null && timeLeft > 0
                    ? `${timeLeft}s left…`
                    : "Time's up — moving on!")}
            </p>
          </div>
        )}
      </div>

    </div>
  )
}
