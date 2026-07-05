import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  markWOEGuess, skipWOEConcept, resolveWOETurn, returnToWOELobby,
  markTeamGuess, markInvaderGuess, skipTeamConcept, resolveTeamTurn, markAbductionGuess,
  canInvade, declareInvasion, skipLimitFor, otherTeam, WOE_RECAP_MS,
} from '../utils/woeGameLogic'
import { WOEGameState, WOEMode, WOETeamId, WOE_TRACK_LENGTH, WOE_TEAM_LABELS } from '../types/whatOnEarth'
import { WOE, WOE_FONT_DISPLAY, WOE_FONT_BODY, WOE_TEAM_UI_COLORS, ComicBadge, FlyingSaucer, WoeCTA, OrbitTracker, CompactOrbitTracker } from '../components/woeShared'

type GameHook = ReturnType<typeof useGame>

const TRANSLATOR_LENGTH = 10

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

// Tap a letter the moment you say a word for it. Once every tile on the card has been used, or
// a new turn/round begins, a fresh card is dealt automatically — no manual "new card" action.
function TranslatorCard({ playerId, turnKey }: { playerId: string; turnKey: number | null }) {
  const [state, setState] = useState<TranslatorState>(() => getTranslatorState(playerId, turnKey))
  useEffect(() => { setState(getTranslatorState(playerId, turnKey)) }, [playerId, turnKey])

  function toggleTile(i: number) {
    const used = new Set(state.used)
    if (used.has(i)) used.delete(i)
    else used.add(i)
    if (used.size >= state.seq.length) {
      setState(dealNewTranslatorCard(playerId, turnKey))
      return
    }
    const next: TranslatorState = { seq: state.seq, used, turnKey }
    translatorCache.set(playerId, next)
    setState(next)
  }

  return (
    <div className="rounded-[16px] p-4 flex flex-col items-center gap-3 w-full" style={{ background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.18)' }}>
      <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Your Translator Card</p>
      <div className="grid grid-cols-5 gap-2 w-full" style={{ maxWidth: 280 }}>
        {state.seq.map((ch, i) => {
          const used = state.used.has(i)
          return (
            <button
              key={i}
              onClick={() => toggleTile(i)}
              className="woe-comicb flex items-center justify-center aspect-[4/5] touch-manipulation active:scale-95 transition-transform"
              style={{
                borderRadius: 7,
                background: used ? 'rgba(140,255,62,.1)' : '#0e1e0c',
                fontFamily: WOE_FONT_DISPLAY, fontSize: 22,
                color: used ? 'rgba(140,255,62,.35)' : WOE.green,
                textDecoration: used ? 'line-through' : 'none',
              }}
            >
              {ch}
            </button>
          )
        })}
      </div>
      <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(136,120,168,.7)', textAlign: 'center' }}>
        Say a word starting with each letter, in order (_ = any word) — tap it once you've used it. A new card deals automatically once they're all used, or when a new round starts.
      </p>
    </div>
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

// Brief per-turn "who am I this round" card — shown to every player for WOE_REVEAL_MS at the
// start of every turn (game start + every swap), gated client-side off turnTimerEndsAt. Design
// lifted directly from the handoff's "Turn Start Reveal" frames (sticker-badge corner tag,
// comic-halftone panel, outline-text headline, colored info pill) — see design_handoff_party_games/
// What On Earth Design.dc.html, Frames 3 & 4. Timed instead of Ready-gated (no new synced state).
function RoleRevealCard({ cornerBadge, headline, headlineColor, body, pill, pillColor, isAlien }: {
  cornerBadge: string; headline: string; headlineColor: string; body: string
  pill: string; pillColor: string; isAlien: boolean
}) {
  const cornerColor = isAlien ? WOE.green : WOE.magenta
  return (
    <div className="h-dvh overflow-hidden flex flex-col relative" style={{ background: isAlien ? WOE.bgAlien : WOE.bgBase, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="woe-halftone absolute inset-0 pointer-events-none" style={{ opacity: .35 }} />
      {isAlien && <div className="woe-beam-pulse absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 60% 45% at 50% 10%, rgba(140,255,62,.09), transparent 70%)' }} />}
      <div className="flex items-center flex-shrink-0" style={{ padding: '8px 20px 11px', borderBottom: '2px solid rgba(140,255,62,.15)', position: 'relative', zIndex: 5 }}>
        <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 11, color: WOE.green }}>EARTH</span>
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(122,109,154,.45)', margin: '0 8px' }}>·</span>
        <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 13, color: '#8878a8', flex: 1 }}>Get Ready</span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center px-6 gap-4 relative z-[1]">
        <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 4, color: 'rgba(136,120,168,.6)', textTransform: 'uppercase', textAlign: 'center' }}>Your Assignment This Turn</p>
        <div className="woe-comicb woe-halftone w-full max-w-sm relative" style={{ borderRadius: 18, background: isAlien ? '#160a20' : '#0e1e0c', padding: '34px 24px' }}>
          <div className="woe-comicb absolute" style={{ top: -14, right: 14, padding: '6px 12px', borderRadius: 20, background: cornerColor, transform: 'rotate(8deg)' }}>
            <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 10, color: '#0c0212' }}>{cornerBadge}</span>
          </div>
          <div className="flex flex-col items-center gap-3.5">
            {isAlien ? <FlyingSaucer domeColor={WOE.magenta} domeColorDeep={WOE.magentaDeep} /> : <div style={{ fontSize: 52, lineHeight: 1 }}>🌍</div>}
            <p className="woe-outline-txt text-center" style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 22, color: headlineColor }}>{headline}</p>
            <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 13, color: 'rgba(201,185,220,.85)', textAlign: 'center', lineHeight: 1.55 }}>{body}</p>
            <div style={{ padding: '6px 18px', borderRadius: 20, background: `${pillColor}1f`, border: `2px solid ${pillColor}66` }}>
              <span style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 11, color: pillColor }}>{pill}</span>
            </div>
          </div>
        </div>
      </div>
      <div className="flex-shrink-0 flex flex-col items-center" style={{ paddingTop: 6, paddingBottom: 'max(env(safe-area-inset-bottom), 22px)' }}>
        <p className="woe-wobble" style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 11, color: 'rgba(136,120,168,.55)' }}>Get ready — your turn begins in a moment…</p>
      </div>
    </div>
  )
}

// Teams-mode-only "what just happened" screen shown right after an ordinary turn ends, before
// the next team's role reveal — a little piece-moving animation plus a ticking-up point tally.
function TeamRecapScreen({ recap }: { recap: NonNullable<WOEGameState['turnRecap']> }) {
  const teamColor = WOE_TEAM_UI_COLORS[recap.teamId]
  const gained = recap.toPosition - recap.fromPosition
  const animated = useCountUp(recap.fromPosition, recap.toPosition, 1400)
  const R = 80, CX = 95, CY = 95
  const angleFor = (i: number) => (-90 + (i % WOE_TRACK_LENGTH) * (360 / WOE_TRACK_LENGTH)) * (Math.PI / 180)
  const a = angleFor(Math.min(animated, WOE_TRACK_LENGTH))
  const pos = { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a) }
  return (
    <div className="h-dvh overflow-hidden flex flex-col items-center justify-center relative" style={{ background: WOE.bgBase, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="woe-halftone absolute inset-0 pointer-events-none" style={{ opacity: .3 }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(ellipse 80% 55% at 50% 30%, ${teamColor}30, transparent 65%)` }} />
      <div className="flex flex-col items-center gap-3 px-6 z-10">
        <ComicBadge label={`TEAM ${WOE_TEAM_LABELS[recap.teamId].toUpperCase()}`} bg={teamColor} rotate={recap.teamId === 'A' ? -2 : 2} fontSize={14} style={{ padding: '7px 18px', borderRadius: 18 }} />
        <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 19, color: WOE.conceptGold, textAlign: 'center' }}>
          {gained > 0 ? `+${gained} SPACE${gained === 1 ? '' : 'S'}!` : 'NO PROGRESS THAT TURN'}
        </p>
        <svg width="150" height="150" viewBox="0 0 190 190">
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="#050a06" strokeWidth={17} />
          <circle cx={pos.x} cy={pos.y} r={12} fill={teamColor} stroke="#050a06" strokeWidth={2.5} />
        </svg>
        <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 34, color: teamColor }}>{animated}<span style={{ fontSize: 15, color: 'rgba(232,213,176,.5)' }}>/{WOE_TRACK_LENGTH}</span></p>
        <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 10, letterSpacing: 2, color: 'rgba(136,120,168,.65)', textTransform: 'uppercase' }}>total spaces</p>
      </div>
    </div>
  )
}

function ScoreBoard({ gs, medals = false }: { gs: WOEGameState; medals?: boolean }) {
  const sorted = [...gs.seatOrder].filter(id => gs.players[id]).sort((a, b) => gs.players[b].score - gs.players[a].score)
  const medalFor = (i: number) => i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : null
  return (
    <div className="flex flex-col gap-1.5 w-full" style={{ gap: medals ? 10 : 6 }}>
      {sorted.map((id, i) => {
        const p = gs.players[id]
        const pct = Math.min(100, Math.round((p.score / gs.targetScore) * 100))
        const medal = medals ? medalFor(i) : null
        return (
          <div key={id} className="flex items-center gap-2" style={{ height: medals ? undefined : 34, opacity: medals && i >= 3 ? .7 : 1 }}>
            {medals && (medal
              ? <span style={{ fontSize: 16 }}>{medal}</span>
              : <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 14, width: 16, textAlign: 'center', color: '#8878a8' }}>{i + 1}</span>)}
            <span style={{ fontFamily: WOE_FONT_BODY, fontWeight: 600, fontSize: medals ? 13 : 12, color: '#e8d5b0', width: medals ? 66 : 84, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            <div className="flex-1 rounded-full overflow-hidden" style={{ height: medals ? 10 : 8, background: 'rgba(255,255,255,.06)', border: medals ? '1.5px solid #050a06' : undefined }}>
              <div style={{ width: `${pct}%`, height: '100%', background: p.color, borderRadius: 999 }} />
            </div>
            <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: medals ? 13 : 12, color: WOE.green, width: 22, textAlign: 'right', flexShrink: 0 }}>{p.score}</span>
          </div>
        )
      })}
    </div>
  )
}

// Bottom sheet with mode-appropriate how-to-play copy, opened via the ❓ button.
function RulesSheet({ mode, onClose }: { mode: WOEMode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: 'rgba(0,0,0,.68)' }} onClick={onClose}>
      <div
        className="w-full max-w-sm flex flex-col"
        style={{ height: '78dvh', background: '#0e1a0d', borderRadius: '22px 22px 0 0', borderTop: '3px solid #050a06' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex-shrink-0 pt-2.5 flex justify-center"><div style={{ width: 36, height: 4, background: 'rgba(255,255,255,.18)', borderRadius: 2 }} /></div>
        <div className="flex items-center px-5 pt-3 flex-shrink-0">
          <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 13, color: WOE.green, flex: 1 }}>HOW TO PLAY</p>
          <button onClick={onClose} className="touch-manipulation flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,255,255,.06)', border: '2px solid #050a06', fontSize: 14, color: '#8878a8' }}>✕</button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pt-3.5" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 24px)' }}>
          {mode === 'teams' ? (
            <>
              <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: WOE.green, textTransform: 'uppercase', marginBottom: 8 }}>Teams Mode — Orbit Tracker</p>
              <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(201,185,220,.8)', lineHeight: 1.65, marginBottom: 14 }}>
                Green and Blue alternate turns. Each turn's Alien rotates through the team. 1 space per correct guess. Skips per turn are capped by quadrant: <span style={{ color: '#e8d5b0', fontWeight: 700 }}>Q1 → 4, Q2 → 3, Q3 → 2, Q4 → 1</span>.
              </p>
              <div className="rounded-[12px] p-3" style={{ background: 'rgba(255,47,176,.08)', border: '2px solid rgba(255,47,176,.3)', marginBottom: 10 }}>
                <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 11, color: WOE.magenta, marginBottom: 4 }}>🛸 ABDUCTION</p>
                <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(201,185,220,.8)', lineHeight: 1.55 }}>Landing on the other team's space triggers an untimed race — both Aliens guess the same concept. Winner moves +1; the abducted team always gets the next ordinary turn.</p>
              </div>
              <div className="rounded-[12px] p-3" style={{ background: 'rgba(255,47,176,.08)', border: '2px solid rgba(255,47,176,.3)', marginBottom: 14 }}>
                <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 11, color: WOE.magenta, marginBottom: 4 }}>😈 INVASION</p>
                <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(201,185,220,.8)', lineHeight: 1.55 }}>Falling far enough behind automatically sends your current Alien to blind-guess against the leader's Alien for the rest of their turn — if your Alien calls it first, the leader scores nothing that round (nobody scores from the invasion itself).</p>
              </div>
            </>
          ) : (
            <>
              <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: WOE.green, textTransform: 'uppercase', marginBottom: 8 }}>Free-for-All Mode</p>
              <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(201,185,220,.8)', lineHeight: 1.65, marginBottom: 10 }}>
                2 players are Aliens each turn — everyone else is a Human, translating the concept without saying its key words. Aliens race to guess; 3+ correct guesses lands a bonus for every Human. Roles rotate every 2.5 minutes.
              </p>
              <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(201,185,220,.8)', lineHeight: 1.65 }}>
                First to the target score triggers a final round so every player gets equal turns — furthest along at the end wins. Ties go to a sudden-death tiebreaker turn.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function WhatOnEarthPlayScreen({ game }: { game: GameHook }) {
  const { woeGameState, woeMyPlayer, woeAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game

  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [clockNow, setClockNow] = useState(() => Date.now())
  const [showMenu, setShowMenu] = useState(false)
  const [showRules, setShowRules] = useState(false)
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

  // ── GAME OVER ────────────────────────────────────────────────────────────────
  if (gs.phase === 'ended') {
    async function handlePlayAgain() {
      await updateRoom(returnToWOELobby(gs) as Record<string, unknown>)
    }

    if (isTeams) {
      const teams = gs.teams!
      const winningTeamId: WOETeamId = teams.A.memberIds.some(id => gs.winnerIds.includes(id)) ? 'A' : 'B'
      const losingTeamId: WOETeamId = winningTeamId === 'A' ? 'B' : 'A'
      const winColor = WOE_TEAM_UI_COLORS[winningTeamId]
      const loseTeam = teams[losingTeamId]
      const losePast = Math.max(0, loseTeam.position - WOE_TRACK_LENGTH)
      return (
        <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: '#070912', paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="woe-halftone absolute inset-0 pointer-events-none" style={{ opacity: .3 }} />
          <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(ellipse 90% 65% at 50% 22%, ${winColor}3d, transparent 65%)` }} />
          <div className="flex-1 flex flex-col z-10 px-5 gap-2.5 overflow-y-auto items-center justify-center" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}>
            <div className="woe-wobble text-5xl">🛸</div>
            <div className="text-center">
              <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 10, letterSpacing: 4, color: `${winColor}bf`, textTransform: 'uppercase' }}>Orbit Complete</p>
              <div className="mt-2 inline-block"><ComicBadge label={`${WOE_TEAM_LABELS[winningTeamId].toUpperCase()} WINS`} bg={winColor} rotate={-1.5} fontSize={20} style={{ padding: '8px 20px', borderRadius: 14 }} /></div>
              <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(232,213,176,.65)', marginTop: 8 }}>{gs.winReason}</p>
            </div>
            <div className="w-full flex flex-col gap-2.5">
              <div className="rounded-[14px] p-3.5" style={{ background: `${winColor}22`, border: `2px solid ${winColor}` }}>
                <div className="flex items-center gap-2 mb-1.5"><span style={{ fontSize: 15 }}>🏆</span><span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 13, color: winColor }}>TEAM {WOE_TEAM_LABELS[winningTeamId].toUpperCase()}</span></div>
                <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(201,185,220,.85)' }}>{teams[winningTeamId].memberIds.map(id => gs.players[id]?.name).join(', ')}</p>
              </div>
              <div className="rounded-[14px] p-3.5" style={{ background: 'rgba(140,255,62,.05)', border: '2px solid rgba(140,255,62,.15)', opacity: .75 }}>
                <div className="flex items-center gap-2 mb-1.5"><span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 13, color: WOE.green }}>TEAM {WOE_TEAM_LABELS[losingTeamId].toUpperCase()}</span></div>
                <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(201,185,220,.75)' }}>
                  {loseTeam.memberIds.map(id => gs.players[id]?.name).join(', ')} · {loseTeam.position >= WOE_TRACK_LENGTH ? `+${losePast} spaces` : `${loseTeam.position}/16 spaces`}
                </p>
              </div>
            </div>
            <div className="w-full">
              <WoeCTA label="🔁 PLAY AGAIN" onClick={woeAmHost ? handlePlayAgain : undefined} disabled={!woeAmHost} fontSize={14} />
              <button className="touch-manipulation w-full" style={{ textAlign: 'center', padding: '10px 0', fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(136,120,168,.5)' }} onClick={leaveGame}>Leave Game</button>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: WOE.bgBase, paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="woe-halftone absolute inset-0 pointer-events-none" style={{ opacity: .3 }} />
        <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(ellipse 90% 65% at 50% 25%, rgba(140,255,62,.2), transparent 65%)` }} />
        <div className="flex-1 flex flex-col z-10 px-5 gap-4 overflow-y-auto items-center justify-center" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}>
          <div className="woe-wobble text-5xl">🛸</div>
          <div className="text-center">
            <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 10, letterSpacing: 4, color: 'rgba(140,255,62,.7)', textTransform: 'uppercase' }}>Game Over</p>
            <p className="woe-outline-txt" style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 18, color: WOE.green, marginTop: 8 }}>{gs.winReason}</p>
          </div>
          <div className="w-full rounded-[16px] p-4" style={{ background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.18)' }}>
            <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 10, textAlign: 'center' }}>Final Standings</p>
            <ScoreBoard gs={gs} medals />
          </div>
          <div className="w-full">
            <WoeCTA label="🔁 PLAY AGAIN" onClick={woeAmHost ? handlePlayAgain : undefined} disabled={!woeAmHost} fontSize={14} />
            <button className="touch-manipulation w-full" style={{ textAlign: 'center', padding: '10px 0', fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(136,120,168,.5)' }} onClick={leaveGame}>Leave Game</button>
          </div>
        </div>
      </div>
    )
  }

  // ── Shared chrome (top bar + menu + rules sheet) ─────────────────────────────
  const phaseLabel = isTeams ? 'Teams' : (gs.isTiebreaker ? 'Tiebreaker!' : 'Playing')
  const topBar = (
    <>
      <div className="flex items-center flex-shrink-0" style={{ padding: '8px 20px 11px', borderBottom: '2px solid rgba(140,255,62,.15)', position: 'relative', zIndex: 5 }}>
        <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 11, color: WOE.green }}>EARTH</span>
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(122,109,154,.45)', margin: '0 8px' }}>·</span>
        <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 13, color: '#8878a8', flex: 1 }}>{phaseLabel}</span>
        <div className="flex gap-2.5">
          <button onClick={() => setShowRules(true)} className="touch-manipulation" style={{ fontSize: 14 }}>❓</button>
          <button onClick={() => setShowMenu(true)} className="touch-manipulation" style={{ fontSize: 14 }}>⚙️</button>
        </div>
      </div>
      {showRules && <RulesSheet mode={gs.mode} onClose={() => setShowRules(false)} />}
      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
               style={{ background: '#0e1a0d', border: '1px solid rgba(255,255,255,.08)', borderTop: '3px solid #050a06' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 10, color: '#8878a8', textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
            {woeAmHost && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}
    </>
  )

  const timer = (
    <div style={{ textAlign: 'center' }}>
      <p className="animate-timer-pulse tabular-nums" style={{
        fontFamily: WOE_FONT_DISPLAY, fontSize: 'clamp(42px, 14vw, 48px)', lineHeight: 1,
        color: timeLeft !== null && timeLeft <= 15 ? '#ef4444' : WOE.green,
      }}>
        {timeLeft ?? '—'}
      </p>
      <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 4, color: '#8878a8', marginTop: 4, textTransform: 'uppercase' }}>seconds remaining</p>
    </div>
  )

  const disabled = timeLeft === 0

  // Both the recap (Teams only) and role-reveal cards are timed purely off the same inflated
  // turnTimerEndsAt — no extra synced "phase" field needed. See WOE_REVEAL_MS/WOE_RECAP_MS.
  const revealWindowEnd = gs.turnTimerEndsAt != null ? gs.turnTimerEndsAt - gs.turnDurationSeconds * 1000 : null
  const recapWindowEnd = isTeams && gs.turnRecap && revealWindowEnd != null ? revealWindowEnd - WOE_RECAP_MS : null
  const showRecap = recapWindowEnd != null && clockNow < recapWindowEnd
  const showReveal = !showRecap && revealWindowEnd != null && clockNow < revealWindowEnd

  if (showRecap && gs.turnRecap) {
    return <TeamRecapScreen recap={gs.turnRecap} />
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
      if (isMyTurn && amAlien) {
        return (
          <RoleRevealCard
            cornerBadge="ABDUCTOR" isAlien
            headline="YOU'RE THIS TURN'S ALIEN" headlineColor="#e9defc"
            body="You won't see the concept. Listen to your team's Humans and shout out anything that comes to mind."
            pill="🎯 NO PENALTY FOR WRONG GUESSES" pillColor="#ff85d3"
          />
        )
      }
      if (isMyTurn) {
        return (
          <RoleRevealCard
            cornerBadge="EARTHLING" isAlien={false}
            headline="YOUR TEAM'S TURN" headlineColor="#d8f5e2"
            body="Help translate the concept for your team's Alien — say anything except the words on the card."
            pill="🗣️ SPEAK FREELY — NO PENALTY" pillColor={WOE.green}
          />
        )
      }
      return (
        <RoleRevealCard
          cornerBadge="SPECTATING" isAlien={false}
          headline={`TEAM ${WOE_TEAM_LABELS[currentTeamId].toUpperCase()}'S TURN`} headlineColor="#d8f5e2"
          body="Watch the action — if your team falls far enough behind, your Alien is automatically sent to Invade and sabotage this turn."
          pill="👀 WATCH FOR AN AUTOMATIC INVASION" pillColor={WOE.green}
        />
      )
    }

    const finalRoundBanner = gs.finalRoundTriggered && !gs.activeAbduction && (
      <div className="px-4 py-2 rounded-[14px]" style={{ background: 'rgba(239,68,68,.15)', border: '2px solid rgba(239,68,68,.4)' }}>
        <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 12, color: '#ef4444', textAlign: 'center' }}>🏁 FINAL ROUND — ONE MORE TURN DECIDES IT!</p>
      </div>
    )

    // ── Abduction / Tiebreaker round: both teams race the same concept, untimed ──────────
    if (gs.activeAbduction) {
      const abduction = gs.activeAbduction
      const myTeam = teams[myTeamId]
      const amAlien = myTeam.memberIds[myTeam.alienIndex] === myPlayerId
      const sameSpace = teams.A.position === teams.B.position

      async function handleAbductionGuess() {
        await updateRoom(markAbductionGuess(gs, myTeamId!) as Record<string, unknown>)
      }

      return (
        <div className="h-dvh overflow-hidden flex flex-col relative" style={{ background: '#100609', paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="woe-halftone absolute inset-0 pointer-events-none" style={{ opacity: .3 }} />
          <div className="woe-beam-pulse absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 90% 60% at 50% 20%, rgba(255,47,176,.14), transparent 65%)' }} />
          {topBar}
          <div className="flex-1 min-h-0 overflow-y-auto relative z-[1]" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
            <div className="flex flex-col items-center justify-center gap-4 px-5 py-3 w-full" style={{ minHeight: '100%' }}>
              <FlyingSaucer domeColor={WOE.magenta} domeColorDeep={WOE.magentaDeep} />
              <ComicBadge label={abduction.isTiebreaker ? 'TIE-BREAKER ABDUCTION!' : 'ABDUCTION ROUND!'} bg={WOE.magenta} rotate={-2} fontSize={17} style={{ padding: '14px 26px', borderRadius: 16 }} />
              <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(232,213,176,.85)', textAlign: 'center' }}>
                Untimed — first to {abduction.requiredGuesses} correct guess{abduction.requiredGuesses > 1 ? 'es' : ''} wins{abduction.isTiebreaker ? ' the game!' : ' (+1 space)'}
              </p>

              <div className="w-full max-w-sm flex justify-between px-2">
                <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 13, color: WOE.green }}>GREEN: {abduction.guessCounts.A ?? 0}/{abduction.requiredGuesses}</span>
                <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 13, color: WOE.blue }}>BLUE: {abduction.guessCounts.B ?? 0}/{abduction.requiredGuesses}</span>
              </div>

              {amAlien ? (
                <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 15, color: '#f0dca0', textAlign: 'center' }}>
                  You're {WOE_TEAM_LABELS[myTeamId]}'s Alien — guess the concept both teams are racing!
                </p>
              ) : (
                <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
                  <div className="woe-comicb woe-halftone w-full rounded-[16px] p-5 text-center" style={{ background: '#1a0a12' }}>
                    <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Both Teams Are Racing This</p>
                    <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 22, color: WOE.conceptGold }}>
                      {(gs.currentConceptSide === 'A' ? gs.currentConcept?.conceptA : gs.currentConcept?.conceptB)?.toUpperCase()}
                    </p>
                  </div>
                  <WoeCTA label="✓ OUR ALIEN GOT IT!" onClick={handleAbductionGuess} fontSize={13} />
                  <TranslatorCard playerId={myPlayerId} turnKey={gs.turnTimerEndsAt} />
                </div>
              )}

              <div className="w-full rounded-[16px] p-3.5 text-center" style={{ background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.14)' }}>
                <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 12, color: WOE.green }}>🟢 {teams.A.position}/16</span>
                <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(136,120,168,.4)', margin: '0 10px' }}>·</span>
                <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 12, color: WOE.blue }}>🔵 {teams.B.position}/16{sameSpace ? ' — SAME SPACE!' : ''}</span>
              </div>
            </div>
          </div>
        </div>
      )
    }

    // ── Ordinary turn ─────────────────────────────────────────────────────────────────
    const currentTeamId = gs.currentTeamId!
    const currentTeam = teams[currentTeamId]
    const isMyTurn = myTeamId === currentTeamId
    const amAlien = isMyTurn && currentTeam.memberIds[currentTeam.alienIndex] === myPlayerId
    const alienName = gs.players[currentTeam.memberIds[currentTeam.alienIndex]]?.name ?? '?'
    const skipsLeft = skipLimitFor(gs, currentTeamId) - currentTeam.skipsUsedThisTurn
    const invasion = gs.activeInvasion
    const invaderName = invasion ? (gs.players[invasion.invaderPlayerId]?.name ?? '?') : null
    const amInvader = invasion?.invaderPlayerId === myPlayerId
    const myTeamColor = WOE_TEAM_UI_COLORS[myTeamId]
    const isAlienFacing = (isMyTurn && amAlien) || (!isMyTurn && amInvader)

    async function handleMark() {
      await updateRoom(markTeamGuess(gs) as Record<string, unknown>)
    }
    async function handleInvaderMark() {
      await updateRoom(markInvaderGuess(gs) as Record<string, unknown>)
    }
    async function handleSkip() {
      await updateRoom(skipTeamConcept(gs) as Record<string, unknown>)
    }

    return (
      <div className="h-dvh overflow-hidden flex flex-col relative" style={{ background: isAlienFacing ? WOE.bgAlien : WOE.bgBase, paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="woe-halftone absolute inset-0 pointer-events-none" style={{ opacity: .3 }} />
        {isAlienFacing && <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 70% 50% at 50% 30%, rgba(255,47,176,.08), transparent 70%)' }} />}
        {topBar}
        <div className="flex-1 min-h-0 overflow-y-auto relative z-[1]" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
          <div className="flex flex-col items-center justify-center gap-3.5 px-[18px] py-3 w-full" style={{ minHeight: '100%' }}>
            {timer}
            {finalRoundBanner}

            <ComicBadge label={`YOU ARE ON TEAM ${WOE_TEAM_LABELS[myTeamId].toUpperCase()}`} bg={myTeamColor} rotate={myTeamId === 'A' ? -1 : 1} fontSize={11} style={{ padding: '5px 16px', borderRadius: 20 }} />

            {!isMyTurn && amInvader ? (
              /* ── INVADING: automatically nominated to sabotage — blind-guessing exactly like an
                 Alien, racing the leader's Alien; must NOT see the concept ─────────────────── */
              <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
                <FlyingSaucer domeColor={WOE.magenta} domeColorDeep={WOE.magentaDeep} />
                <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 16, color: WOE.conceptGold, textAlign: 'center', lineHeight: 1.5 }}>
                  YOU'RE INVADING!<br /><span style={{ fontFamily: WOE_FONT_BODY, fontSize: 13, color: 'rgba(201,185,220,.8)' }}>guess blind — first to call it wins the race for your team!</span>
                </p>
                <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(136,120,168,.65)', textAlign: 'center' }}>
                  No penalty for wrong guesses — shout out anything that comes to mind! Racing Team {WOE_TEAM_LABELS[currentTeamId]}'s Alien ({alienName}).
                </p>
                <CompactOrbitTracker gs={gs} />
              </div>
            ) : !isMyTurn ? (
              /* ── SPECTATING: the other team is playing; you can see the concept ──────────── */
              <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
                <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 14, color: WOE.conceptGold, textAlign: 'center', lineHeight: 1.5 }}>
                  TEAM {WOE_TEAM_LABELS[currentTeamId].toUpperCase()} IS TRANSLATING<br />
                  <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(201,185,220,.75)' }}>you're spectating this turn</span>
                </p>
                <div className="w-full rounded-[16px] p-5 text-center" style={{ background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.14)' }}>
                  <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Their Concept</p>
                  <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 18, color: WOE.conceptGold }}>
                    {(gs.currentConceptSide === 'A' ? gs.currentConcept?.conceptA : gs.currentConcept?.conceptB)?.toUpperCase()}
                  </p>
                </div>
                {invasion?.invadingTeamId === myTeamId ? (
                  <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: '#ff85d3', textAlign: 'center' }}>
                    😈 {invaderName} is invading this turn — sabotaging Team {WOE_TEAM_LABELS[currentTeamId]}'s score!
                  </p>
                ) : (
                  <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
                    You know the word, but there's nothing to do this turn — just enjoy the show.
                  </p>
                )}
                <CompactOrbitTracker gs={gs} />
              </div>
            ) : amAlien ? (
              /* ── ALIEN VIEW: no concept, blind guessing ─────────────────────────────── */
              <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
                <FlyingSaucer domeColor={WOE.magenta} domeColorDeep={WOE.magentaDeep} />
                <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 16, color: WOE.conceptGold, textAlign: 'center', lineHeight: 1.5 }}>
                  YOU'RE AN ALIEN<br /><span style={{ fontFamily: WOE_FONT_BODY, fontSize: 13, color: 'rgba(201,185,220,.8)' }}>guess what on earth they're talking about!</span>
                </p>
                {invasion && (
                  <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: '#ff85d3', textAlign: 'center' }}>
                    😈 Watch out — Team {WOE_TEAM_LABELS[invasion.invadingTeamId]} has invaded this turn!
                  </p>
                )}
                <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(136,120,168,.65)', textAlign: 'center' }}>
                  No penalty for wrong guesses — shout out anything that comes to mind!
                </p>
                <OrbitTracker gs={gs} />
              </div>
            ) : (
              /* ── HUMAN VIEW (active team): concept, mark guess/invader/skip ─────────── */
              <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
                <div className="woe-comicb woe-halftone w-full rounded-[16px] p-5 text-center" style={{ background: '#0e1e0c' }}>
                  <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Translate This</p>
                  <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 20, color: WOE.conceptGold }}>
                    {(gs.currentConceptSide === 'A' ? gs.currentConcept?.conceptA : gs.currentConcept?.conceptB)?.toUpperCase()}
                  </p>
                </div>

                {invasion && (
                  <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: '#ff85d3', textAlign: 'center' }}>
                    😈 Team {WOE_TEAM_LABELS[invasion.invadingTeamId]} has invaded — {invaderName} is racing your Alien!
                  </p>
                )}

                <div className="w-full flex flex-col gap-2">
                  <WoeCTA label={`✓ OUR ALIEN (${alienName.toUpperCase()}) GOT IT!`} onClick={handleMark} fontSize={12} />
                  {invasion && (
                    <button
                      onClick={handleInvaderMark}
                      className="woe-comicb w-full touch-manipulation active:scale-[.97] transition-transform"
                      style={{ height: 50, borderRadius: 12, background: 'rgba(239,68,68,.18)', color: '#ff85d3', fontFamily: WOE_FONT_DISPLAY, fontSize: 12 }}
                    >
                      😈 INVADER ({invaderName?.toUpperCase()}) GOT IT FIRST!
                    </button>
                  )}
                  <button
                    disabled={skipsLeft <= 0}
                    onClick={handleSkip}
                    className="w-full touch-manipulation py-1.5"
                    style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 12, color: skipsLeft <= 0 ? 'rgba(136,120,168,.3)' : 'rgba(136,120,168,.7)' }}
                  >
                    {skipsLeft <= 0 ? 'No skips left this turn' : `Skip this concept → (${skipsLeft === Infinity ? '∞' : skipsLeft} left)`}
                  </button>
                </div>

                <TranslatorCard playerId={myPlayerId} turnKey={gs.turnTimerEndsAt} />
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ── FREE-FOR-ALL MODE ────────────────────────────────────────────────────────
  const aliens = gs.alienIds ?? []
  const isAlien = aliens.includes(myPlayerId)
  const humans = gs.seatOrder.filter(id => gs.players[id] && !aliens.includes(id))

  if (showReveal) {
    return isAlien ? (
      <RoleRevealCard
        cornerBadge="ABDUCTOR" isAlien
        headline="YOU'RE AN ALIEN" headlineColor="#e9defc"
        body="You won't see the concept. Listen to your Humans and shout out anything that comes to mind."
        pill="🎯 NO PENALTY FOR WRONG GUESSES" pillColor="#ff85d3"
      />
    ) : (
      <RoleRevealCard
        cornerBadge="EARTHLING" isAlien={false}
        headline="YOU'RE A HUMAN" headlineColor="#d8f5e2"
        body="Help translate the concept for the Aliens — say anything except the words on the card."
        pill="🗣️ SPEAK FREELY — NO PENALTY" pillColor={WOE.green}
      />
    )
  }

  async function handleMark(alienId: string) {
    await updateRoom(markWOEGuess(gs, alienId) as Record<string, unknown>)
  }
  async function handleSkip() {
    await updateRoom(skipWOEConcept(gs) as Record<string, unknown>)
  }

  return (
    <div className="h-dvh overflow-hidden flex flex-col relative" style={{ background: isAlien ? WOE.bgAlien : WOE.bgBase, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="woe-halftone absolute inset-0 pointer-events-none" style={{ opacity: .3 }} />
      {isAlien && <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 70% 50% at 50% 30%, rgba(255,47,176,.08), transparent 70%)' }} />}
      {topBar}
      <div className="flex-1 min-h-0 overflow-y-auto relative z-[1]" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
        <div className="flex flex-col items-center justify-center gap-3.5 px-[18px] py-3 w-full" style={{ minHeight: '100%' }}>
          {timer}

          {gs.isTiebreaker && (
            <div className="px-4 py-2 rounded-[14px]" style={{ background: 'rgba(239,68,68,.15)', border: '2px solid rgba(239,68,68,.4)' }}>
              <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 12, color: '#ef4444', textAlign: 'center' }}>TIED FOR THE LEAD — ONE MORE TURN DECIDES IT!</p>
            </div>
          )}

          {isAlien ? (
            /* ── ALIEN VIEW: no concept, just the race ──────────────────────── */
            <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
              <FlyingSaucer domeColor={WOE.magenta} domeColorDeep={WOE.magentaDeep} />
              <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 16, color: WOE.conceptGold, textAlign: 'center', lineHeight: 1.5 }}>
                YOU'RE AN ALIEN<br /><span style={{ fontFamily: WOE_FONT_BODY, fontSize: 13, color: 'rgba(201,185,220,.8)' }}>guess what on earth they're talking about!</span>
              </p>
              <div className="w-full rounded-[16px] p-4" style={{ background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.14)' }}>
                <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>This Turn</p>
                {aliens.map(id => (
                  <div key={id} className="flex items-center justify-between" style={{ padding: '6px 0' }}>
                    <span style={{ fontFamily: WOE_FONT_BODY, fontWeight: 600, fontSize: 14, color: id === myPlayerId ? WOE.green : '#e8d5b0' }}>
                      {gs.players[id]?.name}{id === myPlayerId ? ' (you)' : ''}
                    </span>
                    <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 18, color: WOE.conceptGold }}>
                      {gs.alienGuessCounts?.[id] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
              <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(136,120,168,.65)', textAlign: 'center' }}>
                No penalty for wrong guesses — shout out anything that comes to mind!
              </p>
            </div>
          ) : (
            /* ── HUMAN VIEW: see the concept, mark guesses, skip ─────────────── */
            <div className="w-full max-w-sm flex flex-col items-center gap-3.5">
              <div className="woe-comicb woe-halftone w-full rounded-[16px] p-5 text-center" style={{ background: '#0e1e0c' }}>
                <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Translate This Earth Card</p>
                <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 20, color: WOE.conceptGold }}>
                  {(gs.currentConceptSide === 'A' ? gs.currentConcept?.conceptA : gs.currentConcept?.conceptB)?.toUpperCase()}
                </p>
              </div>

              <div className="w-full flex flex-col gap-2">
                {aliens.map(id => (
                  <WoeCTA
                    key={id}
                    label={`✓ ${gs.players[id]?.name?.toUpperCase()} GOT IT! (${gs.alienGuessCounts?.[id] ?? 0})`}
                    onClick={() => handleMark(id)}
                    disabled={disabled}
                    fontSize={13}
                  />
                ))}
                <button
                  disabled={disabled}
                  onClick={handleSkip}
                  className="w-full touch-manipulation py-1.5"
                  style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 12, color: 'rgba(136,120,168,.7)' }}
                >
                  Skip this concept →
                </button>
              </div>

              <TranslatorCard playerId={myPlayerId} turnKey={gs.turnTimerEndsAt} />
            </div>
          )}

          <div className="w-full max-w-sm rounded-[16px] p-3.5" style={{ background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.14)' }}>
            <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Standings</p>
            <ScoreBoard gs={gs} />
          </div>

          {humans.length === 0 && (
            <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(239,68,68,.7)', textAlign: 'center' }}>
              No Humans this turn — everyone's tied for the lead!
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
