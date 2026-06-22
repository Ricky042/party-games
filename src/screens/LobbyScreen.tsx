import { useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { initializeGame } from '../utils/gameLogic'
import type { Player } from '../types/game'
import { RoleListModal } from '../components/RoleListModal'
import { StatusBar, HomeIndicator, BackNav, GoldCTA, PLAYER_COLORS, BG_BOTC } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

function SeatDiagram({ seatOrder, players }: { seatOrder: string[]; players: Record<string, Player> }) {
  const n = seatOrder.length
  if (n === 0) return null
  const cx = 125, cy = 125, r = 88, diskR = 18
  return (
    <svg width={250} height={250} className="mx-auto flex-shrink-0">
      <circle cx={cx} cy={cy} r={r - diskR - 6} fill="none" stroke="rgba(201,168,76,.18)" strokeWidth={1} strokeDasharray="3 4" />
      {seatOrder.map((id, i) => {
        const angle = (2 * Math.PI * i) / n - Math.PI / 2
        const x = cx + r * Math.cos(angle)
        const y = cy + r * Math.sin(angle)
        const player = players[id]
        if (!player) return null
        const color = PLAYER_COLORS[i % PLAYER_COLORS.length]
        return (
          <g key={id}>
            <circle cx={x} cy={y} r={diskR} fill={color} stroke="rgba(255,255,255,.15)" strokeWidth={1.5} />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central"
                  fill="white" fontSize={11} fontFamily='"Cinzel", Georgia, serif' fontWeight="700"
                  style={{ userSelect: 'none' }}>
              {player.name[0].toUpperCase()}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function LobbyScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, roomCode, isSoloMode, setGame, updateGame, leaveGame, closeRoom } = game
  const [starting, setStarting]     = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [err, setErr]               = useState('')
  const [showRoles, setShowRoles]   = useState(false)
  const listRef                     = useRef<HTMLDivElement>(null)
  const [dragging, setDragging]     = useState<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)
  const draggingRef                 = useRef<number | null>(null)
  const dropTargetRef               = useRef<number | null>(null)

  if (!gameState) return null

  const players    = gameState.players
  const seatOrder  = gameState.seatOrder ?? []
  const connected  = seatOrder.filter(id => players[id]?.connected !== false)
  const count      = connected.length
  const minPlayers = isSoloMode ? 1 : 5
  const maxPlayers = 15
  const canStart   = amHost && count >= minPlayers && count <= maxPlayers

  // ── Drag-to-reorder ──────────────────────────────────────────────────────────
  function startDrag(e: React.PointerEvent<HTMLDivElement>, idx: number) {
    if (!amHost) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    draggingRef.current = idx; dropTargetRef.current = idx
    setDragging(idx); setDropTarget(idx)
  }

  function handleContainerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (draggingRef.current === null || !listRef.current) return
    const children = Array.from(listRef.current.children) as HTMLElement[]
    let target = children.length - 1
    for (let i = 0; i < children.length; i++) {
      const rect = children[i].getBoundingClientRect()
      if (e.clientY < rect.top + rect.height / 2) { target = i; break }
    }
    dropTargetRef.current = target; setDropTarget(target)
  }

  async function handleContainerUp() {
    const from = draggingRef.current, to = dropTargetRef.current
    if (from !== null && to !== null && from !== to) {
      const newOrder = [...seatOrder]
      const [item] = newOrder.splice(from, 1)
      newOrder.splice(to, 0, item)
      updateGame({ seatOrder: newOrder })
    }
    draggingRef.current = null; dropTargetRef.current = null
    setDragging(null); setDropTarget(null)
  }

  async function handleStart() {
    if (!gameState || !canStart) return
    setStarting(true)
    try {
      const playerList = connected.map(id => {
        const p = players[id]
        return { id: p.id, name: p.name, isHost: p.isHost }
      })
      const newState = initializeGame(gameState.roomCode, playerList)
      await setGame(newState)
    } catch (e) {
      setErr((e as Error).message)
    } finally { setStarting(false) }
  }

  async function handleLeave() { setConfirming(null); await leaveGame() }
  async function handleClose() { setConfirming(null); await closeRoom() }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_BOTC }}>
      <div className="starfield absolute inset-0 pointer-events-none" />
      {showRoles && <RoleListModal onClose={() => setShowRoles(false)} />}

      <StatusBar />
      <BackNav
        label="Blood on the Clocktower"
        right={`${count} player${count !== 1 ? 's' : ''}`}
        onBack={() => setConfirming('leave')}
      />

      <div className="flex-1 flex flex-col overflow-y-auto z-10">
        {/* Room code */}
        <div className="text-center px-[18px] pt-2 pb-1 flex-shrink-0">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase' }}>
            Room Code
          </p>
          <div
            className="text-gold-gradient mt-1"
            style={{ fontFamily: '"Courier New", Courier, monospace', fontWeight: 700, fontSize: 38, letterSpacing: 10 }}
          >
            {roomCode}
          </div>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.7)', marginTop: 2 }}>
            Share to invite players
          </p>
        </div>

        {/* Seating diagram */}
        {seatOrder.length > 0 && (
          <div className="flex flex-col items-center flex-shrink-0">
            <SeatDiagram seatOrder={seatOrder} players={players} />
            {amHost && (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.5)', marginTop: -8 }}>
                Drag players below to reorder seats
              </p>
            )}
          </div>
        )}

        {/* Player list */}
        <div className="px-[18px] flex-shrink-0">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
            Players ({count} / {maxPlayers})
          </p>
          <div
            ref={listRef}
            className="flex flex-col touch-none"
            onPointerMove={handleContainerMove}
            onPointerUp={handleContainerUp}
            onPointerCancel={handleContainerUp}
          >
            {seatOrder.map((id, idx) => {
              const p = players[id]
              if (!p) return null
              const isOffline      = p.connected === false
              const isDraggingThis = dragging === idx
              const isDropTarget   = dropTarget === idx && dragging !== null && dragging !== idx
              const color          = PLAYER_COLORS[idx % PLAYER_COLORS.length]
              return (
                <div
                  key={id}
                  className={`flex items-center gap-3 select-none transition-all duration-150 ${isDraggingThis ? 'opacity-30 scale-95' : ''} ${isDropTarget ? 'scale-[1.02]' : ''} ${amHost ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  style={{
                    height: 31,
                    borderBottom: '1px solid rgba(136,120,168,.08)',
                    opacity: isOffline ? 0.4 : undefined,
                    outline: isDropTarget ? '1px solid rgba(201,168,76,.5)' : undefined,
                    borderRadius: isDropTarget ? 4 : undefined,
                  }}
                  onPointerDown={e => startDrag(e, idx)}
                >
                  <div className="w-[13px] h-[13px] rounded-full flex-shrink-0" style={{ background: color }} />
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#e8d5b0', flex: 1 }}>
                    {p.name}
                  </span>
                  {p.id === myPlayer?.id && (
                    <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8' }}>(you)</span>
                  )}
                  {p.isHost && (
                    <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 1, color: '#c9a84c' }}>HOST</span>
                  )}
                  {isOffline && (
                    <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8' }}>offline</span>
                  )}
                  {amHost && (
                    <span style={{ color: 'rgba(136,120,168,.3)', fontSize: 18, lineHeight: 1 }}>≡</span>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* View roles link */}
        <button
          className="z-10 mt-3 mb-1 mx-auto touch-manipulation"
          style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,168,76,.5)' }}
          onClick={() => setShowRoles(true)}
        >
          📖 View all roles
        </button>

        {/* Non-host waiting */}
        {!amHost && (
          <p className="text-center mt-2 mb-3" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
            Waiting for the host to start the game…
          </p>
        )}
      </div>

      {/* Start button */}
      <div className="px-[18px] pb-[10px] pt-3 flex flex-col gap-3 z-10 flex-shrink-0">
        {err && <p style={{ color: '#ef4444', fontFamily: 'Georgia, serif', fontSize: 12, textAlign: 'center' }}>{err}</p>}
        {amHost && count < minPlayers && (
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', textAlign: 'center' }}>
            Need {minPlayers - count} more player{minPlayers - count !== 1 ? 's' : ''}…
          </p>
        )}
        {amHost && (
          <GoldCTA
            label={starting ? 'Assigning roles…' : `Start Game`}
            onClick={handleStart}
            disabled={!canStart || starting}
          />
        )}
        <button
          className="touch-manipulation py-1"
          style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}
          onClick={() => setConfirming(amHost ? 'close' : 'leave')}
        >
          {amHost ? '✕ Close Room' : '← Leave Room'}
        </button>
      </div>

      <HomeIndicator />

      {/* Confirm modal */}
      {confirming && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6"
             onClick={() => setConfirming(null)}>
          <div className="w-full max-w-xs rounded-[22px] p-6 flex flex-col gap-4 text-center"
               style={{ background: '#1c1238', border: '1px solid rgba(201,168,76,.25)' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 15, color: '#e8d5b0' }}>
              {confirming === 'leave' ? 'Leave the room?' : 'Close the room for everyone?'}
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
              {confirming === 'leave'
                ? 'You can rejoin later with the room code.'
                : 'All players will be returned to the main menu.'}
            </p>
            <div className="flex gap-2">
              <button
                className="flex-1 py-3 rounded-[14px] touch-manipulation"
                style={{ border: '1px solid rgba(201,168,76,.4)', color: '#e2c97e', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
                onClick={() => setConfirming(null)}
              >Cancel</button>
              <button
                className="flex-1 py-3 rounded-[14px] touch-manipulation"
                style={{ background: confirming === 'leave' ? 'rgba(201,168,76,.15)' : 'rgba(139,26,26,.4)', border: confirming === 'leave' ? '1px solid rgba(201,168,76,.4)' : '1px solid rgba(239,68,68,.4)', color: confirming === 'leave' ? '#e2c97e' : '#f87171', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
                onClick={confirming === 'leave' ? handleLeave : handleClose}
              >
                {confirming === 'leave' ? 'Leave' : 'Close Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
