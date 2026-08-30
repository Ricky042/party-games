import { useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { initializeGame } from '../utils/gameLogic'
import { RoleListModal } from '../components/RoleListModal'
import { GoldCTA, PLAYER_COLORS } from '../components/shared'
import { PREY, BG_PREY, PREY_FONT_DISPLAY, PREY_FONT_BODY, PreyCTA } from '../components/preyShared'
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
  const [selectedScript, setSelectedScript] = useState<BotcScript>(gameState?.script ?? 'troubleBrewing')
  const listRef                     = useRef<HTMLDivElement>(null)
  const [dragging, setDragging]     = useState<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)
  const draggingRef                 = useRef<number | null>(null)
  const dropTargetRef               = useRef<number | null>(null)
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput]     = useState('')
  const [nameErr, setNameErr]         = useState('')

  // Ring drag state
  const [ringDragging, setRingDragging] = useState<number | null>(null)
  const [ringDragAngle, setRingDragAngle] = useState<number | null>(null)
  const ringRef = useRef<HTMLDivElement>(null)

  if (!gameState) return null

  const isPrey = selectedScript === 'prey'
  const lobbyBg = isPrey ? BG_PREY : 'radial-gradient(ellipse 120% 70% at 50% -10%, #1a0808 0%, #08070f 55%)'
  const lobbyGlow = isPrey
    ? `radial-gradient(ellipse 80% 100% at 50% 0%, ${PREY.teal}33, transparent 70%)`
    : 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(139,26,26,.22), transparent 70%)'
  const headerFont = isPrey ? PREY_FONT_DISPLAY : '"Cinzel", serif'
  const accentColor = isPrey ? PREY.brass : '#c9a84c'

  const players    = gameState.players
  const seatOrder  = gameState.seatOrder ?? []
  const connected  = seatOrder.filter(id => players[id]?.connected !== false)
  const count      = connected.length
  const minPlayers = isSoloMode ? 1 : 5
  const maxPlayers = 15
  const canStart   = amHost && count >= minPlayers && count <= maxPlayers

  const myPlayerIdx     = myPlayer ? seatOrder.indexOf(myPlayer.id) : -1
  const myPlayerColor   = myPlayer ? PLAYER_COLORS[myPlayerIdx >= 0 ? myPlayerIdx % PLAYER_COLORS.length : 0] : '#8878a8'
  const myPlayerSeatNum = myPlayerIdx >= 0 ? myPlayerIdx : 0

  const otherSeats = seatOrder.filter(id => id !== myPlayer?.id)

  // ── Drag-to-reorder (other-seats grid) ──────────────────────────────────────
  function startDrag(e: React.PointerEvent<HTMLDivElement>, gridIdx: number) {
    if (!amHost) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    draggingRef.current = gridIdx; dropTargetRef.current = gridIdx
    setDragging(gridIdx); setDropTarget(gridIdx)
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
      const newOther = [...otherSeats]
      const [item] = newOther.splice(from, 1)
      newOther.splice(to, 0, item)
      const myId = myPlayer?.id
      if (myId) {
        const myOrigIdx = seatOrder.indexOf(myId)
        newOther.splice(myOrigIdx, 0, myId)
        updateGame({ seatOrder: newOther })
      } else {
        updateGame({ seatOrder: newOther })
      }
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
    const err = validateName(nameInput, existingNames, roomCode, myPlayer.name)
    if (err) { setNameErr(err); return }
    const clean = nameInput.trim().replace(/\s+/g, ' ')
    storeName(clean)
    await updateGame({ players: { ...players, [myPlayer.id]: { ...myPlayer, name: clean } } })
    setEditingName(false)
    setNameErr('')
  }

  const setup = count >= 5 && count <= 15 ? getSetup(count) : null

  return (
    <div
      className="h-dvh overflow-hidden flex flex-col relative"
      style={{
        background: lobbyBg,
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      {/* Background layers */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: lobbyGlow }} />
      <div className={`absolute inset-0 pointer-events-none animate-twinkle ${isPrey ? 'prey-scanline' : 'starfield'}`} />

      {showRoles && <RoleListModal onClose={() => setShowRoles(false)} script={selectedScript} playerCount={count} />}

      {/* Back nav */}
      <div style={{ display: 'flex', alignItems: 'center', height: 40, padding: '0 18px', flexShrink: 0, position: 'relative', zIndex: 5 }}>
        <button
          onClick={() => setConfirming(amHost ? 'close' : 'leave')}
          className="touch-manipulation"
          style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: `${accentColor}cc`, background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px 4px 0' }}
        >←</button>
        <span style={{ fontFamily: headerFont, fontSize: isPrey ? 14 : 12, letterSpacing: isPrey ? 2 : 1, color: accentColor, flex: 1, textAlign: 'center' }}>
          {isPrey ? 'Prey' : 'Blood on the Clocktower'}
        </span>
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#7a6d9a' }}>
          {count} player{count !== 1 ? 's' : ''}
        </span>
      </div>
      {/* Room code — prominent */}
      <div style={{ textAlign: 'center', flexShrink: 0, zIndex: 5, marginTop: -4, marginBottom: 4, position: 'relative' }}>
        <span style={{ fontFamily: headerFont, fontSize: 22, fontWeight: 700, color: `${accentColor}bf`, letterSpacing: 8 }}>{roomCode}</span>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 min-h-0 overflow-y-auto" style={{ position: 'relative', zIndex: 5, paddingBottom: 300 }}>

        {/* Seating ring */}
        <div style={{ padding: '4px 18px 0' }}>
          <div style={{ fontFamily: isPrey ? PREY_FONT_BODY : 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#7a6d9a', textTransform: 'uppercase', marginBottom: 6, textAlign: 'center' }}>
            Seating Order — drag to rearrange
          </div>
          {count >= 2 ? (
            <div
              ref={ringRef}
              style={{ position: 'relative', height: 196, margin: '0 auto', width: 290 }}
            >
              <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} viewBox="0 0 290 196">
                <circle cx="145" cy="98" r="80" fill="none" stroke="rgba(201,168,76,.12)" strokeWidth="1" />
              </svg>
              {/* Center label */}
              <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center', pointerEvents: 'none' }}>
                <div style={{ fontFamily: 'Georgia,serif', fontSize: 8, letterSpacing: 2, color: 'rgba(122,109,154,.35)', textTransform: 'uppercase' }}>drag</div>
                <div style={{ fontFamily: 'Georgia,serif', fontSize: 8, letterSpacing: 2, color: 'rgba(122,109,154,.25)', textTransform: 'uppercase', marginTop: 2 }}>to order</div>
              </div>
              {/* Player dots */}
              {seatOrder.map((id, i) => {
                const total = seatOrder.length
                const angle = (2 * Math.PI / total) * i - Math.PI / 2
                const x = 145 + 80 * Math.cos(angle) - 12
                const y = 98  + 80 * Math.sin(angle) - 12
                const color = PLAYER_COLORS[i % PLAYER_COLORS.length]
                const p = players[id]
                const isMe = id === myPlayer?.id
                const isDraggingThis = ringDragging === i
                return (
                  <div
                    key={id}
                    title={p?.name}
                    style={{
                      position: 'absolute', left: x, top: y,
                      width: 24, height: 24, borderRadius: '50%',
                      background: color,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: 'Georgia, serif', fontSize: 8, fontWeight: 700, color: 'white',
                      boxShadow: isMe
                        ? '0 0 0 2.5px rgba(201,168,76,.7), 0 0 8px rgba(201,168,76,.2)'
                        : undefined,
                      cursor: amHost ? 'pointer' : 'default',
                      transition: isDraggingThis ? 'none' : 'left .2s ease, top .2s ease',
                      userSelect: 'none',
                      opacity: isDraggingThis ? 0.6 : 1,
                      zIndex: isDraggingThis ? 2 : 1,
                    }}
                    onPointerDown={amHost ? (e) => {
                      e.preventDefault()
                      e.currentTarget.setPointerCapture(e.pointerId)
                      setRingDragging(i)
                      setRingDragAngle(null)
                    } : undefined}
                    onPointerMove={amHost && ringDragging === i ? (e) => {
                      const rect = ringRef.current?.getBoundingClientRect()
                      if (!rect) return
                      const cx = rect.left + rect.width / 2
                      const cy = rect.top + rect.height / 2
                      setRingDragAngle(Math.atan2(e.clientY - cy, e.clientX - cx))
                    } : undefined}
                    onPointerUp={amHost && ringDragging === i ? () => {
                      if (ringDragAngle !== null) {
                        const total = seatOrder.length
                        let normalised = ringDragAngle + Math.PI / 2
                        if (normalised < 0) normalised += 2 * Math.PI
                        const targetIdx = Math.round(normalised / (2 * Math.PI) * total) % total
                        if (targetIdx !== i) {
                          const newOrder = [...seatOrder]
                          const [item] = newOrder.splice(i, 1)
                          newOrder.splice(targetIdx, 0, item)
                          updateGame({ seatOrder: newOrder })
                        }
                      }
                      setRingDragging(null)
                      setRingDragAngle(null)
                    } : undefined}
                  >
                    {i + 1}
                  </div>
                )
              })}
            </div>
          ) : (
            <div style={{ height: 60, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(122,109,154,.4)' }}>
                Waiting for players to join…
              </span>
            </div>
          )}
        </div>

        {/* Player list */}
        <div style={{ padding: '6px 18px 0' }}>
          {/* My player row — full-width, gold border */}
          {myPlayer && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '0 10px', height: 44, borderRadius: 10,
              background: 'rgba(201,168,76,.07)', border: '1px solid rgba(201,168,76,.25)',
              marginBottom: 5,
            }}>
              <div style={{
                width: 18, height: 18, borderRadius: '50%',
                background: myPlayerColor,
                boxShadow: '0 0 0 2px rgba(201,168,76,.5)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'Georgia,serif', fontSize: 7, fontWeight: 700, color: 'white',
                flexShrink: 0,
              }}>
                {myPlayerSeatNum + 1}
              </div>
              {editingName ? (
                <div style={{
                  flex: 1, height: 28, borderRadius: 7,
                  background: 'rgba(0,0,0,.35)', border: '1.5px solid rgba(201,168,76,.55)',
                  display: 'flex', alignItems: 'center', padding: '0 9px', gap: 6,
                }}>
                  <input
                    autoFocus
                    value={nameInput}
                    onChange={e => { setNameInput(e.target.value); setNameErr('') }}
                    onKeyDown={e => { if (e.key === 'Enter') handleSaveName(); if (e.key === 'Escape') setEditingName(false) }}
                    maxLength={20}
                    style={{
                      flex: 1, background: 'transparent', border: 'none', outline: 'none',
                      color: '#e2c97e', fontFamily: '"Cinzel",Georgia,serif', fontSize: 13,
                    }}
                  />
                  <button
                    onClick={handleSaveName}
                    style={{
                      width: 26, height: 26, borderRadius: 6,
                      background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.4)',
                      color: '#c9a84c', fontSize: 12, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}
                  >✓</button>
                </div>
              ) : (
                <>
                  <span
                    style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: '#e2c97e', flex: 1, cursor: 'pointer' }}
                    onClick={startEditName}
                  >
                    {myPlayer.name}
                  </span>
                  <span style={{ fontFamily: 'Georgia,serif', fontSize: 9, color: '#c9a84c', flexShrink: 0 }}>
                    {myPlayer.isHost ? 'HOST' : 'YOU'}
                  </span>
                </>
              )}
            </div>
          )}
          {nameErr && <p style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: '#f87171', marginBottom: 4 }}>{nameErr}</p>}

          {/* Other players — 2-col 32px grid */}
          <div
            ref={listRef}
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}
            className="touch-none"
            onPointerMove={handleContainerMove}
            onPointerUp={handleContainerUp}
            onPointerCancel={handleContainerUp}
          >
            {otherSeats.map((id, gridIdx) => {
              const p = players[id]
              if (!p) return null
              const fullIdx    = seatOrder.indexOf(id)
              const isOffline  = p.connected === false
              const isDraggingThis = dragging === gridIdx
              const isDropTarget   = dropTarget === gridIdx && dragging !== null && dragging !== gridIdx
              const color = PLAYER_COLORS[fullIdx >= 0 ? fullIdx % PLAYER_COLORS.length : gridIdx % PLAYER_COLORS.length]
              return (
                <div
                  key={id}
                  className={`flex items-center select-none transition-all duration-150 ${isDraggingThis ? 'opacity-30 scale-95' : ''} ${isDropTarget ? 'scale-[1.02]' : ''} ${amHost ? 'cursor-grab' : ''}`}
                  style={{
                    height: 32, padding: '0 8px', borderRadius: 8, minWidth: 0,
                    borderLeft: `2px solid ${color}`,
                    background: 'rgba(255,255,255,.025)',
                    opacity: isOffline ? 0.4 : undefined,
                    outline: isDropTarget ? '1px solid rgba(201,168,76,.5)' : undefined,
                  }}
                  onPointerDown={e => startDrag(e, gridIdx)}
                >
                  <div style={{
                    width: 13, height: 13, borderRadius: '50%',
                    background: `${color}33`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: 'Georgia,serif', fontSize: 6, color: '#7a6d9a',
                    flexShrink: 0, marginRight: 5,
                  }}>
                    {fullIdx + 1}
                  </div>
                  <span style={{
                    fontFamily: '"Cinzel",Georgia,serif', fontSize: 12, color: '#ddd0bc',
                    flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {p.name}
                  </span>
                  <span style={{ color: 'rgba(122,109,154,.3)', fontSize: 14, flexShrink: 0 }}>≡</span>
                </div>
              )
            })}
          </div>
        </div>

      </div>

      {/* Fixed bottom panel: script + composition + status + CTA */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 10,
        background: 'rgba(8,7,15,.96)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid rgba(255,255,255,.08)',
        padding: '10px 18px',
        paddingBottom: 'max(env(safe-area-inset-bottom), 14px)',
        display: 'flex', flexDirection: 'column', gap: 8,
      }}>
        {/* Script selector — Prey is its own separate entry point (Home → More Games → Prey)
            and is never offered here, nor can a Prey room switch away from Prey. */}
        {!isPrey && (
          <div>
            <div style={{ fontFamily: 'Georgia,serif', fontSize: 8, letterSpacing: 3, color: '#7a6d9a', textTransform: 'uppercase', marginBottom: 5 }}>
              Script
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {([
                { id: 'troubleBrewing' as BotcScript, label: 'Trouble Brewing', emoji: '🩸' },
                { id: 'badMoonRising'  as BotcScript, label: 'Bad Moon Rising',  emoji: '🌙' },
              ] as const).map(s => {
                const active = selectedScript === s.id
                return (
                  <button
                    key={s.id}
                    style={{
                      flex: 1, padding: '7px 12px', borderRadius: 10, textAlign: 'center',
                      fontFamily: 'Georgia,serif', fontSize: 12, cursor: 'pointer',
                      color:      active ? '#e2c97e' : 'rgba(122,109,154,.6)',
                      background: active ? 'rgba(201,168,76,.12)' : 'rgba(255,255,255,.03)',
                      border:     active ? '1px solid rgba(201,168,76,.5)' : '1px solid rgba(255,255,255,.07)',
                    }}
                    onClick={() => amHost && setSelectedScript(s.id)}
                  >
                    {s.emoji} {s.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Role composition */}
        {setup && (
          <div style={{
            padding: '6px 12px', borderRadius: 10,
            background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.06)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16,
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: '"Cinzel",serif', fontSize: 16, fontWeight: 700, color: '#3b82f6' }}>{setup.townsfolk}</div>
              <div style={{ fontFamily: 'Georgia,serif', fontSize: 8, letterSpacing: 2, color: '#7a6d9a', textTransform: 'uppercase' }}>Town</div>
            </div>
            <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,.08)' }} />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: '"Cinzel",serif', fontSize: 16, fontWeight: 700, color: '#a78bfa' }}>{setup.outsiders}</div>
              <div style={{ fontFamily: 'Georgia,serif', fontSize: 8, letterSpacing: 2, color: '#7a6d9a', textTransform: 'uppercase' }}>Out</div>
            </div>
            <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,.08)' }} />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: '"Cinzel",serif', fontSize: 16, fontWeight: 700, color: '#ef4444' }}>{setup.minions}</div>
              <div style={{ fontFamily: 'Georgia,serif', fontSize: 8, letterSpacing: 2, color: '#7a6d9a', textTransform: 'uppercase' }}>Min</div>
            </div>
            <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,.08)' }} />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: '"Cinzel",serif', fontSize: 16, fontWeight: 700, color: '#dc2626' }}>1</div>
              <div style={{ fontFamily: 'Georgia,serif', fontSize: 8, letterSpacing: 2, color: '#7a6d9a', textTransform: 'uppercase' }}>Demon</div>
            </div>
          </div>
        )}

        {/* Status row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#7a6d9a' }}>
            {count} / {maxPlayers} joined
            {count >= minPlayers ? ' · all ready' : ` · need ${minPlayers - count} more`}
          </span>
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(34,197,94,.8)' }}>
            ● All connected
          </span>
        </div>

        {/* CTA */}
        {err && <p style={{ color: '#ef4444', fontFamily: 'Georgia,serif', fontSize: 12, textAlign: 'center' }}>{err}</p>}
        {amHost && (
          <>
            {isPrey ? (
              <PreyCTA
                label={starting ? 'Assigning roles…' : 'Start Game'}
                onClick={handleStart}
                disabled={!canStart || starting}
              />
            ) : (
              <GoldCTA
                label={starting ? 'Assigning roles…' : 'Start Game'}
                onClick={handleStart}
                disabled={!canStart || starting}
              />
            )}
            <div style={{ textAlign: 'center' }}>
              <button
                onClick={() => setConfirming('close')}
                style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(122,109,154,.4)', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                Close Room for Everyone
              </button>
            </div>
          </>
        )}
        {!amHost && (
          <div style={{ textAlign: 'center' }}>
            <button
              onClick={() => setConfirming('leave')}
              style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(122,109,154,.4)', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              Leave Game
            </button>
          </div>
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
                style={{ border: '1px solid rgba(201,168,76,.4)', color: '#e2c97e', fontFamily: '"Cinzel",serif', fontSize: 13, background: 'none', cursor: 'pointer' }}
                onClick={() => setConfirming(null)}
              >Cancel</button>
              <button
                className="flex-1 py-3 rounded-[14px] touch-manipulation"
                style={{
                  background: confirming === 'leave' ? 'rgba(201,168,76,.15)' : 'rgba(139,26,26,.4)',
                  border: confirming === 'leave' ? '1px solid rgba(201,168,76,.4)' : '1px solid rgba(239,68,68,.4)',
                  color: confirming === 'leave' ? '#e2c97e' : '#f87171',
                  fontFamily: '"Cinzel",serif', fontSize: 13, cursor: 'pointer',
                }}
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
