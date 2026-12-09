// War of Light Balanced's Battery (docs/games/dc-war-of-light-rework.md): your three Construct slots, in the place of
// the Locations / Ongoing chips, with your Locations as small permanent chips under them, and the commanders' sheet (all
// twelve are open to everyone: each shows what unlocks it). Same look as the TAP and ON bars it sits above.
import { CardArt } from './CardArt'
import { TypeMark } from './marks'
import { CommanderMark, ConstructPips } from './wlMarks'
import { CORPS, CORPS_HEX } from './wlLook'
import type { WlCorps } from './wlLook'
import type { CardType } from './types'
import type { Seat } from './PlayerStrip'
import { PlayerStrip } from './PlayerStrip'
import { DcFrame } from './Frame'
import { color, font, radius } from './tokens'
import { viewH, viewW } from '../../design/simulate'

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
  /** your called commander, in play: it takes the crown button's place */
  cmd?: { inst: string; id: string; name: string; corps: WlCorps; ready: boolean; used: boolean; once: boolean } }

const GREEN = '#1e8a3c'

/** The Battery: a label (BATTERY n/3), the three slots, and a crown that opens the commanders; the Locations under it. */
/** a ready thing breathes a gold ring: the one look for "you can use this now" (still under reduced motion) */
const READY_CSS = '@keyframes ed-ready{0%,100%{box-shadow:0 0 0 0 rgba(255,200,40,0)}50%{box-shadow:0 0 0 4px rgba(255,200,40,.75)}}.ed-ready{animation:ed-ready 1.6s ease-in-out infinite}@media (prefers-reduced-motion: reduce){.ed-ready{animation:none;outline:3px solid #ffc828;outline-offset:1px}}'
export function Battery({ b, onOpen, onCommanders }: { b: BatteryData; onOpen: (inst: string) => void; onCommanders?: () => void }) {
  // a Ranx on top can leave more Constructs than slots: every one still shows (the next play asks which to destroy)
  const shown = Math.max(b.max, b.slots.length)
  return (
    <div data-dc="battery" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 4, marginRight: -12, paddingRight: 12 }}>
      <style>{READY_CSS}</style>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 5, height: 50 }}>
        {Array.from({ length: shown }, (_, i) => b.slots[i] ? <Slot key={b.slots[i].inst} s={b.slots[i]} onOpen={() => onOpen(b.slots[i].inst)} /> : <EmptySlot key={'e' + i} n={i + 1} tight={shown > 3} />)}
        {onCommanders && b.cmd ? <CmdSpot c={b.cmd} onPress={onCommanders} /> : onCommanders ? (
          <button type="button" className={b.callable && !b.called ? 'ed-ready' : undefined} data-sfx="select" data-dc="cmdOpen" onClick={onCommanders} aria-label={b.called ? 'Commanders' : `Commanders, ${b.callable} ready to call`}
            style={{ flex: 'none', width: 72, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, cursor: 'pointer', padding: 0, position: 'relative',
              background: b.callable ? color.gold : color.card, color: color.ink, border: '2px ' + (b.callable ? 'solid' : 'dashed') + ' ' + color.ink, borderRadius: 5, boxShadow: b.callable ? '2px 2px 0 ' + color.ink : 'none' }}>
            <CommanderMark size={16} fill={b.callable ? color.ink : 'transparent'} />
            <span style={{ fontFamily: font.display, fontSize: 9.5, letterSpacing: '.03em', lineHeight: 1 }}>{b.called ? 'CMDR' : b.callable ? b.callable + ' READY' : 'CMDRS'}</span>
          </button>
        ) : null}
      </div>
      {b.locations.length || b.villains?.length ? (
        <div className="pg-noscroll" data-dc="locchips" style={{ display: 'flex', alignItems: 'center', gap: 5, overflowX: 'auto', height: 24, marginTop: viewH() >= 880 ? 6 : 0, scrollbarWidth: 'none' }}>
          {b.locations.length ? <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em', color: color.muted }}>LOC</span> : null}
          {b.locations.map(l => (
            <button key={l.inst} type="button" data-sfx="cardOpen" data-dc={'locpill:' + l.id} onClick={() => onOpen(l.inst)} aria-label={l.name + ', Location, permanent'}
              style={{ flex: 'none', height: 22, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 8px 0 5px', boxSizing: 'border-box', cursor: 'pointer', background: color.card, border: '1.5px solid ' + color.ink, borderRadius: 11, color: color.ink }}>
              <TypeMark type={l.type} size={10} outline={2} />
              <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 12, letterSpacing: '.03em', whiteSpace: 'nowrap' }}>{l.name.toUpperCase()}</b>
            </button>
          ))}
          {b.villains?.length ? <span data-dc="villains" aria-hidden style={{ flex: 'none', width: 2, height: 14, background: color.muted, opacity: 0.5, margin: '0 2px' }} /> : null}
          {b.villains?.map(v => <VillainPill key={v.inst} v={v} onOpen={() => onOpen(v.inst)} />)}
        </div>
      ) : null}
    </div>
  )
}

/** Your called commander, in the crown button's place: its picture, its name and READY / ON / USED. */
function CmdSpot({ c, onPress }: { c: NonNullable<BatteryData['cmd']>; onPress: () => void }) {
  const hx = CORPS_HEX[c.corps]
  return (
    <div role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onPress() }} className={c.ready ? 'ed-ready' : undefined} data-sfx="select" data-dc="cmd" onClick={onPress} aria-label={`${c.name}, your commander${c.ready ? ', ready' : c.used ? ', used' : ''}`}
      style={{ flex: 'none', width: 72, height: 50, boxSizing: 'border-box', padding: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', cursor: 'pointer', background: color.card, color: color.ink,
        border: '2px ' + (c.used ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 5, boxShadow: c.ready ? '2px 2px 0 ' + color.ink : 'none', opacity: c.used ? 0.75 : 1 }}>
      <span style={{ flex: 'none', height: 28, position: 'relative', background: hx.hex, display: 'block', overflow: 'hidden' }}>
        <CardArt cardId={c.id} type="hero" iconSize={18} dot={2} fit focus="50% 8%" style={{ position: 'absolute', inset: 0 }} />
      </span>
      <span style={{ flex: 'none', height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: '2px solid ' + color.ink, background: c.ready ? color.gold : color.card, fontFamily: font.display, fontSize: 10, letterSpacing: '.03em', lineHeight: 1 }}>
        {c.ready ? 'READY' : c.used ? 'USED ✓' : c.once ? '1× USE' : 'ON'}
      </span>
    </div>
  )
}

/** A beaten Super-Villain in the Location pill's style: its corps colour, name, and what it is worth; a gold dot when a button on it is live. */
function VillainPill({ v, onOpen }: { v: BatteryVillain; onOpen: () => void }) {
  const co = CORPS[v.corps]
  return (
    <button type="button" data-sfx="cardOpen" data-dc={'villain:' + v.id} onClick={onOpen} aria-label={`${v.name}, Super-Villain you beat, ${v.vp} VP, works every turn outside the Battery's slots${v.lit ? '. Went off' : v.used ? '. Used' : v.ready ? '. Ready' : ''}`}
      className={v.lit ? 'dc-anim dc-pop dc-ease-snap' : v.ready ? 'ed-ready' : undefined}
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
    <button type="button" data-sfx="cardOpen" data-dc={'slot:' + s.inst} onClick={onOpen} aria-label={`${s.name}, Construct. ${s.fx}${s.lit ? '. Went off' : s.used ? '. Used' : ''}`} className={s.lit ? 'dc-anim dc-pop dc-ease-snap' : s.ready ? 'ed-ready' : undefined}
      style={{ ['--d' as string]: '240ms', flex: 1, minWidth: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 5, padding: '0 6px 0 3px', cursor: 'pointer', textAlign: 'left', overflow: 'hidden', position: 'relative',
        background: s.lit ? color.lanternLight : `color-mix(in oklch, ${co.cc} 45%, ${color.card})`, color: color.ink, border: '2px ' + (s.used ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 7,
        boxShadow: s.lit ? '0 0 0 3px rgba(155,230,173,.7)' : s.ready ? '2px 2px 0 ' + color.ink : 'none', opacity: s.used ? 0.75 : 1 }}>
      {viewW() < 420 ? null : <CardArt cardId={s.id} type={s.type} iconSize={18} dot={2} style={{ width: 24, height: 24, flex: 'none', borderRadius: '50%', border: '1.5px solid ' + color.ink }} />}
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 11.5, letterSpacing: '.01em', lineHeight: 0.95, overflow: 'hidden', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflowWrap: 'anywhere' }}>{s.name.toUpperCase()}</b>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: color.muted }}>{s.lit ? '✓ went off' : s.used ? 'used ✓' : s.ready ? '● READY · ' + s.fx : s.fx}</span>
      </span>
      {s.ready ? <span aria-hidden style={{ position: 'absolute', right: 3, top: 3, width: 7, height: 7, borderRadius: 4, background: color.gold, border: '1.5px solid ' + color.ink }} /> : null}
    </button>
  )
}

function EmptySlot({ n, tight }: { n: number; tight?: boolean }) {
  return (
    <span data-dc={'slot:empty' + n} aria-label="Empty Battery slot" style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, border: '2px dashed ' + color.muted, borderRadius: 7, color: color.muted, background: 'rgba(43,33,25,.05)' }}>
      {tight ? null : <ConstructPips on={0} size={7} off="currentColor" />}
      <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.06em' }}>EMPTY</span>
    </span>
  )
}

// ── The commanders' sheet ───────────────────────────────────────────────────────────────────────────────────────

export interface CommanderRow { id: string; inst: string; name: string; short: string; corps: WlCorps; words: string; kw: string | null; have: number; need: number; unlocked: boolean; cost: number
  /** the unlock's lines, each with how far you are */
  terms: { label: string; have: number; need: number }[]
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
          <div className="pg-noscroll" style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridAutoRows: 'max-content', alignContent: 'start', gap: 9, padding: '0 2px 14px 0' }}>
            {byColour(rows).map(r => <CommanderCard key={r.id} r={r} myTurn={myTurn} onCall={() => onCall(r)} onRead={() => onRead(r)} />)}
          </div>
        </div>
      </DcFrame>
    </div>
  )
}

/** Yours first, then the ones you can call now, then by colour, the cheaper before the dearer. */
const byColour = (rows: CommanderRow[]) => [...rows].sort((a, b) => Number(b.state === 'mine') - Number(a.state === 'mine') || Number(b.ready) - Number(a.ready) || a.corps.localeCompare(b.corps) || a.cost - b.cost)

function CommanderCard({ r, myTurn, onCall, onRead }: { r: CommanderRow; myTurn: boolean; onCall: () => void; onRead: () => void }) {
  const hx = CORPS_HEX[r.corps]
  const shut = r.state === 'shut'
  const left = r.terms.reduce((n, t) => n + t.need - t.have, 0)
  const label = r.state === 'mine' ? (r.inPlay ? 'IN PLAY' : 'CALL AGAIN ' + r.cost) : shut ? 'CALLED ANOTHER' : !r.unlocked ? left + ' TO GO' : r.ready ? 'CALL ' + r.cost : r.short_ > 0 ? r.short_ + ' MORE POWER' : 'CALL ' + r.cost
  const live = r.ready && myTurn
  const mine = r.state === 'mine'
  return (
    <div data-dc={'cmdrow:' + r.id} style={{ display: 'flex', flexDirection: 'column', minWidth: 0, background: color.white, border: '2px solid ' + color.ink, borderRadius: radius.tile, overflow: 'hidden', opacity: shut ? 0.55 : 1, boxShadow: live || mine ? '0 0 0 2.5px ' + color.gold + ', 2px 2px 0 2.5px ' + color.ink : '2px 2px 0 ' + color.ink }}>
      <button type="button" data-sfx="cardOpen" onClick={onRead} aria-label={`${r.name}: ${r.words}`} style={{ display: 'block', position: 'relative', height: 84, padding: 0, border: 0, borderTop: '4px solid ' + hx.hex, background: hx.hex, cursor: 'pointer', textAlign: 'left' }}>
        <CardArt cardId={r.id} type="hero" iconSize={28} dot={3} fit focus="50% 8%" style={{ position: 'absolute', inset: 0 }} />
        <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '12px 6px 4px', background: 'linear-gradient(transparent, rgba(20,14,8,.88))', display: 'flex', alignItems: 'flex-end', gap: 4 }}>
          <b style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontWeight: 400, fontSize: 14, letterSpacing: 0, lineHeight: 1, color: color.white, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</b>
          <span aria-label={r.cost + ' Power'} style={{ flex: 'none', width: 22, height: 22, borderRadius: '50%', background: color.gold, border: '1.5px solid ' + color.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 15, color: color.ink }}>{r.cost}</span>
        </span>
      </button>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5, padding: '6px 6px 7px' }}>
        {r.terms.map(t => {
          const done = t.have >= t.need
          return (
            <div key={t.label} aria-label={`${t.label}: ${t.have} of ${t.need}`} style={{ display: 'flex', flexDirection: 'column', gap: 2, opacity: done ? 0.6 : 1 }}>
              <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{done ? '✓ ' : ''}{t.label}</span>
              <span aria-hidden style={{ display: 'flex', gap: 2 }}>
                {Array.from({ length: t.need }, (_, i) => <span key={i} style={{ flex: 1, height: 6, borderRadius: 2, border: '1.5px solid ' + color.ink, background: i < t.have ? (done ? GREEN : color.gold) : 'transparent' }} />)}
              </span>
            </div>
          )
        })}
        <button type="button" data-sfx="press" data-dc={'call:' + r.id} disabled={!live} onClick={onCall} aria-label={`${label} ${r.name}`}
          style={{ marginTop: 'auto', height: 36, boxSizing: 'border-box', borderRadius: 8, cursor: live ? 'pointer' : 'default', fontFamily: font.display, fontSize: 14, letterSpacing: '.03em', padding: '0 4px', whiteSpace: 'nowrap', overflow: 'hidden',
            background: live ? color.gold : 'transparent', color: live || mine ? color.ink : color.muted, border: '2px ' + (live ? 'solid' : 'dashed') + ' ' + (live ? color.ink : color.muted), boxShadow: live ? '2px 2px 0 ' + color.ink : 'none' }}>{label}</button>
      </div>
    </div>
  )
}

