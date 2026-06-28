import { useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { initializeGame } from '../utils/gameLogic'
import { RoleListModal } from '../components/RoleListModal'
import { GoldCTA, PLAYER_COLORS } from '../components/shared'
import { BotcScript } from '../types/game'
import { storeName, validateName } from '../utils/roomCode'
import { getSetup } from '../data/setup'

type GameHook = ReturnType<typeof useGame>

export function LobbyScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, roomCode, isSoloMode, setGame, updateGame, leaveGame, closeRoom } = game
  const [starting, setStarting]     = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [err, setErr]               = useState('')
  const [showRoles, setShowRoles]   = useState(false)
  const [selectedScript, setSelectedScript] = useState<BotcScript>('troubleBrewing')
  const listRef                     = useRef<HTMLDivElement>(null)
  const [dragging, setDragging]     = useState<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)
  const draggingRef                 = useRef<number | null>(null)
  const dropTargetRef               = useRef<number | null>(null)
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput]     = useState('')
  const [nameErr, setNameErr]         = useState('')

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
      const newState = initializeGame(gameState.roomCode, playerList, selectedScript)
      await setGame(newState)
    } catch (e) {
      setErr((e as Error).message)
    } finally { setStarting(false) }
  }

  async function handleLeave() { setConfirming(null); await leaveGame() }
  async function handleClose() { setConfirming(null); await closeRoom() }

  function startEditName() {
    setNameInput(myPlayer?.name ?? '')
    setNameErr('')
    setEditingName(true)
  }

  async function handleSaveName() {
    if (!myPlayer) return
    const existingNames = Object.values(players).filter(p => p.id !== myPlayer.id).map(p => p.name)
    const err = validateName(nameInput, existingNames, myPlayer.name)
    if (err) { setNameErr(err); return }
    const clean = nameInput.trim().replace(/\s+/g, ' ')
    storeName(clean)
    await updateGame({ players: { ...players, [myPlayer.id]: { ...myPlayer, name: clean } } })
    setEditingName(false)
    setNameErr('')
  }

  return (
    <div
      className="min-h-dvh flex flex-col relative overflow-hidden"
      style={{ background: 'radial-gradient(ellipse 120% 70% at 50% -10%, #200a0a 0%, #0a0614 55%)', paddingTop: 'env(safe-area-inset-top)' }}
    >
      {/* Blood-red top glow */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(139,26,26,.28), transparent 70%)',
      }} />
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      {showRoles && <RoleListModal onClose={() => setShowRoles(false)} script={selectedScript} playerCount={count} />}

      <div className="flex-1 flex flex-col overflow-y-auto z-10">
        {/* Cinematic header */}
        <div className="text-center px-[18px] pt-5 pb-1 flex-shrink-0">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 5, color: '#c9a84c', opacity: 0.5, textTransform: 'uppercase' }}>
            Welcome To
          </p>
          <h1
            className="text-gold-gradient mt-1"
            style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 'clamp(18px, 5.1vw, 22px)', letterSpacing: 3, lineHeight: 1.1 }}
          >
            BLOOD ON THE CLOCKTOWER
          </h1>
          {/* Decorative divider */}
          <div className="flex items-center justify-center gap-3 mt-3">
            <div style={{ height: 1, width: 56, background: 'linear-gradient(90deg, transparent, rgba(201,168,76,.5))' }} />
            <span style={{ color: '#c9a84c', fontSize: 13 }}>☽</span>
            <div style={{ height: 1, width: 56, background: 'linear-gradient(90deg, rgba(201,168,76,.5), transparent)' }} />
          </div>
        </div>

        {/* Room code */}
        <div className="text-center px-[18px] pt-3 pb-1 flex-shrink-0">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>
            Room Code
          </p>
          <div
            className="text-gold-gradient mt-1"
            style={{ fontFamily: '"Courier New", Courier, monospace', fontWeight: 700, fontSize: 'clamp(30px, 9.8vw, 42px)', letterSpacing: 'clamp(6px, 2.3vw, 10px)' }}
          >
            {roomCode}
          </div>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', opacity: 0.6, marginTop: 2 }}>
            Share to invite · {count} / {maxPlayers} joined
          </p>
          {count >= 5 && count <= 15 && (() => { const s = getSetup(count); return (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(201,168,76,.55)', marginTop: 4 }}>
              {s.townsfolk}T · {s.outsiders}O · {s.minions}M · 1D (base)
            </p>
          )})()}
        </div>

        {/* Script selector */}
        <div className="px-[18px] flex-shrink-0 mt-4">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
            Script
          </p>
          <div className="flex gap-2">
            {([
              { id: 'troubleBrewing' as BotcScript, label: 'Trouble Brewing', emoji: '🩸' },
              { id: 'badMoonRising'  as BotcScript, label: 'Bad Moon Rising',  emoji: '🌙' },
            ] as const).map(s => {
              const active = selectedScript === s.id
              return (
                <button
                  key={s.id}
                  className="flex-1 py-2 rounded-[10px] touch-manipulation transition-all"
                  style={{
                    fontFamily: 'Georgia, serif', fontSize: 12,
                    color:      active ? '#e2c97e' : '#8878a8',
                    background: active ? 'rgba(201,168,76,.12)' : 'rgba(255,255,255,.03)',
                    border:     active ? '1px solid rgba(201,168,76,.5)' : '1px solid rgba(255,255,255,.06)',
                  }}
                  onClick={() => amHost && setSelectedScript(s.id)}
                >
                  {s.emoji} {s.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Mini ring SVG */}
        {count >= 2 && (
          <div style={{ margin: '12px 18px 4px', display: 'flex', justifyContent: 'center' }}>
            <svg viewBox="0 0 220 120" style={{ width: '100%', maxWidth: 220, height: 120 }}>
              {seatOrder.slice(0, count).map((id, i) => {
                const total = Math.min(count, seatOrder.length)
                const angle = (i / total) * 2 * Math.PI - Math.PI / 2
                const x = 110 + 48 * Math.cos(angle)
                const y = 60 + 48 * Math.sin(angle)
                const color = PLAYER_COLORS[i % PLAYER_COLORS.length]
                return (
                  <g key={id}>
                    <circle cx={x} cy={y} r={10} fill={color} />
                    <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle"
                      fontSize={7} fontWeight="bold" fill="white">
                      {(i + 1)}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        )}

        {/* Player list — 2-column grid */}
        <div className="px-[18px] flex-shrink-0 mt-1">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
            Players ({count} / {maxPlayers})
          </p>
          <div
            ref={listRef}
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}
            className="touch-none"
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
              const isEditing      = editingName && p.id === myPlayer?.id
              return (
                <div
                  key={id}
                  className={`flex flex-col select-none transition-all duration-150 ${isDraggingThis ? 'opacity-30 scale-95' : ''} ${isDropTarget ? 'scale-[1.02]' : ''} ${amHost && !editingName ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  style={{
                    padding: '0 10px',
                    borderRadius: 8,
                    borderLeft: `3px solid ${color}`,
                    background: 'rgba(255,255,255,.03)',
                    opacity: isOffline ? 0.4 : undefined,
                    outline: isDropTarget ? '1px solid rgba(201,168,76,.5)' : undefined,
                    minHeight: 40,
                    gridColumn: isEditing ? '1 / -1' : undefined,
                  }}
                  onPointerDown={e => (editingName && p.id === myPlayer?.id) ? undefined : startDrag(e, idx)}
                >
                  {isEditing ? (
                    <div className="flex flex-col gap-1 py-2" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-2">
                        <input
                          autoFocus
                          value={nameInput}
                          onChange={e => { setNameInput(e.target.value); setNameErr('') }}
                          onKeyDown={e => { if (e.key === 'Enter') handleSaveName(); if (e.key === 'Escape') setEditingName(false) }}
                          maxLength={20}
                          className="flex-1 rounded-lg px-2 py-1 text-sm"
                          style={{ background: 'rgba(255,255,255,.07)', border: '1px solid rgba(201,168,76,.4)', color: '#e8d5b0', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, outline: 'none' }}
                        />
                        <button onClick={handleSaveName} style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c', padding: '2px 8px', border: '1px solid rgba(201,168,76,.4)', borderRadius: 6 }}>Save</button>
                        <button onClick={() => { setEditingName(false); setNameErr('') }} style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', padding: '2px 8px', border: '1px solid rgba(255,255,255,.1)', borderRadius: 6 }}>Cancel</button>
                      </div>
                      {nameErr && <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#f87171' }}>{nameErr}</p>}
                    </div>
                  ) : (
                    <div className="flex items-center" style={{ height: 40 }}>
                      <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#e8d5b0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.name}
                      </span>
                      {p.id === myPlayer?.id && (
                        <button
                          onPointerDown={e => e.stopPropagation()}
                          onClick={e => { e.stopPropagation(); startEditName() }}
                          style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', marginRight: 4, textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}
                        >
                          edit
                        </button>
                      )}
                      {p.isHost ? (
                        <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 1, color: '#c9a84c', flexShrink: 0 }}>HOST</span>
                      ) : (
                        <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 1, color: '#8878a8', flexShrink: 0 }}>
                          {isOffline ? 'off' : '✓'}
                        </span>
                      )}
                      {amHost && (
                        <span style={{ color: 'rgba(136,120,168,.3)', fontSize: 16, lineHeight: 1, marginLeft: 6, flexShrink: 0 }}>≡</span>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Non-host waiting */}
        {!amHost && (
          <p className="text-center mt-2 mb-3" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
            Waiting for the host to start the game…
          </p>
        )}
      </div>

      {/* CTA area at bottom */}
      <div className="px-[18px] pb-[10px] pt-3 flex flex-col gap-3 z-10 flex-shrink-0" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 10px)' }}>
        {err && <p style={{ color: '#ef4444', fontFamily: 'Georgia, serif', fontSize: 12, textAlign: 'center' }}>{err}</p>}
        {amHost && count < minPlayers && (
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', textAlign: 'center' }}>
            Need {minPlayers - count} more player{minPlayers - count !== 1 ? 's' : ''}…
          </p>
        )}
        {amHost && (
          <>
            <button
              className="touch-manipulation py-1"
              style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center', background: 'none', border: 'none', cursor: 'pointer' }}
              onClick={() => setConfirming('close')}
            >
              Close Room
            </button>
            <GoldCTA
              label={starting ? 'Assigning roles…' : `Start Game`}
              onClick={handleStart}
              disabled={!canStart || starting}
            />
          </>
        )}
        {!amHost && (
          <button
            className="touch-manipulation py-1"
            style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center', background: 'none', border: 'none', cursor: 'pointer' }}
            onClick={() => setConfirming('leave')}
          >
            Leave Game
          </button>
        )}
      </div>


      {/* Confirm modal */}
      {confirming && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6"
             onClick={() => setConfirming(null)}>
          <div className="w-full max-w-xs rounded-[22px] p-6 flex flex-col gap-4 text-center"
               style={{ background: '#16121e', border: '1px solid rgba(255,255,255,.08)' }}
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
