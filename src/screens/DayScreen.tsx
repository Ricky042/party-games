import { useState, useEffect, useRef } from 'react'
import type { useGame } from '../hooks/useGame'
import { addNomination, castVote, resolveVote, endDay, slayerShoot } from '../utils/gameLogic'
import { ROLES } from '../data/roles'
import { votesNeeded } from '../data/setup'
import { GameState, Nomination } from '../types/game'
import { RolePanelButton } from '../components/RolePanel'
import { RoleListModal } from '../components/RoleListModal'
import { HomeIndicator, PLAYER_COLORS, BG_BOTC } from '../components/shared'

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

  const gameStateRef  = useRef(gameState)
  const updateGameRef = useRef(updateGame)
  const amHostRef     = useRef(amHost)
  useEffect(() => { gameStateRef.current  = gameState  }, [gameState])
  useEffect(() => { updateGameRef.current = updateGame }, [updateGame])
  useEffect(() => { amHostRef.current     = amHost     }, [amHost])

  const activeNomination = gameState
    ? Object.values(gameState.nominations).find(n => !n.complete)
    : undefined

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

  const players      = Object.values(gameState.players)
  const seatOrder    = gameState.seatOrder ?? players.map(p => p.id)
  const alivePlayers = players.filter(p => p.alive)
  const deadPlayers  = players.filter(p => !p.alive)
  const needed       = votesNeeded(alivePlayers.length)

  async function startTimer(minutes: number) {
    await updateGame({ dayTimerEndsAt: Date.now() + minutes * 60 * 1000 } as Partial<GameState>)
  }

  async function handleNominate() {
    if (!selectedTarget || !myPlayer || !gameState) return
    setBusy(true)
    const updates = addNomination(gameState, myPlayerId, selectedTarget)
    if (updates) await updateGame(updates as Partial<GameState>)
    setView('main'); setSelected(null); setBusy(false)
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
    setView('main'); setSelected(null); setBusy(false)
  }

  const alreadyNominated = Object.values(gameState.nominations).some(n => n.nominatorId === myPlayerId)
  const canNominate  = myPlayer.alive && !alreadyNominated && !activeNomination
  const canSlayer    = myPlayer.role === 'slayer' && myPlayer.alive && !gameState.slayerUsed
  const myVotedYes   = activeNomination ? activeNomination.votes.includes(myPlayerId) : false

  const completedNoms = Object.values(gameState.nominations).filter(n => n.complete)
  const blockNom = completedNoms
    .filter(n => n.votes.length >= needed)
    .sort((a, b) => b.votes.length !== a.votes.length ? b.votes.length - a.votes.length : b.id.localeCompare(a.id))[0] ?? null

  const myNightLog  = gameState.nightLog?.[myPlayerId] ?? []
  const formatTime  = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  function playerColor(id: string) {
    const idx = seatOrder.indexOf(id)
    return PLAYER_COLORS[(idx >= 0 ? idx : 0) % PLAYER_COLORS.length]
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_BOTC }}>
      {/* Gold top glow */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(201,168,76,.12), transparent 70%)',
      }} />
      {showRoles && <RoleListModal onClose={() => setShowRoles(false)} />}

      {/* Left: roles, Right: menu */}
      <button className="fixed top-[60px] left-4 z-40 w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(28,18,56,.8)', border: '1px solid rgba(201,168,76,.2)' }}
              onClick={() => setShowRoles(true)}>📖</button>
      <button className="fixed top-[60px] right-4 z-40 w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(28,18,56,.8)', border: '1px solid rgba(201,168,76,.2)' }}
              onClick={() => setShowMenu(true)}>⚙️</button>

      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center"
             onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
               style={{ background: '#1c1238', border: '1px solid rgba(201,168,76,.2)' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
            {amHost && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Day header row */}
      <div className="flex items-center justify-between z-10 flex-shrink-0" style={{ padding: '4px 18px' }}>
        <div className="flex items-center gap-2">
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 20, color: 'rgba(201,168,76,.8)', lineHeight: 1 }}>←</span>
          <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#c9a84c', letterSpacing: 1 }}>
            Day Phase
          </span>
        </div>
        <div className="flex items-center gap-3">
          <RolePanelButton myPlayer={myPlayer} nightLog={myNightLog} />
          <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 16, letterSpacing: 2, color: '#e2c97e' }}>
            ☀ DAY {gameState.dayNumber}
          </span>
        </div>
      </div>

      <div className="flex-1 flex flex-col z-10 overflow-y-auto">
      <div className="my-auto flex flex-col gap-4 px-[18px] py-3 pb-32 w-full">
        {/* Death reveal banner */}
        {gameState.killedLastNightIds.length > 0 ? (
          <div className="flex items-center gap-3 rounded-[14px] p-3"
               style={{ background: 'rgba(100,14,14,.18)', border: '1px solid rgba(239,68,68,.22)' }}>
            <div className="flex items-center justify-center flex-shrink-0"
                 style={{ width: 34, height: 34, borderRadius: '50%', background: 'rgba(100,14,14,.5)', fontSize: 18 }}>
              💀
            </div>
            <div>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f0dca0' }}>
                {gameState.killedLastNightIds.map(id => gameState.players[id]?.name).join(', ')}
                {gameState.killedLastNightIds.length === 1 ? ' died last night' : ' died last night'}
              </p>
              {gameState.killedLastNightIds.map(id => {
                const p = gameState.players[id]
                return p ? (
                  <p key={id} style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', fontStyle: 'italic' }}>
                    {p.name} was… <span style={{ color: '#e2c97e', fontStyle: 'normal' }}>The {ROLES[p.role].name}</span>
                  </p>
                ) : null
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-[14px] p-3 text-center" style={{ background: 'rgba(28,18,56,.4)', border: '1px solid rgba(201,168,76,.15)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: 'rgba(201,168,76,.7)' }}>No one died last night</p>
          </div>
        )}

        {gameState.scarletWomanActivatedId && (
          <div className="rounded-[14px] p-3 text-center" style={{ background: 'rgba(100,14,14,.2)', border: '1px solid rgba(239,68,68,.35)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f87171' }} className="animate-pulse">
              ⚠️ The Scarlet Woman has become the Imp!
            </p>
          </div>
        )}

        {/* Discussion timer */}
        <div className="text-center">
          {timeLeft !== null ? (
            <>
              <p className="animate-timer-pulse tabular-nums"
                 style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 44, letterSpacing: 4, color: timeLeft <= 60 ? '#ef4444' : '#e2c97e' }}>
                {formatTime(timeLeft)}
              </p>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>
                Discussion Time
              </p>
            </>
          ) : amHost ? (
            <div className="rounded-[14px] p-4" style={{ background: 'rgba(28,18,56,.4)', border: '1px solid rgba(201,168,76,.2)' }}>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginBottom: 8 }}>Start a timer?</p>
              <div className="flex gap-2 justify-center">
                {[3, 5, 7, 10].map(m => (
                  <button key={m} className="btn-secondary py-1 px-3 text-sm" onClick={() => startTimer(m)}>{m}m</button>
                ))}
              </div>
            </div>
          ) : (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>⏳ Discussion phase</p>
          )}
        </div>

        {/* Alive players */}
        <div>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 2, color: '#8878a8', textTransform: 'uppercase', marginBottom: 7 }}>
            Alive ({alivePlayers.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {alivePlayers.map(p => {
              const color = playerColor(p.id)
              return (
                <div key={p.id}
                     className="flex items-center gap-1.5 px-3"
                     style={{ height: 27, borderRadius: 20, background: color, fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: 'white' }}>
                  {p.name}
                  {p.id === myPlayerId && <span style={{ fontSize: 9, opacity: 0.7 }}>(you)</span>}
                </div>
              )
            })}
          </div>
        </div>

        {deadPlayers.length > 0 && (
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 2, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>
              Dead ({deadPlayers.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {deadPlayers.map(p => (
                <div key={p.id}
                     className="flex items-center gap-1.5 px-3"
                     style={{ height: 27, borderRadius: 20, background: 'rgba(28,18,56,.5)', border: '1px solid rgba(136,120,168,.25)', fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#8878a8', textDecoration: 'line-through' }}>
                  ✝ {p.name}
                  {!p.ghostVoteUsed && <span style={{ textDecoration: 'none', fontSize: 9, color: 'rgba(201,168,76,.5)' }}>👻</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* On the block */}
        {blockNom && !activeNomination && (
          <div className="rounded-[14px] p-4 text-center" style={{ background: 'rgba(100,14,14,.18)', border: '1px solid rgba(239,68,68,.35)', boxShadow: '0 0 16px rgba(139,26,26,.2)' }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: 'rgba(239,68,68,.6)', textTransform: 'uppercase', marginBottom: 4 }}>On the Block</p>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, color: '#f87171' }}>
              🔪 {gameState.players[blockNom.nominatedId]?.name}
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', marginTop: 4 }}>
              {blockNom.votes.length} vote{blockNom.votes.length !== 1 ? 's' : ''} — will be executed at end of day unless someone gets more
            </p>
          </div>
        )}

        {/* Active nomination */}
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
            playerColor={playerColor}
          />
        )}

        {/* Completed nominations */}
        {completedNoms.map(n => (
          <div key={n.id} className="rounded-[14px] p-3" style={{ background: 'rgba(28,18,56,.4)', border: '1px solid rgba(136,120,168,.15)', opacity: 0.65 }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
              {gameState.players[n.nominatorId]?.name} nominated {gameState.players[n.nominatedId]?.name}
              {' — '}{n.votes.length} vote{n.votes.length !== 1 ? 's' : ''}
            </p>
          </div>
        ))}

        {/* Nominate view */}
        {view === 'nominate' && (
          <div className="rounded-[16px] p-4 flex flex-col gap-3"
               style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.25)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#e8d5b0' }}>Nominate for execution:</p>
            <div className="flex flex-col gap-2">
              {alivePlayers.filter(p => {
                if (p.id === myPlayerId) return false
                return !Object.values(gameState.nominations).some(n => n.nominatedId === p.id)
              }).map(p => (
                <button
                  key={p.id}
                  className="py-3 px-4 rounded-[14px] border text-left touch-manipulation transition-all"
                  style={{
                    background: selectedTarget === p.id ? 'rgba(201,168,76,.2)' : 'rgba(14,12,28,.7)',
                    border: `1px solid ${selectedTarget === p.id ? 'rgba(201,168,76,.6)' : 'rgba(136,120,168,.2)'}`,
                    fontFamily: '"Cinzel", Georgia, serif', fontSize: 14,
                    color: selectedTarget === p.id ? '#e2c97e' : '#e8d5b0',
                  }}
                  onClick={() => setSelected(p.id === selectedTarget ? null : p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => { setView('main'); setSelected(null) }}>Cancel</button>
              <button className="btn-danger flex-1" disabled={!selectedTarget || busy} onClick={handleNominate}>Nominate</button>
            </div>
          </div>
        )}

        {/* Slayer view */}
        {view === 'slayer' && (
          <div className="rounded-[16px] p-4 flex flex-col gap-3"
               style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.25)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#e8d5b0' }}>🏹 Slayer — Choose your target:</p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>If they are the Demon, they die. Use wisely — once per game.</p>
            <div className="flex flex-col gap-2">
              {alivePlayers.filter(p => p.id !== myPlayerId).map(p => (
                <button
                  key={p.id}
                  className="py-3 px-4 rounded-[14px] border text-left touch-manipulation transition-all"
                  style={{
                    background: selectedTarget === p.id ? 'rgba(201,168,76,.2)' : 'rgba(14,12,28,.7)',
                    border: `1px solid ${selectedTarget === p.id ? 'rgba(201,168,76,.6)' : 'rgba(136,120,168,.2)'}`,
                    fontFamily: '"Cinzel", Georgia, serif', fontSize: 14,
                    color: selectedTarget === p.id ? '#e2c97e' : '#e8d5b0',
                  }}
                  onClick={() => setSelected(p.id === selectedTarget ? null : p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => { setView('main'); setSelected(null) }}>Cancel</button>
              <button className="btn-danger flex-1" disabled={!selectedTarget || busy} onClick={handleSlayerShoot}>🏹 Shoot!</button>
            </div>
          </div>
        )}
      </div>
      </div>

      {/* Bottom action bar */}
      {view === 'main' && (
        <div className="fixed bottom-0 left-0 right-0 z-20 flex flex-col gap-2 px-[18px] py-[10px]"
             style={{ background: 'rgba(10,6,20,.95)', borderTop: '1px solid rgba(136,120,168,.12)' }}>
          {canSlayer && (
            <button className="btn-danger w-full py-3 rounded-[14px]" onClick={() => setView('slayer')}>
              🏹 Slayer Shot
            </button>
          )}
          {canNominate && !activeNomination && (
            <button
              className="w-full py-3 rounded-[14px] font-bold touch-manipulation"
              style={{ border: '1.5px solid rgba(201,168,76,.45)', color: '#e2c97e', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, background: 'transparent' }}
              onClick={() => setView('nominate')}
            >
              Nominate Player
            </button>
          )}
          {!myPlayer.alive && !myPlayer.ghostVoteUsed && !activeNomination && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(201,168,76,.7)', textAlign: 'center' }}>
              👻 You are dead — you still have your ghost vote to use in a nomination
            </p>
          )}
          {!myPlayer.alive && myPlayer.ghostVoteUsed && !activeNomination && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', textAlign: 'center' }}>
              👻 Your ghost vote has already been used
            </p>
          )}
          {amHost && !activeNomination && (
            <button
              className="w-full py-3 rounded-[14px] font-bold touch-manipulation"
              style={{ border: '1.5px solid rgba(136,120,168,.25)', color: 'rgba(136,120,168,.6)', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, background: 'transparent', width: 'auto' }}
              onClick={handleEndDay}
              disabled={busy}
            >
              {busy ? 'Processing…' : blockNom
                ? `🔪 Execute ${gameState.players[blockNom.nominatedId]?.name} → Night`
                : '🌙 End Day (no execution) → Night'}
            </button>
          )}
          {!canNominate && myPlayer.alive && !amHost && !canSlayer && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', textAlign: 'center' }}>
              {alreadyNominated ? 'You have already nominated today.' : 'Waiting…'}
            </p>
          )}
          <HomeIndicator />
        </div>
      )}

      {view !== 'main' && <HomeIndicator />}
    </div>
  )
}

function NominationCard({
  nomination, gameState, myPlayer, needed,
  myVotedYes, nomTimeLeft, onVote, busy, playerColor
}: {
  nomination: Nomination
  gameState: GameState
  myPlayer: import('../types/game').Player
  needed: number
  myVotedYes: boolean
  nomTimeLeft: number | null
  onVote: (id: string, vote: boolean) => void
  busy: boolean
  playerColor: (id: string) => string
}) {
  const nominator = gameState.players[nomination.nominatorId]
  const nominated = gameState.players[nomination.nominatedId]
  const locked    = nomination.complete || nomTimeLeft === 0

  const canVoteYes = !locked && (myPlayer.alive || (!myPlayer.ghostVoteUsed && !myVotedYes))
  const canVoteNo  = !locked && myPlayer.alive && myVotedYes

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  const nomColor  = playerColor(nomination.nominatorId)
  const accColor  = playerColor(nomination.nominatedId)
  const votePct   = Math.min(100, (nomination.votes.length / needed) * 100)

  return (
    <div className="rounded-[16px] p-4 flex flex-col gap-3"
         style={{ background: 'rgba(201,168,76,.07)', border: '1px solid rgba(201,168,76,.22)', boxShadow: '0 0 20px rgba(201,168,76,.1)' }}>
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Nomination</p>

      {/* Nominator → Accused */}
      <div className="flex items-center gap-2">
        <div className="flex items-center justify-center flex-shrink-0"
             style={{ width: 28, height: 28, borderRadius: '50%', background: nomColor, fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, color: 'white', fontWeight: 700 }}>
          {nominator?.name[0].toUpperCase()}
        </div>
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>nominates</span>
        <div className="flex items-center justify-center flex-shrink-0"
             style={{ width: 28, height: 28, borderRadius: '50%', background: accColor, fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, color: 'white', fontWeight: 700 }}>
          {nominated?.name[0].toUpperCase()}
        </div>
        <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f0dca0', fontWeight: 700 }}>
          {nominated?.name}
        </span>
      </div>

      {/* Voting timer */}
      {locked ? (
        <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-[10px]"
             style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(136,120,168,.2)' }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>🔒 Voting closed</span>
        </div>
      ) : nomTimeLeft !== null ? (
        <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-[10px]"
             style={{ border: `1px solid ${nomTimeLeft <= 10 ? 'rgba(239,68,68,.6)' : 'rgba(201,168,76,.3)'}`, background: nomTimeLeft <= 10 ? 'rgba(239,68,68,.1)' : 'rgba(201,168,76,.05)' }}>
          <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 18, color: nomTimeLeft <= 10 ? '#f87171' : '#c9a84c' }}>
            {formatTime(nomTimeLeft)}
          </span>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>to vote</span>
        </div>
      ) : null}

      {/* Vote progress */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>
            {nomination.votes.length} for · {needed - nomination.votes.length > 0 ? needed - nomination.votes.length : 0} yet to vote
          </span>
          <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, color: '#e2c97e', fontWeight: 700 }}>
            {nomination.votes.length} / {needed}
          </span>
        </div>
        <div className="rounded-[20px]" style={{ height: 7, background: 'rgba(28,18,56,.6)' }}>
          <div className="rounded-[20px] transition-all" style={{ height: 7, width: `${votePct}%`, background: 'linear-gradient(90deg, #c9a84c, #e2c97e)' }} />
        </div>
        {nomination.votes.length >= needed && (
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c', marginTop: 4 }}>
            ✓ Threshold met — on the block if no one beats this
          </p>
        )}
      </div>

      {nomination.votes.length > 0 && (
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', textAlign: 'center' }}>
          Voting execute: {nomination.votes.map(id => gameState.players[id]?.name).join(', ')}
        </p>
      )}

      {/* Alive voting */}
      {myPlayer.alive && (
        <div className="flex gap-2">
          <button
            className={`flex-1 py-3 rounded-[14px] border font-bold touch-manipulation transition-all ${locked ? 'opacity-40 cursor-not-allowed' : ''}`}
            style={{
              background: myVotedYes ? 'rgba(201,168,76,.2)' : 'rgba(14,12,28,.7)',
              border: `1px solid ${myVotedYes ? 'rgba(201,168,76,.6)' : 'rgba(136,120,168,.2)'}`,
              color: myVotedYes ? '#e2c97e' : '#e8d5b0',
              fontFamily: '"Cinzel", Georgia, serif', fontSize: 13,
            }}
            disabled={busy || locked}
            onClick={() => onVote(nomination.id, true)}
          >
            👍 Execute
          </button>
          <button
            className={`flex-1 py-3 rounded-[14px] border font-bold touch-manipulation transition-all ${locked || !canVoteNo ? 'opacity-40 cursor-not-allowed' : ''}`}
            style={{
              background: !myVotedYes ? 'rgba(100,14,14,.2)' : 'rgba(14,12,28,.7)',
              border: `1px solid ${!myVotedYes ? 'rgba(239,68,68,.4)' : 'rgba(136,120,168,.2)'}`,
              color: !myVotedYes ? '#f87171' : '#8878a8',
              fontFamily: '"Cinzel", Georgia, serif', fontSize: 13,
            }}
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
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(201,168,76,.7)', textAlign: 'center' }}>
            👻 You have one ghost vote — use it to execute?
          </p>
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
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c', textAlign: 'center' }}>
          👻 You voted to execute — ghost vote used
        </p>
      )}
      {!myPlayer.alive && myPlayer.ghostVoteUsed && !myVotedYes && (
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', textAlign: 'center' }}>
          👻 Your ghost vote has already been used
        </p>
      )}
    </div>
  )
}
