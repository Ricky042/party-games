// The TAP and ON pill bars (final_A/dc-pass, Round B 16, option E) and, in War of Light, the commander's place at
// their head (Round W, W3–W4). TAP (gold, 32 tall) holds what you press: each pill a card's short name, what it does
// and how often (ANY, 1× striped, ✕ red, PILE, USED ✓ dashed). ON (cream, 24 tall) holds what just works: Locations,
// always-on cards, the Haunts in your Crypt (violet) and a card that works from your pile. A pill tapped opens its
// note (PillNote) and the tray says USE …; the bars scroll sideways when they're full.
import type React from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CardType } from './types'
import { TypeMark } from './marks'
import { CardArt } from './CardArt'
import { DiscardPileMark, HauntMark } from './bnMarks'
import { CommanderMark } from './wlMarks'
import { CORPS_HEX } from './wlLook'
import type { WlCorps } from './wlLook'
import { color, font } from './tokens'

export type TapKind = 'any' | 'once' | 'destroy' | 'pile' | 'used'
export interface TapPillData { key: string; inst: string; name: string; fx: string; kind: TapKind; ability: string; ready: boolean
  /** War of Light: the Super-Villain's passive, pressed like a card's ability: its note's words and the tray's button */
  passive?: { sub: string; text: string; hint: string; press: string } }
export interface OnPillData { key: string; inst: string; name: string; fx: string; icon: 'type' | 'haunt' | 'pile'; type: CardType; kind: 'plain' | 'haunt' | 'lit' }
/** Your commander's place (W3): waiting (`can`: your Power covers the call), in play (active: once, passive: on),
 *  or spent this turn; `ko` times knocked out (the red +2 badge); `need`: Power short of the call. */
export interface CmdPlaceData { inst: string; cardId: string; short: string; corps: WlCorps; state: 'wait' | 'once' | 'on' | 'used'; cost: number; ko: number; can: boolean; need: number
  /** Volthoom on top: whose commander this is (the player on your left) */
  stolen?: string
  /** Saltroad: the Master's Vow (locked until kept, with progress), Omens, and the Caravan's camels */
  sr?: { kept: boolean; at: number; n: number; vow: string; omens: number; caravan: number; camels: number } }

const HOW: Record<TapKind, string> = { any: 'ANY', once: '1×', destroy: '✕', pile: 'PILE', used: 'USED ✓' }
const ONCE = 'repeating-linear-gradient(135deg, ' + color.gold + ' 0 7px, #f7d966 7px 11px)'
const PILL_BG: Record<TapKind, string> = { any: color.gold, once: ONCE, destroy: '#d02d27', pile: color.lanternLight, used: '#d9ccb2' }

/** One pill in TAP: the name, what it does, how often. */
function TapPill({ p, sel, onPress }: { p: TapPillData; sel: boolean; onPress: () => void }) {
  const used = p.kind === 'used', red = p.kind === 'destroy'
  return (
    <button type="button" data-sfx="press" data-dc={'tap:' + p.key} onClick={onPress} aria-label={`${p.name}: ${p.fx}. ${HOW[p.kind]}`} className={p.ready && !used ? 'dc-anim dc-pop dc-ease-snap' : undefined}
      style={{ ['--d' as string]: '200ms', flex: 'none', height: 32, display: 'inline-flex', alignItems: 'center', gap: 6, padding: used ? '0 4px 0 11px' : '0 4px 0 11px', background: PILL_BG[p.kind],
        border: '2px ' + (used ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 16, boxShadow: used ? 'none' : sel ? '0 0 0 3px ' + color.ink + ', 3px 3px 0 #000' : '2px 2px 0 ' + color.ink,
        transform: sel ? 'translateY(-1px)' : undefined, whiteSpace: 'nowrap', color: used ? color.muted : red ? color.white : color.ink, cursor: 'pointer' }}>
      <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 14, letterSpacing: '.03em' }}>{p.name}</b>
      {p.fx ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5 }}>{p.fx}</span> : null}
      <i style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: used ? '17px' : '20px', fontStyle: 'normal', letterSpacing: '.04em', height: 20, boxSizing: 'border-box', padding: '0 6px', borderRadius: 10,
        ...(used ? { background: 'transparent', color: color.muted, border: '1.5px solid ' + color.muted } : red ? { background: color.white, color: '#d02d27' } : { background: color.ink, color: color.card }) }}>{HOW[p.kind]}</i>
    </button>
  )
}

/** One pill in ON: its mark, name and what it does; a Haunt or a pile card violet, lit when it has gone off. */
function OnPill({ p, sel, onPress }: { p: OnPillData; sel: boolean; onPress: () => void }) {
  const lit = p.kind === 'lit'
  return (
    <button type="button" data-sfx="press" data-dc={'on:' + p.key} onClick={onPress} aria-label={`${p.name}: ${p.fx}`} className={lit ? 'dc-anim dc-pop dc-ease-snap' : undefined}
      style={{ ['--d' as string]: '260ms', ['--kp' as string]: 1.1, flex: 'none', height: 24, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 9px 0 6px', boxSizing: 'border-box', whiteSpace: 'nowrap', color: color.ink, cursor: 'pointer',
        background: lit ? color.lanternLight : p.kind === 'haunt' ? '#e7e0f7' : color.card, border: (lit ? 2 : 1.5) + 'px solid ' + color.ink, borderRadius: 12,
        boxShadow: lit ? '0 0 0 3px rgba(185,166,240,.45)' : sel ? '0 0 0 2px ' + color.ink : 'none', fontFamily: font.body, fontWeight: lit ? 700 : 600, fontSize: 11.5 }}>
      {p.icon === 'haunt' ? <HauntMark size={12} fill={lit ? color.card : color.lanternLight} /> : p.icon === 'pile' ? <DiscardPileMark size={13} /> : <TypeMark type={p.type} size={10} outline={2} />}
      <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 12.5, letterSpacing: '.03em' }}>{p.name}</b>
      {p.fx ? <span>{p.fx}</span> : null}
    </button>
  )
}

/** A bar's label: TAP (gold) or ON (ink), with its count. */
function BarLabel({ tap, n }: { tap: boolean; n: number }) {
  return (
    <span data-dc={tap ? 'tapbar' : 'onbar'} style={{ flex: 'none', width: 34, height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: tap ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: tap ? 0 : 3,
      background: tap ? color.gold : color.ink, color: tap ? color.ink : color.card, border: tap ? '2px solid ' + color.ink : 0, borderRadius: 5, fontFamily: font.display, fontSize: tap ? 13 : 11, letterSpacing: '.04em', lineHeight: 0.9 }}>
      {tap ? 'TAP' : 'ON'}<small style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9 }}>{n}</small>
    </span>
  )
}

/** A row of pills that scrolls sideways, fading out at its right edge. */
function Pills({ children }: { children: React.ReactNode }) {
  return (
    <div className="pg-noscroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', overflowY: 'hidden', flex: 1, minWidth: 0, height: '100%', alignItems: 'center', padding: '0 12px 2px 0',
      WebkitMaskImage: 'linear-gradient(90deg, #000 88%, transparent)', maskImage: 'linear-gradient(90deg, #000 88%, transparent)', scrollbarWidth: 'none' }}>{children}</div>
  )
}

/** Your commander's place (W3): the Corps header with a crown and the short name, the picture, and the foot (CALL N
 *  gold when you can pay, ink when you can't; 1× · USE striped; ON; USED ✓ dashed). Waiting it's greyed with a
 *  WAITING (or n MORE) tag; knocked out, a red +2 badge. */
export function CommanderPlace({ c, sel, onPress }: { c: CmdPlaceData; sel: boolean; onPress: () => void }) {
  const hx = CORPS_HEX[c.corps]
  const wait = c.state === 'wait'
  const disp: React.CSSProperties = { fontFamily: font.display, fontSize: 13, letterSpacing: '.04em' }
  const words = (fs: number): React.CSSProperties => ({ fontFamily: font.body, fontWeight: 700, fontSize: fs, letterSpacing: 0 })
  const look: React.CSSProperties = wait ? (c.can ? { ...disp, background: color.gold, color: color.ink } : { ...words(10.5), background: color.ink, color: color.mutedOnInk })
    : c.state === 'once' ? { ...disp, background: ONCE, color: color.ink } : c.state === 'on' ? { ...disp, background: color.card, color: color.ink }
      : { ...words(11), background: '#d9ccb2', color: color.muted }
  const foot: React.CSSProperties = { flex: 'none', height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, borderTop: '2px solid ' + color.ink, whiteSpace: 'nowrap', ...look }
  return (
    <div role="button" tabIndex={0} data-sfx="select" data-dc="cmd" onClick={onPress} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onPress() }} aria-label={`${c.short}, your ${c.sr ? 'Boon' : 'commander'}${c.stolen !== undefined ? ` (${c.sr ? 'borrowed' : 'stolen'} from ${c.stolen})` : ''}: ${wait ? (c.sr ? 'locked' : `waiting, call for ${c.cost} Power`) : c.state === 'used' ? 'used this turn' : 'in play'}`}
      style={{ flex: 'none', width: 68, height: 65, padding: 0, boxSizing: 'border-box', background: color.card, border: '2px ' + (wait && !c.can ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 5,
        boxShadow: sel ? '0 0 0 3px ' + color.ink + ', 3px 3px 0 #000' : wait && !c.can ? 'none' : '2px 2px 0 ' + color.ink, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', cursor: 'pointer', textAlign: 'left' }}>
      <span style={{ height: 15, flex: 'none', display: 'flex', alignItems: 'center', gap: 2, padding: '0 3px', background: hx.hex, borderBottom: '2px solid ' + color.ink, color: hx.light ? color.ink : color.white }}>
        <CommanderMark size={10} fill={color.white} />
        <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 10.5, letterSpacing: '.03em', whiteSpace: 'nowrap', overflow: 'hidden', lineHeight: 1 }}>{c.short}</b>
      </span>
      <span style={{ flex: 1, minHeight: 0, position: 'relative', display: 'block', ...(wait ? { filter: 'saturate(.3)', opacity: 0.75 } : {}) }}>
        <CardArt cardId={c.cardId} type="hero" iconSize={20} dot={3} fit style={{ position: 'absolute', inset: 0 }} />
      </span>
      {wait && c.stolen === undefined && !c.sr ? <span style={{ position: 'absolute', left: 3, top: 18, zIndex: 2, height: 15, padding: '0 4px', background: color.ink, color: color.card, borderRadius: 3, fontFamily: font.body, fontWeight: 700, fontSize: 9, lineHeight: '15px', letterSpacing: '.04em' }}>{c.can ? 'WAITING' : c.need + ' MORE'}</span> : null}
      {/* Volthoom: one band in the WAITING tag's place, naming whose commander it is (waiting shows in the greyed picture and the foot) */}
      {c.stolen !== undefined ? <span data-dc="stolen" style={{ position: 'absolute', left: 0, right: 0, bottom: 22, zIndex: 2, height: 12, padding: '0 2px', background: '#6a3d9a', color: color.white, fontFamily: font.body, fontWeight: 700, fontSize: 9, lineHeight: '12px', letterSpacing: 0, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>FROM {c.stolen.toUpperCase()}</span> : null}
      {c.ko ? <span style={{ position: 'absolute', right: 2, top: 17, zIndex: 2, height: 17, padding: '0 4px', boxSizing: 'border-box', background: '#d02d27', color: color.white, border: '1.5px solid ' + color.ink, borderRadius: 9, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, lineHeight: '14px' }}>+{c.ko}</span> : null}
      {c.sr ? <span data-dc="omens" style={{ position: 'absolute', right: 2, top: 17, zIndex: 2, height: 17, padding: '0 4px', boxSizing: 'border-box', background: color.gold, color: color.ink, border: '1.5px solid ' + color.ink, borderRadius: 9, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, lineHeight: '14px' }} aria-label={`${c.sr.omens} Omens`}>◉{c.sr.omens}</span> : null}
      {c.sr && wait ? <span style={{ ...foot, background: color.ink, color: color.card, ...words(10.5) }}>VOW {c.sr.at}/{c.sr.n}</span>
        : <span style={foot}>{wait ? (c.stolen !== undefined && !c.can ? `${c.need} MORE` : `CALL ${c.cost}`) : c.state === 'once' ? '1× · USE' : c.state === 'on' ? 'ON' : 'USED ✓'}</span>}
    </div>
  )
}

/** The two bars, with the commander's place at their head in War of Light. Nothing when there's nothing to show. */
export function PillBars({ tap, on, cmd, sel, onTap, onOn, onCmd, barsRef }: {
  tap: TapPillData[]; on: OnPillData[]; cmd?: CmdPlaceData | null; sel?: string | null
  onTap: (p: TapPillData) => void; onOn: (p: OnPillData) => void; onCmd?: () => void
  /** the bars' box, for the note to hang from */
  barsRef?: React.Ref<HTMLDivElement>
}) {
  if (!tap.length && !on.length && !cmd) return null
  const bars = (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
      {/* an empty bar goes (a lone TAP 0 says nothing), unless the commander's place needs both beside it */}
      {!tap.length && !cmd ? null : <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 34 }}>
        <BarLabel tap n={tap.length} />
        <Pills>{tap.map(p => <TapPill key={p.key + ':' + p.kind + (p.ready ? '+' : '')} p={p} sel={sel === 'tap:' + p.key} onPress={() => onTap(p)} />)}</Pills>
      </div>}
      {!on.length && !cmd ? null : <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 26 }}>
        <BarLabel tap={false} n={on.length} />
        <Pills>{on.map(p => <OnPill key={p.key + ':' + p.kind} p={p} sel={sel === 'on:' + p.key} onPress={() => onOn(p)} />)}</Pills>
      </div>}
    </div>
  )
  return (
    <div ref={barsRef} style={{ flex: 'none', display: 'flex', gap: 8, alignItems: 'stretch', marginRight: -12 }}>
      {cmd ? <CommanderPlace c={cmd} sel={sel === 'cmd'} onPress={() => onCmd?.()} /> : null}
      {bars}
    </div>
  )
}

/** A pill's (or the commander's) note (16p, W4a): it hangs from the bars with an arrow at what was tapped; the hand
 *  under it dims. The tray says what to do (the screen's). */
export function PillNote({ anchor, head, mark, sub, tag, text, hint, onClose }: {
  /** the element tapped (its data-dc), for the arrow */
  anchor: string; head: string; mark?: React.ReactNode; sub: React.ReactNode; tag?: React.ReactNode; text: string; hint?: string; onClose: () => void
}) {
  const [pos, setPos] = useState<{ top: number; arrow: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = document.querySelector('[data-dc="' + anchor + '"]')
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({ top: r.bottom + 12, arrow: Math.max(12, Math.min(window.innerWidth - 48, r.left + Math.min(r.width / 2, 40) - 21)) })
  }, [anchor])
  if (!pos) return <div ref={ref} />
  return (
    <>
      {/* the hand dims under the note; the tray stays lit and live (its USE / CALL) */}
      <div onClick={onClose} data-sfx="cardClose" style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 68px)', top: pos.top - 6, zIndex: 25, background: 'rgba(43,33,25,.45)' }} />
      <div className="dc-anim dc-pop dc-ease-snap" style={{ position: 'fixed', left: 12, right: 12, top: pos.top, zIndex: 31, background: color.card, border: '2.5px solid ' + color.ink, borderRadius: 10, boxShadow: '5px 5px 0 #000',
        padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, color: color.ink, transformOrigin: pos.arrow + 9 + 'px 0', ['--d' as string]: '200ms', ['--kp' as string]: 1 } as React.CSSProperties}>
        <span style={{ position: 'absolute', top: -11, left: pos.arrow - 12, width: 18, height: 18, background: color.card, borderLeft: '2.5px solid ' + color.ink, borderTop: '2.5px solid ' + color.ink, transform: 'rotate(45deg)' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          {mark}
          <span style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{head}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, whiteSpace: 'nowrap' }}>{sub}</span>
          {tag ? <span style={{ marginLeft: 'auto', flex: 'none' }}>{tag}</span> : null}
        </div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.3 }}>{text}</div>
        {hint ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.35, color: color.muted }}>{hint}</div> : null}
      </div>
    </>
  )
}

/** The how-often tag on its own (the note's corner, 16p: 1× A TURN). */
export function HowTag({ kind }: { kind: TapKind }) {
  const words: Record<TapKind, string> = { any: 'ANY TIME', once: '1× A TURN', destroy: '✕ DESTROY IT', pile: 'FROM YOUR PILE', used: 'USED ✓' }
  return <span style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 8px', boxSizing: 'border-box', background: PILL_BG[kind], border: '2px solid ' + color.ink, borderRadius: 13, fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.04em', color: kind === 'destroy' ? color.white : color.ink }}>{words[kind]}</span>
}
