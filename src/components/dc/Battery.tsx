// War of Light Balanced's Battery (docs/games/dc-war-of-light-rework.md): your three Construct slots, in the place of
// the Locations / Ongoing chips, with your Locations as small permanent chips under them, and the commanders' sheet (all
// twelve are open to everyone: each shows what unlocks it). Same look as the TAP and ON bars it sits above.
import { CardArt } from './CardArt'
import { TypeMark } from './marks'
import { CommanderMark, ConstructPips, WillMark } from './wlMarks'
import { CORPS, CORPS_HEX } from './wlLook'
import type { WlCorps } from './wlLook'
import type { CardType } from './types'
import type { Seat } from './PlayerStrip'
import { PlayerStrip } from './PlayerStrip'
import { DcFrame } from './Frame'
import { color, font, radius } from './tokens'
import { viewW } from '../../design/simulate'

export interface BatterySlotData { inst: string; id: string; name: string; fx: string; corps: WlCorps; type: CardType
  /** its once-a-turn line has gone off this turn */
  lit: boolean
  /** a button on it is ready (it's in TAP too) */
  ready: boolean; used: boolean }
/** A Super-Villain you have beaten (Balanced): it works every turn outside the slots; lit when its line went off, ready when a button is live. */
export interface BatteryVillain { inst: string; id: string; name: string; vp: number; corps: WlCorps; lit: boolean; ready: boolean; used: boolean }
export interface BatteryData { slots: BatterySlotData[]; max: number; locations: { inst: string; id: string; name: string; type: CardType }[]
  /** the beaten Super-Villains, in the order beaten (a row of their own: "VILLAINS · no slot") */
  villains?: BatteryVillain[]
  /** commanders you could call now (the crown's count) */
  callable: number; called: boolean
  /** your Will (0-10), the green chip */
  will: number }

const GREEN = '#1e8a3c'

/** The Battery: a label (BATTERY n/3), the three slots, and a crown that opens the commanders; the Locations under it. */
export function Battery({ b, onOpen, onCommanders }: { b: BatteryData; onOpen: (inst: string) => void; onCommanders?: () => void }) {
  const full = b.slots.length >= b.max
  // a Ranx on top can leave more Constructs than slots: every one still shows (the next play asks which to destroy)
  const shown = Math.max(b.max, b.slots.length)
  return (
    <div data-dc="battery" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 4, marginRight: -12, paddingRight: 12 }}>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 5, height: 50 }}>
        <span style={{ flex: 'none', width: 34, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, background: GREEN, color: color.white, border: '2px solid ' + color.ink, borderRadius: 5, fontFamily: font.display, fontSize: 10, letterSpacing: '.03em', lineHeight: 1 }}>
          BATT
          <small style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, color: full ? color.gold : color.white }}>{b.slots.length}/{b.max}</small>
        </span>
        {Array.from({ length: shown }, (_, i) => b.slots[i] ? <Slot key={b.slots[i].inst} s={b.slots[i]} onOpen={() => onOpen(b.slots[i].inst)} /> : <EmptySlot key={'e' + i} n={i + 1} />)}
        {onCommanders ? (
          <button type="button" data-sfx="select" data-dc="cmdOpen" onClick={onCommanders} aria-label={b.called ? 'Commanders' : `Commanders, ${b.callable} ready to call`}
            style={{ flex: 'none', width: 40, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, cursor: 'pointer', padding: 0, position: 'relative',
              background: b.callable ? color.gold : color.card, color: color.ink, border: '2px ' + (b.callable ? 'solid' : 'dashed') + ' ' + color.ink, borderRadius: 5, boxShadow: b.callable ? '2px 2px 0 ' + color.ink : 'none' }}>
            <CommanderMark size={16} fill={b.callable ? color.ink : 'transparent'} />
            <span style={{ fontFamily: font.display, fontSize: 9.5, letterSpacing: '.03em', lineHeight: 1 }}>{b.called ? 'CMDR' : b.callable ? b.callable + ' READY' : 'CMDRS'}</span>
          </button>
        ) : null}
      </div>
      {(
        <div className="pg-noscroll" data-dc="locchips" style={{ display: 'flex', alignItems: 'center', gap: 5, overflowX: 'auto', height: 24, scrollbarWidth: 'none' }}>
          <WillChip n={b.will} big />
          {b.locations.length ? <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em', color: color.muted }}>LOCATIONS</span> : null}
          {b.locations.map(l => (
            <button key={l.inst} type="button" data-sfx="cardOpen" data-dc={'locpill:' + l.id} onClick={() => onOpen(l.inst)} aria-label={l.name + ', Location, permanent'}
              style={{ flex: 'none', height: 22, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 8px 0 5px', boxSizing: 'border-box', cursor: 'pointer', background: color.card, border: '1.5px solid ' + color.ink, borderRadius: 11, color: color.ink }}>
              <TypeMark type={l.type} size={10} outline={2} />
              <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 12, letterSpacing: '.03em', whiteSpace: 'nowrap' }}>{l.name.toUpperCase()}</b>
            </button>
          ))}
        </div>
      )}
      {b.villains?.length ? (
        <div className="pg-noscroll" data-dc="villains" style={{ display: 'flex', alignItems: 'center', gap: 5, overflowX: 'auto', height: 24, scrollbarWidth: 'none' }}>
          <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em', color: color.muted, whiteSpace: 'nowrap' }}>VILLAINS · no slot</span>
          {b.villains.map(v => <VillainPill key={v.inst} v={v} onOpen={() => onOpen(v.inst)} />)}
        </div>
      ) : null}
    </div>
  )
}

/** A beaten Super-Villain in the Location pill's style: its corps colour, name, and what it is worth; a gold dot when a button on it is live. */
function VillainPill({ v, onOpen }: { v: BatteryVillain; onOpen: () => void }) {
  const co = CORPS[v.corps]
  return (
    <button type="button" data-sfx="cardOpen" data-dc={'villain:' + v.id} onClick={onOpen} aria-label={`${v.name}, Super-Villain you beat, ${v.vp} VP, works every turn outside the Battery's slots${v.lit ? '. Went off' : v.used ? '. Used' : v.ready ? '. Ready' : ''}`}
      className={v.lit ? 'dc-anim dc-pop dc-ease-snap' : undefined}
      style={{ ['--d' as string]: '240ms', flex: 'none', height: 22, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 8px 0 7px', boxSizing: 'border-box', cursor: 'pointer', position: 'relative',
        background: v.lit ? color.lanternLight : `color-mix(in oklch, ${co.cc} 55%, ${color.card})`, border: '1.5px ' + (v.used ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 11, color: color.ink, opacity: v.used ? 0.75 : 1,
        boxShadow: v.lit ? '0 0 0 2px rgba(155,230,173,.7)' : v.ready ? '1.5px 1.5px 0 ' + color.ink : 'none' }}>
      <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 12, letterSpacing: '.03em', whiteSpace: 'nowrap' }}>{v.name.toUpperCase()}</b>
      <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, whiteSpace: 'nowrap' }}>★{v.vp}</span>
      {v.ready ? <span aria-hidden style={{ width: 7, height: 7, borderRadius: 4, background: color.gold, border: '1.5px solid ' + color.ink, marginLeft: 1 }} /> : null}
    </button>
  )
}

function Slot({ s, onOpen }: { s: BatterySlotData; onOpen: () => void }) {
  const co = CORPS[s.corps]
  return (
    <button type="button" data-sfx="cardOpen" data-dc={'slot:' + s.inst} onClick={onOpen} aria-label={`${s.name}, Construct. ${s.fx}${s.lit ? '. Went off' : s.used ? '. Used' : ''}`} className={s.lit ? 'dc-anim dc-pop dc-ease-snap' : undefined}
      style={{ ['--d' as string]: '240ms', flex: 1, minWidth: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 5, padding: '0 6px 0 3px', cursor: 'pointer', textAlign: 'left', overflow: 'hidden', position: 'relative',
        background: s.lit ? color.lanternLight : `color-mix(in oklch, ${co.cc} 45%, ${color.card})`, color: color.ink, border: '2px ' + (s.used ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 7,
        boxShadow: s.lit ? '0 0 0 3px rgba(155,230,173,.7)' : s.ready ? '2px 2px 0 ' + color.ink : 'none', opacity: s.used ? 0.75 : 1 }}>
      {viewW() < 420 ? null : <CardArt cardId={s.id} type={s.type} iconSize={18} dot={2} style={{ width: 24, height: 24, flex: 'none', borderRadius: '50%', border: '1.5px solid ' + color.ink }} />}
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 11.5, letterSpacing: '.01em', lineHeight: 0.95, overflow: 'hidden', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflowWrap: 'anywhere' }}>{s.name.toUpperCase()}</b>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: color.muted }}>{s.lit ? '✓ went off' : s.used ? 'used ✓' : s.fx}</span>
      </span>
      {s.ready ? <span aria-hidden style={{ position: 'absolute', right: 3, top: 3, width: 7, height: 7, borderRadius: 4, background: color.gold, border: '1.5px solid ' + color.ink }} /> : null}
    </button>
  )
}

function EmptySlot({ n }: { n: number }) {
  return (
    <span data-dc={'slot:empty' + n} aria-label="Empty Battery slot" style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, border: '2px dashed ' + color.muted, borderRadius: 7, color: color.muted, background: 'rgba(43,33,25,.05)' }}>
      <ConstructPips on={0} size={7} off="currentColor" />
      <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.06em' }}>EMPTY</span>
    </span>
  )
}

// ── The commanders' sheet ───────────────────────────────────────────────────────────────────────────────────────

export interface CommanderRow { id: string; inst: string; name: string; short: string; corps: WlCorps; words: string; kw: string | null; have: number; need: number; unlocked: boolean; cost: number
  /** the call button is live: your turn, unlocked, enough Power */
  ready: boolean
  /** Power still short (0 when you can pay) */
  short_: number
  /** 'open': any commander you may call; 'mine': the one you called; 'shut': you called another (one a game) */
  state: 'open' | 'mine' | 'shut'; inPlay: boolean }

/** All twelve commanders with their unlock progress and a CALL button, live only when unlocked and affordable. */
export function CommandersSheet({ seats, rows, myTurn, onCall, onRead, onClose }: { seats: Seat[]; rows: CommanderRow[]; myTurn: boolean; onCall: (r: CommanderRow) => void; onRead: (r: CommanderRow) => void; onClose: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 43 }}>
      <DcFrame>
        <PlayerStrip seats={seats} />
        <div role="dialog" aria-label="Commanders" style={{ flex: '1 1 0', minHeight: 0, margin: '0 -12px', background: color.card, borderTop: '2.5px solid ' + color.ink, borderRadius: radius.sheet + 'px ' + radius.sheet + 'px 0 0',
          boxShadow: '0 -4px 0 rgba(43,33,25,.18)', padding: '12px 12px 0', display: 'flex', flexDirection: 'column', gap: 8, color: color.ink }}>
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
            <CommanderMark size={22} fill={color.gold} />
            <div style={{ flex: 1, fontFamily: font.display, fontSize: 28, letterSpacing: '.04em', lineHeight: 1 }}>COMMANDERS</div>
            <button data-sfx="sheetClose" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: '2px solid ' + color.ink, borderRadius: '50%', background: 'transparent', fontFamily: font.body, fontWeight: 700, fontSize: 20, color: color.ink, cursor: 'pointer' }}>✕</button>
          </div>
          <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.3, color: color.muted }}>
            Open to everyone: call any one whose unlock you meet, once a game. Calling clears your Punches and Vulnerabilities.
          </div>
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 12 }}>
            {rows.map(r => <Row key={r.id} r={r} myTurn={myTurn} onCall={() => onCall(r)} onRead={() => onRead(r)} />)}
          </div>
        </div>
      </DcFrame>
    </div>
  )
}

function Row({ r, myTurn, onCall, onRead }: { r: CommanderRow; myTurn: boolean; onCall: () => void; onRead: () => void }) {
  const hx = CORPS_HEX[r.corps]
  const shut = r.state === 'shut'
  const pct = r.need ? Math.min(1, r.have / r.need) : 1
  const label = r.state === 'mine' ? (r.inPlay ? 'IN PLAY' : 'CALL AGAIN ' + r.cost) : shut ? 'CALLED ANOTHER' : !r.unlocked ? 'LOCKED' : r.ready ? 'CALL ' + r.cost : r.short_ > 0 ? r.short_ + ' MORE' : 'CALL ' + r.cost
  const live = r.ready && myTurn
  return (
    <div data-dc={'cmdrow:' + r.id} style={{ flex: 'none', display: 'flex', alignItems: 'stretch', gap: 8, minHeight: 56, boxSizing: 'border-box', background: shut ? 'rgba(43,33,25,.06)' : color.white, border: '2px ' + (r.unlocked && !shut ? 'solid' : 'dashed') + ' ' + color.ink, borderRadius: radius.tile, overflow: 'hidden', opacity: shut ? 0.6 : 1 }}>
      <button type="button" data-sfx="cardOpen" onClick={onRead} aria-label={`${r.name}: ${r.words}`} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'stretch', gap: 8, padding: 0, background: 'transparent', border: 0, textAlign: 'left', cursor: 'pointer', color: color.ink }}>
        <span style={{ flex: 'none', width: 46, position: 'relative', borderRight: '2px solid ' + color.ink, background: hx.hex, ...(r.unlocked ? {} : { filter: 'saturate(.35)' }) }}>
          <CardArt cardId={r.id} type="hero" iconSize={20} dot={3} fit style={{ position: 'absolute', inset: 0 }} />
        </span>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, padding: '4px 0' }}>
          <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 17, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</b>
          <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, lineHeight: 1.15, color: color.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.words}</span>
          {r.kw ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.05em', color: r.unlocked ? GREEN : color.ink, whiteSpace: 'nowrap' }}>{r.kw.toUpperCase()} {Math.min(r.have, r.need)}/{r.need}</span>
              <span aria-hidden style={{ flex: 1, minWidth: 18, maxWidth: 80, height: 6, borderRadius: 3, border: '1.5px solid ' + color.ink, boxSizing: 'border-box', background: 'rgba(43,33,25,.12)', overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: pct * 100 + '%', background: r.unlocked ? GREEN : color.gold }} />
              </span>
            </span>
          ) : null}
        </span>
      </button>
      <button type="button" data-sfx="press" data-dc={'call:' + r.id} disabled={!live} onClick={onCall} aria-label={`${label} ${r.name}`}
        style={{ flex: 'none', width: 78, margin: 5, boxSizing: 'border-box', borderRadius: 8, cursor: live ? 'pointer' : 'default', fontFamily: font.display, fontSize: 14, letterSpacing: '.03em', lineHeight: 1.05, padding: '0 4px', textAlign: 'center',
          background: live ? color.gold : 'transparent', color: live ? color.ink : color.muted, border: '2px ' + (live ? 'solid' : 'dashed') + ' ' + (live ? color.ink : color.muted), boxShadow: live ? '2px 2px 0 ' + color.ink : 'none' }}>{label}</button>
    </div>
  )
}

/** A seat's Will, the green chip on the player token (and the number in your own bar). */
export function WillChip({ n, big }: { n: number; big?: boolean }) {
  return (
    <span key={n} className="dc-anim dc-pop dc-ease-snap" data-dc="willChip" aria-label={n + ' Will'} style={{ ['--d' as string]: '160ms', display: 'inline-flex', alignItems: 'center', gap: 2, height: big ? 22 : 16, padding: '0 ' + (big ? 6 : 4) + 'px 0 2px', boxSizing: 'border-box', borderRadius: 11,
      background: GREEN, color: color.white, border: '1.5px solid ' + color.ink, fontFamily: font.display, fontSize: big ? 14 : 11.5, lineHeight: 1 }}><WillMark size={big ? 15 : 11} color={color.white} />{n}<small style={{ fontFamily: font.body, fontWeight: 700, fontSize: big ? 9.5 : 8, opacity: 0.8 }}>/10</small></span>
  )
}
