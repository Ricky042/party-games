import { useState, useEffect, useRef } from 'react'
import type { useGame } from '../hooks/useGame'
import { addNomination, castVote, resolveVote, endDay, slayerShoot } from '../utils/gameLogic'
import { ROLES } from '../data/roles'
import { votesNeeded } from '../data/setup'
import { GameState, Nomination } from '../types/game'
import { RolePanelButton } from '../components/RolePanel'
import { RoleListModal } from '../components/RoleListModal'

type GameHook = ReturnType<typeof useGame>

export function DayScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game
  const [view, setView]               = useState<'main' | 'nominate' | 'slayer'>('main')
  const [selectedTarget, setSelected] = useState<string | null>(null)
  const [busy, setBusy]               = useState(false)
  const [timeLeft, setTimeLeft]       = useState<number | null>(null)
  const [nomTimeLeft, setNomTimeLeft] = useState<number | null>(null)
  const [showMenu, setShowMenu]       = useState(false)
  const [showRoles, setShowRoles]     = useState(false)

  // Stable refs so timer callbacks always see current values without stale closures
  const gameStateRef  = useRef(gameState)
  const updateGameRef = useRef(updateGame)
  const amHostRef     = useRef(amHost)
  useEffect(() => { gameStateRef.current  = gameState  }, [gameState])
  useEffect(() => { updateGameRef.current = updateGame }, [updateGame])
  useEffect(() => { amHostRef.current     = amHost     }, [amHost])

  const activeNomination = gameState
    ? Object.values(gameState.nominations).find(n => !n.complete)
    : undefined

  // Day discussion timer
  useEffect(() => {
    if (!gameState?.dayTimerEndsAt) { setTimeLeft(null); return }
    const tick = () => {
      const left = Math.max(0, Math.ceil((gameState.dayTimerEndsAt! - Date.now()) / 1000))
      setTimeLeft(left)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [gameState?.dayTimerEndsAt])

  // Nomination voting timer — counts down and auto-resolves when it hits 0 (host only)
  useEffect(() => {
    const nom = activeNomination
    if (!nom?.voteDeadlineAt || nom.complete) { setNomTimeLeft(null); return }
    let fired = false
    const tick = () => {
      const left = Math.max(0, Math.ceil((nom.voteDeadlineAt! - Date.now()) / 1000))
      setNomTimeLeft(left)
      if (left === 0 && amHostRef.current && !fired) {
        fired = true
        const gs = gameStateRef.current
        if (!gs) return
        const updates = resolveVote(gs, nom.id)
        if (updates) updateGameRef.current(updates as Partial<GameState>).catch(() => {})
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [activeNomination?.id, activeNomination?.voteDeadlineAt, activeNomination?.complete])

  if (!gameState || !myPlayer) return null

  const players     = Object.values(gameState.players)
  const alivePlayers = players.filter(p => p.alive)
  const deadPlayers  = players.filter(p => !p.alive)
  const needed = votesNeeded(alivePlayers.length)

  async function startTimer(minutes: number) {
    await updateGame({ dayTimerEndsAt: Date.now() + minutes * 60 * 1000 } as Partial<GameState>)
  }

  async function handleNominate() {
    if (!selectedTarget || !myPlayer || !gameState) return
    setBusy(true)
    const updates = addNomination(gameState, myPlayerId, selectedTarget)
    if (updates) await updateGame(updates as Partial<GameState>)
    setView('main')
    setSelected(null)
    setBusy(false)
  }

  async function handleVote(nominationId: string, vote: boolean) {
    if (!gameState) return
    setBusy(true)
    const updates = castVote(gameState, nominationId, myPlayerId, vote)
    if (updates) await updateGame(updates as Partial<GameState>)
    setBusy(false)
  }

  async function handleEndDay() {
    if (!gameState) return
    setBusy(true)
    const updates = endDay(gameState)
    await updateGame(updates as Partial<GameState>)
    setBusy(false)
  }

  async function handleSlayerShoot() {
    if (!selectedTarget || !gameState) return
    setBusy(true)
    const updates = slayerShoot(gameState, myPlayerId, selectedTarget)
    await updateGame(updates as Partial<GameState>)
    setView('main')
    setSelected(null)
    setBusy(false)
  }

  const alreadyNominated = Object.values(gameState.nominations).some(n => n.nominatorId === myPlayerId)
  const canNominate = myPlayer.alive && !alreadyNominated && !activeNomination
  const canSlayer   = myPlayer.role === 'slayer' && myPlayer.alive && !gameState.slayerUsed
  const myVotedYes  = activeNomination ? activeNomination.votes.includes(myPlayerId) : false

  const completedNoms = Object.values(gameState.nominations).filter(n => n.complete)
  const blockNom = completedNoms
    .filter(n => n.votes.length >= needed)
    .sort((a, b) => b.votes.length !== a.votes.length ? b.votes.length - a.votes.length : b.id.localeCompare(a.id))[0] ?? null

  const myNightLog = gameState.nightLog?.[myPlayerId] ?? []

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  return (
    <div className="screen animate-fade-in">
      {showRoles && <RoleListModal onClose={() => setShowRoles(false)} />}

      {/* 📖 Role list button */}
      <button
        className="fixed top-4 left-4 z-40 w-10 h-10 rounded-full bg-night-card border border-night-border flex items-center justify-center text-muted"
        onClick={() => setShowRoles(true)}
      >📖</button>

      {/* ⚙️ Menu button */}
      <button
        className="fixed top-4 right-4 z-40 w-10 h-10 rounded-full bg-night-card border border-night-border flex items-center justify-center text-muted"
        onClick={() => setShowMenu(true)}
      >⚙️</button>

      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center"
             onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm bg-night-card border-t border-night-border rounded-t-2xl p-6 flex flex-col gap-3"
               onClick={e => e.stopPropagation()}>
            <p className="text-muted text-xs text-center uppercase tracking-widest mb-1">Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>
              ← Leave Game
            </button>
            {amHost && (
              <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>
                ✕ Close Room for Everyone
              </button>
            )}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="w-full max-w-lg flex flex-col gap-4 px-4 py-6 pb-28">

        {/* Role button */}
        <div className="flex justify-end">
          <RolePanelButton myPlayer={myPlayer} nightLog={myNightLog} />
        </div>

        {/* Header */}
        <div className="text-center">
          <p className="text-muted text-xs uppercase tracking-widest">Day {gameState.dayNumber}</p>
          {gameState.killedLastNightIds.length > 0 ? (
            <div className="mt-2">
              <p className="text-blood-light font-gothic text-lg">
                {gameState.killedLastNightIds.map(id => gameState.players[id]?.name).join(', ')}
                {gameState.killedLastNightIds.length === 1 ? ' was' : ' were'} found dead.
              </p>
              {gameState.killedLastNightIds.map(id => {
                const p = gameState.players[id]
                return p ? (
                  <p key={id} className="text-muted text-sm">
                    {p.name} was the <span className="text-parchment">{ROLES[p.role].name}</span>
                  </p>
                ) : null
              })}
            </div>
          ) : (
            <p className="text-good-light font-gothic text-lg mt-2">No one died last night.</p>
          )}
          {gameState.scarletWomanActivatedId && (
            <p className="text-blood-glow text-sm mt-1 animate-pulse">
              ⚠️ The Scarlet Woman has become the Imp!
            </p>
          )}
        </div>

        {/* Discussion timer */}
        <div className="card text-center">
          {timeLeft !== null ? (
            <div>
              <p className="text-muted text-xs mb-1">Discussion time</p>
              <p className={`font-gothic text-4xl font-bold ${timeLeft <= 60 ? 'text-blood-light' : 'text-gold'}`}>
                {formatTime(timeLeft)}
              </p>
            </div>
          ) : amHost ? (
            <div>
              <p className="text-muted text-xs mb-2">Start a timer?</p>
              <div className="flex gap-2 justify-center">
                {[3, 5, 7, 10].map(m => (
                  <button key={m} className="btn-secondary py-1 px-3 text-sm" onClick={() => startTimer(m)}>
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-muted text-sm">⏳ Discussion phase</p>
          )}
        </div>

        {/* Players */}
        <div>
          <p className="text-muted text-xs uppercase tracking-widest mb-2">Alive ({alivePlayers.length})</p>
          <div className="flex flex-wrap gap-2">
            {alivePlayers.map(p => (
              <div key={p.id} className="player-chip player-chip-alive">
                <span>{p.name}</span>
                {p.id === myPlayerId && <span className="text-gold text-xs">(you)</span>}
              </div>
            ))}
          </div>
        </div>

        {deadPlayers.length > 0 && (
          <div>
            <p className="text-muted text-xs uppercase tracking-widest mb-2">Dead ({deadPlayers.length})</p>
            <div className="flex flex-wrap gap-2">
              {deadPlayers.map(p => (
                <div key={p.id} className="player-chip player-chip-dead">
                  <span>{p.name}</span>
                  {!p.ghostVoteUsed && <span className="text-gold/60 text-xs">👻</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* On the block banner */}
        {blockNom && !activeNomination && (
          <div className="card border-blood/40 text-center py-3" style={{ boxShadow: '0 0 16px #8b1a1a33' }}>
            <p className="text-blood-light/60 text-xs uppercase tracking-widest mb-1">On the Block</p>
            <p className="text-blood-light font-gothic text-xl font-bold">
              🔪 {gameState.players[blockNom.nominatedId]?.name}
            </p>
            <p className="text-muted text-xs mt-1">
              {blockNom.votes.length} vote{blockNom.votes.length !== 1 ? 's' : ''} — will be executed at end of day unless someone gets more
            </p>
          </div>
        )}

        {/* Active nomination with voting timer */}
        {activeNomination && (
          <NominationCard
            nomination={activeNomination}
            gameState={gameState}
            myPlayer={myPlayer}
            needed={needed}
            myVotedYes={myVotedYes}
            nomTimeLeft={nomTimeLeft}
            onVote={handleVote}
            busy={busy}
          />
        )}

        {/* Completed nominations (summary only) */}
        {completedNoms.map(n => (
          <div key={n.id} className="card opacity-60">
            <p className="text-muted text-xs">
              {gameState.players[n.nominatorId]?.name} nominated {gameState.players[n.nominatedId]?.name}
              {' — '}{n.votes.length} vote{n.votes.length !== 1 ? 's' : ''}
            </p>
          </div>
        ))}

        {/* Nominate view */}
        {view === 'nominate' && (
          <div className="card flex flex-col gap-3 animate-slide-up">
            <p className="text-gold font-bold">Nominate for execution:</p>
            <div className="flex flex-col gap-2">
              {alivePlayers.filter(p => {
                if (p.id === myPlayerId) return false
                return !Object.values(gameState.nominations).some(n => n.nominatedId === p.id)
              }).map(p => (
                <button
                  key={p.id}
                  className={`py-3 px-4 rounded-xl border text-left touch-manipulation
                    ${selectedTarget === p.id ? 'bg-gold/20 border-gold text-gold' : 'bg-night-surface border-night-border text-parchment'}`}
                  onClick={() => setSelected(p.id === selectedTarget ? null : p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => { setView('main'); setSelected(null) }}>Cancel</button>
              <button className="btn-danger flex-1" disabled={!selectedTarget || busy} onClick={handleNominate}>
                Nominate
              </button>
            </div>
          </div>
        )}

        {/* Slayer view */}
        {view === 'slayer' && (
          <div className="card flex flex-col gap-3 animate-slide-up">
            <p className="text-gold font-bold">🏹 Slayer — Choose your target:</p>
            <p className="text-muted text-sm">If they are the Demon, they die. Use wisely — once per game.</p>
            <div className="flex flex-col gap-2">
              {alivePlayers.filter(p => p.id !== myPlayerId).map(p => (
                <button
                  key={p.id}
                  className={`py-3 px-4 rounded-xl border text-left touch-manipulation
                    ${selectedTarget === p.id ? 'bg-gold/20 border-gold text-gold' : 'bg-night-surface border-night-border text-parchment'}`}
                  onClick={() => setSelected(p.id === selectedTarget ? null : p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => { setView('main'); setSelected(null) }}>Cancel</button>
              <button className="btn-danger flex-1" disabled={!selectedTarget || busy} onClick={handleSlayerShoot}>
                🏹 Shoot!
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom action bar */}
      {view === 'main' && (
        <div className="fixed bottom-0 left-0 right-0 bg-night-surface/95 border-t border-night-border p-4 safe-bottom flex flex-col gap-2">
          {canSlayer && (
            <button className="btn-danger w-full" onClick={() => setView('slayer')}>
              🏹 Slayer Shot
            </button>
          )}
          {canNominate && !activeNomination && (
            <button className="btn-secondary w-full" onClick={() => setView('nominate')}>
              ⚖️ Nominate
            </button>
          )}
          {!myPlayer.alive && !myPlayer.ghostVoteUsed && !activeNomination && (
            <p className="text-gold/70 text-xs text-center">👻 You are dead — you still have your ghost vote to use in a nomination</p>
          )}
          {!myPlayer.alive && myPlayer.ghostVoteUsed && !activeNomination && (
            <p className="text-muted text-xs text-center">👻 You have used your ghost vote</p>
          )}
          {amHost && !activeNomination && (
            <button className="btn-primary w-full" onClick={handleEndDay} disabled={busy}>
              {busy ? 'Processing…' : blockNom
                ? `🔪 Execute ${gameState.players[blockNom.nominatedId]?.name} → Night`
                : '🌙 End Day (no execution) → Night'}
            </button>
          )}
          {!canNominate && myPlayer.alive && !amHost && !canSlayer && (
            <p className="text-muted text-sm text-center">
              {alreadyNominated ? 'You have already nominated today.' : 'Waiting…'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function NominationCard({
  nomination, gameState, myPlayer, needed,
  myVotedYes, nomTimeLeft, onVote, busy
}: {
  nomination: Nomination
  gameState: GameState
  myPlayer: import('../types/game').Player
  needed: number
  myVotedYes: boolean
  nomTimeLeft: number | null
  onVote: (id: string, vote: boolean) => void
  busy: boolean
}) {
  const nominator = gameState.players[nomination.nominatorId]
  const nominated = gameState.players[nomination.nominatedId]
  const locked = nomination.complete || nomTimeLeft === 0

  const canVoteYes = !locked && (myPlayer.alive || (!myPlayer.ghostVoteUsed && !myVotedYes))
  const canVoteNo  = !locked && myPlayer.alive && myVotedYes

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  return (
    <div className="card border-gold/40 flex flex-col gap-3 animate-slide-up"
         style={{ boxShadow: '0 0 20px #c9a84c22' }}>
      <div className="text-center">
        <p className="text-muted text-xs mb-1">Nomination</p>
        <p className="text-parchment">
          <span className="text-gold">{nominator?.name}</span>
          {' → '}
          <span className="text-blood-light font-bold">{nominated?.name}</span>
        </p>
      </div>

      {/* Voting countdown / locked badge */}
      {locked ? (
        <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-night-surface border border-night-border">
          <span className="text-muted text-xs">🔒 Voting closed</span>
        </div>
      ) : nomTimeLeft !== null ? (
        <div className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg border
          ${nomTimeLeft <= 10 ? 'border-blood/60 bg-blood/10' : 'border-gold/30 bg-gold/5'}`}>
          <span className={`font-gothic text-lg font-bold tabular-nums ${nomTimeLeft <= 10 ? 'text-blood-light' : 'text-gold'}`}>
            {formatTime(nomTimeLeft)}
          </span>
          <span className="text-muted text-xs">to vote</span>
        </div>
      ) : null}

      {/* Vote count progress */}
      <div className="text-center">
        <p className="text-gold font-gothic text-3xl font-bold">{nomination.votes.length}</p>
        <p className="text-muted text-sm">of {needed} needed to go on the block</p>
        <div className="w-full bg-night-surface rounded-full h-2 mt-2">
          <div
            className="bg-gold h-2 rounded-full transition-all"
            style={{ width: `${Math.min(100, (nomination.votes.length / needed) * 100)}%` }}
          />
        </div>
        {nomination.votes.length >= needed && (
          <p className="text-gold text-xs mt-1">✓ Threshold met — on the block if no one beats this</p>
        )}
      </div>

      {nomination.votes.length > 0 && (
        <p className="text-muted text-xs text-center">
          Voting execute: {nomination.votes.map(id => gameState.players[id]?.name).join(', ')}
        </p>
      )}

      {/* Alive player voting */}
      {myPlayer.alive && (
        <div className="flex gap-2">
          <button
            className={`flex-1 py-3 rounded-xl border font-bold touch-manipulation transition-all
              ${myVotedYes ? 'bg-gold/20 border-gold text-gold' : 'bg-night-surface border-night-border text-parchment'}
              ${locked ? 'opacity-40 cursor-not-allowed' : ''}`}
            disabled={busy || locked}
            onClick={() => onVote(nomination.id, true)}
          >
            👍 Execute
          </button>
          <button
            className={`flex-1 py-3 rounded-xl border font-bold touch-manipulation transition-all
              ${!myVotedYes ? 'bg-blood/20 border-blood-light/40 text-blood-light' : 'bg-night-surface border-night-border text-muted'}
              ${locked || !canVoteNo ? 'opacity-40 cursor-not-allowed' : ''}`}
            disabled={busy || !canVoteNo}
            onClick={() => onVote(nomination.id, false)}
          >
            👎 Pass
          </button>
        </div>
      )}

      {/* Dead player ghost vote */}
      {!myPlayer.alive && !myPlayer.ghostVoteUsed && !myVotedYes && (
        <div className="flex flex-col gap-1">
          <p className="text-gold/70 text-xs text-center">👻 You have one ghost vote — use it to execute?</p>
          <button
            className={`btn-danger w-full py-3 ${locked ? 'opacity-40 cursor-not-allowed' : ''}`}
            disabled={busy || !canVoteYes}
            onClick={() => onVote(nomination.id, true)}
          >
            👻 Use Ghost Vote — Execute
          </button>
        </div>
      )}

      {!myPlayer.alive && myVotedYes && (
        <p className="text-gold text-xs text-center">👻 You voted to execute — ghost vote used</p>
      )}
      {!myPlayer.alive && myPlayer.ghostVoteUsed && !myVotedYes && (
        <p className="text-muted text-xs text-center">👻 Your ghost vote has already been used</p>
      )}
    </div>
  )
}
