// The Rework's table screens in Direct Edition (design_handoff_rework/README.md §3, §5): the seat strip, the table band,
// your hand (08–09), the Pack (11–12, 07), a card read in full (10, 13, 21), watching (18), the toast and the clear
// confirm. Each screen is one flex column from the safe top to the bar; the block marked flex gives way. The motion
// layer's anchors (data-dc) are the DC game's own names, so its beats land on these screens unchanged.
import { useEffect, useRef, useState } from 'react'
import type React from 'react'
import type { CardFaceData } from '../types'
import type { RwSource } from '../../../types/dc'
import { DcFrame } from '../Frame'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../BottomBar'
import { RollingNumber } from '../motion/RollingNumber'
import { useShownPower } from '../motion/powerGate'
import { useStripTalk } from '../emotes/useTableTalk'
import { viewH, viewW } from '../../../design/simulate'
import { rw, disp, num, body, rwGround } from './theme'
import { Burst, Coin, Mark, SeatDisc, SUB, Wheel, seatColour } from './parts'
import { KickTile, RwCell, RwChip, RwCover, RwGap, RwMini, RwRow, RwTile, SvTile } from './cards'
import type { PackAct } from './cards'

export const isShort = () => viewH() < 740

// ── The seat strip ──

export interface RwSeat { id: string; name: string; seat: number; isYou?: boolean; isTurn?: boolean; away?: boolean }

const noCallout = { userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as React.CSSProperties

/** The strip: your disc (YOU, gold ring), whose turn as a gold pill (▶ NAME), the other discs, LOG. Six seats fit at 375. */
export function RwStrip({ seats, onSeat, onLog }: { seats: RwSeat[]; onSeat?: (id: string) => void; onLog?: () => void }) {
  const talk = useStripTalk()
  const hit: React.CSSProperties = { minHeight: 44, minWidth: 34, margin: '-4px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: onSeat ? 'pointer' : undefined, flex: 'none' }
  return (
    <div data-talk-strip style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4, height: 38, minWidth: 0 }}>
      {seats.map(s => {
        const press = onSeat ? () => onSeat(s.id) : undefined
        const hold = s.isYou && press && talk ? talk.hold : undefined
        const ring = hold && talk?.you === 'open' ? { boxShadow: `0 0 0 3px ${rw.gold}, 0 0 0 5px ${rw.ink}`, borderRadius: 20 } : {}
        const muted = !s.isYou && !!talk?.muted.has(s.id)
        if (s.isTurn) {
          return (
            <div key={s.id} data-dc={'seat:' + s.id} onClick={press} {...hold} aria-label={(s.isYou ? 'Your turn' : s.name + "'s turn") + (s.isYou ? ': menu' + (hold ? '; hold to react' : '') : '')}
              style={{ ...hit, minWidth: 0, flex: '0 1 auto', ...(hold ? noCallout : {}) }}>
              <div style={{ height: 36, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px 0 2px', borderRadius: 18, background: rw.gold, color: rw.ink, border: '2px solid ' + rw.ink, minWidth: 0, ...ring }}>
                <span data-dc={'disc:' + s.id} data-talk-disc={s.id} style={{ display: 'inline-flex', position: 'relative' }}>
                  <SeatDisc seat={s.seat} initial={s.isYou ? 'Y' : s.name[0]?.toUpperCase() ?? '?'} size={30} ring={false} away={s.away} muted={muted} />
                </span>
                <span style={disp(17)}>▶</span>
                <span style={{ ...disp(17), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 70 }}>{s.isYou ? 'YOU' : s.name}</span>
                {s.isYou ? <span aria-hidden style={{ ...body(16, 400), lineHeight: 1 }}>☰</span> : null}
              </div>
            </div>
          )
        }
        return (
          <div key={s.id} data-dc={'seat:' + s.id} onClick={press} {...hold} aria-label={(s.isYou ? 'You: menu' + (hold ? '; hold to react' : '') : s.name) + (s.away ? ', away' : '')}
            style={{ ...hit, ...(hold ? noCallout : {}) }}>
            <span data-dc={'disc:' + s.id} data-talk-disc={s.id} style={{ display: 'inline-flex', borderRadius: '50%', ...ring }}>
              <SeatDisc seat={s.seat} initial={s.name[0]?.toUpperCase() ?? '?'} you={s.isYou} away={s.away} muted={muted} />
            </span>
          </div>
        )
      })}
      {onLog ? <LogBox onPress={onLog} /> : null}
    </div>
  )
}

function LogBox({ onPress }: { onPress: () => void }) {
  const talk = useStripTalk()
  const badge = talk?.badge ?? 0
  return (
    <button onClick={onPress} data-dc="logButton" aria-label={'Open the log' + (badge ? ', ' + badge + ' unread messages' : '')}
      style={{ marginLeft: 'auto', flex: 'none', minHeight: 44, minWidth: 44, margin: '-4px 0 -4px auto', padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', cursor: 'pointer', color: 'inherit' }}>
      <span style={{ position: 'relative', height: 34, minWidth: 40, boxSizing: 'border-box', padding: '0 6px', border: '2px solid currentColor', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', ...disp(15) }}>
        LOG
        {badge ? <i style={{ position: 'absolute', top: -6, right: -6, ...body(10, 700, { lineHeight: 1 }), fontStyle: 'normal', background: rw.alarm, color: '#fff', border: '1.5px solid ' + rw.ink, borderRadius: 9, padding: '2px 4px' }}>{badge > 9 ? '9+' : badge}</i> : null}
      </span>
    </button>
  )
}

// ── The table band ──

export interface RwTableCard { key: string; card: CardFaceData; power?: number }
const TOSS_Y = [6, 0, 8, 2, 5], TOSS_R = [-6, 3, -2, 5, -4]

/** The Power count: it rolls when a +N POWER tag lands on it (powerGate). */
export function ShownBurst({ value, size, label }: { value: number; size: number; label?: string }) {
  const v = useShownPower(value)
  return <Burst n={<RollingNumber value={v} once />} size={size} label={label} />
}

/** The table band: ink, three gold rules; the played minis overlapping, tossed; the wheel; the Power burst; the note
 *  line. `onFlip`: a card in play with a ↻ tab opens the flip screen. */
export function RwBand({ cards, lit, power, note, watching, onCard, onFlip, over }: { cards: RwTableCard[]; lit: RwSource[]; power: number; note: string; watching?: boolean
  onCard?: (key: string) => void; onFlip?: (key: string) => void; over?: React.ReactNode }) {
  const short = isShort()
  const w = watching ? 52 : short ? 56 : 64, h = watching ? 76 : short ? 82 : 94
  const wheel = watching ? (short ? 50 : 60) : short ? 58 : 72
  const burst = watching ? (short ? 56 : 66) : short ? 66 : 80
  const room = viewW() - 24 - wheel - burst - 24 - w
  const want = watching ? (short ? 30 : 36) : short ? 36 : viewW() >= 430 ? 50 : 44
  const step = cards.length > 1 ? Math.max(14, Math.min(want, room / (cards.length - 1))) : 0
  return (
    <div data-dc="table" style={{ flex: 'none', margin: '0 -12px', ...rwGround.ink, color: rw.card, position: 'relative', borderTop: '3px solid ' + rw.gold, borderBottom: '3px solid ' + rw.gold,
      display: 'flex', alignItems: 'center', gap: 8, padding: short ? '8px 12px 20px' : '10px 12px 22px', minHeight: watching ? (short ? 104 : 120) : short ? 118 : 146, boxSizing: 'border-box' }}>
      <div style={{ flex: 1, minWidth: 0, position: 'relative', height: h + 14, alignSelf: 'center' }}>
        {cards.length === 0 ? (
          <div style={{ position: 'absolute', left: 2, top: '50%', transform: 'translateY(-50%)', ...disp(20, { lineHeight: 1.05 }), color: rw.card, maxWidth: 180 }}>{watching ? 'Nothing played yet' : 'Tap a card to play it'}</div>
        ) : cards.map((c, i) => (
          <div key={c.key} data-dc={'table:' + c.key} style={{ position: 'absolute', left: i * step, top: TOSS_Y[i % 5], zIndex: i, transform: `rotate(${TOSS_R[i % 5]}deg)` }}>
            <div>
              <RwMini card={c.card} w={w} h={h} power={c.power} onClick={onCard ? () => onCard(c.key) : undefined}
                onFlip={onFlip && c.card.rw?.flip ? () => onFlip(c.key) : undefined} />
            </div>
          </div>
        ))}
      </div>
      <Wheel lit={lit} size={wheel} />
      <div data-dc="burst"><ShownBurst value={power} size={burst} /></div>
      <div data-rw="note" style={{ position: 'absolute', left: 12, right: 12, bottom: 4, ...body(11.5, 600, { lineHeight: 1.2 }), color: rw.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{note}</div>
      {over}
    </div>
  )
}

/** "Street, Science played · their cards cost less in the Pack" */
export function litNote(lit: RwSource[], none = 'Each card you play lights its source: cards of that source cost less'): string {
  if (!lit.length) return none
  const names = lit.map(s => s[0].toUpperCase() + s.slice(1))
  return `${names.join(', ')} played · their cards cost less in the Pack`
}

// ── In front of you ──

export interface RwChipData { key: string; card: CardFaceData; kind: 'loc' | 'dep' | 'rit'; sub?: string }

export function RwChips({ chips, onOpen }: { chips: RwChipData[]; onOpen?: (key: string) => void }) {
  if (!chips.length) return null
  return (
    <div style={{ flex: 'none', display: 'flex', gap: 6, overflowX: 'auto', height: 48, margin: '0 -12px', padding: '0 12px 4px', scrollbarWidth: 'none' }}>
      {chips.map(c => <RwChip key={c.key} dc={'location:' + c.card.id} card={c.card} kind={c.kind} sub={c.sub} onClick={onOpen ? () => onOpen(c.key) : undefined} />)}
    </div>
  )
}

/** A label row: Barlow 19 on the left, meta on the right. */
export function RwLabel({ children, note, onInk }: { children: React.ReactNode; note?: React.ReactNode; onInk?: boolean }) {
  return (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, minWidth: 0 }}>
      <span style={{ ...disp(19), whiteSpace: 'nowrap' }}>{children}</span>
      {note ? <span style={{ ...body(12, 600), color: onInk ? rw.mutedOnInk : rw.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{note}</span> : null}
    </div>
  )
}

// ── The toast and the clear offer ──

/** A toast: ink, gold border, the mark, a title and a line. Holds 2.4 s or until a tap. */
export function RwToast({ mark = 'transform', title, line, onDone }: { mark?: Parameters<typeof Mark>[0]['k']; title: string; line: string; onDone?: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const done = useLatest(onDone)
  const box = useRef<HTMLDivElement>(null)
  // holds 2.4 s or a tap, then leaves: it fades as its room folds away (260 In), so what's under it slides up
  useEffect(() => { const t = window.setTimeout(() => setLeaving(true), 2400); return () => clearTimeout(t) }, [])
  useEffect(() => {
    if (!leaving) return
    const el = box.current
    const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !!el?.closest('[data-dc-reduced]')
    const dur = reduced ? 150 : 260
    if (el) el.animate(reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, height: el.offsetHeight + 'px', marginBottom: '0px' }, { opacity: 0, height: '0px', marginBottom: '-10px', paddingTop: '0px', paddingBottom: '0px', borderWidth: '0px' }],
      { duration: dur * 1.25, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' })
    const t = window.setTimeout(() => done.current?.(), dur * 1.25)
    return () => clearTimeout(t)
  }, [leaving, done])
  return (
    <div ref={box} role="status" onClick={() => setLeaving(true)} className={leaving ? undefined : 'dc-anim rw-rise dc-ease-out'} style={{ flex: 'none', overflow: 'hidden', boxSizing: 'border-box', ...{ '--d': '240ms' } as React.CSSProperties, background: rw.ink, color: rw.card, border: '2px solid ' + rw.gold, borderRadius: 6,
      padding: '8px 10px', boxShadow: '3px 3px 0 rgba(0,0,0,.35)', display: 'flex', gap: 9, alignItems: 'center', cursor: onDone ? 'pointer' : undefined }}>
      <Mark k={mark} size={28} col={rw.gold} sw={2.4} />
      <div style={{ minWidth: 0 }}>
        <b style={{ ...disp(18), display: 'block' }}>{title}</b>
        <small style={{ ...body(12, 600), color: rw.mutedOnInk, display: 'block', marginTop: 2 }}>{line}</small>
      </div>
    </div>
  )
}

/** The clear offer (07): the start of your turn, half or fewer left. Your phone only, until you play or buy. */
export function ClearBanner({ left, size, onClear }: { left: number; size: number; onClear: () => void }) {
  return (
    <div data-rw="clearBanner" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 6px 6px 10px', background: rw.ink, color: rw.card, borderRadius: 6 }}>
      <Mark k="clear" size={20} col={rw.card} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <b style={{ ...disp(16), display: 'block' }}>Start of your turn · {left} of {size} left</b>
        <span style={{ ...body(12, 600, { lineHeight: 1.2 }), color: rw.mutedOnInk }}>Half or fewer: you may clear the Pack before you play or buy.</span>
      </div>
      <button onClick={onClear} style={{ flex: 'none', height: 44, padding: '0 12px', border: '2.5px solid ' + rw.card, borderRadius: 22, background: 'transparent', color: rw.card, ...disp(15), cursor: 'pointer' }}>CLEAR</button>
    </div>
  )
}

/** The clear confirm (07b): names the cards; CLEAR & DEAL N, or Keep it. */
export function ClearSheet({ names, deal, onClear, onKeep }: { names: string[]; deal: number; onClear: () => void; onKeep: () => void }) {
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] ?? ''
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 47 }}>
      <div onClick={onKeep} style={{ position: 'absolute', inset: 0, background: 'rgba(26,27,43,.45)' }} />
      <div role="dialog" aria-label="Clear the Pack?" className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: rw.card, color: rw.ink, borderTop: '3px solid ' + rw.ink, borderRadius: '14px 14px 0 0',
        padding: '14px 12px', paddingBottom: 'max(12px, calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 6px))', display: 'flex', flexDirection: 'column', gap: 10, boxShadow: '0 -6px 0 rgba(0,0,0,.2)', ...{ '--d': '260ms' } as React.CSSProperties }}>
        <b style={disp(26)}>Clear the Pack?</b>
        <span style={body(14, 600, { lineHeight: 1.35 })}>{list} go{names.length === 1 ? 'es' : ''} to the bottom of the main deck, and {deal} new cards are dealt. It can’t be undone.</span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onKeep} style={{ flex: 'none', minHeight: 52, padding: '0 14px', border: '2.5px solid ' + rw.ink, borderRadius: 6, background: 'transparent', color: rw.ink, ...body(16, 700), cursor: 'pointer' }}>Keep it</button>
          <button onClick={onClear} style={{ flex: 1, minHeight: 52, border: '2.5px solid ' + rw.ink, borderRadius: 6, background: rw.gold, color: rw.ink, ...disp(23), cursor: 'pointer' }}>CLEAR &amp; DEAL {deal}</button>
        </div>
      </div>
    </div>
  )
}

// ── 08–09 · Your hand ──

export interface RwHandProps {
  seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void
  chips: RwChipData[]; onChip: (key: string) => void
  table: RwTableCard[]; lit: RwSource[]; power: number; note: string; onTable: (key: string) => void
  hand: { key: string; card: CardFaceData }[]; onCard: (key: string) => void
  deck: number; discard: number
  onUndo?: () => void; onPlayAll?: () => void; playingAll?: boolean; onPack: () => void
  toast?: React.ReactNode; banner?: React.ReactNode; clear?: React.ReactNode
}

export function RwHandView(p: RwHandProps) {
  const short = isShort()
  const rows = Math.max(3, Math.ceil(p.hand.length / 2))
  const pad = rows * 2 - p.hand.length - (p.hand.length % 2)
  return (
    <DcFrame>
      <RwStrip seats={p.seats} onSeat={p.onSeat} onLog={p.onLog} />
      <RwChips chips={p.chips} onOpen={p.onChip} />
      {p.clear}
      <RwBand cards={p.table} lit={p.lit} power={p.power} note={p.note} onCard={p.onTable} />
      {p.toast}
      <RwLabel note={<><span data-dc="deck">Deck <RollingNumber value={p.deck} flash /></span> · <span data-dc="discard">Discard <RollingNumber value={p.discard} flash /></span></>}>
        Your hand · <RollingNumber value={p.hand.length} />
      </RwLabel>
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 7, gridTemplateRows: `repeat(${rows}, minmax(58px, 1fr))`, alignContent: 'stretch', paddingRight: 4 }}>
        {Array.from({ length: pad }, (_, i) => <div key={'pad' + i} aria-hidden />)}
        {p.hand.map(c => <RwTile key={c.key} dc={'hand:' + c.key} card={c.card} short={short && p.hand.length >= 7} onClick={() => p.onCard(c.key)} />)}
      </div>
      {p.banner}
      <BottomBar>
        {p.onUndo ? <SecondaryButton tight onPress={p.onUndo}>↶</SecondaryButton> : null}
        {p.onPlayAll ? (
          <button onClick={p.onPlayAll} style={{ flex: 'none', height: 52, padding: '0 10px', border: '2.5px solid ' + rw.card, borderRadius: 6, background: p.playingAll ? rw.card : 'transparent', color: p.playingAll ? rw.ink : rw.card,
            ...body(15, 700, { lineHeight: 1.05 }), textAlign: 'center', cursor: 'pointer' }}>{p.playingAll ? <>STOP</> : <>PLAY<br />ALL</>}</button>
        ) : null}
        <div data-dc="toRack" style={{ flex: 1, minWidth: 0, display: 'flex' }}>
          <PrimaryButton onPress={p.onPack}><span style={disp(23)}>To the Pack · <RollingNumber value={useShownPower(p.power)} once /> →</span></PrimaryButton>
        </div>
      </BottomBar>
    </DcFrame>
  )
}

// ── 11–12 · The Pack ──

export type RwSlot = { kind: 'card'; card: CardFaceData; act: PackAct } | { kind: 'gap'; title: string; line: string } | { kind: 'back' }

export interface RwPackProps {
  seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void
  handCount: number; onHand?: () => void; lit: RwSource[]; power: number
  slots: RwSlot[]; packSize: number; onOpen: (slot: number) => void
  kick: { count: number; act: PackAct; onOpen: () => void }
  sv: { card: CardFaceData; count: number; act: PackAct; locked: boolean; onOpen: () => void; stamp?: React.ReactNode } | null
  countLine: string
  /** watching: a read-only Pack, no stacks' buttons */
  watch?: boolean
  bar: React.ReactNode
  clear?: React.ReactNode; toast?: React.ReactNode; banner?: React.ReactNode; title?: React.ReactNode; over?: React.ReactNode
}

/** The Pack grid: up to 6 cards a column of rows; 8–12 two columns of cells, rows sharing the height. Never scrolls. */
export function PackGrid({ slots, onOpen, watch, over, onInk }: { slots: RwSlot[]; onOpen?: (slot: number) => void; watch?: boolean; over?: React.ReactNode; onInk?: boolean }) {
  const n = slots.length
  const cells = n >= 8
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gap: 6, gridTemplateColumns: cells ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,1fr)',
      gridTemplateRows: `repeat(${cells ? Math.ceil(n / 2) : n}, minmax(${cells ? 44 : 52}px, ${cells ? '1fr' : '96px'}))`, alignContent: 'start', position: 'relative' }}>
      {slots.map((s, i) => s.kind === 'card' ? (
        cells ? <RwCell key={i} dc={'lineUp:' + i} card={s.card} act={watch ? { ...s.act, watch: true } : s.act} onClick={onOpen ? () => onOpen(i) : undefined} />
          : <RwRow key={i} dc={'lineUp:' + i} card={s.card} act={watch ? { ...s.act, watch: true } : s.act} onClick={onOpen ? () => onOpen(i) : undefined} />
      ) : s.kind === 'gap' ? <RwGap key={i} dc={'lineUp:' + i} title={s.title} line={s.line} onInk={onInk} />
        : <div key={i} data-dc={'lineUp:' + i} style={{ border: '2px solid ' + rw.ink, borderRadius: 6, background: rw.cobaltDeep, backgroundImage: 'repeating-linear-gradient(45deg, rgba(201,205,224,.16) 0 1.5px, transparent 1.5px 6px)', boxShadow: '2px 2px 0 ' + rw.ink, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Wheel lit={['street', 'science', 'cosmic', 'magic', 'metahuman']} size={30} />
          </div>)}
      {over}
    </div>
  )
}

export function RwPackView(p: RwPackProps) {
  const short = isShort()
  const left = p.slots.filter(s => s.kind === 'card').length
  return (
    <DcFrame>
      <RwStrip seats={p.seats} onSeat={p.onSeat} onLog={p.onLog} />
      {p.title ?? (
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, height: short ? 44 : 52 }}>
          {p.onHand ? (
            <div data-dc="yourHand" style={{ display: 'flex' }}>
              <button onClick={p.onHand} style={{ minHeight: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 12px', border: '2.5px solid ' + rw.ink, borderRadius: 18, ...disp(15), background: rw.card, color: rw.ink }}>← Hand {p.handCount}</span>
              </button>
            </div>
          ) : null}
          <span style={{ ...disp(short ? 24 : 28, { lineHeight: 0.95 }), whiteSpace: 'nowrap' }}>The Pack</span>
          <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Wheel lit={p.lit} size={short ? 42 : 48} light />
            <div data-dc="burst"><ShownBurst value={p.power} size={short ? 50 : 60} label="TO SPEND" /></div>
          </span>
        </div>
      )}
      {p.clear}
      {/* a toast takes room over a Pack of 8 on a tall phone (27); over a bigger Pack, or a short phone, it floats over the cells */}
      {p.toast && p.slots.length <= 8 && !short ? p.toast : null}
      <RwLabel note="A new Pack when it’s empty">Pack · {left} of {p.packSize}</RwLabel>
      <PackGrid slots={p.slots} onOpen={p.onOpen} watch={p.watch} over={<>{p.over}{p.toast && (p.slots.length > 8 || short) ? <div style={{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 6 }}>{p.toast}</div> : null}</>} />
      <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, height: 62 }}>
        <KickTile count={p.kick.count} act={p.watch ? { ...p.kick.act, watch: true } : p.kick.act} onClick={p.kick.onOpen} />
        {p.sv ? <SvTile card={p.sv.card} count={p.sv.count} act={p.watch ? { ...p.sv.act, watch: true } : p.sv.act} locked={p.sv.locked} onClick={p.sv.onOpen} stamp={p.sv.stamp} />
          : <RwGap title="No Super-Villains left" line="" />}
      </div>
      <div data-dc="mainDeck" style={{ flex: 'none', ...body(12, 600), color: rw.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.countLine}</div>
      {p.banner}
      <BottomBar>{p.bar}</BottomBar>
    </DcFrame>
  )
}

/** The Pack's bar: BOUGHT · names, END TURN 150. */
export function PackBar({ bought, onEnd, wait, onUndo, onHand, handCount }: { bought: string; onEnd?: () => void; wait?: string; onUndo?: () => void; onHand?: () => void; handCount?: number }) {
  return (
    <>
      {onUndo ? <SecondaryButton tight onPress={onUndo}>↶</SecondaryButton> : null}
      {onHand ? <div data-dc="yourHand" style={{ display: 'flex' }}><SecondaryButton tight onPress={onHand}>← Hand {handCount ?? ''}</SecondaryButton></div> : null}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, color: rw.card }}>
        <small style={{ ...body(11, 700, { lineHeight: 1 }), letterSpacing: '.08em', color: rw.mutedOnInk }}>BOUGHT</small>
        <span style={{ ...body(14, 600, { lineHeight: 1.2 }), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{bought}</span>
      </div>
      {wait ? <WaitingButton>{wait}</WaitingButton> : <PrimaryButton width={150} onPress={onEnd}><span style={disp(23)}>End turn</span></PrimaryButton>}
    </>
  )
}

// ── 10 / 13 / 21 · A card read in full ──

/** The price line (13): PRINTED 8 · ●● −2 Magic played · NOW 6. */
export function PriceLine({ printed, now, parts }: { printed: number; now: number; parts: { n: number; label: string; source?: string }[] }) {
  return (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center', background: rw.white, color: rw.ink, border: '2.5px solid ' + rw.ink, boxShadow: '4px 4px 0 #000', padding: '7px 10px', ...body(13, 700, { lineHeight: 1.3 }) }}>
      PRINTED {printed}
      {parts.map((x, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>· {x.source ? Array.from({ length: x.n }, (_, j) => <Coin key={j} s={x.source as RwSource} size={14} lit />) : null} −{x.n}, {x.label}</span>
      ))}
      <b style={num(21)}>· NOW {now}</b>
    </div>
  )
}

/** A band on a full cover: the First Appearance (alarm), Hush's requirement or lock (ink). */
export function CoverBand({ tone, title, children, lock }: { tone: 'alarm' | 'ink'; title?: string; children: React.ReactNode; lock?: boolean }) {
  return (
    <div style={{ margin: '0 10px 8px', flex: 'none', background: tone === 'alarm' ? rw.alarm : rw.ink, color: '#fff', border: '2px solid ' + rw.ink, borderRadius: 3, padding: '6px 9px', display: 'flex', gap: 8, alignItems: 'center' }}>
      {lock ? <Mark k="lock" size={18} col="#fff" /> : null}
      <div style={{ minWidth: 0 }}>
        {title ? <b style={{ ...disp(15), display: 'block', marginBottom: 2 }}>{title}</b> : null}
        <span style={body(13, 600, { lineHeight: 1.3 })}>{children}</span>
      </div>
    </div>
  )
}

export function RwReadView({ card, back, where, power, hint, priceLine, action, waiting, bands, other }: {
  card: CardFaceData; back: { label: string; onPress: () => void }; where: string; power?: number; hint?: string; priceLine?: React.ReactNode
  action?: { label: string; onPress: () => void } | null; waiting?: React.ReactNode; bands?: React.ReactNode
  /** a two-faced card: turn it over to read the other face, and back */
  other?: { label: string; onPress: () => void }
}) {
  const short = isShort()
  // as wide as the phone allows (a short phone gives the art less height, not the card less width)
  const w = Math.min(440, viewW() - (short ? 48 : 32))
  return (
    <DcFrame on="ink">
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, color: rw.card }}>
        <button onClick={back.onPress} style={{ minHeight: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 12px', border: '2.5px solid ' + rw.ink, borderRadius: 18, ...disp(15), background: rw.card, color: rw.ink }}>← {back.label}</span>
        </button>
        <span style={{ ...body(12, 600), color: rw.mutedOnInk }}>{where}</span>
        {power !== undefined ? <span style={{ marginLeft: 'auto' }}><Burst n={power} size={short ? 52 : 60} label="" /></span> : null}
      </div>
      <div style={{ flex: '1 1 0', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', minHeight: 0 }}>
        <div data-dc="cover" className="dc-anim dc-fly dc-ease-out" style={{ display: 'flex', maxHeight: '100%', ...{ '--d': '280ms', '--k0': 0.5, '--o0': 0 } as React.CSSProperties }}>
          <RwCover key={card.id} card={card} width={w} bands={bands} artMax={w} style={{ animation: other ? 'rwTurnB 260ms cubic-bezier(.2,.8,.2,1) both' : undefined }} />
        </div>
      </div>
      {other ? (
        <button onClick={other.onPress} style={{ flex: 'none', alignSelf: 'center', minHeight: 44, padding: '0 16px', border: '2.5px solid ' + rw.card, borderRadius: 22, background: 'transparent', color: rw.card, ...disp(16), cursor: 'pointer' }}>{other.label}</button>
      ) : null}
      {priceLine}
      {hint ? <div style={{ flex: 'none', color: rw.mutedOnInk, ...body(12.5, 600, { lineHeight: 1.3 }), textAlign: 'center', whiteSpace: 'pre-line' }}>{hint}</div> : null}
      <BottomBar>
        <SecondaryButton onPress={back.onPress}>Back</SecondaryButton>
        {action ? <PrimaryButton onPress={action.onPress}><span style={disp(23)}>{action.label}</span></PrimaryButton> : waiting ?? null}
      </BottomBar>
    </DcFrame>
  )
}

// ── 18 · Watching another player's turn ──

export function RwWatchView({ seats, onSeat, onLog, name, counts, table, lit, power, note, slots, onOpen, next, handCount, onHand, onSkip, away, toast, banner, onTable }: {
  seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void; name: string; counts: string
  table: RwTableCard[]; lit: RwSource[]; power: number; note: string
  slots: RwSlot[]; onOpen: (slot: number) => void; next: string; handCount: number; onHand: () => void; onSkip?: () => void; away?: boolean
  toast?: React.ReactNode; banner?: React.ReactNode; onTable?: (key: string) => void
}) {
  const short = isShort()
  return (
    <DcFrame>
      <RwStrip seats={seats} onSeat={onSeat} onLog={onLog} />
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{ ...disp(short ? 26 : 30, { lineHeight: 0.95 }), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>▶ {name}’s turn</span>
        <span style={{ marginLeft: 'auto', ...body(12, 600), color: rw.muted, textAlign: 'right', whiteSpace: 'nowrap' }}>{away ? 'Away · phone closed' : counts}</span>
      </div>
      <RwBand cards={table} lit={lit} power={power} note={note} watching onCard={onTable} />
      {toast}
      <RwLabel note="Watching">The Pack</RwLabel>
      <PackGrid slots={slots} onOpen={onOpen} watch />
      {banner}
      <BottomBar>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, color: rw.card }}>
          <small style={{ ...body(11, 700, { lineHeight: 1 }), letterSpacing: '.08em', color: rw.mutedOnInk }}>UP NEXT</small>
          <b style={{ ...disp(20), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{next}</b>
        </div>
        {onSkip ? <SecondaryButton tight onPress={onSkip}>Skip</SecondaryButton> : null}
        <div data-dc="yourHand" style={{ display: 'flex' }}><SecondaryButton onPress={onHand}>Your hand · <RollingNumber value={handCount} /></SecondaryButton></div>
      </BottomBar>
    </DcFrame>
  )
}

/** A colour for a seat's text where it stands for the player (the log's disc). */
export const seatTone = (seat: number) => seatColour(seat)
export { SUB }

/** Keeps a ref of the latest value (for timers). */
export function useLatest<T>(v: T) { const r = useRef(v); r.current = v; return r }
