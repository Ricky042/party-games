// Duel for Middle-earth, round 2: the sheet every read and choice rises in (U.sheet, U.head, U.note; final_A/lotr/v2):
// the dimmed table, a panel with a grab bar from `top` down, a head, a body, and the buttons 12 above the safe bottom.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Frame } from './frame'
import { an } from './motion'
import { MUT } from './Card'
import { Icon } from './icons'

export const footY = (F: Frame) => F.H - F.sb - 12 - 52

export function Dim({ onClick, z = 9, closing }: { onClick?: () => void; z?: number; closing?: boolean }) {
  return <div data-dim className="abs" onClick={onClick} style={{ left: 0, top: 0, width: '100%', height: '100%', background: 'rgba(8,9,15,.62)', zIndex: z,
    animation: closing ? 'lotr-fade-out 200ms linear 150ms both' : 'lotr-fade-in 200ms linear both' }} />
}

/**
 * The panel from `top` to the foot of the screen, with its grab bar. M25: the dimmer fades in (200 linear), the sheet
 * rises from below (320 settle). M26 (`closing`): the sheet lowers (240 slide at 90), the dimmer clears (200 at 150).
 */
export function Panel({ F, top, children, onDim, style, closing, onLook }: { F: Frame; top: number; children: ReactNode; onDim?: () => void; style?: CSSProperties; closing?: boolean; onLook?: () => void }) {
  return (
    <div className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H, zIndex: 10, pointerEvents: closing ? 'none' : undefined }}>
      <Dim onClick={onDim} z={0} closing={closing} />
      <div data-lowers className="abs" style={{ left: 0, top, width: F.W, height: F.H - top, background: '#1A1A1E', borderRadius: '16px 16px 0 0', boxShadow: '0 -1px 0 rgba(243,238,228,.14)',
        animation: closing ? 'lotr-down 240ms cubic-bezier(.65,0,.35,1) 90ms both' : 'lotr-up 320ms cubic-bezier(.2,.8,.2,1) both', ...style }}>
        <div style={{ width: 36, height: 5, borderRadius: 3, background: 'rgba(243,238,228,.25)', margin: '8px auto 0' }} />
        {children}
        {/* a choice: on the sheet's top edge, clear of the notch and of the head under it (the user's call; not one of design's frames) */}
        {onLook && (
          <button onClick={onLook} className="abs" style={{ left: 0, right: 0, margin: '0 auto', width: 156, top: Math.max(F.st + 2, top - 16) - top - 6, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span className="chip" style={{ height: 32, gap: 6, font: "600 14px 'Work Sans'", boxShadow: '0 0 0 1px rgba(243,238,228,.28)' }}>
              <span style={{ display: 'flex', transform: 'rotate(-90deg)' }}><Icon name="back" size={14} /></span>Look around
            </span>
          </button>
        )}
      </div>
    </div>
  )
}

/** The buttons, 12 above the safe bottom, 8 apart (M26: the pressed one presses, 90 settle, then they go with the sheet). */
export function Foot({ F, children, closing }: { F: Frame; children: ReactNode; closing?: boolean }) {
  return <div data-lowers className="abs" style={{ left: 16, top: footY(F), width: F.W - 32, display: 'flex', gap: 8, zIndex: 12, pointerEvents: closing ? 'none' : undefined,
    animation: closing ? 'lotr-press 90ms cubic-bezier(.2,.8,.2,1) both, lotr-fade-out 200ms linear 90ms forwards' : undefined }}>{children}</div>
}

/** A head (U.head): an optional lead chip, the title in display type, a line under it, an optional close. */
export function Head({ F, lead, title, sub, onClose }: { F: Frame; lead?: ReactNode; title: ReactNode; sub?: ReactNode; onClose?: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {lead && <span style={{ flex: 'none', display: 'flex' }}>{lead}</span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="disp" style={{ fontSize: F.c ? 24 : 28, lineHeight: 1.1 }}>{title}</div>
        {sub && <div style={{ font: "500 14px/20px 'Work Sans'", color: MUT, marginTop: 2 }}>{sub}</div>}
      </div>
      {onClose && <button aria-label="Close" onClick={onClose} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginRight: -8 }}><Icon name="x" size={20} /></button>}
    </div>
  )
}

/** A chip holding the sheet's lead mark (U.lead). */
export function Lead({ children }: { children: ReactNode }) {
  return <span className="chip" style={{ height: 40, minWidth: 40 }}>{children}</span>
}

/** A note under a map or a choice (U.note): a mark, then the sentence. */
export function Note({ icon, children, style }: { icon: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, font: "500 15px/22px 'Work Sans'", color: '#F3EEE4', ...style }}>
      <span style={{ flex: 'none', display: 'flex', paddingTop: 2 }}>{icon}</span><span style={{ textWrap: 'pretty' } as CSSProperties}>{children}</span>
    </div>
  )
}

/** A read's rows (rowx): a mark in a 28 column, then the text. M23: they fade in 40 apart (200 linear at 300). */
export function Rows({ rows, enter }: { rows: [ReactNode, ReactNode][]; enter?: boolean }) {
  return <div>{rows.map(([i, t], k) => (
    <div key={k} className="rowx" style={enter ? { animation: `lotr-fade-in 200ms linear ${300 + k * 40}ms both` } : undefined}>
      <span>{i}</span><span style={{ textWrap: 'pretty' } as CSSProperties}>{t}</span>
    </div>
  ))}</div>
}

export type ReadPhase = 'open' | 'closing' | 'leaving'

/**
 * A read that sits on the foot of the screen and grows upward with its rows (R1, R2): the sheet measures what it
 * holds, and `above` gets the space left over it (from the safe top + 8 or 14 to 16 above the sheet).
 * M23: the dimmer fades in (200), the sheet rises (300 settle at 120); `above` animates its own arrival from `from`.
 * M24 (`closing`): the sheet lowers (260 slide) and the dimmer clears (200 at 120). Played or discarded (`leaving`):
 * the rules text fades (160), the sheet lowers and the dimmer clears (300 slide at 120); the beat flies the card.
 */
export function ReadSheet({ F, head, body, foot, above, onClose, phase = 'open' }: {
  F: Frame; head: ReactNode; body: ReactNode; foot?: ReactNode
  above: (y0: number, avail: number) => ReactNode; onClose: () => void; phase?: ReadPhase
}) {
  const ref = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [h, setH] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setH(el.offsetHeight)
    const ro = new ResizeObserver(() => setH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const footSpace = foot ? 12 + 52 + 14 : 24
  const top = F.H - F.sb - footSpace - h - 22 - 13
  const y0 = F.st + (F.c ? 8 : 14)
  useLayoutEffect(() => {
    const p = panel.current
    if (!p || phase === 'open') return
    const sheet = p.lastElementChild as HTMLElement | null
    const dim = p.firstElementChild as HTMLElement | null
    if (phase === 'leaving') an(ref.current, [{ opacity: 1 }, { opacity: 0 }], 160, 0, 'linear')
    an(sheet, [{ transform: 'none' }, { transform: `translateY(${F.H - top}px)` }], phase === 'leaving' ? 300 : 260, phase === 'leaving' ? 120 : 0, 'slide')
    an(dim, [{ opacity: 1 }, { opacity: 0 }], phase === 'leaving' ? 300 : 200, 120, 'linear')
    an(p.parentElement?.querySelector('[data-foot]'), [{ opacity: 1 }, { opacity: 0 }], 160, 0, 'linear')
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {h > 0 && <div className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H, zIndex: 11, pointerEvents: 'none' }}>{above(y0, top - 16 - y0)}</div>}
      <div ref={panel} className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H, zIndex: 10, pointerEvents: phase === 'open' ? undefined : 'none' }}>
        <Dim onClick={onClose} z={0} />
        <div className="abs" style={{ left: 0, top, width: F.W, height: F.H - top, background: '#1A1A1E', borderRadius: '16px 16px 0 0', boxShadow: '0 -1px 0 rgba(243,238,228,.14)',
          visibility: h > 0 ? 'visible' : 'hidden', animation: 'lotr-rise 300ms cubic-bezier(.2,.8,.2,1) 120ms both' }}>
          <div style={{ width: 36, height: 5, borderRadius: 3, background: 'rgba(243,238,228,.25)', margin: '8px auto 0' }} />
          <div ref={ref} style={{ position: 'absolute', left: 16, right: 16, top: 22 }}>
            {head}
            <div style={{ marginTop: 10 }}>{body}</div>
          </div>
        </div>
      </div>
      {foot && h > 0 && <div data-foot className="abs" style={{ left: 16, top: footY(F), width: F.W - 32, display: 'flex', gap: 8, zIndex: 12, pointerEvents: phase === 'open' ? undefined : 'none',
        animation: 'lotr-fade-in 200ms linear 300ms both' }}>{foot}</div>}
    </>
  )
}
