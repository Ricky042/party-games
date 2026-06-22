import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startFADrawing, submitFAStroke } from '../utils/faGameLogic'
import type { FAGameState, FAPlayer } from '../types/fakeArtist'
import { HomeIndicator, BackNav, GoldCTA } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

const BG_FA = 'radial-gradient(ellipse 120% 60% at 50% -8%, #0d1428 0%, #060810 58%)'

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
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_FA }}>
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(46,125,212,.12), transparent 70%)',
      }} />
      <div className="starfield absolute inset-0 pointer-events-none" />

      <BackNav label="A Fake Artist Goes to New York" arrowColor="rgba(159,195,238,.8)" labelColor="#9fc3ee" />

      <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 z-10">
        {/* Category block */}
        <div className="w-full rounded-[20px] py-5 px-5 text-center"
             style={{ background: 'rgba(46,125,212,.1)', border: '1px solid rgba(46,125,212,.3)' }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: 'rgba(159,195,238,.6)', textTransform: 'uppercase', marginBottom: 6 }}>
            Category
          </p>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 30, letterSpacing: 3, color: '#9fc3ee' }}>
            {faGameState.category}
          </p>
        </div>

        {/* Word block */}
        <div className="w-full rounded-[20px] py-5 px-5 text-center"
             style={{ background: 'rgba(14,20,40,.6)', border: '1.5px solid rgba(201,168,76,.35)', boxShadow: '0 8px 30px rgba(0,0,0,.4)' }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase', marginBottom: 12 }}>
            Your Word
          </p>
          {isFakeArtist ? (
            <>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 40, letterSpacing: 5, color: '#8878a8' }}>???</p>
              <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(136,120,168,.7)', marginTop: 8, lineHeight: 1.5 }}>
                You don't know the word — watch what others draw and blend in!
              </p>
            </>
          ) : (
            <>
              <p className="text-gold-gradient" style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 40, letterSpacing: 5 }}>
                {faGameState.word}
              </p>
              <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(136,120,168,.7)', marginTop: 8, lineHeight: 1.5 }}>
                Draw this word — don't say it out loud!
              </p>
            </>
          )}
        </div>

        {/* Draw order */}
        <div className="w-full">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>
            Draw Order
          </p>
          <div className="flex flex-wrap gap-2">
            {faGameState.drawOrder.map((id, i) => {
              const p = faGameState.players[id]
              return (
                <div key={id} className="flex items-center gap-1.5 px-2 py-1 rounded-[20px]"
                     style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(136,120,168,.2)' }}>
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8' }}>#{i + 1}</span>
                  <div className="rounded-full" style={{ width: 11, height: 11, background: p?.color ?? '#888' }} />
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

      <HomeIndicator />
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
  const svgRef       = useRef<SVGSVGElement>(null)
  const pathRef      = useRef('')
  const faGameRef    = useRef(faGameState)
  const isMyTurnRef  = useRef(false)
  const submittedRef = useRef(false)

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
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_FA, touchAction: 'none' }}>
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(46,125,212,.1), transparent 70%)',
      }} />

      {/* Turn indicator row */}
      <div className="flex items-center justify-between px-[18px] py-2 z-10 flex-shrink-0">
        <div className="flex items-center gap-2">
          {currentDrawer && (
            <div className="flex items-center justify-center flex-shrink-0"
                 style={{ width: 36, height: 36, borderRadius: '50%', background: currentDrawer.color, fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: 'white', fontWeight: 700 }}>
              {currentDrawer.name[0].toUpperCase()}
            </div>
          )}
          <div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 16, color: '#f0dca0' }}>
              {isMyTurn ? 'Your Turn' : `${currentDrawer?.name ?? '?'}'s Turn`}
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(159,195,238,.8)' }}>
              {isMyTurn ? 'Draw one continuous stroke' : 'Watch and observe…'}
            </p>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          {timeLeft !== null && (
            <p className="animate-timer-pulse tabular-nums"
               style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: timeLeft <= 5 ? '#ef4444' : '#e2c97e' }}>
              {timeLeft}s
            </p>
          )}
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8' }}>
            Round {currentRound} / {totalRounds}
          </p>
        </div>
      </div>

      {/* Player progress dots */}
      <div className="flex justify-center items-center gap-1.5 px-[18px] pb-2 z-10 flex-shrink-0">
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
      <div className="flex-1 mx-[18px] mb-0 z-10 min-h-0">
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
      <div className="mx-[18px] mt-2 z-10 flex-shrink-0 flex items-center gap-2">
        <div className="flex-1 px-3 py-1.5 rounded-[12px] text-center"
             style={{ background: 'rgba(46,125,212,.12)', border: '1px solid rgba(46,125,212,.25)' }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: 'rgba(159,195,238,.6)', textTransform: 'uppercase' }}>Category </span>
          <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 13, color: '#9fc3ee', letterSpacing: 1 }}>
            {faGameState.category}
          </span>
        </div>
        {isFakeArtist ? (
          <div className="flex-shrink-0 px-3 py-1.5 rounded-[12px]"
               style={{ background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.25)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#f87171', whiteSpace: 'nowrap' }}>
              🎭 Fake Artist
            </p>
          </div>
        ) : (
          <div className="flex-shrink-0 px-3 py-1.5 rounded-[12px]"
               style={{ background: 'rgba(14,20,40,.6)', border: '1px solid rgba(201,168,76,.2)' }}>
            <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 13, color: '#e2c97e', whiteSpace: 'nowrap' }}>
              {faGameState.word}
            </span>
          </div>
        )}
      </div>

      {/* Submit / Done */}
      <div className="px-[18px] pb-[10px] pt-3 z-10 flex-shrink-0">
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

      <HomeIndicator />
    </div>
  )
}
