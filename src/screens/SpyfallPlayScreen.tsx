import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  callSpyfallVote, castSpyfallVote, resolveSpyfallVoteTimeout, guessSpyfallLocation,
  resolveSpyfallRoundTimeout, nextSpyfallRound, returnToSpyfallLobby, setSpyfallRole,
} from '../utils/spyfallLogic'
import { SpyfallGameState } from '../types/spyfall'
import { BG_SPYFALL, SPYFALL_GOLD } from './SpyfallLobbyScreen'

type GameHook = ReturnType<typeof useGame>

const SPY_RED = '#ef4444'
const LOCATION_TEAL = '#2dd4bf'

function GuessLocationSheet({
  gs, greyedOut, onGuess, onClose,
}: {
  gs: SpyfallGameState; greyedOut: Set<string>; onGuess: (text: string) => void; onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: 'rgba(0,0,0,.68)' }} onClick={onClose}>
      <div
        className="w-full max-w-sm flex flex-col"
        style={{ height: '78dvh', background: '#0d1620', borderRadius: '22px 22px 0 0', borderTop: '3px solid #050a06' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex-shrink-0 pt-2.5 flex justify-center"><div style={{ width: 36, height: 4, background: 'rgba(255,255,255,.18)', borderRadius: 2 }} /></div>
        <div className="flex items-center px-5 pt-3 flex-shrink-0">
          <p style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: SPY_RED, flex: 1 }}>GUESS THE LOCATION</p>
          <button onClick={onClose} className="touch-manipulation flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,255,255,.06)', border: '2px solid #050a06', fontSize: 14, color: '#8878a8' }}>✕</button>
        </div>
        <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.7)', padding: '8px 20px 0' }}>
          One shot — guess right and you win instantly; guess wrong and everyone else wins instead. Locations you've ruled out below are dimmed as a reminder, but still tappable.
        </p>
        <div className="flex-1 overflow-y-auto px-5 pt-3.5 flex flex-col gap-1.5" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 24px)' }}>
          {gs.locations.map(loc => {
            const grey = greyedOut.has(loc.id)
            return (
              <button
                key={loc.id}
                onClick={() => onGuess(loc.text)}
                className="w-full touch-manipulation active:scale-[.98] transition-transform text-left"
                style={{
                  height: 46, padding: '0 14px', borderRadius: 10,
                  background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)',
                  fontFamily: 'Georgia,serif', fontSize: 14, color: '#e8d5b0',
                  opacity: grey ? 0.4 : 1, textDecoration: grey ? 'line-through' : 'none',
                }}
              >
                {loc.text}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// Reference list of every location in the pool — visible to everyone during discussion so
// non-Spies can double-check details, and the Spy can privately tap entries to grey them out
// as a process-of-elimination aid (purely local scratch state, not synced or an actual guess).
function LocationReferenceList({
  locations, greyedOut, onToggle, interactive,
}: {
  locations: SpyfallGameState['locations']; greyedOut: Set<string>; onToggle?: (id: string) => void; interactive: boolean
}) {
  return (
    <div className="w-full max-w-sm rounded-[16px] p-4" style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)' }}>
      <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
        {interactive ? 'All Locations — tap to rule out' : 'All Locations'}
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        {locations.map(loc => {
          const grey = greyedOut.has(loc.id)
          return (
            <button
              key={loc.id}
              onClick={interactive ? () => onToggle?.(loc.id) : undefined}
              disabled={!interactive}
              className={interactive ? 'touch-manipulation active:scale-95 transition-transform text-left' : 'text-left'}
              style={{
                height: 36, padding: '0 10px', borderRadius: 8, display: 'flex', alignItems: 'center',
                background: grey ? 'rgba(255,255,255,.015)' : 'rgba(255,255,255,.04)',
                border: '1px solid rgba(255,255,255,.06)',
                opacity: grey ? 0.4 : 1,
                cursor: interactive ? 'pointer' : 'default',
              }}
            >
              <span style={{
                fontFamily: 'Georgia,serif', fontSize: 12, color: '#e8d5b0',
                textDecoration: grey ? 'line-through' : 'none',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {loc.text}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Static "Your Role" display used once a role is locked in — on the main discussion screen for
// non-Spies (always true there, since that screen only ever renders once every role is set) and
// reused inside RoleSetupScreen for a non-Spy who's already submitted and is waiting on others.
function RoleDisplay({ role }: { role: string }) {
  return (
    <div className="w-full rounded-[12px] p-3 text-center" style={{ background: 'rgba(201,168,76,.08)', border: '1px solid rgba(201,168,76,.3)' }}>
      <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 4 }}>Your Role</p>
      <p style={{ fontFamily: '"Cinzel",serif', fontSize: 15, color: SPYFALL_GOLD }}>{role}</p>
    </div>
  )
}

// A dedicated screen shown while a custom (roleless) location's round is waiting on every
// non-Spy to submit a role — the discussion clock hasn't started yet (currentRound.timerEndsAt
// is null). The Spy just waits; a non-Spy without a role yet gets the input (with the running
// list of banned/taken roles so they don't waste a guess); a non-Spy who's already submitted
// waits alongside the Spy. The moment the last non-Spy submits, timerEndsAt gets set server-side
// and this whole screen is naturally replaced by the normal discussion screen on next render.
function RoleSetupScreen({
  game, gs, round, isSpy,
}: {
  game: GameHook; gs: SpyfallGameState; round: NonNullable<SpyfallGameState['currentRound']>; isSpy: boolean
}) {
  const { myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [roleInput, setRoleInput] = useState('')
  const [showMenu, setShowMenu] = useState(false)
  const [pendingText, setPendingText] = useState<string | null>(null)
  const [rejectedMsg, setRejectedMsg] = useState<string | null>(null)

  const myRole = round.roleAssignments[myPlayerId]
  const nonSpyIds = gs.seatOrder.filter(id => id !== round.spyId)
  const readyCount = nonSpyIds.filter(id => !!round.roleAssignments[id]).length

  useEffect(() => {
    if (!pendingText) return
    if (round.bannedRoles.includes(pendingText.toLowerCase()) && !round.roleAssignments[myPlayerId]) {
      setRejectedMsg(`"${pendingText}" was already taken by someone else — you both need a new role!`)
      setPendingText(null)
    } else if (round.roleAssignments[myPlayerId] === pendingText) {
      setPendingText(null)
      setRejectedMsg(null)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.bannedRoles, round.roleAssignments, pendingText])

  async function handleSetRole() {
    const text = roleInput.trim()
    if (!text) return
    setPendingText(text)
    setRoleInput('')
    await updateRoom(setSpyfallRole(gs, myPlayerId, text) as Record<string, unknown>)
  }

  return (
    <div className="h-dvh overflow-hidden flex flex-col relative" style={{ background: BG_SPYFALL, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="flex items-center flex-shrink-0" style={{ padding: '8px 20px 11px', borderBottom: '2px solid rgba(201,168,76,.15)' }}>
        <span style={{ fontFamily: '"Cinzel",serif', fontSize: 11, color: SPYFALL_GOLD }}>SPYFALL</span>
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(122,109,154,.45)', margin: '0 8px' }}>·</span>
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: '#8878a8', flex: 1 }}>Setting Up Roles</span>
        <button onClick={() => setShowMenu(true)} className="touch-manipulation" style={{ fontSize: 14 }}>⚙️</button>
      </div>
      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
               style={{ background: '#0d1620', border: '1px solid rgba(255,255,255,.08)', borderTop: '3px solid #050a06' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 10, color: '#8878a8', textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
            {gs.hostId === myPlayerId && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-3.5 px-[18px] py-4">
        {isSpy ? (
          <>
            <div className="text-5xl">🕵️</div>
            <p style={{ fontFamily: '"Cinzel",serif', fontSize: 20, color: SPY_RED, letterSpacing: 1, textAlign: 'center' }}>YOU'RE THE SPY</p>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(201,185,220,.8)', textAlign: 'center' }}>
              Waiting for the other players to come up with their roles…
            </p>
          </>
        ) : myRole ? (
          <>
            <div className="w-full max-w-sm"><RoleDisplay role={myRole} /></div>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(201,185,220,.8)', textAlign: 'center' }}>
              Waiting for other players to choose their roles…
            </p>
          </>
        ) : (
          <div className="w-full max-w-sm flex flex-col items-center gap-3">
            <div className="w-full rounded-[16px] p-5 text-center" style={{ background: 'rgba(45,212,191,.08)', border: `2px solid ${LOCATION_TEAL}66` }}>
              <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>The Location Is</p>
              <p style={{ fontFamily: '"Cinzel",serif', fontSize: 22, color: SPYFALL_GOLD }}>{round.location}</p>
            </div>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(201,185,220,.75)', textAlign: 'center' }}>
              This location has no preset roles — come up with one for yourself!
            </p>
            {rejectedMsg && (
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: SPY_RED, textAlign: 'center' }}>{rejectedMsg}</p>
            )}
            <div className="w-full flex gap-2">
              <input
                className="flex-1"
                value={roleInput}
                onChange={e => setRoleInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSetRole()}
                placeholder="e.g. Manager, Regular Customer…"
                maxLength={30}
                autoFocus
                style={{
                  height: 44, borderRadius: 10, padding: '0 12px',
                  background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.1)',
                  color: '#e8d5b0', fontFamily: 'Georgia,serif', fontSize: 14,
                }}
              />
              <button
                onClick={handleSetRole}
                disabled={!roleInput.trim()}
                className="touch-manipulation active:scale-95 transition-transform"
                style={{
                  width: 68, height: 44, borderRadius: 10, flexShrink: 0,
                  background: roleInput.trim() ? 'linear-gradient(145deg,#e2c97e,#c9a84c)' : 'rgba(136,120,168,.2)',
                  color: roleInput.trim() ? '#16101f' : 'rgba(136,120,168,.4)',
                  fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 13,
                }}
              >
                Set
              </button>
            </div>
            {round.bannedRoles.length > 0 && (
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
                Already taken this round: {round.bannedRoles.join(', ')}
              </p>
            )}
          </div>
        )}

        <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>
          {readyCount} / {nonSpyIds.length} players ready
        </p>
      </div>
    </div>
  )
}

// A called vote pulls EVERY player into this mandatory full-screen page (not a dismissible
// sheet — there's no way to back out except waiting out the clock) for up to VOTE_WINDOW_MS
// (30s). It only resolves — ending the round either way — once every single seated player has
// voted and all of them agree on the same one suspect; anything short of that (including a
// clear but non-unanimous majority) just keeps waiting. See castSpyfallVote/
// resolveSpyfallVoteTimeout in spyfallLogic.ts for the actual resolution logic.
function VotePage({
  gs, myPlayerId, onVote,
}: {
  gs: SpyfallGameState; myPlayerId: string; onVote: (suspectId: string) => void
}) {
  const vote = gs.activeVote!
  const [secondsLeft, setSecondsLeft] = useState(Math.max(0, Math.ceil((vote.deadline - Date.now()) / 1000)))
  useEffect(() => {
    const id = setInterval(() => setSecondsLeft(Math.max(0, Math.ceil((vote.deadline - Date.now()) / 1000))), 500)
    return () => clearInterval(id)
  }, [vote.deadline])

  const callerName = gs.players[vote.callerPlayerId]?.name ?? '?'
  const myVote = vote.votes[myPlayerId]
  const votedCount = Object.keys(vote.votes).length
  const locked = votedCount >= gs.seatOrder.length
  const tally: Record<string, number> = {}
  for (const suspectId of Object.values(vote.votes)) tally[suspectId] = (tally[suspectId] ?? 0) + 1
  const candidates = gs.seatOrder.filter(id => gs.players[id] && id !== myPlayerId)

  return (
    <div className="h-dvh overflow-hidden flex flex-col relative" style={{ background: BG_SPYFALL, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 70% 50% at 50% 20%, rgba(239,68,68,.1), transparent 70%)' }} />
      <div className="flex items-center flex-shrink-0" style={{ padding: '8px 20px 11px', borderBottom: '2px solid rgba(201,168,76,.15)', position: 'relative', zIndex: 5 }}>
        <span style={{ fontFamily: '"Cinzel",serif', fontSize: 11, color: SPYFALL_GOLD }}>📢 VOTE</span>
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(122,109,154,.45)', margin: '0 8px' }}>·</span>
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: '#8878a8', flex: 1 }}>{callerName} called a vote</span>
        <span style={{ fontFamily: '"Cinzel",serif', fontSize: 16, color: secondsLeft <= 5 ? SPY_RED : SPYFALL_GOLD }}>{secondsLeft}s</span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto relative z-[1] flex flex-col items-center gap-3 px-[18px] py-4">
        <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(201,185,220,.8)', textAlign: 'center' }}>
          Everyone must agree unanimously on the same suspect before the round ends — a split vote just returns to discussion.
        </p>
        <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>
          {votedCount} / {gs.seatOrder.length} voted
        </p>
        {locked && (
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: SPY_RED, textAlign: 'center' }}>
            🔒 Not unanimous — votes are locked, returning to discussion shortly…
          </p>
        )}
        <div className="w-full max-w-sm flex flex-col gap-1.5">
          {candidates.map(id => {
            const p = gs.players[id]
            const count = tally[id] ?? 0
            const selected = myVote === id
            return (
              <button
                key={id}
                onClick={() => !locked && onVote(id)}
                disabled={locked}
                className="w-full touch-manipulation active:scale-[.98] transition-transform flex items-center gap-2"
                style={{
                  height: 48, padding: '0 14px', borderRadius: 10,
                  background: selected ? 'rgba(201,168,76,.15)' : 'rgba(255,255,255,.04)',
                  border: selected ? '2px solid rgba(201,168,76,.6)' : '1px solid rgba(255,255,255,.08)',
                  opacity: locked && !selected ? 0.5 : 1,
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                <span style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: '#e8d5b0', flex: 1, textAlign: 'left' }}>{p.name}</span>
                {count > 0 && <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: SPYFALL_GOLD }}>{count}</span>}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function RoundResultScreen({ game, gs }: { game: GameHook; gs: SpyfallGameState }) {
  const { spyfallAmHost, updateRoom } = game
  const result = gs.roundResult!
  const spyName = gs.players[result.spyId]?.name ?? '?'
  const spyWon = result.kind === 'spyGuessedRight' || result.kind === 'timeExpired' || result.kind === 'spyEscapedVote'
  const winColor = spyWon ? SPY_RED : LOCATION_TEAL

  let headline: string
  let detail: string
  switch (result.kind) {
    case 'spyCaught':
      headline = 'THE SPY WAS CAUGHT!'
      detail = `${spyName} was the Spy. Everyone else wins!`
      break
    case 'spyEscapedVote': {
      const accusedName = gs.players[result.accusedId]?.name ?? '?'
      headline = 'WRONG ACCUSATION!'
      detail = `Everyone unanimously accused ${accusedName} — not the Spy! ${spyName} wins!`
      break
    }
    case 'spyGuessedRight':
      headline = 'THE SPY GUESSED IT!'
      detail = `${spyName} correctly named the location and wins!`
      break
    case 'spyGuessedWrong':
      headline = 'THE SPY GUESSED WRONG!'
      detail = `${spyName} guessed "${result.guess}" — wrong! Everyone else wins!`
      break
    case 'timeExpired':
      headline = 'TIME\'S UP!'
      detail = `${spyName} was the Spy and was never caught. The Spy wins!`
      break
  }

  const scoreboard = [...gs.seatOrder]
    .filter(id => gs.players[id])
    .sort((a, b) => gs.players[b].score - gs.players[a].score)

  async function handleNext() {
    await updateRoom(nextSpyfallRound(gs) as Record<string, unknown>)
  }
  async function handleBackToLobby() {
    await updateRoom(returnToSpyfallLobby(gs) as Record<string, unknown>)
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_SPYFALL, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(ellipse 90% 65% at 50% 22%, ${winColor}33, transparent 65%)` }} />
      <div className="flex-1 flex flex-col z-10 px-5 gap-3.5 overflow-y-auto items-center justify-center" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}>
        <div className="text-5xl">{spyWon ? '🕵️' : '🎉'}</div>
        <p style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 20, color: winColor, textAlign: 'center', letterSpacing: 1 }}>{headline}</p>
        <p style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(201,185,220,.85)', textAlign: 'center' }}>{detail}</p>
        <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(255,255,255,.03)', border: `2px solid ${winColor}55` }}>
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>The Location Was</p>
          <p style={{ fontFamily: '"Cinzel",serif', fontSize: 18, color: SPYFALL_GOLD }}>{result.location}</p>
        </div>
        <div className="w-full rounded-[14px] p-4" style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)' }}>
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8, textAlign: 'center' }}>Scores</p>
          <div className="flex flex-col gap-1.5">
            {scoreboard.map(id => {
              const p = gs.players[id]
              return (
                <div key={id} className="flex items-center gap-2">
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                  <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: '#e8d5b0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  <span style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: SPYFALL_GOLD }}>{p.score}</span>
                </div>
              )
            })}
          </div>
        </div>
        {spyfallAmHost ? (
          <div className="w-full flex flex-col gap-2.5 mt-1">
            <button
              className="w-full touch-manipulation active:scale-[.97] transition-transform"
              style={{ height: 52, borderRadius: 14, border: 'none', background: 'linear-gradient(145deg,#e2c97e,#c9a84c)', color: '#16101f', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15 }}
              onClick={handleNext}
            >
              🔁 Next Round
            </button>
            <button
              className="w-full touch-manipulation"
              style={{ textAlign: 'center', padding: '10px 0', fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.6)' }}
              onClick={handleBackToLobby}
            >
              Back to Lobby (add more locations)
            </button>
          </div>
        ) : (
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.6)', textAlign: 'center', marginTop: 8 }}>Waiting for host…</p>
        )}
      </div>
    </div>
  )
}

export function SpyfallPlayScreen({ game }: { game: GameHook }) {
  const { spyfallGameState, spyfallAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [showMenu, setShowMenu] = useState(false)
  const [showGuess, setShowGuess] = useState(false)
  const [greyedOut, setGreyedOut] = useState<Set<string>>(new Set())
  const roundResolvedForRef = useRef<number | null>(null)
  const voteResolvedForRef = useRef<number | null>(null)
  const gsRef = useRef(spyfallGameState)
  useEffect(() => { gsRef.current = spyfallGameState })

  // Discussion timer — host resolves a timeout the moment it runs out (Spy wins by default).
  useEffect(() => {
    const endsAt = spyfallGameState?.currentRound?.timerEndsAt ?? null
    if (!endsAt || spyfallGameState?.roundResult) { setTimeLeft(null); return }
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setTimeLeft(left)
      if (left === 0 && spyfallAmHost && roundResolvedForRef.current !== endsAt) {
        const gs = gsRef.current
        if (!gs || gs.currentRound?.timerEndsAt !== endsAt || gs.roundResult) return
        roundResolvedForRef.current = endsAt
        updateRoom(resolveSpyfallRoundTimeout(gs) as Record<string, unknown>).catch(() => { roundResolvedForRef.current = null })
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spyfallGameState?.currentRound?.timerEndsAt, spyfallGameState?.roundResult, spyfallAmHost])

  // Vote deadline — host resolves a no-majority timeout so discussion resumes automatically.
  useEffect(() => {
    const deadline = spyfallGameState?.activeVote?.deadline ?? null
    if (!deadline) return
    const tick = () => {
      if (Date.now() < deadline) return
      if (!spyfallAmHost || voteResolvedForRef.current === deadline) return
      const gs = gsRef.current
      if (!gs || gs.activeVote?.deadline !== deadline) return
      voteResolvedForRef.current = deadline
      updateRoom(resolveSpyfallVoteTimeout(gs) as Record<string, unknown>).catch(() => { voteResolvedForRef.current = null })
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spyfallGameState?.activeVote?.deadline, spyfallAmHost])

  // The Spy's private "ruled out" marks are purely local scratch state — reset the moment a new
  // round starts (a fresh location makes the old marks meaningless anyway).
  useEffect(() => {
    setGreyedOut(new Set())
  }, [spyfallGameState?.currentRound?.locationId])

  if (!spyfallGameState || !spyfallGameState.currentRound) return null
  const gs = spyfallGameState
  const round = gs.currentRound!

  if (gs.roundResult) {
    return <RoundResultScreen game={game} gs={gs} />
  }

  async function handleCastVote(suspectId: string) {
    await updateRoom(castSpyfallVote(gs, myPlayerId, suspectId) as Record<string, unknown>)
  }

  // A called vote takes over every player's screen — mandatory, not dismissible — until it
  // either resolves (unanimous agreement, ending the round) or the 30s clock runs out.
  if (gs.activeVote) {
    return <VotePage gs={gs} myPlayerId={myPlayerId} onVote={handleCastVote} />
  }

  const isSpy = round.spyId === myPlayerId

  // Custom (roleless) locations wait here until every non-Spy has a role — the discussion clock
  // (timerEndsAt) doesn't start until then, so this check doubles as "are we still waiting."
  if (round.timerEndsAt === null) {
    return <RoleSetupScreen game={game} gs={gs} round={round} isSpy={isSpy} />
  }

  const themeColor = isSpy ? SPY_RED : LOCATION_TEAL

  async function handleCallVote() {
    await updateRoom(callSpyfallVote(gs, myPlayerId) as Record<string, unknown>)
  }
  async function handleGuess(text: string) {
    setShowGuess(false)
    await updateRoom(guessSpyfallLocation(gs, text) as Record<string, unknown>)
  }
  function toggleGreyed(locationId: string) {
    setGreyedOut(prev => {
      const next = new Set(prev)
      if (next.has(locationId)) next.delete(locationId)
      else next.add(locationId)
      return next
    })
  }

  return (
    <div className="h-dvh overflow-hidden flex flex-col relative" style={{ background: BG_SPYFALL, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(ellipse 70% 50% at 50% 30%, ${themeColor}18, transparent 70%)` }} />

      {/* Top bar */}
      <div className="flex items-center flex-shrink-0" style={{ padding: '8px 20px 11px', borderBottom: '2px solid rgba(201,168,76,.15)', position: 'relative', zIndex: 5 }}>
        <span style={{ fontFamily: '"Cinzel",serif', fontSize: 11, color: SPYFALL_GOLD }}>SPYFALL</span>
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(122,109,154,.45)', margin: '0 8px' }}>·</span>
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: '#8878a8', flex: 1 }}>In Discussion</span>
        <button onClick={() => setShowMenu(true)} className="touch-manipulation" style={{ fontSize: 14 }}>⚙️</button>
      </div>
      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
               style={{ background: '#0d1620', border: '1px solid rgba(255,255,255,.08)', borderTop: '3px solid #050a06' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 10, color: '#8878a8', textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
            {spyfallAmHost && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto relative z-[1]">
        <div className="flex flex-col items-center justify-center gap-3.5 px-[18px] py-4 w-full" style={{ minHeight: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontFamily: '"Cinzel",serif', fontSize: 'clamp(38px, 13vw, 46px)', lineHeight: 1, color: timeLeft !== null && timeLeft <= 30 ? SPY_RED : SPYFALL_GOLD }}>
              {timeLeft !== null ? `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}` : '—'}
            </p>
            <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 9, letterSpacing: 4, color: '#8878a8', marginTop: 4, textTransform: 'uppercase' }}>time remaining</p>
          </div>

          {isSpy ? (
            <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
              <div className="text-5xl">🕵️</div>
              <div className="w-full rounded-[16px] p-5 text-center" style={{ background: 'rgba(239,68,68,.08)', border: `2px solid ${SPY_RED}66` }}>
                <p style={{ fontFamily: '"Cinzel",serif', fontSize: 20, color: SPY_RED, letterSpacing: 1 }}>YOU'RE THE SPY</p>
                <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(201,185,220,.8)', marginTop: 8 }}>
                  Listen closely, blend in, and try to figure out the location — or bluff your way to the end of the timer.
                </p>
              </div>
              <div className="w-full rounded-[12px] p-3 text-center" style={{ background: 'rgba(239,68,68,.06)', border: '1px solid rgba(239,68,68,.25)' }}>
                <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 4 }}>Your Role</p>
                <p style={{ fontFamily: '"Cinzel",serif', fontSize: 15, color: SPY_RED }}>I am the Spy 🕵️</p>
              </div>
              <button
                onClick={() => setShowGuess(true)}
                className="w-full touch-manipulation active:scale-[.97] transition-transform"
                style={{ height: 52, borderRadius: 14, background: `linear-gradient(145deg, ${SPY_RED}, #b91c1c)`, color: '#fff', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 14 }}
              >
                🎯 Guess The Location
              </button>
            </div>
          ) : (
            <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
              <div className="w-full rounded-[16px] p-5 text-center" style={{ background: 'rgba(45,212,191,.08)', border: `2px solid ${LOCATION_TEAL}66` }}>
                <p style={{ fontFamily: 'Georgia,serif', fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>The Location Is</p>
                <p style={{ fontFamily: '"Cinzel",serif', fontSize: 22, color: SPYFALL_GOLD }}>{round.location}</p>
              </div>
              {round.roleAssignments[myPlayerId] && <RoleDisplay role={round.roleAssignments[myPlayerId]} />}
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.65)', textAlign: 'center' }}>
                Ask each other questions about this place — one player doesn't actually know it.
              </p>
            </div>
          )}

          <LocationReferenceList locations={gs.locations} greyedOut={greyedOut} onToggle={isSpy ? toggleGreyed : undefined} interactive={isSpy} />

          {gs.lastVoteOutcome && (
            <div className="w-full max-w-sm rounded-[14px] p-3 text-center" style={{ background: 'rgba(201,168,76,.1)', border: '1px solid rgba(201,168,76,.35)' }}>
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: SPYFALL_GOLD }}>
                {gs.lastVoteOutcome.accusedId
                  ? `Vote accused ${gs.players[gs.lastVoteOutcome.accusedId]?.name ?? '?'} but wasn't unanimous — discussion continues.`
                  : 'Vote timed out without reaching unanimous agreement — discussion continues.'}
              </p>
            </div>
          )}

          <button
            onClick={handleCallVote}
            className="w-full max-w-sm touch-manipulation active:scale-[.97] transition-transform"
            style={{ height: 48, borderRadius: 12, border: `1.5px solid ${SPYFALL_GOLD}66`, background: 'transparent', color: SPYFALL_GOLD, fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 13 }}
          >
            📢 Call For a Vote
          </button>
        </div>
      </div>

      {showGuess && (
        <GuessLocationSheet gs={gs} greyedOut={greyedOut} onGuess={handleGuess} onClose={() => setShowGuess(false)} />
      )}
    </div>
  )
}
