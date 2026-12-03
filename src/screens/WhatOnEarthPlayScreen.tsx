import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  markWOEGuess, skipWOEConcept, resolveWOETurn, returnToWOELobby,
  markTeamGuess, markInvaderGuess, skipTeamConcept, resolveTeamTurn, markAbductionGuess,
  canInvade, declareInvasion, skipLimitFor, otherTeam, WOE_RECAP_MS,
} from '../utils/woeGameLogic'
import { WOEGameState, WOEMode, WOETeamId, WOE_TRACK_LENGTH, WOE_TEAM_LABELS } from '../types/whatOnEarth'
import { RoomSettingsSheet, ConfirmRoomExit } from '../components/shared'
import { Orbit, TeamFlag } from '../components/woe/Orbit'
import {
  Screen, TopStrip, ActionTray, PrimaryButton, SecondaryButton, DangerButton, WaitingTray, HUD, Sheet,
} from '../design/components'
import type { HudItem } from '../design/components'
import { C, T, chalkA, inkA, POOL_RIM, BONE_EDGE } from '../design/tokens'
import { useIsAway, AWAY_OPACITY } from '../design/roomCodeContext'
import { cardBackBackground } from '../design/cardBacks'
import { Icon } from '../design/icons'
import { useGameTheme } from '../design/theme'

type GameHook = ReturnType<typeof useGame>

const TRANSLATOR_LENGTH = 12   // a 4 × 3 grid
const list = (names: string[]) => names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
const HudSpace = () => <div style={{ height: 'calc(56px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', flex: 'none' }} />

// Weighted by how often each letter actually STARTS an English word (not overall letter
// frequency within text) — those are quite different tables. E is the single most common letter
// in English prose (mostly from appearing inside/at the end of words like "the"), but a rare word
// STARTER, so the old text-frequency table produced a lot of sentence-initial "E" words, which
// reads unnaturally. T/A/S/O/W/C/H are the real heavy hitters for starting a word/sentence. Q/X/Z
// are still dropped entirely — barely any common words start with them, making a card that draws
// one nearly unplayable rather than just "harder."
const WEIGHTED_LETTERS: [string, number][] = [
  ['T', 167], ['A', 116], ['S', 78], ['O', 76], ['W', 67], ['C', 63], ['H', 51], ['B', 47],
  ['M', 44], ['P', 43], ['F', 38], ['D', 36], ['I', 36], ['L', 27], ['G', 26], ['N', 24],
  ['E', 20], ['R', 17], ['Y', 16], ['U', 15], ['V', 10], ['K', 6], ['J', 6],
]
const TOTAL_LETTER_WEIGHT = WEIGHTED_LETTERS.reduce((sum, [, w]) => sum + w, 0)

function randomWeightedLetter(): string {
  let r = Math.random() * TOTAL_LETTER_WEIGHT
  for (const [letter, weight] of WEIGHTED_LETTERS) {
    r -= weight
    if (r <= 0) return letter
  }
  return WEIGHTED_LETTERS[WEIGHTED_LETTERS.length - 1][0]
}

// Independent weighted draws still occasionally clump the same common letter two or three times
// in a row (a run of "T T T" or "A _ A" reads nothing like a sentence), so each draw is retried
// against two guardrails: no letter appears more than MAX_LETTER_REPEATS times on the whole card,
// and it never repeats the immediately preceding tile. The attempt cap is just a safety valve —
// with 23 candidate letters and only 2 already-used slots to avoid, a satisfying draw is found
// almost immediately in practice.
const MAX_LETTER_REPEATS = 2
const MAX_DRAW_ATTEMPTS = 40

// Always exactly 2 or 3 wildcard ("_" = any letter) positions, placed randomly — enough to keep
// the card guessable without making it trivially easy.
function randomTranslatorSequence(): string[] {
  const wildCount = Math.random() < 0.5 ? 2 : 3
  const wildPositions = new Set<number>()
  while (wildPositions.size < wildCount) {
    wildPositions.add(Math.floor(Math.random() * TRANSLATOR_LENGTH))
  }
  const out: string[] = []
  const counts = new Map<string, number>()
  for (let i = 0; i < TRANSLATOR_LENGTH; i++) {
    if (wildPositions.has(i)) {
      out.push('_')
      continue
    }
    const prev = out[i - 1]
    let letter = randomWeightedLetter()
    let attempts = 0
    while (((counts.get(letter) ?? 0) >= MAX_LETTER_REPEATS || letter === prev) && attempts < MAX_DRAW_ATTEMPTS) {
      letter = randomWeightedLetter()
      attempts++
    }
    out.push(letter)
    counts.set(letter, (counts.get(letter) ?? 0) + 1)
  }
  return out
}

// Cached per-player (module-level, never synced to Firebase — purely a private client-side
// aid) so switching between solo-mode POVs doesn't hand a player a fresh random sequence — or
// lose their tapped-used progress — every time their view remounts (e.g. crossing the
// Alien/Human branch). Keyed on `turnKey` (the turn's turnTimerEndsAt) so a fresh card is dealt
// automatically the moment a new turn/round starts, whether or not the previous card was used up.
interface TranslatorState { seq: string[]; used: Set<number>; turnKey: number | null }
const translatorCache = new Map<string, TranslatorState>()

function getTranslatorState(playerId: string, turnKey: number | null): TranslatorState {
  const state = translatorCache.get(playerId)
  if (state && state.turnKey === turnKey) return state
  return dealNewTranslatorCard(playerId, turnKey)
}

function dealNewTranslatorCard(playerId: string, turnKey: number | null): TranslatorState {
  const state: TranslatorState = { seq: randomTranslatorSequence(), used: new Set(), turnKey }
  translatorCache.set(playerId, state)
  return state
}

/**
 * Tap a letter the moment you say a word for it. Once every tile has been used, or a new
 * turn/round begins, a fresh card is dealt automatically. `guesses` is a running count of correct
 * guesses: each time it goes up, the saucer (What On Earth's motif) crosses the card once.
 */
function TranslatorCard({ playerId, turnKey, guesses }: { playerId: string; turnKey: number | null; guesses: number }) {
  const { lamp, cardBack } = useGameTheme()
  const cardRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<TranslatorState>(() => getTranslatorState(playerId, turnKey))
  useEffect(() => { setState(getTranslatorState(playerId, turnKey)) }, [playerId, turnKey])

  const prevGuesses = useRef(guesses)
  const [flight, setFlight] = useState(0)
  useEffect(() => {
    if (guesses > prevGuesses.current) setFlight(f => f + 1)
    prevGuesses.current = guesses
  }, [guesses])

  // Tiles turning back face up (un-used): they play the same flip in reverse for 300 ms
  const [unflipping, setUnflipping] = useState<Set<number>>(() => new Set())
  function toggleTile(i: number) {
    const used = new Set(state.used)
    if (used.has(i)) {
      used.delete(i)
      setUnflipping(s => new Set(s).add(i))
      window.setTimeout(() => setUnflipping(s => { const n = new Set(s); n.delete(i); return n }), 320)
    } else used.add(i)
    if (used.size >= state.seq.length) {
      setState(dealNewTranslatorCard(playerId, turnKey))
      return
    }
    const next: TranslatorState = { seq: state.seq, used, turnKey }
    translatorCache.set(playerId, next)
    setState(next)
  }

  const left = state.seq.length - state.used.size
  return (
    // Stretches to fill the free space; the three rows share it (never under 52 px a tile).
    // A: the Translator Card sits in the lamp pool
    <div ref={cardRef} data-woe="translator" style={{ position: 'relative', overflow: 'hidden', padding: 14, borderRadius: 14, background: lamp.pool, boxShadow: POOL_RIM, flex: '1 0 auto', display: 'flex', flexDirection: 'column' }}>
      {flight > 0 && (
        <span key={flight} className="pg-saucer" aria-hidden style={{ position: 'absolute', top: 6, left: 0, color: lamp.accent, pointerEvents: 'none', '--pg-saucer-run': `${cardRef.current?.offsetWidth ?? 360}px` } as CSSProperties}>
          <Icon name="saucer" size={30} />
        </span>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Icon name="saucer" size={20} color={lamp.accent} />
        <span style={{ ...T.label, color: C.chalk }}>Translator card</span>
        <span style={{ ...T.small, color: C.smoke, marginLeft: 'auto' }}>{left} left</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridAutoRows: 'minmax(52px, 1fr)', gap: 8, flex: 1 }}>
        {state.seq.map((ch, i) => {
          const used = state.used.has(i)
          const back = !used && unflipping.has(i)
          const wild = ch === '_'
          return (
            <button
              key={i}
              type="button"
              className="pg-focus"
              aria-pressed={used}
              aria-label={`${wild ? 'Any letter' : ch}${used ? ', used' : ''}`}
              onClick={() => toggleTile(i)}
              // S16: each letter is a small Bone card; using it turns the card face down to the starburst back (#14)
              style={{
                height: '100%', borderRadius: 10, position: 'relative', padding: 0, border: 0, background: 'transparent',
                touchAction: 'manipulation', perspective: 400,
              }}
            >
              {/* the letter: heavy Recursive (Bodoni's hairlines vanished at this size); a blank is a thick bar */}
              <span key={used ? 'face-away' : back ? 'face-in' : 'face'} className={used ? 'pg-letter-away' : back ? 'pg-letter-in' : undefined} aria-hidden style={{
                position: 'absolute', inset: 0, borderRadius: 10, background: C.bone, color: C.ink,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: `0 2px 0 ${BONE_EDGE}, 0 3px 0 ${inkA(0.35)}`,
                ...T.code, fontSize: 36, lineHeight: 1, letterSpacing: 0,
              }}>
                {wild ? <span style={{ width: 26, height: 5, borderRadius: 3, background: C.ink, marginTop: 20 }} /> : ch}
              </span>
              {(used || back) && (
                <span key={used ? 'back-in' : 'back-away'} className={used ? 'pg-letter-in' : 'pg-letter-away'} aria-hidden style={{
                  position: 'absolute', inset: 0, borderRadius: 10, display: 'block',
                  background: cardBackBackground(cardBack, lamp, 0.5),
                }} />
              )}
            </button>
          )
        })}
      </div>
      <p style={{ ...T.small, color: C.smoke, margin: '10px 0 0' }}>
        Say a word starting with each letter, in order. _ means any word. Tap a letter once you’ve used it.
      </p>
    </div>
  )
}

function conceptOf(gs: WOEGameState): string {
  return (gs.currentConceptSide === 'A' ? gs.currentConcept?.conceptA : gs.currentConcept?.conceptB) ?? ''
}

/** The Earth card, shown as plain text: turns are timed, so there's no hold-to-see step. */
function EarthCard({ gs }: { gs: WOEGameState }) {
  return (
    <div data-woe="earth" style={{ padding: '12px 14px', borderRadius: 14, background: 'var(--pg-raised)' }}>
      <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Earth card</p>
      <p style={{ ...T.heading, color: C.chalk, margin: '2px 0 0' }}>{conceptOf(gs)}</p>
    </div>
  )
}

function Notice({ title, detail }: { title: string; detail?: string }) {
  return (
    <div role="status" style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--pg-raised)' }}>
      <div style={{ ...T.label, color: C.chalk }}>{title}</div>
      {detail && <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{detail}</div>}
    </div>
  )
}

function Prompt({ title, detail }: { title: string; detail?: string }) {
  return (
    <div>
      <div style={{ ...T.lead, color: C.chalk }}>{title}</div>
      {detail && <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{detail}</div>}
    </div>
  )
}

/** Teams: the mini orbit with both scores, top right of the play screen. */
function TeamScores({ gs }: { gs: WOEGameState }) {
  const teams = gs.teams!
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <Orbit gs={gs} size={64} />
      <div>
        {(['A', 'B'] as WOETeamId[]).map(t => (
          <div key={t} style={{ ...T.small, color: t === gs.currentTeamId ? C.chalk : C.smoke, display: 'flex', alignItems: 'center', gap: 5 }}>
            <TeamFlag team={t} size={9} />{WOE_TEAM_LABELS[t]} {teams[t].position}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Sheets and HUD ───────────────────────────────────────────────────────────

function RulesSheet({ mode, onClose }: { mode: WOEMode; onClose: () => void }) {
  const p = { ...T.body, color: C.chalk, margin: 0 }
  const h = { ...T.label, color: C.smoke, margin: '6px 0 0' }
  return (
    <Sheet title="Rules" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 8 }}>
        {mode === 'teams' ? (
          <>
            <p style={p}>Green and Blue take turns. Each turn, one player on the team is the Alien and the rest describe the Earth card to them. Every correct guess moves the team one space round the orbit.</p>
            <p style={p}>Skips per turn depend on your quadrant: 4 in the first, then 3, 2 and 1 in the last.</p>
            <h3 style={h}>Abduction</h3>
            <p style={p}>Land on the other team’s space and both Aliens race to guess the same card, with no timer. The winner moves one space, and the abducted team always gets the next ordinary turn.</p>
            <h3 style={h}>Invasion</h3>
            <p style={p}>Fall far enough behind and your Alien is sent to guess blind against the leading team’s Alien for the rest of their turn. If yours calls it first, the leaders score nothing that round.</p>
          </>
        ) : (
          <>
            <p style={p}>Each turn two players are Aliens and everyone else is a Human, describing the Earth card without saying its words. The Aliens race to guess. Three or more correct guesses give every Human a bonus. Roles rotate every 2.5 minutes.</p>
            <p style={p}>The first player to the target score starts a final round, so everyone gets the same number of turns. Whoever is furthest along at the end wins. A tie goes to a sudden-death tiebreaker turn.</p>
          </>
        )}
      </div>
    </Sheet>
  )
}

function WoeHud({ gs, amHost, onLeave, onCloseRoom }: {
  gs: WOEGameState; amHost: boolean; onLeave: () => void; onCloseRoom: () => void
}) {
  const [open, setOpen] = useState<HudItem | null>(null)
  const close = () => setOpen(null)
  return (
    <>
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 40 }}>
        <div style={{ maxWidth: 480, margin: '0 auto' }}>
          <HUD active={open} items={['rules', 'settings']} onSelect={item => setOpen(open === item ? null : item)} />
        </div>
      </div>
      {open === 'rules' && <RulesSheet mode={gs.mode} onClose={close} />}
      {open === 'settings' && <RoomSettingsSheet amHost={amHost} onLeave={onLeave} onCloseRoom={onCloseRoom} onClose={close} />}
    </>
  )
}

// ── Turn start and recap ─────────────────────────────────────────────────────

// Brief per-turn "who am I this round" screen — shown to every player for WOE_REVEAL_MS at the
// start of every turn (game start + every swap), gated client-side off turnTimerEndsAt.
function TurnReveal({ title, body, note, alien, team }: { title: string; body: string; note: string; alien: boolean; team?: WOETeamId }) {
  const { lamp } = useGameTheme()
  return (
    <Screen fixedHeight>
      <TopStrip phase="Get ready" />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: '16px 24px', textAlign: 'center' }}>
        <span style={{ color: lamp.accent }}>{alien ? <Icon name="saucer" size={64} strokeWidth={1.4} /> : <Icon name="bubble" size={64} strokeWidth={1.4} />}</span>
        {team && <span style={{ ...T.label, color: C.smoke, display: 'inline-flex', alignItems: 'center', gap: 6 }}><TeamFlag team={team} />{WOE_TEAM_LABELS[team]} team</span>}
        <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>{title}</h1>
        <p style={{ ...T.body, color: C.chalk, margin: 0, maxWidth: 320 }}>{body}</p>
        <p style={{ ...T.small, color: C.smoke, margin: 0 }}>{note}</p>
      </div>
      <div style={{ ...T.small, color: C.smoke, textAlign: 'center', padding: '0 16px calc(20px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))' }}>Your turn starts in a moment.</div>
    </Screen>
  )
}

function useCountUp(from: number, to: number, durationMs: number): number {
  const [val, setVal] = useState(from)
  useEffect(() => {
    let raf: number
    const start = performance.now()
    const tick = (t: number) => {
      const pct = Math.min(1, (t - start) / durationMs)
      setVal(Math.round(from + (to - from) * pct))
      if (pct < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [from, to, durationMs])
  return val
}

// Teams-mode-only "what just happened" screen shown right after an ordinary turn ends, before
// the next team's turn reveal: the team's marker moves round the orbit as its total counts up.
function TeamRecap({ gs, recap }: { gs: WOEGameState; recap: NonNullable<WOEGameState['turnRecap']> }) {
  const gained = recap.toPosition - recap.fromPosition
  const animated = useCountUp(recap.fromPosition, recap.toPosition, 1400)
  return (
    <Screen fixedHeight>
      <TopStrip phase="Turn over" />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 16, textAlign: 'center' }}>
        <span style={{ ...T.label, color: C.smoke, display: 'inline-flex', alignItems: 'center', gap: 6 }}><TeamFlag team={recap.teamId} />{WOE_TEAM_LABELS[recap.teamId]} team</span>
        <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>
          {gained > 0 ? `${gained} ${gained === 1 ? 'space' : 'spaces'} forward` : 'No progress that turn'}
        </h1>
        <Orbit gs={gs} size={220} positions={{ [recap.teamId]: animated }}
          center={<><span style={{ ...T.tally, fontSize: 28, lineHeight: '30px', color: C.chalk }}>{Math.min(animated, WOE_TRACK_LENGTH)}</span><span style={{ ...T.small, color: C.smoke }}>of {WOE_TRACK_LENGTH}</span></>} />
      </div>
    </Screen>
  )
}

// ── Main ─────────────────────────────────────────────────────────────────────

/** `turnKey`: the tutorial's (its clock is frozen, so the deadline the card is keyed on would change every tick). */
export function WhatOnEarthPlayScreen({ game, turnKey }: { game: GameHook; turnKey?: number }) {
  const isAway = useIsAway()
  const { woeGameState, woeMyPlayer, woeAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game

  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [clockNow, setClockNow] = useState(() => Date.now())
  const [confirmExit, setConfirmExit] = useState(false)
  const resolvedForRef = useRef<number | null>(null)
  const gsRef = useRef(woeGameState)
  useEffect(() => { gsRef.current = woeGameState })

  useEffect(() => {
    const endsAt = woeGameState?.turnTimerEndsAt ?? null
    if (!endsAt || woeGameState?.phase !== 'playing') { setTimeLeft(null); return }
    const tick = () => {
      const now = Date.now()
      setClockNow(now)
      const left = Math.max(0, Math.ceil((endsAt - now) / 1000))
      setTimeLeft(left)
      if (left === 0 && woeAmHost && resolvedForRef.current !== endsAt) {
        const gs = gsRef.current
        if (!gs || gs.turnTimerEndsAt !== endsAt) return
        resolvedForRef.current = endsAt
        const updates = gs.mode === 'teams' ? resolveTeamTurn(gs) : resolveWOETurn(gs)
        updateRoom(updates as Record<string, unknown>).catch(() => { resolvedForRef.current = null })
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [woeGameState?.turnTimerEndsAt, woeGameState?.phase, woeAmHost])

  // Invasions trigger automatically the instant the trailing team becomes eligible (no player
  // has to tap a button) — the host client re-checks canInvade() on every state change and
  // nominates that team's current Alien the moment it first becomes true. Once activeInvasion is
  // set, canInvade() (and this guard) both go false, so this only ever fires once per turn.
  useEffect(() => {
    const g = woeGameState
    if (!woeAmHost || !g || g.mode !== 'teams' || g.phase !== 'playing') return
    if (g.activeAbduction || g.activeInvasion || !g.currentTeamId) return
    const trailingTeamId = otherTeam(g.currentTeamId)
    if (!canInvade(g, trailingTeamId)) return
    const invaderId = g.teams![trailingTeamId].memberIds[g.teams![trailingTeamId].alienIndex]
    updateRoom(declareInvasion(g, trailingTeamId, invaderId) as Record<string, unknown>)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [woeGameState, woeAmHost])

  if (!woeGameState || !woeMyPlayer) return null
  const gs = woeGameState
  const isTeams = gs.mode === 'teams'
  const host = gs.players[gs.seatOrder.find(id => gs.players[id]?.isHost) ?? '']

  // ── GAME OVER (Result) ───────────────────────────────────────────────────────
  if (gs.phase === 'ended') {
    async function handlePlayAgain() {
      await updateRoom(returnToWOELobby(gs) as Record<string, unknown>)
    }
    const tray = (
      <ActionTray safeBottom>
        {woeAmHost
          ? <PrimaryButton label="Play again" onClick={handlePlayAgain} />
          : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to play again` : 'Waiting for the host'} />}
        <DangerButton compact label={woeAmHost ? 'Close room' : 'Leave room'} onClick={() => setConfirmExit(true)} />
      </ActionTray>
    )
    const exit = confirmExit && (
      <ConfirmRoomExit kind={woeAmHost ? 'close' : 'leave'} onCancel={() => setConfirmExit(false)}
        onConfirm={async () => { setConfirmExit(false); await (woeAmHost ? closeRoom() : leaveGame()) }} />
    )

    if (isTeams) {
      const teams = gs.teams!
      const winner: WOETeamId = teams.A.memberIds.some(id => gs.winnerIds.includes(id)) ? 'A' : 'B'
      return (
        <>
          <Screen fixedHeight>
            <TopStrip phase="Game over" />
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: 12 }}>
              <div style={{ padding: '14px 16px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <TeamFlag team={winner} size={26} />
                  <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>{WOE_TEAM_LABELS[winner]} team wins</h1>
                </div>
                {gs.winReason && <p style={{ ...T.body, color: C.chalk, margin: '6px 0 0' }}>{gs.winReason}</p>}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 14 }}>
                <Orbit gs={gs} size={250} center={<><Icon name="saucer" size={40} color="var(--pg-accent)" /><span style={{ ...T.small, color: C.smoke, marginTop: 4 }}>Orbit complete</span></>} />
              </div>
              <div style={{ padding: '6px 16px 0' }}>
                {(['A', 'B'] as WOETeamId[]).map(t => (
                  <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, borderBottom: `1px solid ${chalkA(0.08)}` }}>
                    <TeamFlag team={t} size={16} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ ...T.label, color: C.chalk }}>{WOE_TEAM_LABELS[t]} team</div>
                      <div style={{ ...T.small, color: C.smoke, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {teams[t].memberIds.map(id => id === myPlayerId ? 'You' : gs.players[id]?.name).join(', ')}
                      </div>
                    </div>
                    <span style={{ ...T.tally, color: C.chalk }}>{teams[t].position}</span>
                    <span style={{ ...T.small, color: C.smoke }}>spaces</span>
                  </div>
                ))}
              </div>
            </div>
            {tray}
          </Screen>
          {exit}
        </>
      )
    }

    const sorted = [...gs.seatOrder].filter(id => gs.players[id]).sort((a, b) => gs.players[b].score - gs.players[a].score)
    const winners = gs.winnerIds.map(id => id === myPlayerId ? 'You' : gs.players[id]?.name).filter(Boolean) as string[]
    return (
      <>
        <Screen fixedHeight>
          <TopStrip phase="Game over" />
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 12px' }}>
            <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>
              {winners.length === 0 ? 'Game over' : `${list(winners)} ${winners.length === 1 && winners[0] !== 'You' ? 'wins' : 'win'}`}
            </h1>
            {gs.winReason && <p style={{ ...T.body, color: C.chalk, margin: '6px 0 0' }}>{gs.winReason}</p>}
            <h2 style={{ ...T.label, color: C.smoke, margin: '18px 0 4px' }}>Final standings</h2>
            {sorted.map((id, i) => (
              <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, borderBottom: `1px solid ${chalkA(0.08)}` }}>
                <span style={{ ...T.tally, fontSize: 16, color: C.smoke, width: 20 }}>{i + 1}</span>
                <span style={{ ...T.label, color: id === myPlayerId ? C.highlighter : C.chalk, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: isAway(id) ? AWAY_OPACITY : 1 }}>
                  {id === myPlayerId ? 'You' : gs.players[id].name}{isAway(id) ? ' (away)' : ''}
                </span>
                <span style={{ ...T.tally, fontSize: 18, color: C.chalk }}>{gs.players[id].score}</span>
              </div>
            ))}
          </div>
          {tray}
        </Screen>
        {exit}
      </>
    )
  }

  const disabled = timeLeft === 0
  const clock = timeLeft !== null ? { secondsLeft: timeLeft, fraction: timeLeft / gs.turnDurationSeconds } : undefined

  // Both the recap (Teams only) and turn-reveal screens are timed purely off the same inflated
  // turnTimerEndsAt — no extra synced "phase" field needed. See WOE_REVEAL_MS/WOE_RECAP_MS.
  const revealWindowEnd = gs.turnTimerEndsAt != null ? gs.turnTimerEndsAt - gs.turnDurationSeconds * 1000 : null
  const recapWindowEnd = isTeams && gs.turnRecap && revealWindowEnd != null ? revealWindowEnd - WOE_RECAP_MS : null
  const showRecap = recapWindowEnd != null && clockNow < recapWindowEnd
  const showReveal = !showRecap && revealWindowEnd != null && clockNow < revealWindowEnd

  if (showRecap && gs.turnRecap) return <TeamRecap gs={gs} recap={gs.turnRecap} />

  // The play-screen frame shared by every in-turn view: strip, body (scrolls), tray, HUD.
  function frame(phase: string, head: ReactNode, body: ReactNode, tray: ReactNode) {
    return (
      <>
        <Screen fixedHeight>
          <TopStrip phase={phase} clock={clock} />
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 16px 12px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {head}
            {body}
          </div>
          {tray && <ActionTray>{tray}</ActionTray>}
          <HudSpace />
        </Screen>
        <WoeHud gs={gs} amHost={woeAmHost} onLeave={leaveGame} onCloseRoom={closeRoom} />
      </>
    )
  }

  // ── TEAMS MODE ───────────────────────────────────────────────────────────────
  if (isTeams) {
    const teams = gs.teams!
    const myTeamId: WOETeamId | null = teams.A.memberIds.includes(myPlayerId) ? 'A' : teams.B.memberIds.includes(myPlayerId) ? 'B' : null
    if (!myTeamId) return null // shouldn't happen once teams are set

    if (showReveal) {
      const currentTeamId = gs.currentTeamId!
      const currentTeam = teams[currentTeamId]
      const isMyTurn = myTeamId === currentTeamId
      const amAlien = isMyTurn && currentTeam.memberIds[currentTeam.alienIndex] === myPlayerId
      if (isMyTurn && amAlien) return <TurnReveal alien team={myTeamId} title="You’re the Alien" body="You won’t see the Earth card. Listen to your team and call out anything that comes to mind." note="Wrong guesses don’t cost anything." />
      if (isMyTurn) return <TurnReveal alien={false} team={myTeamId} title="Your team’s turn" body="Describe the Earth card to your Alien. Say anything except the words on the card." note="Speak freely. Nothing costs you points." />
      return <TurnReveal alien={false} team={currentTeamId} title={`${WOE_TEAM_LABELS[currentTeamId]} team’s turn`} body="Watch this one. If your team falls far enough behind, your Alien is sent to invade and sabotage their turn." note="Invasions start automatically." />
    }

    const finalRound = gs.finalRoundTriggered && !gs.activeAbduction && (
      <Notice title="Final round" detail="One more turn decides it." />
    )

    // ── Abduction / tiebreaker: both teams race the same card, untimed ──────────
    if (gs.activeAbduction) {
      const abduction = gs.activeAbduction
      const myTeam = teams[myTeamId]
      const amAlien = myTeam.memberIds[myTeam.alienIndex] === myPlayerId
      const need = abduction.requiredGuesses
      async function handleAbductionGuess() {
        await updateRoom(markAbductionGuess(gs, myTeamId!) as Record<string, unknown>)
      }
      const myAlienName = gs.players[myTeam.memberIds[myTeam.alienIndex]]?.name ?? 'Your Alien'
      const race = (
        <div style={{ display: 'flex', gap: 10 }}>
          {(['A', 'B'] as WOETeamId[]).map(t => (
            <div key={t} style={{ flex: 1, padding: '10px 12px', borderRadius: 12, background: 'var(--pg-raised)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <TeamFlag team={t} />
              <span style={{ ...T.label, color: C.chalk, flex: 1 }}>{WOE_TEAM_LABELS[t]}</span>
              <span style={{ ...T.tally, fontSize: 18, color: C.chalk }}>{abduction.guessCounts[t] ?? 0} of {need}</span>
            </div>
          ))}
        </div>
      )
      return frame(
        abduction.isTiebreaker ? 'Tiebreaker' : 'Abduction',
        <>
          <Prompt
            title={abduction.isTiebreaker ? 'Tiebreaker abduction' : 'Abduction'}
            detail={`No timer. The first team to ${need} correct ${need === 1 ? 'guess' : 'guesses'} ${abduction.isTiebreaker ? 'wins the game' : 'moves one space'}.`}
          />
          {race}
        </>,
        amAlien
          ? <Prompt title={`You’re ${WOE_TEAM_LABELS[myTeamId]}’s Alien`} detail="Guess the card both teams are racing. Call out anything." />
          : <><EarthCard gs={gs} /><TranslatorCard key={gs.turnTimerEndsAt ?? 0} playerId={myPlayerId} turnKey={gs.turnTimerEndsAt} guesses={abduction.guessCounts[myTeamId] ?? 0} /></>,
        amAlien ? null : <PrimaryButton label={`${myAlienName} got it`} onClick={handleAbductionGuess} />)
    }

    // ── Ordinary turn ─────────────────────────────────────────────────────────────
    const currentTeamId = gs.currentTeamId!
    const currentTeam = teams[currentTeamId]
    const isMyTurn = myTeamId === currentTeamId
    const amAlien = isMyTurn && currentTeam.memberIds[currentTeam.alienIndex] === myPlayerId
    const alienName = gs.players[currentTeam.memberIds[currentTeam.alienIndex]]?.name ?? '?'
    const skipsLeft = skipLimitFor(gs, currentTeamId) - currentTeam.skipsUsedThisTurn
    const invasion = gs.activeInvasion
    const invaderName = invasion ? (gs.players[invasion.invaderPlayerId]?.name ?? '?') : null
    const amInvader = invasion?.invaderPlayerId === myPlayerId

    async function handleMark() { await updateRoom(markTeamGuess(gs) as Record<string, unknown>) }
    async function handleInvaderMark() { await updateRoom(markInvaderGuess(gs) as Record<string, unknown>) }
    async function handleSkip() { await updateRoom(skipTeamConcept(gs) as Record<string, unknown>) }

    const head = (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ ...T.small, color: C.smoke, flex: 1, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <TeamFlag team={myTeamId} />You’re on the {WOE_TEAM_LABELS[myTeamId]} team
        </span>
        <TeamScores gs={gs} />
      </div>
    )
    const phase = `${WOE_TEAM_LABELS[currentTeamId]} team’s turn`

    if (!isMyTurn && amInvader) {
      return frame(phase, head, <>
        {finalRound}
        <Prompt title="You’re invading" detail={`Guess blind. If you call it before ${alienName}, the ${WOE_TEAM_LABELS[currentTeamId]} team scores nothing this round. Wrong guesses don’t cost anything.`} />
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 8 }}><Orbit gs={gs} size={200} /></div>
      </>, null)
    }
    if (!isMyTurn) {
      return frame(phase, head, <>
        {finalRound}
        <Prompt title={`The ${WOE_TEAM_LABELS[currentTeamId]} team is describing`} detail="You can see their Earth card, but there’s nothing to do this turn." />
        <EarthCard gs={gs} />
        {invasion?.invadingTeamId === myTeamId && <Notice title={`${invaderName} is invading`} detail={`They’re racing the ${WOE_TEAM_LABELS[currentTeamId]} team’s Alien to sabotage their score.`} />}
      </>, null)
    }
    if (amAlien) {
      return frame(phase, head, <>
        {finalRound}
        <Prompt title="You’re the Alien" detail="Guess what your team is describing. Wrong guesses don’t cost anything." />
        {invasion && <Notice title={`The ${WOE_TEAM_LABELS[invasion.invadingTeamId]} team has invaded`} detail={`${invaderName} is racing you to the answer.`} />}
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 8 }}><Orbit gs={gs} size={200} /></div>
      </>, null)
    }
    return frame(phase, head, <>
      {finalRound}
      <Prompt title="You’re a Human. Describe it using only these letters." detail={`Tap a letter once you’ve used it. Your Alien is ${alienName}.`} />
      <EarthCard gs={gs} />
      {invasion && <Notice title={`The ${WOE_TEAM_LABELS[invasion.invadingTeamId]} team has invaded`} detail={`${invaderName} is racing ${alienName}.`} />}
      <TranslatorCard key={gs.turnTimerEndsAt ?? 0} playerId={myPlayerId} turnKey={gs.turnTimerEndsAt} guesses={currentTeam.position} />
    </>, <>
      <PrimaryButton label={`${alienName} got it`} onClick={handleMark} disabled={disabled} />
      {invasion && <SecondaryButton compact label={`${invaderName} got it first`} onClick={handleInvaderMark} disabled={disabled} />}
      <SecondaryButton compact label={skipsLeft <= 0 ? 'No skips left this turn' : `Skip this card (${skipsLeft === Infinity ? 'unlimited' : `${skipsLeft} ${skipsLeft === 1 ? 'skip' : 'skips'} left`})`} onClick={handleSkip} disabled={skipsLeft <= 0 || disabled} />
    </>)
  }

  // ── FREE-FOR-ALL MODE ────────────────────────────────────────────────────────
  const aliens = gs.alienIds ?? []
  const isAlien = aliens.includes(myPlayerId)
  const humans = gs.seatOrder.filter(id => gs.players[id] && !aliens.includes(id))
  const guessTotal = aliens.reduce((sum, id) => sum + (gs.alienGuessCounts?.[id] ?? 0), 0)

  if (showReveal) {
    return isAlien
      ? <TurnReveal alien title="You’re an Alien" body="You won’t see the Earth card. Listen to the Humans and call out anything that comes to mind." note="Wrong guesses don’t cost anything." />
      : <TurnReveal alien={false} title="You’re a Human" body="Describe the Earth card for the Aliens. Say anything except the words on the card." note="Speak freely. Nothing costs you points." />
  }

  async function handleMark(alienId: string) { await updateRoom(markWOEGuess(gs, alienId) as Record<string, unknown>) }
  async function handleSkip() { await updateRoom(skipWOEConcept(gs) as Record<string, unknown>) }

  const sorted = [...gs.seatOrder].filter(id => gs.players[id]).sort((a, b) => gs.players[b].score - gs.players[a].score)
  const standings = (
    <div data-woe="standings">
      <h2 style={{ ...T.label, color: C.smoke, margin: '4px 0 4px' }}>Standings (race to {gs.targetScore})</h2>
      {sorted.map(id => {
        const p = gs.players[id]
        const pct = Math.min(100, Math.round((p.score / gs.targetScore) * 100))
        return (
          <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 32 }}>
            <span title={isAway(id) ? 'Away' : undefined} style={{ ...T.small, color: id === myPlayerId ? C.highlighter : C.chalk, width: 84, flex: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: isAway(id) ? AWAY_OPACITY : 1 }}>
              {id === myPlayerId ? 'You' : p.name}{isAway(id) && <span className="pg-sr"> (away)</span>}
            </span>
            <div style={{ flex: 1, height: 6, borderRadius: 3, background: chalkA(0.1) }}>
              <div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: id === myPlayerId ? C.highlighter : chalkA(0.7) }} />
            </div>
            <span style={{ ...T.tally, fontSize: 16, color: C.chalk, width: 24, textAlign: 'right' }}>{p.score}</span>
          </div>
        )
      })}
    </div>
  )
  const tiebreak = gs.isTiebreaker && <Notice title="Tied for the lead" detail="One more turn decides it." />
  const noHumans = humans.length === 0 && <Notice title="No Humans this turn" detail="Everyone’s tied for the lead." />

  if (isAlien) {
    return frame(gs.isTiebreaker ? 'Tiebreaker' : 'Playing', null, <>
      {tiebreak}
      <Prompt title="You’re an Alien" detail="Guess what the Humans are describing. Wrong guesses don’t cost anything." />
      <div style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--pg-raised)' }}>
        <div style={{ ...T.small, color: C.smoke, marginBottom: 4 }}>This turn</div>
        {aliens.map(id => (
          <div key={id} style={{ display: 'flex', alignItems: 'center', minHeight: 32 }}>
            <span style={{ ...T.label, color: id === myPlayerId ? C.highlighter : C.chalk, flex: 1, opacity: isAway(id) ? AWAY_OPACITY : 1 }}>{id === myPlayerId ? 'You' : gs.players[id]?.name}{isAway(id) ? ' (away)' : ''}</span>
            <span style={{ ...T.tally, fontSize: 18, color: C.chalk }}>{gs.alienGuessCounts?.[id] ?? 0}</span>
          </div>
        ))}
      </div>
      {noHumans}
      {standings}
    </>, null)
  }

  return frame(gs.isTiebreaker ? 'Tiebreaker' : 'Playing', null, <>
    {tiebreak}
    <Prompt title="You’re a Human. Describe it using only these letters." detail={`Tap a letter once you’ve used it. The Aliens are ${list(aliens.map(id => gs.players[id]?.name ?? '?'))}.`} />
    <EarthCard gs={gs} />
    <TranslatorCard key={turnKey ?? gs.turnTimerEndsAt ?? 0} playerId={myPlayerId} turnKey={turnKey ?? gs.turnTimerEndsAt} guesses={guessTotal} />
    {noHumans}
    {standings}
  </>, <>
    {/* Two Aliens race each turn, so both "got it" buttons carry equal weight. */}
    <div style={{ display: 'flex', gap: 8 }}>
      {aliens.map(id => (
        <SecondaryButton key={id} tut={`woe-mark:${id}`} label={`${gs.players[id]?.name} got it (${gs.alienGuessCounts?.[id] ?? 0})`}
          onClick={() => handleMark(id)} disabled={disabled} style={{ flex: 1, width: 'auto', minWidth: 0 }} />
      ))}
    </div>
    <SecondaryButton compact tut="woe-skip" label="Skip this card" onClick={handleSkip} disabled={disabled} />
  </>)
}
