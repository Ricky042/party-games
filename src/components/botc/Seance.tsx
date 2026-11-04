// Clocktower's lobby: "The séance". Round 8 (final_A/lobby2/HANDOFF_LOBBY2.md §4), drawn richer in round 9
// (final_A/round9/HANDOFF_SEANCE2.md).
// Seen from above: a round table under an oxblood velvet cloth, folded creases, a braid, a fringe with tassels, and a
// high-backed chair at every seat. Each player has a candle in a brass holder (no two alike: height, girth, drips),
// lit as they sit down, its light pooling on the cloth. The room code is written on a spirit board (the alphabet arc,
// YES / NO, GOOD BYE) with a wooden planchette and its glass eye; the role counts are tarot cards dealt in the middle,
// the Demon's face down, scorched at the edges and smouldering; the script is the deck they came from.
// Start: a gust runs round the table and snuffs the candles one by one, the planchette slides to GOOD BYE, the Demon's
// ember burns bright, and the dark takes the table before the reveal deals your card.
//
// Exports
//   SeanceLobby        the whole screen: Clocktower's séance, or Prey's (round 8's, kept: SeancePrey.tsx)
//   SpiritBoard        the board: the alphabet arc with YES and NO, the room code, the hint, the numerals and GOOD BYE
//   Planchette         the board's pointer: rests on the corner, visits a newcomer's initial, twitches, says GOOD BYE
//   Candle             one seat's candle: unlit, lighting (an arrival), lit, guttering (away), relit, out (left)
//   TarotCounts        the four counts as illustrated cards; they turn over (in perspective) when a count changes
//   Deck               the script as a card box on the cloth (the host taps it); it shuffles when the script changes
//   DeckSheet          the two decks side by side; tap one to take it
//   SeanceStart        the Start moment, played over the reveal on every phone (StartVeil + the scene)
//   useSeanceEvents    arrivals, departures (kept for a moment so their seat can withdraw), returns from away
//   SEANCE, SEANCE_START, SEANCE_TIMING   the palette and the timings
import { memo, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { C, T, chalkA, inkA, CLOCKTOWER, DISPLAY } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { Icon } from '../../design/icons'
import { Screen, TopStrip, IconButton, ActionTray, PrimaryButton, WaitingTray, RoomCode, Sheet } from '../../design/components'
import type { SeatLayout } from '../../design/utils'
import type { BotcScript } from '../../types/game'
import { SeatRing, StartVeil, circleSeats, useArrivalLine, useCompactLobby, useSize } from './SeatRing'
import type { SquareSeat, CircleSlot } from './SeatRing'
import { TYPE_FRAME, planchetteLetter, withLeavers } from './lobbyCircleLayout'
import type { RoleCount, RoleType } from './lobbyCircleLayout'
import { PreySeanceLobby } from './SeancePrey'
import { ListingRow } from '../openRooms/Listing'

// ── Palette ──────────────────────────────────────────────────────────────────────────────────────
/** The séance's own materials. Ratios are the text drawn on that surface (spec/seance2-contrast.md). */
export const SEANCE = {
  cloth: '#3B0E1A',        // oxblood velvet, the middle of the table. Chalk 13.9 · chalk .85 10.6
  clothLit: '#57192A',     // the band where the candlelight falls (seats' names sit on it). Chalk 11.1
  clothEdge: '#22070F',    // the hem's shadow
  drape: '#2C0A14',        // the cloth hanging over the table's edge
  fringe: 'rgba(194,163,94,.55)', // brass braid, fringe and tassels (decorative)
  tassel: '#A88A4E',
  chair: '#24141A',        // the high-backed chairs round the table (decorative)
  chairRim: 'rgba(194,163,94,.28)',
  wax: '#EADFC4',          // candle wax
  waxTop: '#F5EDDA',
  waxShade: '#BCA981',
  wick: '#2A1A12',
  wickEmber: '#FF7A2E',    // a snuffed wick's glow
  holder: '#9C7A45',       // the brass candle holder
  holderLight: '#C2A35E',  // = brass (decorative): never gold, which is only for you
  holderDark: '#5E4626',
  flame: '#FFB347',        // candle flame (decorative; never next to "You")
  flameCore: '#FFF1C4',
  flameBase: '#5B7BD6',
  pool: 'rgba(255,168,72,.16)', // the light a candle throws on the cloth (pre-drawn radial, no blur; names stay ≥ 4.5 where two overlap)
  smoke: 'rgba(214,204,192,.55)',
  board: '#D8C49A',        // the spirit board's parchment. ink 10.2 · inkSoft 5.4
  boardWorn: 'rgba(110,70,30,.45)',
  boardFrame: '#6E4B2E',   // its wooden frame
  boardFrameDark: '#4A2F1B',
  inlay: 'rgba(214,182,110,.8)', // the brass inlay round the parchment (decorative)
  ink: '#2B1A10',
  inkSoft: '#5E4328',
  planchette: '#8A5A34',
  planchetteDark: '#5C3A1F',
  planchetteLight: '#B07A4A',
  card: '#EEE3C9',         // a tarot card's face. ink 13.9
  cardFrame: '#8C7148',
  goodInk: '#2F5E9E',      // the good emblem on a card face (non-text, 5.3 on card)
  evilInk: '#A92E24',      // = C.evilOnBone, the evil emblem on a card face
  demonBack: '#4E0A14',    // the Demon's card, face down
  demonLattice: '#7A1520',
  scorch: '#1A0306',       // the Demon card's burnt edge
  ember: '#FF8A4C',        // the ember numeral on the Demon's back: 6.5 on demonBack, 18 px bold
  emberHot: '#FFD08A',
  back: '#1F1530',         // any other face-down card: brass lattice and a star on it
  deckTB: '#14291F',       // Trouble Brewing's deck box. brass Cinzel 6.4
  deckBMR: '#1A2548',      // Bad Moon Rising's deck box. brass Cinzel 6.2
  moon: 'rgba(130,160,250,.26)', // Bad Moon Rising's moonlight over the table (decorative)
  preyLit: '#1B5450',      // Prey: the band of the cloth the candlelight falls on (Chalk 8.0)
} as const

/** Start: how long the veil stays over the reveal, and when the card deals (the veil fades over its last 400 ms).
 *  Prey keeps round 8's: 1700 and 1300 (RoleRevealScreen adds .pg-after-start--prey). */
export const SEANCE_START = { duration: 2300, dealAt: 1900, snuffStep: 55, prey: { duration: 1700, dealAt: 1300 } } as const

/** How long the scene keeps each moment's state (the CSS in motion-lobby.css plays inside these). */
export const SEANCE_TIMING = { enter: 1500, arrival: 1700, leave: 520, relight: 900 } as const

const SCRIPT_TITLE: Record<BotcScript, [string, string]> = {
  troubleBrewing: ['Trouble', 'Brewing'],
  badMoonRising: ['Bad Moon', 'Rising'],
  prey: ['Prey', ''],
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

/** A small stable number from a string: each player's candle keeps its own look wherever they sit. */
function hashOf(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return Math.abs(h)
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ── Events: who just arrived, who just left, who's back ──────────────────────────────────────────
export interface SeanceEvents {
  /** the seats to draw: the players, plus anyone who has just left (leaving: true) where they sat */
  seats: SquareSeat[]
  arriving: Set<string>
  returning: Set<string>
  /** the latest arrival, for the planchette's visit */
  latest: { id: string; letter: string; stamp: number } | null
  leaving: boolean
}

/**
 * Watches the seats for changes after the first render. A newcomer is "arriving" for SEANCE_TIMING.arrival ms (their
 * match is struck and their candle catches); a player who leaves stays as a `leaving` seat for SEANCE_TIMING.leave ms
 * (their candle is blown out and the seat withdraws) before the circle closes up; a player back from away is
 * "returning" for SEANCE_TIMING.relight ms (their candle grows back). Detection happens during render, so the
 * departing seat never misses a frame.
 */
export function useSeanceEvents(seats: SquareSeat[]): SeanceEvents {
  const [, force] = useState(0)
  const memo = useRef<{ sig: string; seats: SquareSeat[] } | null>(null)
  const arrivals = useRef(new Map<string, number>())
  const returns = useRef(new Map<string, number>())
  const ghosts = useRef<{ seat: SquareSeat; after: string | null; stamp: number }[]>([])
  const latest = useRef<SeanceEvents['latest']>(null)
  const sig = seats.map(s => `${s.id}${s.away ? '~' : ''}`).join('|')
  if (memo.current === null) memo.current = { sig, seats }
  else if (memo.current.sig !== sig) {
    const before = memo.current.seats
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const curIds = new Set(seats.map(s => s.id))
    const prevById = new Map(before.map(s => [s.id, s]))
    before.forEach((s, i) => {
      if (!curIds.has(s.id) && !ghosts.current.some(g => g.seat.id === s.id)) {
        ghosts.current.push({ seat: s, after: i > 0 ? before[i - 1].id : null, stamp: now })
      }
    })
    seats.forEach(s => {
      const was = prevById.get(s.id)
      if (!was) {
        arrivals.current.set(s.id, now)
        latest.current = { id: s.id, letter: planchetteLetter(s.name), stamp: now }
      } else if (was.away && !s.away) returns.current.set(s.id, now)
    })
    memo.current = { sig, seats }
  }
  useEffect(() => {
    const timers: number[] = []
    const expire = (ms: number) => timers.push(window.setTimeout(() => {
      const now = performance.now()
      ghosts.current = ghosts.current.filter(g => now - g.stamp < SEANCE_TIMING.leave - 5)
      for (const [id, t] of arrivals.current) if (now - t >= SEANCE_TIMING.arrival - 5) arrivals.current.delete(id)
      for (const [id, t] of returns.current) if (now - t >= SEANCE_TIMING.relight - 5) returns.current.delete(id)
      force(f => f + 1)
    }, ms))
    if (ghosts.current.length) expire(SEANCE_TIMING.leave)
    if (arrivals.current.size) expire(SEANCE_TIMING.arrival)
    if (returns.current.size) expire(SEANCE_TIMING.relight)
    return () => timers.forEach(t => window.clearTimeout(t))
  }, [sig])
  // put each departing seat back where it sat (after its old neighbour), so it withdraws in place
  return { seats: withLeavers(seats, ghosts.current), arriving: new Set(arrivals.current.keys()), returning: new Set(returns.current.keys()), latest: latest.current, leaving: ghosts.current.length > 0 }
}

/** True for SEANCE_TIMING.enter ms after mount: the scene comes up (candles lit round the table, the board fades in). */
function useEntering(on: boolean): boolean {
  const [entering, setEntering] = useState(on && !reducedMotion())
  useEffect(() => {
    if (!entering) return
    const t = window.setTimeout(() => setEntering(false), SEANCE_TIMING.enter)
    return () => window.clearTimeout(t)
  }, [entering])
  return entering
}

// ── The spirit board ─────────────────────────────────────────────────────────────────────────────
/**
 * Parchment in an inlaid wooden frame, worn at the edges. Top: the alphabet in an arc between YES and NO. Then "Room
 * code" (not on short phones), the code in ink (T.code, no Share button), the hint, and a last line with the numerals
 * either side of GOOD BYE, a sun and a moon. All the lettering except the code, the label and the hint is decorative
 * (aria-hidden). Each letter carries data-letter so the planchette can find it.
 */
export function SpiritBoard({ code, compact, prey, hint, entering, starting, visit }: {
  code: string; compact?: boolean; prey?: boolean; hint?: string; entering?: boolean; starting?: boolean
  visit?: { letter: string; stamp: number } | null
}) {
  const { lamp } = useGameTheme()
  const face = prey ? lamp.raised : SEANCE.board
  const ink = prey ? C.chalk : SEANCE.ink
  const soft = prey ? chalkA(0.75) : SEANCE.inkSoft
  const deco = prey ? chalkA(0.6) : SEANCE.inkSoft
  const frame = prey ? lamp.wood : SEANCE.boardFrame
  const frameDark = prey ? lamp.night : SEANCE.boardFrameDark
  const [ref, size] = useSize<HTMLDivElement>()
  const W = size.w
  const arcH = compact ? 14 : 15
  const letterFont: CSSProperties = { fontFamily: DISPLAY.bodoni.fontFamily, fontWeight: 700, fontVariationSettings: "'opsz' 11" }
  // the arc: YES at the left end, NO at the right, the letters between, highest in the middle
  const arc = (x: number) => {
    const mid = W / 2, half = Math.max(1, W / 2 - 14)
    const u = (x - mid) / half
    return arcH - 3 - (1 - u * u) * (compact ? 5 : 6)
  }
  const x0 = 50, x1 = W - 46
  const letters = W > 0 ? ALPHABET.map((ch, i) => ({ ch, x: x0 + (i * (x1 - x0)) / (ALPHABET.length - 1) })) : []
  return (
    <div data-part="board" className={entering ? 'pg-board-in' : undefined} style={{ position: 'relative', margin: '8px 16px 0', flex: 'none' }}>
      {/* the frame: wood with a fine grain, a brass inlay line, brass rosettes in the corners */}
      <div style={{
        borderRadius: 11, padding: 4,
        background: `repeating-linear-gradient(90deg, rgba(255,255,255,.035) 0 1px, transparent 1px 7px), linear-gradient(180deg, ${frame}, ${frameDark})`,
        boxShadow: `0 4px 0 ${inkA(0.5)}, 0 10px 18px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,235,200,.18)`,
      }}>
        <div style={{ borderRadius: 7, padding: 1, boxShadow: `inset 0 0 0 1px ${prey ? chalkA(0.3) : SEANCE.inlay}` }}>
          <div ref={ref} style={{
            position: 'relative', borderRadius: 6, overflow: 'hidden', background: face,
            boxShadow: `inset 0 0 14px ${prey ? 'rgba(0,0,0,.35)' : SEANCE.boardWorn}, inset 0 0 2px rgba(60,30,10,.4)`,
            padding: compact ? '1px 10px 3px' : '2px 10px 4px',
          }}>
            {/* worn patches (pre-drawn) */}
            <span aria-hidden style={{ position: 'absolute', left: -20, top: -24, width: 90, height: 60, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(120,80,40,.1), transparent)' }} />
            <span aria-hidden style={{ position: 'absolute', right: -30, bottom: -30, width: 120, height: 70, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(120,80,40,.1), transparent)' }} />
            <span aria-hidden style={{ position: 'absolute', left: '38%', top: '30%', width: 110, height: 50, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(255,250,235,.16), transparent)' }} />
            {/* the alphabet arc */}
            <svg aria-hidden width="100%" height={arcH} style={{ display: 'block', position: 'relative', marginLeft: -10, width: 'calc(100% + 20px)', overflow: 'visible' }}>
              {W > 0 && (
                <>
                  <g style={letterFont} fill={deco}>
                    <text data-letter="YES" x={20} y={arc(20) + 0.5} fontSize={compact ? 9 : 10} textAnchor="middle" letterSpacing="0.06em">YES</text>
                    <text data-letter="NO" x={W - 14} y={arc(W - 14) + 0.5} fontSize={compact ? 9 : 10} textAnchor="middle" letterSpacing="0.06em">NO</text>
                    {letters.map(l => (
                      <text key={l.ch} data-letter={l.ch} x={l.x} y={arc(l.x)} fontSize={compact ? 9 : 10} textAnchor="middle">{l.ch}</text>
                    ))}
                  </g>
                </>
              )}
            </svg>
            {!compact && <div style={{ position: 'relative', ...T.small, fontSize: 12, lineHeight: '13px', fontWeight: 560, color: soft, textAlign: 'center', marginTop: 1 }}>Room code</div>}
            <div style={{ position: 'relative', minHeight: compact ? 42 : 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: compact ? -1 : -2 }}>
              <RoomCode code={code} tone={prey ? 'chalk' : 'ink'} ink={ink} centered noShare />
            </div>
            {hint && <div style={{ position: 'relative', ...T.small, fontSize: 12, lineHeight: '15px', color: soft, textAlign: 'center', marginTop: compact ? -3 : -2 }}>{hint}</div>}
            {/* the numerals, GOOD BYE between a sun and a moon */}
            <div aria-hidden style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: compact ? 1 : 1, height: compact ? 11 : 11, ...letterFont, fontSize: compact ? 8.5 : 9, letterSpacing: '0.12em', color: deco }}>
              <span style={{ opacity: 0.85 }}>1 2 3 4 5</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <svg width="9" height="9" viewBox="0 0 12 12"><circle cx="6" cy="6" r="2.4" fill="none" stroke={deco} strokeWidth="1.1" />{[0, 45, 90, 135, 180, 225, 270, 315].map(a => <path key={a} d="M6 1.2v1.5" stroke={deco} strokeWidth="1" strokeLinecap="round" transform={`rotate(${a} 6 6)`} />)}</svg>
                <span data-letter="GOODBYE">GOOD BYE</span>
                <svg width="9" height="9" viewBox="0 0 12 12"><path d="M8.6 2.2A4.2 4.2 0 1 0 9.8 8.6 3.4 3.4 0 0 1 8.6 2.2z" fill={deco} /></svg>
              </span>
              <span style={{ opacity: 0.85 }}>6 7 8 9 0</span>
            </div>
          </div>
        </div>
      </div>
      {/* brass rosettes on the frame's corners */}
      {[[4, 4], [4, null], [null, 4], [null, null]].map(([l, t], k) => (
        <span key={k} aria-hidden style={{
          position: 'absolute', width: 6, height: 6, borderRadius: '50%', left: l ?? undefined, right: l === null ? 4 : undefined, top: t ?? undefined, bottom: t === null ? 8 : undefined,
          background: `radial-gradient(circle at 35% 35%, ${prey ? chalkA(0.7) : SEANCE.holderLight}, ${prey ? lamp.deep : SEANCE.holderDark})`,
        }} />
      ))}
      <Planchette prey={prey} boardRef={ref} visit={visit ?? null} starting={!!starting} idle={!entering} />
    </div>
  )
}

/**
 * The planchette: a heart of dark wood on three felt feet with a glass eye in a brass ring. It rests on the board's
 * lower-right corner. When someone sits down it glides to their initial and back (#S2); now and then it twitches (#S7);
 * at Start it slides to GOOD BYE (#S8). The target is measured from the letters (data-letter) and handed to the
 * keyframes as --pg-px / --pg-py.
 */
export function Planchette({ prey, boardRef, visit, starting, idle }: {
  prey?: boolean; boardRef: React.RefObject<HTMLDivElement | null>; visit: { letter: string; stamp: number } | null; starting: boolean; idle: boolean
}) {
  const { lamp } = useGameTheme()
  const me = useRef<HTMLDivElement>(null)
  const [to, setTo] = useState<{ x: number; y: number } | null>(null)
  const [bye, setBye] = useState<{ x: number; y: number } | null>(null)
  const target = (letter: string) => {
    const el = boardRef.current?.querySelector(`[data-letter="${letter}"]`)
    const m = me.current
    if (!el || !m) return null
    const a = el.getBoundingClientRect(), b = m.getBoundingClientRect()
    // the eye sits at (22, 19) in the planchette's 44 × 48 box, which rests rotated −18°
    return { x: a.left + a.width / 2 - (b.left + b.width / 2) + 1, y: a.top + a.height / 2 - (b.top + b.height / 2) + 4 }
  }
  useLayoutEffect(() => {
    if (!visit || reducedMotion()) return
    setTo(target(visit.letter))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit?.stamp])
  useLayoutEffect(() => { setBye(target('GOODBYE')) }, [])  // eslint-disable-line react-hooks/exhaustive-deps
  const going = starting && bye
  const visiting = !starting && visit && to
  const cls = going ? 'pg-planchette pg-planchette-bye' : visiting ? 'pg-planchette pg-planchette-visit' : idle ? 'pg-planchette pg-planchette-idle' : 'pg-planchette'
  const v = going ? bye! : visiting ? to! : { x: 0, y: 0 }
  const wood = prey ? lamp.deep : SEANCE.planchette
  const woodDark = prey ? lamp.night : SEANCE.planchetteDark
  const woodLight = prey ? lamp.raised : SEANCE.planchetteLight
  return (
    <div ref={me} aria-hidden style={{ position: 'absolute', right: -9, bottom: -20, width: 44, height: 48, pointerEvents: 'none' }}>
      <svg key={visiting ? visit!.stamp : going ? 'bye' : 'rest'} className={cls} width="44" height="48" viewBox="0 0 44 48"
        style={{ '--pg-px': `${v.x}px`, '--pg-py': `${v.y}px`, overflow: 'visible' } as CSSProperties}>
        {/* its shadow on the board */}
        <path d="M23 6C37 6 42 18 40 28c-2 9-9 16-16 18C17 44 10 37 8 28 6 18 9 6 23 6z" fill="rgba(0,0,0,.32)" />
        {/* the wood: a heart, darker at the rim, a highlight down its left */}
        <path d="M22 3C36 3 41 15 39 25c-2 9-9 16-17 18C14 41 7 34 5 25 3 15 8 3 22 3z" fill={wood} stroke={woodDark} strokeWidth="1.4" />
        <path d="M10 14c2-6 7-9 12-9" stroke={woodLight} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".7" />
        <path d="M9 30c3 5 7 8 12 9M30 9c3 2 5 5 6 9" stroke={woodDark} strokeWidth=".8" fill="none" opacity=".6" />
        {/* three felt feet peeping out */}
        <circle cx="10" cy="17" r="1.6" fill={woodDark} /><circle cx="34" cy="17" r="1.6" fill={woodDark} /><circle cx="22" cy="38" r="1.6" fill={woodDark} />
        {/* the glass eye in its brass ring */}
        <circle cx="22" cy="19" r="8" fill={prey ? chalkA(0.85) : SEANCE.holder} />
        <circle cx="22" cy="19" r="6.4" fill={prey ? 'rgba(20,60,58,.55)' : 'rgba(255,236,190,.35)'} stroke={prey ? lamp.night : SEANCE.holderDark} strokeWidth=".8" />
        <path d="M18.4 16.6a4.6 4.6 0 0 1 4.4-2.6" stroke="rgba(255,255,255,.85)" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <circle cx="25" cy="22.4" r=".9" fill="rgba(255,255,255,.6)" />
      </svg>
    </div>
  )
}

// ── Candles ──────────────────────────────────────────────────────────────────────────────────────
export type CandleState = 'unlit' | 'lit' | 'lighting' | 'guttering' | 'relit' | 'out'

/** Each player's candle: [wax height, radius, drips (start x offset, length)…]. Picked by a hash of their id. */
const CANDLE_LOOKS: { h: number; r: number; drips: [number, number][] }[] = [
  { h: 15, r: 5, drips: [[-2.6, 5], [2, 3]] },
  { h: 18, r: 4.4, drips: [[1.8, 7]] },
  { h: 12, r: 5.8, drips: [[-3.4, 3.5], [0.6, 6], [3.6, 2.5]] },
  { h: 16, r: 5.2, drips: [[-1.4, 8], [3, 3.5]] },
  { h: 13, r: 4.8, drips: [[2.6, 4.5]] },
  { h: 19, r: 5.4, drips: [[-3, 4.5], [1.2, 9]] },
  { h: 14, r: 6, drips: [[-1, 3.5], [3.8, 5]] },
]

/**
 * One candle in a brass holder, drawn in three-quarter view in a 40 × 56 box. Its anchor, 4 px under the top of the wax,
 * is the point the table places (as in round 8), so a taller candle stands further down toward its own seat and the
 * flame never reaches higher than before.
 * The flame has an outer and an inner layer and a blue root; a halo round it; the wick glows after it's put out; a
 * wisp of smoke; a match for the arrival. `i` (its place round the table) staggers the idle sway, the enter and the
 * Start's gust (via --pg-i). Scaled about its anchor.
 */
export function Candle({ id, state, i, x, y, prey, scale = 1 }: { id?: string; state: CandleState; i: number; x: number; y: number; prey?: boolean; scale?: number }) {
  const { lamp } = useGameTheme()
  const look = CANDLE_LOOKS[hashOf(id ?? String(i)) % CANDLE_LOOKS.length]
  const { h, r } = look
  const flame = prey ? lamp.accent : SEANCE.flame
  const core = prey ? '#E6FFFC' : SEANCE.flameCore
  const top = 44 - h
  const fy = top - 2.6 // the wick's tip
  const lit = state !== 'unlit' && state !== 'out'
  return (
    <div className={`pg-candle pg-candle--${state}`} style={{
      position: 'absolute', left: x - 20, top: y - (top + 4), width: 40, height: 56, '--pg-i': i,
      transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: `20px ${top + 4}px`,
    } as CSSProperties}>
      {/* the halo round the flame (a pre-drawn radial) */}
      <span className="pg-candle-halo" style={{
        position: 'absolute', left: 20 - 11, top: fy - 15, width: 22, height: 22, borderRadius: '50%',
        background: `radial-gradient(closest-side, ${prey ? 'rgba(120,240,230,.55)' : 'rgba(255,214,140,.6)'}, rgba(255,160,60,0))`,
        opacity: lit ? 1 : 0,
      }} />
      <svg width="40" height="56" viewBox="0 0 40 56" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        {/* the holder's shadow on the cloth, the dish, its rim and the finger ring */}
        <ellipse cx="21" cy="47.4" rx={r + 8} ry="3.6" fill="rgba(0,0,0,.4)" />
        <circle cx={20 + r + 8.6} cy="45" r="2.6" fill="none" stroke={SEANCE.holderDark} strokeWidth="1.6" />
        <circle cx={20 + r + 8.6} cy="44.6" r="2.6" fill="none" stroke={SEANCE.holder} strokeWidth="1.1" />
        <ellipse cx="20" cy="45.2" rx={r + 6.5} ry="3.2" fill={SEANCE.holderDark} />
        <ellipse cx="20" cy="44.2" rx={r + 6.5} ry="3" fill={SEANCE.holder} />
        <ellipse cx="20" cy="43.6" rx={r + 5} ry="2.1" fill={SEANCE.holderDark} opacity=".55" />
        <path d={`M${20 - r - 5.6} 43.4a${r + 6} 2.6 0 0 1 ${2 * r + 4}-1.6`} stroke={SEANCE.holderLight} strokeWidth=".9" fill="none" opacity=".8" />
        {/* the wax: a body, its shaded side, a highlight, the top with its melt pool, the drips */}
        <path d={`M${20 - r} ${top}V43.4a${r} 1.7 0 0 0 ${2 * r} 0V${top}z`} fill={SEANCE.wax} />
        <path d={`M${20 + r * 0.25} ${top + 0.6}V44.9a${r} 1.7 0 0 0 ${r * 0.75}-1.5V${top}z`} fill={SEANCE.waxShade} />
        <path d={`M${20 - r + 1.3} ${top + 2}V42`} stroke="rgba(255,255,255,.55)" strokeWidth=".9" strokeLinecap="round" />
        <ellipse cx="20" cy={top} rx={r} ry={r * 0.36} fill={SEANCE.waxTop} />
        <ellipse cx="20.3" cy={top + 0.2} rx={r * 0.62} ry={r * 0.2} fill={SEANCE.waxShade} opacity=".55" />
        {look.drips.map(([dx, len], k) => (
          <path key={k} d={`M${20 + dx - 1.1} ${top + 0.6}v${len}a1.1 1.1 0 0 0 2.2 0v${-len}z`} fill={k % 2 ? SEANCE.waxShade : SEANCE.waxTop} />
        ))}
        <ellipse cx={20 - r - 1} cy="43.8" rx="2.2" ry=".9" fill={SEANCE.waxTop} opacity=".9" />
        {/* the wick, and its ember once the flame is out */}
        <path d={`M20 ${top}q.4-1.6-.2-2.8`} stroke={SEANCE.wick} strokeWidth="1.2" strokeLinecap="round" fill="none" />
        <circle className="pg-wick-ember" cx="19.8" cy={fy} r="1.1" fill={SEANCE.wickEmber} opacity="0" />
        {/* the flame: a sway wrapper (the draught), then the flame itself (its own flicker) */}
        <g className="pg-flame-sway" style={{ transformOrigin: `20px ${fy}px` }}>
          <g className="pg-flame" style={{ transformOrigin: `20px ${fy}px`, opacity: state === 'unlit' ? 0 : 1 }}>
            <path d={`M20 ${fy - 14}c3.4 4.6 4.6 8 4.6 10.4a4.6 4.6 0 0 1-9.2 0C15.4 ${fy - 6} 16.6 ${fy - 9.4} 20 ${fy - 14}z`} fill={flame} opacity=".95" />
            <path d={`M20 ${fy - 9}c1.6 2.3 2.2 3.8 2.2 5a2.2 2.2 0 0 1-4.4 0c0-1.2.6-2.7 2.2-5z`} fill={core} />
            <ellipse cx="20" cy={fy - 0.4} rx="1.7" ry="1.1" fill={prey ? '#7FE0FF' : SEANCE.flameBase} opacity=".6" />
          </g>
        </g>
        {/* smoke, when the flame is put out */}
        <path className="pg-smoke" d={`M20 ${fy - 2}c-2.4-3 2.4-5.4 0-8.6s2.4-5.6 0-8.8`} stroke={SEANCE.smoke} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0" />
        {state === 'lighting' && (
          // the match: it comes in from the lower right, strikes (a burst at its head), touches the wick and goes
          <g className="pg-match" style={{ transformOrigin: `20px ${fy}px` }}>
            <path d={`M21 ${fy + 1}l13 9`} stroke="#E8D7B0" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="21.2" cy={fy + 1} r="1.8" fill="#B5322A" />
            <g className="pg-match-burst" style={{ transformOrigin: `21px ${fy + 1}px` }}>
              {[0, 60, 120, 180, 240, 300].map(a => <path key={a} d={`M21 ${fy - 3.4}v-2.6`} stroke={SEANCE.flameCore} strokeWidth="1.2" strokeLinecap="round" transform={`rotate(${a} 21 ${fy + 1})`} />)}
            </g>
          </g>
        )}
      </svg>
    </div>
  )
}

/** How far in from its seat a candle stands (on the line to the centre); top-half seats' candles sit further in,
 *  clear of the name under the token. The candle is drawn behind the token, so its foot can sit close to it. */
function candleOffset(S: number, inwardY: number, seatScale: number, candleScale: number) {
  return S / 2 + 11 * candleScale + (inwardY > 0.3 ? 16 * seatScale * inwardY : 0)
}

/** The high-backed chair behind a seat: a dark wooden arc round the outside of the token, a brass bead on its rim. */
function Chair({ x, y, inward, S, prey, leaving }: { x: number; y: number; inward: { x: number; y: number }; S: number; prey?: boolean; leaving?: boolean }) {
  const { lamp } = useGameTheme()
  const R = S / 2 + 6
  const a = (Math.atan2(-inward.y, -inward.x) * 180) / Math.PI // outward
  const box = R * 2 + 12
  const arc = (rad: number, from: number, to: number) => {
    const p = (d: number) => [box / 2 + rad * Math.cos((d * Math.PI) / 180), box / 2 + rad * Math.sin((d * Math.PI) / 180)]
    const [ax, ay] = p(from), [bx, by] = p(to)
    return `M${ax} ${ay}A${rad} ${rad} 0 ${to - from > 180 ? 1 : 0} 1 ${bx} ${by}`
  }
  return (
    <svg aria-hidden className={leaving ? 'pg-chair pg-chair--leave' : 'pg-chair'} width={box} height={box} style={{ position: 'absolute', left: x - box / 2, top: y - box / 2, overflow: 'visible' }}>
      <g transform={`rotate(${a} ${box / 2} ${box / 2})`}>
        <path d={arc(R, -82, 82)} stroke="rgba(0,0,0,.45)" strokeWidth="9" fill="none" strokeLinecap="round" transform="translate(1.5 2)" />
        <path d={arc(R, -82, 82)} stroke={prey ? lamp.night : SEANCE.chair} strokeWidth="8" fill="none" strokeLinecap="round" />
        <path d={arc(R + 3.2, -70, 70)} stroke={prey ? chalkA(0.2) : SEANCE.chairRim} strokeWidth="1" fill="none" />
        <circle cx={box / 2 + R + 1} cy={box / 2} r="1.6" fill={prey ? chalkA(0.35) : SEANCE.tassel} />
      </g>
    </svg>
  )
}

// ── The table ────────────────────────────────────────────────────────────────────────────────────
/** Points round an ellipse, from the bottom, n of them (for the fringe's tassels and the drape's folds). */
function ringPoints(cx: number, cy: number, rx: number, ry: number, n: number, phase = 0) {
  return Array.from({ length: n }, (_, k) => {
    const t = ((k + phase) / n) * Math.PI * 2
    return { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t), t }
  })
}

/**
 * The table and everything on it that doesn't move: a faint ring of light on the floor, the table's shadow, the cloth
 * hanging over the edge in soft folds, the velvet top (lit where the candles are, darker in the middle, with its nap
 * and the creases where it was folded), a brass braid, the fringe with tassels. One static SVG, memoised on the
 * table's size: it isn't touched while the seats travel, and never repaints.
 */
const TableCloth = memo(function TableCloth({ g, prey, id }: { g: SeatLayout; prey?: boolean; id: string }) {
  const { lamp } = useGameTheme()
  const { cx, cy } = g
  const rx = g.rx - 4, ry = g.ry - 4
  const cloth = prey ? lamp.raised : SEANCE.cloth
  const lit = prey ? SEANCE.preyLit : SEANCE.clothLit
  const drape = prey ? lamp.night : SEANCE.drape
  const brass = prey ? chalkA(0.3) : SEANCE.fringe
  const tassel = prey ? chalkA(0.45) : SEANCE.tassel
  // the drape's hem: a scalloped edge 9–13 px outside the top
  const folds = 30
  const hem = Array.from({ length: 181 }, (_, k) => {
    const t = (k / 180) * Math.PI * 2
    const d = 10 + 2.4 * Math.cos(t * folds)
    return `${k ? 'L' : 'M'}${(cx + (rx + d) * Math.cos(t)).toFixed(1)} ${(cy + (ry + d) * Math.sin(t)).toFixed(1)}`
  }).join('') + 'z'
  const foldLines = ringPoints(cx, cy, rx, ry, folds, 0.5).map(p => {
    const ox = Math.cos(p.t), oy = Math.sin(p.t)
    return `M${(p.x + ox * 1).toFixed(1)} ${(p.y + oy * 1).toFixed(1)}l${(ox * 9).toFixed(1)} ${(oy * 9).toFixed(1)}`
  }).join('')
  const tassels = ringPoints(cx, cy, rx + 12, ry + 12, 22, 0.25)
  return (
    <svg aria-hidden width="100%" height="100%" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
      <defs>
        <radialGradient id={`${id}-floor`} cx="50%" cy="50%" r="50%">
          <stop offset="0.62" stopColor={prey ? 'rgba(120,240,230,0)' : 'rgba(255,170,80,0)'} />
          <stop offset="0.8" stopColor={prey ? 'rgba(120,240,230,.07)' : 'rgba(255,170,80,.08)'} />
          <stop offset="1" stopColor="rgba(255,170,80,0)" />
        </radialGradient>
        <radialGradient id={`${id}-top`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={cloth} />
          <stop offset="0.55" stopColor={cloth} />
          <stop offset="0.86" stopColor={lit} />
          <stop offset="0.97" stopColor={cloth} />
          <stop offset="1" stopColor={prey ? lamp.deep : SEANCE.clothEdge} />
        </radialGradient>
        <radialGradient id={`${id}-sheen`} cx="38%" cy="30%" r="45%">
          <stop offset="0" stopColor="rgba(255,220,200,.07)" />
          <stop offset="1" stopColor="rgba(255,220,200,0)" />
        </radialGradient>
        <pattern id={`${id}-nap`} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="2" r=".55" fill="rgba(255,255,255,.05)" />
          <circle cx="5" cy="5.5" r=".55" fill="rgba(0,0,0,.16)" />
          <circle cx="5.6" cy="1.2" r=".45" fill="rgba(0,0,0,.1)" />
          <circle cx="2.4" cy="5.8" r=".4" fill="rgba(255,255,255,.035)" />
        </pattern>
        <clipPath id={`${id}-clip`}><ellipse cx={cx} cy={cy} rx={rx} ry={ry} /></clipPath>
      </defs>
      {/* a faint ring of light on the floor round the table */}
      <ellipse cx={cx} cy={cy + 6} rx={rx + 70} ry={ry + 70} fill={`url(#${id}-floor)`} />
      {/* the table's shadow */}
      <ellipse cx={cx} cy={cy + 12} rx={rx + 12} ry={ry + 12} fill="rgba(0,0,0,.55)" />
      {/* the cloth over the edge: scalloped hem, folds */}
      <path d={hem} fill={drape} />
      <path d={foldLines} stroke="rgba(0,0,0,.4)" strokeWidth="2.2" strokeLinecap="round" />
      <path d={foldLines} stroke="rgba(255,200,190,.05)" strokeWidth="1" strokeLinecap="round" transform="translate(1.6 0)" />
      {/* the fringe: short strands all round the hem, then tassels */}
      <ellipse cx={cx} cy={cy} rx={rx + 12.5} ry={ry + 12.5} fill="none" stroke={brass} strokeWidth="4" strokeDasharray="0.9 1.5" />
      {tassels.map((p, k) => (
        <g key={k} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${((p.t * 180) / Math.PI - 90).toFixed(1)})`}>
          <circle cx="0" cy="0.4" r="1.9" fill={tassel} />
          <path d="M-1.2 2Q-3.2 6.6-2.6 9.2Q0 10.4 2.6 9.2Q3.2 6.6 1.2 2z" fill={tassel} opacity=".9" />
          <path d="M-1.2 3.4l-.6 5.4M0 3.4v6M1.2 3.4l.6 5.4" stroke="rgba(0,0,0,.28)" strokeWidth=".45" />
        </g>
      ))}
      {/* the top: velvet lit at the rim, its nap, a sheen, the creases where it was folded, the braid */}
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id}-top)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <rect x={cx - rx} y={cy - ry} width={rx * 2} height={ry * 2} fill={`url(#${id}-nap)`} />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id}-sheen)`} />
        <path d={`M${cx - rx} ${cy + 1}C${cx - rx / 2} ${cy - 3} ${cx + rx / 2} ${cy + 4} ${cx + rx} ${cy}`} stroke="rgba(0,0,0,.2)" strokeWidth="5" fill="none" />
        <path d={`M${cx - rx} ${cy - 2}C${cx - rx / 2} ${cy - 6} ${cx + rx / 2} ${cy + 1} ${cx + rx} ${cy - 3}`} stroke="rgba(255,215,200,.05)" strokeWidth="2" fill="none" />
        <path d={`M${cx + 1} ${cy - ry}C${cx - 3} ${cy - ry / 2} ${cx + 4} ${cy + ry / 2} ${cx} ${cy + ry}`} stroke="rgba(0,0,0,.18)" strokeWidth="5" fill="none" />
        <path d={`M${cx - 2} ${cy - ry}C${cx - 6} ${cy - ry / 2} ${cx + 1} ${cy + ry / 2} ${cx - 3} ${cy + ry}`} stroke="rgba(255,215,200,.045)" strokeWidth="2" fill="none" />
      </g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="rgba(0,0,0,.45)" strokeWidth="2" />
      <ellipse cx={cx} cy={cy} rx={rx - 8} ry={ry - 8} fill="none" stroke={brass} strokeWidth="2.2" strokeDasharray="2.6 1.6" />
      <ellipse cx={cx} cy={cy} rx={rx - 11.5} ry={ry - 11.5} fill="none" stroke={brass} strokeWidth=".7" opacity=".7" />
    </svg>
  )
}, (a, b) => a.prey === b.prey && a.id === b.id && a.g.cx === b.g.cx && a.g.cy === b.g.cy && a.g.rx === b.g.rx && a.g.ry === b.g.ry)

/** A few motes of dust drifting in the candlelight round the table (8 small dots, transform and opacity only). */
const Dust = memo(function Dust({ g }: { g: SeatLayout }) {
  const motes = [[-0.62, -0.7, 0], [0.55, -0.82, 1], [0.86, -0.1, 2], [-0.9, 0.2, 3], [-0.3, 0.92, 4], [0.4, 0.75, 5], [-0.75, -0.35, 6], [0.15, -1.08, 7]]
  return (
    <>
      {motes.map(([u, v, k]) => (
        <span key={k} aria-hidden className="pg-dust" style={{
          position: 'absolute', left: g.cx + u * (g.rx + 26), top: g.cy + v * (g.ry + 26), width: k % 3 ? 2 : 3, height: k % 3 ? 2 : 3, borderRadius: '50%',
          background: 'rgba(255,226,180,.7)', '--pg-k': k,
        } as CSSProperties} />
      ))}
    </>
  )
}, (a, b) => a.g.cx === b.g.cx && a.g.cy === b.g.cy && a.g.rx === b.g.rx && a.g.ry === b.g.ry)

// ── The cards ────────────────────────────────────────────────────────────────────────────────────
/** The small emblem inside each type's frame: a bell (Townsfolk), a key (Outsiders), a dagger (Minions), horns (Demon). */
const EMBLEM: Record<RoleType, string> = {
  townsfolk: 'M16 9.5c-3 0-4.6 2.4-4.6 5.4v3.6l-1.6 2.2h12.4l-1.6-2.2v-3.6c0-3-1.6-5.4-4.6-5.4zM14.6 22.6a1.6 1.6 0 0 0 2.8 0',
  outsider: 'M13.4 12.6a2.8 2.8 0 1 0 0 .1zM16 13h7m-2 0v2.6m-2.4-2.6v1.8',
  minion: 'M16 8.6v11.6m-3 0h6m-3 0v3.4m-1.2-15l1.2-1.4 1.2 1.4',
  demon: 'M10.5 10c.4 4 2.4 6 5.5 6s5.1-2 5.5-6M13 19.5l3 2.5 3-2.5',
}

/** A tarot face: parchment, a double frame with corner flourishes, the type's frame and emblem, the count. */
function CardFace({ c, w, h }: { c: RoleCount; w: number; h: number }) {
  const evil = c.type === 'minion' || c.type === 'demon'
  const col = evil ? SEANCE.evilInk : SEANCE.goodInk
  const s = w / 40
  return (
    <svg width={w} height={h} viewBox="0 0 40 58" style={{ display: 'block' }} aria-hidden>
      <rect x=".5" y=".5" width="39" height="57" rx="3.6" fill={SEANCE.card} stroke={SEANCE.cardFrame} strokeWidth="1" />
      <rect x="3" y="3" width="34" height="52" rx="1.6" fill="none" stroke={SEANCE.cardFrame} strokeWidth=".6" />
      {[[3, 3, 0], [37, 3, 90], [37, 55, 180], [3, 55, 270]].map(([x, y, a], k) => (
        <g key={k} transform={`translate(${x} ${y}) rotate(${a})`}>
          <path d="M0 6.2C0 2.8 2.8 0 6.2 0M1.8 4.4a2.6 2.6 0 0 1 2.6-2.6" stroke={SEANCE.cardFrame} strokeWidth=".7" fill="none" />
          <circle cx="3.4" cy="3.4" r=".8" fill={SEANCE.cardFrame} />
        </g>
      ))}
      <g transform="translate(9.6 4.6) scale(.65)">
        <path d={TYPE_FRAME[c.type]} fill="none" stroke={col} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        <path d={EMBLEM[c.type]} fill="none" stroke={col} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <text x="20" y="45.5" textAnchor="middle" fontFamily={T.tally.fontFamily as string} fontWeight={700} fontSize={s >= 1 ? 17 : 16} fill={SEANCE.ink}>{c.n}</text>
      <path d="M12 50.6h6.4m3.2 0H28" stroke={SEANCE.cardFrame} strokeWidth=".7" />
      <circle cx="20" cy="50.6" r="1" fill={col} />
    </svg>
  )
}

/** A card's back: deep purple, a brass lattice, a star in a ring, a crescent and a sun. */
function CardBack({ w, h }: { w: number; h: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={w} height={h} viewBox="0 0 40 58" style={{ display: 'block' }} aria-hidden>
      <defs>
        <pattern id={`${id}-lat`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0h6M0 0v6" stroke="rgba(194,163,94,.32)" strokeWidth=".7" />
        </pattern>
      </defs>
      <rect x=".5" y=".5" width="39" height="57" rx="3.6" fill={SEANCE.back} stroke="rgba(194,163,94,.7)" strokeWidth="1" />
      <rect x="3" y="3" width="34" height="52" rx="1.6" fill={`url(#${id}-lat)`} stroke="rgba(194,163,94,.55)" strokeWidth=".6" />
      <circle cx="20" cy="29" r="9" fill={SEANCE.back} stroke="rgba(194,163,94,.7)" strokeWidth=".8" />
      <path d="M20 21.6l1.9 4.5 4.6.4-3.5 3 1.1 4.6-4.1-2.5-4.1 2.5 1.1-4.6-3.5-3 4.6-.4z" fill="rgba(214,182,110,.85)" />
      <path d="M22 8.4a3.2 3.2 0 1 0 0 4.6 2.6 2.6 0 0 1 0-4.6z" fill="rgba(214,182,110,.7)" />
      <circle cx="20" cy="48.4" r="1.8" fill="none" stroke="rgba(214,182,110,.7)" strokeWidth=".7" />
    </svg>
  )
}

/** The Demon's card, face down: blood red, a darker lattice, its edges scorched black with an ember line along the
 *  burn, and the count glowing in a ring (HTML, so it stays crisp and can flare). */
function DemonBack({ w, h, n }: { w: number; h: number; n: number }) {
  const id = useId().replace(/:/g, '')
  // a ragged burn line inside the edge: points round the card, each pulled in by a fixed jitter (never changes)
  const J = [2.6, 4.1, 3.2, 5, 2.4, 3.8, 4.6, 2.9, 3.5, 4.8, 2.7, 3.3, 4.4, 2.2]
  const pts: string[] = []
  const per: [number, number][] = [[0, 0], [40, 0], [40, 58], [0, 58]]
  let j = 0
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = per[k], [bx, by] = per[(k + 1) % 4]
    const steps = Math.round(Math.hypot(bx - ax, by - ay) / 4)
    for (let st = 0; st < steps; st++) {
      const t = st / steps, x = ax + (bx - ax) * t, y = ay + (by - ay) * t
      const d = J[j++ % J.length]
      // pull toward the centre, more at the corners
      const corner = (st === 0 ? 1.6 : 1)
      const ix = x + Math.sign(20 - x) * (x === 0 || x === 40 ? d * corner : st === 0 ? d : 0)
      const iy = y + Math.sign(29 - y) * (y === 0 || y === 58 ? d * corner : st === 0 ? d : 0)
      pts.push(`${ix.toFixed(1)} ${iy.toFixed(1)}`)
    }
  }
  const burn = `M${pts.join('L')}z`
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      <svg width={w} height={h} viewBox="0 0 40 58" style={{ display: 'block' }} aria-hidden>
        <defs>
          <pattern id={`${id}-lat`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0h6M0 0v6" stroke={SEANCE.demonLattice} strokeWidth=".9" />
          </pattern>
          <clipPath id={`${id}-in`}><path d={burn} /></clipPath>
        </defs>
        <rect x=".5" y=".5" width="39" height="57" rx="3.6" fill={SEANCE.scorch} />
        <g clipPath={`url(#${id}-in)`}>
          <rect width="40" height="58" fill={SEANCE.demonBack} />
          <rect width="40" height="58" fill={`url(#${id}-lat)`} />
          <rect x="6" y="6" width="28" height="46" rx="1" fill="none" stroke="rgba(255,138,76,.35)" strokeWidth=".6" />
        </g>
        <path className="pg-scorch-glow" d={burn} fill="none" stroke={SEANCE.ember} strokeWidth=".8" opacity=".55" />
        <path d="M5 2.4l2 3M33.4 55.6l1.6-3M2.6 40l3 1" stroke="rgba(0,0,0,.6)" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      <span className="pg-ember" style={{
        position: 'absolute', left: '50%', top: '50%', width: 26, height: 26, marginLeft: -13, marginTop: -13, borderRadius: '50%',
        background: SEANCE.demonBack, boxShadow: `0 0 0 1.5px ${SEANCE.ember}, 0 0 10px rgba(255,120,60,.45)`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', ...T.tally, fontSize: 18, lineHeight: 1, color: SEANCE.ember,
      }}>{n}</span>
    </div>
  )
}

/**
 * One card that can turn over (#S5). When `from` is given (what it showed before), that face turns away on the card's
 * long axis (perspective, 320 ms, lifting a little) and the new face turns in after it (320 ms). Only the faces in
 * play are drawn, each with its own perspective, so nothing depends on backface-visibility (which an ancestor's
 * opacity, the deal or the Start veil, would flatten). The tilt sits on the wrapper outside.
 */
function TurnCard({ w, h, face, from, turnKey, delay }: { w: number; h: number; face: ReactNode; from: ReactNode | null; turnKey: string; delay: number }) {
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      {from && <div key={`o-${turnKey}`} className="pg-tarot-out" style={{ position: 'absolute', left: 0, top: 0, animationDelay: `${delay}ms` }}>{from}</div>}
      <div key={`i-${turnKey}`} className={from ? 'pg-tarot-in' : undefined} style={{ position: 'relative', animationDelay: `${delay + 320}ms` }}>{face}</div>
    </div>
  )
}

/**
 * The counts as four tarot cards laid two by two on the cloth (tilted −5, 4, 3, −4°): Townsfolk, Outsiders and Minions
 * face up, the Demon's face down, scorched and smouldering (its ember breathes, smoke curls off it). A count that
 * changes turns its card over; at 5 players all four turn up in turn; under 5 they lie face down with the note
 * (`noteApart`: the caller draws the note itself). `entering`: they're dealt onto the table as the scene comes up.
 */
export function TarotCounts({ counts, pending, compact, tight, entering, noteApart }: { counts: RoleCount[] | null; pending: string; compact?: boolean; tight?: boolean; entering?: boolean; noteApart?: boolean }) {
  const w = compact ? 34 : tight ? 38 : 40, h = compact ? 48 : tight ? 54 : 58
  const types: RoleType[] = ['townsfolk', 'outsider', 'minion', 'demon']
  const label: Record<RoleType, string> = { townsfolk: 'Townsfolk', outsider: 'Outsiders', minion: 'Minions', demon: 'Demon' }
  // what each card shows; when that changes the card turns over. The turn is remembered with the value it was
  // decided for, because this re-renders every frame while the seats travel (the class must stay put meanwhile).
  const turns = useRef<Record<string, { now: string; from: ReactNode | null; delay: number }>>({})
  const faces = useRef<Record<string, ReactNode>>({})
  const shown: Record<string, string> = {}
  types.forEach(t => { const c = counts?.find(x => x.type === t); shown[t] = c ? String(c.n) : 'x' })
  return (
    <div data-part="cards" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(2, ${compact || tight ? 58 : 60}px)`, columnGap: compact ? 4 : 6, rowGap: compact ? 0 : 2, alignItems: 'start' }}>
        {types.map((t, k) => {
          const c = counts?.find(x => x.type === t) ?? null
          const text = c ? (c.n === 1 ? c.one : c.many) : label[t]
          const tilt = [-5, 4, 3, -4][k]
          const now = shown[t]
          const rec = turns.current[t]
          if (!rec) turns.current[t] = { now, from: null, delay: 0 }
          else if (rec.now !== now) turns.current[t] = { now, from: faces.current[t] ?? null, delay: rec.now === 'x' ? k * 90 : 0 }
          const { from, delay } = turns.current[t]
          const face = t === 'demon' ? (c ? <DemonBack w={w} h={h} n={c.n} /> : <CardBack w={w} h={h} />) : (c ? <CardFace c={c} w={w} h={h} /> : <CardBack w={w} h={h} />)
          faces.current[t] = face
          return (
            <div key={t} role={c ? 'img' : undefined} aria-label={c ? `${c.n} ${text}` : undefined} data-part={`card-${t}`}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, transform: `translateY(${k % 2 ? 3 : 0}px)` }}>
              {/* the deal (entering) and the tilt each sit on their own wrapper: the turn owns the flipper's transform */}
              <div className={entering ? 'pg-card-deal' : undefined} style={{ '--pg-k': k } as CSSProperties}>
                <div style={{ transform: `rotate(${tilt}deg)`, position: 'relative' }}>
                  {t === 'demon' && c && (
                    <svg aria-hidden width="34" height="40" viewBox="0 0 34 40" style={{ position: 'absolute', left: w / 2 - 17, top: -32, overflow: 'visible', pointerEvents: 'none' }}>
                      <path className="pg-demon-smoke" d="M17 38c-3-4 3-7 0-11s3-7 0-11-3-7 0-11" stroke={SEANCE.smoke} strokeWidth="1.7" fill="none" strokeLinecap="round" />
                      <path className="pg-demon-smoke pg-demon-smoke--2" d="M20 38c3-3-2-6 1-10s-1-6 1-9" stroke={SEANCE.smoke} strokeWidth="1.2" fill="none" strokeLinecap="round" />
                    </svg>
                  )}
                  {t === 'demon' && c && <span aria-hidden className="pg-demon-glow" style={{ position: 'absolute', left: -10, top: -10, width: w + 20, height: h + 20, borderRadius: 14, background: 'radial-gradient(closest-side, rgba(255,110,50,.5), rgba(255,110,50,0))', opacity: 0 }} />}
                  <TurnCard w={w} h={h} face={face} from={from} turnKey={`${t}-${now}`} delay={delay} />
                </div>
              </div>
              {c && <span aria-hidden style={{ ...T.small, fontSize: 12, lineHeight: '14px', fontWeight: 560, color: t === 'demon' ? C.chalk : chalkA(0.85), whiteSpace: 'nowrap' }}>{text}</span>}
            </div>
          )
        })}
      </div>
      {!counts && !noteApart && <p style={{ ...T.small, color: chalkA(0.85), margin: '2px 0 0', textAlign: 'center', maxWidth: 200 }}>{pending}</p>}
    </div>
  )
}

/**
 * True once `value` has changed since the component mounted, and from then on. The script change animates both ways
 * (a lobby opened on Trouble Brewing, switched to Bad Moon Rising and back), but not on the first paint.
 */
function useChangedSinceMount<T>(value: T): boolean {
  const [last, setLast] = useState(value)
  const [changed, setChanged] = useState(false)
  if (value !== last) { setLast(value); setChanged(true) }
  return changed || value !== last
}

// ── The deck (the script) ────────────────────────────────────────────────────────────────────────
/** The deck the cards came from, lying on the cloth: a card box 132 × 46 (compact 120 × 40) in the script's colour
 *  with a brass double inlay and brass corners, the title in Cinzel 16 brass on two lines (Prey: Bodoni, Chalk), two
 *  loose cards under it. When the script changes, the loose cards fan out and the box drops back on them (#S6).
 *  The host's is a button with a Chalk chevron badge; everyone else's is a picture. */
export function Deck({ script, onClick, compact }: { script: BotcScript; onClick?: () => void; compact?: boolean }) {
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const w = compact ? 120 : 132, h = compact ? 40 : 46
  const [a, b] = SCRIPT_TITLE[script]
  const bg = script === 'badMoonRising' ? SEANCE.deckBMR : script === 'troubleBrewing' ? SEANCE.deckTB : lamp.deep
  const shuffle = useChangedSinceMount(script)
  const brass = ct ? CLOCKTOWER.brassA : chalkA(0.2)
  const corner = (k: number) => (
    <svg key={k} aria-hidden width="9" height="9" viewBox="0 0 9 9" style={{ position: 'absolute', left: k % 2 ? undefined : 2, right: k % 2 ? 5 : undefined, top: k < 2 ? 2 : undefined, bottom: k < 2 ? undefined : 2, transform: `rotate(${[0, 90, 270, 180][k]}deg)` }}>
      <path d="M0 0h8L0 8z" fill={ct ? 'rgba(194,163,94,.75)' : chalkA(0.3)} />
    </svg>
  )
  const face = (
    <span key={script} className={shuffle ? 'pg-deck pg-deck--shuffle' : 'pg-deck'} style={{ position: 'relative', display: 'block', width: w, height: h + 4 }}>
      {/* the loose cards under the box */}
      <span aria-hidden className="pg-deck-card pg-deck-card--a" style={{ position: 'absolute', left: 6, top: 3, width: w - 10, height: h - 1, borderRadius: 4, background: SEANCE.card, boxShadow: `inset 0 0 0 1px ${SEANCE.cardFrame}, 0 2px 0 ${inkA(0.45)}` }} />
      <span aria-hidden className="pg-deck-card pg-deck-card--b" style={{ position: 'absolute', left: 3, top: 4, width: w - 4, height: h, borderRadius: 4, background: SEANCE.back, boxShadow: `inset 0 0 0 1px rgba(194,163,94,.6), 0 2px 0 ${inkA(0.45)}` }} />
      <span className="pg-deck-box" style={{
        position: 'absolute', left: 0, top: 0, width: w - 3, height: h, borderRadius: 5, background: bg,
        boxShadow: `inset 0 0 0 3px ${bg}, inset 0 0 0 4px ${brass}, inset 0 0 0 6px ${bg}, inset 0 0 0 6.6px ${ct ? 'rgba(194,163,94,.35)' : chalkA(0.12)}, 0 2px 0 ${inkA(0.5)}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {[0, 1, 2, 3].map(corner)}
        <span style={{ ...(ct ? DISPLAY.cinzel : DISPLAY.bodoni), fontWeight: 700, fontSize: 16, lineHeight: b ? '17px' : '20px', color: ct ? CLOCKTOWER.brass : C.chalk, textAlign: 'center' }}>
          {a}{b && <><br />{b}</>}
        </span>
      </span>
      {onClick && (
        <span aria-hidden style={{ position: 'absolute', right: -8, bottom: -6, width: 22, height: 22, borderRadius: '50%', background: C.chalk, color: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 0 2px ${SEANCE.cloth}` }}>
          <Icon name="down" size={14} strokeWidth={2.4} />
        </span>
      )}
    </span>
  )
  const label = `Script: ${SCRIPT_TITLE[script].join(' ').trim()}`
  if (!onClick) return <div role="img" aria-label={label} data-part="deck" style={{ flex: 'none' }}>{face}</div>
  return (
    <button type="button" className="pg-focus pg-press-soft" onClick={onClick} aria-label={`${label}. Change script`} aria-haspopup="dialog" data-part="deck"
      style={{ padding: 0, border: 0, background: 'transparent', borderRadius: 6, flex: 'none', touchAction: 'manipulation', cursor: 'pointer' }}>
      {face}
    </button>
  )
}

/** The script sheet: the two decks side by side (each a box ≤ 150 × 180 with its emblem and title); tap one to take it
 *  (it lifts 8 px and gets a Chalk ring) and the sheet closes. */
export function DeckSheet({ value, onChange, onClose }: { value: BotcScript; onChange: (s: BotcScript) => void; onClose: () => void }) {
  const opts: { value: BotcScript; note: string }[] = [
    { value: 'troubleBrewing', note: 'The first script. Start here.' },
    { value: 'badMoonRising', note: 'More deaths, more ways to die.' },
  ]
  return (
    <Sheet title="Script" onClose={onClose}>
      <div role="radiogroup" aria-label="Script" style={{ display: 'flex', gap: 14, padding: '16px 0 8px', alignItems: 'flex-end' }}>
        {opts.map(o => {
          const on = o.value === value
          const [a, b] = SCRIPT_TITLE[o.value]
          const bg = o.value === 'badMoonRising' ? SEANCE.deckBMR : SEANCE.deckTB
          return (
            <button key={o.value} type="button" role="radio" aria-checked={on} className="pg-focus"
              onClick={() => { onChange(o.value); onClose() }}
              style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 0, background: 'transparent', touchAction: 'manipulation', borderRadius: 8 }}>
              <span style={{
                position: 'relative', width: '100%', maxWidth: 150, height: 180, borderRadius: 8, background: bg,
                boxShadow: `inset 0 0 0 6px ${bg}, inset 0 0 0 7px ${CLOCKTOWER.brassA}, inset 0 0 0 10px ${bg}, inset 0 0 0 10.6px rgba(194,163,94,.35), 5px 5px 0 ${SEANCE.card}, 5px 7px 0 ${inkA(0.4)}${on ? `, 0 0 0 3px ${CLOCKTOWER.raised}, 0 0 0 5px ${C.chalk}` : ''}`,
                transform: on ? 'translateY(-8px)' : undefined, transition: 'transform 200ms var(--pg-ease-out, ease)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
              }}>
                <Icon name={o.value === 'badMoonRising' ? 'badMoonRising' : 'clocktower'} size={28} color={CLOCKTOWER.brass} strokeWidth={1.5} />
                <span style={{ ...DISPLAY.cinzel, fontWeight: 700, fontSize: 18, lineHeight: '22px', color: CLOCKTOWER.brass, textAlign: 'center' }}>{a}<br />{b}</span>
              </span>
              <span style={{ ...T.small, color: C.smoke, textAlign: 'center' }}>{o.note}</span>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

// ── The screen ───────────────────────────────────────────────────────────────────────────────────
export interface SeanceLobbyProps {
  code: string
  seats: SquareSeat[]
  openSeats: number
  /** the players present (connected) */
  joined: number
  rangeText: string
  isHost: boolean
  hostName?: string
  onExit: () => void
  onReorder?: (from: number, to: number) => void
  onTap?: (id: string) => void
  script: BotcScript
  /** host, not Prey: tap the deck to change the script */
  onScript?: () => void
  counts: RoleCount[] | null
  pendingNote: string
  hint: string
  start?: { label: string; onClick: () => void; disabled?: boolean }
  error?: string | null
  /** Start: the gust, the planchette to GOOD BYE, the ember, the dark (keyframes; plays when it turns true) */
  starting?: boolean
  /** SeanceStart only: no tray, no exit button, no entrance */
  still?: boolean
}

/**
 * The lobby: Clocktower's séance (round 9), or Prey's (round 8's, kept as it is: SeancePrey.tsx). Same props for both.
 */
export function SeanceLobby(p: SeanceLobbyProps) {
  const { lamp } = useGameTheme()
  return lamp.display === 'cinzel' ? <ClocktowerSeance {...p} /> : <PreySeanceLobby {...p} />
}

/**
 * Clocktower's screen (spec/seance2-geometry.md): top strip · the spirit board · "{n} joined" and the deck · the table
 * (the rest) · the tray. Nothing scrolls. On short phones a start error takes the joined row instead of growing the
 * tray. (The `prey` branches below are kept so the drawing could serve Prey too; today Prey uses SeancePrey.tsx.)
 */
function ClocktowerSeance(p: SeanceLobbyProps) {
  const { lamp } = useGameTheme()
  const prey = lamp.display !== 'cinzel'
  const compact = useCompactLobby()
  const ev = useSeanceEvents(p.seats)
  const entering = useEntering(!p.still)
  const uid = useId().replace(/:/g, '')
  const slots = circleSeats(ev.seats, p.openSeats)
  // Bigger on the phone: the seats and candles scale up, most when the table is small
  const n = slots.length
  const seatScale = (n <= 6 ? 1.25 : n <= 12 ? 1.2 : 1.15) - (compact ? 0.08 : 0)
  const candleScale = compact ? 1.3 : 1.4
  const newest = useArrivalLine(p.seats)
  const errorUp = compact && !!p.error
  const cloth = prey ? SEANCE.preyLit : SEANCE.clothLit
  const moonTurned = useChangedSinceMount(p.script)
  const stateOf = (slot: CircleSlot): CandleState => {
    if (slot.kind === 'open') return 'unlit'
    const s = slot.seat
    if (s.leaving) return 'out'
    if (s.away) return 'guttering'
    if (ev.arriving.has(s.id)) return 'lighting'
    if (ev.returning.has(s.id)) return 'relit'
    return 'lit'
  }
  const scene = ['pg-seance', entering ? 'pg-seance-enter' : '', p.starting ? 'pg-seance-start' : ''].filter(Boolean).join(' ')
  return (
    <Screen fixedHeight>
      <div className={scene} style={{ display: 'contents' }}>
        <TopStrip phase="Lobby" right={p.still ? undefined : <IconButton icon="leave" secondary label={p.isHost ? 'Close room' : 'Leave room'} onClick={p.onExit} />} />
        <SpiritBoard code={p.code} compact={compact} prey={prey} hint={p.hint || undefined} entering={entering} starting={p.starting}
          visit={!entering && ev.latest && ev.arriving.has(ev.latest.id) ? ev.latest : null} />
        {errorUp ? (
          <div data-part="status" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px 0' }}>
            <div role="alert" style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
              <Icon name="alert" size={18} color={C.evil} strokeWidth={2} />
              <span style={{ ...T.small, color: C.chalk }}>{p.error}</span>
            </div>
            <Deck script={p.script} onClick={p.starting ? undefined : p.onScript} compact />
          </div>
        ) : (
          <div data-part="status" style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: compact ? '12px 16px 0' : '12px 16px 0' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...T.label, fontWeight: 620, color: C.chalk, whiteSpace: 'nowrap' }}>{p.joined} joined</div>
              <div style={{ ...T.small, color: C.smoke }}>{p.rangeText}</div>
            </div>
            <Deck script={p.script} onClick={p.starting ? undefined : p.onScript} compact={compact} />
          </div>
        )}
        <span className="pg-sr" aria-live="polite">{newest}</span>
        <SeatRing
          slots={slots}
          onReorder={p.starting || ev.leaving ? undefined : p.onReorder}
          onTap={p.starting ? undefined : p.onTap}
          scale={seatScale}
          accent={prey ? lamp.accent : SEANCE.flame}
          behind={cloth}
          under={(g, pos) => {
            const candles = slots.map((slot, i) => {
              const q = pos[i]
              const dx = g.cx - q.x, dy = g.cy - q.y, l = Math.hypot(dx, dy) || 1
              const inward = { x: dx / l, y: dy / l }
              const off = candleOffset(g.tokenSize, inward.y, seatScale, candleScale)
              return { x: q.x + inward.x * off, y: q.y + inward.y * off, state: stateOf(slot), key: slot.kind === 'player' ? slot.seat.id : slot.key }
            })
            return (
              <>
                <TableCloth g={g} prey={prey} id={`${uid}-cloth`} />
                {/* each candle's light on the cloth: pre-drawn radials, overlapping between neighbours; they breathe */}
                {candles.map((c, i) => (
                  <span key={c.key} aria-hidden className={`pg-pool pg-pool--${c.state}`} style={{
                    position: 'absolute', left: 0, top: 0, width: 150, height: 126, marginLeft: -75, marginTop: -63, borderRadius: '50%',
                    transform: `translate(${c.x}px, ${c.y + 4}px)`, '--pg-i': i,
                  } as CSSProperties}>
                    <span className="pg-pool-light" style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: `radial-gradient(closest-side, ${prey ? 'rgba(80,230,220,.1)' : SEANCE.pool}, ${prey ? 'rgba(80,230,220,.04)' : 'rgba(255,150,60,.09)'} 55%, rgba(255,150,60,0))` }} />
                  </span>
                ))}
                {/* Bad Moon Rising: moonlight comes over the table */}
                <span key={`moon-${p.script}`} aria-hidden className={p.script === 'badMoonRising' ? (moonTurned ? 'pg-moon pg-moon--in' : 'pg-moon') : moonTurned ? 'pg-moon pg-moon--out' : 'pg-moon pg-moon--off'} style={{
                  position: 'absolute', left: g.cx - g.rx - 30, top: g.cy - g.ry - 30, width: (g.rx + 30) * 2, height: (g.ry + 30) * 2, borderRadius: '50%',
                  background: `radial-gradient(ellipse at 30% 20%, ${SEANCE.moon}, rgba(120,150,240,.09) 50%, rgba(120,150,240,0) 78%)`,
                }} />
                <Dust g={g} />
              </>
            )
          }}
          seatDecor={d => {
            const slot = d.slot
            const st = stateOf(slot)
            const off = candleOffset(d.S, d.inward.y, seatScale, candleScale)
            const id = slot.kind === 'player' ? slot.seat.id : slot.key
            return (
              <>
                <Chair x={d.x} y={d.y} inward={d.inward} S={d.S} prey={prey} leaving={st === 'out'} />
                <Candle id={id} state={st} i={d.index} x={d.x + d.inward.x * off} y={d.y + d.inward.y * off} prey={prey} scale={candleScale} />
              </>
            )
          }}
          center={pool => (
            // nudged down a little: the top seats' candles hang lower than the bottom seats' (their names are under them).
            // Under 5 the cards are face down and the note goes under them at its own size (the group is lifted to
            // make room above your candle); the scaled group's layout box doesn't grow, hence the note's margin.
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', transform: p.counts ? `translateY(${n >= 13 ? 8 : 6}px)` : 'translateY(-14px)' }}>
              <div style={{ transform: `scale(${compact ? 1.18 : 1.36})` }}>
                <TarotCounts counts={p.counts} pending={p.pendingNote} compact={pool.h < 200} tight={n >= 13} entering={entering} noteApart />
              </div>
              {!p.counts && <p style={{ ...T.small, color: chalkA(0.85), margin: `${compact ? 12 : 24}px 0 0`, textAlign: 'center', maxWidth: 180 }}>{p.pendingNote}</p>}
            </div>
          )}
        />
        {p.still && (
          // Start: the dark takes the table. A vignette closes in round it, then black, over everything (#S8)
          <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 6, pointerEvents: 'none', overflow: 'hidden' }}>
            <span className="pg-seance-vignette" style={{ position: 'absolute', left: '-30%', top: '-5%', width: '160%', height: '120%', opacity: 0,
              background: 'radial-gradient(closest-side at 50% 60%, rgba(5,2,8,0) 35%, rgba(5,2,8,.9) 80%, #050208)' }} />
            <span className="pg-seance-dark" style={{ position: 'absolute', inset: 0, background: '#050208', opacity: 0 }} />
          </div>
        )}
        {!p.still && <ListingRow style={{ padding: '0 16px', flex: 'none' }} />}
        {!p.still && (
          <ActionTray safeBottom>
            {p.error && !errorUp && (
              <div role="alert" style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                <Icon name="alert" size={18} color={C.evil} strokeWidth={2} />
                <span style={{ ...T.small, color: C.chalk }}>{p.error}</span>
              </div>
            )}
            {p.isHost && p.start
              ? <PrimaryButton label={p.start.label} onClick={p.start.onClick} disabled={p.start.disabled} />
              : <WaitingTray names={p.hostName ? [p.hostName] : []} label={p.hostName ? `Waiting for ${p.hostName} to start` : 'Waiting for the host to start'} />}
          </ActionTray>
        )}
        {p.still && <div style={{ height: 'calc(80px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', flex: 'none' }} />}
      </div>
    </Screen>
  )
}

/**
 * Start, on every phone (#S8): the reveal opens with the séance still over it (StartVeil). A gust runs round the table
 * from your seat and snuffs the candles one by one (55 ms apart from 200 ms; each flame leans, then goes out, the wick
 * glows and smoke rises); the planchette slides to GOOD BYE; the Demon's card burns its ember bright; the dark closes
 * over the table; at 1900 ms the veil fades (400 ms) and the card deals into the pool (.pg-after-start delays the deal).
 */
export function SeanceStart({ onDone, children }: { onDone: () => void; children: (starting: boolean) => ReactNode }) {
  const { lamp, flavor } = useGameTheme()
  const [starting, setStarting] = useState(false)
  // mount as the lobby was, then start on the next frame so every candle begins lit
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setStarting(true)))
    return () => window.cancelAnimationFrame(raf)
  }, [])
  const done = useCallback(onDone, [onDone])
  return (
    <StartVeil onDone={done} duration={lamp.display === 'cinzel' ? SEANCE_START.duration : SEANCE_START.prey.duration} background={flavor?.id === 'botc' ? CLOCKTOWER.SKY.lobby.css : lamp.table}>
      {children(starting)}
    </StartVeil>
  )
}
