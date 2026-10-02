// Clocktower's lobby, round 8 (final_A/lobby2/HANDOFF_LOBBY2.md §4): "The séance".
// Seen from above: a round table under a velvet cloth. Every seat has a candle, lit as its player sits down; the room
// code is written on a spirit board with its planchette; the role counts are tarot cards dealt in the middle, the
// Demon's face down and smouldering; the script is the deck they came from. Start: a draught snuffs the candles one by
// one round the circle, the Demon's embers flare, and the reveal deals your card out of the dark.
//
// Exports
//   SeanceLobby        the whole screen (Clocktower and Prey)
//   SpiritBoard        the room code on a parchment spirit board (YES · Room code · NO, the code, the numerals)
//   Candle             one seat's candle: unlit, lighting (an arrival), lit (flickers), guttering (away), snuffed (Start)
//   TarotCounts        the four counts as cards; the Demon's face down with an ember numeral
//   Deck               the script as a card deck on the cloth (the host taps it)
//   DeckSheet          the two decks side by side; tap one to take it
//   SeanceStart        the Start moment, played over the reveal on every phone (StartVeil + the scene, snuffing)
//   SEANCE             the palette
import { useCallback, useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { C, T, chalkA, inkA, CLOCKTOWER, DISPLAY } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { Icon } from '../../design/icons'
import { Screen, TopStrip, IconButton, ActionTray, PrimaryButton, WaitingTray, RoomCode, Sheet } from '../../design/components'
import type { BotcScript } from '../../types/game'
import { SeatRing, StartVeil, circleSeats, useArrivalLine, useCompactLobby } from './SeatRing'
import type { SquareSeat } from './SeatRing'
import { TYPE_FRAME } from './lobbyCircleLayout'
import type { RoleCount, RoleType } from './lobbyCircleLayout'

// ── Palette ──────────────────────────────────────────────────────────────────────────────────────
/** The séance's own materials. Ratios are the text drawn on that surface. */
export const SEANCE = {
  cloth: '#3B0E1A',        // oxblood velvet over the table. Chalk 13.9 · chalk .85 10.6
  clothEdge: '#22070F',    // the cloth's hem, the table's shadow
  fringe: 'rgba(194,163,94,.55)', // brass fringe round the hem (decorative)
  wax: '#EADFC4',          // candle wax
  waxShade: '#BCA981',
  wick: '#2A1A12',
  flame: '#FFB347',        // candle flame (decorative; never next to "You")
  flameCore: '#FFF1C4',
  glow: 'rgba(255,170,70,.30)', // the light a candle throws on the cloth (a small radial, no blur)
  smoke: 'rgba(214,204,192,.55)',
  board: '#D8C49A',        // the spirit board's parchment. ink 10.2 · inkSoft 5.4
  boardFrame: '#6E4B2E',   // its wooden frame
  ink: '#2B1A10',
  inkSoft: '#5E4328',
  planchette: '#8A5A34',
  planchetteLens: 'rgba(255,241,196,.55)',
  card: '#EEE3C9',         // a tarot card's face. ink 13.9
  cardFrame: '#8C7148',
  goodInk: '#2F5E9E',      // the good frame on a card face (non-text, 5.3 on card)
  evilInk: '#A92E24',      // = C.evilOnBone, the evil frame on a card face
  demonBack: '#4E0A14',    // the Demon's card, face down
  demonLattice: '#8E1B24',
  ember: '#FF8A4C',        // the ember numeral on the Demon's back: 5.4 on demonBack, 21 px bold
  emberHot: '#FFD08A',
  back: '#1F1530',         // any other face-down card (before 5 players): brass lattice on it
  deckTB: '#14291F',       // Trouble Brewing's deck box. brass Cinzel 6.4
  deckBMR: '#1A2548',      // Bad Moon Rising's deck box. brass Cinzel 6.2
} as const

/** Start: how long the veil stays over the reveal, and when the card deals (the veil fades over its last 400 ms). */
export const SEANCE_START = { duration: 1700, dealAt: 1300, snuffStep: 70 } as const

const SCRIPT_TITLE: Record<BotcScript, [string, string]> = {
  troubleBrewing: ['Trouble', 'Brewing'],
  badMoonRising: ['Bad Moon', 'Rising'],
  prey: ['Prey', ''],
}

// ── The spirit board ─────────────────────────────────────────────────────────────────────────────
/** Parchment in a wooden frame: "Room code", the code in ink (T.code 44, no Share button), then the hint in ink ("Drag a player to change their seat."), or the numerals 1–0 when there's no hint (the
 *  Start veil). The planchette rests on its lower right. */
export function SpiritBoard({ code, compact, prey, hint, starting }: { code: string; compact?: boolean; prey?: boolean; hint?: string; starting?: boolean }) {
  const { lamp } = useGameTheme()
  const face = prey ? lamp.raised : SEANCE.board
  const ink = prey ? C.chalk : SEANCE.ink
  const soft = prey ? chalkA(0.75) : SEANCE.inkSoft
  return (
    <div data-part="board" style={{ position: 'relative', margin: '8px 16px 0', flex: 'none' }}>
      <div style={{ background: face, borderRadius: 10, boxShadow: `inset 0 0 0 4px ${prey ? lamp.wood : SEANCE.boardFrame}, 0 3px 0 ${inkA(0.45)}`, padding: compact ? '8px 16px 8px' : '9px 16px 6px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', height: 18 }}>
          <span style={{ ...T.label, lineHeight: '18px', color: soft }}>Room code</span>
        </div>
        <div style={{ marginTop: 2, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><RoomCode code={code} tone={prey ? 'chalk' : 'ink'} ink={ink} centered noShare /></div>
        {hint ? (
          <div style={{ ...T.small, fontSize: 12, lineHeight: '16px', color: soft, textAlign: 'center' }}>{hint}</div>
        ) : !compact && (
          <div aria-hidden style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 34px 0 2px', ...T.small, fontSize: 12, lineHeight: '14px', letterSpacing: '0.1em', color: soft, opacity: 0.8 }}>
            {'1234567890'.split('').map(d => <span key={d}>{d}</span>)}
          </div>
        )}
      </div>
      {/* the planchette, resting on the frame's lower right */}
      <svg aria-hidden className={starting ? 'pg-planchette pg-planchette-go' : 'pg-planchette'} width="40" height="44" viewBox="0 0 40 44" style={{ position: 'absolute', right: -12, bottom: -22, transform: 'rotate(-18deg)' }}>
        <path d="M20 2C33 2 38 14 36 24c-2 9-9 16-16 18C13 40 6 33 4 24 2 14 7 2 20 2z" fill={prey ? lamp.deep : SEANCE.planchette} stroke={inkA(0.5)} strokeWidth="1" />
        <circle cx="20" cy="17" r="6.5" fill={SEANCE.planchetteLens} stroke={inkA(0.55)} strokeWidth="1.5" />
      </svg>
    </div>
  )
}

// ── Candles ──────────────────────────────────────────────────────────────────────────────────────
export type CandleState = 'unlit' | 'lit' | 'lighting' | 'guttering'

/** One candle, drawn in three-quarter view (wax 10 × 15 with an elliptical top, a wick, a teardrop flame 7 × 12 and a
 *  36 px glow). `i` staggers the idle flicker and the Start snuff (via --pg-i). */
export function Candle({ state, i, x, y, prey, scale = 1 }: { state: CandleState; i: number; x: number; y: number; prey?: boolean; scale?: number }) {
  const { lamp } = useGameTheme()
  const flame = prey ? lamp.accent : SEANCE.flame
  const lit = state !== 'unlit'
  return (
    <div className={`pg-candle pg-candle--${state}`} style={{ position: 'absolute', left: x - 18, top: y - 26, width: 36, height: 40, '--pg-i': i, transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: '18px 26px' } as CSSProperties}>
      {lit && <span className="pg-candle-glow" style={{ position: 'absolute', left: 0, top: 4, width: 36, height: 36, borderRadius: '50%', background: `radial-gradient(closest-side, ${prey ? 'rgba(71,214,207,.28)' : SEANCE.glow}, rgba(0,0,0,0))`, opacity: state === 'guttering' ? 0.35 : 1 }} />}
      <svg width="36" height="40" viewBox="0 0 36 40" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        <path d="M13 22v12a5 2 0 0 0 10 0V22z" fill={SEANCE.wax} />
        <path d="M20 22v12.6a5 2 0 0 0 3-.6V22z" fill={SEANCE.waxShade} />
        <ellipse cx="18" cy="22" rx="5" ry="2" fill={SEANCE.waxShade} />
        <path d="M18 21.4v-3" stroke={SEANCE.wick} strokeWidth="1.2" strokeLinecap="round" />
        {lit && (
          <g className="pg-flame" style={{ transformOrigin: '18px 19px', opacity: state === 'guttering' ? 0.55 : 1 }}>
            <path d="M18 6c3 4.5 4 7.5 4 9.5a4 4 0 0 1-8 0C14 13.5 15 10.5 18 6z" fill={flame} />
            <path d="M18 11c1.4 2 1.9 3.4 1.9 4.5a1.9 1.9 0 0 1-3.8 0c0-1.1.5-2.5 1.9-4.5z" fill={prey ? C.chalk : SEANCE.flameCore} />
          </g>
        )}
        {/* the smoke that rises when it's snuffed (Start) */}
        <path className="pg-smoke" d="M18 16c-2-3 2-5 0-8s2-5 0-8" stroke={SEANCE.smoke} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0" />
      </svg>
    </div>
  )
}

/** How far in from its seat a candle stands (on the line to the centre); top-half seats' candles sit further in,
 *  clear of the name under the token. The candle is drawn behind the token, so its foot can sit close to it. */
function candleOffset(S: number, inwardY: number, seatScale: number, candleScale: number) {
  return S / 2 + 11 * candleScale + (inwardY > 0.3 ? 16 * seatScale * inwardY : 0)
}

// ── The cards ────────────────────────────────────────────────────────────────────────────────────

function CardFace({ c, w, h }: { c: RoleCount; w: number; h: number }) {
  const evil = c.type === 'minion'
  return (
    <div style={{ position: 'relative', width: w, height: h, borderRadius: 5, background: SEANCE.card, boxShadow: `inset 0 0 0 2px ${SEANCE.card}, inset 0 0 0 3px ${SEANCE.cardFrame}, 0 2px 0 ${inkA(0.45)}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      <svg width={w * 0.34} height={w * 0.34} viewBox="0 0 32 32" aria-hidden>
        <path d={TYPE_FRAME[c.type]} fill="none" stroke={evil ? SEANCE.evilInk : SEANCE.goodInk} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span style={{ ...T.tally, fontSize: w >= 40 ? 21 : 18, lineHeight: 1, color: SEANCE.ink }}>{c.n}</span>
    </div>
  )
}

function CardBack({ w, h, demon, n }: { w: number; h: number; demon?: boolean; n?: number }) {
  const bg = demon ? SEANCE.demonBack : SEANCE.back
  const lat = demon ? SEANCE.demonLattice : 'rgba(194,163,94,.45)'
  return (
    <div style={{
      position: 'relative', width: w, height: h, borderRadius: 5, overflow: 'hidden',
      background: `repeating-linear-gradient(45deg, ${lat} 0 1.2px, transparent 1.2px 8px), repeating-linear-gradient(-45deg, ${lat} 0 1.2px, transparent 1.2px 8px), ${bg}`,
      boxShadow: `inset 0 0 0 3px ${bg}, inset 0 0 0 4px ${demon ? SEANCE.ember : 'rgba(194,163,94,.6)'}, 0 2px 0 ${inkA(0.45)}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {demon && n != null && (
        <span className="pg-ember" style={{ position: 'relative', width: 26, height: 26, borderRadius: '50%', background: SEANCE.demonBack, boxShadow: `0 0 0 1.5px ${SEANCE.ember}`, display: 'flex', alignItems: 'center', justifyContent: 'center', ...T.tally, fontSize: 18, lineHeight: 1, color: SEANCE.ember }}>{n}</span>
      )}
    </div>
  )
}

/**
 * The counts as four tarot cards laid two by two on the cloth (tilted −5, 4, 3, −4°): Townsfolk, Outsiders and Minions face
 * up (a card face with the type's frame in good blue or evil red and the count in ink), the Demon's face down in
 * blood red with the count as an ember, smoke curling off it (idle: the ember breathes, the smoke rises). A count
 * that changes turns its card again. Under 5 players all four lie face down and the note says when roles are dealt.
 */
export function TarotCounts({ counts, pending, compact, tight }: { counts: RoleCount[] | null; pending: string; compact?: boolean; tight?: boolean }) {
  const w = compact ? 34 : tight ? 38 : 40, h = compact ? 48 : tight ? 54 : 58
  const types: RoleType[] = ['townsfolk', 'outsider', 'minion', 'demon']
  const label: Record<RoleType, string> = { townsfolk: 'Townsfolk', outsider: 'Outsiders', minion: 'Minions', demon: 'Demon' }
  // two rows of two, so the side seats' candles stay clear; tight (13–15 seats) or compact: the smaller cards
  return (
    <div data-part="cards" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(2, ${compact || tight ? 58 : 60}px)`, columnGap: compact ? 4 : 6, rowGap: compact ? 0 : 2, alignItems: 'start' }}>
        {types.map((t, k) => {
          const c = counts?.find(x => x.type === t) ?? null
          const text = c ? (c.n === 1 ? c.one : c.many) : label[t]
          const tilt = [-5, 4, 3, -4][k]
          return (
            <div key={t} role={c ? 'img' : undefined} aria-label={c ? `${c.n} ${text}` : undefined} data-part={`card-${t}`}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, transform: `translateY(${k % 2 ? 3 : 0}px)` }}>
              {/* the tilt sits on its own wrapper: the turn animation (#S4) owns the card's transform */}
              <div style={{ transform: `rotate(${tilt}deg)` }}>
                <div key={`${t}-${c?.n ?? 'x'}`} className={c ? 'pg-card-turn' : undefined} style={{ position: 'relative' }}>
                  {t === 'demon' && c && (
                    <svg aria-hidden className="pg-demon-smoke" width="30" height="30" viewBox="0 0 30 30" style={{ position: 'absolute', left: w / 2 - 15, top: -24, overflow: 'visible' }}>
                      <path d="M15 28c-3-4 3-7 0-11s3-7 0-11" stroke={SEANCE.smoke} strokeWidth="1.8" fill="none" strokeLinecap="round" />
                    </svg>
                  )}
                  {c && t !== 'demon' ? <CardFace c={c} w={w} h={h} /> : <CardBack w={w} h={h} demon={t === 'demon' && !!c} n={c?.n} />}
                </div>
              </div>
              {c && <span aria-hidden style={{ ...T.small, fontSize: 12, lineHeight: '14px', fontWeight: 560, color: t === 'demon' ? C.chalk : chalkA(0.85), whiteSpace: 'nowrap' }}>{text}</span>}
            </div>
          )
        })}
      </div>
      {!counts && <p style={{ ...T.small, color: chalkA(0.85), margin: '2px 0 0', textAlign: 'center', maxWidth: 200 }}>{pending}</p>}
    </div>
  )
}

// ── The deck (the script) ────────────────────────────────────────────────────────────────────────
/** The deck the cards came from, lying on the cloth: a box 132 × 48 (compact 120 × 42) in the script's colour, a brass
 *  hairline frame, the title in Cinzel 16 brass on two lines (Prey: Bodoni, Chalk). The host's is a button with a
 *  Chalk chevron badge; everyone else's is a picture. */
export function Deck({ script, onClick, compact }: { script: BotcScript; onClick?: () => void; compact?: boolean }) {
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const w = compact ? 120 : 132, h = compact ? 40 : 46
  const [a, b] = SCRIPT_TITLE[script]
  const bg = script === 'badMoonRising' ? SEANCE.deckBMR : script === 'troubleBrewing' ? SEANCE.deckTB : lamp.deep
  const face = (
    <span style={{ position: 'relative', display: 'block', width: w, height: h + 4 }}>
      {/* the cards stacked under the lid */}
      <span aria-hidden style={{ position: 'absolute', left: 3, top: 4, width: w - 3, height: h, borderRadius: 5, background: SEANCE.card, boxShadow: `0 2px 0 ${inkA(0.45)}` }} />
      <span style={{
        position: 'absolute', left: 0, top: 0, width: w - 3, height: h, borderRadius: 5, background: bg,
        boxShadow: `inset 0 0 0 3px ${bg}, inset 0 0 0 4px ${ct ? CLOCKTOWER.brassA : chalkA(0.2)}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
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
                boxShadow: `inset 0 0 0 6px ${bg}, inset 0 0 0 7px ${CLOCKTOWER.brassA}, 5px 5px 0 ${SEANCE.card}, 5px 7px 0 ${inkA(0.4)}${on ? `, 0 0 0 3px ${CLOCKTOWER.raised}, 0 0 0 5px ${C.chalk}` : ''}`,
                transform: on ? 'translateY(-8px)' : undefined, transition: 'transform 200ms var(--pg-ease-out, ease)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
              }}>
                <Icon name={o.value === 'badMoonRising' ? 'moon' : 'clocktower'} size={28} color={CLOCKTOWER.brass} strokeWidth={1.5} />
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
  /** Start: the candles are snuffed round the circle (keyframes; plays on mount) */
  starting?: boolean
  /** SeanceStart only: no tray, no exit button */
  still?: boolean
}

/**
 * The screen (spec/lobby2-geometry.md §1): top strip · the spirit board (98, compact 80) · "{n} joined" · the table (the
 * rest) · the tray. Nothing scrolls. At 375 × 667 a start error takes the joined row instead of growing the tray.
 */
export function SeanceLobby(p: SeanceLobbyProps) {
  const { lamp } = useGameTheme()
  const prey = lamp.display !== 'cinzel'
  const compact = useCompactLobby()
  const slots = circleSeats(p.seats, p.openSeats)
  // Bigger on the phone: the seats and candles scale up, most when the table is small
  const n = slots.length
  const seatScale = (n <= 6 ? 1.25 : n <= 12 ? 1.2 : 1.15) - (compact ? 0.08 : 0)
  const candleScale = compact ? 1.3 : 1.4
  const newest = useArrivalLine(p.seats)
  const errorUp = compact && !!p.error
  const cloth = prey ? lamp.raised : SEANCE.cloth
  const clothEdge = prey ? lamp.night : SEANCE.clothEdge
  return (
    <Screen fixedHeight>
      <TopStrip phase="Lobby" right={p.still ? undefined : <IconButton icon="leave" secondary label={p.isHost ? 'Close room' : 'Leave room'} onClick={p.onExit} />} />
      <SpiritBoard code={p.code} compact={compact} prey={prey} hint={p.hint || undefined} starting={p.starting} />
      {errorUp ? (
        <div data-part="status" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px 0' }}>
          <div role="alert" style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
            <Icon name="alert" size={18} color={C.evil} strokeWidth={2} />
            <span style={{ ...T.small, color: C.chalk }}>{p.error}</span>
          </div>
          <Deck script={p.script} onClick={p.starting ? undefined : p.onScript} compact />
        </div>
      ) : (
        <div data-part="status" style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: compact ? '12px 16px 0' : '18px 16px 0' }}>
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
        className={p.starting ? 'pg-seance-start' : undefined}
        onReorder={p.starting ? undefined : p.onReorder}
        onTap={p.starting ? undefined : p.onTap}
        scale={seatScale}
        accent={prey ? lamp.accent : SEANCE.flame}
        behind={cloth}
        under={g => (
          <>
            {/* the table's shadow, the cloth and its fringe; the seats sit on its edge */}
            <div aria-hidden style={{ position: 'absolute', left: g.cx - g.rx + 4, top: g.cy - g.ry + 10, width: (g.rx - 4) * 2, height: (g.ry - 4) * 2, borderRadius: '50%', background: inkA(0.5) }} />
            <div aria-hidden data-part="cloth" style={{ position: 'absolute', left: g.cx - g.rx + 4, top: g.cy - g.ry + 4, width: (g.rx - 4) * 2, height: (g.ry - 4) * 2, borderRadius: '50%', background: cloth, boxShadow: `inset 0 0 0 5px ${clothEdge}` }} />
            <div aria-hidden style={{ position: 'absolute', left: g.cx - g.rx + 11, top: g.cy - g.ry + 11, width: (g.rx - 11) * 2, height: (g.ry - 11) * 2, borderRadius: '50%', border: `2px dotted ${prey ? chalkA(0.25) : SEANCE.fringe}`, boxSizing: 'border-box' }} />
            <div aria-hidden className="pg-seance-dark" style={{ position: 'absolute', left: g.cx - g.rx + 4, top: g.cy - g.ry + 4, width: (g.rx - 4) * 2, height: (g.ry - 4) * 2, borderRadius: '50%', background: '#000', opacity: 0 }} />
          </>
        )}
        seatDecor={d => {
          const lit: CandleState = d.slot.kind === 'open' ? 'unlit' : d.slot.seat.away ? 'guttering' : d.arrived ? 'lighting' : 'lit'
          // the name label hangs under the token: seats in the top half keep their candle clear of it
          const off = candleOffset(d.S, d.inward.y, seatScale, candleScale)
          return <Candle state={lit} i={d.index} x={d.x + d.inward.x * off} y={d.y + d.inward.y * off} prey={prey} scale={candleScale} />
        }}
        center={pool => (
          // nudged down a little: the top seats' candles hang lower than the bottom seats' (their names are under them)
          <div style={{ transform: `translateY(${n >= 13 ? 8 : 6}px) scale(${compact ? 1.18 : 1.36})` }}>
            <TarotCounts counts={p.counts} pending={p.pendingNote} compact={pool.h < 200} tight={n >= 13} />
          </div>
        )}
      />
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
      {p.still && <div style={{ height: 'calc(80px + env(safe-area-inset-bottom))', flex: 'none' }} />}
    </Screen>
  )
}

/**
 * Start, on every phone: the reveal opens with the séance still over it (StartVeil), and the candles are snuffed one
 * by one round the circle (70 ms apart from 150 ms), smoke rising from each; the cloth goes dark; the Demon's ember
 * flares; at 1300 ms the veil fades (400 ms) and the card deals into the pool (.pg-after-start delays the deal).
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
    <StartVeil onDone={done} duration={SEANCE_START.duration} background={flavor?.id === 'botc' ? CLOCKTOWER.SKY.lobby.css : lamp.table}>
      {children(starting)}
    </StartVeil>
  )
}
