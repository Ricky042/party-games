// The Rework's takeovers in Direct Edition (design_handoff_rework/README.md §3, §5): the card call (every choice a card
// asks: Corrupt, Mutate, Mimic, flip back, options, "attach to", discards; 17, 22–24, M19), the attack with its DEFEND
// rows (19), a Super-Villain revealed with its First Appearance and Hush's requirement (20), the flip screen (15), the
// start of your turn (06: Rituals, then upkeep) and the Backstory draft (03–05).
import { useState } from 'react'
import type React from 'react'
import { PACE } from '../motion/timing'
import type { CardFaceData } from '../types'
import { DcFrame } from '../Frame'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../BottomBar'
import { viewW } from '../../../design/simulate'
import { rw, disp, num, body, shout, rwGround } from './theme'
import { Burst, Glyph, Mark, SeatDisc, SRC } from './parts'
import type { MarkId, Src } from './parts'
import { Art, RwCover, RwDraftCard, RwMini, RwTile, Rules, Tick, TypeLine } from './cards'
import { RwStrip, isShort } from './RwViews'
import type { RwSeat } from './RwViews'

const mo = (v: Record<string, string | number>) => v as React.CSSProperties

/** Conic rays (8° wedges) filling the screen, under a radial ink vignette. */
export function CallRays({ a, b, vignette = true, at = '50% 40%' }: { a: string; b: string; vignette?: boolean; at?: string }) {
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      <div className="dc-spin-loop" style={{ position: 'absolute', left: '50%', top: '40%', width: '200vmax', height: '200vmax', margin: '-100vmax 0 0 -100vmax',
        background: `repeating-conic-gradient(from -4deg at 50% 50%, ${a} 0deg 8deg, ${b} 8deg 16deg)` }} />
      {vignette ? <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at ${at}, transparent 25%, rgba(26,27,43,.72) 80%)` }} /> : null}
    </div>
  )
}

/** A white caption box with the source glyph: "JOHN CONSTANTINE · YOUR CARD". */
export function CaptionBox({ children, glyph, style }: { children: React.ReactNode; glyph?: Src; style?: React.CSSProperties }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: rw.white, border: '2.5px solid ' + rw.ink, boxShadow: '4px 4px 0 ' + rw.ink, padding: '6px 10px', ...body(13, 700, { lineHeight: 1.2 }), color: rw.ink, textTransform: 'uppercase', letterSpacing: '.02em', ...style }}>
      {glyph ? <Glyph s={glyph} size={14} /> : null}{children}
    </div>
  )
}

/** A comic panel: card, 3 ink, 4/4 shadow, a halftone corner, tilted ±1.5°. Chosen: gold with the ink tick corner;
 *  unavailable: dashed. */
export function Panel({ children, on, off, tilt = -1.5, onClick, style, label, delay = 0 }: { children: React.ReactNode; on?: boolean; off?: boolean; tilt?: number; onClick?: () => void; style?: React.CSSProperties; label?: string; delay?: number }) {
  return (
    <div role={onClick ? 'button' : undefined} aria-pressed={onClick ? !!on : undefined} aria-label={label} onClick={off ? undefined : e => { pressed(e.currentTarget); onClick?.() }}
      className="dc-anim rw-panel dc-ease-snap" style={{ position: 'relative', boxSizing: 'border-box', background: off ? 'rgba(248,245,236,.75)' : on ? rw.gold : rw.card, color: rw.ink,
        border: '3px ' + (off ? 'dashed' : 'solid') + ' ' + rw.ink, borderRadius: 4, boxShadow: off ? 'none' : '4px 4px 0 ' + rw.ink, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 44,
        cursor: onClick && !off ? 'pointer' : undefined, ...mo({ '--r': tilt + 'deg', '--d': '260ms', '--t': delay + 'ms' }), ...style }}>
      <div aria-hidden style={{ position: 'absolute', right: 0, bottom: 0, width: '60%', height: '60%', backgroundImage: 'radial-gradient(circle, rgba(26,27,43,.16) 1.2px, transparent 1.5px)', backgroundSize: '5px 5px',
        WebkitMaskImage: 'linear-gradient(315deg, #000, transparent 70%)', maskImage: 'linear-gradient(315deg, #000, transparent 70%)', pointerEvents: 'none' }} />
      {on ? <span className="dc-anim rw-pop dc-ease-snap" style={{ ...mo({ '--d': '160ms', '--t': '0ms' }), position: 'absolute', top: -3, right: -3, zIndex: 3, width: 30, height: 30, boxSizing: 'border-box', border: '3px solid ' + rw.ink, background: rw.ink, color: rw.gold, display: 'flex', alignItems: 'center', justifyContent: 'center', ...num(18) }}>✓</span> : null}
      {children}
    </div>
  )
}

// ── The card call (17, 22–24) ──

/** M19's press: the panel or tile dips to .97 and back (90 Out); nothing under reduced motion. */
function pressed(el: HTMLElement) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || el.closest('[data-dc-reduced]')) return
  el.animate([{ scale: '1' }, { scale: '.97' }, { scale: '1' }], { duration: 90 * PACE, easing: 'cubic-bezier(.2,.8,.2,1)' })
}

export interface CallChoice {
  key: string
  /** a card to pick (drawn as a tile) or an option (drawn as a panel) */
  card?: CardFaceData
  title?: string; big?: string; line?: string; art?: React.ReactNode
  off?: boolean; offLine?: string
  /** across both columns (Mutate's BOTH) */
  wide?: boolean
}

export interface CardCallProps {
  /** the keyword as a shout: CORRUPT?, MUTATE!, MIMIC 4, FLIP BACK!, DISCARD 1 */
  word: string
  /** under the shout: "JOHN CONSTANTINE · YOUR CARD" */
  caption: string
  source?: CardFaceData
  /** the rays' source (the asking card's); 'flip' = chrome on ink */
  tone: Src | 'flip'
  question?: string
  choices: CallChoice[]
  /** how many to pick; options pick one */
  min: number; max: number
  selected: string[]
  onToggle: (key: string) => void
  /** what the bar says: "CORRUPT · DRAW 2", "DISCARD PUNCH" */
  confirmLabel: string | null
  onConfirm: () => void
  onSkip?: { label: string; onPress: () => void }
  onRead?: (key: string) => void
  onLook?: () => void
  footer?: React.ReactNode
  /** Mimic: the Pack as a strip under the panels */
  strip?: React.ReactNode
  /** a layout of its own between the card and the bar (Mutate's fork, Mimic's ghost) */
  stage?: React.ReactNode
}

export function RwCardCall(p: CardCallProps) {
  const short = isShort()
  const [leaving, setLeaving] = useState(false)
  const reducedNow = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !!document.querySelector('[data-dc-reduced]')
  const confirm = () => {
    if (leaving) return
    setLeaving(true)
    window.setTimeout(p.onConfirm, (reducedNow() ? 150 : 400) * PACE)
  }
  const away = leaving ? { className: 'dc-anim rw-fade-out dc-ease-in rw-out', style: mo({ '--d': '240ms' }) } : null
  const a = p.tone === 'flip' ? rw.ink : SRC[p.tone].c2, b = p.tone === 'flip' ? '#3a3d55' : SRC[p.tone].c
  const cards = p.choices.some(c => c.card)
  const n = p.choices.length
  // two columns for two options, or two and one across (Mutate's A, B and BOTH)
  const pair = !cards && (n === 2 || (n === 3 && !!p.choices[2].wide))
  const coverW = Math.round(Math.min(190, Math.max(130, viewW() * (cards && n > 2 ? 0.34 : 0.44))))
  return (
    <div data-dc="takeover" role="dialog" aria-label={p.word + ' · ' + p.caption} style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
      <DcFrame on="none" className="dc-anim rw-call-in dc-ease-out" style={{ ...rwGround.ink, color: rw.card, ...mo({ '--d': '320ms' }) }}>
        <div className={leaving ? 'dc-anim rw-fade-out dc-ease-in rw-out' : undefined} style={{ position: 'absolute', inset: 0, ...(leaving ? mo({ '--d': '280ms', '--t': '120ms' }) : {}), animationFillMode: 'forwards' }}><CallRays a={a} b={b} /></div>
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
          <div className="dc-anim rw-slam dc-ease-snap" style={{ ...shout(short ? 44 : viewW() >= 430 ? 60 : 54), transform: 'rotate(-4deg)', transformOrigin: 'left center', ...mo({ '--d': '240ms', '--t': '120ms' }) }}>{p.word}</div>
          <CaptionBox glyph={p.source?.rw?.src[0]}>{p.caption}</CaptionBox>
        </div>
        {p.stage ?? (p.source ? (
          <div style={{ position: 'relative', zIndex: 2, flex: cards ? 'none' : '0 1 auto', maxHeight: cards ? undefined : short ? '34%' : '42%', minHeight: 0, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <div className="dc-anim rw-rise dc-ease-out" onClick={p.onRead ? () => p.onRead!('source') : undefined} style={{ transform: 'rotate(-3deg)', ...mo({ '--d': '360ms', '--t': '160ms' }), cursor: p.onRead ? 'pointer' : undefined, maxHeight: cards ? (short ? 150 : 210) : '100%', display: 'flex' }}>
              <RwCover card={p.source} width={coverW} artMax={cards ? 70 : 150} style={{ maxHeight: cards ? (short ? 150 : 210) : '100%' }} />
            </div>
          </div>
        ) : null)}
        {p.question ? <div style={{ position: 'relative', zIndex: 2, flex: 'none', textAlign: 'center', ...disp(short ? 19 : 22), color: rw.card, textShadow: '2px 2px 0 ' + rw.ink }}>{p.question}</div> : null}
        <div className={away?.className} style={{ ...away?.style, animationFillMode: 'forwards', position: 'relative', zIndex: 2, flex: '1 1 0', minHeight: pair ? 130 : 0, display: 'grid', gap: 10,
          gridTemplateColumns: cards || pair ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,1fr)',
          gridAutoRows: cards ? 'minmax(58px, 112px)' : pair ? 'minmax(56px, 1fr)' : 'minmax(56px, auto)', ...(pair && n === 3 ? { gridTemplateRows: 'minmax(90px, 1fr) auto' } : {}),
          alignContent: cards ? 'end' : 'stretch', paddingRight: 4 }}>
          {p.choices.map((c, i) => {
            const on = p.selected.includes(c.key)
            const tilt = i % 2 ? 1.5 : -1.5
            if (c.card) {
              return (
                <div key={c.key} data-dc={'hand:' + c.key} className="dc-anim rw-panel dc-ease-snap" style={{ position: 'relative', ...mo({ '--r': tilt + 'deg', '--d': '260ms', '--t': 420 + i * 70 + 'ms' }), minHeight: 58 }}>
                  <RwTile card={c.card} onClick={c.off ? undefined : () => { const el = document.querySelector<HTMLElement>(`[data-dc="hand:${c.key}"]`); if (el) pressed(el); p.onToggle(c.key) }} dim={c.off}
                    style={on ? { boxShadow: `0 0 0 3px ${rw.gold}, 2px 2px 0 3px ${rw.ink}` } : undefined} />
                  {on ? <span className="dc-anim rw-pop dc-ease-snap" style={{ position: 'absolute', top: -8, right: -8, zIndex: 5, ...mo({ '--d': '160ms', '--t': '0ms' }) }}><Tick /></span> : null}
                  {p.onRead ? (
                    <button onClick={() => p.onRead!(c.key)} aria-label={'Read ' + c.card.name} style={{ position: 'absolute', right: 0, bottom: 0, zIndex: 4, width: 44, height: 44, background: 'transparent', border: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', padding: 4, cursor: 'pointer' }}>
                      <span style={{ ...disp(10), background: rw.card, color: rw.ink, border: '1.5px solid ' + rw.ink, borderRadius: 3, padding: '2px 3px' }}>READ</span>
                    </button>
                  ) : null}
                </div>
              )
            }
            return (
              <Panel key={c.key} on={on} off={c.off} tilt={c.wide ? 0 : tilt} delay={420 + i * 70} onClick={() => p.onToggle(c.key)} label={c.title ?? c.big} style={c.wide ? { gridColumn: '1 / -1' } : undefined}>
                {(() => {
                  const col = pair && !c.wide
                  return (
                    <div style={{ position: 'relative', zIndex: 1, flex: 1, minHeight: 0, display: 'flex', flexDirection: col ? 'column' : 'row', alignItems: col ? 'stretch' : 'center', gap: col ? 4 : 10, padding: col ? '8px 10px' : '8px 12px' }}>
                      {c.title ? <div style={{ flex: 'none', ...disp(col ? 22 : 20, { lineHeight: 0.95 }) }}>{c.title}</div> : null}
                      {c.art ? <div style={{ flex: col && !c.big ? '1 1 0' : 'none', minHeight: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c.art}</div> : null}
                      {/* with art above it, the big line is a line of its own, not a share of the room */}
                      {c.big ? <div style={{ flex: col && !c.art ? '1 1 0' : 'none', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: col ? 'center' : 'flex-start', ...disp(col ? (c.art ? (short ? 20 : 26) : 34) : 22, { lineHeight: 0.95 }), fontStyle: 'normal', textAlign: col ? 'center' : 'left', whiteSpace: 'nowrap' }}>{c.big}</div> : null}
                      {c.line || c.offLine ? <div style={{ flex: col ? 'none' : '1 1 0', minWidth: 0, ...body(12.5, 700, { lineHeight: 1.25 }) }}>{c.off ? c.offLine ?? c.line : c.line}</div> : null}
                    </div>
                  )
                })()}
              </Panel>
            )
          })}
        </div>
        {p.strip}
        {p.footer ? <div style={{ position: 'relative', zIndex: 2, flex: 'none', textAlign: 'center', ...body(12, 600), color: rw.mutedOnInk }}>{p.footer}</div> : null}
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', flexDirection: 'column' }}>
          <BottomBar>
            {p.onLook ? <SecondaryButton tight onPress={p.onLook}>Look</SecondaryButton> : null}
            {p.onSkip ? <SecondaryButton tight onPress={p.onSkip.onPress}>{p.onSkip.label}</SecondaryButton> : null}
            {p.confirmLabel ? <PrimaryButton onPress={confirm}><span style={{ ...disp(viewW() < 390 ? 20 : 23), overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.confirmLabel}</span></PrimaryButton>
              : <WaitingButton><span style={body(15, 700)}>{p.max > 1 ? `Pick ${p.min === p.max ? p.max : 'up to ' + p.max}` : 'Pick one'}</span></WaitingButton>}
          </BottomBar>
        </div>
      </DcFrame>
    </div>
  )
}

/** Mutate's fork: the card on top, two lines down to A and B. */
export function MutateStage({ source }: { source: CardFaceData }) {
  const short = isShort()
  return (
    <div style={{ position: 'relative', zIndex: 2, flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div className="dc-anim rw-rise dc-ease-out" style={{ transform: 'rotate(-3deg)', ...mo({ '--d': '360ms', '--t': '200ms' }), minHeight: 0, flex: '1 1 0', display: 'flex' }}>
        <RwCover card={source} width={short ? 140 : 160} artMax={short ? 60 : 110} style={{ maxHeight: '100%' }} />
      </div>
      <svg aria-hidden width="70%" height="24" viewBox="0 0 200 24" preserveAspectRatio="none" style={{ flex: 'none' }}>
        <path d="M100 0V8M100 8C60 8 20 10 10 24M100 8C140 8 180 10 190 24" fill="none" stroke={rw.gold} strokeWidth="3" />
        <path d="M100 0V8M100 8C60 8 20 10 10 24M100 8C140 8 180 10 190 24" fill="none" stroke={rw.ink} strokeWidth="1" />
      </svg>
    </div>
  )
}

/** Mimic's stage: the card pointing at a dashed ghost of the chosen text. */
export function MimicStage({ source, copying }: { source: CardFaceData; copying?: CardFaceData }) {
  const short = isShort()
  return (
    <div style={{ position: 'relative', zIndex: 2, flex: '1 1 0', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      <div className="dc-anim rw-rise dc-ease-out" style={{ transform: 'rotate(-5deg)', ...mo({ '--d': '360ms', '--t': '200ms' }), display: 'flex', maxHeight: '100%' }}>
        <RwCover card={source} width={short ? 130 : 150} artMax={short ? 70 : 120} style={{ maxHeight: '100%' }} />
      </div>
      <svg aria-hidden width="34" height="20" viewBox="0 0 34 20"><path d="M2 10H28M20 3L29 10L20 17" fill="none" stroke={rw.gold} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div style={{ flex: '0 1 150px', minWidth: 0, border: '2.5px dashed ' + rw.gold, borderRadius: 6, padding: '8px 10px', background: 'rgba(26,27,43,.55)', transform: 'rotate(3deg)', color: rw.card }}>
        <div style={{ ...body(10, 700, { lineHeight: 1 }), letterSpacing: '.1em', color: rw.gold }}>COPYING</div>
        {copying ? (
          <>
            <div style={{ ...disp(20, { lineHeight: 0.95 }), margin: '4px 0' }}>{copying.name}</div>
            <Rules text={copying.text} style={{ fontSize: 13 }} />
            <div style={{ ...body(11, 600), color: rw.mutedOnInk, marginTop: 4 }}>Text only: no Deploy stay, no pip.</div>
          </>
        ) : <div style={{ ...body(13, 600), color: rw.mutedOnInk, marginTop: 4 }}>Pick a card in the Pack</div>}
      </div>
    </div>
  )
}

/** Mimic's strip: the Pack as minis; those that can't be copied greyed with why. */
export function MimicStrip({ x, cards, selected, onPick }: { x: number; cards: { key: string; card: CardFaceData; why?: string }[]; selected?: string; onPick: (key: string) => void }) {
  const ok = cards.filter(c => !c.why).length
  return (
    <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', color: rw.card }}>
        <span style={disp(17)}>The Pack · cost {x} or less</span><span style={{ ...body(12, 600), color: rw.mutedOnInk }}>{ok} can be copied</span>
      </div>
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '6px 2px 14px', scrollbarWidth: 'none' }}>
        {cards.map(c => (
          <div key={c.key} style={{ position: 'relative', flex: 'none', opacity: c.why ? 0.5 : 1, ...(selected === c.key ? { boxShadow: `0 0 0 3px ${rw.gold}`, borderRadius: 6 } : {}) }}>
            <RwMini card={c.card} w={56} h={82} onClick={c.why ? undefined : () => onPick(c.key)} />
            {c.why ? <span style={{ position: 'absolute', left: 4, right: 4, bottom: -9, ...body(8.5, 700, { lineHeight: '11px' }), background: rw.card, color: rw.ink, border: '1.2px solid ' + rw.ink, borderRadius: 3, textAlign: 'center', whiteSpace: 'nowrap' }}>{c.why}</span> : null}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Corrupt's panel art: the Weakness, then what it buys. */
export function CorruptArt({ what }: { what: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ display: 'inline-flex', transform: 'rotate(-6deg)' }}><RwMini card={{ id: 'weakness', name: 'Weakness', type: 'weakness', cost: 0, vp: -1, text: '', rw: { src: ['colourless'], sub: 'weakness', art: true } }} w={40} h={58} /></span>
      <span style={disp(20)}>→</span>
      <Burst n={<span style={{ ...shout(what.length > 6 ? 12 : 14, { color: rw.ink, WebkitTextStroke: '0', textShadow: 'none' }), display: 'block', textAlign: 'center', lineHeight: 0.9, whiteSpace: 'pre-line', maxWidth: 46 }}>{what.replace(' ', '\n')}</span>} size={72} label="" />
    </div>
  )
}

// ── 19 · An attack ──

export interface RwAttackProps {
  compact: boolean
  attackCard: CardFaceData
  attackText: string
  caption: string
  defenses: { key: string; card: CardFaceData; line: string }[]
  others: string
  takeIt: string
  onBlock?: (key: string) => void
  onTake: () => void
  onLook?: () => void
  exit?: 'blocked' | 'taken'
  blockedKey?: string
}

export function RwAttackView(p: RwAttackProps) {
  const short = isShort()
  return (
    <div role="alertdialog" aria-label="Incoming attack" data-dc="takeover" style={{ position: 'fixed', inset: 0, zIndex: 50, pointerEvents: p.exit ? 'none' : undefined }}>
      <DcFrame on="none" className={p.exit ? 'dc-anim dc-fade-out dc-ease-in dc-fwd' : undefined} style={{ background: rw.alarm, color: rw.card, ...(p.exit ? mo({ '--d': '260ms', '--t': '360ms' }) : {}) }}>
        <CallRays a={rw.alarm} b={rw.alarmDark} vignette={false} />
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
          <div className="dc-anim rw-slam dc-ease-snap" style={{ ...shout(short ? 48 : 58), transform: 'rotate(-4deg)', transformOrigin: 'left center', ...mo({ '--d': '240ms' }) }}>INCOMING!</div>
          <CaptionBox>{p.caption}</CaptionBox>
        </div>
        <div data-dc="attackCard" style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', minHeight: short ? 76 : 92, background: rw.card, color: rw.ink, border: '3px solid ' + rw.ink, boxShadow: '4px 4px 0 ' + rw.ink }}>
          <Art card={p.attackCard} sil={30} style={{ width: short ? 80 : 98, flex: 'none', borderRight: '2.5px solid ' + rw.ink }} />
          <div style={{ flex: 1, minWidth: 0, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 3, justifyContent: 'center' }}>
            <b style={disp(short ? 20 : 24)}>{p.attackCard.name}</b>
            <TypeLine card={p.attackCard} z={11} />
            <Rules text={p.attackText} style={{ fontSize: 13 }} />
          </div>
        </div>
        {p.defenses.length ? (
          <div style={{ position: 'relative', zIndex: 2, flex: 'none' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', height: 32, padding: '0 12px', border: '2.5px solid ' + rw.ink, borderRadius: 16, background: rw.card, color: rw.ink, ...disp(15) }}>Defend with one card · {p.defenses.length} in hand</span>
          </div>
        ) : null}
        <div style={{ position: 'relative', zIndex: 2, flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
          {p.defenses.map(d => (
            <div key={d.key} data-dc={'defense:' + d.key} className={p.exit === 'blocked' && p.blockedKey === d.key ? 'dc-anim dc-lift dc-ease-out' : 'dc-anim dc-rise dc-ease-out'}
              style={{ flex: '0 0 auto', minHeight: short ? 62 : 80, maxHeight: 96, display: 'flex', background: rw.card, color: rw.ink, border: '2.5px solid ' + rw.ink, boxShadow: '3px 3px 0 ' + rw.ink }}>
              <Art card={d.card} sil={26} style={{ width: short ? 56 : 64, flex: 'none', borderRight: '2.5px solid ' + rw.ink }} />
              <div style={{ flex: 1, minWidth: 0, padding: '6px 9px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3 }}>
                <b style={{ ...disp(19), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.card.name}</b>
                <span style={body(12.5, 600, { lineHeight: 1.25 })}>{d.line}</span>
              </div>
              <button onClick={p.onBlock ? () => p.onBlock!(d.key) : undefined} style={{ flex: 'none', width: 74, border: 0, borderLeft: '2.5px solid ' + rw.ink, background: rw.gold, color: rw.ink, ...disp(17), cursor: 'pointer' }}>Defend</button>
            </div>
          ))}
        </div>
        {p.others ? <div style={{ position: 'relative', zIndex: 2, flex: 'none', background: 'rgba(26,27,43,.82)', color: rw.card, borderRadius: 4, padding: '6px 9px', ...body(12, 600, { lineHeight: 1.25 }) }}>{p.others}</div> : null}
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', flexDirection: 'column' }}>
          <BottomBar>
            {p.onLook ? <SecondaryButton tight onPress={p.onLook}>Look</SecondaryButton> : null}
            <button onClick={p.onTake} style={{ flex: 1, height: 52, border: '2.5px solid ' + rw.ink, background: rw.card, borderRadius: 6, color: rw.ink, ...disp(23), cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Take it{p.takeIt ? ' · ' + p.takeIt : ''}</button>
          </BottomBar>
        </div>
      </DcFrame>
    </div>
  )
}

// ── 20 · A Super-Villain revealed ──

export function RwRevealView({ card, left, firstAppearance, needsFlip, chips, action, onAction }: {
  card: CardFaceData; left: number; firstAppearance?: string; needsFlip?: boolean
  chips: { seat: number; initial: string; you: boolean; status: string }[]; action: string; onAction: () => void
}) {
  const short = isShort()
  const w = short ? 250 : viewW() >= 430 ? 320 : 296
  return (
    <div role="alertdialog" data-dc="takeover" aria-label={'New Super-Villain: ' + card.name} style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
      <DcFrame on="none" style={{ background: rw.villain, color: rw.card }}>
        <CallRays a={rw.villain} b="#7a2a76" vignette={false} />
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div className="dc-anim rw-slam dc-ease-snap" style={{ ...shout(short ? 36 : 44, { lineHeight: 0.92 }), transform: 'rotate(-4deg)', transformOrigin: 'left center', ...mo({ '--d': '240ms' }) }}>NEW<br />SUPER-VILLAIN!</div>
          <CaptionBox style={{ marginLeft: 'auto', textTransform: 'none' }}>Every phone · {left} left</CaptionBox>
        </div>
        <div style={{ position: 'relative', zIndex: 2, flex: '1 1 0', minHeight: 0, display: 'flex', justifyContent: 'center' }}>
          <div data-dc="revealTravel" className="dc-anim dc-fly dc-ease-out" style={{ display: 'flex', maxHeight: '100%', ...mo({ '--d': '420ms', '--k0': 0.4, '--o0': 0, '--t': '140ms' }) }}>
            <RwCover card={card} width={w} artMax={short ? 120 : 260} bands={<>
              {firstAppearance ? <div style={{ margin: '0 10px 8px', background: rw.alarm, color: '#fff', border: '2px solid ' + rw.ink, padding: '6px 9px' }}><b style={{ ...disp(15), display: 'block' }}>First Appearance · every player</b><span style={body(13, 600, { lineHeight: 1.3 })}>{firstAppearance}</span></div> : null}
              {needsFlip ? <div style={{ margin: '0 10px 8px', background: rw.ink, color: '#fff', padding: '7px 9px', display: 'flex', gap: 8, alignItems: 'center' }}><Mark k="lock" size={18} col="#fff" /><span style={body(12.5, 600, { lineHeight: 1.3 })}>To defeat {card.name} you must have a transformed card in play.</span></div> : null}
            </>} />
          </div>
        </div>
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {chips.map((c, i) => (
            <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 30, padding: '0 9px 0 3px', border: '2px solid ' + rw.ink, borderRadius: 15, background: rw.card, color: rw.ink, ...body(12, 600, { lineHeight: 1 }), whiteSpace: 'nowrap', overflow: 'hidden' }}>
              <SeatDisc seat={c.seat} initial={c.initial} size={22} />{c.you ? 'You' : ''} {c.status}
            </span>
          ))}
        </div>
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', flexDirection: 'column' }}>
          <BottomBar><PrimaryButton onPress={onAction}><span style={disp(23)}>{action}</span></PrimaryButton></BottomBar>
        </div>
      </DcFrame>
    </div>
  )
}

// ── 15 · The flip screen ──

export function RwFlipView({ front, back, cost, power, discount, onBack, onFlip }: {
  front: CardFaceData; back: CardFaceData; cost: number; power: number; discount?: string; onBack: () => void; onFlip?: () => void
}) {
  const short = isShort()
  const can = cost <= power
  const label = cost === 0 ? 'FLIP FREE' : `FLIP FOR ${cost}${discount ? ' · ' + discount : ' · ' + (power - cost) + ' LEFT'}`
  return (
    <div data-dc="takeover" role="dialog" aria-label={'Transform ' + front.name} style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
      <DcFrame on="ink">
        <CallRays a={rw.ink} b="#1f2a6b" vignette={false} />
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button onClick={onBack} style={{ minHeight: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 12px', border: '2.5px solid ' + rw.ink, borderRadius: 18, ...disp(15), background: rw.card, color: rw.ink }}>← Table</span>
          </button>
          <span style={{ marginLeft: 'auto' }}><Burst n={power} size={short ? 50 : 58} label="" /></span>
        </div>
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', textAlign: 'center' }}>
          <div className="dc-anim rw-slam dc-ease-snap" style={{ ...shout(short ? 44 : 54), display: 'inline-block', transform: 'rotate(-4deg)', ...mo({ '--d': '240ms' }) }}>TRANSFORM!</div>
          <div style={{ ...body(14, 700, { lineHeight: 1.3 }), color: rw.card, marginTop: 6 }}>Pay {cost} Power. It flips for good.</div>
        </div>
        <div style={{ position: 'relative', zIndex: 2, flex: '1 1 0', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <div style={{ transform: 'rotate(-7deg) translateY(16px)', flex: 'none', display: 'flex' }}><RwCover card={{ ...front, rw: { ...front.rw!, tf: undefined } }} width={short ? 118 : 140} artMax={90} /></div>
          <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <Mark k="transform" size={short ? 30 : 36} col={rw.gold} sw={2.6} /><span style={num(18, { color: rw.gold })}>{cost}</span>
          </div>
          <div className="dc-anim rw-turn-b dc-ease-out" style={{ transform: 'rotate(3deg)', flex: 'none', display: 'flex', maxHeight: '100%', ...mo({ '--d': '520ms' }) }}>
            <RwCover card={back} width={short ? 180 : viewW() >= 430 ? 214 : 200} artMax={short ? 110 : 150} />
          </div>
        </div>
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', color: rw.card, ...body(13, 600, { lineHeight: 1.35 }), textAlign: 'center' }}>
          {back.name} works from the next time you play it. {front.name}’s Power stays this turn.
        </div>
        <div style={{ position: 'relative', zIndex: 2, flex: 'none', display: 'flex', flexDirection: 'column' }}>
          <BottomBar>
            <SecondaryButton onPress={onBack}>Back</SecondaryButton>
            {can && onFlip ? <PrimaryButton onPress={onFlip}><span style={disp(viewW() < 390 ? 20 : 23)}>{label}</span></PrimaryButton>
              : <WaitingButton><span style={body(15, 700)}>+{cost - power} more Power</span></WaitingButton>}
          </BottomBar>
        </div>
      </DcFrame>
    </div>
  )
}

// ── 06 · The start of your turn: Rituals resolved, then upkeep ──

export function RwStartView({ seats, onSeat, onLog, rituals, deployed, keep, onKeep, hand, discards, onDiscard, need, onConfirm, locked, onLook }: {
  seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void
  rituals: { name: string; line: string }[]
  deployed: { key: string; card: CardFaceData }[]; keep: string[]; onKeep: (key: string, on: boolean) => void
  hand: { key: string; card: CardFaceData }[]; discards: string[]; onDiscard: (key: string) => void
  need: number; onConfirm: () => void
  /** the keeps are decided (the engine's second step): the rows can't change */
  locked?: boolean
  /** step out to look at the table (the pill brings you back), as for any choice */
  onLook?: () => void
}) {
  const short = isShort()
  const ready = discards.length === need
  const label = keep.length ? `KEEP ${keep.length} · DISCARD ${discards.length === 1 ? (hand.find(h => h.key === discards[0])?.card.name ?? '1').toUpperCase() : discards.length}` : 'LET ALL GO'
  return (
    <DcFrame>
      <RwStrip seats={seats} onSeat={onSeat} onLog={onLog} />
      <span style={{ flex: 'none', ...disp(short ? 24 : 28) }}>Start of your turn</span>
      {rituals.map((r, i) => (
        <div key={i} className="dc-anim rw-fade dc-ease-out" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: rw.ink, color: rw.card, borderRadius: 6, ...mo({ '--d': '200ms', '--t': i * 160 + 'ms' }) }}>
          <Mark k="ritual" size={18} col={rw.card} />
          <span style={{ ...body(13, 700, { lineHeight: 1.25 }), flex: 1 }}><b style={disp(15)}>Ritual · {r.name}</b> {r.line}</span>
          <span style={num(16, { color: rw.gold })}>✓</span>
        </div>
      ))}
      {deployed.length ? <span style={{ flex: 'none', ...disp(19) }}>Upkeep · {deployed.length} Deployed</span> : null}
      {deployed.map(d => {
        const on = keep.includes(d.key)
        return (
          <div key={d.key} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px', border: '2.5px ' + (on ? 'solid' : 'dashed') + ' ' + rw.ink, borderRadius: 6, background: on ? rw.card : 'transparent', boxShadow: on ? '3px 3px 0 ' + rw.ink : 'none' }}>
            <RwMini card={d.card} w={44} h={64} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ ...disp(19), display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.card.name}</b>
              <div style={{ ...body(12, 600), color: rw.muted, display: 'flex', gap: 4, alignItems: 'center' }}><Mark k="deploy" size={12} />Deployed · discard 1 to keep</div>
            </div>
            <div role="group" aria-label={'Keep or let go ' + d.card.name} style={{ display: 'flex', border: '2px solid ' + rw.ink, borderRadius: 6, overflow: 'hidden', height: 44, flex: 'none', opacity: locked ? 0.7 : 1 }}>
              <button disabled={locked} onClick={() => onKeep(d.key, true)} aria-pressed={on} style={{ border: 0, padding: '0 10px', ...disp(15), background: on ? rw.ink : 'transparent', color: on ? rw.gold : rw.ink, cursor: 'pointer' }}>Keep</button>
              <button disabled={locked} onClick={() => onKeep(d.key, false)} aria-pressed={!on} style={{ border: 0, borderLeft: '2px solid ' + rw.ink, padding: '0 8px', ...disp(15), background: on ? 'transparent' : rw.ink, color: on ? rw.ink : rw.card, cursor: 'pointer' }}>Let go</button>
            </div>
          </div>
        )
      })}
      {need ? (
        <div style={{ flex: 'none', height: 44, background: rw.ink, color: rw.card, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 12px' }}>
          <b style={disp(19)}>Discard {need} to keep {need}</b><b style={num(22, { color: rw.gold })}>{discards.length} / {need}</b>
        </div>
      ) : null}
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 7, gridAutoRows: 'minmax(58px, 1fr)', alignContent: 'stretch', opacity: need ? 1 : 0.55 }}>
        {hand.map(c => {
          const on = discards.includes(c.key)
          return <RwTile key={c.key} dc={'hand:' + c.key} card={c.card} short={short} onClick={need ? () => onDiscard(c.key) : undefined}
            style={on ? { boxShadow: `0 0 0 3px ${rw.gold}, 2px 2px 0 3px ${rw.ink}` } : undefined} />
        })}
      </div>
      <BottomBar>
        {onLook ? <SecondaryButton tight onPress={onLook}>Look</SecondaryButton> : null}
        {ready ? <PrimaryButton onPress={onConfirm}><span style={{ ...disp(viewW() < 390 ? 20 : 23), overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span></PrimaryButton>
          : <WaitingButton><span style={body(15, 700)}>Pick {need - discards.length} to discard</span></WaitingButton>}
      </BottomBar>
    </DcFrame>
  )
}

// ── 03–05 · The Backstory draft ──

export function RwDraftView({ seats, step, line, cards, selected, onSelect, onRead, kept, status, onKeep, waiting }: {
  seats: RwSeat[]; step: 1 | 2 | 'done'; line: React.ReactNode
  cards: { key: string; card: CardFaceData }[]; selected?: string; onSelect?: (key: string) => void; onRead?: (key: string) => void
  kept?: CardFaceData; status: { seat: number; initial: string; text: string }[]
  onKeep?: () => void; waiting?: string
}) {
  const short = isShort()
  const three = cards.length >= 3
  const sel = cards.find(c => c.key === selected)
  return (
    <DcFrame>
      <RwStrip seats={seats} />
      {step === 'done' ? <span style={{ flex: 'none', ...disp(short ? 26 : 30) }}>Your Backstories</span> : (
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={disp(short ? 26 : 30, { lineHeight: 0.95 })}>Backstory draft</span>
            <span style={{ marginLeft: 'auto', ...body(12, 600), color: rw.muted }}>{step} of 2</span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>{[1, 2].map(i => <div key={i} style={{ flex: 1, height: 8, boxSizing: 'border-box', border: '1.5px solid ' + rw.ink, borderRadius: 4, background: i <= step ? rw.ink : 'transparent' }} />)}</div>
        </div>
      )}
      <div className={step === 2 ? 'dc-anim rw-fade dc-ease-out' : undefined} style={{ flex: 'none', ...body(step === 'done' ? 13.5 : short ? 14 : 15, step === 'done' ? 600 : 700, { lineHeight: 1.3 }), ...(step === 2 ? mo({ '--d': '150ms', '--t': '600ms' }) : {}) }}>{line}</div>
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${three ? 3 : 2}, minmax(0,1fr))`, gap: three ? 8 : 10, padding: '4px 2px 6px', alignItems: 'center' }}>
        {cards.map((c, i) => (
          <div key={c.key} data-dc={'hand:' + c.key} className={step === 2 ? 'dc-anim rw-pass-in dc-ease-out' : 'dc-anim rw-fade dc-ease-out'}
            style={{ minHeight: 0, maxHeight: '100%', display: 'flex', ...mo({ '--d': step === 2 ? '320ms' : '200ms', '--t': step === 2 ? '360ms' : i * 90 + 'ms' }) }}>
            <RwDraftCard card={c.card} on={c.key === selected} onClick={onSelect ? () => onSelect(c.key) : undefined} onRead={onRead ? () => onRead(c.key) : undefined}
              nameSize={three ? (short ? 14 : 16) : short ? 17 : 20} rulesSize={three ? (short ? 11.5 : 12.5) : 12.5} style={{ width: '100%', minWidth: 0 }} />
          </div>
        ))}
      </div>
      {kept ? (
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', border: '2px solid ' + rw.ink, borderRadius: 6, background: rw.card }}>
          <span style={{ ...body(12, 600), color: rw.muted }}>Already kept</span>
          <Glyph s={kept.rw?.src[0] ?? 'colourless'} size={14} /><b style={disp(16)}>{kept.name}</b>
        </div>
      ) : null}
      {step === 'done' ? (
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          {Array.from({ length: 8 }, (_, i) => {
            const id = i < 6 ? 'punch' : 'vulnerability'
            return <span key={i} style={{ marginRight: -14 }}><RwMini card={{ id, name: i < 6 ? 'Punch' : 'Vulnerability', type: 'starter', cost: 0, vp: 0, text: '', rw: { src: ['colourless'], sub: 'starter' } }} w={34} h={50} /></span>
          })}
          <span style={{ ...body(12, 600), color: rw.muted, marginLeft: 22 }}>+ 6 Punch · 2 Vulnerability</span>
        </div>
      ) : null}
      <div style={{ flex: 'none', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {status.map((s, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 28, padding: '0 9px 0 3px', boxSizing: 'border-box', border: '2px solid ' + rw.ink, borderRadius: 14, background: rw.card, ...body(12, 600, { lineHeight: 1 }), whiteSpace: 'nowrap' }}>
            <SeatDisc seat={s.seat} initial={s.initial} size={22} />{s.text}
          </span>
        ))}
      </div>
      <BottomBar>
        {waiting ? <WaitingButton><span style={body(15, 700)}>{waiting}</span></WaitingButton>
          : sel && onKeep ? <PrimaryButton onPress={onKeep}><span style={{ ...disp(viewW() < 390 ? 20 : 23), overflow: 'hidden', textOverflow: 'ellipsis' }}>Keep {sel.card.name}</span></PrimaryButton>
            : <WaitingButton><span style={body(15, 700)}>Pick one</span></WaitingButton>}
      </BottomBar>
    </DcFrame>
  )
}

/** The mark for a keyword, by its first word. */
export const KW_MARK: Record<string, MarkId> = {
  transform: 'transform', rally: 'rally', duo: 'duo', attack: 'attack', defend: 'defend', training: 'training', mimic: 'mimic', deploy: 'deploy',
  mod: 'mod', rampage: 'rampage', conquer: 'conquer', corrupt: 'corrupt', ritual: 'ritual', accelerate: 'accelerate', mutate: 'mutate',
}
