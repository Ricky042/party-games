import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { HomeIndicator, BG_BOTC } from '../components/shared'
import { SkullGameState, SkullPlayer, CoasterType } from '../types/skull'
import {
  nextActivePlayer, activePlayers, totalPlaced, totalFlipped,
} from '../utils/skullLogic'

type GameHook = ReturnType<typeof useGame>

// ── Coaster display ──────────────────────────────────────────────────────────

function CoasterIcon({ type, size = 36, hidden = false }: { type?: CoasterType; size?: number; hidden?: boolean }) {
  if (hidden) {
    return (
      <div style={{
        width: size, height: size, borderRadius: '50%',
        background: 'rgba(28,18,56,.8)',
        border: '2px solid rgba(201,168,76,.3)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <span style={{ fontSize: size * 0.4, opacity: 0.4 }}>?</span>
      </div>
    )
  }
  const isSkull = type === 'skull'
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: isSkull
        ? 'linear-gradient(145deg, #1a0a0a, #2d0d0d)'
        : 'linear-gradient(145deg, #1a2f1a, #0d2b10)',
      border: `2px solid ${isSkull ? 'rgba(239,68,68,.6)' : 'rgba(34,197,94,.5)'}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0,
      boxShadow: isSkull ? '0 0 10px rgba(239,68,68,.2)' : '0 0 10px rgba(34,197,94,.15)',
    }}>
      <span style={{ fontSize: size * 0.45 }}>{isSkull ? '💀' : '🌸'}</span>
    </div>
  )
}

// ── Player row for other players ─────────────────────────────────────────────

function OtherPlayerRow({
  player, stackCount, flippedCount, isCurrentTurn, canFlipFrom, onFlip,
}: {
  player: SkullPlayer
  stackCount: number
  flippedCount: number
  isCurrentTurn: boolean
  canFlipFrom: boolean
  onFlip?: () => void
}) {
  const remaining = stackCount - flippedCount

  return (
    <div
      className="flex items-center gap-3"
      style={{
        padding: '10px 14px',
        borderRadius: 12,
        background: isCurrentTurn ? 'rgba(201,168,76,.08)' : 'rgba(28,18,56,.4)',
        border: `1px solid ${isCurrentTurn ? 'rgba(201,168,76,.35)' : 'rgba(136,120,168,.15)'}`,
      }}
    >
      {/* Color dot + name */}
      <div style={{ width: 8, height: 8, borderRadius: '50%', background: player.color, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 14, color: '#e0d8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {player.name}
          {player.eliminated && <span style={{ color: '#ef4444', marginLeft: 6, fontSize: 11 }}>eliminated</span>}
          {player.passed && !player.eliminated && <span style={{ color: '#8878a8', marginLeft: 6, fontSize: 11 }}>passed</span>}
        </p>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', marginTop: 2 }}>
          {'🌟'.repeat(player.tokens)}{player.tokens === 0 ? '○ ○' : player.tokens === 1 ? ' ○' : ''} · {stackCount} placed{flippedCount > 0 ? ` · ${flippedCount} flipped` : ''}
        </p>
      </div>

      {/* Stack hidden coasters */}
      <div className="flex gap-1">
        {Array.from({ length: remaining }).map((_, i) => (
          <CoasterIcon key={i} hidden size={28} />
        ))}
        {Array.from({ length: flippedCount }).map((_, i) => (
          <div key={`f-${i}`} style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(34,197,94,.15)', border: '2px solid rgba(34,197,94,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13 }}>🌸</div>
        ))}
      </div>

      {/* Flip button */}
      {canFlipFrom && remaining > 0 && (
        <button
          className="touch-manipulation"
          style={{
            padding: '6px 12px', borderRadius: 8, flexShrink: 0,
            background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.4)',
            fontFamily: 'Georgia, serif', fontSize: 12, color: '#c9a84c',
          }}
          onClick={onFlip}
        >
          Flip
        </button>
      )}
    </div>
  )
}

// ── Main screen ──────────────────────────────────────────────────────────────

export function SkullGameScreen({ game }: { game: GameHook }) {
  const { skullGameState, skullMyPlayer, myPlayerId, updateRoom, leaveGame } = game
  const [bidInput, setBidInput] = useState('')
  const [showBidInput, setShowBidInput] = useState(false)

  if (!skullGameState || !skullMyPlayer) return null

  const gs = skullGameState
  const { players, seatOrder, phase, currentTurnId, currentBid, highBidderId, flippedCounts } = gs
  const isMyTurn = currentTurnId === myPlayerId
  const me = skullMyPlayer
  const active = activePlayers(seatOrder, players)

  // ── Action handlers ──────────────────────────────────────────────────────

  async function placeCoaster(type: CoasterType) {
    if (!isMyTurn || me.eliminated) return
    const newHand = [...me.hand]
    const idx = newHand.indexOf(type)
    if (idx === -1) return
    newHand.splice(idx, 1)
    const newStack = [...me.stack, type]
    const nextId = nextActivePlayer(seatOrder, players, myPlayerId)

    await updateRoom({
      [`players/${myPlayerId}/hand`]: newHand,
      [`players/${myPlayerId}/stack`]: newStack,
      currentTurnId: nextId,
    })
  }

  async function startBid(amount: number) {
    if (!isMyTurn || me.stack.length === 0) return
    const maxBid = active.reduce((sum, id) => sum + players[id].stack.length, 0)
    if (amount < 1 || amount > maxBid) return

    // Next player clockwise who isn't the bidder
    const nextId = nextActivePlayer(seatOrder, players, myPlayerId)

    await updateRoom({
      phase: 'bidding',
      currentBid: amount,
      highBidderId: myPlayerId,
      currentTurnId: nextId,
      // Clear passed state from placing
      ...Object.fromEntries(active.map(id => [`players/${id}/passed`, false])),
    })
    setShowBidInput(false)
    setBidInput('')
  }

  async function raiseBid(amount: number) {
    if (!isMyTurn || me.eliminated || me.passed) return
    if (amount <= currentBid) return

    const nextId = nextActivePlayer(seatOrder, players, myPlayerId, true)

    await updateRoom({
      currentBid: amount,
      highBidderId: myPlayerId,
      currentTurnId: nextId,
    })
    setShowBidInput(false)
    setBidInput('')
  }

  async function passBid() {
    if (!isMyTurn || me.eliminated || me.passed) return

    const updatedPlayers = { ...players, [myPlayerId]: { ...players[myPlayerId], passed: true } }
    const stillIn = active.filter(id => !updatedPlayers[id].passed && id !== highBidderId)

    if (stillIn.length === 0) {
      // High bidder wins — move to flipping
      // Must flip own stack first: set flippedCounts to 0 for all
      const fc: Record<string, number> = {}
      active.forEach(id => { fc[id] = 0 })
      await updateRoom({
        [`players/${myPlayerId}/passed`]: true,
        phase: 'flipping',
        currentTurnId: highBidderId,
        flippedCounts: fc,
      })
    } else {
      const nextId = nextActivePlayer(seatOrder, updatedPlayers, myPlayerId, true)
      await updateRoom({
        [`players/${myPlayerId}/passed`]: true,
        currentTurnId: nextId,
      })
    }
  }

  async function flipCoaster(targetPlayerId: string) {
    if (!isMyTurn || myPlayerId !== highBidderId) return

    const targetPlayer = players[targetPlayerId]
    const flipped = flippedCounts[targetPlayerId] ?? 0
    const flippedTotal = totalFlipped(flippedCounts)

    // Must flip own stack first
    if (targetPlayerId !== myPlayerId && (flippedCounts[myPlayerId] ?? 0) < me.stack.length) return

    const nextFlipIndex = flipped  // index into stack (bottom to top)
    if (nextFlipIndex >= targetPlayer.stack.length) return

    const coaster = targetPlayer.stack[nextFlipIndex]
    const newFlippedCounts = { ...flippedCounts, [targetPlayerId]: flipped + 1 }
    const newTotal = flippedTotal + 1

    if (coaster === 'skull') {
      // Round fails — randomly remove one of the flipper's coasters from hand (or stack)
      const allFlipperCoasters = [...me.hand, ...me.stack]
      const removeIdx = Math.floor(Math.random() * allFlipperCoasters.length)
      const removed = allFlipperCoasters[removeIdx]
      const newHand = [...me.hand]
      const skullIdx = newHand.indexOf(removed)
      let finalHand = newHand
      if (skullIdx !== -1) {
        finalHand = [...newHand]
        finalHand.splice(skullIdx, 1)
      } else {
        // Remove from stack (shouldn't normally happen unless placed all)
        finalHand = [...newHand]
      }

      const eliminated = finalHand.length + me.stack.length - 1 <= 0  // -1 because stack also clears

      await updateRoom({
        phase: 'roundEnd',
        flippedCounts: newFlippedCounts,
        roundResult: 'skull',
        roundWinnerId: null,
        skullOwnerId: targetPlayerId,
        [`players/${myPlayerId}/hand`]: finalHand,
        [`players/${myPlayerId}/eliminated`]: eliminated,
      })
    } else if (newTotal >= currentBid) {
      // Success!
      const newTokens = me.tokens + 1
      const won = newTokens >= 2
      await updateRoom({
        phase: 'roundEnd',
        flippedCounts: newFlippedCounts,
        roundResult: 'success',
        roundWinnerId: myPlayerId,
        skullOwnerId: null,
        [`players/${myPlayerId}/tokens`]: newTokens,
        ...(won ? { winner: myPlayerId } : {}),
      })
    } else {
      await updateRoom({
        flippedCounts: newFlippedCounts,
      })
    }
  }

  async function nextRound() {
    if (!skullGameState) return
    // Round winner goes first next round; if none (skull), skull owner goes first
    const nextStarterId = gs.roundWinnerId ?? gs.roundStarterId ?? active[0]
    const aliveActive = active.filter(id => !players[id].eliminated)

    // Rebuild players for new round — restore hands
    const updatedPlayers: Record<string, unknown> = {}
    for (const id of aliveActive) {
      updatedPlayers[`players/${id}/stack`] = []
      updatedPlayers[`players/${id}/passed`] = false
    }

    // If game is won, phase is already 'ended' via winner field
    if (gs.winner) return

    await updateRoom({
      phase: 'placing',
      round: gs.round + 1,
      roundStarterId: nextStarterId,
      currentTurnId: nextStarterId,
      currentBid: 0,
      highBidderId: '',
      flippedCounts: {},
      roundResult: null,
      roundWinnerId: null,
      skullOwnerId: null,
      ...updatedPlayers,
    })
  }

  // ── Render helpers ───────────────────────────────────────────────────────

  const othersOrdered = seatOrder.filter(id => id !== myPlayerId && players[id])
  const maxBid = active.reduce((sum, id) => sum + players[id].stack.length, 0)
  const flippedSoFar = totalFlipped(flippedCounts)
  const myFlipped = flippedCounts[myPlayerId] ?? 0

  const canFlipOthers = phase === 'flipping'
    && myPlayerId === highBidderId
    && myFlipped >= me.stack.length

  function renderPlacingActions() {
    if (!isMyTurn || me.eliminated) return null
    const hasFlower = me.hand.includes('flower')
    const hasSkull = me.hand.includes('skull')
    const canBid = me.stack.length > 0 && totalPlaced(players) >= active.length

    return (
      <div className="flex flex-col gap-3">
        {me.hand.length > 0 && (
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8 }}>
              Place a Coaster
            </p>
            <div className="flex gap-3">
              {hasFlower && (
                <button
                  className="flex-1 flex items-center justify-center gap-2 touch-manipulation active:scale-95 transition-transform"
                  style={{ height: 48, borderRadius: 12, background: 'rgba(34,197,94,.1)', border: '1px solid rgba(34,197,94,.3)' }}
                  onClick={() => placeCoaster('flower')}
                >
                  <span style={{ fontSize: 20 }}>🌸</span>
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 14, color: '#86efac' }}>Flower</span>
                </button>
              )}
              {hasSkull && (
                <button
                  className="flex-1 flex items-center justify-center gap-2 touch-manipulation active:scale-95 transition-transform"
                  style={{ height: 48, borderRadius: 12, background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.3)' }}
                  onClick={() => placeCoaster('skull')}
                >
                  <span style={{ fontSize: 20 }}>💀</span>
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 14, color: '#fca5a5' }}>Skull</span>
                </button>
              )}
            </div>
          </div>
        )}

        {canBid && (
          <div>
            {showBidInput ? (
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={maxBid}
                  value={bidInput}
                  onChange={e => setBidInput(e.target.value)}
                  className="flex-1 rounded-lg px-3 py-2"
                  style={{
                    background: 'rgba(28,18,56,.8)', border: '1px solid rgba(201,168,76,.3)',
                    color: '#e0d8f0', fontFamily: 'Georgia, serif', fontSize: 16, outline: 'none',
                  }}
                  placeholder={`1–${maxBid}`}
                  autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') startBid(Number(bidInput)); if (e.key === 'Escape') setShowBidInput(false) }}
                />
                <button
                  className="touch-manipulation"
                  style={{ padding: '8px 14px', borderRadius: 10, background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.4)', color: '#c9a84c', fontFamily: 'Georgia, serif', fontSize: 13 }}
                  onClick={() => startBid(Number(bidInput))}
                >
                  Bid
                </button>
                <button
                  className="touch-manipulation"
                  style={{ padding: '8px 14px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(136,120,168,.3)', color: '#8878a8', fontFamily: 'Georgia, serif', fontSize: 13 }}
                  onClick={() => setShowBidInput(false)}
                >
                  ✕
                </button>
              </div>
            ) : (
              <button
                className="w-full touch-manipulation active:scale-95 transition-transform"
                style={{ height: 44, borderRadius: 12, background: 'rgba(201,168,76,.1)', border: '1px solid rgba(201,168,76,.35)', fontFamily: 'Georgia, serif', fontSize: 14, color: '#c9a84c' }}
                onClick={() => setShowBidInput(true)}
              >
                Start a Bid
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  function renderBiddingActions() {
    if (!isMyTurn || me.eliminated || me.passed || myPlayerId === highBidderId) return null

    return (
      <div className="flex flex-col gap-3">
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#e0d8f0' }}>
          Current bid: <b style={{ color: '#c9a84c', fontSize: 15 }}>{currentBid}</b> of {maxBid} coasters
        </p>
        {showBidInput ? (
          <div className="flex gap-2">
            <input
              type="number"
              min={currentBid + 1}
              max={maxBid}
              value={bidInput}
              onChange={e => setBidInput(e.target.value)}
              className="flex-1 rounded-lg px-3 py-2"
              style={{
                background: 'rgba(28,18,56,.8)', border: '1px solid rgba(201,168,76,.3)',
                color: '#e0d8f0', fontFamily: 'Georgia, serif', fontSize: 16, outline: 'none',
              }}
              placeholder={`${currentBid + 1}–${maxBid}`}
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter') raiseBid(Number(bidInput)); if (e.key === 'Escape') setShowBidInput(false) }}
            />
            <button
              className="touch-manipulation"
              style={{ padding: '8px 14px', borderRadius: 10, background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.4)', color: '#c9a84c', fontFamily: 'Georgia, serif', fontSize: 13 }}
              onClick={() => raiseBid(Number(bidInput))}
            >
              Raise
            </button>
            <button
              className="touch-manipulation"
              style={{ padding: '8px 14px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(136,120,168,.3)', color: '#8878a8', fontFamily: 'Georgia, serif', fontSize: 13 }}
              onClick={() => setShowBidInput(false)}
            >
              ✕
            </button>
          </div>
        ) : (
          <div className="flex gap-3">
            <button
              className="flex-1 touch-manipulation active:scale-95 transition-transform"
              style={{ height: 48, borderRadius: 12, background: 'rgba(201,168,76,.12)', border: '1px solid rgba(201,168,76,.4)', fontFamily: 'Georgia, serif', fontSize: 14, color: '#c9a84c' }}
              onClick={() => setShowBidInput(true)}
            >
              Raise Bid
            </button>
            <button
              className="flex-1 touch-manipulation active:scale-95 transition-transform"
              style={{ height: 48, borderRadius: 12, background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.3)', fontFamily: 'Georgia, serif', fontSize: 14, color: '#fca5a5' }}
              onClick={passBid}
            >
              Pass
            </button>
          </div>
        )}
      </div>
    )
  }

  function renderFlippingActions() {
    if (myPlayerId !== highBidderId) return null

    const ownRemaining = me.stack.length - myFlipped
    if (ownRemaining > 0) {
      return (
        <button
          className="w-full touch-manipulation active:scale-95 transition-transform"
          disabled={!isMyTurn}
          style={{
            height: 52, borderRadius: 14,
            background: isMyTurn ? 'rgba(201,168,76,.15)' : 'rgba(136,120,168,.08)',
            border: `1px solid ${isMyTurn ? 'rgba(201,168,76,.5)' : 'rgba(136,120,168,.15)'}`,
            fontFamily: 'Georgia, serif', fontSize: 14,
            color: isMyTurn ? '#c9a84c' : 'rgba(136,120,168,.3)',
          }}
          onClick={() => flipCoaster(myPlayerId)}
        >
          Flip Your Own Stack ({ownRemaining} remaining)
        </button>
      )
    }

    if (canFlipOthers) {
      return (
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#8878a8', textAlign: 'center' }}>
          Tap "Flip" next to any player to reveal their coaster
        </p>
      )
    }

    return null
  }

  // ── Main render ──────────────────────────────────────────────────────────

  const phaseLabel = phase === 'placing' ? 'Placing Phase'
    : phase === 'bidding' ? 'Bidding Phase'
    : phase === 'flipping' ? 'Flipping Phase'
    : phase === 'roundEnd' ? 'Round Over'
    : ''

  const highBidderName = highBidderId ? players[highBidderId]?.name : ''

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_BOTC }}>
      <div className="starfield absolute inset-0 pointer-events-none" />

      <div className="flex-1 flex flex-col z-10 overflow-y-auto">
        <div className="my-auto flex flex-col gap-4 px-[18px] py-4 w-full">

          {/* Phase header */}
          <div className="text-center">
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 18, color: '#f0dca0', letterSpacing: 1 }}>
              {phaseLabel}
            </p>
            {phase === 'placing' && (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 3 }}>
                Round {gs.round} · {isMyTurn ? 'Your turn' : `${players[currentTurnId]?.name ?? ''}'s turn`}
              </p>
            )}
            {phase === 'bidding' && (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 3 }}>
                {highBidderName} bid {currentBid} · {isMyTurn ? 'Your turn' : `${players[currentTurnId]?.name ?? ''}'s turn`}
              </p>
            )}
            {phase === 'flipping' && (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 3 }}>
                {players[highBidderId]?.name} must flip {currentBid} coasters · {flippedSoFar} flipped
              </p>
            )}
          </div>

          {/* My hand */}
          <div className="rounded-[14px] p-4" style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.2)' }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 }}>
              Your Coasters · {me.tokens >= 2 ? '★ ★' : me.tokens === 1 ? '★ ○' : '○ ○'} tokens
            </p>
            <div className="flex gap-3 items-end">
              {/* Hand */}
              <div className="flex flex-col gap-1">
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', textTransform: 'uppercase', letterSpacing: 1 }}>Hand</p>
                <div className="flex gap-2">
                  {me.hand.length === 0
                    ? <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.4)', padding: '4px 0' }}>empty</p>
                    : me.hand.map((c, i) => <CoasterIcon key={i} type={c} size={38} />)
                  }
                </div>
              </div>
              {/* Divider */}
              <div style={{ width: 1, alignSelf: 'stretch', background: 'rgba(136,120,168,.15)' }} />
              {/* Stack */}
              <div className="flex flex-col gap-1">
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', textTransform: 'uppercase', letterSpacing: 1 }}>Stack ({me.stack.length})</p>
                <div className="flex gap-2">
                  {me.stack.length === 0
                    ? <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.4)', padding: '4px 0' }}>none placed</p>
                    : me.stack.map((c, i) => {
                        const revealed = (flippedCounts[myPlayerId] ?? 0) > i
                        return <CoasterIcon key={i} type={c} size={38} hidden={!revealed && phase !== 'roundEnd'} />
                      })
                  }
                </div>
              </div>
            </div>
          </div>

          {/* Other players */}
          <div className="flex flex-col gap-2">
            {othersOrdered.map(id => {
              const p = players[id]
              const flippedFromThisPlayer = flippedCounts[id] ?? 0
              const isTheirTurn = currentTurnId === id

              const canFlipFromThis = canFlipOthers
                && id !== myPlayerId
                && flippedFromThisPlayer < p.stack.length

              // In roundEnd, reveal the stack that had the skull
              const showReveal = phase === 'roundEnd' && gs.skullOwnerId === id

              return (
                <div key={id}>
                  <OtherPlayerRow
                    player={p}
                    stackCount={p.stack.length}
                    flippedCount={flippedFromThisPlayer}
                    isCurrentTurn={isTheirTurn}
                    canFlipFrom={canFlipFromThis}
                    onFlip={() => flipCoaster(id)}
                  />
                  {showReveal && (
                    <div className="flex gap-2 px-4 pt-2">
                      {p.stack.map((c, i) => <CoasterIcon key={i} type={c} size={30} />)}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Actions */}
          <div>
            {phase === 'placing' && renderPlacingActions()}
            {phase === 'bidding' && renderBiddingActions()}
            {phase === 'flipping' && renderFlippingActions()}
          </div>

          {/* Waiting message */}
          {(phase === 'placing' || phase === 'bidding') && !isMyTurn && !me.eliminated && !me.passed && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(136,120,168,.55)', textAlign: 'center' }}>
              Waiting for {players[currentTurnId]?.name ?? '…'}
            </p>
          )}
          {phase === 'bidding' && me.passed && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}>
              You've passed this round.
            </p>
          )}
          {phase === 'flipping' && myPlayerId !== highBidderId && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(136,120,168,.55)', textAlign: 'center' }}>
              {players[highBidderId]?.name} is flipping…
            </p>
          )}

          {/* Round end result */}
          {phase === 'roundEnd' && (
            <RoundEndPanel
              gs={gs}
              players={players}
              myPlayerId={myPlayerId}
              amHost={game.skullAmHost}
              onNextRound={nextRound}
              onLeave={leaveGame}
            />
          )}

          {/* Game ended */}
          {gs.winner && phase !== 'roundEnd' && (
            <WinPanel
              winnerId={gs.winner}
              players={players}
              myPlayerId={myPlayerId}
              onLeave={leaveGame}
            />
          )}

        </div>
      </div>

      <HomeIndicator />
    </div>
  )
}

// ── Round end panel ──────────────────────────────────────────────────────────

function RoundEndPanel({
  gs, players, myPlayerId, amHost, onNextRound, onLeave,
}: {
  gs: SkullGameState
  players: Record<string, SkullPlayer>
  myPlayerId: string
  amHost: boolean
  onNextRound: () => void
  onLeave: () => void
}) {
  const { roundResult, roundWinnerId, skullOwnerId, winner } = gs

  if (winner) {
    return (
      <WinPanel winnerId={winner} players={players} myPlayerId={myPlayerId} onLeave={onLeave} />
    )
  }

  return (
    <div className="rounded-[14px] p-4 flex flex-col gap-3" style={{ background: 'rgba(28,18,56,.6)', border: '1px solid rgba(201,168,76,.25)' }}>
      {roundResult === 'success' ? (
        <>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#f0dca0', textAlign: 'center' }}>
            ✦ Success!
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(201,185,220,.8)', textAlign: 'center' }}>
            {roundWinnerId === myPlayerId ? 'You flipped' : `${players[roundWinnerId ?? '']?.name} flipped`} {gs.currentBid} coasters without a skull!
            {' '}{roundWinnerId === myPlayerId ? 'You earn' : 'They earn'} a token.
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', textAlign: 'center' }}>
            {players[roundWinnerId ?? '']?.name} — {players[roundWinnerId ?? '']?.tokens} token{players[roundWinnerId ?? '']?.tokens !== 1 ? 's' : ''}
          </p>
        </>
      ) : (
        <>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#ef4444', textAlign: 'center' }}>
            💀 Skull!
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(201,185,220,.8)', textAlign: 'center' }}>
            {players[gs.highBidderId]?.name} found {skullOwnerId === gs.highBidderId ? 'their own skull' : `${players[skullOwnerId ?? '']?.name}'s skull`}!
            {' '}They lose a coaster.
          </p>
          {players[gs.highBidderId]?.eliminated && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#ef4444', textAlign: 'center' }}>
              {players[gs.highBidderId]?.name === players[myPlayerId]?.name ? 'You are' : `${players[gs.highBidderId]?.name} is`} eliminated!
            </p>
          )}
        </>
      )}

      {amHost && (
        <button
          className="w-full touch-manipulation active:scale-95 transition-transform"
          style={{
            height: 48, borderRadius: 12, marginTop: 4,
            background: 'linear-gradient(145deg, #e2c97e, #c9a84c)',
            color: '#16101f', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 15,
          }}
          onClick={onNextRound}
        >
          Next Round
        </button>
      )}
      {!amHost && (
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}>
          Waiting for host to start next round…
        </p>
      )}
    </div>
  )
}

// ── Win panel ────────────────────────────────────────────────────────────────

function WinPanel({
  winnerId, players, myPlayerId, onLeave,
}: {
  winnerId: string
  players: Record<string, SkullPlayer>
  myPlayerId: string
  onLeave: () => void
}) {
  const isMe = winnerId === myPlayerId
  const winnerName = players[winnerId]?.name ?? 'Someone'

  return (
    <div className="rounded-[14px] p-5 flex flex-col gap-4 items-center" style={{ background: 'rgba(28,18,56,.8)', border: '1px solid rgba(201,168,76,.4)' }}>
      <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 22, color: '#f0dca0', letterSpacing: 1 }}>
        {isMe ? '★ You Win! ★' : `${winnerName} Wins!`}
      </p>
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(201,185,220,.7)', textAlign: 'center' }}>
        {isMe ? 'You collected 2 tokens.' : `${winnerName} collected 2 tokens.`}
      </p>
      <button
        className="w-full touch-manipulation active:scale-95 transition-transform"
        style={{
          height: 48, borderRadius: 12,
          background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.4)',
          color: '#c9a84c', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 15,
        }}
        onClick={onLeave}
      >
        Leave Game
      </button>
    </div>
  )
}
