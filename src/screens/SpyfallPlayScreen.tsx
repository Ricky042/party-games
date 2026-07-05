import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  callSpyfallVote, castSpyfallVote, resolveSpyfallVoteTimeout, guessSpyfallLocation,
  resolveSpyfallRoundTimeout, nextSpyfallRound, returnToSpyfallLobby, setSpyfallRole,
} from '../utils/spyfallLogic'
import { SpyfallGameState } from '../types/spyfall'
import { SPYFALL, SPYFALL_FONT_DISPLAY, SPYFALL_FONT_BODY, BG_SPYFALL, DeskLampGlow, PaperCard, InkStamp, RedactBar, SpyfallCTA } from '../components/spyfallShared'

type GameHook = ReturnType<typeof useGame>

function TopBar({ label, showMenu, danger }: { label: string; showMenu: () => void; danger?: boolean }) {
  return (
    <div className="flex items-center flex-shrink-0" style={{ padding: '8px 20px 11px', borderBottom: `2px solid ${danger ? 'rgba(156,43,46,.25)' : 'rgba(156,133,88,.2)'}`, position: 'relative', zIndex: 5 }}>
      <span style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 11, color: danger ? SPYFALL.stampRedBright : SPYFALL.cream }}>{danger ? '📢 INTERROGATION' : 'SPYFALL'}</span>
      {!danger && <span style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: 'rgba(156,143,116,.5)', margin: '0 8px' }}>·</span>}
      {!danger && <span style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: SPYFALL.muted, flex: 1 }}>{label}</span>}
      <button onClick={showMenu} className="touch-manipulation" style={{ fontSize: 14, marginLeft: danger ? 'auto' : 0 }}>⚙️</button>
    </div>
  )
}

function OptionsMenu({ onClose, onLeave, onCloseRoom, isHost }: { onClose: () => void; onLeave: () => void; onCloseRoom?: () => void; isHost: boolean }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" onClick={onClose}>
      <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
           style={{ background: '#150f08', border: '1px solid rgba(156,133,88,.2)', borderTop: `3px solid ${SPYFALL.stampRed}` }}
           onClick={e => e.stopPropagation()}>
        <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 10, color: SPYFALL.muted, textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
        <button className="btn-secondary py-3 text-sm" onClick={() => { onClose(); onLeave() }}>← Leave Game</button>
        {isHost && onCloseRoom && <button className="btn-danger py-3 text-sm" onClick={() => { onClose(); onCloseRoom() }}>✕ Close Room for Everyone</button>}
        <button className="text-muted text-sm py-2" onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}

function GuessLocationSheet({
  gs, greyedOut, onGuess, onClose,
}: {
  gs: SpyfallGameState; greyedOut: Set<string>; onGuess: (text: string) => void; onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: 'rgba(0,0,0,.7)' }} onClick={onClose}>
      <div
        className="w-full max-w-sm flex flex-col"
        style={{ height: '78dvh', background: '#0d0a06', borderRadius: '20px 20px 0 0', borderTop: `3px solid ${SPYFALL.stampRed}`, boxShadow: '0 -14px 40px rgba(0,0,0,.5)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex-shrink-0 pt-2.5 flex justify-center"><div style={{ width: 36, height: 4, background: 'rgba(232,217,176,.2)', borderRadius: 2 }} /></div>
        <div className="flex items-center px-5 pt-2.5 flex-shrink-0">
          <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 13, color: SPYFALL.stampRedBright, flex: 1 }}>GUESS THE LOCATION</p>
          <button onClick={onClose} className="touch-manipulation" style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 13, color: SPYFALL.muted }}>✕</button>
        </div>
        <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 10.5, color: 'rgba(156,143,116,.8)', padding: '2px 20px 8px' }}>
          One shot — right and the case closes in your favor. Ruled-out locations stay dimmed as a reminder, but are still tappable.
        </p>
        <div className="flex-1 overflow-y-auto px-5 pt-2 flex flex-col gap-1.5" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 24px)' }}>
          {gs.locations.map(loc => {
            const grey = greyedOut.has(loc.id)
            return (
              <button
                key={loc.id}
                onClick={() => onGuess(loc.text)}
                className="w-full touch-manipulation active:scale-[.98] transition-transform text-left"
                style={{
                  height: 40, padding: '0 12px', borderRadius: 3,
                  background: SPYFALL.paper,
                  fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 13, color: SPYFALL.ink,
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
// non-Moles can double-check details, and the Mole can privately tap entries to grey them out
// as a process-of-elimination aid (purely local scratch state, not synced or an actual guess).
function LocationReferenceList({
  locations, greyedOut, onToggle, interactive,
}: {
  locations: SpyfallGameState['locations']; greyedOut: Set<string>; onToggle?: (id: string) => void; interactive: boolean
}) {
  return (
    <div className="w-full max-w-sm rounded" style={{ padding: 12, background: 'rgba(230,220,192,.05)', border: '1px solid rgba(156,133,88,.25)' }}>
      <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: SPYFALL.muted, textTransform: 'uppercase', marginBottom: 8 }}>
        {interactive ? 'Full Manifest — tap to rule out' : 'Full Manifest'}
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
                height: 28, padding: '0 8px', borderRadius: 3, display: 'flex', alignItems: 'center',
                background: grey ? 'rgba(230,220,192,.04)' : 'rgba(230,220,192,.08)',
                opacity: grey ? 0.45 : 1,
                cursor: interactive ? 'pointer' : 'default',
              }}
            >
              <span style={{
                fontFamily: SPYFALL_FONT_BODY, fontSize: 11, color: SPYFALL.cream,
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

// Static "Your Cover" display used once a role is locked in — on the main discussion screen for
// non-Moles (always true there, since that screen only ever renders once every role is set) and
// reused inside RoleSetupScreen for a non-Mole who's already submitted and is waiting on others.
function RoleDisplay({ role }: { role: string }) {
  return (
    <div className="w-full text-center" style={{ borderRadius: 4, padding: 11, background: 'rgba(51,80,107,.1)', border: `1px solid ${SPYFALL.inkBlue}66` }}>
      <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: SPYFALL.muted, textTransform: 'uppercase', marginBottom: 4 }}>Your Cover</p>
      <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 15, color: SPYFALL.cream }}>{role}</p>
    </div>
  )
}

// A dedicated screen shown while a custom (roleless) location's round is waiting on every
// non-Mole to submit a role — the discussion clock hasn't started yet (currentRound.timerEndsAt
// is null). The Mole just waits; a non-Mole without a role yet gets the input (with the running
// list of banned/taken roles so they don't waste a guess); a non-Mole who's already submitted
// waits alongside the Mole. The moment the last non-Mole submits, timerEndsAt gets set server-side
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
      <DeskLampGlow tint={isSpy ? 'rgba(156,43,46,.14)' : undefined} />
      <TopBar label="Filing Cover Stories" showMenu={() => setShowMenu(true)} />
      {showMenu && <OptionsMenu onClose={() => setShowMenu(false)} onLeave={leaveGame} onCloseRoom={gs.hostId === myPlayerId ? closeRoom : undefined} isHost={gs.hostId === myPlayerId} />}

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-3.5 px-[18px] py-4" style={{ position: 'relative', zIndex: 5 }}>
        {isSpy ? (
          <>
            <div style={{ position: 'relative', width: 230 }}>
              <PaperCard style={{ padding: '26px 18px', textAlign: 'center' }}>
                <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: '#5a4f3c', textTransform: 'uppercase', marginBottom: 10 }}>Location Briefing</p>
                <RedactBar />
                <RedactBar width="70%" style={{ margin: '8px auto 0' }} />
              </PaperCard>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <InkStamp label="CLASSIFIED" rotate={-10} />
              </div>
            </div>
            <div className="text-center">
              <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 22, color: SPYFALL.stampRed, letterSpacing: 1 }}>YOU ARE THE MOLE</p>
              <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12.5, color: 'rgba(156,143,116,.9)', marginTop: 8, lineHeight: 1.55, maxWidth: 250 }}>
                No file for you. Listen close, blend in, and wait for the others to write their cover stories.
              </p>
            </div>
          </>
        ) : myRole ? (
          <>
            <div className="w-full max-w-sm"><RoleDisplay role={myRole} /></div>
            <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 13, color: 'rgba(156,143,116,.85)', textAlign: 'center' }}>
              Waiting for other witnesses to choose their roles…
            </p>
          </>
        ) : (
          <div className="w-full flex flex-col items-center gap-3" style={{ maxWidth: 250 }}>
            <PaperCard style={{ padding: '20px 18px', textAlign: 'center', width: '100%' }}>
              <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: '#5a4f3c', textTransform: 'uppercase', marginBottom: 8 }}>Location Briefing</p>
              <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 21, color: SPYFALL.inkBlue }}>{round.location}</p>
            </PaperCard>
            <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: 'rgba(156,143,116,.9)', textAlign: 'center' }}>
              No preset cover for this one — write your own alibi below.
            </p>
            {rejectedMsg && (
              <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: SPYFALL.stampRedBright, textAlign: 'center' }}>{rejectedMsg}</p>
            )}
            <div className="w-full flex gap-2">
              <input
                className="spyfall-paper-grain flex-1"
                value={roleInput}
                onChange={e => setRoleInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSetRole()}
                placeholder="e.g. Manager, Regular Customer…"
                maxLength={30}
                autoFocus
                style={{
                  height: 42, borderRadius: 3, padding: '0 12px',
                  background: SPYFALL.paper, border: 'none',
                  color: SPYFALL.ink, fontFamily: SPYFALL_FONT_BODY, fontSize: 13,
                }}
              />
              <button
                onClick={handleSetRole}
                disabled={!roleInput.trim()}
                className="touch-manipulation active:scale-95 transition-transform"
                style={{
                  width: 60, height: 42, borderRadius: 3, flexShrink: 0,
                  background: roleInput.trim() ? `linear-gradient(145deg, ${SPYFALL.stampRedLight}, ${SPYFALL.stampRedDeep})` : 'rgba(156,143,116,.15)',
                  color: roleInput.trim() ? '#f2e6d0' : 'rgba(156,143,116,.4)',
                  fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 11,
                }}
              >
                SET
              </button>
            </div>
            {round.bannedRoles.length > 0 && (
              <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 10.5, color: 'rgba(156,143,116,.7)', textAlign: 'center' }}>
                Already taken this round: {round.bannedRoles.join(', ')}
              </p>
            )}
          </div>
        )}

        <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: SPYFALL.muted, textTransform: 'uppercase', marginTop: 6 }}>
          {readyCount} / {nonSpyIds.length} witnesses ready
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
      <DeskLampGlow tint="rgba(156,43,46,.22)" swing />
      <div className="flex items-center flex-shrink-0" style={{ padding: '8px 20px 11px', position: 'relative', zIndex: 5 }}>
        <span style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 12, color: SPYFALL.stampRedBright }}>📢 INTERROGATION</span>
        <span style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: SPYFALL.muted, flex: 1, textAlign: 'right' }}>{secondsLeft}s</span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto relative z-[1] flex flex-col items-center gap-3 px-[18px] py-2">
        <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 11.5, color: 'rgba(156,143,116,.9)', textAlign: 'center' }}>
          {callerName} called an interrogation. Everyone else must unanimously agree on one suspect (they don't need to vote themselves) — a split vote just returns to discussion.
        </p>
        <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: SPYFALL.muted, textTransform: 'uppercase' }}>
          {votedCount} / {gs.seatOrder.length} have testified
        </p>
        {locked && (
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: SPYFALL.stampRedBright, textAlign: 'center' }}>
            🔒 Not unanimous — testimony locked, returning to discussion shortly…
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
                className="w-full touch-manipulation active:scale-[.98] transition-transform flex items-center gap-2.5"
                style={{
                  height: 52, padding: '0 12px', borderRadius: 3,
                  background: SPYFALL.paper,
                  border: selected ? `2px solid ${SPYFALL.stampRed}` : 'none',
                  opacity: locked && !selected ? 0.5 : 1,
                }}
              >
                <RedactBar width={30} height={30} style={{ flexShrink: 0 }} />
                <span style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 13.5, color: SPYFALL.ink, flex: 1, textAlign: 'left' }}>{p.name}</span>
                {count > 0 && <span style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 13, color: SPYFALL.stampRed }}>{count}</span>}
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
  const winColor = spyWon ? SPYFALL.stampRed : SPYFALL.inkBlue

  let verdict: string
  let detail: string
  switch (result.kind) {
    case 'spyCaught':
      verdict = 'MOLE CAUGHT'
      detail = `${spyName} was the Mole. Case closed in the witnesses' favor.`
      break
    case 'spyEscapedVote': {
      const accusedName = gs.players[result.accusedId]?.name ?? '?'
      verdict = 'WRONG SUSPECT'
      detail = `Everyone unanimously accused ${accusedName} — not the Mole! ${spyName} wins the case!`
      break
    }
    case 'spyGuessedRight':
      verdict = 'CASE CRACKED'
      detail = `${spyName} correctly named the location and wins!`
      break
    case 'spyGuessedWrong':
      verdict = 'MOLE EXPOSED'
      detail = `${spyName} guessed "${result.guess}" — wrong! Everyone else wins!`
      break
    case 'timeExpired':
      verdict = 'CASE COLD'
      detail = `${spyName} was the Mole and was never caught. The Mole wins!`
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
      <DeskLampGlow tint={`${winColor}33`} />
      <div className="flex-1 flex flex-col z-10 px-5 gap-3.5 overflow-y-auto items-center justify-center" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}>
        <InkStamp label={verdict} color={winColor} rotate={-6} fontSize={22} />
        <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12.5, color: 'rgba(156,143,116,.9)', textAlign: 'center' }}>{detail}</p>
        <PaperCard style={{ width: '100%', padding: 14, textAlign: 'center' }}>
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: '#5a4f3c', textTransform: 'uppercase', marginBottom: 6 }}>The Location Was</p>
          <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 18, color: SPYFALL.inkBlue }}>{result.location}</p>
        </PaperCard>
        <div className="w-full" style={{ borderRadius: 4, padding: 14, background: 'rgba(230,220,192,.05)', border: '1px solid rgba(156,133,88,.25)' }}>
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: SPYFALL.muted, textTransform: 'uppercase', marginBottom: 8, textAlign: 'center' }}>Case Tally</p>
          <div className="flex flex-col gap-1.5">
            {scoreboard.map(id => {
              const p = gs.players[id]
              return (
                <div key={id} className="flex items-center gap-2">
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                  <span style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 13, color: SPYFALL.cream, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  <span style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 13, color: SPYFALL.cream }}>{p.score}</span>
                </div>
              )
            })}
          </div>
        </div>
        {spyfallAmHost ? (
          <div className="w-full flex flex-col gap-2.5 mt-1">
            <SpyfallCTA label="🔁 REOPEN THE CASE" onClick={handleNext} fontSize={14} />
            <button
              className="w-full touch-manipulation"
              style={{ textAlign: 'center', padding: '10px 0', fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: 'rgba(156,143,116,.6)' }}
              onClick={handleBackToLobby}
            >
              Back to the file room (add more locations)
            </button>
          </div>
        ) : (
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: 'rgba(156,143,116,.6)', textAlign: 'center', marginTop: 8 }}>Waiting for host…</p>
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

  // Discussion timer — host resolves a timeout the moment it runs out (Mole wins by default).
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

  // The Mole's private "ruled out" marks are purely local scratch state — reset the moment a new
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

  // Custom (roleless) locations wait here until every non-Mole has a role — the discussion clock
  // (timerEndsAt) doesn't start until then, so this check doubles as "are we still waiting."
  if (round.timerEndsAt === null) {
    return <RoleSetupScreen game={game} gs={gs} round={round} isSpy={isSpy} />
  }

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
      <DeskLampGlow tint={isSpy ? 'rgba(156,43,46,.18)' : 'rgba(51,80,107,.16)'} />
      <TopBar label="Interrogation Underway" showMenu={() => setShowMenu(true)} />
      {showMenu && <OptionsMenu onClose={() => setShowMenu(false)} onLeave={leaveGame} onCloseRoom={spyfallAmHost ? closeRoom : undefined} isHost={spyfallAmHost} />}

      <div className="flex-1 min-h-0 overflow-y-auto relative z-[1]">
        <div className="flex flex-col items-center gap-3.5 px-[18px] py-4 w-full" style={{ minHeight: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 'clamp(38px, 13vw, 44px)', lineHeight: 1, color: timeLeft !== null && timeLeft <= 30 ? SPYFALL.stampRedBright : SPYFALL.cream }}>
              {timeLeft !== null ? `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}` : '—'}
            </p>
            <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: SPYFALL.muted, marginTop: 4, textTransform: 'uppercase' }}>time on the clock</p>
          </div>

          {isSpy ? (
            <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
              <PaperCard style={{ width: '100%', padding: 16, textAlign: 'center' }}>
                <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 20, color: SPYFALL.stampRed, letterSpacing: 1 }}>YOU ARE THE MOLE</p>
                <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: '#5a4f3c', marginTop: 8, lineHeight: 1.5 }}>
                  Listen closely, blend in, and try to figure out the location — or bluff your way to the end of the clock.
                </p>
              </PaperCard>
              <button
                onClick={() => setShowGuess(true)}
                className="w-full touch-manipulation active:scale-[.97] transition-transform"
                style={{ height: 48, borderRadius: 3, border: `1.5px dashed rgba(156,43,46,.55)`, background: 'transparent', color: SPYFALL.stampRedBright, fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 13 }}
              >
                🎯 Guess The Location
              </button>
            </div>
          ) : (
            <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
              <PaperCard style={{ width: '100%', padding: 16, textAlign: 'center' }}>
                <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: '#5a4f3c', textTransform: 'uppercase', marginBottom: 6 }}>Location Briefing</p>
                <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 21, color: SPYFALL.inkBlue }}>{round.location}</p>
              </PaperCard>
              {round.roleAssignments[myPlayerId] && <RoleDisplay role={round.roleAssignments[myPlayerId]} />}
            </div>
          )}

          <LocationReferenceList locations={gs.locations} greyedOut={greyedOut} onToggle={isSpy ? toggleGreyed : undefined} interactive={isSpy} />

          {gs.lastVoteOutcome && (
            <PaperCard style={{ width: '100%', maxWidth: 384, padding: 12, textAlign: 'center' }}>
              <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: SPYFALL.ink }}>
                {gs.lastVoteOutcome.accusedId
                  ? `Interrogation named ${gs.players[gs.lastVoteOutcome.accusedId]?.name ?? '?'} but wasn't unanimous — discussion continues.`
                  : 'Interrogation timed out without reaching unanimous agreement — discussion continues.'}
              </p>
            </PaperCard>
          )}

          <button
            onClick={handleCallVote}
            className="w-full max-w-sm touch-manipulation active:scale-[.97] transition-transform"
            style={{ height: 46, borderRadius: 3, border: `1.5px dashed rgba(156,43,46,.55)`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: SPYFALL.stampRedBright, fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 13 }}
          >
            📢 CALL AN INTERROGATION
          </button>
        </div>
      </div>

      {showGuess && (
        <GuessLocationSheet gs={gs} greyedOut={greyedOut} onGuess={handleGuess} onClose={() => setShowGuess(false)} />
      )}
    </div>
  )
}
