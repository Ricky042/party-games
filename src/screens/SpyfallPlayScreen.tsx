import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  callSpyfallVote, castSpyfallVote, resolveSpyfallVoteTimeout, guessSpyfallLocation,
  resolveSpyfallRoundTimeout, nextSpyfallRound, returnToSpyfallLobby, setSpyfallRole, editSpyfallLocations,
  VOTE_WINDOW_MS,
} from '../utils/spyfallLogic'
import { SpyfallGameState } from '../types/spyfall'
import { RoomSettingsSheet } from '../components/shared'
import {
  Screen, TopStrip, IconButton, ActionTray, PrimaryButton, SecondaryButton, WaitingTray, SecretCard, LampPool,
  HUD, Sheet, Field, Token,
} from '../design/components'
import type { HudItem } from '../design/components'
import { C, T, chalkA, inkA } from '../design/tokens'
import { Icon } from '../design/icons'
import type { IconName } from '../design/icons'
import { initialsFor, revealFontSize } from '../design/utils'
import { viewW } from '../design/simulate'

type GameHook = ReturnType<typeof useGame>
type Round = NonNullable<SpyfallGameState['currentRound']>

const list = (names: string[]) => names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
const HudSpace = () => <div style={{ height: 'calc(56px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', flex: 'none' }} />

// ── The secret card ─────────────────────────────────────────────────────────

/** Spyfall's one motif: redaction bars standing in for the location the Mole doesn't get. */
function RedactionBar({ width }: { width: string }) {
  return <div style={{ height: 30, width, borderRadius: 3, background: 'repeating-linear-gradient(97deg,#1F1A15 0 6px,#2d261e 6px 12px)' }} />
}

function MoleFace({ small, animate }: { small?: boolean; animate?: boolean }) {
  // #17: the first time the Mole sees their card, the redaction bars sweep across
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: small ? 10 : 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className={animate ? 'pg-redact' : undefined}><RedactionBar width="80%" /></div>
        <div className={animate ? 'pg-redact' : undefined} style={{ animationDelay: '120ms' }}><RedactionBar width="55%" /></div>
      </div>
      <div style={{ ...T.reveal, fontSize: small ? 26 : 34, lineHeight: 1.1, color: C.ink }}>You’re the Mole</div>
      <div style={{ ...T.body, fontSize: small ? 14 : 16, lineHeight: small ? '20px' : '24px', color: inkA(0.85) }}>Blend in. Guess the location before they find you.</div>
    </div>
  )
}

/** Spyfall locations with their own icon; the rest use the map pin. */
const LOCATION_ICON: Record<string, IconName> = {
  submarine: 'submarine', diner: 'diner', 'ski lodge': 'skiLodge', hospital: 'hospital', circus: 'circus', airplane: 'airplane',
  'circus tent': 'circus', 'passenger plane': 'airplane',
}

/**
 * #17: your location on the card. The first time you see it, the map "unfolds" (the icon's left half,
 * then its right half, swing open) and the name fades in; after that it simply shows.
 */
function LocationFace({ location, detail, small, animate }: { location: string; detail: string; small?: boolean; animate?: boolean }) {
  const icon = LOCATION_ICON[location.trim().toLowerCase()] ?? 'pin'
  const size = small ? 52 : 72
  const half = (side: 'left' | 'right') => (
    <span className={animate ? (side === 'left' ? 'pg-map-left' : 'pg-map-right') : undefined}
      style={{ width: size / 2, height: size, overflow: 'hidden', display: 'block', position: 'relative' }}>
      <span style={{ position: 'absolute', top: 0, left: side === 'left' ? 0 : -size / 2, display: 'flex', color: C.ink }}>
        <Icon name={icon} size={size} strokeWidth={1.4} />
      </span>
    </span>
  )
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: small ? 8 : 12, textAlign: 'center' }}>
      <span aria-hidden style={{ display: 'flex' }}>{half('left')}{half('right')}</span>
      <div className={animate ? 'pg-map-name' : undefined} style={{ ...T.reveal, fontSize: small ? 26 : Math.min(40, revealFontSize(location)), lineHeight: 1.1, color: C.ink }}>{location}</div>
      <div style={{ ...T.body, fontSize: small ? 14 : 15, lineHeight: '20px', color: inkA(0.85) }}>{detail}</div>
    </div>
  )
}

function SpyfallCard({ round, myPlayerId, width, reveal, onFirstSeen }: {
  round: Round; myPlayerId: string; width: number; reveal?: boolean; onFirstSeen?: () => void
}) {
  const isMole = round.spyId === myPlayerId
  const role = round.roleAssignments[myPlayerId]
  // The face plays its moment the first time you look (#17), then stays still
  const [seen, setSeen] = useState(false)
  return (
    <SecretCard
      kind="Your location"
      value={isMole ? undefined : round.location}
      face={isMole
        ? <MoleFace key={seen ? 'seen' : 'unseen'} small={width < 220} animate={seen} />
        : <LocationFace key={seen ? 'seen' : 'unseen'} location={round.location} small={width < 220} animate={seen}
            detail={role ? `You’re the ${role}.` : 'Pick your role at this location below.'} />}
      width={width}
      hint hintNoun={isMole ? 'card' : 'location'}
      deal={reveal} holdRing={reveal}
      hintExtra={reveal ? 'You can look again any time from My card.' : undefined}
      onFirstSeen={() => { setSeen(true); onFirstSeen?.() }}
    />
  )
}

// ── Sheets ───────────────────────────────────────────────────────────────────

function RulesSheet({ onClose }: { onClose: () => void }) {
  const p = { ...T.body, color: C.chalk, margin: 0 }
  return (
    <Sheet title="Rules" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
        <p style={p}>Everyone except the Mole is told the location and a role there. The Mole only knows they’re the Mole.</p>
        <p style={p}>Take turns asking each other questions about the location. Answer so the others can tell you know it, without giving it away to the Mole.</p>
        <p style={p}>Anyone can call a vote. If everyone else agrees on the same player before time runs out, the round ends there. If it’s the Mole, the others win. If not, the Mole wins.</p>
        <p style={p}>The Mole can guess the location at any time. A right guess wins; a wrong one loses. If the clock runs out, the Mole wins.</p>
      </div>
    </Sheet>
  )
}

function GuessLocationSheet({ gs, crossed, onGuess, onClose }: {
  gs: SpyfallGameState; crossed: Set<string>; onGuess: (text: string) => void; onClose: () => void
}) {
  return (
    <Sheet title="Guess the location" onClose={onClose}>
      <p style={{ ...T.small, color: C.smoke, margin: '4px 0 8px' }}>
        One guess. Right and you win; wrong and you lose. Crossed-out places are dimmed but still tappable.
      </p>
      {gs.locations.map(loc => {
        const out = crossed.has(loc.id)
        return (
          <button
            key={loc.id} data-spy={`guess:${loc.text}`}
            type="button"
            className="pg-focus"
            onClick={() => onGuess(loc.text)}
            style={{
              width: '100%', minHeight: 48, display: 'flex', alignItems: 'center', textAlign: 'left', padding: '0 4px',
              background: 'transparent', borderBottom: `1px solid ${chalkA(0.08)}`,
              ...T.body, color: out ? chalkA(0.38) : C.chalk, textDecoration: out ? 'line-through' : 'none',
            }}
          >
            {loc.text}
          </button>
        )
      })}
    </Sheet>
  )
}

function SpyfallHud({ gs, round, myPlayerId, amHost, onLeave, onCloseRoom }: {
  gs: SpyfallGameState; round: Round; myPlayerId: string; amHost: boolean; onLeave: () => void; onCloseRoom: () => void
}) {
  const [open, setOpen] = useState<HudItem | null>(null)
  const close = () => setOpen(null)
  return (
    <>
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 40 }}>
        <div style={{ maxWidth: 480, margin: '0 auto' }}>
          <HUD active={open} items={['myCard', 'rules', 'settings']} onSelect={item => setOpen(open === item ? null : item)} />
        </div>
      </div>
      {open === 'myCard' && (
        <Sheet title="My card" onClose={close}>
          <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 8px' }}>
            <div data-spy="card"><SpyfallCard round={round} myPlayerId={myPlayerId} width={220} /></div>
          </div>
        </Sheet>
      )}
      {open === 'rules' && <RulesSheet onClose={close} />}
      {open === 'settings' && (
        <RoomSettingsSheet amHost={amHost} onLeave={onLeave} onCloseRoom={gs.hostId === myPlayerId ? onCloseRoom : undefined} onClose={close} />
      )}
    </>
  )
}

// ── Secret reveal (build-your-own locations: everyone picks a role first) ────

// A custom (roleless) location's round waits here until every non-Mole has written a role —
// the discussion clock hasn't started yet (currentRound.timerEndsAt is null). The moment the last
// one submits, timerEndsAt is set server-side and the discussion screen takes over.
function RoleSetupScreen({ game, gs, round, isSpy }: { game: GameHook; gs: SpyfallGameState; round: Round; isSpy: boolean }) {
  const { myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [roleInput, setRoleInput] = useState('')
  const [showMenu, setShowMenu] = useState(false)
  const [pendingText, setPendingText] = useState<string | null>(null)
  const [rejectedMsg, setRejectedMsg] = useState<string | null>(null)

  const myRole = round.roleAssignments[myPlayerId]
  const waitingOn = gs.seatOrder.filter(id => id !== round.spyId && !round.roleAssignments[id] && gs.players[id]).map(id => gs.players[id].name)
  const needsRole = !isSpy && !myRole

  useEffect(() => {
    if (!pendingText) return
    if (round.bannedRoles.includes(pendingText.toLowerCase()) && !round.roleAssignments[myPlayerId]) {
      setRejectedMsg(`Someone else also picked “${pendingText}”, so you both need a different role.`)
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
    <Screen fixedHeight>
      <TopStrip phase="Your card" right={<IconButton icon="sliders" label="Settings" onClick={() => setShowMenu(true)} />} />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: '16px 16px 20px' }}>
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
          <LampPool width={Math.min(viewW(), 480) - 24} height={Math.round((needsRole ? 190 : 240) * 1.4 * 1.15)} />
          <SpyfallCard round={round} myPlayerId={myPlayerId} width={needsRole ? 190 : 240} reveal />
        </div>
        {needsRole && (
          <div style={{ width: '100%' }}>
            <Field
              label="Your role at this location" value={roleInput} onChange={setRoleInput} maxLength={30}
              placeholder="Manager, regular customer…" error={rejectedMsg}
              helper={round.bannedRoles.length > 0 ? `Already taken this round: ${list(round.bannedRoles)}.` : 'Nobody else will see it until the round ends.'}
              onKeyDown={e => { if (e.key === 'Enter') handleSetRole() }}
            />
          </div>
        )}
      </div>
      <ActionTray safeBottom>
        {needsRole
          ? <PrimaryButton label="Set my role" onClick={handleSetRole} disabled={!roleInput.trim()} />
          : <WaitingTray names={waitingOn} label={waitingOn.length ? undefined : 'Starting the round…'} />}
      </ActionTray>
      {showMenu && (
        <RoomSettingsSheet amHost={gs.hostId === myPlayerId} onLeave={leaveGame} onCloseRoom={gs.hostId === myPlayerId ? closeRoom : undefined} onClose={() => setShowMenu(false)} />
      )}
    </Screen>
  )
}

// ── Decide: who's the Mole? ──────────────────────────────────────────────────

// A called vote pulls EVERY player into this screen for the full vote window, always — it never
// resolves early. Votes can change until the clock hits 0; then it resolves (ending the round)
// only if everyone bar the accused agrees on one suspect. See castSpyfallVote /
// resolveSpyfallVoteTimeout in spyfallLogic.ts for the actual resolution logic.
function VotePage({ gs, myPlayerId, onVote }: { gs: SpyfallGameState; myPlayerId: string; onVote: (suspectId: string) => void }) {
  const vote = gs.activeVote!
  const [secondsLeft, setSecondsLeft] = useState(Math.max(0, Math.ceil((vote.deadline - Date.now()) / 1000)))
  useEffect(() => {
    const id = setInterval(() => setSecondsLeft(Math.max(0, Math.ceil((vote.deadline - Date.now()) / 1000))), 500)
    return () => clearInterval(id)
  }, [vote.deadline])

  const callerName = gs.players[vote.callerPlayerId]?.name ?? '?'
  const myVote = vote.votes[myPlayerId]
  const votedCount = Object.keys(vote.votes).length
  const tally: Record<string, number> = {}
  for (const suspectId of Object.values(vote.votes)) tally[suspectId] = (tally[suspectId] ?? 0) + 1
  const order = gs.seatOrder.filter(id => gs.players[id])
  const initials = initialsFor(order.map(id => gs.players[id].name))
  const candidates = order.filter(id => id !== myPlayerId)

  return (
    <Screen fixedHeight>
      <TopStrip phase={`Vote, ${votedCount} of ${order.length} voted`} clock={{ secondsLeft, fraction: secondsLeft / (VOTE_WINDOW_MS / 1000) }} />
      <div style={{ padding: '14px 16px 0', flex: 'none' }}>
        <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>Who’s the Mole?</h1>
        <p style={{ ...T.small, color: C.smoke, margin: '4px 0 0' }}>
          {callerName} called the vote. Pick one player. Everyone else has to agree on the same player before time runs out. You can change your pick.
        </p>
      </div>
      <div role="radiogroup" aria-label="Who's the Mole?" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 12px 8px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {candidates.map(id => {
          const p = gs.players[id]
          const count = tally[id] ?? 0
          const selected = myVote === id
          return (
            <button
              key={id} data-spy={`vote:${id}`}
              type="button"
              role="radio"
              aria-checked={selected}
              className="pg-focus"
              onClick={() => onVote(id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '0 12px', borderRadius: 10, textAlign: 'left',
                background: selected ? 'var(--pg-raised)' : 'transparent', border: `1.5px solid ${selected ? chalkA(0.7) : 'transparent'}`,
                touchAction: 'manipulation',
              }}
            >
              <span style={{
                width: 24, height: 24, borderRadius: '50%', flex: 'none', boxSizing: 'border-box',
                border: selected ? 'none' : `2px solid ${chalkA(0.4)}`, background: selected ? C.chalk : 'transparent',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.ink,
              }}>
                {selected && <Icon name="check" size={16} strokeWidth={2.4} />}
              </span>
              <Token name={p.name} initials={initials[order.indexOf(id)]} size={32} showName={false} />
              <span style={{ ...T.label, color: C.chalk, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
              <span style={{ ...T.tally, fontSize: 18, color: C.chalk, minWidth: 14, textAlign: 'right' }} aria-label={`${count} ${count === 1 ? 'vote' : 'votes'}`}>{count}</span>
            </button>
          )
        })}
      </div>
      <ActionTray safeBottom>
        <WaitingTray names={[]} label={myVote ? `You picked ${gs.players[myVote]?.name}. You can change it until time runs out.` : 'Tap the player you think is the Mole.'} />
      </ActionTray>
    </Screen>
  )
}

// ── Result ───────────────────────────────────────────────────────────────────

function RoundResultScreen({ game, gs }: { game: GameHook; gs: SpyfallGameState }) {
  const { spyfallAmHost, updateRoom, myPlayerId } = game
  const result = gs.roundResult!
  const spyName = gs.players[result.spyId]?.name ?? '?'
  const custom = gs.locationMode === 'custom'
  const host = gs.players[gs.hostId]

  let verdict: string
  let detail: string
  switch (result.kind) {
    case 'spyCaught':
      verdict = 'Mole caught'
      detail = `${spyName} was the Mole. Everyone else wins.`
      break
    case 'spyEscapedVote':
      verdict = 'Wrong suspect'
      detail = `Everyone accused ${gs.players[result.accusedId]?.name ?? '?'}, but ${spyName} was the Mole. The Mole wins.`
      break
    case 'spyGuessedRight':
      verdict = 'The Mole found it'
      detail = `${spyName} named the location. The Mole wins.`
      break
    case 'spyGuessedWrong':
      verdict = 'Wrong guess'
      detail = `${spyName} guessed ${result.guess}. Everyone else wins.`
      break
    case 'timeExpired':
      verdict = 'Time’s up'
      detail = `${spyName} was the Mole and was never caught. The Mole wins.`
      break
  }

  const moleLost = result.kind === 'spyCaught' || result.kind === 'spyGuessedWrong'
  const scoreboard = [...gs.seatOrder]
    .filter(id => gs.players[id])
    .sort((a, b) => gs.players[b].score - gs.players[a].score)

  return (
    <Screen fixedHeight>
      <TopStrip phase="Round over" />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 12px' }}>
        <div style={{ position: 'relative', padding: '14px 8px 18px', textAlign: 'center', isolation: 'isolate' }}>
          {/* the result's pool grows in behind the headline */}
          <div aria-hidden className="pg-guess-pool" style={{ position: 'absolute', inset: 0, zIndex: -1, borderRadius: '50%', background: 'var(--pg-pool)', boxShadow: `0 0 0 1px ${chalkA(0.09)}` }} />
          {/* the Mole's pin: pulled up and away when the Mole loses */}
          <span aria-hidden className={moleLost ? 'pg-pin-pull' : undefined} style={{ display: 'inline-flex', color: C.evil }}>
            <Icon name="pin" size={28} strokeWidth={1.8} />
          </span>
          <h1 style={{ ...T.title, color: C.chalk, margin: '4px 0 0' }}>{verdict}</h1>
          <p style={{ ...T.body, color: C.chalk, margin: '6px 0 0' }}>{detail}</p>
        </div>
        <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 12, background: 'var(--pg-raised)' }}>
          <div style={{ ...T.small, color: C.smoke }}>The location was</div>
          <div style={{ ...T.heading, color: C.chalk, marginTop: 2 }}>{result.location}</div>
        </div>
        <div data-spy="scores"><h2 style={{ ...T.label, color: C.smoke, margin: '18px 0 4px' }}>Scores</h2>
        {scoreboard.map(id => {
          const p = gs.players[id]
          return (
            <div key={id} style={{ display: 'flex', alignItems: 'center', minHeight: 36, borderBottom: `1px solid ${chalkA(0.08)}` }}>
              <span style={{ ...T.label, color: id === myPlayerId ? C.highlighter : C.chalk, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {id === myPlayerId ? 'You' : p.name}
              </span>
              <span style={{ ...T.tally, fontSize: 18, color: C.chalk }}>{p.score}</span>
            </div>
          )
        })}</div>
      </div>
      <ActionTray safeBottom>
        {spyfallAmHost ? (
          <>
            <PrimaryButton label="Next round" onClick={() => updateRoom(nextSpyfallRound(gs) as Record<string, unknown>)} />
            {custom && <div style={{ ...T.small, color: C.smoke, textAlign: 'center', marginTop: -4 }}>Uses the same {gs.locations.length} locations.</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              {custom && (
                <SecondaryButton compact label="Edit locations" style={{ flex: 1, width: 'auto', minWidth: 0 }}
                  onClick={() => updateRoom(editSpyfallLocations(gs) as Record<string, unknown>)} />
              )}
              <SecondaryButton compact label="Back to the lobby" style={{ flex: 1, width: 'auto', minWidth: 0 }}
                onClick={() => updateRoom(returnToSpyfallLobby(gs) as Record<string, unknown>)} />
            </div>
          </>
        ) : (
          <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to start the next round` : 'Waiting for the host'} />
        )}
      </ActionTray>
    </Screen>
  )
}

// ── Play: questions ──────────────────────────────────────────────────────────

export function SpyfallPlayScreen({ game }: { game: GameHook }) {
  const { spyfallGameState, spyfallAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [showGuess, setShowGuess] = useState(false)
  const [crossed, setCrossed] = useState<Set<string>>(new Set())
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

  // Crossed-out locations are purely local scratch marks — reset when a new round starts.
  useEffect(() => {
    setCrossed(new Set())
  }, [spyfallGameState?.currentRound?.locationId])

  if (!spyfallGameState || !spyfallGameState.currentRound) return null
  const gs = spyfallGameState
  const round = gs.currentRound!

  if (gs.roundResult) return <RoundResultScreen game={game} gs={gs} />

  async function handleCastVote(suspectId: string) {
    await updateRoom(castSpyfallVote(gs, myPlayerId, suspectId) as Record<string, unknown>)
  }

  // A called vote takes over every player's screen until it resolves or the clock runs out.
  if (gs.activeVote) return <VotePage gs={gs} myPlayerId={myPlayerId} onVote={handleCastVote} />

  const isSpy = round.spyId === myPlayerId

  // Build-your-own locations wait here until every non-Mole has a role — the discussion clock
  // (timerEndsAt) doesn't start until then, so this check doubles as "are we still waiting."
  if (round.timerEndsAt === null) return <RoleSetupScreen game={game} gs={gs} round={round} isSpy={isSpy} />

  async function handleCallVote() {
    await updateRoom(callSpyfallVote(gs, myPlayerId) as Record<string, unknown>)
  }
  async function handleGuess(text: string) {
    setShowGuess(false)
    await updateRoom(guessSpyfallLocation(gs, text) as Record<string, unknown>)
  }
  function toggleCrossed(locationId: string) {
    setCrossed(prev => {
      const next = new Set(prev)
      if (next.has(locationId)) next.delete(locationId)
      else next.add(locationId)
      return next
    })
  }

  const notice: ReactNode = gs.lastVoteOutcome && (
    <div role="status" style={{ margin: '12px 16px 0', padding: '10px 14px', borderRadius: 12, background: 'var(--pg-raised)', flex: 'none' }}>
      <div style={{ ...T.label, color: C.chalk }}>
        {gs.lastVoteOutcome.accusedId
          ? `Most people picked ${gs.players[gs.lastVoteOutcome.accusedId]?.name ?? '?'}, but not everyone agreed.`
          : 'Time ran out before everyone agreed.'}
      </div>
      <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>Keep asking questions.</div>
    </div>
  )

  return (
    <>
      <Screen fixedHeight>
        <TopStrip phase="Questions" clock={timeLeft !== null ? { secondsLeft: timeLeft, fraction: timeLeft / gs.discussionSeconds } : undefined} />
        {/* Your card is in the HUD (My card), so the top goes straight to the prompt. */}
        <div style={{ padding: '12px 16px 0', flex: 'none' }}>
          <div style={{ ...T.lead, color: C.chalk }}>{isSpy ? 'Blend in and work out where you are' : 'Ask anyone a question about the location'}</div>
          <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{isSpy ? 'Guess the location whenever you’re ready. You get one guess.' : 'Then it’s their turn to ask someone.'}</div>
        </div>
        {notice}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '8px 16px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flex: 'none' }}>
            <span style={{ ...T.label, color: C.chalk }}>Locations</span>
            <span style={{ ...T.small, color: C.smoke }}>Tap to cross one out</span>
          </div>
          {/* Rows share whatever height is left (never under 34 px); a very long list scrolls. */}
          <div data-spy="places" style={{ flex: 1, padding: '2px 16px 8px', display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: 'minmax(34px, 1fr)', columnGap: 16 }}>
            {gs.locations.map(loc => {
              const out = crossed.has(loc.id)
              return (
                <button
                  key={loc.id} data-spy={`loc:${loc.text}`}
                  type="button"
                  className="pg-focus"
                  aria-pressed={out}
                  onClick={() => toggleCrossed(loc.id)}
                  style={{
                    height: '100%', display: 'flex', alignItems: 'center', textAlign: 'left', padding: 0, background: 'transparent',
                    borderBottom: `1px solid ${chalkA(0.06)}`, minWidth: 0,
                  }}
                >
                  {/* #18: crossing off draws a chalk strike through the name, then the name dims */}
                  <span key={out ? 'out' : 'in'} className={out ? 'pg-strike-name' : undefined} style={{
                    ...T.label, color: out ? C.smoke : C.chalk, position: 'relative', maxWidth: '100%',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {loc.text}
                    {out && <span aria-hidden className="pg-strike" style={{ position: 'absolute', left: 0, right: 0, top: '52%', height: 2, background: C.chalk, borderRadius: 1 }} />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <ActionTray>
          {isSpy ? (
            <div style={{ display: 'flex', gap: 8 }}>
              <PrimaryButton compact tut="guess" label="Guess the location" onClick={() => setShowGuess(true)} style={{ flex: 1.3, width: 'auto', minWidth: 0 }} />
              <SecondaryButton compact tut="call-vote" label="Call a vote" onClick={handleCallVote} style={{ flex: 1, width: 'auto', minWidth: 0 }} />
            </div>
          ) : (
            <SecondaryButton compact tut="call-vote" label="Call a vote" onClick={handleCallVote} />
          )}
        </ActionTray>
        <HudSpace />
      </Screen>
      <SpyfallHud gs={gs} round={round} myPlayerId={myPlayerId} amHost={spyfallAmHost} onLeave={leaveGame} onCloseRoom={closeRoom} />
      {showGuess && <GuessLocationSheet gs={gs} crossed={crossed} onGuess={handleGuess} onClose={() => setShowGuess(false)} />}
    </>
  )
}
