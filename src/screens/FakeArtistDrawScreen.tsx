import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startFADrawing, submitFAStroke } from '../utils/faGameLogic'
import type { FAGameState, FAPlayer } from '../types/fakeArtist'
import { GoldCTA, SignalTopBar } from '../components/shared'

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
    <div className="min-h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="pt-3">
        <SignalTopBar game="FAKE ARTIST" phase="Word Reveal" />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 z-10">
        {/* Category block */}
        <div className="w-full text-center"
             style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)', borderRadius: 16, padding: 20 }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>
            Category
          </p>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, letterSpacing: 1, color: '#e8d5b0' }}>
            {faGameState.category}
          </p>
        </div>

        {/* Word block */}
        <div className="w-full text-center"
             style={{ background: 'rgba(201,168,76,.06)', border: '1px solid rgba(201,168,76,.28)', borderLeft: '4px solid #c9a84c', borderRadius: 16, padding: 20 }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase', marginBottom: 12 }}>
            Your Word
          </p>
          {isFakeArtist ? (
            <>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 48, letterSpacing: 4, color: '#8878a8' }}>???</p>
              <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 12, color: '#8878a8', marginTop: 8, lineHeight: 1.5 }}>
                You don't know the word — watch what others draw and blend in!
              </p>
            </>
          ) : (
            <>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 48, letterSpacing: 3, color: '#f0dca0' }}>
                {faGameState.word}
              </p>
              <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 12, color: '#8878a8', marginTop: 8, lineHeight: 1.5 }}>
                Draw this word — don't say it out loud!
              </p>
            </>
          )}
        </div>

        {/* Draw order */}
        <div className="w-full">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>
            Draw Order
          </p>
          <div className="flex flex-wrap gap-2">
            {faGameState.drawOrder.map((id, i) => {
              const p = faGameState.players[id]
              return (
                <div key={id} className="flex items-center gap-1.5 px-2 py-1 rounded-[20px]"
                     style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)', borderLeft: `3px solid ${p?.color ?? '#888'}` }}>
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8' }}>#{i + 1}</span>
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, color: '#e8d5b0' }}>{p?.name}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="px-[18px] pb-[10px] pt-3 z-10 flex-shrink-0">
        {faAmHost ? (
          <GoldCTA label="Start Drawing!" onClick={handleStartDrawing} />
        ) : (
          <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
            Waiting for host to start drawing…
          </p>
        )}
      </div>

    </div>
  )
}

// ── Main draw screen ──────────────────────────────────────────────────────────
export function FakeArtistDrawScreen({ game }: { game: GameHook }) {
  const { faGameState, faMyPlayer, faAmHost, updateRoom } = game

  // ── ALL HOOKS UNCONDITIONAL ─────────────────────────────────────────────────
  const [timeLeft, setTimeLeft]         = useState<number | null>(null)
  const [currentPath, setCurrentPath]   = useState('')
  const [isPointerDown, setIsPointerDown] = useState(false)
  const [showTurnAlert, setShowTurnAlert] = useState(false)
  const svgRef       = useRef<SVGSVGElement>(null)
  const pathRef      = useRef('')
  const faGameRef    = useRef(faGameState)
  const isMyTurnRef  = useRef(false)
  const submittedRef = useRef(false)
  const prevIsMyTurnRef = useRef(false)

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

  useEffect(() => { faGameRef.current = faGameState })
  useEffect(() => { isMyTurnRef.current = isMyTurn })

  useEffect(() => {
    if (phase === 'drawing' && isMyTurn && !prevIsMyTurnRef.current) {
      setShowTurnAlert(true)
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate([120, 60, 120]) } catch { /* unsupported */ }
      }
    }
    prevIsMyTurnRef.current = isMyTurn
  }, [isMyTurn, phase])

  useEffect(() => {
    if (phase !== 'drawing') return
    const prevent = (e: TouchEvent) => e.preventDefault()
    document.addEventListener('touchmove', prevent, { passive: false })
    return () => document.removeEventListener('touchmove', prevent)
  }, [phase])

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
        setCurrentPath(''); pathRef.current = ''
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawTimerEndsAt, faMyPlayer?.id, drawStep, phase])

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
    pathRef.current = p; setCurrentPath(p); setIsPointerDown(true)
  }

  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!isPointerDown || !isMyTurn) return
    const c = getCoords(e)
    if (!c) return
    setCurrentPath(prev => {
      const next = `${prev} L ${c.x} ${c.y}`
      pathRef.current = next; return next
    })
  }

  function onPointerUp() { setIsPointerDown(false) }

  async function handleSubmit() {
    if (!faMyPlayer || !faGameState || submittedRef.current) return
    submittedRef.current = true
    const updates = submitFAStroke(faGameState, faMyPlayer.id, pathRef.current)
    await updateRoom(updates)
    setCurrentPath(''); pathRef.current = ''
  }

  const currentDrawer  = currentDrawerId ? players[currentDrawerId] : null
  const strokeList     = Object.values(strokes).sort((a, b) => a.stepIndex - b.stepIndex)
  const numPlayers     = Object.keys(players).length
  const totalRounds    = numPlayers > 0 ? Math.ceil(drawTotalSteps / numPlayers) : 2
  const currentRound   = numPlayers > 0 ? Math.floor(drawStep / numPlayers) + 1 : 1
  const stepInRound    = numPlayers > 0 ? drawStep % numPlayers : 0

  return (
    <div className="min-h-dvh flex flex-col" style={{ background: '#0c0b10', touchAction: 'none', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {showTurnAlert && isMyTurn && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 px-8"
             style={{ background: 'rgba(6,5,10,.92)', backdropFilter: 'blur(4px)' }}
             onClick={() => setShowTurnAlert(false)}>
          <div className="text-center">
            <p style={{ fontSize: 52 }}>🎨</p>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 30, color: '#f0dca0', letterSpacing: 1 }}>
              Your Turn!
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#c9bfe0', marginTop: 8 }}>
              Add your stroke to the drawing
            </p>
          </div>
          <div className="w-full max-w-xs">
            <GoldCTA label="Let's Draw" onClick={() => setShowTurnAlert(false)} />
          </div>
        </div>
      )}

      <div className="pt-2">
        <SignalTopBar game="FAKE ARTIST" phase={`Round ${currentRound} / ${totalRounds}`} right={isMyTurn ? 'Your turn' : `${currentDrawer?.name ?? '?'}'s turn`} rightGold={isMyTurn} />
      </div>

      {/* Player progress dots */}
      <div className="flex justify-center items-center gap-1.5 px-[18px] pb-1 pt-0.5 z-10 flex-shrink-0">
        {drawOrder.slice(0, numPlayers).map((id, i) => {
          const p = players[id]
          const isCurrent = i === stepInRound && currentRound <= totalRounds
          const isDone    = i < stepInRound || currentRound > totalRounds
          return (
            <div key={id}
                 className={isCurrent ? 'animate-pulse' : ''}
                 style={{
                   width: isCurrent ? 12 : 8, height: isCurrent ? 12 : 8,
                   borderRadius: '50%',
                   background: isDone || isCurrent ? (p?.color ?? '#888') : 'rgba(136,120,168,.3)',
                   boxShadow: isCurrent ? `0 0 8px ${p?.color ?? '#888'}` : isDone ? `0 0 4px ${p?.color ?? '#888'}88` : 'none',
                   border: isCurrent ? '2px solid white' : 'none',
                   transition: 'all 0.3s',
                 }} />
          )
        })}
      </div>

      {/* Canvas */}
      <div className="flex-1 mx-[10px] mb-0 z-10 min-h-0">
        <svg
          ref={svgRef}
          viewBox="0 0 400 400"
          className="w-full"
          style={{
            aspectRatio: '1',
            borderRadius: 18,
            background: '#f8f7f4',
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,.12), 0 4px 16px rgba(0,0,0,.3)',
            cursor: isMyTurn && (timeLeft ?? 1) > 0 ? 'crosshair' : 'default',
            touchAction: 'none',
            // Subtle grid paper lines
            backgroundImage: 'linear-gradient(rgba(0,0,0,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,.04) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {strokeList.map(s => (
            <path key={s.stepIndex} d={s.path || 'M 0 0'} stroke={s.color} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {currentPath && (
            <path d={currentPath} stroke={faMyPlayer?.color ?? '#000'} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          )}
        </svg>
      </div>

      {/* Category + role hint row */}
      <div className="mx-[10px] mt-1.5 z-10 flex-shrink-0 flex items-center gap-2">
        {timeLeft !== null && (
          <div className={`flex-shrink-0 px-3 py-1 rounded-[12px] ${timeLeft <= 5 ? 'animate-timer-pulse' : ''}`}
               style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.07)' }}>
            <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 15, color: timeLeft <= 5 ? '#ef4444' : '#f0dca0' }}>
              {timeLeft}s
            </span>
          </div>
        )}
        <div className="flex-1 px-3 py-1 rounded-[12px] text-center"
             style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.07)' }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Category </span>
          <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 13, color: '#e2c97e', letterSpacing: 1 }}>
            {faGameState.category}
          </span>
        </div>
        {isFakeArtist ? (
          <div className="flex-shrink-0 px-3 py-1 rounded-[12px]"
               style={{ background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.25)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#f87171', whiteSpace: 'nowrap' }}>
              🎭 Fake Artist
            </p>
          </div>
        ) : (
          <div className="flex-shrink-0 px-3 py-1 rounded-[12px]"
               style={{ background: 'rgba(14,20,40,.6)', border: '1px solid rgba(201,168,76,.2)' }}>
            <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 13, color: '#e2c97e', whiteSpace: 'nowrap' }}>
              {faGameState.word}
            </span>
          </div>
        )}
      </div>

      {/* Submit / Done */}
      <div className="px-[10px] pb-[8px] pt-2 z-10 flex-shrink-0">
        {isMyTurn ? (
          <>
            <GoldCTA label="Done Drawing" onClick={handleSubmit} disabled={!currentPath || timeLeft === 0} />
            {!currentPath && (
              <p className="text-center mt-1" style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>
                Draw something on the canvas
              </p>
            )}
          </>
        ) : (
          <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
            Watching {currentDrawer?.name ?? '?'} draw…
          </p>
        )}
      </div>

    </div>
  )
}
