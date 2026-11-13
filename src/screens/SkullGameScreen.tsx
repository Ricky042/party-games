import { useState, useEffect } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { RoomSettingsSheet, ConfirmRoomExit } from '../components/shared'
import {
  Screen, TopStrip, ActionTray, PrimaryButton, SecondaryButton, DangerButton, WaitingTray, HUD, Sheet,
  Stepper, Token, useHoldToSee,
} from '../design/components'
import type { HudItem } from '../design/components'
import { C, T, RADIUS, CARD_SHADOW, chalkA } from '../design/tokens'
import { Icon } from '../design/icons'
import { useGameTheme } from '../design/theme'
import { PrintedCardBack } from '../design/components/PrintedCardBack'
import { initialsFor } from '../design/utils'
import { CoasterType } from '../types/skull'
import type { SkullPlayer } from '../types/skull'
import { nextActivePlayer, activePlayers, totalFlipped } from '../utils/skullLogic'
import { SkullRulesSheet } from './SkullLobbyScreen'

type GameHook = ReturnType<typeof useGame>

const HudSpace = () => <div style={{ height: 'calc(56px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', flex: 'none' }} />
const COASTER_NAME: Record<CoasterType, string> = { flower: 'rose', skull: 'skull' }

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const winsLabel = (n: number) => n === 0 ? '' : plural(n, 'win')

// ── Coasters ─────────────────────────────────────────────────────────────────

/** Face up: Bone with a rose or skull in ink. Face down: the rings card back. */
function Coaster({ type, size = 22, style }: { type?: CoasterType; size?: number | string; style?: CSSProperties }) {
  const { lamp, cardBack } = useGameTheme()
  const px = typeof size === 'number' ? size : 72
  return (
    <div
      role={type ? 'img' : undefined}
      aria-label={type ? COASTER_NAME[type] : undefined}
      style={{
        width: size, aspectRatio: '1', borderRadius: '50%', flex: 'none', boxSizing: 'border-box', position: 'relative',
        background: type ? C.bone : lamp.deep, overflow: 'hidden',
        border: `1.5px solid ${type ? 'transparent' : chalkA(0.35)}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.ink,
        ...style,
      }}
    >
      {type
        ? <Icon name={type === 'skull' ? 'skull' : 'rose'} size={Math.round(px * 0.47)} />
        : <PrintedCardBack id={cardBack} lamp={lamp} width={px} height={px} variant="token" alpha={0.45}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />}
    </div>
  )
}

/**
 * A player's stack, bottom first, overlapping by 10 px. The top `revealed` coasters are face up
 * (flips take the top coaster first).
 */
function CoasterStack({ stack, revealed = 0, size = 22 }: { stack: CoasterType[]; revealed?: number; size?: number }) {
  if (stack.length === 0) return <span style={{ ...T.small, color: C.smoke }}>None</span>
  return (
    <div style={{ display: 'flex', alignItems: 'center' }} role="img"
      aria-label={revealed > 0 ? `${plural(stack.length, 'coaster')}, ${revealed} flipped` : plural(stack.length, 'coaster')}>
      {stack.map((c, i) => (
        <Coaster key={i} type={i >= stack.length - revealed ? c : undefined} size={size}
          style={{ marginLeft: i === 0 ? 0 : -10, position: 'relative', zIndex: i }} />
      ))}
    </div>
  )
}

/** One seat: 48 px row with a mini token, name, stack, status and wins. */
function PlayerRow({ p, initials, you, turn, stack, status, action }: {
  p: SkullPlayer; initials: string; you: boolean; turn?: boolean
  stack: ReactNode; status?: string; action?: ReactNode
}) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '0 8px', margin: '0 -8px',
      borderRadius: 10, background: turn ? chalkA(0.07) : 'transparent', opacity: p.eliminated ? 0.5 : 1,
    }}>
      <Token name={p.name} initials={initials} size={32} showName={false} you={you} />
      <span style={{ ...T.label, color: C.chalk, width: 64, flex: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {you ? 'You' : p.name}
      </span>
      <div style={{ flex: 1, minWidth: 0, display: 'flex' }}>{stack}</div>
      {status && <span style={{ ...T.small, color: turn ? C.chalk : C.smoke, whiteSpace: 'nowrap' }}>{status}</span>}
      {action}
      <span style={{ ...T.small, color: C.chalk, width: 44, textAlign: 'right', whiteSpace: 'nowrap', flex: 'none' }}>{winsLabel(p.tokens)}</span>
    </div>
  )
}

/**
 * Your hand, held to see: face down it shows card-back coasters; while held (or 5 s after a tap)
 * they turn face up on Bone. Your own stack sits underneath, top first.
 */
function HandPanel({ hand, stack }: { hand: CoasterType[]; stack: CoasterType[] }) {
  const { lamp } = useGameTheme()
  const { held, handlers } = useHoldToSee()
  const size = 'min(72px, calc((100% - 24px) / 4))'
  return (
    <div
      className="pg-focus"
      role="button"
      tabIndex={0}
      aria-pressed={held}
      aria-label={held ? 'Your hand. Let go to hide it.' : 'Your hand, hidden. Hold to see it.'}
      {...handlers}
      style={{ background: lamp.raised, borderRadius: 14, padding: 14, cursor: 'pointer', userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
        <span style={{ ...T.label, color: C.chalk, flex: 1 }}>Your hand</span>
        <span style={{ ...T.small, color: held ? C.highlighter : C.smoke }}>{held ? 'Holding' : 'Hold to see'}</span>
      </div>
      {hand.length === 0 ? (
        <div style={{ ...T.small, color: C.smoke, minHeight: 40 }}>No coasters in your hand.</div>
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
          {hand.map((c, i) => (
            <Coaster key={i} type={held ? c : undefined} size={size} style={{ boxShadow: CARD_SHADOW }} />
          ))}
        </div>
      )}
      {stack.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <span style={{ ...T.small, color: C.smoke }}>On the table</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {[...stack].reverse().map((c, i) => <Coaster key={i} type={held ? c : undefined} size={22} />)}
          </div>
        </div>
      )}
      <div style={{ ...T.small, color: C.smoke, marginTop: 10 }}>
        {held ? 'Let go and your coasters turn face down again.' : 'Hold to see your coasters. Let go and they hide again.'}
      </div>
    </div>
  )
}

/** Choose a coaster from your hand, privately, in a sheet. */
function PlaceSheet({ hand, onPlace, onClose }: { hand: CoasterType[]; onPlace: (t: CoasterType) => void; onClose: () => void }) {
  const roses = hand.filter(c => c === 'flower').length
  const skulls = hand.filter(c => c === 'skull').length
  const option = (type: CoasterType, count: number, label: string) => (
    <button type="button" className="pg-focus" onClick={() => onPlace(type)} disabled={count === 0}
      style={{
        flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '14px 8px',
        borderRadius: RADIUS.button, background: chalkA(0.06), opacity: count === 0 ? 0.4 : 1, minHeight: 44,
      }}>
      <Coaster type={type} size={72} style={{ boxShadow: CARD_SHADOW }} />
      <span style={{ ...T.label, color: C.chalk }}>{label}</span>
      <span style={{ ...T.small, color: C.smoke }}>{count} in your hand</span>
    </button>
  )
  return (
    <Sheet title="Place a coaster" onClose={onClose}>
      <p style={{ ...T.small, color: C.smoke, margin: '4px 0 12px' }}>It goes face down on top of your stack.</p>
      <div style={{ display: 'flex', gap: 12, paddingBottom: 8 }}>
        {option('flower', roses, 'Rose')}
        {option('skull', skulls, 'Skull')}
      </div>
    </Sheet>
  )
}

function BidSheet({ value, max, onChange, onBid, onClose }: {
  value: number; max: number; onChange: (v: number) => void; onBid: () => void; onClose: () => void
}) {
  return (
    <Sheet title="Start bidding" onClose={onClose}>
      <p style={{ ...T.small, color: C.smoke, margin: '4px 0 12px' }}>
        How many coasters you’ll flip without hitting a skull. {plural(max, 'coaster')} on the table.
      </p>
      <Stepper label="Your bid" value={value} min={1} max={max} onChange={onChange} />
      <p style={{ ...T.small, color: C.smoke, margin: '10px 0 14px', minHeight: 18 }}>
        {value === max ? 'That’s every coaster, so you flip straight away.' : ''}
      </p>
      <PrimaryButton label={`Bid ${value}`} onClick={onBid} />
    </Sheet>
  )
}

// ── Main screen ──────────────────────────────────────────────────────────────

export function SkullGameScreen({ game }: { game: GameHook }) {
  const { skullGameState, skullMyPlayer, skullAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [bidValue, setBidValue] = useState(1)
  const [wantsToBid, setWantsToBid] = useState(false)
  const [challengeBid, setChallengeBid] = useState(1)
  const [placing, setPlacing] = useState(false)
  const [open, setOpen] = useState<HudItem | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)

  const gs = skullGameState!
  const { players, seatOrder, phase, currentTurnId, currentBid, highBidderId, flippedCounts, round } = gs
  const me = skullMyPlayer!
  const active = activePlayers(seatOrder, players)
  const maxBid = active.reduce((sum, id) => sum + players[id].stack.length, 0)
  const isMyTurn = currentTurnId === myPlayerId
  const flippedSoFar = totalFlipped(flippedCounts)
  const myFlipped = flippedCounts[myPlayerId] ?? 0

  // Keep stepper valid when currentBid changes
  useEffect(() => {
    setBidValue(Math.max(1, currentBid + 1))
  }, [currentBid, phase])

  // A turn that moved on closes any sheet that acted on it
  useEffect(() => {
    if (!isMyTurn) { setPlacing(false); setWantsToBid(false) }
  }, [isMyTurn, phase])

  if (!skullGameState || !skullMyPlayer) return null

  // ── Action handlers ──────────────────────────────────────────────────────

  async function placeCoaster(type: CoasterType) {
    if (!isMyTurn || me.eliminated) return
    const newHand = [...me.hand]
    const idx = newHand.indexOf(type)
    if (idx === -1) return
    newHand.splice(idx, 1)
    const newStack = [...me.stack, type]
    await updateRoom({
      [`players/${myPlayerId}/hand`]: newHand,
      [`players/${myPlayerId}/stack`]: newStack,
      currentTurnId: nextActivePlayer(seatOrder, players, myPlayerId),
    })
  }

  function flippingUpdate(bidderId: string, bidAmount: number) {
    const fc: Record<string, number> = {}
    active.forEach(id => { fc[id] = 0 })
    return { phase: 'flipping' as const, currentBid: bidAmount, highBidderId: bidderId, currentTurnId: bidderId, flippedCounts: fc }
  }

  async function startBid(amount: number) {
    if (!isMyTurn || me.stack.length === 0) return
    if (amount < 1 || amount > maxBid) return
    setWantsToBid(false)
    if (amount === maxBid) {
      await updateRoom(flippingUpdate(myPlayerId, amount))
    } else {
      const nextId = nextActivePlayer(seatOrder, players, myPlayerId)
      await updateRoom({
        phase: 'bidding',
        currentBid: amount,
        highBidderId: myPlayerId,
        currentTurnId: nextId,
        ...Object.fromEntries(active.map(id => [`players/${id}/passed`, false])),
      })
    }
  }

  async function raiseBid(amount: number) {
    if (!isMyTurn || me.passed) return
    if (amount <= currentBid) return
    if (amount === maxBid) {
      await updateRoom(flippingUpdate(myPlayerId, amount))
    } else {
      await updateRoom({
        currentBid: amount,
        highBidderId: myPlayerId,
        currentTurnId: nextActivePlayer(seatOrder, players, myPlayerId, true),
      })
    }
  }

  async function passBid() {
    if (!isMyTurn || me.passed) return
    const updatedPlayers = { ...players, [myPlayerId]: { ...players[myPlayerId], passed: true } }
    const stillIn = active.filter(id => !updatedPlayers[id].passed && id !== highBidderId)
    if (stillIn.length === 0) {
      const fc: Record<string, number> = {}
      active.forEach(id => { fc[id] = 0 })
      await updateRoom({
        [`players/${myPlayerId}/passed`]: true,
        phase: 'flipping',
        currentTurnId: highBidderId,
        flippedCounts: fc,
      })
    } else {
      await updateRoom({
        [`players/${myPlayerId}/passed`]: true,
        currentTurnId: nextActivePlayer(seatOrder, updatedPlayers, myPlayerId, true),
      })
    }
  }

  // Remove one card of `type` from the player's total pool (hand first, then stack).
  // Returns updated hand and stack so the total card count is correctly reduced by 1.
  function poolRemove(hand: CoasterType[], stack: CoasterType[], type: CoasterType): { newHand: CoasterType[], newStack: CoasterType[] } {
    const hi = hand.indexOf(type)
    if (hi !== -1) { const h = [...hand]; h.splice(hi, 1); return { newHand: h, newStack: stack } }
    const si = stack.indexOf(type)
    if (si !== -1) { const s = [...stack]; s.splice(si, 1); return { newHand: hand, newStack: s } }
    // Chosen type not available — remove any card
    if (hand.length > 0) { const h = [...hand]; h.splice(0, 1); return { newHand: h, newStack: stack } }
    const s = [...stack]; s.splice(0, 1); return { newHand: hand, newStack: s }
  }

  async function flipCoaster(targetPlayerId: string) {
    if (!isMyTurn || myPlayerId !== highBidderId) return
    const targetPlayer = players[targetPlayerId]
    const flipped = flippedCounts[targetPlayerId] ?? 0
    if (targetPlayerId !== myPlayerId && myFlipped < me.stack.length) return
    if (flipped >= targetPlayer.stack.length) return

    // LIFO: last placed = first flipped (top of stack = highest index)
    const coaster = targetPlayer.stack[targetPlayer.stack.length - 1 - flipped]
    const newFlippedCounts = { ...flippedCounts, [targetPlayerId]: flipped + 1 }
    const newTotal = flippedSoFar + 1

    if (coaster === 'skull') {
      if (targetPlayerId === myPlayerId) {
        await updateRoom({
          phase: 'roundEnd', flippedCounts: newFlippedCounts,
          roundResult: 'skull', roundWinnerId: null,
          skullOwnerId: myPlayerId, ownSkullPenaltyPending: true,
        })
        return
      }
      // Hit someone else's skull — random card removed from entire pool
      const pool = [...me.hand, ...me.stack]
      const randomType = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : 'flower'
      // The loss is recorded, not taken: hand and stack stay as they were until the next round, so the stack
      // on show never tells anyone whether the lost coaster came from the hand or the table.
      await updateRoom({
        phase: 'roundEnd', flippedCounts: newFlippedCounts,
        roundResult: 'skull', roundWinnerId: null,
        skullOwnerId: targetPlayerId,
        [`players/${myPlayerId}/lostCoaster`]: randomType,
        [`players/${myPlayerId}/eliminated`]: pool.length <= 1,
      })
    } else if (newTotal >= currentBid) {
      const newTokens = me.tokens + 1
      await updateRoom({
        phase: 'roundEnd', flippedCounts: newFlippedCounts,
        roundResult: 'success', roundWinnerId: myPlayerId, skullOwnerId: null,
        [`players/${myPlayerId}/tokens`]: newTokens,
        ...(newTokens >= 2 ? { winner: myPlayerId } : {}),
      })
    } else {
      await updateRoom({ flippedCounts: newFlippedCounts })
    }
  }

  async function applyOwnSkullPenalty(type: CoasterType) {
    await updateRoom({
      [`players/${myPlayerId}/lostCoaster`]: type,
      [`players/${myPlayerId}/eliminated`]: me.hand.length + me.stack.length <= 1,
      ownSkullPenaltyPending: false,
    })
  }

  async function nextRound() {
    if (!gs.winner) {
      const aliveActive = active.filter(id => !players[id].eliminated)
      const challenger = gs.highBidderId
      const nextStarterId = (challenger && aliveActive.includes(challenger))
        ? challenger
        : (aliveActive[0] ?? active[0])
      const updates: Record<string, unknown> = {
        phase: 'placing', round: gs.round + 1,
        roundStarterId: nextStarterId, currentTurnId: nextStarterId,
        currentBid: 0, highBidderId: '',
        flippedCounts: {}, roundResult: null, roundWinnerId: null, skullOwnerId: null,
      }
      for (const id of aliveActive) {
        const p = players[id]
        const all = [...(p.hand ?? []), ...(p.stack ?? [])]
        updates[`players/${id}/hand`] = p.lostCoaster ? poolRemove(all, [], p.lostCoaster).newHand : all
        updates[`players/${id}/stack`] = []
        updates[`players/${id}/passed`] = false
        updates[`players/${id}/lostCoaster`] = null
      }
      await updateRoom(updates)
    }
  }

  async function handlePlayAgain() {
    const updates: Record<string, unknown> = {
      phase: 'lobby', round: 0, roundStarterId: '', currentTurnId: '',
      currentBid: 0, highBidderId: '', flippedCounts: {},
      roundResult: null, roundWinnerId: null, skullOwnerId: null, ownSkullPenaltyPending: false, winner: null,
    }
    for (const id of Object.keys(players)) {
      updates[`players/${id}/tokens`] = 0
      updates[`players/${id}/hand`] = ['flower', 'flower', 'flower', 'skull']
      updates[`players/${id}/stack`] = []
      updates[`players/${id}/passed`] = false
      updates[`players/${id}/eliminated`] = false
      updates[`players/${id}/lostCoaster`] = null
    }
    await updateRoom(updates)
  }

  // ── Shared pieces ────────────────────────────────────────────────────────

  const seated = seatOrder.filter(id => players[id])
  const initials = initialsFor(seated.map(id => players[id].name))
  const initialsOf = (id: string) => initials[seated.indexOf(id)] ?? ''
  const nameOf = (id: string) => id === myPlayerId ? 'You' : players[id]?.name ?? 'Someone'
  const host = players[gs.hostId]

  const hud = (
    <>
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 40 }}>
        <div style={{ maxWidth: 480, margin: '0 auto' }}>
          <HUD active={open} items={['rules', 'settings']} onSelect={item => setOpen(open === item ? null : item)} />
        </div>
      </div>
      {open === 'rules' && <SkullRulesSheet onClose={() => setOpen(null)} />}
      {open === 'settings' && (
        <RoomSettingsSheet amHost={skullAmHost} onLeave={leaveGame} onCloseRoom={closeRoom} onClose={() => setOpen(null)} />
      )}
    </>
  )

  const turnLabel = (id: string) => (
    <span style={{ ...T.label, color: id === myPlayerId ? C.highlighter : C.smoke, whiteSpace: 'nowrap' }}>
      {id === myPlayerId ? 'Your turn' : `${players[id]?.name ?? '…'}’s turn`}
    </span>
  )

  function layout(strip: ReactNode, body: ReactNode, tray: ReactNode, sheets?: ReactNode, yourTurn = false) {
    return (
      <>
        <Screen fixedHeight>
          {strip}
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 12px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {body}
          </div>
          {tray && <ActionTray yourTurn={yourTurn}>{tray}</ActionTray>}
          <HudSpace />
        </Screen>
        {hud}
        {sheets}
      </>
    )
  }

  const heading = (small: string, title: string, sub?: string) => (
    <div>
      <div style={{ ...T.small, color: C.smoke }}>{small}</div>
      <h1 style={{ ...T.title, color: C.chalk, margin: '2px 0 0' }}>{title}</h1>
      {sub && <div style={{ ...T.small, color: C.smoke, marginTop: 4 }}>{sub}</div>}
    </div>
  )

  const onTable = active.reduce((s, id) => s + players[id].stack.length, 0)

  // ── Placing ──────────────────────────────────────────────────────────────

  if (phase === 'placing') {
    const canBid = me.stack.length > 0 && isMyTurn && !me.eliminated
    const canPlace = isMyTurn && !me.eliminated && me.hand.length > 0
    const current = players[currentTurnId]

    const tray = isMyTurn && !me.eliminated ? (
      <div style={{ display: 'flex', gap: 10 }}>
        {canPlace && <PrimaryButton label="Place a coaster" onClick={() => setPlacing(true)} style={{ flex: 1.4, width: 'auto' }} />}
        {canBid && (canPlace
          ? <SecondaryButton label="Start bidding" onClick={() => { setChallengeBid(1); setWantsToBid(true) }} style={{ flex: 1, width: 'auto' }} />
          : <PrimaryButton label="Start bidding" onClick={() => { setChallengeBid(1); setWantsToBid(true) }} />)}
      </div>
    ) : !me.eliminated ? (
      <WaitingTray names={current ? [current.name] : []} initials={current ? [initialsOf(currentTurnId)] : undefined}
        label={`Waiting for ${current?.name ?? '…'} to place a coaster or bid`} />
    ) : null

    return layout(
      <TopStrip phase={`Round ${round}, placing`} right={turnLabel(currentTurnId)} />,
      <>
        {heading(isMyTurn ? 'Your turn' : 'Placing', isMyTurn ? 'Place or bid' : `${current?.name ?? '…'} is up`,
          `${plural(onTable, 'coaster')} on the table`)}
        <div>
          {seated.map(id => {
            const p = players[id]
            return (
              <PlayerRow key={id} p={p} initials={initialsOf(id)} you={id === myPlayerId} turn={id === currentTurnId}
                stack={<CoasterStack stack={p.stack} />}
                status={p.eliminated ? 'out' : id === currentTurnId ? 'placing' : undefined} />
            )
          })}
        </div>
        {!me.eliminated
          ? <HandPanel hand={me.hand} stack={me.stack} />
          : <p style={{ ...T.body, color: C.smoke, margin: 0 }}>You’re out of coasters. Watch the rest of the game.</p>}
      </>,
      tray,
      <>
        {placing && isMyTurn && (
          <PlaceSheet hand={me.hand} onClose={() => setPlacing(false)}
            onPlace={type => { setPlacing(false); placeCoaster(type) }} />
        )}
        {wantsToBid && canBid && (
          <BidSheet value={Math.min(challengeBid, maxBid)} max={maxBid} onChange={setChallengeBid}
            onBid={() => startBid(Math.min(challengeBid, maxBid))} onClose={() => setWantsToBid(false)} />
        )}
      </>,
      isMyTurn && !me.eliminated,
    )
  }

  // ── Bidding ──────────────────────────────────────────────────────────────

  if (phase === 'bidding') {
    const clampedBid = Math.max(currentBid + 1, Math.min(maxBid, bidValue))
    const myBiddingTurn = isMyTurn && !me.passed && myPlayerId !== highBidderId
    const current = players[currentTurnId]

    const tray = myBiddingTurn ? (
      <div style={{ display: 'flex', gap: 10 }}>
        <PrimaryButton label={`Raise to ${clampedBid}`} onClick={() => raiseBid(clampedBid)} style={{ flex: 1.4, width: 'auto' }} />
        <SecondaryButton label="Pass" onClick={passBid} style={{ flex: 1, width: 'auto' }} />
      </div>
    ) : (
      <WaitingTray names={current ? [current.name] : []} initials={current ? [initialsOf(currentTurnId)] : undefined}
        label={me.passed ? `You passed. Waiting for ${current?.name ?? '…'}` : myPlayerId === highBidderId
          ? `You hold the bid. Waiting for ${current?.name ?? '…'}`
          : `Waiting for ${current?.name ?? '…'} to raise or pass`} />
    )

    return layout(
      <TopStrip phase={`Round ${round}, bidding`} right={turnLabel(currentTurnId)} />,
      <>
        {heading('Highest bid', `${nameOf(highBidderId)}: ${currentBid}`, `${plural(maxBid, 'coaster')} on the table`)}
        <div>
          {active.map(id => {
            const p = players[id]
            const status = id === highBidderId ? `bid ${currentBid}` : p.passed ? 'passed' : id === currentTurnId ? 'deciding' : ''
            return (
              <PlayerRow key={id} p={p} initials={initialsOf(id)} you={id === myPlayerId} turn={id === currentTurnId}
                stack={<CoasterStack stack={p.stack} />} status={status} />
            )
          })}
        </div>
        {myBiddingTurn && (
          <div>
            <Stepper label="Raise to" value={clampedBid} min={currentBid + 1} max={maxBid} onChange={setBidValue} />
            {clampedBid === maxBid && (
              <div style={{ ...T.small, color: C.smoke, marginTop: 6 }}>That’s every coaster, so you flip straight away.</div>
            )}
          </div>
        )}
        <HandPanel hand={me.hand} stack={me.stack} />
      </>,
      tray,
      undefined,
      myBiddingTurn,
    )
  }

  // ── Flipping ─────────────────────────────────────────────────────────────

  if (phase === 'flipping') {
    const isFlipper = myPlayerId === highBidderId
    const ownDone = myFlipped >= me.stack.length
    const flipper = players[highBidderId]
    const left = currentBid - flippedSoFar

    const tray = isFlipper && isMyTurn && !ownDone ? (
      <PrimaryButton label="Flip your top coaster" onClick={() => flipCoaster(myPlayerId)} />
    ) : isFlipper ? null : (
      <WaitingTray names={flipper ? [flipper.name] : []} initials={flipper ? [initialsOf(highBidderId)] : undefined}
        label={`${flipper?.name ?? '…'} is flipping`} />
    )

    return layout(
      <TopStrip phase={`Round ${round}, flipping`} right={
        <span style={{ ...T.label, color: C.chalk, whiteSpace: 'nowrap' }}>{flippedSoFar} of {currentBid}</span>
      } />,
      <>
        {heading(isFlipper ? 'Your bid' : `${flipper?.name ?? '…'}’s bid`, `Flip ${currentBid}`,
          isFlipper
            ? ownDone ? `${plural(left, 'more rose')} to go. Tap a stack to flip its top coaster.` : 'Your own stack comes first.'
            : `${plural(left, 'more rose')} to go.`)}
        <div>
          {seated.map(id => {
            const p = players[id]
            const flipped = flippedCounts[id] ?? 0
            const remaining = p.stack.length - flipped
            const canFlip = isFlipper && isMyTurn && id !== myPlayerId && ownDone && remaining > 0
            return (
              <PlayerRow key={id} p={p} initials={initialsOf(id)} you={id === myPlayerId}
                turn={canFlip || (id === myPlayerId && isFlipper && !ownDone)}
                stack={<CoasterStack stack={p.stack} revealed={flipped} />}
                status={p.stack.length > 0 && remaining === 0 ? 'all flipped' : undefined}
                action={canFlip ? (
                  <SecondaryButton compact label="Flip" onClick={() => flipCoaster(id)} ariaLabel={`Flip ${p.name}’s top coaster`}
                    style={{ width: 'auto', padding: '0 16px' }} />
                ) : undefined} />
            )
          })}
        </div>
        {!isFlipper && <HandPanel hand={me.hand} stack={me.stack} />}
      </>,
      tray,
      undefined,
      isFlipper && isMyTurn,
    )
  }

  // ── Game over ────────────────────────────────────────────────────────────

  if (gs.winner) {
    const ranked = [...seated].sort((a, b) => players[b].tokens - players[a].tokens)
    const iWon = gs.winner === myPlayerId
    return (
      <>
        <Screen fixedHeight>
          <TopStrip phase="Game over" />
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 12px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {heading('Two wins', iWon ? 'You win' : `${players[gs.winner]?.name ?? '…'} wins`,
              `${nameOf(gs.winner)} flipped ${currentBid} without a skull.`)}
            <div>
              {ranked.map(id => (
                <PlayerRow key={id} p={players[id]} initials={initialsOf(id)} you={id === myPlayerId} turn={id === gs.winner}
                  stack={<span />} status={id === gs.winner ? 'winner' : players[id].eliminated ? 'out' : undefined} />
              ))}
            </div>
          </div>
          <ActionTray safeBottom>
            {skullAmHost
              ? <PrimaryButton label="Play again" onClick={handlePlayAgain} />
              : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to play again` : 'Waiting for the host'} />}
            <DangerButton compact label={skullAmHost ? 'Close room' : 'Leave room'} onClick={() => setConfirmExit(true)} />
          </ActionTray>
        </Screen>
        {confirmExit && (
          <ConfirmRoomExit kind={skullAmHost ? 'close' : 'leave'} onCancel={() => setConfirmExit(false)}
            onConfirm={async () => { setConfirmExit(false); await (skullAmHost ? closeRoom() : leaveGame()) }} />
        )}
      </>
    )
  }

  // ── Round over ───────────────────────────────────────────────────────────

  if (phase === 'roundEnd') {
    const isSkull = gs.roundResult === 'skull'
    const flipperIsMe = highBidderId === myPlayerId
    const ownerId = gs.skullOwnerId
    const owner = ownerId ? players[ownerId] : null
    const pool = [...me.hand, ...me.stack]
    const poolLeft = pool.length - (me.lostCoaster ? 1 : 0)

    const title = isSkull ? 'Skull' : 'Made it'
    const sub = isSkull
      ? `${nameOf(highBidderId)} flipped ${ownerId === highBidderId ? (flipperIsMe ? 'your own' : 'their own') : ownerId === myPlayerId ? 'your' : `${owner?.name ?? '…'}’s`} skull.`
      : `${nameOf(gs.roundWinnerId ?? highBidderId)} flipped ${currentBid} without a skull.`

    const penalty = isSkull && flipperIsMe && (gs.ownSkullPenaltyPending ? (
      <div style={{ background: 'var(--pg-raised)', borderRadius: 14, padding: 14 }}>
        <div style={{ ...T.label, color: C.chalk }}>You hit your own skull. Choose a coaster to lose.</div>
        <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>Only you see this.</div>
        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
          <SecondaryButton compact label={`Lose a rose (${pool.filter(c => c === 'flower').length})`} disabled={!pool.includes('flower')}
            onClick={() => applyOwnSkullPenalty('flower')} style={{ flex: 1, width: 'auto' }} />
          <SecondaryButton compact label="Lose the skull" disabled={!pool.includes('skull')}
            onClick={() => applyOwnSkullPenalty('skull')} style={{ flex: 1, width: 'auto' }} />
        </div>
      </div>
    ) : (
      <p style={{ ...T.body, color: C.chalk, margin: 0 }}>
        {me.eliminated
          ? 'You lost your last coaster. You’re out.'
          : `You lost a coaster${ownerId === myPlayerId ? '' : ', picked at random'}. ${plural(poolLeft, 'coaster')} left.`}
      </p>
    ))

    return layout(
      <TopStrip phase={`Round ${round} over`} />,
      <>
        {heading(isSkull ? 'Skull found' : 'Every coaster a rose', title, sub)}
        {penalty}
        <div>
          {seated.map(id => {
            const p = players[id]
            return (
              <PlayerRow key={id} p={p} initials={initialsOf(id)} you={id === myPlayerId} turn={id === (isSkull ? ownerId : gs.roundWinnerId)}
                stack={<CoasterStack stack={p.stack} revealed={flippedCounts[id] ?? 0} />}
                status={p.eliminated ? 'out' : undefined} />
            )
          })}
        </div>
      </>,
      skullAmHost
        ? <PrimaryButton onClick={nextRound} disabled={!!gs.ownSkullPenaltyPending}
            label={gs.ownSkullPenaltyPending ? 'Waiting for the penalty choice' : 'Next round'} />
        : <WaitingTray names={host ? [host.name] : []} label={gs.ownSkullPenaltyPending
            ? `Waiting for ${players[highBidderId]?.name ?? '…'} to choose a coaster to lose`
            : 'Waiting for the host to start the next round'} />,
    )
  }

  return null
}
