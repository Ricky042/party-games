import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { submitFAGuess, skipToFAVoting, submitFAVote, endFAVoting, returnToFALobby } from '../utils/faGameLogic'
import type { FAGameState } from '../types/fakeArtist'
import { HomeIndicator, BackNav, GoldCTA } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

const BG_FA = 'radial-gradient(ellipse 120% 60% at 50% -8%, #0d1428 0%, #060810 58%)'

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
  const [timeLeft, setTimeLeft]     = useState<number | null>(null)
  const [myVoteSent, setMyVoteSent] = useState(false)
  const faGameRef   = useRef(faGameState)
  const faAmHostRef = useRef(faAmHost)

  const phase            = faGameState?.phase ?? 'lobby'
  const fakeArtistId     = faGameState?.fakeArtistId ?? ''
  const players          = faGameState?.players ?? {}
  const guessTimerEndsAt = faGameState?.guessTimerEndsAt ?? null
  const votes            = faGameState?.votes ?? {}
  const isFakeArtist     = faMyPlayer?.id === fakeArtistId
  const myVote           = faMyPlayer ? votes[faMyPlayer.id] : null

  useEffect(() => { faGameRef.current = faGameState })
  useEffect(() => { faAmHostRef.current = faAmHost })

  useEffect(() => { if (myVote) setMyVoteSent(true) }, [myVote])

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
    if (!guess.trim() || !faGameState) return
    await updateRoom(submitFAGuess(faGameState, guess.trim()))
  }

  async function handleVote(suspectId: string) {
    if (!faMyPlayer || !faGameState || myVoteSent) return
    setMyVoteSent(true)
    await updateRoom(submitFAVote(faGameState, faMyPlayer.id, suspectId))
  }

  // ── Ended ──────────────────────────────────────────────────────────────────
  if (phase === 'ended') {
    const isFA = faGameState.winner === 'fakeArtist'
    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_FA }}>
        <div className="absolute inset-0 pointer-events-none" style={{
          background: isFA
            ? 'radial-gradient(ellipse 80% 50% at 50% 42%, rgba(239,68,68,.2), transparent 65%)'
            : 'radial-gradient(ellipse 80% 50% at 50% 42%, rgba(46,125,212,.2), transparent 65%)',
        }} />
        <div className="flex-1 flex flex-col items-center gap-5 px-[18px] pt-6 z-10 overflow-y-auto pb-6">
          <div className="text-center">
            <div style={{ fontSize: 50 }}>{isFA ? '🎨' : '🎉'}</div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: '#f0dca0', marginTop: 8, letterSpacing: 1, lineHeight: 1.4, textAlign: 'center' }}>
              {faGameState.winReason}
            </p>
          </div>

          {/* Fake artist reveal */}
          <div className="w-full rounded-[16px] p-4 flex items-center gap-3"
               style={{ background: 'rgba(14,20,40,.6)', border: '1px solid rgba(46,125,212,.3)' }}>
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

        <HomeIndicator />
      </div>
    )
  }

  // ── Voting ──────────────────────────────────────────────────────────────────
  if (phase === 'voting') {
    const topVote = voteTally[0]?.voteCount ?? 0

    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_FA }}>
        <div className="absolute inset-0 pointer-events-none" style={{
          background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(46,125,212,.1), transparent 70%)',
        }} />
        <BackNav label="A Fake Artist Goes to New York" arrowColor="rgba(159,195,238,.8)" labelColor="#9fc3ee" />

        <div className="flex-1 flex flex-col gap-4 px-[18px] pt-2 pb-4 z-10 overflow-y-auto">
          <div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, letterSpacing: 1, color: '#f0dca0' }}>
              Who is the Fake Artist?
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.8)', marginTop: 2 }}>
              Study the drawing, then cast your vote.
            </p>
          </div>

          {/* Mini drawing */}
          <DrawingDisplay faGameState={faGameState} />

          {/* Vote tally */}
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>
            Vote Tally — {voteCount} / {totalPlayers} voted
          </p>

          <div className="flex flex-col gap-2">
            {voteTally.map((p, i) => {
              const isLeader  = p.voteCount === topVote && p.voteCount > 0
              const isMyVote  = myVote === p.id
              const locked    = myVoteSent
              const barWidth  = totalPlayers > 0 ? Math.round((p.voteCount / totalPlayers) * 100) : 0

              return (
                <button
                  key={p.id}
                  className="flex items-center gap-3 touch-manipulation transition-all"
                  style={{
                    height: i === 0 && isLeader ? 44 : 44,
                    borderRadius: 12,
                    padding: '0 12px',
                    background: isLeader ? 'rgba(46,125,212,.15)' : 'rgba(14,20,40,.5)',
                    border: isLeader
                      ? `${isMyVote ? '2px' : '1.5px'} solid rgba(46,125,212,.4)`
                      : `1px solid rgba(136,120,168,.15)`,
                    boxShadow: isLeader ? '0 2px 10px rgba(46,125,212,.12)' : 'none',
                    opacity: locked && !isMyVote ? 0.75 : 1,
                    cursor: locked ? 'default' : 'pointer',
                  }}
                  onClick={() => !locked && handleVote(p.id)}
                  disabled={locked}
                >
                  <div className="flex items-center justify-center flex-shrink-0"
                       style={{ width: 28, height: 28, borderRadius: '50%', background: p.color, fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, color: 'white', fontWeight: 700 }}>
                    {p.name[0].toUpperCase()}
                  </div>
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f0dca0', flex: 1 }}>
                    {p.name}
                    {p.id === faMyPlayer?.id && <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8' }}> (you)</span>}
                  </span>

                  {/* Mini bar */}
                  {p.voteCount > 0 && (
                    <div style={{ width: 60, height: 4, borderRadius: 20, background: 'rgba(28,18,56,.6)', flexShrink: 0 }}>
                      <div style={{ width: `${barWidth}%`, height: 4, borderRadius: 20, background: isLeader ? '#9fc3ee' : 'rgba(136,120,168,.5)' }} />
                    </div>
                  )}

                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 14, color: isLeader ? '#9fc3ee' : '#8878a8', flexShrink: 0, minWidth: 16, textAlign: 'right' }}>
                    {p.voteCount}
                  </span>

                  {isMyVote && <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#9fc3ee' }}>✓</span>}
                </button>
              )
            })}
          </div>

          {myVoteSent && (
            <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
              Vote cast! Waiting for others…
            </p>
          )}
        </div>

        <div className="px-[18px] pb-[10px] pt-3 z-10 flex-shrink-0">
          {faAmHost && (
            <GoldCTA label="Reveal Fake Artist" onClick={() => updateRoom(endFAVoting(faGameState)).catch(() => {})} />
          )}
        </div>

        <HomeIndicator />
      </div>
    )
  }

  // ── Reveal (fake artist guesses) ────────────────────────────────────────────
  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_FA }}>
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(46,125,212,.1), transparent 70%)',
      }} />
      <BackNav label="A Fake Artist Goes to New York" arrowColor="rgba(159,195,238,.8)" labelColor="#9fc3ee" />

      <div className="flex-1 flex flex-col gap-4 px-[18px] pt-2 z-10 overflow-y-auto pb-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, color: '#f0dca0' }}>
              The Drawing is Done!
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 2 }}>
              Category: {faGameState.category}
            </p>
          </div>
          {timeLeft !== null && (
            <p className={timeLeft <= 10 ? 'animate-timer-pulse' : ''}
               style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 28, color: timeLeft <= 10 ? '#ef4444' : '#e2c97e', flexShrink: 0 }}>
              {timeLeft}s
            </p>
          )}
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

        {/* Fake artist guess input */}
        {isFakeArtist ? (
          <div className="rounded-[16px] p-4 flex flex-col gap-3"
               style={{ background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.4)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f87171' }}>
              You are the Fake Artist — guess the word to win!
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={guess}
                onChange={e => setGuess(e.target.value)}
                placeholder="What was being drawn?"
                onKeyDown={e => e.key === 'Enter' && handleGuess()}
                autoFocus
                className="input-ds flex-1"
              />
              <button
                className="btn-danger px-4 rounded-[14px] touch-manipulation font-bold"
                style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
                onClick={handleGuess}
                disabled={!guess.trim()}
              >
                Guess
              </button>
            </div>
            {timeLeft !== null && timeLeft <= 10 && timeLeft > 0 && (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#f87171' }}>Hurry — {timeLeft}s left!</p>
            )}
          </div>
        ) : (
          <div className="rounded-[16px] p-4 text-center"
               style={{ background: 'rgba(14,20,40,.5)', border: '1px solid rgba(46,125,212,.2)' }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#e8d5b0' }}>
              {timeLeft !== null && timeLeft > 0
                ? `The Fake Artist has ${timeLeft}s to guess the word…`
                : "Time's up — moving to voting!"}
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', marginTop: 4 }}>
              Can they figure out what everyone was drawing?
            </p>
          </div>
        )}
      </div>

      <HomeIndicator />
    </div>
  )
}
