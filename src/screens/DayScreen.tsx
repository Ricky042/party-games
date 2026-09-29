import { useState, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { addNomination, castVote, resolveVote, endDay, slayerShoot, resolveMoonchildRevenge, proceedToNight, installNeuromodTier, recyclerStrip } from '../utils/gameLogic'
import { votesNeeded } from '../data/setup'
import { GameState, Nomination } from '../types/game'
import type { Player } from '../types/game'
import { HudBar } from '../components/shared'
import { TownOval } from '../components/botc/TownOval'
import {
  Screen, TopStrip, ActionTray, PrimaryButton, SecondaryButton, WaitingTray, ClockFace, Tally, Token,
} from '../design/components'
import { C, T, chalkA, CLOCKTOWER, typeFor } from '../design/tokens'
import { useGameTheme } from '../design/theme'
import { Icon } from '../design/icons'
import { formatClock, initialsFor } from '../design/utils'

type GameHook = ReturnType<typeof useGame>

const DAY_SECONDS  = 150  // proceedToNight/endNight: dayTimerEndsAt = now + 150 s
const VOTE_SECONDS = 20   // addNomination: voteDeadlineAt = now + 20 s

const HudSpace = () => <div style={{ height: 'calc(56px + env(safe-area-inset-bottom))', flex: 'none' }} />

function Notice({ title, detail }: { title: string; detail?: string }) {
  return (
    <div role="status" style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--pg-raised)' }}>
      <div style={{ ...T.label, color: C.chalk }}>{title}</div>
      {detail && <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{detail}</div>}
    </div>
  )
}

// Prey's neuromod hexagon, used only as the balance pip.
function Hex({ filled, color }: { filled: boolean; color: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" fill={filled ? color : 'none'} stroke={color} strokeWidth="2.2" />
    </svg>
  )
}

function NeuromodPanel({ me, lockedOut }: { me: Player; lockedOut: boolean }) {
  const { lamp } = useGameTheme()
  const balance = me.neuromodCurrency ?? 0
  const tier = me.installedTier ?? 0
  return (
    <div style={{ margin: '12px 16px 0', padding: 14, borderRadius: 12, background: lamp.raised, display: 'flex', alignItems: 'center', gap: 14, flex: 'none' }}>
      <div style={{ flex: 1 }}>
        <div style={{ ...T.small, color: C.smoke }}>Your neuromods</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
          <span style={{ ...T.tally, fontSize: 28, lineHeight: '30px', color: C.chalk }}>{balance}</span>
          <span style={{ display: 'inline-flex', gap: 3, flexWrap: 'wrap' }} aria-hidden>
            {Array.from({ length: Math.max(6, balance) }, (_, i) => <Hex key={i} filled={i < balance} color={lamp.accent} />)}
          </span>
        </div>
        {lockedOut && <div style={{ ...T.small, color: C.smoke, marginTop: 4 }}>You’re locked out of installing today.</div>}
      </div>
      <div style={{ textAlign: 'right' }} aria-label={`Installed tier ${tier} of 3`}>
        <div style={{ ...T.small, color: C.smoke }}>Installed</div>
        <div style={{ marginTop: 6, display: 'inline-flex', gap: 3 }} aria-hidden>
          {[0, 1, 2].map(i => <Hex key={i} filled={i < tier} color={C.chalk} />)}
        </div>
      </div>
    </div>
  )
}

export function DayScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game
  const { flavor } = useGameTheme()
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
  const alivePlayers = players.filter(p => p.alive)
  const needed       = votesNeeded(alivePlayers.length)
  const name         = (id: string | null | undefined) => (id && gameState.players[id]?.name) || '?'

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
  const nominatedToday = Object.values(gameState.nominations).map(n => n.nominatedId)

  const myNightLog  = gameState.nightLog?.[myPlayerId] ?? []
  const hud = <HudBar myPlayer={myPlayer} nightLog={myNightLog} gameState={gameState} amHost={amHost} onLeave={leaveGame} onCloseRoom={closeRoom} />

  // ── VOTE (Decide) ────────────────────────────────────────────────────────────
  if (activeNomination) {
    return (
      <>
        <Screen fixedHeight>
          <TopStrip
            phase={`Day ${gameState.dayNumber}, vote`}
            clock={nomTimeLeft !== null ? { secondsLeft: nomTimeLeft, fraction: nomTimeLeft / VOTE_SECONDS } : undefined}
          />
          <VoteView
            nomination={activeNomination}
            gameState={gameState}
            myPlayer={myPlayer}
            needed={needed}
            myVotedYes={myVotedYes}
            nomTimeLeft={nomTimeLeft}
            blockNom={blockNom}
            busy={busy}
            onVote={handleVote}
          />
          <HudSpace />
        </Screen>
        {hud}
      </>
    )
  }

  // ── TOWN SQUARE ──────────────────────────────────────────────────────────────
  const others = players.filter(p => p.id !== myPlayerId).map(p => p.id)
  const selectable =
    isMoonchildRevenge ? alivePlayers.map(p => p.id)
    : view === 'slayer' ? alivePlayers.filter(p => p.id !== myPlayerId).map(p => p.id)
    : view === 'recycler' ? alivePlayers.map(p => p.id)
    // Dead players can be nominated too (Zombuul's fake death); a no-op for anyone else.
    : canNominate ? others.filter(id => !nominatedToday.includes(id))
    : []

  const pickName = selectedTarget ? name(selectedTarget) : null
  const [title, sub] =
    isMoonchildRevenge ? ['You were executed, Moonchild', 'Choose a player. If they’re good, they die with you.']
    : moonchildPending ? ['The Moonchild is choosing a final target', 'Night falls once they’ve chosen.']
    : view === 'slayer' ? ['Choose a player to shoot', 'If they’re the Demon, they die. You can do this once per game.']
    : view === 'recycler' ? ['Choose a player to strip', 'They lose every installed tier, with no refund. Once per game.']
    : survivedPending ? [`${survivedName ?? 'The player'} was executed but didn’t die`, amHost ? 'Start the night when everyone’s ready.' : 'Waiting for the host to start the night.']
    : canNominate ? ['Your turn to nominate', 'Tap a player, then Nominate. You can nominate once today.']
    : !myPlayer.alive ? ['You’re dead', myPlayer.ghostVoteUsed ? 'You can still talk. You’ve used your ghost vote.' : 'You can still talk, and you have one ghost vote left.']
    : alreadyNominated ? ['You’ve nominated today', 'Talk it over. You can still vote on every nomination.']
    : ['Talk it over', 'Anyone alive can nominate once today.']

  const center: ReactNode = flavor?.motif === 'clockHand'
    ? <ClockFace wind secondsLeft={timeLeft ?? 0} elapsedFraction={timeLeft !== null ? 1 - timeLeft / DAY_SECONDS : 1} caption={timeLeft !== null ? 'left today' : 'day paused'} />
    : (
      <div style={{ textAlign: 'center' }}>
        <div style={{ ...T.clock, fontSize: 28, lineHeight: '32px', color: C.chalk }}>{timeLeft !== null ? formatClock(timeLeft) : '–'}</div>
        <div style={{ ...T.small, color: C.smoke }}>left today</div>
      </div>
    )

  // Tray: the first "your move" action is the one yellow button; the rest are outlines.
  const actions: { key: string; label: string; onClick: () => void; disabled?: boolean; primary: boolean }[] = []
  if (isMoonchildRevenge) {
    actions.push({ key: 'curse', primary: true, label: busy ? 'Cursing…' : pickName ? `Curse ${pickName}` : 'Choose a player', disabled: !selectedTarget || busy, onClick: () => selectedTarget && handleMoonchildDayRevenge(selectedTarget) })
  } else if (view === 'slayer') {
    actions.push({ key: 'shoot', primary: true, label: pickName ? `Shoot ${pickName}` : 'Choose a player', disabled: !selectedTarget || busy, onClick: handleSlayerShoot })
    actions.push({ key: 'cancel', primary: false, label: 'Cancel', onClick: () => { setView('main'); setSelected(null) } })
  } else if (view === 'recycler') {
    actions.push({ key: 'strip', primary: true, label: pickName ? `Strip ${pickName}` : 'Choose a player', disabled: !selectedTarget || busy, onClick: handleRecyclerStrip })
    actions.push({ key: 'cancel', primary: false, label: 'Cancel', onClick: () => { setView('main'); setSelected(null) } })
  } else if (survivedPending) {
    if (amHost) actions.push({ key: 'night', primary: true, label: busy ? 'Starting…' : 'Start the night', disabled: busy, onClick: handleProceedToNight })
  } else {
    if (canNominate) actions.push({ key: 'nominate', primary: true, label: busy ? 'Nominating…' : pickName ? `Nominate ${pickName}` : 'Nominate a player', disabled: !selectedTarget || busy, onClick: handleNominate })
    if (canInstall) {
      const tier = myPlayer.installedTier ?? 0
      actions.push({ key: 'install', primary: true, label: `Install tier ${tier + 1} for ${installCost} ${installCost === 1 ? 'neuromod' : 'neuromods'}`, disabled: busy, onClick: handleInstall })
    }
    if (canSlayer) actions.push({ key: 'slayer', primary: false, label: 'Use your Slayer shot', onClick: () => { setSelected(null); setView('slayer') } })
    if (canRecycler) actions.push({ key: 'recycler', primary: false, label: 'Use your Recycler strip', onClick: () => { setSelected(null); setView('recycler') } })
    if (amHost) actions.push({
      key: 'end', primary: true, disabled: busy || moonchildPending,
      label: busy ? 'Ending the day…' : moonchildPending ? 'Waiting for the Moonchild' : blockNom ? `Execute ${name(blockNom.nominatedId)} and end the day` : 'End the day with no execution',
      onClick: handleEndDay,
    })
  }
  const primaryIdx = actions.findIndex(a => a.primary)

  return (
    <>
      <Screen fixedHeight>
        <TopStrip phase={`Day ${gameState.dayNumber}`} clock={timeLeft !== null ? { secondsLeft: timeLeft, fraction: timeLeft / DAY_SECONDS } : undefined} />
        <div style={{ padding: '12px 16px 0', flex: 'none' }}>
          <div style={{ ...T.lead, color: C.chalk }}>{title}</div>
          <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{sub}</div>
        </div>
        {/* Notices, Prey's panel and the oval scroll together on short screens so the tray never gets pushed off. */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        {(blockNom || (!moonchildPending && moonchildChosenId)) && (
          <div style={{ padding: '10px 16px 0', flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {blockNom && (
              <Notice
                title={`${name(blockNom.nominatedId)} is up for execution with ${blockNom.votes.length} ${blockNom.votes.length === 1 ? 'vote' : 'votes'}`}
                detail="They’re executed at the end of the day unless someone gets more."
              />
            )}
            {!moonchildPending && moonchildChosenId && (
              <Notice
                title={`The Moonchild cursed ${name(moonchildChosenId)}`}
                detail={gameState.moonchildChosenTargetWasGood ? 'They were good, so the curse may kill them tonight.' : 'They weren’t good, so they’re safe.'}
              />
            )}
          </div>
        )}
        {isPrey && <NeuromodPanel me={myPlayer} lockedOut={isLockedOut} />}
        <div style={{ flex: 1, minHeight: 280, display: 'flex' }}>
          <TownOval
            gs={gameState} myPlayerId={myPlayerId} center={center}
            selectable={selectable} selected={selectedTarget ? [selectedTarget] : []}
            onToggle={id => setSelected(id === selectedTarget ? null : id)}
            nominatedIds={nominatedToday}
          />
        </div>
        </div>
        <ActionTray>
          {actions.length === 0
            ? <WaitingTray names={[]} label={moonchildPending ? 'Waiting for the Moonchild' : survivedPending ? 'Waiting for the host to start the night' : 'Waiting for the next nomination'} />
            : actions.map((a, i) => i === primaryIdx
              ? <PrimaryButton key={a.key} label={a.label} onClick={a.onClick} disabled={a.disabled} />
              : <SecondaryButton key={a.key} compact label={a.label} onClick={a.onClick} disabled={a.disabled} />)}
        </ActionTray>
        <HudSpace />
      </Screen>
      {hud}
    </>
  )
}

// ── Vote (Decide, yes/no) ─────────────────────────────────────────────────────

function VoteView({
  nomination, gameState, myPlayer, needed, myVotedYes, nomTimeLeft, blockNom, busy, onVote,
}: {
  nomination: Nomination
  gameState: GameState
  myPlayer: Player
  needed: number
  myVotedYes: boolean
  nomTimeLeft: number | null
  blockNom: Nomination | null
  busy: boolean
  onVote: (id: string, vote: boolean) => void
}) {
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const nominator = gameState.players[nomination.nominatorId]
  const nominated = gameState.players[nomination.nominatedId]
  const locked    = nomination.complete || nomTimeLeft === 0
  const canVoteNo = !locked && myPlayer.alive && myVotedYes
  const order     = (gameState.seatOrder ?? Object.keys(gameState.players)).filter(id => gameState.players[id])
  const initials  = initialsFor(order.map(id => gameState.players[id].name))

  function status(p: Player): { text: string; icon: ReactNode } {
    const yes = nomination.votes.includes(p.id)
    if (yes) return { text: p.alive ? 'Voted yes' : 'Voted yes (ghost vote)', icon: <Icon name="check" size={18} color={C.chalk} strokeWidth={2.2} /> }
    if (!p.alive && p.ghostVoteUsed) return { text: 'Dead, no vote left', icon: <Icon name="minus" size={18} color={chalkA(0.3)} /> }
    if (locked) return { text: 'Didn’t vote', icon: <Icon name="minus" size={18} color={chalkA(0.3)} /> }
    return { text: p.alive ? 'Not yet' : 'Not yet (ghost vote)', icon: <span style={{ width: 18, height: 18, borderRadius: '50%', border: `1.5px dashed ${chalkA(0.4)}`, boxSizing: 'border-box' }} /> }
  }

  let tray: ReactNode
  if (locked) tray = <WaitingTray names={[]} label="Voting closed" />
  else if (myPlayer.alive) tray = (
    <div style={{ display: 'flex', gap: 10 }}>
      <div style={{ flex: 1 }}><PrimaryButton label={myVotedYes ? 'You voted yes' : 'Vote yes'} onClick={() => onVote(nomination.id, true)} disabled={busy || myVotedYes} /></div>
      <div style={{ flex: 1 }}><SecondaryButton label="Vote no" onClick={() => onVote(nomination.id, false)} disabled={busy || !canVoteNo} /></div>
    </div>
  )
  else if (!myPlayer.ghostVoteUsed && !myVotedYes) tray = <PrimaryButton label="Vote yes with your ghost vote" onClick={() => onVote(nomination.id, true)} disabled={busy} />
  else tray = <WaitingTray names={[]} label={myVotedYes ? 'You used your ghost vote on this one' : 'You’ve used your ghost vote'} />

  return (
    <>
      <div style={{ padding: '14px 16px 0', display: 'flex', gap: 14, alignItems: 'center', flex: 'none' }}>
        <Token name={nominated?.name ?? '?'} initials={initials[order.indexOf(nomination.nominatedId)] ?? '?'} nominated dead={!nominated?.alive} />
        <div style={{ minWidth: 0 }}>
          <div style={ct ? { ...typeFor(lamp).heading, color: CLOCKTOWER.brass } : { ...T.title, color: C.chalk }}>Execute {nominated?.name}?</div>
          <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>
            {nominator?.name} nominated {nominated?.name}. {needed} {needed === 1 ? 'vote' : 'votes'} needed.
          </div>
        </div>
      </div>
      <div style={{ padding: '16px 16px 0', flex: 'none' }}>
        <div key={locked ? 'closed' : 'open'} className={locked ? 'pg-resolve-tally' : undefined}>
          <Tally count={nomination.votes.length} of={needed} label={`${nomination.votes.length} of ${needed} votes`} />
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px 16px 8px' }}>
        {order.map((id, i) => {
          const p = gameState.players[id]
          const s = status(p)
          return (
            <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 38, borderBottom: `1px solid ${chalkA(0.06)}` }}>
              <Token name={p.name} initials={initials[i]} size={22} showName={false} you={id === myPlayer.id} dead={!p.alive} style={{ width: 26 }} />
              <span style={{ ...T.label, color: C.chalk, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {id === myPlayer.id ? 'You' : p.name}
              </span>
              <span style={{ ...T.small, color: C.smoke }}>{s.text}</span>
              <span style={{ width: 18, display: 'flex', justifyContent: 'center' }}>{s.icon}</span>
            </div>
          )
        })}
        {blockNom && blockNom.id !== nomination.id && (
          <p style={{ ...T.small, color: C.smoke, margin: '10px 0 0' }}>
            {gameState.players[blockNom.nominatedId]?.name} is up for execution with {blockNom.votes.length} votes. This vote needs more to replace them.
          </p>
        )}
      </div>
      <ActionTray>{tray}</ActionTray>
    </>
  )
}
