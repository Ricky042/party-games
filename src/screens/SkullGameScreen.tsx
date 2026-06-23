import { useState, useEffect } from 'react'
import type { useGame } from '../hooks/useGame'
import { BG_SKULL } from '../components/shared'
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

// Top nav bar shared across all game phases
function NavBar({ round, onLeave }: { round: number; onLeave: () => void }) {
  return (
    <div className="flex items-center gap-2 px-[18px] pb-[6px] flex-shrink-0" style={{ position: 'relative', zIndex: 5, paddingTop: 'max(env(safe-area-inset-top), 6px)' }}>
      <button className="touch-manipulation" style={{ color: 'rgba(201,168,76,.8)', fontFamily: 'Georgia, serif', fontSize: 18, lineHeight: 1, minWidth: 24 }}
        onClick={onLeave}>
        ←
      </button>
      <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, letterSpacing: 1, color: '#c9a84c', flex: 1 }}>
        Skull
      </span>
      {round > 0 && (
        <div style={{ padding: '4px 11px', borderRadius: 20, background: 'rgba(201,168,76,.12)', border: '1px solid rgba(201,168,76,.3)', fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 2, color: '#c9a84c' }}>
          ROUND {round}
        </div>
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

  async function flipCoaster(targetPlayerId: string) {
    if (!isMyTurn || myPlayerId !== highBidderId) return
    const targetPlayer = players[targetPlayerId]
    const flipped = flippedCounts[targetPlayerId] ?? 0
    if (targetPlayerId !== myPlayerId && myFlipped < me.stack.length) return
    if (flipped >= targetPlayer.stack.length) return

    const coaster = targetPlayer.stack[flipped]
    const newFlippedCounts = { ...flippedCounts, [targetPlayerId]: flipped + 1 }
    const newTotal = flippedSoFar + 1

    if (coaster === 'skull') {
      const newHand = [...me.hand]
      if (newHand.length > 0) newHand.splice(Math.floor(Math.random() * newHand.length), 1)
      const eliminated = newHand.length === 0
      await updateRoom({
        phase: 'roundEnd', flippedCounts: newFlippedCounts,
        roundResult: 'skull', roundWinnerId: null,
        skullOwnerId: targetPlayerId,
        [`players/${myPlayerId}/hand`]: newHand,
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

  // ── Backgrounds per phase ────────────────────────────────────────────────

  const bg = phase === 'roundEnd' && gs.roundResult === 'skull'
    ? 'radial-gradient(ellipse 120% 80% at 50% 40%, #180608 0%, #0c0814 60%)'
    : phase === 'roundEnd' || gs.winner
      ? 'radial-gradient(ellipse 120% 100% at 50% 60%, #1a1408 0%, #0c0814 60%)'
      : BG_SKULL

  // ── Placing phase ────────────────────────────────────────────────────────

  if (phase === 'placing') {
    const othersOrdered = seatOrder.filter(id => id !== myPlayerId && players[id])
    const totalCoastersPlaced = active.reduce((s, id) => s + players[id].stack.length, 0)
    const canBid = me.stack.length > 0 && isMyTurn && !me.eliminated
    const hasFlower = me.hand.includes('flower')
    const hasSkull = me.hand.includes('skull')

    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: bg }}>
        <div className="starfield absolute inset-0 pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-40 pointer-events-none" style={{
          background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(201,130,20,.12), transparent 70%)',
        }} />
        <NavBar round={round} onLeave={leaveGame} />

        {/* Phase header */}
        <div className="flex items-center justify-between px-[18px] pb-3 flex-shrink-0" style={{ position: 'relative', zIndex: 5 }}>
          <div>
            <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, letterSpacing: 1, color: '#f0dca0' }}>Placing Phase</div>
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: isMyTurn ? '#c9a84c' : '#8878a8', marginTop: 3 }}>
              {isMyTurn ? `Your turn — ${me.name}` : `${players[currentTurnId]?.name ?? '…'}'s turn`}
            </div>
          </div>
          <div className="text-right">
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 2, color: '#8878a8' }}>COASTERS IN PLAY</div>
            <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 22, fontWeight: 700, color: '#e2c97e', lineHeight: 1.1 }}>{totalCoastersPlaced}</div>
          </div>
        </div>

        <div className="flex-1 flex flex-col z-10 overflow-y-auto">
          <div className="flex flex-col gap-3 px-[18px] pb-5" style={{ minHeight: '100%' }}>

            {/* My coasters panel */}
            <div className="rounded-[18px] p-[14px]" style={{ background: 'rgba(28,18,56,.55)', border: '1.5px solid rgba(201,168,76,.3)', boxShadow: '0 8px 24px rgba(0,0,0,.35)' }}>
              <div className="flex items-center justify-between mb-3">
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8' }}>YOUR COASTERS</span>
                <div className="flex items-center gap-[5px]">
                  <TokenDots count={me.tokens} />
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', marginLeft: 3 }}>{me.tokens} / 2</span>
                </div>
              </div>
              <div className="flex items-start gap-[14px]">
                {/* Hand */}
                <div className="flex-1">
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 1, color: '#8878a8', marginBottom: 7, textTransform: 'uppercase' }}>Hand</div>
                  <div className="flex gap-2">
                    {me.hand.length === 0
                      ? <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.4)', padding: '4px 0' }}>empty</span>
                      : me.hand.map((c, i) => <CoasterVisible key={i} type={c} size={44} />)
                    }
                  </div>
                </div>
                <div style={{ width: 1, background: 'rgba(136,120,168,.2)', alignSelf: 'stretch', margin: '0 4px' }} />
                {/* Stack */}
                <div className="flex-1">
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 1, color: '#8878a8', marginBottom: 7, textTransform: 'uppercase' }}>Stack ({me.stack.length})</div>
                  <div className="flex">
                    {me.stack.length === 0
                      ? <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.4)', padding: '4px 0' }}>none placed</span>
                      : me.stack.map((_, i) => (
                        <div key={i} style={{ marginLeft: i === 0 ? 0 : -10, zIndex: i, position: 'relative' }}>
                          <CoasterHidden size={44} />
                        </div>
                      ))
                    }
                  </div>
                </div>
              </div>
            </div>

            {/* Other players */}
            <div>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', marginBottom: 7 }}>OTHER PLAYERS</div>
              <div className="flex flex-col gap-[7px]">
                {othersOrdered.map(id => {
                  const p = players[id]
                  const isActive = currentTurnId === id
                  return (
                    <div key={id} className="flex items-center gap-[10px]" style={{
                      height: 54, borderRadius: 13, padding: '0 13px',
                      background: isActive ? 'rgba(201,168,76,.08)' : 'rgba(28,18,56,.38)',
                      border: `1px solid ${isActive ? 'rgba(201,168,76,.3)' : 'rgba(136,120,168,.15)'}`,
                    }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#e8d5b0' }}>{p.name}</div>
                        <div style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', marginTop: 2 }}>
                          {p.tokens > 0 ? '★' : '○'}{' '}{p.tokens > 1 ? '★' : '○'} · {p.stack.length} placed
                        </div>
                      </div>
                      <HiddenStack count={p.stack.length} />
                    </div>
                  )
                })}
              </div>
            </div>

          </div>
        </div>

        {/* Bottom action bar */}
        <div className="flex-shrink-0 z-10 px-[18px] pt-2" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', background: 'linear-gradient(to top, rgba(12,8,20,.95) 60%, transparent)' }}>
          {isMyTurn && !me.eliminated ? (
            <div className="flex flex-col gap-[9px]">
              {!wantsToBid && me.hand.length > 0 && (
                <>
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8' }}>PLACE A COASTER</div>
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
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textAlign: 'center' }}>CHALLENGE — I'LL FLIP</div>
                  <div className="flex items-center justify-center gap-6">
                    <button className="touch-manipulation active:scale-90 transition-transform"
                      style={{ width: 52, height: 52, borderRadius: '50%', background: 'rgba(28,18,56,.8)', border: '1.5px solid rgba(201,168,76,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: challengeBid > 1 ? '#c9a84c' : 'rgba(136,120,168,.3)' }}
                      onClick={() => setChallengeBid(v => Math.max(1, v - 1))}
                      disabled={challengeBid <= 1}>
                      −
                    </button>
                    <div className="text-center">
                      <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 64, color: '#f0dca0', lineHeight: 1 }}>{challengeBid}</div>
                      <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 2, color: challengeBid === maxBid ? '#e2c97e' : '#8878a8', marginTop: 1 }}>
                        {challengeBid === maxBid ? 'MAX — INSTANT WIN' : `MAX ${maxBid}`}
                      </div>
                    </div>
                    <button className="touch-manipulation active:scale-90 transition-transform"
                      style={{ width: 52, height: 52, borderRadius: '50%', background: challengeBid < maxBid ? 'rgba(201,168,76,.15)' : 'rgba(28,18,56,.5)', border: `1.5px solid ${challengeBid < maxBid ? 'rgba(201,168,76,.55)' : 'rgba(136,120,168,.2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: challengeBid < maxBid ? '#c9a84c' : 'rgba(136,120,168,.3)' }}
                      onClick={() => setChallengeBid(v => Math.min(maxBid, v + 1))}
                      disabled={challengeBid >= maxBid}>
                      +
                    </button>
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
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: bg }}>
        <div className="starfield absolute inset-0 pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-52 pointer-events-none" style={{
          background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(201,130,20,.12), transparent 70%)',
        }} />
        <NavBar round={round} onLeave={leaveGame} />

        <div className="flex-1 flex flex-col z-10 overflow-y-auto">
          <div className="flex flex-col gap-3 px-[18px] pb-5">

            {/* Phase header */}
            <div className="text-center">
              <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, letterSpacing: 1, color: '#f0dca0' }}>Bidding Phase</div>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 2 }}>
                {myBiddingTurn ? 'Your turn to raise or pass' : me.passed ? 'You passed' : `Waiting for ${players[currentTurnId]?.name ?? '…'}`}
              </div>
            </div>

            {/* Current bid hero */}
            <div className="mx-auto text-center rounded-[20px] py-3 px-6" style={{ background: 'rgba(28,18,56,.6)', border: '1px solid rgba(201,168,76,.28)', minWidth: 170 }}>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', marginBottom: 4 }}>CURRENT BID</div>
              <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 56, color: '#f0dca0', lineHeight: 1 }}>{currentBid}</div>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.7)' }}>of {maxBid} coasters</div>
              <div className="flex items-center justify-center gap-[5px] mt-[6px]">
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: highBidderColor, boxShadow: `0 0 6px ${highBidderColor}99` }} />
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(232,213,176,.7)' }}>{highBidderName} leads</span>
              </div>
            </div>

            {/* Player status grid */}
            <div className="grid grid-cols-2 gap-[7px]">
              {active.map(id => {
                const p = players[id]
                const isHighBidder = id === highBidderId
                const hasPassed = p.passed
                const isMe = id === myPlayerId
                const borderColor = isHighBidder ? `${p.color}55` : hasPassed ? 'rgba(136,120,168,.15)' : `${p.color}33`
                const bgColor = isHighBidder ? `${p.color}18` : hasPassed ? 'rgba(28,18,56,.3)' : `${p.color}0f`
                return (
                  <div key={id} className="flex items-center justify-center gap-[7px]"
                    style={{ height: 46, borderRadius: 12, background: bgColor, border: `1px solid ${borderColor}`, opacity: hasPassed ? .55 : 1,
                      ...(isMe && !hasPassed ? { border: `1.5px solid rgba(201,168,76,.4)` } : {}) }}>
                    <div style={{ width: 9, height: 9, borderRadius: '50%', background: p.color }} />
                    <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: isHighBidder ? '#e2c97e' : hasPassed ? '#8878a8' : 'rgba(232,213,176,.8)' }}>
                      {p.name}{isMe ? ' (you)' : ''} — {isHighBidder ? `bid ${currentBid}` : hasPassed ? 'passed' : 'in'}
                    </span>
                  </div>
                )
              })}
            </div>

          </div>
        </div>

        {/* Bottom action bar */}
        <div className="flex-shrink-0 z-10 px-[18px] pt-2" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', background: 'linear-gradient(to top, rgba(12,8,20,.95) 60%, transparent)' }}>
          {myBiddingTurn ? (
            <div className="flex flex-col gap-3">
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textAlign: 'center' }}>RAISE TO</div>
              <div className="flex items-center justify-center gap-6">
                <button className="touch-manipulation active:scale-90 transition-transform"
                  style={{ width: 52, height: 52, borderRadius: '50%', background: 'rgba(28,18,56,.8)', border: '1.5px solid rgba(201,168,76,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: '#c9a84c' }}
                  onClick={() => setBidValue(v => Math.max(currentBid + 1, v - 1))}>
                  −
                </button>
                <div className="text-center">
                  <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 64, color: '#f0dca0', lineHeight: 1 }}>{clampedBid}</div>
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 2, color: clampedBid === maxBid ? '#e2c97e' : '#8878a8', marginTop: 1 }}>
                    {clampedBid === maxBid ? 'MAX — WIN NOW' : `MAX ${maxBid}`}
                  </div>
                </div>
                <button className="touch-manipulation active:scale-90 transition-transform"
                  style={{ width: 52, height: 52, borderRadius: '50%', background: clampedBid < maxBid ? 'rgba(201,168,76,.15)' : 'rgba(28,18,56,.5)', border: `1.5px solid ${clampedBid < maxBid ? 'rgba(201,168,76,.55)' : 'rgba(136,120,168,.2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: clampedBid < maxBid ? '#c9a84c' : 'rgba(136,120,168,.3)', boxShadow: clampedBid < maxBid ? '0 0 12px rgba(201,168,76,.18)' : 'none' }}
                  onClick={() => setBidValue(v => Math.min(maxBid, v + 1))}
                  disabled={clampedBid >= maxBid}>
                  +
                </button>
              </div>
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
            </div>
          ) : me.passed ? (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(136,120,168,.5)', textAlign: 'center', paddingBottom: 4 }}>
              You passed this round.
            </p>
          ) : myPlayerId === highBidderId ? (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(201,168,76,.6)', textAlign: 'center', paddingBottom: 4 }}>
              You hold the bid at {currentBid}. Waiting for others…
            </p>
          ) : null}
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
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: bg }}>
        <div className="starfield absolute inset-0 pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-52 pointer-events-none" style={{
          background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(201,130,20,.1), transparent 70%)',
        }} />
        <NavBar round={round} onLeave={leaveGame} />

        <div className="flex-1 flex flex-col z-10 overflow-y-auto">
          <div className="flex flex-col gap-3 px-[18px] pb-5">

            {/* Phase header */}
            <div>
              <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, letterSpacing: 1, color: '#f0dca0' }}>Flipping Phase</div>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#c9a84c', marginTop: 2 }}>
                {isFlipper ? `${me.name} must flip ${currentBid} — that's you!` : `${players[highBidderId]?.name} must flip ${currentBid}`}
              </div>
            </div>

            {/* Progress bar */}
            <div className="rounded-[16px] p-[13px]" style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.22)' }}>
              <div className="flex items-center justify-between mb-[9px]">
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8' }}>PROGRESS</span>
                <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, fontWeight: 700, color: '#e2c97e' }}>{flippedSoFar} / {currentBid}</span>
              </div>
              <div style={{ height: 8, borderRadius: 20, background: 'rgba(28,18,56,.8)', overflow: 'hidden' }}>
                <div style={{ width: `${progressPct}%`, height: '100%', background: 'linear-gradient(90deg, #c9a84c, #e2c97e)', borderRadius: 20, transition: 'width .3s ease' }} />
              </div>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.7)', marginTop: 7 }}>
                {currentBid - flippedSoFar} more needed{ownDone && isFlipper ? ' · flip any player\'s stack' : ''}
              </div>
            </div>

            {/* All stacks */}
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8' }}>ALL STACKS</div>
            <div className="flex flex-col gap-2">
              {seatOrder.filter(id => players[id]).map(id => {
                const p = players[id]
                const flippedFromP = flippedCounts[id] ?? 0
                const remaining = p.stack.length - flippedFromP
                const isOwn = id === myPlayerId
                const isFlipperRow = isOwn && isFlipper
                const allOwnFlipped = isOwn && flippedFromP >= p.stack.length
                const canFlipThis = isFlipper && isMyTurn && !isOwn && ownDone && remaining > 0

                return (
                  <div key={id} className="flex items-center gap-[11px]"
                    style={{
                      height: 60, borderRadius: 13, padding: '0 14px',
                      background: allOwnFlipped && isOwn ? 'rgba(34,197,94,.08)' : canFlipThis ? 'rgba(201,168,76,.07)' : 'rgba(28,18,56,.35)',
                      border: `${canFlipThis ? '1.5px' : '1px'} solid ${allOwnFlipped && isOwn ? 'rgba(34,197,94,.28)' : canFlipThis ? 'rgba(201,168,76,.38)' : 'rgba(136,120,168,.15)'}`,
                      ...(canFlipThis ? { boxShadow: '0 0 12px rgba(201,168,76,.08)' } : {}),
                    }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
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
              <div className="rounded-[14px] flex items-center justify-center"
                style={{ height: 50, background: 'rgba(28,18,56,.5)', border: '1px solid rgba(136,120,168,.18)' }}>
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(136,120,168,.7)' }}>
                  {players[highBidderId]?.name} is flipping…
                </span>
              </div>
            )}

          </div>
        </div>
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
        <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: bg }}>
          <div className="starfield absolute inset-0 pointer-events-none" />
          <div className="absolute inset-0 pointer-events-none animate-glow-gold"
            style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 42%, rgba(201,130,20,.18), transparent 65%)' }} />
          <NavBar round={round} onLeave={leaveGame} />

          <div className="flex-1 flex flex-col z-10 overflow-y-auto">
            <div className="flex flex-col gap-4 px-[18px] pb-5">

              {/* Win declaration */}
              <div className="text-center">
                <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: 'rgba(201,168,76,.6)' }}>GAME OVER</div>
                <div className="flex items-center justify-center mx-auto mt-[14px] mb-0"
                  style={{ width: 80, height: 80, borderRadius: '50%', background: 'radial-gradient(circle, rgba(201,168,76,.3), rgba(28,18,56,.5))', border: '2px solid rgba(201,168,76,.55)', boxShadow: '0 0 30px rgba(201,168,76,.3)' }}>
                  <div className="flex gap-[2px]">
                    {[0, 1].map(i => (
                      <div key={i} style={{ width: 22, height: 22, borderRadius: '50%', background: 'linear-gradient(145deg, #f0dca0, #c9a84c)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: '#16101f' }}>★</div>
                    ))}
                  </div>
                </div>
                <div className="text-gold-gradient mt-[14px]"
                  style={{ fontFamily: '"Cinzel Decorative", Georgia, serif', fontWeight: 700, fontSize: 38, letterSpacing: 2, lineHeight: 1 }}>
                  {winnerName}
                </div>
                <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: 'rgba(240,220,160,.65)', marginTop: 4 }}>
                  {isMyWin ? 'YOU WIN!' : 'WINS!'}
                </div>
                <div style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(232,213,176,.55)', marginTop: 8 }}>
                  Collected 2 tokens without being caught.
                </div>
              </div>

              {/* Divider */}
              <div className="flex items-center gap-3">
                <div style={{ flex: 1, height: 1, background: 'rgba(201,168,76,.2)' }} />
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 14, color: 'rgba(201,168,76,.35)' }}>✦</span>
                <div style={{ flex: 1, height: 1, background: 'rgba(201,168,76,.2)' }} />
              </div>

              {/* Final scores */}
              <div>
                <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', marginBottom: 8 }}>FINAL SCORES</div>
                <div className="flex flex-col gap-2">
                  {sortedPlayers.map((p, rank) => {
                    const isWinner = p.id === gs.winner
                    return (
                      <div key={p.id} className="flex items-center gap-[11px]"
                        style={{
                          height: isWinner ? 62 : 56, borderRadius: 14, padding: '0 14px',
                          background: isWinner ? 'rgba(201,168,76,.1)' : 'rgba(28,18,56,.4)',
                          border: `${isWinner ? '1.5px' : '1px'} solid ${isWinner ? 'rgba(201,168,76,.45)' : 'rgba(136,120,168,.15)'}`,
                          boxShadow: isWinner ? '0 4px 16px rgba(201,168,76,.12)' : 'none',
                        }}>
                        <div style={{
                          width: isWinner ? 38 : 34, height: isWinner ? 38 : 34, borderRadius: '50%',
                          background: p.color, border: '2px solid rgba(255,255,255,.2)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: isWinner ? 16 : 14, color: '#fff', flexShrink: 0,
                        }}>
                          {p.name[0].toUpperCase()}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: isWinner ? 15 : 14, color: isWinner ? '#f0dca0' : '#e8d5b0' }}>
                            {p.name}{p.id === myPlayerId ? ' (you)' : ''}
                          </div>
                          <div style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: isWinner ? 'rgba(201,168,76,.7)' : '#8878a8', marginTop: 2 }}>
                            {rank === 0 ? `${p.tokens} tokens · winner` : `${p.tokens} token${p.tokens !== 1 ? 's' : ''}`}
                          </div>
                        </div>
                        <TokenDots count={p.tokens} size={isWinner ? 20 : 17} />
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Actions */}
              {skullAmHost && (
                <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
                  style={{ height: 52, borderRadius: 14, background: 'linear-gradient(145deg, #e2c97e, #c9a84c)', color: '#16101f', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 16, letterSpacing: 1, boxShadow: '0 8px 22px rgba(201,168,76,.28)', border: 'none' }}
                  onClick={handlePlayAgain}>
                  Play Again
                </button>
              )}
              <button className="touch-manipulation"
                style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.55)', textAlign: 'center' }}
                onClick={leaveGame}>
                Leave Game
              </button>

            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: bg }}>
        <div className="starfield absolute inset-0 pointer-events-none" />
        {isSkull && (
          <div className="absolute pointer-events-none animate-skull-pulse"
            style={{ top: 120, left: '50%', transform: 'translateX(-50%)', width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle, rgba(180,18,18,.22), transparent 65%)' }} />
        )}
        <NavBar round={round} onLeave={leaveGame} />

        <div className="flex-1 flex flex-col z-10 overflow-y-auto">
          <div className="flex flex-col items-center gap-4 px-[18px] pb-5">

            {isSkull ? (
              <>
                <div className="text-center w-full">
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 11, letterSpacing: 4, color: 'rgba(239,68,68,.6)' }}>ROUND OVER</div>
                  <div className="mx-auto mt-[14px] animate-skull-pulse flex items-center justify-center"
                    style={{ width: 88, height: 88, borderRadius: '50%', background: 'radial-gradient(circle, #2a0808, #140404)', border: '2px solid rgba(239,68,68,.6)', fontSize: 44 }}>
                    💀
                  </div>
                  <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 26, letterSpacing: 1, marginTop: 10, background: 'linear-gradient(180deg, #ff8080, #ef4444 55%, #991b1b)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
                    Skull Found!
                  </div>
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(232,213,176,.7)', marginTop: 8, fontStyle: 'italic' }}>
                    {flipperIsMe ? 'You flipped' : `${flipperPlayer?.name} flipped`} {skullOwnerName === (flipperIsMe ? me.name : flipperPlayer?.name) ? 'their own skull' : `${skullOwnerName}'s skull`}.
                  </div>
                </div>

                {/* Revealed stack */}
                {skullOwnerPlayer && (
                  <div className="w-full rounded-[16px] p-[14px]" style={{ background: 'rgba(100,14,14,.2)', border: '1px solid rgba(239,68,68,.3)' }}>
                    <div className="flex items-center gap-[11px] mb-[10px]">
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: skullOwnerPlayer.color }} />
                      <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#e8d5b0' }}>{skullOwnerPlayer.name}'s stack — revealed</span>
                    </div>
                    <div className="flex gap-2">
                      {skullOwnerPlayer.stack.map((c, i) => {
                        const flippedN = flippedCounts[gs.skullOwnerId!] ?? 0
                        return i < flippedN ? <CoasterRevealed key={i} type={c} size={44} /> : <CoasterHidden key={i} size={44} />
                      })}
                    </div>
                  </div>
                )}

                {/* Penalty */}
                <div className="w-full rounded-[16px] p-[14px]" style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.22)' }}>
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', marginBottom: 9 }}>
                    {flipperIsMe ? 'YOU' : flipperPlayer?.name?.toUpperCase()} — LOSES A COASTER
                  </div>
                  <div style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(232,213,176,.7)', marginBottom: 10, lineHeight: 1.5 }}>
                    One coaster is <span style={{ color: '#ef4444' }}>randomly removed</span> from {flipperIsMe ? 'your' : `${flipperPlayer?.name}'s`} hand.
                  </div>
                  {flipperIsMe && (
                    <div className="flex items-center gap-[10px]">
                      <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>Remaining hand:</span>
                      <div className="flex gap-1">
                        {me.hand.map((c, i) => <CoasterRevealed key={i} type={c} size={36} />)}
                      </div>
                      {me.eliminated && <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#ef4444' }}>eliminated!</span>}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center w-full">
                <div style={{ fontFamily: 'Georgia, serif', fontSize: 11, letterSpacing: 4, color: 'rgba(34,197,94,.6)' }}>ROUND OVER</div>
                <div className="mx-auto mt-[14px] flex items-center justify-center"
                  style={{ width: 88, height: 88, borderRadius: '50%', background: 'radial-gradient(circle, #0d2b10, #051208)', border: '2px solid rgba(34,197,94,.55)', fontSize: 44 }}>
                  ✓
                </div>
                <div style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 26, letterSpacing: 1, marginTop: 10, background: 'linear-gradient(180deg, #86efac, #22c55e 55%, #15803d)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
                  Success!
                </div>
                <div style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(232,213,176,.7)', marginTop: 8, fontStyle: 'italic' }}>
                  {roundWinnerName ?? 'The bidder'} flipped {currentBid} coasters without a skull!
                </div>
              </div>
            )}

            {/* Score chips */}
            <div className="grid grid-cols-2 gap-2 w-full">
              {seatOrder.filter(id => players[id]).map(id => {
                const p = players[id]
                return (
                  <div key={id} className="flex items-center justify-center gap-[7px]"
                    style={{ height: 44, borderRadius: 12, background: `${p.color}18`, border: `1px solid ${p.color}33` }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.color }} />
                    <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: 'rgba(232,213,176,.8)' }}>{p.name}</span>
                    <TokenDots count={p.tokens} size={14} />
                  </div>
                )
              })}
            </div>

            {/* Next round button (host only) */}
            {skullAmHost ? (
              <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
                style={{ height: 52, borderRadius: 14, background: 'linear-gradient(145deg, #e2c97e, #c9a84c)', color: '#16101f', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 16, letterSpacing: 1, boxShadow: '0 8px 22px rgba(201,168,76,.28)', border: 'none' }}
                onClick={nextRound}>
                Next Round
              </button>
            ) : (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}>
                Waiting for host to start next round…
              </p>
            )}

          </div>
        </div>
      </div>
    )
  }

  return null
}
