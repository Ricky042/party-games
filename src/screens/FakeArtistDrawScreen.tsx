import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startFADrawing, submitFAStroke } from '../utils/faGameLogic'
import type { FAGameState, FAPlayer } from '../types/fakeArtist'

type GameHook = ReturnType<typeof useGame>

// ── Word reveal sub-screen ────────────────────────────────────────────────────
function WordRevealScreen({
  faGameState, faMyPlayer, faAmHost, updateRoom,
}: {
  faGameState: FAGameState
  faMyPlayer: FAPlayer | null
  faAmHost: boolean
  updateRoom: (u: Record<string, unknown>) => Promise<void>
}) {
  const isFakeArtist = faMyPlayer?.id === faGameState.fakeArtistId

  async function handleStartDrawing() {
    await updateRoom(startFADrawing(faGameState))
  }

  return (
    <div className="screen items-center justify-center px-6 gap-8 animate-fade-in">
      <div className="stars" />

      <p className="text-gold font-gothic text-2xl font-bold text-center z-10">Your Role</p>

      <div className="z-10 w-full max-w-xs">
        {isFakeArtist ? (
          <div className="card border-red-500/50 flex flex-col gap-3 text-center">
            <div className="text-4xl">🎭</div>
            <p className="text-red-400 font-bold text-xl">You are the FAKE ARTIST</p>
            <p className="text-muted text-sm">Category: <span className="text-parchment">{faGameState.category}</span></p>
            <p className="text-muted/70 text-xs mt-1">
              You don't know the word — watch what others draw and blend in!
            </p>
          </div>
        ) : (
          <div className="card border-gold/40 flex flex-col gap-3 text-center">
            <div className="text-4xl">🖊</div>
            <p className="text-muted text-sm">Category</p>
            <p className="text-gold font-gothic text-xl">{faGameState.category}</p>
            <div className="border-t border-gold/20 pt-3 mt-1">
              <p className="text-muted/60 text-xs mb-1">Draw this word:</p>
              <p className="text-gold font-gothic text-3xl font-bold">{faGameState.word}</p>
            </div>
            <p className="text-muted/50 text-xs mt-1">Don't say the word out loud!</p>
          </div>
        )}
      </div>

      {/* Drawing order */}
      <div className="z-10 w-full max-w-xs">
        <p className="text-muted/60 text-xs text-center mb-2">Drawing order</p>
        <div className="flex flex-wrap gap-1.5 justify-center">
          {faGameState.drawOrder.map((id, i) => {
            const p = faGameState.players[id]
            return (
              <div key={id} className="flex items-center gap-1 bg-surface/50 rounded-full px-2 py-1">
                <span className="text-muted/50 text-xs">#{i + 1}</span>
                <div className="w-4 h-4 rounded-full" style={{ background: p?.color ?? '#888' }} />
                <span className="text-parchment text-xs">{p?.name}</span>
              </div>
            )
          })}
        </div>
      </div>

      {faAmHost ? (
        <button className="btn-primary py-4 px-10 z-10" onClick={handleStartDrawing}>
          🖊 Start Drawing!
        </button>
      ) : (
        <p className="text-muted text-sm z-10">Waiting for host to start drawing…</p>
      )}
    </div>
  )
}

// ── Main draw screen ──────────────────────────────────────────────────────────
export function FakeArtistDrawScreen({ game }: { game: GameHook }) {
  const { faGameState, faMyPlayer, faAmHost, updateRoom } = game

  // ── ALL HOOKS MUST BE UNCONDITIONAL AND BEFORE ANY EARLY RETURNS ────────────
  const [timeLeft, setTimeLeft]       = useState<number | null>(null)
  const [currentPath, setCurrentPath] = useState('')
  const [isPointerDown, setIsPointerDown] = useState(false)
  const svgRef       = useRef<SVGSVGElement>(null)
  const pathRef      = useRef('')
  const faGameRef    = useRef(faGameState)
  const isMyTurnRef  = useRef(false)
  const submittedRef = useRef(false)

  // Derive values safely — all optional-chain so they work even when faGameState is null
  const phase           = faGameState?.phase ?? 'lobby'
  const drawOrder       = faGameState?.drawOrder ?? []
  const drawStep        = faGameState?.drawStep ?? 0
  const drawTimerEndsAt = faGameState?.drawTimerEndsAt ?? null
  const strokes         = faGameState?.strokes ?? {}
  const players         = faGameState?.players ?? {}
  const fakeArtistId    = faGameState?.fakeArtistId ?? ''
  const drawTotalSteps  = faGameState?.drawTotalSteps ?? drawOrder.length
  const currentDrawerId = drawOrder.length > 0 ? drawOrder[drawStep % drawOrder.length] : null
  const isMyTurn        = faMyPlayer?.id === currentDrawerId
  const isFakeArtist    = faMyPlayer?.id === fakeArtistId

  // Keep refs in sync every render
  useEffect(() => { faGameRef.current = faGameState })
  useEffect(() => { isMyTurnRef.current = isMyTurn })

  // Prevent the page from panning/scrolling on mobile while drawing
  useEffect(() => {
    if (phase !== 'drawing') return
    const prevent = (e: TouchEvent) => e.preventDefault()
    document.addEventListener('touchmove', prevent, { passive: false })
    return () => document.removeEventListener('touchmove', prevent)
  }, [phase])

  // Timer — runs for drawing phase only; no-ops otherwise
  useEffect(() => {
    if (!drawTimerEndsAt || phase !== 'drawing') { setTimeLeft(null); return }
    submittedRef.current = false

    const tick = () => {
      const left = Math.max(0, Math.ceil((drawTimerEndsAt - Date.now()) / 1000))
      setTimeLeft(left)
      if (left === 0 && isMyTurnRef.current && !submittedRef.current) {
        submittedRef.current = true
        const gs = faGameRef.current
        if (!gs || !faMyPlayer) return
        const updates = submitFAStroke(gs, faMyPlayer.id, pathRef.current)
        updateRoom(updates).catch(() => {})
        setCurrentPath('')
        pathRef.current = ''
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawTimerEndsAt, faMyPlayer?.id, drawStep, phase])

  // ── CONDITIONAL RETURNS AFTER ALL HOOKS ─────────────────────────────────────
  if (!faGameState) return null

  if (phase === 'wordReveal') {
    return (
      <WordRevealScreen
        faGameState={faGameState}
        faMyPlayer={faMyPlayer}
        faAmHost={faAmHost}
        updateRoom={updateRoom}
      />
    )
  }

  // SVG coordinate helper
  function getCoords(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * 400 * 10) / 10,
      y: Math.round(((e.clientY - rect.top) / rect.height) * 400 * 10) / 10,
    }
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!isMyTurn || timeLeft === 0) return
    e.preventDefault()
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    const c = getCoords(e)
    if (!c) return
    const p = `M ${c.x} ${c.y}`
    pathRef.current = p
    setCurrentPath(p)
    setIsPointerDown(true)
  }

  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!isPointerDown || !isMyTurn) return
    const c = getCoords(e)
    if (!c) return
    setCurrentPath(prev => {
      const next = `${prev} L ${c.x} ${c.y}`
      pathRef.current = next
      return next
    })
  }

  function onPointerUp() { setIsPointerDown(false) }

  async function handleSubmit() {
    if (!faMyPlayer || !faGameState || submittedRef.current) return
    submittedRef.current = true
    const updates = submitFAStroke(faGameState, faMyPlayer.id, pathRef.current)
    await updateRoom(updates)
    setCurrentPath('')
    pathRef.current = ''
  }

  const currentDrawer  = currentDrawerId ? players[currentDrawerId] : null
  const strokeList     = Object.values(strokes).sort((a, b) => a.stepIndex - b.stepIndex)
  const numPlayers     = Object.keys(players).length
  const totalRounds    = numPlayers > 0 ? Math.ceil(drawTotalSteps / numPlayers) : 2
  const currentRound   = numPlayers > 0 ? Math.floor(drawStep / numPlayers) + 1 : 1

  return (
    <div className="screen items-start px-4 py-4 gap-3 animate-fade-in overflow-hidden"
         style={{ touchAction: 'none' }}>
      {/* Header */}
      <div className="flex justify-between items-start w-full max-w-sm z-10 flex-shrink-0">
        <div>
          {isFakeArtist ? (
            <p className="text-red-400 font-bold text-sm">🎭 You are the <span className="text-red-300">Fake Artist</span></p>
          ) : (
            <p className="text-parchment/70 text-sm">
              Word: <span className="text-gold font-bold">{faGameState.word}</span>
              <span className="text-muted/60 text-xs ml-2">({faGameState.category})</span>
            </p>
          )}
          <p className="text-muted text-xs mt-0.5">
            {isMyTurn
              ? '🖊 Your turn to draw!'
              : `Watching ${currentDrawer?.name ?? '?'} draw…`}
          </p>
        </div>
        {timeLeft !== null && (
          <div className={`text-3xl font-bold font-gothic flex-shrink-0 ${timeLeft <= 5 ? 'text-red-400 animate-pulse' : 'text-gold'}`}>
            {timeLeft}s
          </div>
        )}
      </div>

      {/* Round indicator + progress bar */}
      <div className="w-full max-w-sm z-10 flex-shrink-0">
        <p className="text-muted text-xs text-center mb-1">Round {currentRound} of {totalRounds}</p>
        <div className="flex gap-1 items-center">
          {Array.from({ length: drawTotalSteps }, (_, i) => {
            const p = players[drawOrder[i % drawOrder.length]]
            const done    = i < drawStep
            const current = i === drawStep
            return (
              <>
                {i > 0 && i % numPlayers === 0 && (
                  <div key={`sep-${i}`} className="w-px h-3 bg-muted/30 flex-shrink-0 mx-0.5" />
                )}
                <div key={i} title={p?.name}
                     className={`h-1.5 flex-1 rounded-full transition-opacity ${done || current ? 'opacity-100' : 'opacity-20'} ${current ? 'animate-pulse' : ''}`}
                     style={{ background: p?.color ?? '#888' }}
                />
              </>
            )
          })}
        </div>
      </div>

      {/* SVG canvas */}
      <div className="w-full max-w-sm z-10 flex-shrink-0">
        <svg
          ref={svgRef}
          viewBox="0 0 400 400"
          className={`w-full aspect-square bg-white rounded-2xl shadow-lg
            ${isMyTurn && (timeLeft ?? 1) > 0 ? 'cursor-crosshair' : 'cursor-default'}`}
          style={{ touchAction: 'none' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {strokeList.map(s => (
            <path
              key={s.stepIndex}
              d={s.path || 'M 0 0'}
              stroke={s.color}
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {currentPath && (
            <path
              d={currentPath}
              stroke={faMyPlayer?.color ?? '#000'}
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </div>

      {/* Submit button */}
      {isMyTurn && (
        <div className="w-full max-w-sm z-10 flex-shrink-0">
          <button
            className="btn-primary w-full py-3"
            onClick={handleSubmit}
            disabled={!currentPath || timeLeft === 0}
          >
            ✓ Done Drawing
          </button>
          {!currentPath && <p className="text-muted text-xs text-center mt-1">Draw something on the canvas</p>}
        </div>
      )}

      {/* Color legend — unique players only */}
      <div className="flex flex-wrap gap-x-3 gap-y-1 w-full max-w-sm z-10 justify-center">
        {drawOrder.slice(0, numPlayers).map((id, i) => {
          const p = players[id]
          if (!p) return null
          const stepInRound = drawStep % numPlayers
          const done    = i < stepInRound || currentRound > totalRounds
          const current = i === stepInRound && currentRound <= totalRounds
          return (
            <div key={id} className={`flex items-center gap-1 text-xs ${done && !current ? 'opacity-40' : ''}`}>
              <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: p.color }} />
              <span className={current ? 'text-gold' : 'text-parchment'}>{p.name}</span>
              {current && <span className="text-gold">✏</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
