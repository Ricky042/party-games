import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { submitFAGuess, submitFADecoy, resolveFAGuessPhase, submitFAVote, endFAVoting, returnToFALobby } from '../utils/faGameLogic'
import { ConfirmRoomExit } from '../components/shared'
import { DrawingView, StrokeLegend } from '../components/fa/Drawing'
import {
  Screen, TopStrip, ActionTray, PrimaryButton, DangerButton, WaitingTray, Field, Token,
} from '../design/components'
import { C, T, chalkA } from '../design/tokens'
import { Icon } from '../design/icons'
import { initialsFor } from '../design/utils'

type GameHook = ReturnType<typeof useGame>

const GUESS_SECONDS = 30  // startFADrawing's final step: guessTimerEndsAt = now + 30 s
const VOTE_SECONDS = 30   // resolveFAGuessPhase: voteTimerEndsAt = now + 30 s

export function FakeArtistRevealScreen({ game }: { game: GameHook }) {
  const { faGameState, faMyPlayer, faAmHost, updateRoom, closeRoom, leaveGame } = game

  const [guess, setGuess]           = useState('')
  const [guessSubmittedLocally, setGuessSubmittedLocally] = useState(false)
  const [timeLeft, setTimeLeft]     = useState<number | null>(null)
  const [voteTimeLeft, setVoteTimeLeft] = useState<number | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)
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
  const gs = faGameState

  const order = (gs.drawOrder.length ? gs.drawOrder : gs.seatOrder).filter(id => players[id])
  const initials = initialsFor(order.map(id => players[id].name))
  const voteCount = Object.keys(votes).length
  const totalPlayers = Object.keys(players).length
  const host = players[gs.hostId]
  const myId = faMyPlayer?.id

  // The real guess and everyone's decoy look and behave identically: same field, same
  // placeholder, same button, same "locked in" line — a glance at a screen gives nothing away.
  async function handleGuess() {
    const text = guess.trim()
    if (!text || !faMyPlayer || guessSubmittedLocally) return
    setGuessSubmittedLocally(true)
    if (isFakeArtist) await updateRoom(submitFAGuess(faMyPlayer.id, text))
    else updateRoom(submitFADecoy(faMyPlayer.id)).catch(() => {})
  }

  async function handleVote(suspectId: string) {
    if (!faMyPlayer) return
    await updateRoom(submitFAVote(gs, faMyPlayer.id, suspectId))
  }

  // ── Result ─────────────────────────────────────────────────────────────────
  if (phase === 'ended') {
    const fake = players[fakeArtistId]
    const fakeWon = gs.winner === 'fakeArtist'
    const guessed = gs.fakeArtistGuess
    const guessRight = !!guessed && guessed.trim().toLowerCase() === gs.word.trim().toLowerCase()
    return (
      <>
        <Screen fixedHeight>
          <TopStrip phase="Game over" />
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 12px' }}>
            <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>{fakeWon ? 'The Fake Artist wins' : 'The artists win'}</h1>
            {gs.winReason && <p style={{ ...T.body, color: C.chalk, margin: '6px 0 0' }}>{gs.winReason}</p>}
            <div data-fa="result" style={{ marginTop: 16, padding: '12px 14px', borderRadius: 12, background: 'var(--pg-raised)', display: 'flex', gap: 12, alignItems: 'center' }}>
              {/* #22: a chalk circle draws round the Fake, then the line fades up */}
              <span style={{ position: 'relative', display: 'flex', flex: 'none' }}>
                <Token name={fake?.name ?? '?'} initials={initials[order.indexOf(fakeArtistId)] ?? '?'} showName={false} you={fakeArtistId === myId} />
                <svg aria-hidden width={60} height={60} viewBox="0 0 60 60" style={{ position: 'absolute', left: -8, top: -8, overflow: 'visible', pointerEvents: 'none' }}>
                  <ellipse className="pg-fake-circle" pathLength={100} cx={30} cy={30} rx={28} ry={27} fill="none" stroke={C.chalk} strokeWidth={2.5} strokeLinecap="round" transform="rotate(-80 30 30)" />
                </svg>
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="pg-fake-name" style={{ ...T.label, color: C.chalk }}>{fakeArtistId === myId ? 'You were' : `${fake?.name} was`} the Fake Artist.</div>
                <div style={{ ...T.small, color: C.smoke }}>The word was {gs.word} ({gs.category}).</div>
                {guessed && (
                  <div style={{ ...T.small, color: C.chalk, display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                    <Icon name={guessRight ? 'check' : 'close'} size={16} strokeWidth={2.2} />
                    Their guess, “{guessed}”, was {guessRight ? 'right' : 'wrong'}.
                  </div>
                )}
              </div>
            </div>
            <DrawingView gs={gs} myId={myId} style={{ width: '100%', maxWidth: 320, margin: '16px auto 0' }} />
            <div style={{ marginTop: 10 }}><StrokeLegend gs={gs} myId={myId} /></div>
          </div>
          <ActionTray safeBottom>
            {faAmHost
              ? <PrimaryButton label="Play again" onClick={() => updateRoom(returnToFALobby(gs)).catch(() => {})} />
              : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to play again` : 'Waiting for the host'} />}
            <DangerButton compact label={faAmHost ? 'Close room' : 'Leave room'} onClick={() => setConfirmExit(true)} />
          </ActionTray>
        </Screen>
        {confirmExit && (
          <ConfirmRoomExit kind={faAmHost ? 'close' : 'leave'} onCancel={() => setConfirmExit(false)}
            onConfirm={async () => { setConfirmExit(false); await (faAmHost ? closeRoom() : leaveGame()) }} />
        )}
      </>
    )
  }

  // ── Decide: who's the Fake Artist? ─────────────────────────────────────────
  if (phase === 'voting') {
    const tally: Record<string, number> = {}
    for (const suspect of Object.values(votes)) tally[suspect] = (tally[suspect] ?? 0) + 1
    return (
      <Screen fixedHeight>
        <TopStrip
          phase={`Vote, ${voteCount} of ${totalPlayers} voted`}
          clock={voteTimeLeft !== null ? { secondsLeft: voteTimeLeft, fraction: voteTimeLeft / VOTE_SECONDS } : undefined}
        />
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 8px' }}>
          <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>Who’s the Fake Artist?</h1>
          <p style={{ ...T.small, color: C.smoke, margin: '4px 0 12px' }}>Study the drawing, then tap a player. You can change your vote until voting closes.</p>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <DrawingView gs={gs} myId={myId} style={{ width: 132, flex: 'none' }} />
            <div style={{ flex: 1, minWidth: 0 }}><StrokeLegend gs={gs} myId={myId} /></div>
          </div>
          <div role="radiogroup" data-fa="votes" aria-label="Who's the Fake Artist?" style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 14 }}>
            {order.map((id, i) => {
              const p = players[id]
              const selected = myVote === id
              const count = tally[id] ?? 0
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  data-fa={`vote:${id}`}
                  aria-checked={selected}
                  className="pg-focus"
                  onClick={() => handleVote(id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12, minHeight: 52, padding: '0 12px', borderRadius: 10, textAlign: 'left',
                    background: selected ? 'var(--pg-raised)' : 'transparent', border: `1.5px solid ${selected ? chalkA(0.7) : 'transparent'}`,
                  }}
                >
                  <span style={{
                    width: 24, height: 24, borderRadius: '50%', flex: 'none', boxSizing: 'border-box',
                    border: selected ? 'none' : `2px solid ${chalkA(0.4)}`, background: selected ? C.chalk : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.ink,
                  }}>
                    {selected && <Icon name="check" size={16} strokeWidth={2.4} />}
                  </span>
                  <Token name={p.name} initials={initials[i]} size={32} showName={false} you={id === myId} />
                  <span style={{ ...T.label, color: id === myId ? C.highlighter : C.chalk, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {id === myId ? 'You' : p.name}
                  </span>
                  <span style={{ ...T.tally, fontSize: 18, color: C.chalk, minWidth: 14, textAlign: 'right' }} aria-label={`${count} ${count === 1 ? 'vote' : 'votes'}`}>{count}</span>
                </button>
              )
            })}
          </div>
        </div>
        <ActionTray safeBottom>
          {faAmHost
            ? <PrimaryButton label="Close voting" onClick={() => updateRoom(endFAVoting(gs)).catch(() => {})} tut="fa-close" />
            : <WaitingTray names={[]} label={myVote ? `You picked ${players[myVote]?.name}. You can change it until voting closes.` : 'Tap the player you think is the Fake Artist.'} />}
        </ActionTray>
      </Screen>
    )
  }

  // ── Guess (everyone types, so nobody can tell who the Fake Artist is) ──────
  const guessSubmitted = gs.guessSubmitted ?? {}
  const submittedCount = Object.keys(guessSubmitted).length
  const locked = guessSubmittedLocally

  return (
    <Screen fixedHeight>
      <TopStrip
        phase={`Guess, ${submittedCount} of ${totalPlayers} typed`}
        clock={timeLeft !== null ? { secondsLeft: timeLeft, fraction: timeLeft / GUESS_SECONDS } : undefined}
      />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 8px' }}>
        <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>The drawing’s done</h1>
        <p style={{ ...T.small, color: C.smoke, margin: '4px 0 12px' }}>
          Category: {gs.category}. Everyone types a guess, so nobody can tell who the Fake Artist is. We move on once everyone has.
        </p>
        <DrawingView gs={gs} myId={myId} style={{ width: '100%', maxWidth: 280, margin: '0 auto' }} />
        <div style={{ marginTop: 10 }}><StrokeLegend gs={gs} myId={myId} /></div>
        <div data-fa="guess" style={{ marginTop: 16 }}>
          <Field
            label="What was being drawn?" value={guess} onChange={setGuess} maxLength={40} autoFocus disabled={locked}
            placeholder="Your guess" onKeyDown={e => { if (e.key === 'Enter') handleGuess() }}
            helper={locked ? 'Locked in. Keep a straight face.' : timeLeft === 0 ? 'Time’s up. Moving on.' : undefined}
          />
        </div>
      </div>
      <ActionTray safeBottom>
        <PrimaryButton label={locked ? 'Guess locked in' : 'Lock in my guess'} onClick={handleGuess} disabled={!guess.trim() || locked} tut="fa-lock" />
      </ActionTray>
    </Screen>
  )
}
