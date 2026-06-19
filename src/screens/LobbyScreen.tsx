import { useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { initializeGame } from '../utils/gameLogic'
import type { Player } from '../types/game'
import { RoleListModal } from '../components/RoleListModal'

type GameHook = ReturnType<typeof useGame>

const DISK_COLORS = [
  '#ef4444','#3b82f6','#22c55e','#f59e0b','#a855f7',
  '#ec4899','#14b8a6','#f97316','#6366f1','#84cc16',
  '#06b6d4','#f43f5e','#8b5cf6','#10b981','#eab308',
]

function SeatDiagram({ seatOrder, players }: { seatOrder: string[]; players: Record<string, Player> }) {
  const n = seatOrder.length
  if (n === 0) return null
  const cx = 125, cy = 125, r = 88, diskR = 18
  return (
    <svg width={250} height={250} className="mx-auto flex-shrink-0">
      <circle cx={cx} cy={cy} r={r - diskR - 6} fill="none" stroke="#c9a84c22" strokeWidth={1} strokeDasharray="3 4" />
      {seatOrder.map((id, i) => {
        const angle = (2 * Math.PI * i) / n - Math.PI / 2
        const x = cx + r * Math.cos(angle)
        const y = cy + r * Math.sin(angle)
        const player = players[id]
        if (!player) return null
        const color = DISK_COLORS[i % DISK_COLORS.length]
        return (
          <g key={id}>
            <circle cx={x} cy={y} r={diskR} fill={color} stroke="#1a1a2e" strokeWidth={2} />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central"
                  fill="white" fontSize={11} fontWeight="bold" style={{ userSelect: 'none' }}>
              {player.name[0].toUpperCase()}
            </text>
            <text x={x} y={y + diskR + 9} textAnchor="middle" fill="#a89060" fontSize={8} style={{ userSelect: 'none' }}>
              {i + 1}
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

  // ── Drag-to-reorder (host only) ──────────────────────────────────────────────
  function startDrag(e: React.PointerEvent<HTMLDivElement>, idx: number) {
    if (!amHost) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    draggingRef.current  = idx
    dropTargetRef.current = idx
    setDragging(idx)
    setDropTarget(idx)
  }

  function handleContainerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (draggingRef.current === null || !listRef.current) return
    const children = Array.from(listRef.current.children) as HTMLElement[]
    let target = children.length - 1
    for (let i = 0; i < children.length; i++) {
      const rect = children[i].getBoundingClientRect()
      if (e.clientY < rect.top + rect.height / 2) { target = i; break }
    }
    dropTargetRef.current = target
    setDropTarget(target)
  }

  async function handleContainerUp() {
    const from = draggingRef.current
    const to   = dropTargetRef.current
    if (from !== null && to !== null && from !== to) {
      const newOrder = [...seatOrder]
      const [item] = newOrder.splice(from, 1)
      newOrder.splice(to, 0, item)
      updateGame({ seatOrder: newOrder })
    }
    draggingRef.current  = null
    dropTargetRef.current = null
    setDragging(null)
    setDropTarget(null)
  }

  // ── Start game ───────────────────────────────────────────────────────────────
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
    } finally {
      setStarting(false)
    }
  }

  async function handleLeave() { setConfirming(null); await leaveGame() }
  async function handleClose() { setConfirming(null); await closeRoom() }

  return (
    <div className="screen items-center px-4 py-8 gap-5 animate-fade-in">
      {showRoles && <RoleListModal onClose={() => setShowRoles(false)} />}
      <div className="stars" />

      {/* Room code */}
      <div className="text-center z-10">
        <p className="text-muted text-sm mb-1">Room Code</p>
        <div className="text-gold font-gothic text-5xl font-bold tracking-widest"
             style={{ textShadow: '0 0 20px #c9a84c55' }}>
          {roomCode}
        </div>
        <p className="text-muted/60 text-xs mt-1">Share this with your friends</p>
      </div>

      {/* Circular seating diagram */}
      {seatOrder.length > 0 && (
        <div className="z-10 flex flex-col items-center gap-1">
          <p className="text-muted/60 text-xs">Seating order</p>
          <SeatDiagram seatOrder={seatOrder} players={players} />
          {amHost && <p className="text-muted/40 text-xs">Drag players below to reorder</p>}
        </div>
      )}

      {/* Player list (drag-to-reorder for host) */}
      <div className="w-full max-w-sm z-10">
        <div className="flex justify-between items-center mb-3">
          <p className="text-parchment/70 text-sm">Players ({count}/{maxPlayers})</p>
          {count < minPlayers && (
            <p className="text-muted text-xs">Need at least {minPlayers}</p>
          )}
        </div>

        <div
          ref={listRef}
          className="flex flex-col gap-2 touch-none"
          onPointerMove={handleContainerMove}
          onPointerUp={handleContainerUp}
          onPointerCancel={handleContainerUp}
        >
          {seatOrder.map((id, idx) => {
            const p = players[id]
            if (!p) return null
            const isOffline = p.connected === false
            const isDraggingThis = dragging === idx
            const isDropTarget   = dropTarget === idx && dragging !== null && dragging !== idx
            return (
              <div
                key={id}
                className={`card flex items-center gap-3 select-none transition-all duration-150
                  ${isOffline      ? 'opacity-40' : ''}
                  ${isDraggingThis ? 'opacity-30 scale-95' : ''}
                  ${isDropTarget   ? 'ring-1 ring-gold border-gold/60 scale-[1.02]' : ''}
                  ${amHost         ? 'cursor-grab active:cursor-grabbing' : ''}
                `}
                onPointerDown={e => startDrag(e, idx)}
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                  style={{ background: DISK_COLORS[idx % DISK_COLORS.length] }}
                >
                  {p.name[0].toUpperCase()}
                </div>
                <span className="text-parchment flex-1">{p.name}</span>
                <span className="text-muted/40 text-xs">#{idx + 1}</span>
                {p.isHost && <span className="text-gold text-xs">Host</span>}
                {p.id === myPlayer?.id && <span className="text-muted text-xs">(you)</span>}
                {isOffline && <span className="text-muted text-xs">offline</span>}
                {amHost && <span className="text-muted/30 text-xl leading-none pl-1">≡</span>}
              </div>
            )
          })}
        </div>
      </div>

      {/* Non-host waiting */}
      {!amHost && (
        <p className="text-muted text-sm z-10 text-center">
          Waiting for the host to start the game…
        </p>
      )}

      {/* Host start button */}
      {amHost && (
        <div className="w-full max-w-sm z-10 flex flex-col gap-3">
          {err && <p className="text-blood-light text-sm text-center">{err}</p>}
          {count < minPlayers && (
            <p className="text-muted text-sm text-center">
              Waiting for {minPlayers - count} more player{minPlayers - count > 1 ? 's' : ''}…
            </p>
          )}
          <button
            className="btn-primary py-4 text-lg"
            onClick={handleStart}
            disabled={!canStart || starting}
          >
            {starting ? 'Assigning roles…' : `⚔️ Start Game (${count} players)`}
          </button>
        </div>
      )}

      <p className="text-muted/40 text-xs z-10 text-center px-4">
        Everyone should join before you start. Roles are assigned automatically.
      </p>

      <button
        className="text-muted/60 text-sm z-10 flex items-center gap-1.5 hover:text-muted transition-colors"
        onClick={() => setShowRoles(true)}
      >
        <span>📖</span> View all roles
      </button>

      {/* Leave / Close */}
      <div className="w-full max-w-sm z-10 flex flex-col gap-2 mt-2">
        {!amHost && (
          <button className="btn-secondary py-2 text-sm" onClick={() => setConfirming('leave')}>
            ← Leave Room
          </button>
        )}
        {amHost && (
          <button className="btn-danger py-2 text-sm" onClick={() => setConfirming('close')}>
            ✕ Close Room
          </button>
        )}
      </div>

      {/* Confirmation modal */}
      {confirming && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6"
             onClick={() => setConfirming(null)}>
          <div className="card w-full max-w-xs text-center flex flex-col gap-4"
               onClick={e => e.stopPropagation()}>
            <p className="text-parchment font-bold">
              {confirming === 'leave' ? 'Leave the room?' : 'Close the room for everyone?'}
            </p>
            <p className="text-muted text-sm">
              {confirming === 'leave'
                ? 'You can rejoin later with the room code.'
                : 'All players will be returned to the main menu.'}
            </p>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1 py-2 text-sm" onClick={() => setConfirming(null)}>
                Cancel
              </button>
              <button
                className={confirming === 'leave' ? 'btn-secondary flex-1 py-2 text-sm' : 'btn-danger flex-1 py-2 text-sm'}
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
