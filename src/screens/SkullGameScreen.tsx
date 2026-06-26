import { useState, useEffect } from 'react'
import type { useGame } from '../hooks/useGame'
import { SignalTopBar } from '../components/shared'
import { CoasterType } from '../types/skull'
import { nextActivePlayer, activePlayers, totalFlipped } from '../utils/skullLogic'

type GameHook = ReturnType<typeof useGame>

// ── Shared small components ──────────────────────────────────────────────────

function TokenDots({ count, size = 18 }: { count: number; size?: number }) {
  return (
    <div className="flex gap-1">
      {[0, 1].map(i => (
        <div key={i} className={i < count ? 'animate-glow-gold' : ''}
          style={{
            width: size, height: size, borderRadius: '50%', flexShrink: 0,
            background: i < count ? 'linear-gradient(145deg, #e2c97e, #c9a84c)' : 'transparent',
            border: i < count ? 'none' : '1.5px solid rgba(201,168,76,.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: size * 0.55, color: '#16101f',
          }}>
          {i < count ? '★' : ''}
        </div>
      ))}
    </div>
  )
}

function CoasterVisible({ type, size = 44 }: { type: CoasterType; size?: number }) {
  const isSkull = type === 'skull'
  return (
    <div className={isSkull ? 'animate-skull-pulse' : 'animate-flower-glow'}
      style={{
        width: size, height: size, borderRadius: '50%', flexShrink: 0,
        background: isSkull
          ? 'linear-gradient(145deg, #2a0a0a, #1a0808)'
          : 'linear-gradient(145deg, #1a2f1a, #0d2b10)',
        border: `2px solid ${isSkull ? 'rgba(239,68,68,.6)' : 'rgba(34,197,94,.55)'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: size * 0.45,
      }}>
      {isSkull ? '💀' : '🌸'}
    </div>
  )
}

function CoasterHidden({ size = 30, overlap = false }: { size?: number; overlap?: boolean }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: 'linear-gradient(145deg, #201840, #160e30)',
      border: '2px solid rgba(201,168,76,.3)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.38, color: 'rgba(201,168,76,.45)',
      ...(overlap ? { marginLeft: -size * 0.33, position: 'relative' } : {}),
    }}>
      ?
    </div>
  )
}

function CoasterRevealed({ type, size = 32 }: { type: CoasterType; size?: number }) {
  const isSkull = type === 'skull'
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: isSkull ? 'linear-gradient(145deg, #2a0a0a, #1a0808)' : 'linear-gradient(145deg, #1a2f1a, #0d2b10)',
      border: `2px solid ${isSkull ? 'rgba(239,68,68,.6)' : 'rgba(34,197,94,.55)'}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.45,
    }}>
      {isSkull ? '💀' : '🌸'}
    </div>
  )
}

// Overlapping stack of hidden coasters
function HiddenStack({ count }: { count: number }) {
  if (count === 0) return <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.4)' }}>—</span>
  return (
    <div className="flex" style={{ position: 'relative' }}>
      {Array.from({ length: Math.min(count, 4) }).map((_, i) => (
        <div key={i} style={{ marginLeft: i === 0 ? 0 : -10, position: 'relative', zIndex: i }}>
          <CoasterHidden size={30} />
        </div>
      ))}
      {count > 4 && (
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(201,168,76,.5)', marginLeft: 6, alignSelf: 'center' }}>
          +{count - 4}
        </span>
      )}
    </div>
  )
}

// ── Main screen ──────────────────────────────────────────────────────────────

export function SkullGameScreen({ game }: { game: GameHook }) {
  const { skullGameState, skullMyPlayer, skullAmHost, myPlayerId, updateRoom, leaveGame } = game
  const [bidValue, setBidValue] = useState(1)
  const [wantsToBid, setWantsToBid] = useState(false)
  const [challengeBid, setChallengeBid] = useState(1)
  // Stored flip counts while flipper decides which card to lose after hitting own skull
  const [pendingSkullPenalty, setPendingSkullPenalty] = useState<Record<string, number> | null>(null)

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
        // Hit own skull — let the player choose which card type to lose
        setPendingSkullPenalty(newFlippedCounts)
        return
      }
      // Hit someone else's skull — random card removed from entire pool
      const pool = [...me.hand, ...me.stack]
      const randomType = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : 'flower'
      const { newHand, newStack } = poolRemove(me.hand, me.stack, randomType)
      const eliminated = newHand.length + newStack.length === 0
      await updateRoom({
        phase: 'roundEnd', flippedCounts: newFlippedCounts,
        roundResult: 'skull', roundWinnerId: null,
        skullOwnerId: targetPlayerId,
        [`players/${myPlayerId}/hand`]: newHand,
        [`players/${myPlayerId}/stack`]: newStack,
        [`players/${myPlayerId}/eliminated`]: eliminated,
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
    if (!pendingSkullPenalty) return
    const { newHand, newStack } = poolRemove(me.hand, me.stack, type)
    const eliminated = newHand.length + newStack.length === 0
    await updateRoom({
      phase: 'roundEnd', flippedCounts: pendingSkullPenalty,
      roundResult: 'skull', roundWinnerId: null,
      skullOwnerId: myPlayerId,
      [`players/${myPlayerId}/hand`]: newHand,
      [`players/${myPlayerId}/stack`]: newStack,
      [`players/${myPlayerId}/eliminated`]: eliminated,
    })
    setPendingSkullPenalty(null)
  }

  async function nextRound() {
    if (!gs.winner) {
      const nextStarterId = gs.roundWinnerId ?? gs.roundStarterId ?? active[0]
      const aliveActive = active.filter(id => !players[id].eliminated)
      const updates: Record<string, unknown> = {
        phase: 'placing', round: gs.round + 1,
        roundStarterId: nextStarterId, currentTurnId: nextStarterId,
        currentBid: 0, highBidderId: '',
        flippedCounts: {}, roundResult: null, roundWinnerId: null, skullOwnerId: null,
      }
      for (const id of aliveActive) {
        const p = players[id]
        updates[`players/${id}/hand`] = [...(p.hand ?? []), ...(p.stack ?? [])]
        updates[`players/${id}/stack`] = []
        updates[`players/${id}/passed`] = false
      }
      await updateRoom(updates)
    }
  }

  async function handlePlayAgain() {
    const updates: Record<string, unknown> = {
      phase: 'lobby', round: 0, roundStarterId: '', currentTurnId: '',
      currentBid: 0, highBidderId: '', flippedCounts: {},
      roundResult: null, roundWinnerId: null, skullOwnerId: null, winner: null,
    }
    for (const id of Object.keys(players)) {
      updates[`players/${id}/tokens`] = 0
      updates[`players/${id}/hand`] = ['flower', 'flower', 'flower', 'skull']
      updates[`players/${id}/stack`] = []
      updates[`players/${id}/passed`] = false
      updates[`players/${id}/eliminated`] = false
    }
    await updateRoom(updates)
  }

  // ── Placing phase ────────────────────────────────────────────────────────

  if (phase === 'placing') {
    const othersOrdered = seatOrder.filter(id => id !== myPlayerId && players[id])
    const totalCoastersPlaced = active.reduce((s, id) => s + players[id].stack.length, 0)
    const canBid = me.stack.length > 0 && isMyTurn && !me.eliminated
    const hasFlower = me.hand.includes('flower')
    const hasSkull = me.hand.includes('skull')

    const currentPlayer = players[currentTurnId]
    return (
      <div className="h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="pt-3">
          <SignalTopBar game="SKULL" phase={`Placing · Round ${round}`} right={isMyTurn ? 'Your turn' : `${currentPlayer?.name ?? '?'}'s turn`} rightGold={isMyTurn} />
        </div>

        {/* Current player banner */}
        <div className="px-[18px] pt-3 pb-1 flex-shrink-0">
          {currentPlayer && (
            <div className="flex items-center gap-[10px] px-3" style={{ height: 48, borderRadius: 8, borderLeft: '4px solid #c9a84c', background: 'rgba(201,168,76,.08)' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: currentPlayer.color, flexShrink: 0 }} />
              <span style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: '#f0dca0', flex: 1 }}>
                {currentPlayer.name}{isMyTurn && <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#c9a84c' }}> (you)</span>}
              </span>
              <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#8878a8', marginRight: 8 }}>{totalCoastersPlaced} in play</span>
              <TokenDots count={currentPlayer.tokens} size={14} />
            </div>
          )}
        </div>

        {/* My HAND/STACK — flex:1 centered hero */}
        <div className="flex-1 flex items-center justify-center gap-7 px-7">
          <div className="flex flex-col items-center gap-[10px]">
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8' }}>HAND</span>
            <div className="flex gap-[10px]">
              {me.hand.length === 0
                ? <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.4)' }}>empty</span>
                : me.hand.map((c, i) => <CoasterVisible key={i} type={c} size={52} />)
              }
            </div>
          </div>
          <div style={{ width: 1, height: 60, background: 'rgba(136,120,168,.18)', flexShrink: 0 }} />
          <div className="flex flex-col items-center gap-[10px]">
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8' }}>STACK ({me.stack.length})</span>
            <div className="flex">
              {me.stack.length === 0
                ? <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.4)' }}>none</span>
                : me.stack.map((_, i) => (
                  <div key={i} style={{ marginLeft: i === 0 ? 0 : -10, zIndex: i, position: 'relative' }}>
                    <CoasterHidden size={52} />
                  </div>
                ))
              }
            </div>
          </div>
        </div>

        {/* Other players — compact rows */}
        {othersOrdered.length > 0 && (
          <div className="flex-shrink-0 px-[18px] pb-2">
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', marginBottom: 7 }}>OTHER PLAYERS</div>
            <div className="flex flex-col gap-1.5">
              {othersOrdered.map(id => {
                const p = players[id]
                const isActive = currentTurnId === id
                return (
                  <div key={id} className="flex items-center gap-[10px] px-3" style={{
                    height: 44, borderRadius: 8,
                    borderLeft: isActive ? '4px solid #c9a84c' : `3px solid ${p.color}`,
                    background: isActive ? 'rgba(201,168,76,.08)' : 'rgba(255,255,255,.025)',
                  }}>
                    <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: isActive ? '#f0dca0' : '#e8d5b0', flex: 1 }}>{p.name}</span>
                    <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#8878a8' }}>{p.stack.length} placed</span>
                    <HiddenStack count={p.stack.length} />
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Bottom action bar */}
        <div className="flex-shrink-0 z-10 px-[18px] pt-2" style={{ paddingBottom: 8 }}>
          {isMyTurn && !me.eliminated ? (
            <div className="flex flex-col gap-[9px]">
              {!wantsToBid && me.hand.length > 0 && (
                <>
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8' }}>PLACE A COASTER</div>
                  <div className="flex gap-[10px]">
                    {hasFlower && (
                      <button className="flex-1 touch-manipulation active:scale-95 transition-transform"
                        style={{ height: 52, borderRadius: 13, background: 'rgba(34,197,94,.1)', border: '1.5px solid rgba(34,197,94,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                        onClick={() => placeCoaster('flower')}>
                        <span style={{ fontSize: 20 }}>🌸</span>
                        <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#86efac', fontWeight: 600 }}>Flower</span>
                      </button>
                    )}
                    {hasSkull && (
                      <button className="flex-1 touch-manipulation active:scale-95 transition-transform"
                        style={{ height: 52, borderRadius: 13, background: 'rgba(239,68,68,.1)', border: '1.5px solid rgba(239,68,68,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                        onClick={() => placeCoaster('skull')}>
                        <span style={{ fontSize: 20 }}>💀</span>
                        <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#fca5a5', fontWeight: 600 }}>Skull</span>
                      </button>
                    )}
                  </div>
                </>
              )}

              {canBid && !wantsToBid && (
                <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
                  style={{ height: 46, borderRadius: 13, border: '1.5px solid rgba(201,168,76,.4)', background: 'rgba(201,168,76,.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                  onClick={() => { setChallengeBid(1); setWantsToBid(true) }}>
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#c9a84c', fontWeight: 600 }}>Start a Bid</span>
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(201,168,76,.6)' }}>· {maxBid} coasters in play</span>
                </button>
              )}

              {wantsToBid && (
                <div className="flex flex-col gap-3">
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textAlign: 'center' }}>CHALLENGE — I'LL FLIP</div>
                  <div style={{ width: '100%', display: 'flex', overflow: 'hidden', borderRadius: 16, border: '1px solid rgba(201,168,76,.3)', height: 112 }}>
                    <button style={{ width: 88, background: 'rgba(14,12,22,.9)', borderRight: '1px solid rgba(201,168,76,.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, color: '#c9a84c' }}
                      onClick={() => setChallengeBid(v => Math.max(1, v - 1))}>−</button>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(201,168,76,.06)' }}>
                      <span style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 78, color: '#f0dca0', lineHeight: 1 }}>{challengeBid}</span>
                      <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: challengeBid === maxBid ? '#e2c97e' : '#8878a8', marginTop: 2 }}>{challengeBid === maxBid ? 'max — instant win' : `of ${maxBid}`}</span>
                    </div>
                    <button style={{ width: 88, background: 'rgba(14,12,22,.9)', borderLeft: '1px solid rgba(201,168,76,.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, color: '#c9a84c' }}
                      onClick={() => setChallengeBid(v => Math.min(maxBid, v + 1))}>+</button>
                  </div>
                  <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
                    style={{ height: 52, borderRadius: 13, background: 'linear-gradient(145deg, #e2c97e, #c9a84c)', color: '#16101f', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 15, letterSpacing: 1, boxShadow: '0 8px 22px rgba(201,168,76,.28)', border: 'none' }}
                    onClick={() => startBid(challengeBid)}>
                    {challengeBid === maxBid ? `Challenge ${challengeBid} — Win Now!` : `Challenge with ${challengeBid}`}
                  </button>
                  <button className="touch-manipulation"
                    style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}
                    onClick={() => setWantsToBid(false)}>
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ) : !me.eliminated && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(136,120,168,.5)', textAlign: 'center', paddingBottom: 4 }}>
              Waiting for {players[currentTurnId]?.name ?? '…'}…
            </p>
          )}
        </div>
      </div>
    )
  }

  // ── Bidding phase ────────────────────────────────────────────────────────

  if (phase === 'bidding') {
    const highBidderName = players[highBidderId]?.name ?? ''
    const highBidderColor = players[highBidderId]?.color ?? '#c9a84c'
    const clampedBid = Math.max(currentBid + 1, Math.min(maxBid, bidValue))
    const myBiddingTurn = isMyTurn && !me.passed && myPlayerId !== highBidderId

    return (
      <div className="h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="pt-3">
          <SignalTopBar game="SKULL" phase={`Bidding · Round ${round}`} right={isMyTurn ? 'Your turn' : `Bid ${currentBid}`} rightGold={isMyTurn} />
        </div>

        {/* Leader banner — fixed */}
        <div className="flex-shrink-0 px-[18px] pt-3 z-10">
          <div className="flex items-center gap-[10px] px-3" style={{ height: 44, borderRadius: 8, borderLeft: '4px solid #c9a84c', background: 'rgba(201,168,76,.08)' }}>
            <div style={{ width: 9, height: 9, borderRadius: '50%', background: highBidderColor, flexShrink: 0 }} />
            <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: '#f0dca0', flex: 1 }}>{highBidderName} leads</span>
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#c9a84c' }}>bid {currentBid} of {maxBid}</span>
          </div>
        </div>

        {/* Player status rows — fixed */}
        <div className="flex-shrink-0 px-[18px] pt-2 z-10">
          <div className="flex flex-col gap-1.5">
            {active.map(id => {
              const p = players[id]
              const isHighBidder = id === highBidderId
              const hasPassed = p.passed
              const isMe = id === myPlayerId
              const isTurn = currentTurnId === id && !hasPassed && !isHighBidder
              const label = isHighBidder ? `bid ${currentBid}` : hasPassed ? 'passed' : isTurn ? 'their turn' : 'in'
              return (
                <div key={id} className="flex items-center gap-[10px] px-3"
                  style={{ height: 40, borderRadius: 8, borderLeft: `3px solid ${p.color}`, background: 'rgba(255,255,255,.025)', opacity: hasPassed ? .5 : 1 }}>
                  <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: isHighBidder ? '#f0dca0' : '#e8d5b0', flex: 1 }}>
                    {p.name}{isMe && <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: '#8878a8' }}> (you)</span>}
                  </span>
                  <span style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: isHighBidder ? '#c9a84c' : '#8878a8' }}>{label}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Hero — stepper or waiting state */}
        <div className="flex-1 flex flex-col items-center justify-center z-10 px-[18px]">
          {myBiddingTurn ? (
            <div className="w-full flex flex-col items-center gap-3">
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textAlign: 'center' }}>RAISE TO</div>
              <div style={{ width: '100%', display: 'flex', overflow: 'hidden', borderRadius: 16, border: '1px solid rgba(201,168,76,.3)', height: 112 }}>
                <button style={{ width: 88, background: 'rgba(14,12,22,.9)', borderRight: '1px solid rgba(201,168,76,.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, color: '#c9a84c' }}
                  onClick={() => setBidValue(v => Math.max(currentBid + 1, v - 1))}>−</button>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(201,168,76,.06)' }}>
                  <span style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 78, color: '#f0dca0', lineHeight: 1 }}>{clampedBid}</span>
                  <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: clampedBid === maxBid ? '#e2c97e' : '#8878a8', marginTop: 2 }}>{clampedBid === maxBid ? 'max — win now' : `of ${maxBid}`}</span>
                </div>
                <button style={{ width: 88, background: 'rgba(14,12,22,.9)', borderLeft: '1px solid rgba(201,168,76,.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, color: clampedBid < maxBid ? '#c9a84c' : 'rgba(136,120,168,.3)' }}
                  onClick={() => setBidValue(v => Math.min(maxBid, v + 1))}
                  disabled={clampedBid >= maxBid}>+</button>
              </div>
            </div>
          ) : me.passed ? (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 15, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}>
              You passed this round.
            </p>
          ) : myPlayerId === highBidderId ? (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 15, color: 'rgba(201,168,76,.6)', textAlign: 'center' }}>
              You hold the bid at {currentBid}.<br />Waiting for others…
            </p>
          ) : (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 15, color: 'rgba(136,120,168,.4)', textAlign: 'center' }}>
              Waiting for {players[currentTurnId]?.name ?? '…'}…
            </p>
          )}
        </div>

        {/* Bottom — Raise/Pass only when it's your turn */}
        <div className="flex-shrink-0 z-10 px-[18px] pt-2" style={{ paddingBottom: 8 }}>
          {myBiddingTurn && (
            <div className="flex gap-[10px]">
              <button className="flex-1 touch-manipulation active:scale-[.97] transition-transform"
                style={{ height: 52, borderRadius: 14, background: 'linear-gradient(145deg, #e2c97e, #c9a84c)', color: '#16101f', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 15, letterSpacing: 1, boxShadow: '0 8px 22px rgba(201,168,76,.28)', border: 'none' }}
                onClick={() => raiseBid(clampedBid)}>
                {clampedBid === maxBid ? `Raise to ${clampedBid} — Win Now!` : `Raise to ${clampedBid}`}
              </button>
              <button className="touch-manipulation active:scale-[.97] transition-transform"
                style={{ width: 90, height: 52, borderRadius: 14, background: 'rgba(239,68,68,.1)', border: '1.5px solid rgba(239,68,68,.38)', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 600, fontSize: 14, color: '#fca5a5' }}
                onClick={passBid}>
                Pass
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ── Flipping phase ───────────────────────────────────────────────────────

  if (phase === 'flipping') {
    const isFlipper = myPlayerId === highBidderId
    const ownDone = myFlipped >= me.stack.length
    const progressPct = Math.round((flippedSoFar / currentBid) * 100)

    return (
      <div className="h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="pt-3">
          <SignalTopBar game="SKULL" phase={`Flipping · Round ${round}`} right={isFlipper ? 'Your bid' : `${flippedSoFar}/${currentBid} flipped`} rightGold={isFlipper} />
        </div>

        {/* Progress hero — flex:1 */}
        <div className="flex-1 flex flex-col items-center justify-center z-10 px-[18px]">
          <div className="flex items-baseline gap-1">
            <span style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 88, color: '#f0dca0', lineHeight: 1 }}>{flippedSoFar}</span>
            <span style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 40, color: '#8878a8', lineHeight: 1 }}>/ {currentBid}</span>
          </div>
          <div className="w-full mt-3" style={{ height: 6, borderRadius: 20, background: 'rgba(255,255,255,.06)', overflow: 'hidden' }}>
            <div style={{ width: `${progressPct}%`, height: '100%', background: 'linear-gradient(90deg, #c9a84c, #e2c97e)', borderRadius: 20, transition: 'width .3s ease' }} />
          </div>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 8, textAlign: 'center' }}>
            {isFlipper
              ? `${currentBid - flippedSoFar} more needed${ownDone ? ' · flip any stack' : ''}`
              : `${players[highBidderId]?.name} must flip ${currentBid}`}
          </div>
        </div>

        {/* Player rows — flex-shrink:0 */}
        <div className="flex-shrink-0 z-10 px-[18px]" style={{ paddingBottom: 8 }}>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', marginBottom: 6 }}>ALL STACKS</div>
          <div className="flex flex-col gap-1.5">
            {seatOrder.filter(id => players[id]).map(id => {
              const p = players[id]
              const flippedFromP = flippedCounts[id] ?? 0
              const remaining = p.stack.length - flippedFromP
              const isOwn = id === myPlayerId
              const isFlipperRow = isOwn && isFlipper
              const allOwnFlipped = isOwn && flippedFromP >= p.stack.length
              const canFlipThis = isFlipper && isMyTurn && !isOwn && ownDone && remaining > 0
              const highlight = canFlipThis || (isFlipperRow && !allOwnFlipped && isMyTurn)

              return (
                <div key={id} className="flex items-center gap-[11px] px-3"
                  style={{
                    height: highlight ? 56 : 48, borderRadius: 8,
                    borderLeft: highlight ? '4px solid #c9a84c' : `3px solid ${p.color}`,
                    background: highlight ? 'rgba(201,168,76,.08)' : 'rgba(255,255,255,.025)',
                  }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: canFlipThis ? '#f0dca0' : '#e8d5b0' }}>
                      {p.name}{isOwn ? <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c', fontWeight: 400 }}> (you)</span> : ''}
                    </div>
                    <div style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: allOwnFlipped && isOwn ? 'rgba(34,197,94,.8)' : canFlipThis ? 'rgba(201,168,76,.7)' : '#8878a8', marginTop: 2 }}>
                      {allOwnFlipped && isOwn
                        ? `✓ All clear — ${p.stack.filter(c => c === 'flower').length} flowers`
                        : remaining > 0 ? `${remaining} hidden coaster${remaining !== 1 ? 's' : ''}` : 'done'
                      }
                    </div>
                  </div>

                  {/* Coaster display */}
                  <div className="flex gap-1 mr-2">
                    {allOwnFlipped && isOwn
                      ? p.stack.map((c, i) => <CoasterRevealed key={i} type={c} size={32} />)
                      : <HiddenStack count={remaining} />
                    }
                  </div>

                  {/* Flip buttons */}
                  {isFlipperRow && !allOwnFlipped && isMyTurn && (
                    <button className="touch-manipulation active:scale-95 transition-transform"
                      style={{ height: 34, padding: '0 14px', borderRadius: 10, background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.4)', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#c9a84c', whiteSpace: 'nowrap' }}
                      onClick={() => flipCoaster(myPlayerId)}>
                      Flip →
                    </button>
                  )}
                  {canFlipThis && (
                    <button className="touch-manipulation active:scale-95 transition-transform animate-glow-gold"
                      style={{ height: 34, padding: '0 14px', borderRadius: 10, background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.4)', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#c9a84c', whiteSpace: 'nowrap' }}
                      onClick={() => flipCoaster(id)}>
                      Flip →
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {!isFlipper && (
            <div className="rounded-[14px] flex items-center justify-center mt-1.5"
              style={{ height: 44, background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
              <span style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#8878a8' }}>
                {players[highBidderId]?.name} is flipping…
              </span>
            </div>
          )}
        </div>

        {/* Own-skull penalty choice overlay */}
        {pendingSkullPenalty && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(12,11,16,.94)', zIndex: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 24px', gap: 22 }}>
            <div style={{ fontSize: 52, lineHeight: 1 }}>💀</div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 22, color: '#f0dca0', marginBottom: 8 }}>You hit your own skull!</div>
              <div style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(232,213,176,.6)', fontStyle: 'italic' }}>Choose a coaster to remove from your collection.</div>
            </div>
            {(() => {
              const pool = [...me.hand, ...me.stack]
              const hasFlower = pool.includes('flower')
              const hasSkull = pool.includes('skull')
              return (
                <div className="flex gap-3 w-full">
                  {hasFlower && (
                    <button className="flex-1 touch-manipulation active:scale-95 transition-transform"
                      style={{ height: 62, borderRadius: 14, background: 'rgba(34,197,94,.1)', border: '1.5px solid rgba(34,197,94,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                      onClick={() => applyOwnSkullPenalty('flower')}>
                      <span style={{ fontSize: 24 }}>🌸</span>
                      <span style={{ fontFamily: '"Cinzel",serif', fontSize: 15, color: '#86efac', fontWeight: 600 }}>Lose Flower</span>
                    </button>
                  )}
                  {hasSkull && (
                    <button className="flex-1 touch-manipulation active:scale-95 transition-transform"
                      style={{ height: 62, borderRadius: 14, background: 'rgba(239,68,68,.1)', border: '1.5px solid rgba(239,68,68,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                      onClick={() => applyOwnSkullPenalty('skull')}>
                      <span style={{ fontSize: 24 }}>💀</span>
                      <span style={{ fontFamily: '"Cinzel",serif', fontSize: 15, color: '#fca5a5', fontWeight: 600 }}>Lose Skull</span>
                    </button>
                  )}
                </div>
              )
            })()}
            <div style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#8878a8', letterSpacing: 2 }}>
              POOL: {[...me.hand, ...me.stack].filter(c => c === 'flower').length} 🌸 · {[...me.hand, ...me.stack].filter(c => c === 'skull').length} 💀
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── Round end ────────────────────────────────────────────────────────────

  if (phase === 'roundEnd' || gs.winner) {
    const isSkull = gs.roundResult === 'skull'
    const winnerName = gs.winner ? players[gs.winner]?.name : null
    const roundWinnerName = gs.roundWinnerId ? players[gs.roundWinnerId]?.name : null
    const skullOwnerName = gs.skullOwnerId ? players[gs.skullOwnerId]?.name : null
    const skullOwnerPlayer = gs.skullOwnerId ? players[gs.skullOwnerId] : null
    const flipperPlayer = players[highBidderId]
    const flipperIsMe = highBidderId === myPlayerId

    if (gs.winner) {
      const isMyWin = gs.winner === myPlayerId
      const sortedPlayers = seatOrder
        .filter(id => players[id])
        .map(id => players[id])
        .sort((a, b) => b.tokens - a.tokens)

      return (
        <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="absolute inset-0 pointer-events-none animate-glow-gold"
            style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 42%, rgba(201,130,20,.18), transparent 65%)' }} />
          <div className="pt-3 relative z-10">
            <SignalTopBar game="SKULL" phase="Game Over" />
          </div>

          {/* Hero — flex:1 */}
          <div className="flex-1 flex flex-col items-center justify-center z-10 gap-[10px]">
            <div className="flex gap-2">
              {[0, 1].map(i => (
                <div key={i} style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(145deg, #e2c97e, #c9a84c)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, color: '#16101f' }}>★</div>
              ))}
            </div>
            <div style={{ fontFamily: '"Cinzel Decorative", Georgia, serif', fontWeight: 700, fontSize: 46, letterSpacing: 2, lineHeight: 1, background: 'linear-gradient(180deg, #f0dca0, #c9a84c 55%, #8a6a20)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
              {winnerName}
            </div>
            <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, letterSpacing: 5, color: 'rgba(240,220,160,.5)' }}>
              WINS
            </div>
            <div style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(232,213,176,.45)' }}>
              {isMyWin ? 'You collected 2 tokens.' : '2 tokens collected.'}
            </div>
          </div>

          {/* Bottom — flex-shrink:0 */}
          <div className="flex-shrink-0 z-10 px-[18px] flex flex-col gap-[4px]" style={{ paddingBottom: 8 }}>
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', marginBottom: 4 }}>FINAL SCORES</div>
            {sortedPlayers.map(p => {
              const isWinner = p.id === gs.winner
              return (
                <div key={p.id} className="flex items-center gap-[10px] px-[14px]"
                  style={{
                    height: isWinner ? 52 : 44, borderRadius: 10,
                    borderLeft: isWinner ? '4px solid #c9a84c' : `3px solid ${p.color}`,
                    background: isWinner ? 'rgba(201,168,76,.08)' : 'rgba(255,255,255,.02)',
                  }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: isWinner ? 14 : 13, color: isWinner ? '#f0dca0' : '#e8d5b0', flex: 1 }}>
                    {p.name}{p.id === myPlayerId ? <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: '#8878a8' }}> (you)</span> : ''}
                  </span>
                  <TokenDots count={p.tokens} size={isWinner ? 18 : 15} />
                </div>
              )
            })}
            {skullAmHost && (
              <button className="w-full touch-manipulation active:scale-[.97] transition-transform mt-2"
                style={{ height: 52, borderRadius: 14, background: 'linear-gradient(145deg, #e2c97e, #c9a84c)', color: '#16101f', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 16, letterSpacing: 1, boxShadow: '0 8px 22px rgba(201,168,76,.28)', border: 'none' }}
                onClick={handlePlayAgain}>
                Play Again
              </button>
            )}
            <button className="touch-manipulation py-2"
              style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.55)', textAlign: 'center' }}
              onClick={leaveGame}>
              Return to Hub
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {isSkull && (
          <div className="absolute pointer-events-none animate-skull-pulse"
            style={{ top: 120, left: '50%', transform: 'translateX(-50%)', width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle, rgba(180,18,18,.22), transparent 65%)' }} />
        )}
        <div className="pt-3 relative z-10">
          <SignalTopBar game="SKULL" phase="Round End" />
        </div>

        {/* Hero — flex:1 */}
        <div className="flex-1 flex flex-col items-center justify-center z-10 px-7 gap-4">
          {isSkull ? (
            <>
              <div className="flex items-center justify-center animate-skull-pulse"
                style={{ width: 80, height: 80, borderRadius: '50%', background: 'rgba(180,20,20,.14)', border: '2px solid rgba(239,68,68,.5)', fontSize: 38 }}>
                💀
              </div>
              <div className="text-center">
                <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 26, color: '#f0dca0' }}>
                  Skull Found!
                </div>
                <div style={{ fontFamily: 'Georgia, serif', fontSize: 14, color: 'rgba(232,213,176,.6)', marginTop: 6, fontStyle: 'italic' }}>
                  {flipperIsMe ? 'You flipped' : `${flipperPlayer?.name} flipped`}{' '}
                  {skullOwnerName === (flipperIsMe ? me.name : flipperPlayer?.name) ? 'their own skull' : `${skullOwnerName}'s skull`}.
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-center"
                style={{ width: 80, height: 80, borderRadius: '50%', background: 'rgba(14,43,16,.5)', border: '2px solid rgba(34,197,94,.55)', fontSize: 38 }}>
                ✓
              </div>
              <div className="text-center">
                <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 26, color: '#86efac' }}>
                  Success!
                </div>
                <div style={{ fontFamily: 'Georgia, serif', fontSize: 14, color: 'rgba(232,213,176,.6)', marginTop: 6, fontStyle: 'italic' }}>
                  {roundWinnerName ?? 'The bidder'} flipped {currentBid} without a skull!
                </div>
              </div>
            </>
          )}
        </div>

        {/* Bottom — flex-shrink:0 */}
        <div className="flex-shrink-0 z-10 px-[18px] flex flex-col gap-[6px]" style={{ paddingBottom: 8 }}>
          {/* Skull: revealed stack + penalty */}
          {isSkull && skullOwnerPlayer && (
            <div className="flex items-center gap-[11px] px-[14px]"
              style={{ height: 52, borderRadius: 10, borderLeft: '4px solid rgba(239,68,68,.5)', background: 'rgba(180,20,20,.07)' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: skullOwnerPlayer.color, flexShrink: 0 }} />
              <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#e8d5b0', flex: 1 }}>{skullOwnerPlayer.name}'s stack — revealed</span>
              <div className="flex gap-1">
                {skullOwnerPlayer.stack.map((c, i) => {
                  const flippedN = flippedCounts[gs.skullOwnerId!] ?? 0
                  // LIFO: top cards (highest indices) are revealed first
                  return i >= skullOwnerPlayer.stack.length - flippedN
                    ? <CoasterRevealed key={i} type={c} size={34} />
                    : <CoasterHidden key={i} size={34} />
                })}
              </div>
            </div>
          )}
          {isSkull && flipperIsMe && (
            <div className="px-[14px] py-[10px] rounded-[10px]" style={{ background: 'rgba(255,255,255,.02)', border: '1px solid rgba(255,255,255,.05)' }}>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(232,213,176,.65)', lineHeight: 1.6, marginBottom: me.hand.length > 0 ? 8 : 0 }}>
                {gs.skullOwnerId === myPlayerId ? 'You hit your own skull and lost a coaster. Remaining:' : 'You hit a skull and lost a coaster at random. Remaining:'}
              </div>
              {me.hand.length > 0 ? (
                <div className="flex items-center gap-[10px]">
                  {me.hand.map((c, i) => <CoasterRevealed key={i} type={c} size={34} />)}
                  {me.eliminated && <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#ef4444' }}>eliminated!</span>}
                </div>
              ) : (
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#ef4444' }}>Eliminated — no coasters left.</span>
              )}
            </div>
          )}

          {/* Score rows */}
          {seatOrder.filter(id => players[id]).map(id => {
            const p = players[id]
            const isMe = id === myPlayerId
            return (
              <div key={id} className="flex items-center gap-[10px] px-3"
                style={{ height: 44, borderRadius: 8, borderLeft: `3px solid ${p.color}`, background: 'rgba(255,255,255,.025)' }}>
                <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#e8d5b0', flex: 1 }}>
                  {p.name}{isMe && <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: '#8878a8' }}> (you)</span>}
                </span>
                <TokenDots count={p.tokens} size={14} />
              </div>
            )
          })}

          {/* Next round */}
          {skullAmHost ? (
            <button className="w-full touch-manipulation active:scale-[.97] transition-transform mt-1"
              style={{ height: 52, borderRadius: 14, background: 'linear-gradient(145deg, #e2c97e, #c9a84c)', color: '#16101f', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 16, letterSpacing: 1, boxShadow: '0 8px 22px rgba(201,168,76,.28)', border: 'none' }}
              onClick={nextRound}>
              Next Round
            </button>
          ) : (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center', paddingTop: 4 }}>
              Waiting for host to start next round…
            </p>
          )}
        </div>
      </div>
    )
  }

  return null
}
