import { useState, useEffect, useRef } from 'react'
import type { useGame } from '../hooks/useGame'
import { addNomination, castVote, resolveVote, endDay, slayerShoot, resolveMoonchildRevenge, proceedToNight } from '../utils/gameLogic'
import { votesNeeded } from '../data/setup'
import { GameState, Nomination } from '../types/game'
import { RolePanelButton } from '../components/RolePanel'
import { RoleListModal } from '../components/RoleListModal'
import { TownSquare } from '../components/TownSquare'
import { PLAYER_COLORS, SignalTopBar } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

export function DayScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game
  const [view, setView]               = useState<'main' | 'slayer'>('main')
  const [selectedTarget, setSelected] = useState<string | null>(null)
  const [busy, setBusy]               = useState(false)
  const [timeLeft, setTimeLeft]       = useState<number | null>(null)
  const [nomTimeLeft, setNomTimeLeft] = useState<number | null>(null)
  const [showRoles, setShowRoles]     = useState(false)
  const [showSquare, setShowSquare]   = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)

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

  async function handleNominate() {
    if (!selectedTarget || !myPlayer || !gameState) return
    setBusy(true)
    const updates = addNomination(gameState, myPlayerId, selectedTarget)
    if (updates) await updateGame(updates as Partial<GameState>)
    setSelected(null); setBusy(false)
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

  async function handleMoonchildDayRevenge(targetId: string) {
    if (!gameState) return
    setBusy(true)
    const updates = resolveMoonchildRevenge(gameState, targetId)
    await updateGame(updates as Partial<GameState>)
    setSelected(null); setBusy(false)
  }

  async function handleSlayerShoot() {
    if (!selectedTarget || !gameState) return
    setBusy(true)
    const updates = slayerShoot(gameState, myPlayerId, selectedTarget)
    await updateGame(updates as Partial<GameState>)
    setView('main'); setSelected(null); setBusy(false)
  }

  async function handleProceedToNight() {
    if (!gameState || busy) return
    setBusy(true)
    try {
      await updateGame(proceedToNight(gameState) as Partial<GameState>)
    } finally { setBusy(false) }
  }

  const survivedPending = gameState.survivedExecutionPending ?? false
  const survivedName = gameState.survivedExecutionId ? gameState.players[gameState.survivedExecutionId]?.name : null

  const moonchildPending    = gameState.moonchildRevengePending ?? false
  const isMoonchildRevenge  = moonchildPending && myPlayer.role === 'moonchild'

  const alreadyNominated = Object.values(gameState.nominations).some(n => n.nominatorId === myPlayerId)
  const canNominate  = myPlayer.alive && !alreadyNominated && !activeNomination && !moonchildPending
  const canSlayer    = myPlayer.role === 'slayer' && myPlayer.alive && !gameState.slayerUsed
  const myVotedYes   = activeNomination ? activeNomination.votes.includes(myPlayerId) : false

  const completedNoms = Object.values(gameState.nominations).filter(n => n.complete)
  const blockNom = completedNoms
    .filter(n => n.votes.length >= needed)
    .sort((a, b) => b.votes.length !== a.votes.length ? b.votes.length - a.votes.length : a.id.localeCompare(b.id))[0] ?? null

  const myNightLog  = gameState.nightLog?.[myPlayerId] ?? []
  const formatTime  = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  function playerColor(id: string) {
    const idx = seatOrder.indexOf(id)
    return PLAYER_COLORS[(idx >= 0 ? idx : 0) % PLAYER_COLORS.length]
  }

  return (
    <div className="h-dvh overflow-hidden flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)' }}>
      {showRoles && <RoleListModal onClose={() => setShowRoles(false)} script={gameState.script} playerCount={players.length} />}

      <div className="flex-shrink-0 pt-3">
        <SignalTopBar game="BOTC" phase={`Day ${gameState.dayNumber}`} right={activeNomination ? 'Voting' : 'Discussion'} rightGold={!!activeNomination} />
      </div>

      {/* Hero discussion timer — dominates when active, hidden during voting */}
      {timeLeft !== null && !activeNomination && (
        <div className="flex-1 flex flex-col items-center justify-center">
          <p className="animate-timer-pulse tabular-nums"
             style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 'clamp(56px, 18.6vw, 80px)', letterSpacing: 2, color: timeLeft <= 60 ? '#ef4444' : '#f0dca0', lineHeight: 1 }}>
            {formatTime(timeLeft)}
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: '#8878a8', marginTop: 6, textTransform: 'uppercase' }}>
            Discussion
          </p>
        </div>
      )}

      <div className={`flex flex-col z-10 overflow-y-auto ${timeLeft !== null && !activeNomination ? 'flex-shrink-0 max-h-[60vh]' : 'flex-1 min-h-0'}`}>
      <div className="flex flex-col gap-4 px-[18px] py-3 pb-32 w-full">
        {/* Role buttons row */}
        <div className="flex justify-between items-center gap-2">
          <button onClick={() => setShowRoles(true)} className="px-3 py-1.5 rounded-full border border-night-border bg-night-card text-parchment/70 text-xs font-medium flex-shrink-0">🎭 All Roles</button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSquare(s => !s)}
              className="px-3 py-1.5 rounded-full border text-xs font-medium flex-shrink-0 touch-manipulation"
              style={{
                borderColor: showSquare ? 'rgba(201,168,76,.5)' : 'rgba(255,255,255,.1)',
                background:  showSquare ? 'rgba(201,168,76,.1)' : 'rgba(255,255,255,.03)',
                color:       showSquare ? '#c9a84c' : 'rgba(232,213,176,.5)',
              }}
            >
              {showSquare ? '☰ List' : '⭕ Square'}
            </button>
            <RolePanelButton myPlayer={myPlayer} nightLog={myNightLog} />
          </div>
        </div>
        {/* Death reveal banner */}
        {gameState.killedLastNightIds.length > 0 ? (
          <div className="flex items-center gap-3 rounded-[14px] p-3"
               style={{ background: 'rgba(100,14,14,.15)', border: '1px solid rgba(239,68,68,.18)' }}>
            <div className="flex items-center justify-center flex-shrink-0"
                 style={{ width: 34, height: 34, borderRadius: '50%', background: 'rgba(100,14,14,.5)', fontSize: 18 }}>
              💀
            </div>
            <div>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f0dca0' }}>
                {gameState.killedLastNightIds.map(id => gameState.players[id]?.name).join(', ')}
                {' died last night'}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-[14px] p-3 text-center" style={{ background: 'rgba(255,255,255,.02)', border: '1px solid rgba(255,255,255,.05)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#8878a8' }}>No one died last night</p>
          </div>
        )}


        {/* Town square OR player lists */}
        {showSquare ? (
          <TownSquare
            players={gameState.players}
            seatOrder={seatOrder}
            onBlockId={blockNom?.nominatedId ?? null}
            activeNomId={activeNomination?.nominatedId ?? null}
            activeNominatorId={activeNomination?.nominatorId ?? null}
          />
        ) : null}

        {/* Alive players */}
        <div style={{ display: showSquare ? 'none' : undefined }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 7 }}>
            Alive ({alivePlayers.length})
          </p>
          <div className="flex flex-col gap-1.5">
            {alivePlayers.map(p => {
              const alreadyNominatedThisPlayer = Object.values(gameState.nominations).some(n => n.nominatedId === p.id)
              const isMe = p.id === myPlayerId
              const isSelectable = canNominate && !isMe && !alreadyNominatedThisPlayer && !activeNomination
              const isSelected = selectedTarget === p.id
              const rowStyle: React.CSSProperties = {
                display: 'flex', alignItems: 'center', height: 40, padding: '0 12px',
                borderRadius: 8, borderLeft: `3px solid ${isSelected ? '#c9a84c' : playerColor(p.id)}`,
                background: isSelected ? 'rgba(201,168,76,.12)' : 'rgba(255,255,255,.025)',
                width: '100%', textAlign: 'left',
              }
              const inner = (
                <>
                  <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: isSelected ? '#e2c97e' : '#e8d5b0', flex: 1 }}>
                    {p.name}
                    {isMe && <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: '#8878a8' }}> (you)</span>}
                  </span>
                  {alreadyNominatedThisPlayer && (
                    <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: 'rgba(136,120,168,.45)' }}>nominated</span>
                  )}
                </>
              )
              return isSelectable ? (
                <button key={p.id} className="touch-manipulation" style={rowStyle}
                  onClick={() => setSelected(p.id === selectedTarget ? null : p.id)}>
                  {inner}
                </button>
              ) : (
                <div key={p.id} style={rowStyle}>{inner}</div>
              )
            })}
          </div>
        </div>

        {deadPlayers.length > 0 && !showSquare && (
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>
              Dead ({deadPlayers.length})
            </p>
            <div className="flex flex-col gap-1.5">
              {deadPlayers.map(p => {
                const alreadyNominatedThisDead = Object.values(gameState.nominations).some(n => n.nominatedId === p.id)
                const isMe = p.id === myPlayerId
                // In BMR dead players can be nominated (Zombuul mechanic)
                const isSelectableDead = gameState.script === 'badMoonRising' && canNominate && !isMe && !alreadyNominatedThisDead
                const isSelected = selectedTarget === p.id
                const rowStyle: React.CSSProperties = {
                  display: 'flex', alignItems: 'center', height: 40, padding: '0 12px',
                  borderRadius: 8,
                  borderLeft: `3px solid ${isSelected ? '#c9a84c' : playerColor(p.id)}`,
                  background: isSelected ? 'rgba(201,168,76,.12)' : 'rgba(255,255,255,.025)',
                  opacity: isSelected ? 1 : isSelectableDead ? 0.75 : 0.5,
                  width: '100%', textAlign: 'left',
                }
                const inner = (
                  <>
                    <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: isSelected ? '#e2c97e' : '#8878a8', flex: 1, textDecoration: 'line-through' }}>
                      ✝ {p.name}{isMe && <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: '#8878a8', textDecoration: 'none' }}> (you)</span>}
                    </span>
                    {alreadyNominatedThisDead
                      ? <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: 'rgba(136,120,168,.45)' }}>nominated</span>
                      : !p.ghostVoteUsed && <span style={{ fontSize: 11, color: 'rgba(201,168,76,.6)' }}>👻</span>}
                  </>
                )
                return isSelectableDead ? (
                  <button key={p.id} className="touch-manipulation" style={rowStyle}
                    onClick={() => setSelected(p.id === selectedTarget ? null : p.id)}>
                    {inner}
                  </button>
                ) : (
                  <div key={p.id} style={rowStyle}>{inner}</div>
                )
              })}
            </div>
          </div>
        )}

        {/* Moonchild day-revenge — executed Moonchild chooses a final target */}
        {moonchildPending && (
          <div className="rounded-[16px] p-4 flex flex-col gap-3"
               style={{ background: 'rgba(100,14,14,.15)', border: '1px solid rgba(239,68,68,.35)', boxShadow: '0 0 16px rgba(139,26,26,.2)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#f87171' }}>
              ☠ Moonchild's Last Curse
            </p>
            {isMoonchildRevenge ? (
              <>
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
                  You were executed. Choose a player — if they are Good, they die with you.
                </p>
                <div className="flex flex-col gap-2">
                  {alivePlayers.map(p => (
                    <button
                      key={p.id}
                      className="py-3 px-4 rounded-[14px] border text-left touch-manipulation transition-all"
                      style={{
                        background: selectedTarget === p.id ? 'rgba(239,68,68,.2)' : 'rgba(12,11,16,.9)',
                        border: `1px solid ${selectedTarget === p.id ? 'rgba(239,68,68,.6)' : 'rgba(136,120,168,.2)'}`,
                        fontFamily: '"Cinzel", Georgia, serif', fontSize: 14,
                        color: selectedTarget === p.id ? '#f87171' : '#e8d5b0',
                      }}
                      onClick={() => setSelected(p.id === selectedTarget ? null : p.id)}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
                <button
                  className="btn-danger w-full py-3"
                  disabled={!selectedTarget || busy}
                  onClick={() => { if (selectedTarget) handleMoonchildDayRevenge(selectedTarget) }}
                >
                  {busy ? 'Cursing…' : selectedTarget ? `☠ Curse ${gameState.players[selectedTarget]?.name}` : 'Choose a target first'}
                </button>
              </>
            ) : (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
                ☠ Moonchild is choosing their final target… waiting before night falls.
              </p>
            )}
          </div>
        )}

        {/* On the block */}
        {blockNom && !activeNomination && (
          <div className="rounded-[14px] p-4 text-center" style={{ background: 'rgba(100,14,14,.15)', border: '1px solid rgba(239,68,68,.3)', boxShadow: '0 0 16px rgba(139,26,26,.2)' }}>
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
          <div key={n.id} className="rounded-[14px] p-3" style={{ background: 'rgba(255,255,255,.02)', border: '1px solid rgba(255,255,255,.05)', opacity: 0.4 }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
              {gameState.players[n.nominatorId]?.name} nominated {gameState.players[n.nominatedId]?.name}
              {' — '}{n.votes.length} vote{n.votes.length !== 1 ? 's' : ''}
            </p>
          </div>
        ))}

        {/* Slayer view */}
        {view === 'slayer' && (
          <div className="rounded-[16px] p-4 flex flex-col gap-3"
               style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.07)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#e8d5b0' }}>🏹 Slayer — Choose your target:</p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>If they are the Demon, they die. Use wisely — once per game.</p>
            <div className="flex flex-col gap-2">
              {alivePlayers.filter(p => p.id !== myPlayerId).map(p => (
                <button
                  key={p.id}
                  className="py-3 px-4 rounded-[14px] border text-left touch-manipulation transition-all"
                  style={{
                    background: selectedTarget === p.id ? 'rgba(201,168,76,.2)' : 'rgba(12,11,16,.9)',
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

        {/* Leave link — inside scroll so it's always reachable */}
        <div className="text-center pt-2">
          <button
            className="touch-manipulation py-1 px-4"
            style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.35)' }}
            onClick={() => setConfirmLeave(true)}
          >
            Leave Game
          </button>
        </div>
      </div>
      </div>

      {/* Bottom action bar */}
      {view === 'main' && (
        <div className="fixed bottom-0 left-0 right-0 z-20 flex flex-col gap-2 px-[18px] py-[10px]"
             style={{ background: 'rgba(12,11,16,.97)', borderTop: '1px solid rgba(255,255,255,.06)', paddingBottom: 'max(env(safe-area-inset-bottom), 10px)' }}>
          {canSlayer && (
            <button className="btn-danger w-full py-3 rounded-[14px]" onClick={() => setView('slayer')}>
              🏹 Slayer Shot
            </button>
          )}
          {canNominate && !activeNomination && (
            selectedTarget ? (
              <div className="flex gap-2">
                <button className="btn-secondary py-3 px-5 flex-shrink-0 touch-manipulation" onClick={() => setSelected(null)}>Cancel</button>
                <button
                  className="flex-1 py-3 rounded-[14px] font-bold touch-manipulation"
                  style={{ border: '1.5px solid rgba(201,168,76,.6)', color: '#e2c97e', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, background: 'rgba(201,168,76,.1)' }}
                  disabled={busy}
                  onClick={handleNominate}
                >
                  {busy ? 'Nominating…' : `Nominate ${gameState.players[selectedTarget]?.name}`}
                </button>
              </div>
            ) : (
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: 'rgba(201,168,76,.45)', textAlign: 'center' }}>
                Tap a player above to nominate
              </p>
            )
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
          {survivedPending && survivedName && (
            <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(255,200,50,.1)', border: '1px solid rgba(255,200,50,.35)' }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 15, color: '#f0dca0', fontWeight: 700 }}>
                ⚖️ {survivedName} was put to the vote — but did not die.
              </p>
              {amHost && (
                <button
                  className="btn-primary mt-4 w-full"
                  onClick={handleProceedToNight}
                  disabled={busy}
                >
                  {busy ? 'Transitioning…' : '🌙 Continue to Night'}
                </button>
              )}
              {!amHost && (
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 8 }}>
                  Waiting for host to continue…
                </p>
              )}
            </div>
          )}
          {!survivedPending && amHost && !activeNomination && (
            <button
              className="w-full py-3 rounded-[14px] font-bold touch-manipulation"
              style={{ border: '1.5px solid rgba(136,120,168,.2)', color: moonchildPending ? '#f87171' : 'rgba(136,120,168,.6)', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, background: 'transparent', width: 'auto', opacity: moonchildPending ? 0.5 : 1 }}
              onClick={handleEndDay}
              disabled={busy || moonchildPending}
            >
              {busy ? 'Processing…' : moonchildPending ? '☠ Moonchild is choosing…' : blockNom
                ? `🔪 Execute ${gameState.players[blockNom.nominatedId]?.name} → Night`
                : '🌙 End Day (no execution) → Night'}
            </button>
          )}
          {!canNominate && myPlayer.alive && !amHost && !canSlayer && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', textAlign: 'center' }}>
              {alreadyNominated ? 'You have already nominated today.' : 'Waiting…'}
            </p>
          )}
        </div>
      )}

      {/* Leave confirmation modal */}
      {confirmLeave && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6" onClick={() => setConfirmLeave(false)}>
          <div className="w-full max-w-xs rounded-[22px] p-6 flex flex-col gap-4 text-center"
               style={{ background: '#16121e', border: '1px solid rgba(255,255,255,.08)' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 15, color: '#e8d5b0' }}>
              {amHost ? 'Close the room for everyone?' : 'Leave the game?'}
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
              {amHost ? 'All players will be returned to the main menu.' : 'You can rejoin with the room code.'}
            </p>
            <div className="flex gap-2">
              <button className="flex-1 py-3 rounded-[14px] touch-manipulation"
                      style={{ border: '1px solid rgba(201,168,76,.4)', color: '#e2c97e', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
                      onClick={() => setConfirmLeave(false)}>Cancel</button>
              <button className="flex-1 py-3 rounded-[14px] touch-manipulation"
                      style={{ background: 'rgba(139,26,26,.4)', border: '1px solid rgba(239,68,68,.4)', color: '#f87171', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
                      onClick={() => amHost ? closeRoom() : leaveGame()}>
                {amHost ? 'Close Room' : 'Leave'}
              </button>
            </div>
          </div>
        </div>
      )}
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
         style={{ background: 'rgba(201,168,76,.06)', border: '1px solid rgba(201,168,76,.22)', boxShadow: '0 0 20px rgba(201,168,76,.1)' }}>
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
             style={{ background: 'rgba(12,11,16,.9)', border: '1px solid rgba(136,120,168,.2)' }}>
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
        <div className="rounded-[20px]" style={{ height: 7, background: 'rgba(255,255,255,.06)' }}>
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
              background: myVotedYes ? 'rgba(201,168,76,.2)' : 'rgba(12,11,16,.9)',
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
              background: !myVotedYes ? 'rgba(100,14,14,.2)' : 'rgba(12,11,16,.9)',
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
