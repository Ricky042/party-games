import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  advanceTRBRound, returnToTRBLobby, getTRBHostageCounts,
  TRB_ROLE_INFO, TRB_TEAM_COLORS, TRB_ROOM_COLORS, TRB_ROUND_DURATIONS,
} from '../utils/twoRoomsLogic'
import { GoldCTA, SignalTopBar } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

function fmtClock(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function TwoRoomsPlayScreen({ game }: { game: GameHook }) {
  const { trbGameState, trbMyPlayer, trbAmHost, updateRoom, leaveGame, closeRoom } = game

  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const trbGameRef = useRef(trbGameState)
  useEffect(() => { trbGameRef.current = trbGameState })

  const phase           = trbGameState?.phase ?? 'lobby'
  const roundIndex      = trbGameState?.roundIndex ?? -1
  const roundTimerEndsAt = trbGameState?.roundTimerEndsAt ?? null
  const players          = trbGameState?.players ?? {}
  const playerCount      = Object.keys(players).length

  useEffect(() => {
    if (!roundTimerEndsAt) { setTimeLeft(null); return }
    const tick = () => setTimeLeft(Math.max(0, Math.ceil((roundTimerEndsAt - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [roundTimerEndsAt])

  if (!trbGameState || !trbMyPlayer) return null

  const hostageCounts = getTRBHostageCounts(playerCount)
  const role = trbMyPlayer.role
  const roleInfo = role ? TRB_ROLE_INFO[role] : null
  const room = trbMyPlayer.room

  async function handleAdvance() {
    if (!trbGameState) return
    await updateRoom(advanceTRBRound(trbGameState) as Record<string, unknown>)
  }

  async function handlePlayAgain() {
    if (!trbGameState) return
    await updateRoom(returnToTRBLobby(trbGameState) as Record<string, unknown>)
  }

  const timerRunning = roundIndex >= 0 && timeLeft !== null && timeLeft > 0
  const awaitingAdvance = roundIndex === -1 || (roundIndex >= 0 && timeLeft === 0)

  let continueLabel = ''
  if (roundIndex === -1) continueLabel = 'Start Round 1'
  else if (roundIndex < 2) continueLabel = `Start Round ${roundIndex + 2}`
  else continueLabel = "Reveal Winner"

  const topPhaseLabel = phase === 'ended'
    ? "Time's Up!"
    : roundIndex === -1 ? 'Get Ready' : `Round ${roundIndex + 1} of 3`

  return (
    <div className="min-h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="pt-3">
        <SignalTopBar
          game="TWO ROOMS & A BOOM"
          phase={topPhaseLabel}
          right={timerRunning ? fmtClock(timeLeft!) : undefined}
          rightGold={!!timeLeft && timeLeft <= 15}
        />
      </div>

      <div className="flex-1 flex flex-col gap-4 px-[18px] pt-3 pb-4 z-10 overflow-y-auto">

        {/* Room badge */}
        <div className="rounded-[16px] p-4 text-center"
             style={{ background: `${TRB_ROOM_COLORS[room ?? 'A']}18`, border: `1px solid ${TRB_ROOM_COLORS[room ?? 'A']}55` }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Your Room</p>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 32, letterSpacing: 2, color: TRB_ROOM_COLORS[room ?? 'A'], marginTop: 4 }}>
            Room {room ?? '?'}
          </p>
        </div>

        {/* Role card */}
        {roleInfo && (
          <div className="rounded-[16px] p-4"
               style={{ background: 'rgba(255,255,255,.025)', border: `1px solid ${TRB_TEAM_COLORS[roleInfo.team]}55`, borderLeft: `4px solid ${TRB_TEAM_COLORS[roleInfo.team]}` }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Your Role</p>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: TRB_TEAM_COLORS[roleInfo.team], marginTop: 4 }}>
              {roleInfo.label}
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 11, color: '#8878a8', marginTop: 2 }}>{roleInfo.summary}</p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(232,213,176,.9)', marginTop: 10, lineHeight: 1.6 }}>{roleInfo.detail}</p>
          </div>
        )}

        {/* Reference card */}
        <div className="rounded-[16px] p-4"
             style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#c9a84c', marginBottom: 9, letterSpacing: .5 }}>Reference Card</p>
          <div className="flex flex-col gap-1.5">
            {[0, 1, 2].map(i => {
              const isCurrent = i === roundIndex
              return (
                <div key={i} className="flex items-center justify-between" style={{
                  padding: '6px 10px', borderRadius: 8,
                  background: isCurrent ? 'rgba(201,168,76,.1)' : 'transparent',
                  border: isCurrent ? '1px solid rgba(201,168,76,.3)' : '1px solid transparent',
                }}>
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: isCurrent ? '#f0dca0' : 'rgba(201,185,220,.75)' }}>
                    Round {i + 1} · {fmtClock(TRB_ROUND_DURATIONS[i])}
                  </span>
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 12, color: isCurrent ? '#f0dca0' : 'rgba(201,185,220,.75)' }}>
                    {hostageCounts[i]} hostage{hostageCounts[i] > 1 ? 's' : ''}
                  </span>
                </div>
              )
            })}
          </div>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.72)', lineHeight: 1.6, marginTop: 10 }}>
            When time runs out: President + Bomber in the <b style={{ color: '#f87171' }}>same room</b> → Red Team wins.
            In <b style={{ color: '#9fc3ee' }}>different rooms</b> → Blue Team wins.
          </p>
        </div>

        {phase === 'ended' && (
          <div className="rounded-[16px] p-4 text-center"
               style={{ background: 'rgba(201,168,76,.08)', border: '1px solid rgba(201,168,76,.3)' }}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#f0dca0' }}>
              Check now — is the President in the same room as the Bomber?
            </p>
          </div>
        )}
      </div>

      <div className="px-[18px] pb-[10px] pt-3 z-10 flex-shrink-0 flex flex-col gap-3">
        {phase === 'ended' ? (
          trbAmHost ? (
            <>
              <GoldCTA label="Play Again" onClick={handlePlayAgain} />
              <button
                className="touch-manipulation py-1"
                style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}
                onClick={closeRoom}
              >
                ✕ Close Room
              </button>
            </>
          ) : (
            <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>Waiting for host…</p>
          )
        ) : trbAmHost && awaitingAdvance ? (
          <GoldCTA label={continueLabel} onClick={handleAdvance} />
        ) : timerRunning ? (
          <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
            Discuss, negotiate, and decide who your leader is.
          </p>
        ) : (
          <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
            Round over — swap hostages now. Waiting for host to continue…
          </p>
        )}
        {phase !== 'ended' && (
          <button style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.4)', textAlign: 'center' }} className="touch-manipulation py-1" onClick={leaveGame}>
            Leave Game
          </button>
        )}
      </div>
    </div>
  )
}
