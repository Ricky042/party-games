import { useState, useEffect, useRef } from 'react'
import type { useGame } from '../hooks/useGame'
import { addNomination, castVote, resolveVote, endDay, slayerShoot, resolveMoonchildRevenge, proceedToNight, installNeuromodTier, recyclerStrip } from '../utils/gameLogic'
import { votesNeeded } from '../data/setup'
import { GameState, Nomination } from '../types/game'
import type { Player } from '../types/game'
import { PLAYER_COLORS, SignalTopBar, HudBar } from '../components/shared'
import { PREY, PREY_FONT_DISPLAY } from '../components/preyShared'

type GameHook = ReturnType<typeof useGame>

// ── Interactive Seating Circle ────────────────────────────────────────────────

interface CircleProps {
  gameState: GameState
  seatOrder: string[]
  myPlayerId: string
  selectedTarget: string | null
  canNominate: boolean
  blockNom: Nomination | null
  activeNomination: Nomination | undefined
  onSelect: (id: string | null) => void
}

function InteractiveCircle({ gameState, seatOrder, myPlayerId, selectedTarget, canNominate, blockNom, activeNomination, onSelect }: CircleProps) {
  const players = gameState.players
  const count = seatOrder.length
  const r = 120
  const DISK = 24
  const CX = 177, CY = 155

  return (
    <svg viewBox="0 0 354 320" style={{ width: '100%', height: 'auto', maxHeight: 'min(310px, 37dvh)', display: 'block' }}>
        {/* Seating ring */}
        <circle cx={CX} cy={CY} r={r} fill="none" stroke="rgba(201,168,76,.1)" strokeWidth={1} />
        <circle cx={CX} cy={CY} r={r} fill="none" stroke="rgba(201,168,76,.22)" strokeWidth={1.5} strokeDasharray="8 6" opacity={0.5} />
        {seatOrder.map((id, i) => {
          const angle = (i / count) * 2 * Math.PI - Math.PI / 2
          const x = CX + r * Math.cos(angle)
          const y = CY + r * Math.sin(angle)
          const p = players[id]
          if (!p) return null
          const color = PLAYER_COLORS[i % PLAYER_COLORS.length]
          const isDead = !p.alive
          const isMe = id === myPlayerId
          const alreadyNominated = Object.values(gameState.nominations).some(n => n.nominatedId === id)
          // Dead players can be nominated too (Zombuul's fake-death mechanic; a no-op for anyone else)
          const isSelectableDead = canNominate && !isMe && !alreadyNominated && isDead
          const isSelectable = canNominate && !isMe && !alreadyNominated && !activeNomination && (!isDead || isSelectableDead)
          const isSelected = selectedTarget === id
          const isBlock = blockNom?.nominatedId === id
          const isActiveNominated = activeNomination?.nominatedId === id
          const isActiveNominator = activeNomination?.nominatorId === id

          const opacity = isDead ? 0.4 : 1

          return (
            <g
              key={id}
              onClick={() => isSelectable ? onSelect(id === selectedTarget ? null : id) : undefined}
              style={{ cursor: isSelectable ? 'pointer' : 'default', opacity }}
            >
              {/* Gold glow ring if selected */}
              {isSelected && (
                <circle cx={x} cy={y} r={DISK + 5} fill="none" stroke="#c9a84c" strokeWidth={2.5} opacity={0.85} />
              )}
              {/* Block ring */}
              {isBlock && !isSelected && (
                <circle cx={x} cy={y} r={DISK + 5} fill="none" stroke="#ef4444" strokeWidth={2} opacity={0.7} />
              )}
              {/* Active nom rings */}
              {isActiveNominated && (
                <circle cx={x} cy={y} r={DISK + 5} fill="none" stroke="#f59e0b" strokeWidth={2.5} opacity={0.85} />
              )}
              {isActiveNominator && (
                <circle cx={x} cy={y} r={DISK + 5} fill="none" stroke="#3b82f6" strokeWidth={2} opacity={0.7} />
              )}
              {/* Player disk */}
              <circle cx={x} cy={y} r={DISK} fill={color} stroke="rgba(255,255,255,.18)" strokeWidth={1.5} />
              {/* Initial */}
              <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle"
                fontSize={15} fontWeight="bold" fontFamily='"Cinzel",Georgia,serif' fill="white">
                {p.name[0].toUpperCase()}
              </text>
              {/* Dead cross */}
              {isDead && (
                <text x={x} y={y - DISK - 4} textAnchor="middle" dominantBaseline="middle"
                  fontSize={10} fill="rgba(136,120,168,.8)">✝</text>
              )}
              {/* Nominated label */}
              {alreadyNominated && !isDead && (
                <text x={x} y={y + DISK + 10} textAnchor="middle" dominantBaseline="middle"
                  fontSize={7} fill="rgba(136,120,168,.5)" fontFamily='Georgia,serif'>nom</text>
              )}
              {/* Name label */}
              <text
                x={x}
                y={y + DISK + (alreadyNominated && !isDead ? 22 : 13)}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={9}
                fontFamily='"Cinzel",Georgia,serif'
                fill={isSelected ? '#e2c97e' : 'rgba(232,213,176,.85)'}
              >
                {p.name.length > 8 ? p.name.slice(0, 7) + '…' : p.name}
              </text>
            </g>
          )
        })}
    </svg>
  )
}

// ── NominationView Props ──────────────────────────────────────────────────────

interface NominationViewProps {
  nomination: Nomination
  gameState: GameState
  myPlayer: Player
  needed: number
  myVotedYes: boolean
  nomTimeLeft: number | null
  blockNom: Nomination | null
  busy: boolean
  amHost: boolean
  playerColor: (id: string) => string
  onVote: (id: string, vote: boolean) => void
  onEndDay: () => void
}

export function DayScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game
  const [view, setView]               = useState<'main' | 'slayer' | 'recycler'>('main')
  const [selectedTarget, setSelected] = useState<string | null>(null)
  const [busy, setBusy]               = useState(false)
  const [timeLeft, setTimeLeft]       = useState<number | null>(null)
  const [nomTimeLeft, setNomTimeLeft] = useState<number | null>(null)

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

  async function handleInstall() {
    if (!gameState || !canInstall) return
    setBusy(true)
    const updates = installNeuromodTier(gameState, myPlayerId)
    await updateGame(updates as Partial<GameState>)
    setBusy(false)
  }

  async function handleRecyclerStrip() {
    if (!selectedTarget || !gameState) return
    setBusy(true)
    const updates = recyclerStrip(gameState, myPlayerId, selectedTarget)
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

  const moonchildPending      = gameState.moonchildRevengePending ?? false
  const moonchildChosenId     = gameState.moonchildChosenTargetId ?? null
  const isMoonchildRevenge    = moonchildPending && myPlayer.role === 'moonchild'

  const alreadyNominated = Object.values(gameState.nominations).some(n => n.nominatorId === myPlayerId)
  const canNominate  = myPlayer.alive && !alreadyNominated && !activeNomination && !moonchildPending
  const canSlayer    = myPlayer.role === 'slayer' && myPlayer.alive && !gameState.slayerUsed
  const isPrey       = gameState.script === 'prey'
  const isLockedOut  = (gameState.custodianLockedIds ?? []).includes(myPlayerId)
  const installCost  = (gameState.custodianDiscountIds ?? []).includes(myPlayerId) ? 0 : 1
  const canInstall   = isPrey && myPlayer.alive && (myPlayer.installedTier ?? 0) < 3 && !isLockedOut && (myPlayer.neuromodCurrency ?? 0) >= installCost
  const canRecycler  = isPrey && myPlayer.role === 'recycler' && myPlayer.alive && !gameState.recyclerUsed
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

  // ── NOMINATION OVERLAY ───────────────────────────────────────────────────────
  if (activeNomination) {
    return (
      <div className="h-dvh overflow-hidden flex flex-col" style={{ background: gameState.script === 'prey' ? PREY.bgB : '#0c0b10', paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="flex-shrink-0 pt-3">
          <SignalTopBar
            game="BOTC"
            playerName={myPlayer.name}
            phase={`Day ${gameState.dayNumber} · Nominating`}
            rightElement={nomTimeLeft !== null ? (
              <div style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(239,68,68,.5)', background: 'rgba(239,68,68,.1)' }}>
                <span style={{ fontFamily: '"Cinzel",serif', fontSize: 12, fontWeight: 700, color: '#f87171' }}>{formatTime(nomTimeLeft)}</span>
              </div>
            ) : undefined}
          />
        </div>
        <NominationView
          nomination={activeNomination}
          gameState={gameState}
          myPlayer={myPlayer}
          needed={needed}
          myVotedYes={myVotedYes}
          nomTimeLeft={nomTimeLeft}
          blockNom={blockNom}
          busy={busy}
          playerColor={playerColor}
          onVote={handleVote}
        />
        <HudBar myPlayer={myPlayer} nightLog={myNightLog} gameState={gameState} amHost={amHost} onLeave={leaveGame} onCloseRoom={closeRoom} />
      </div>
    )
  }

  // ── MAIN DAY VIEW ────────────────────────────────────────────────────────────
  return (
    <div className="h-dvh overflow-hidden flex flex-col" style={{ background: gameState.script === 'prey' ? PREY.bgB : '#0c0b10', paddingTop: 'env(safe-area-inset-top)' }}>

      <div className="flex-shrink-0 pt-3">
        <SignalTopBar game="BOTC" playerName={myPlayer.name} phase={`Day ${gameState.dayNumber}`} right="Discussion" rightGold={false} />
      </div>

      {/* Hero discussion timer */}
      {timeLeft !== null && (
        <div className="flex-shrink-0 flex flex-col items-center" style={{ padding: '10px 20px 2px' }}>
          <p className="animate-timer-pulse tabular-nums"
             style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 'clamp(48px, 15vw, 64px)', letterSpacing: 2, color: timeLeft <= 60 ? '#ef4444' : '#f0dca0', lineHeight: 1 }}>
            {formatTime(timeLeft)}
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 4, color: '#8878a8', marginTop: 4, textTransform: 'uppercase' }}>
            Discussion
          </p>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col z-10 overflow-y-auto">
      <div className="flex flex-col gap-2 px-[18px] pt-1 pb-2 w-full">

        {/* Interactive seating circle */}
        {view === 'main' && (
          <InteractiveCircle
            gameState={gameState}
            seatOrder={seatOrder}
            myPlayerId={myPlayerId}
            selectedTarget={selectedTarget}
            canNominate={canNominate}
            blockNom={blockNom}
            activeNomination={activeNomination}
            onSelect={setSelected}
          />
        )}

        {/* Nomination info bar */}
        {selectedTarget && canNominate && view === 'main' && (
          <div style={{ padding: '10px 16px', borderRadius: 14, background: 'rgba(201,168,76,.1)', border: '1px solid rgba(201,168,76,.3)', display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 14, color: '#e2c97e', flex: 1 }}>
              {gameState.players[selectedTarget]?.name}
            </span>
            <button
              onClick={handleNominate}
              disabled={busy}
              style={{ background: 'rgba(201,168,76,.85)', color: '#16101f', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 13, padding: '8px 18px', borderRadius: 10, border: 'none', cursor: 'pointer' }}
            >
              {busy ? 'Nominating…' : 'Nominate →'}
            </button>
            <button onClick={() => setSelected(null)} style={{ color: '#8878a8', fontFamily: 'Georgia,serif', fontSize: 12, background: 'none', border: 'none', padding: 4, cursor: 'pointer' }}>✕</button>
          </div>
        )}

        {/* Prompt to tap when can nominate but nothing selected */}
        {canNominate && !selectedTarget && !activeNomination && view === 'main' && (
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: 'rgba(201,168,76,.45)', textAlign: 'center' }}>
            Tap a player above to nominate
          </p>
        )}

        {/* Ghost vote reminders */}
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
        {!canNominate && myPlayer.alive && !amHost && !canSlayer && (
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', textAlign: 'center' }}>
            {alreadyNominated ? 'You have already nominated today.' : 'Waiting…'}
          </p>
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

        {/* Moonchild curse announcement — shown to ALL players after choice is made */}
        {!moonchildPending && moonchildChosenId && (
          <div className="rounded-[14px] p-4 text-center" style={{ background: 'rgba(100,14,14,.12)', border: '1px solid rgba(239,68,68,.3)' }}>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: 'rgba(239,68,68,.55)', textTransform: 'uppercase', marginBottom: 4 }}>Moonchild's Final Curse</p>
            <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 15, color: '#f87171', fontWeight: 700 }}>
              ☠ {gameState.players[moonchildChosenId]?.name ?? '?'}
            </p>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#8878a8', marginTop: 4 }}>
              {gameState.moonchildChosenTargetWasGood ? 'was good — the curse may claim them tonight.' : 'was not good — they are safe.'}
            </p>
          </div>
        )}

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

        {/* Slayer shot button */}
        {canSlayer && view === 'main' && (
          <button className="btn-danger w-full py-3 rounded-[14px]" onClick={() => setView('slayer')}>
            🏹 Slayer Shot
          </button>
        )}

        {/* Recycler view (Prey) */}
        {view === 'recycler' && (
          <div className="rounded-[16px] p-4 flex flex-col gap-3"
               style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.07)' }}>
            <p style={{ fontFamily: PREY_FONT_DISPLAY, fontSize: 14, color: '#e8d5b0' }}>♻ Recycler — Choose your target:</p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>Strips all of their installed tiers, no refund. Once per game.</p>
            <div className="flex flex-col gap-2">
              {alivePlayers.map(p => (
                <button
                  key={p.id}
                  className="py-3 px-4 rounded-[14px] border text-left touch-manipulation transition-all"
                  style={{
                    background: selectedTarget === p.id ? 'rgba(201,162,39,.2)' : 'rgba(12,11,16,.9)',
                    border: `1px solid ${selectedTarget === p.id ? 'rgba(201,162,39,.6)' : 'rgba(136,120,168,.2)'}`,
                    fontFamily: '"Cinzel", Georgia, serif', fontSize: 14,
                    color: selectedTarget === p.id ? PREY.brass : '#e8d5b0',
                  }}
                  onClick={() => setSelected(p.id === selectedTarget ? null : p.id)}
                >
                  {p.name} (tier {p.installedTier ?? 0})
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => { setView('main'); setSelected(null) }}>Cancel</button>
              <button className="btn-danger flex-1" disabled={!selectedTarget || busy} onClick={handleRecyclerStrip}>♻ Strip!</button>
            </div>
          </div>
        )}

        {/* Recycler / Install buttons (Prey) */}
        {isPrey && view === 'main' && (
          <div className="flex flex-col gap-2">
            {canInstall && (
              <button
                onClick={handleInstall}
                disabled={busy}
                className="w-full touch-manipulation active:scale-[.97] transition-transform"
                style={{ height: 48, borderRadius: 14, background: `linear-gradient(145deg, ${PREY.brassLight}, ${PREY.brassDeep})`, color: PREY.ink, fontFamily: PREY_FONT_DISPLAY, fontSize: 15, letterSpacing: 1 }}
              >
                ⬆ Install Neuromod (tier {myPlayer.installedTier ?? 0} → {(myPlayer.installedTier ?? 0) + 1}, costs {installCost})
              </button>
            )}
            {canRecycler && (
              <button className="btn-danger w-full py-3 rounded-[14px]" onClick={() => setView('recycler')}>
                ♻ Recycler Strip
              </button>
            )}
          </div>
        )}

      </div>
      </div>

      {/* Bottom section — always visible above HudBar */}
      <div className="flex-shrink-0 flex flex-col gap-2 px-[18px]" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom) + 8px)', paddingTop: 4 }}>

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

        {/* Survived execution pending */}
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

        {/* Host end day button */}
        {amHost && !activeNomination && !survivedPending && (
          <button
            onClick={handleEndDay}
            disabled={busy || moonchildPending}
            style={{
              width: '100%', padding: '14px 0', borderRadius: 14,
              border: '1.5px solid rgba(136,120,168,.25)',
              color: moonchildPending ? '#f87171' : 'rgba(136,120,168,.7)',
              fontFamily: '"Cinzel",Georgia,serif', fontSize: 13,
              background: 'transparent', cursor: busy || moonchildPending ? 'not-allowed' : 'pointer',
              opacity: moonchildPending ? 0.5 : 1,
            }}
          >
            {busy ? 'Processing…' : moonchildPending ? '☠ Moonchild is choosing…'
              : blockNom ? `🔪 Execute ${gameState.players[blockNom.nominatedId]?.name} → Night`
              : '🌙 End Day (no execution) → Night'}
          </button>
        )}

      </div>

      <HudBar
        myPlayer={myPlayer}
        nightLog={myNightLog}
        gameState={gameState}
        amHost={amHost}
        onLeave={leaveGame}
        onCloseRoom={closeRoom}
      />
    </div>
  )
}

// ── NominationView ────────────────────────────────────────────────────────────

function NominationView({
  nomination, gameState, myPlayer, needed,
  myVotedYes, nomTimeLeft, blockNom, busy,
  playerColor, onVote,
}: Omit<NominationViewProps, 'amHost' | 'onEndDay'>) {
  const nominator = gameState.players[nomination.nominatorId]
  const nominated = gameState.players[nomination.nominatedId]
  const locked    = nomination.complete || nomTimeLeft === 0
  const nomColor  = playerColor(nomination.nominatorId)
  const accColor  = playerColor(nomination.nominatedId)
  const votePct   = Math.min(100, (nomination.votes.length / needed) * 100)
  const canVoteNo  = !locked && myPlayer.alive && myVotedYes

  return (
    <div className="flex-1 min-h-0 overflow-y-auto" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
      <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* NOMINATION label */}
        <div style={{ textAlign: 'center' }}>
          <span style={{ fontFamily: '"Cinzel",serif', fontSize: 10, letterSpacing: 4, color: 'rgba(239,68,68,.6)', textTransform: 'uppercase' }}>
            Nomination
          </span>
        </div>

        {/* Hero: nominator ⟶ accused */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '4px 0' }}>
          {/* Nominator disk (62×62) */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div style={{ width: 62, height: 62, borderRadius: '50%', background: nomColor,
              border: '2px solid rgba(255,255,255,.2)', display: 'flex', alignItems: 'center',
              justifyContent: 'center', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 22, color: 'white' }}>
              {nominator?.name[0].toUpperCase()}
            </div>
            <span style={{ fontFamily: '"Cinzel",serif', fontSize: 11, color: '#ddd0bc' }}>{nominator?.name}</span>
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 9, color: 'rgba(136,120,168,.45)', letterSpacing: 1 }}>nominator</span>
          </div>
          {/* Arrow */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, paddingBottom: 20 }}>
            <span style={{ fontSize: 18, color: 'rgba(201,168,76,.5)', lineHeight: 1 }}>⟶</span>
            <span style={{ fontFamily: 'Georgia,serif', fontStyle: 'italic', fontSize: 9, color: 'rgba(136,120,168,.4)' }}>nominates</span>
          </div>
          {/* Accused disk (76×76) gold border */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div style={{ width: 76, height: 76, borderRadius: '50%', background: accColor,
              border: '3px solid #c9a84c', boxShadow: '0 0 18px rgba(201,168,76,.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 26, color: 'white' }}>
              {nominated?.name[0].toUpperCase()}
            </div>
            <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: '#e2c97e', fontWeight: 700 }}>{nominated?.name}</span>
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 9, color: 'rgba(136,120,168,.45)', letterSpacing: 1 }}>accused</span>
          </div>
        </div>

        {/* Vote timer */}
        {nomTimeLeft !== null && !locked && (
          <div style={{ textAlign: 'center', padding: '4px 14px', borderRadius: 10,
            border: `1px solid ${nomTimeLeft <= 10 ? 'rgba(239,68,68,.5)' : 'rgba(201,168,76,.25)'}`,
            background: nomTimeLeft <= 10 ? 'rgba(239,68,68,.08)' : 'rgba(201,168,76,.05)' }}>
            <span style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 22,
              color: nomTimeLeft <= 10 ? '#f87171' : '#c9a84c' }}>{Math.floor(nomTimeLeft/60)}:{String(nomTimeLeft%60).padStart(2,'0')}</span>
          </div>
        )}
        {locked && (
          <div style={{ textAlign: 'center', padding: '6px 0' }}>
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#8878a8' }}>🔒 Voting closed</span>
          </div>
        )}

        {/* Progress bar */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#8878a8' }}>
              {nomination.votes.length} for · need {needed} to execute
            </span>
            <span style={{ fontFamily: '"Cinzel",serif', fontSize: 11, color: '#e2c97e', fontWeight: 700 }}>
              {nomination.votes.length} / {needed}
            </span>
          </div>
          <div style={{ height: 7, borderRadius: 20, background: 'rgba(255,255,255,.06)' }}>
            <div style={{ height: 7, borderRadius: 20, width: `${votePct}%`,
              background: 'linear-gradient(90deg,#c9a84c,#e2c97e)', transition: 'width .3s' }} />
          </div>
        </div>

        {/* Who voted */}
        {nomination.votes.length > 0 && (
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#8878a8', textAlign: 'center' }}>
            Voting execute: {nomination.votes.map(id => gameState.players[id]?.name).join(', ')}
          </p>
        )}

        {/* Vote buttons — alive player */}
        {myPlayer.alive && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              disabled={busy || locked}
              onClick={() => onVote(nomination.id, true)}
              style={{ flex: 1, height: 56, borderRadius: 14, cursor: 'pointer',
                background: myVotedYes ? 'rgba(201,168,76,.18)' : 'rgba(255,255,255,.03)',
                border: `1.5px solid ${myVotedYes ? 'rgba(201,168,76,.6)' : 'rgba(122,109,154,.15)'}`,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
                opacity: (busy || locked) ? 0.4 : 1,
              }}>
              <span style={{ fontSize: 20 }}>👍</span>
              <span style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 11,
                letterSpacing: 1, color: '#e2c97e' }}>Execute</span>
            </button>
            <button
              disabled={busy || !canVoteNo}
              onClick={() => onVote(nomination.id, false)}
              style={{ flex: 1, height: 56, borderRadius: 14, cursor: 'pointer',
                background: !myVotedYes ? 'rgba(100,14,14,.2)' : 'rgba(255,255,255,.03)',
                border: `1.5px solid ${!myVotedYes ? 'rgba(239,68,68,.38)' : 'rgba(122,109,154,.15)'}`,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
                opacity: (busy || !canVoteNo) ? 0.4 : 1,
              }}>
              <span style={{ fontSize: 20 }}>👎</span>
              <span style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 11,
                letterSpacing: 1, color: '#f87171' }}>Pass</span>
            </button>
          </div>
        )}

        {/* Dead player ghost vote */}
        {!myPlayer.alive && !myPlayer.ghostVoteUsed && !myVotedYes && (
          <button disabled={busy || locked} onClick={() => onVote(nomination.id, true)}
            style={{ width: '100%', padding: '14px 0', borderRadius: 14, cursor: 'pointer',
              background: 'rgba(100,14,14,.2)', border: '1px solid rgba(239,68,68,.4)',
              fontFamily: '"Cinzel",serif', fontSize: 13, color: '#f87171',
              opacity: (busy || locked) ? 0.4 : 1 }}>
            👻 Use Ghost Vote — Execute
          </button>
        )}
        {!myPlayer.alive && myVotedYes && (
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#c9a84c', textAlign: 'center' }}>
            👻 You voted to execute — ghost vote used
          </p>
        )}
        {!myPlayer.alive && myPlayer.ghostVoteUsed && !myVotedYes && (
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#8878a8', textAlign: 'center' }}>
            👻 Ghost vote already used
          </p>
        )}

        {/* On the Block */}
        {blockNom && (
          <div style={{ padding: '10px 14px', borderRadius: 12,
            background: 'rgba(100,14,14,.14)', border: '1px solid rgba(239,68,68,.25)' }}>
            <div style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3,
              color: 'rgba(239,68,68,.55)', textTransform: 'uppercase', marginBottom: 4 }}>On the Block</div>
            <div style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 16, color: '#f87171' }}>
              🔪 {gameState.players[blockNom.nominatedId]?.name} — {blockNom.votes.length} votes
            </div>
            <div style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#7a6d9a', marginTop: 2 }}>
              Executed at day's end unless beaten
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
