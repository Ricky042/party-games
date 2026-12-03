import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { cue } from '../audio/useSound'
import { haptic } from '../audio/haptics'
import { startFADrawing, submitFAStroke } from '../utils/faGameLogic'
import type { FAGameState, FAPlayer } from '../types/fakeArtist'
import { RoomSettingsSheet } from '../components/shared'
import { StrokeLegend, strokeColor } from '../components/fa/Drawing'
import {
  Screen, TopStrip, IconButton, ActionTray, PrimaryButton, WaitingTray, SecretCard, Sheet,
} from '../design/components'
import { C, T, chalkA, inkA, POOL_RIM } from '../design/tokens'
import { viewH } from '../design/simulate'
import { useIsAway, AWAY_OPACITY } from '../design/roomCodeContext'
import { useGameTheme } from '../design/theme'

type GameHook = ReturnType<typeof useGame>

const DRAW_SECONDS = 20  // startFADrawing / submitFAStroke: drawTimerEndsAt = now + 20 s

/** Fake Artist's motif: a stroke with a gap where the word should be (the Fake's card face). */
function BrokenStroke() {
  return (
    <svg viewBox="0 0 180 60" width="100%" height="56" aria-hidden>
      <path d="M8 44 C 30 10, 52 10, 70 30" stroke={C.ink} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M104 34 C 122 52, 148 52, 172 18" stroke={C.ink} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M78 34 L 96 32" stroke={inkA(0.35)} strokeWidth="3" strokeDasharray="2 6" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function WordCard({ gs, isFake, width, reveal, onFirstSeen }: { gs: FAGameState; isFake: boolean; width: number; reveal?: boolean; onFirstSeen?: () => void }) {
  return (
    <SecretCard
      kind="Your word"
      value={isFake ? undefined : gs.word}
      detail={isFake ? undefined : `Category: ${gs.category}. Draw it without saying it.`}
      face={isFake ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <BrokenStroke />
          <div style={{ ...T.reveal, fontSize: width < 220 ? 26 : 32, lineHeight: 1.1, color: C.ink }}>You’re the Fake Artist</div>
          <div style={{ ...T.body, fontSize: width < 220 ? 14 : 16, lineHeight: width < 220 ? '20px' : '24px', color: inkA(0.85) }}>
            Category: {gs.category}. Watch the others and blend in.
          </div>
        </div>
      ) : undefined}
      width={width}
      hint hintNoun="word" deal={reveal} holdRing={reveal}
      onFirstSeen={onFirstSeen}
    />
  )
}

// ── Word reveal (Secret reveal) ───────────────────────────────────────────────
function WordRevealScreen({ gs, me, amHost, updateRoom, onSettings }: {
  gs: FAGameState; me: FAPlayer | null; amHost: boolean
  updateRoom: (u: Record<string, unknown>) => Promise<void>; onSettings: () => void
}) {
  const [seen, setSeen] = useState(false)
  const isFake = me?.id === gs.fakeArtistId
  const host = gs.players[gs.hostId]
  const cardWidth = Math.min(240, Math.max(190, Math.round((viewH() - 330) * 5 / 7)))
  return (
    <Screen fixedHeight>
      <TopStrip phase="Your word" right={<IconButton icon="sliders" label="Settings" onClick={onSettings} />} />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '16px 16px 24px' }}>
        <div data-fa="card"><WordCard gs={gs} isFake={isFake} width={cardWidth} reveal onFirstSeen={() => setSeen(true)} /></div>
      </div>
      <ActionTray safeBottom>
        {amHost ? (
          <>
            <PrimaryButton label="I’ve seen my word" onClick={() => updateRoom(startFADrawing(gs))} disabled={!seen} tut="fa-seen" />
            <div style={{ ...T.small, color: C.smoke, textAlign: 'center', marginTop: -2 }}>
              {seen ? 'This starts the drawing for everyone.' : 'Unlocks after you’ve looked once.'}
            </div>
          </>
        ) : (
          <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to start the drawing` : 'Waiting for the host to start the drawing'} />
        )}
      </ActionTray>
    </Screen>
  )
}

// ── Main draw screen ──────────────────────────────────────────────────────────
export function FakeArtistDrawScreen({ game }: { game: GameHook }) {
  const isAway = useIsAway()
  const { faGameState, faMyPlayer, faAmHost, updateRoom, leaveGame, closeRoom } = game
  const { lamp } = useGameTheme()

  // ── ALL HOOKS UNCONDITIONAL ─────────────────────────────────────────────────
  const [timeLeft, setTimeLeft]         = useState<number | null>(null)
  const [currentPath, setCurrentPath]   = useState('')
  const [isPointerDown, setIsPointerDown] = useState(false)
  const [showTurnAlert, setShowTurnAlert] = useState(false)
  const [showMenu, setShowMenu]         = useState(false)
  const [showWord, setShowWord]         = useState(false)
  const svgRef       = useRef<SVGSVGElement>(null)
  const pathRef      = useRef('')
  const faGameRef    = useRef(faGameState)
  const isMyTurnRef  = useRef(false)
  // Strokes already on the canvas when this screen appeared don't replay their draw-in
  const seenStrokes  = useRef<Set<number> | null>(null)
  const submittedRef = useRef(false)
  const prevIsMyTurnRef = useRef(false)

  const phase           = faGameState?.phase ?? 'lobby'
  const drawOrder       = faGameState?.drawOrder ?? []
  const drawStep        = faGameState?.drawStep ?? 0
  const drawTimerEndsAt = faGameState?.drawTimerEndsAt ?? null
  const players         = faGameState?.players ?? {}
  const fakeArtistId    = faGameState?.fakeArtistId ?? ''
  const drawTotalSteps  = faGameState?.drawTotalSteps ?? drawOrder.length
  const currentDrawerId = drawOrder.length > 0 ? drawOrder[drawStep % drawOrder.length] : null
  const isMyTurn        = faMyPlayer?.id === currentDrawerId
  const isFakeArtist    = faMyPlayer?.id === fakeArtistId

  useEffect(() => { faGameRef.current = faGameState })
  useEffect(() => { isMyTurnRef.current = isMyTurn })

  // Your turn: a full-screen heads-up plus a phone buzz the moment drawing passes to you.
  useEffect(() => {
    if (phase === 'drawing' && isMyTurn && !prevIsMyTurnRef.current) {
      setShowTurnAlert(true)
      cue('shared', 'yourTurn')
      haptic('alert')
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

  const settings = showMenu && (
    <RoomSettingsSheet amHost={faAmHost} onLeave={leaveGame} onCloseRoom={closeRoom} onClose={() => setShowMenu(false)} />
  )

  if (phase === 'wordReveal') {
    return (
      <>
        <WordRevealScreen gs={faGameState} me={faMyPlayer} amHost={faAmHost} updateRoom={updateRoom} onSettings={() => setShowMenu(true)} />
        {settings}
      </>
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
  const strokeList     = Object.values(faGameState.strokes ?? {}).sort((a, b) => a.stepIndex - b.stepIndex)
  if (seenStrokes.current === null) seenStrokes.current = new Set(strokeList.map(s => s.stepIndex))
  const numPlayers     = Object.keys(players).length
  const totalRounds    = numPlayers > 0 ? Math.ceil(drawTotalSteps / numPlayers) : 2
  const currentRound   = numPlayers > 0 ? Math.floor(drawStep / numPlayers) + 1 : 1
  const stepInRound    = numPlayers > 0 ? drawStep % numPlayers : 0
  const canDraw        = isMyTurn && (timeLeft ?? 1) > 0

  return (
    <>
      <Screen fixedHeight style={{ touchAction: 'none' }}>
        <TopStrip
          phase={`Round ${currentRound} of ${totalRounds}`}
          clock={timeLeft !== null ? { secondsLeft: timeLeft, fraction: timeLeft / DRAW_SECONDS } : undefined}
          right={<IconButton icon="sliders" label="Settings" onClick={() => setShowMenu(true)} />}
        />

        <div style={{ padding: '10px 16px 0', flex: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <div style={{ ...T.lead, color: C.chalk, flex: 1 }}>
              {isMyTurn ? 'Your turn: add one stroke' : `${currentDrawer?.name ?? '?'} is drawing`}
            </div>
            <button type="button" className="pg-focus" onClick={() => setShowWord(true)}
              style={{ ...T.small, color: C.chalk, textDecoration: 'underline', textUnderlineOffset: 3, background: 'transparent', minHeight: 44, flex: 'none' }}>
              Your word
            </button>
          </div>
          <div style={{ ...T.small, color: C.smoke }}>
            Category: {faGameState.category}. {isMyTurn ? 'One line, then pass it on.' : 'Watch closely.'}
          </div>
          {/* Turn order for this round, left to right */}
          <div data-fa="order" style={{ display: 'flex', gap: 6, marginTop: 10, overflowX: 'auto', scrollbarWidth: 'none' }} aria-label="Turn order">
            {drawOrder.slice(0, numPlayers).map((id, i) => {
              const p = players[id]
              const you = id === faMyPlayer?.id
              const current = i === stepInRound && currentRound <= totalRounds
              const done = i < stepInRound || currentRound > totalRounds
              return (
                <span key={id} aria-current={current ? 'step' : undefined} style={{
                  height: 30, padding: '0 10px', borderRadius: 15, display: 'inline-flex', alignItems: 'center', flex: 'none',
                  ...T.small, fontWeight: 600,
                  background: current ? (you ? C.highlighter : C.chalk) : 'transparent',
                  color: current ? C.ink : done ? chalkA(0.45) : C.chalk,
                  border: current ? 'none' : `1px solid ${chalkA(0.3)}`,
                  opacity: isAway(id) ? AWAY_OPACITY : 1,
                }}>
                  {you ? 'You' : p?.name}{isAway(id) ? ' (away)' : ''}
                </span>
              )
            })}
          </div>
        </div>

        {/* Canvas: as big a square as the space allows */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '12px 16px 0' }}>
          <svg
            ref={svgRef}
            data-fa="canvas"
            viewBox="0 0 400 400"
            role="img"
            aria-label={isMyTurn ? 'Drawing canvas. Draw your stroke here.' : 'The drawing'}
            style={{
              // #21: on your turn the lamp pool slides under the canvas
              height: '100%', maxWidth: '100%', aspectRatio: '1', borderRadius: 14, background: isMyTurn ? lamp.pool : lamp.raised,
              boxShadow: isMyTurn ? POOL_RIM : undefined, transition: 'background-color 400ms var(--pg-ease-inout)',
              cursor: canDraw ? 'crosshair' : 'default', touchAction: 'none',
              outline: isMyTurn ? `2px solid ${C.highlighter}` : 'none', outlineOffset: 2,
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {strokeList.map(s => (
              // #20: another player's new stroke draws itself along its path
              <path key={s.stepIndex} d={s.path || 'M 0 0'} pathLength={1}
                className={!seenStrokes.current?.has(s.stepIndex) && s.playerId !== faMyPlayer?.id ? 'pg-stroke' : undefined} stroke={strokeColor(faGameState, s.playerId, faMyPlayer?.id)} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {currentPath && (
              <path d={currentPath} stroke={C.highlighter} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>
        </div>
        <div style={{ padding: '10px 16px 0', flex: 'none' }}>
          <StrokeLegend gs={faGameState} myId={faMyPlayer?.id} />
        </div>

        <ActionTray safeBottom yourTurn={isMyTurn && timeLeft !== 0}>
          {isMyTurn ? (
            <div className="pg-tray-lift" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <PrimaryButton label="Done, pass it on" onClick={handleSubmit} disabled={!currentPath || timeLeft === 0} tut="fa-done" />
              {!currentPath && <div style={{ ...T.small, color: C.smoke, textAlign: 'center', marginTop: -2 }}>Draw one line on the canvas first.</div>}
            </div>
          ) : (
            <WaitingTray names={currentDrawer ? [currentDrawer.name] : []} label={`Waiting for ${currentDrawer?.name ?? 'the next player'} to draw`} />
          )}
        </ActionTray>
      </Screen>

      {showTurnAlert && isMyTurn && (
        <div role="dialog" aria-modal="true" data-fa="turn-alert" onClick={() => setShowTurnAlert(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(10,8,6,.85)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: 32, textAlign: 'center' }}>
          <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>Your turn: add one stroke</h1>
          <p style={{ ...T.body, color: C.smoke, margin: 0 }}>One line on the drawing, then pass it on.</p>
          <div style={{ width: '100%', maxWidth: 320 }}>
            <PrimaryButton label="Start drawing" onClick={() => setShowTurnAlert(false)} tut="fa-start" />
          </div>
        </div>
      )}
      {showWord && (
        <Sheet title="Your word" onClose={() => setShowWord(false)}>
          <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 8px' }}>
            <WordCard gs={faGameState} isFake={isFakeArtist} width={220} />
          </div>
        </Sheet>
      )}
      {settings}
    </>
  )
}
