// Harmonies: the shared table and the players (final_A/harmonies/HANDOFF_HARMONIES.md §5).
//
//   PlayerAvatar   a seat: a wooden disc with initials (or the bot's face), YOU in the Highlighter ring, everyone
//                  else with their seat mark (shape + colour); the player whose turn it is gets the accent ring
//   PlayerStrip    every seat in turn order, with the running score (if on); tap a seat to open that board
//   SupplyBoard    the five dishes of three tokens, and the bag with what's left in it
//   CardRow        the five face-up animal cards, and the deck
//   HeldRow        your cards (up to four), your Nature's Spirit, your finished cards
//   HandTray       the three tokens you've taken this turn: tap one to choose it, then a space
//   Notice         the one-line notice under the strip ("Last round", "Sam is away")
// Presentational only: every action is a prop.

import type { CSSProperties, ReactNode } from 'react'
import type { TokenColour } from '../../types/harmonies'
import type { AnimalCard as Card, SpiritCard as Spirit } from '../../types/harmonies'
import { C, T, chalkA, youRing } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { Icon } from '../../design/icons'
import type { IconName } from '../../design/icons'
import { TOKENS, SEAT_MARKS, SEAT_MARK_PATH, BOT_GLYPH } from './art'
import type { SeatMark } from './art'
import { TokenDisc } from './TokenStack'
import { AnimalCard, AnimalGlyph, EmptyCardSlot, FinishedPile } from './Cards'
import { cardScore } from '../../data/harmoniesCards'

// ── players ───────────────────────────────────────────────────────────────────────────────────────
export interface SeatView {
  id: string
  name: string
  initials: string
  you?: boolean
  bot?: 'easy' | 'medium' | 'hard'
  /** index into SEAT_MARKS (others only; you have the Highlighter ring) */
  mark?: number
  score?: number
  playing?: boolean
  away?: boolean
  thinking?: boolean
  /** last round: this player still has a turn */
  turnLeft?: boolean
}

export function SeatMarkIcon({ mark, size = 10 }: { mark: number; size?: number }) {
  const m = SEAT_MARKS[mark % SEAT_MARKS.length]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <path d={SEAT_MARK_PATH[m.mark as SeatMark]} fill={m.colour} stroke="rgba(15,12,8,.6)" strokeWidth={2} strokeLinejoin="round" />
    </svg>
  )
}

/** A seat's disc. 32 in the strip, 44 in the lobby. */
export function PlayerAvatar({ seat, size = 32, behind }: { seat: SeatView; size?: number; behind?: string }) {
  const { lamp } = useGameTheme()
  const back = behind ?? lamp.table
  const ring = seat.you
    ? youRing(lamp, back)
    : seat.playing ? `0 0 0 2px ${back}, 0 0 0 4px ${lamp.accent}, 0 2px 0 4px ${lamp.wood}` : `0 2px 0 ${lamp.wood}`
  return (
    <span aria-hidden style={{ position: 'relative', width: size, height: size, flex: 'none', display: 'inline-flex', opacity: seat.away ? 0.45 : 1 }}>
      <span style={{
        width: size, height: size, borderRadius: '50%', background: lamp.raised, boxSizing: 'border-box',
        border: `1.5px solid ${seat.you ? lamp.you : chalkA(0.38)}`, boxShadow: ring,
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.chalk,
        ...T.label, fontWeight: 650, fontSize: Math.round(size * 0.34), lineHeight: 1,
      }}>
        {seat.bot
          ? <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none" stroke={C.chalk} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={BOT_GLYPH} /></svg>
          : seat.initials}
      </span>
      {!seat.you && seat.mark != null && (
        <span style={{ position: 'absolute', right: -3, bottom: -3, width: size * 0.42, height: size * 0.42, borderRadius: '50%', background: back, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <SeatMarkIcon mark={seat.mark} size={size * 0.32} />
        </span>
      )}
      {seat.thinking && <span className="pg-hm-think" style={{ position: 'absolute', top: -6, right: -8, display: 'flex', gap: 2, padding: '3px 4px', borderRadius: 999, background: C.chalk }}>
        {[0, 1, 2].map(i => <span key={i} style={{ width: 4, height: 4, borderRadius: '50%', background: C.ink, animationDelay: `${i * 160}ms` }} />)}
      </span>}
    </span>
  )
}

/** One sentence for a seat (its button's name). */
export function seatLabel(s: SeatView, scores: boolean): string {
  const who = s.you ? `${s.name}, you` : s.bot ? `${s.name}, a ${s.bot} bot` : s.name
  return [who, s.playing ? 'playing now' : '', s.away ? 'away' : '', scores && s.score != null ? `${s.score} points` : '', 'Open their board'].filter(Boolean).join('. ')
}

/** Every seat in turn order. The current player's chip is raised and ringed in the accent; a chip opens that board. */
export function PlayerStrip({ seats, scores, onOpen, selected }: { seats: SeatView[]; scores: boolean; onOpen?: (id: string) => void; selected?: string }) {
  const { lamp } = useGameTheme()
  // five or six players (#127): no room for names, so each chip is the avatar (initials) and the score or status
  const tight = seats.length > 4
  return (
    <div role="list" aria-label="Players, in turn order" style={{ display: 'flex', gap: 3, padding: '0 12px', flex: 'none' }}>
      {seats.map(s => (
        <div role="listitem" key={s.id} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center' }}>
          <button type="button" className="pg-focus" onClick={() => onOpen?.(s.id)} aria-label={seatLabel(s, scores)}
            style={{
              flex: 1, minWidth: 0, height: 48, borderRadius: 10, display: 'flex', alignItems: 'center', gap: 6, padding: '0 4px 0 6px',
              position: 'relative', background: s.playing ? lamp.raised : 'transparent', boxShadow: s.playing ? `inset 0 0 0 1.5px ${lamp.accent}` : 'none', touchAction: 'manipulation',
            }}>
            <PlayerAvatar seat={s} size={26} behind={s.playing ? lamp.raised : lamp.table} />
            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, textAlign: 'left' }}>
              {!tight && <span style={{ ...T.small, fontWeight: 620, lineHeight: '16px', color: s.you ? C.chalk : C.chalk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.you ? 'You' : s.name}</span>}
              <span style={{ ...T.small, fontSize: 12, lineHeight: '14px', color: s.playing ? lamp.accent : chalkA(0.75), whiteSpace: 'nowrap' }}>
                {/* the points stay up while someone plays: the raised, ringed chip already says whose turn it is */}
                {s.away ? 'Away' : scores && s.score != null ? `${s.score}` : tight ? '' : s.playing ? (s.thinking ? 'Thinking' : 'Playing') : s.turnLeft ? 'One more' : s.bot ? 'Bot' : ' '}
              </span>
            </span>
            {/* a watcher's chosen board: an underline under the seat being shown */}
            {selected === s.id && <span aria-hidden style={{ position: 'absolute', left: 8, right: 8, bottom: 2, height: 3, borderRadius: 2, background: C.chalk }} />}
          </button>
        </div>
      ))}
    </div>
  )
}

// ── the supply ────────────────────────────────────────────────────────────────────────────────────
/** The cloth bag the tokens are drawn from, with how many are left. */
export function Bag({ count, low }: { count: number; low?: boolean }) {
  return (
    <div role="img" aria-label={`${count} tokens left in the bag`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 36, flex: 'none' }}>
      <svg width="30" height="32" viewBox="0 0 30 32" aria-hidden style={{ display: 'block' }}>
        <path d="M9 9C3 14 2 22 4 27c1.5 3 6 4 11 4s9.5-1 11-4c2-5 1-13-5-18z" fill="#6E5A3E" stroke="rgba(0,0,0,.45)" strokeWidth="1" />
        <path d="M9 9c3 1.5 9 1.5 12 0M10.5 9.5L8 3.5M19.5 9.5L22 3.5M8 3.5c3 1.4 11 1.4 14 0" fill="none" stroke="#D8C59E" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M8 18c4 1.5 10 1.5 14 0" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />
      </svg>
      <span style={{ ...T.small, fontSize: 12, lineHeight: '14px', fontWeight: 700, color: low ? C.evil : C.chalk }}>{count}</span>
    </div>
  )
}

export function dishLabel(tokens: TokenColour[], i: number): string {
  if (!tokens.length) return `Dish ${i + 1}, empty`
  return `Dish ${i + 1}: ${tokens.map(t => TOKENS[t].name.toLowerCase()).join(', ')}`
}

/** One dish: a shallow wooden bowl with up to three tokens in a triangle. */
export function Dish({ tokens, size, onClick, picked, idle, index, className }: {
  tokens: TokenColour[]; size: number; onClick?: () => void; picked?: boolean; idle?: boolean; index: number; className?: string
}) {
  const { lamp } = useGameTheme()
  const d = Math.round(size * 0.42)
  const pos = [[0.5, 0.3], [0.27, 0.66], [0.73, 0.66]]
  const body = (
    <span style={{ position: 'relative', width: size, height: size, display: 'block' }}>
      <span style={{ position: 'absolute', inset: 2, borderRadius: '50%', background: '#3A2E1E', boxShadow: `inset 0 3px 0 rgba(0,0,0,.35), 0 0 0 2px #94795A, 0 3px 0 2px #241B10` }} />
      {tokens.map((t, k) => (
        <span key={k} className={className} style={{ position: 'absolute', left: pos[k][0] * size - d / 2, top: pos[k][1] * size - d / 2 - 2, animationDelay: `${k * 90}ms` }}>
          <TokenDisc colour={t} d={d} />
        </span>
      ))}
      {onClick && !picked && <span aria-hidden style={{ position: 'absolute', inset: -3, borderRadius: '50%', border: `2px dashed ${lamp.accent}`, opacity: idle ? 0 : 1 }} />}
      {picked && <span aria-hidden style={{ position: 'absolute', inset: -3, borderRadius: '50%', border: `2.5px solid ${C.chalk}` }} />}
    </span>
  )
  return onClick
    ? <button type="button" data-hm={'dish:' + index} data-sfx="none" className="pg-focus pg-press" onClick={onClick} aria-label={dishLabel(tokens, index) + '. Take these three'} style={{ padding: 0, background: 'transparent', borderRadius: '50%', touchAction: 'manipulation', minWidth: 44, minHeight: 44 }}>{body}</button>
    : <div role="img" aria-label={dishLabel(tokens, index)}>{body}</div>
}

/** The five dishes and the bag. `onTake` only while it's your turn and you haven't taken yet. */
export function SupplyBoard({ supply, bagCount, width, onTake, taken, refill, dishMax = 60 }: {
  supply: TokenColour[][]; bagCount: number; width: number; onTake?: (spot: number) => void
  /** the dish size the layout allows (60, or 52 when short) */
  dishMax?: number
  /** the spot you took this turn (drawn empty, with the Chalk ring) */
  taken?: number
  /** the spot being refilled: its tokens drop in */
  refill?: number
}) {
  const bag = 36, gap = 5
  const dish = Math.min(dishMax, Math.floor((width - 32 - bag - gap * 5) / 5))
  return (
    <div role="group" aria-label="The supply" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap, padding: '0 16px', flex: 'none' }}>
      <Bag count={bagCount} low={bagCount < 15} />
      {supply.map((tokens, i) => (
        <Dish key={i} index={i} tokens={taken === i ? [] : tokens} size={dish} onClick={onTake && taken == null ? () => onTake(i) : undefined}
          picked={taken === i} className={refill === i ? 'pg-hm-refill' : undefined} />
      ))}
    </div>
  )
}

// ── cards ─────────────────────────────────────────────────────────────────────────────────────────
/** The five face-up cards, spread to the width. A taken card leaves a gap until the turn ends (then it refills). */
export function CardRow({ cards, width, onOpen, picked, enter, variant = 'mini' }: {
  cards: (Card | null)[]; width: number; onOpen?: (id: string) => void; picked?: string
  /** 'compact' (64 × 72) or 'chip' (64 × 48) on short screens */
  variant?: 'mini' | 'compact' | 'chip'
  /** the slot a new card slides into (refill) */
  enter?: number
}) {
  const gap = Math.max(2, Math.min(8, Math.floor((width - 32 - 5 * 64) / 4)))
  return (
    <div role="group" aria-label="Animal cards" style={{ display: 'flex', justifyContent: 'center', gap, padding: '0 16px', flex: 'none' }}>
      {cards.map((c, i) => c
        ? <AnimalCard key={c.id} hook={'card:' + c.id} card={c} size={variant} onClick={onOpen ? () => onOpen(c.id) : undefined} ring={picked === c.id ? 'picked' : undefined}>
            {enter === i && <span className="pg-hm-card-in" aria-hidden style={{ position: 'absolute', inset: 0 }} />}
          </AnimalCard>
        : <EmptyCardSlot key={`e${i}`} size={variant} />)}
    </div>
  )
}

export interface HeldView { card: Card; cubesLeft: number; match?: boolean }

/** Your cards: up to four, then your spirit and finished cards. A card your board matches gets the accent ring and
 *  a "Ready" tag; tapping it shows where its cube can go. */
export function HeldRow({ held, finished, spirit, onOpen, onFinished, onSpirit, variant = 'held' }: {
  held: HeldView[]; finished: Card[]; spirit?: Spirit
  /** 'chip' (64 × 48) on short screens */
  variant?: 'held' | 'chip'
  onOpen?: (id: string) => void; onFinished?: () => void; onSpirit?: () => void
}) {
  const { lamp } = useGameTheme()
  const total = finished.reduce((t, c) => t + cardScore(c, 0), 0)
  return (
    <div role="group" aria-label="Your cards" style={{ display: 'flex', justifyContent: 'center', gap: 5, padding: '0 16px', alignItems: 'flex-start', flex: 'none' }}>
      {Array.from({ length: 4 }, (_, i) => {
        const h = held[i]
        if (!h) return <EmptyCardSlot key={`e${i}`} size={variant} note={i === held.length ? 'Up to 4' : undefined} />
        return (
          <AnimalCard key={h.card.id} hook={'held:' + h.card.id} card={h.card} size={variant} cubesLeft={h.cubesLeft} ring={h.match ? 'match' : undefined} onClick={onOpen ? () => onOpen(h.card.id) : undefined}>
            {h.match && (
              <span className="pg-hm-ready" style={{ position: 'absolute', left: '50%', top: -9, transform: 'translateX(-50%)', padding: '1px 6px', borderRadius: 999, background: lamp.accent, color: C.ink, ...T.small, fontSize: 12, lineHeight: '15px', fontWeight: 700, whiteSpace: 'nowrap' }}>Ready</span>
            )}
          </AnimalCard>
        )
      })}
      <div style={{ display: 'flex', flexDirection: variant === 'chip' ? 'row' : 'column', alignItems: 'center', gap: 2, marginLeft: 6, width: variant === 'chip' ? undefined : 56 }}>
        {spirit && variant === 'held' && (
          <button type="button" className="pg-focus" onClick={onSpirit} aria-label={`Your Nature's Spirit: ${spirit.name}. ${spirit.rule} ${spirit.points} each`}
            style={{ width: 56, height: 40, borderRadius: 7, background: '#2B2F4A', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, boxShadow: '0 2px 0 #151829' }}>
            <AnimalGlyph glyph={spirit.glyph} size={18} color="#EAE0CB" />
            <span style={{ ...T.small, fontSize: 12, fontWeight: 700, color: '#EAE0CB' }}>{spirit.points}</span>
          </button>
        )}
        <FinishedPile cards={finished} total={total} onClick={onFinished} small={variant === 'chip' || !!spirit} />
      </div>
    </div>
  )
}

// ── your hand ─────────────────────────────────────────────────────────────────────────────────────
/** The three tokens taken this turn. The chosen one is lifted; placed ones become a dashed empty spot. */
export function HandTray({ tokens, placed, selected, onSelect }: {
  tokens: TokenColour[]; placed: boolean[]; selected?: number; onSelect?: (i: number) => void
}) {
  return (
    <div role="group" aria-label="Your three tokens" style={{ display: 'flex', gap: 6, alignItems: 'center', flex: 'none' }}>
      {tokens.map((t, i) => {
        const on = selected === i && !placed[i]
        if (placed[i]) return <span key={i} aria-label={`${TOKENS[t].name}, placed`} role="img" style={{ width: 44, height: 50, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ width: 34, height: 34, borderRadius: '50%', border: `1.5px dashed ${chalkA(0.3)}` }} /></span>
        return (
          <button key={i} type="button" data-hm={'token:' + i} data-sfx="select" className="pg-focus" onClick={() => onSelect?.(i)} aria-pressed={on} aria-label={`${TOKENS[t].name}${on ? ', chosen' : ''}`}
            style={{ width: 44, height: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', touchAction: 'manipulation' }}>
            <span className="pg-hm-lift" style={{ display: 'block', transform: on ? 'translateY(-6px)' : 'none', transition: 'transform 160ms cubic-bezier(.2,.8,.2,1)' }}>
              <TokenDisc colour={t} d={36} lifted={on} />
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ── a notice line ─────────────────────────────────────────────────────────────────────────────────
/** A notice under the strip. 'full': up to two lines (≤ 54 px). 'line': one line, 36 px (short screens); the whole
 *  text stays in the accessible name. The icon and its colour say the kind: accent (your move), danger, plain. */
export function Notice({ icon, children, tone = 'plain', variant = 'full', label }: {
  icon: IconName; children: ReactNode; tone?: 'plain' | 'accent' | 'danger'; variant?: 'full' | 'line'; label?: string
}) {
  const { lamp } = useGameTheme()
  const col = tone === 'accent' ? lamp.accent : tone === 'danger' ? C.evil : chalkA(0.75)
  const line = variant === 'line'
  const style: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, margin: '0 16px', padding: line ? '0 10px' : '6px 10px', height: line ? 36 : undefined, minHeight: line ? undefined : 36,
    boxSizing: 'border-box', borderRadius: 8, background: lamp.raised, boxShadow: `inset 0 0 0 1px ${chalkA(0.08)}`, flex: 'none' }
  return (
    <div role="status" aria-label={label} style={style}>
      <span style={{ color: col, display: 'flex', flex: 'none' }}><Icon name={icon} size={18} /></span>
      <span style={{ ...T.small, color: C.chalk, minWidth: 0, flex: 1, ...(line ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}) }}>{children}</span>
    </div>
  )
}

// ── watching someone else's turn ──────────────────────────────────────────────────────────────────
/** While another player (or a bot) plays: their board, small, with their move landing on it, in the tray.
 *  Tap the board to open it full size. A bot's turn adds "Skip ahead" (the rest of its move lands at once). */
export function WatchTray({ seat, board, line, onOpen, onSkip }: {
  seat: SeatView; board: ReactNode; line: string; onOpen?: () => void; onSkip?: () => void
}) {
  const { lamp } = useGameTheme()
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 56 }}>
      <button type="button" className="pg-focus" onClick={onOpen} aria-label={`${seat.name}'s board. Open it`}
        style={{ position: 'relative', flex: 'none', padding: 4, borderRadius: 10, background: lamp.raised, boxShadow: `inset 0 0 0 1.5px ${lamp.accent}`, minWidth: 44, minHeight: 44 }}>
        {board}
      </button>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, ...T.label, color: C.chalk }}>
          <PlayerAvatar seat={{ ...seat, playing: false }} size={20} />{seat.name}{seat.thinking ? ' is thinking' : ' is playing'}
        </span>
        <span style={{ ...T.small, color: chalkA(0.75) }}>{line}</span>
      </div>
      {onSkip && (
        <button type="button" className="pg-focus pg-sink" onClick={onSkip}
          style={{ flex: 'none', height: 44, padding: '0 12px', borderRadius: 10, border: `1.5px solid ${chalkA(0.45)}`, background: 'transparent', ...T.label, color: C.chalk, display: 'flex', alignItems: 'center', gap: 4 }}>
          Skip ahead<Icon name="chevron" size={16} />
        </button>
      )}
    </div>
  )
}

/** A first-game hint: a Bone note with a pointer, placed by the screen next to what it's about. */
export function Hint({ children, onDismiss, pointer = 'up', style }: { children: ReactNode; onDismiss?: () => void; pointer?: 'up' | 'down'; style?: CSSProperties }) {
  return (
    <div role="note" className="pg-hm-yourturn" style={{ position: 'absolute', zIndex: 30, maxWidth: 260, padding: '10px 12px', borderRadius: 10, background: C.bone, color: C.ink, boxShadow: '0 2px 0 rgba(31,26,21,.35)', display: 'flex', gap: 8, alignItems: 'flex-start', ...style }}>
      <span aria-hidden style={{ position: 'absolute', left: 28, [pointer === 'up' ? 'top' : 'bottom']: -6, width: 12, height: 12, background: C.bone, transform: 'rotate(45deg)' } as CSSProperties} />
      <span style={{ ...T.small, color: C.ink, flex: 1, position: 'relative' }}>{children}</span>
      {onDismiss && <button type="button" className="pg-focus" onClick={onDismiss} aria-label="Got it" style={{ position: 'relative', margin: '-12px -12px -12px 0', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.ink, background: 'transparent' }}><Icon name="close" size={16} /></button>}
    </div>
  )
}
