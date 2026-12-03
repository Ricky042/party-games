// Last Light's sheets and buttons: a sheet rises over the run (a card read in full, a choice, the reveal), dark glass
// with the lantern's violet edge. Buttons: the lit one is the flame; the rest are glass.
import type { CSSProperties, ReactNode } from 'react'
import { CardFace } from '../dc/CardFace'
import { faceOf } from '../dc/view'
import { F, LL, safeBottom, safeTop } from './llLook'

export function Btn({ children, onPress, lit, danger, disabled, style, label }: {
  children: ReactNode; onPress?: () => void; lit?: boolean; danger?: boolean; disabled?: boolean; style?: CSSProperties; label?: string
}) {
  const bg = disabled ? 'rgba(243,235,255,.06)' : lit ? `linear-gradient(180deg, ${LL.flame}, ${LL.ember})` : danger ? 'rgba(255,95,111,.16)' : 'rgba(243,235,255,.08)'
  return (
    <button type="button" className="ll-press" onClick={onPress} disabled={disabled} aria-label={label}
      style={{
        minHeight: 48, padding: '0 16px', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        background: bg, color: disabled ? 'rgba(243,235,255,.35)' : lit ? '#2a1606' : danger ? '#ffc2c8' : LL.ink,
        boxShadow: lit && !disabled ? `0 0 18px rgba(255,190,90,.35), inset 0 -3px 0 rgba(120,60,0,.35)` : `inset 0 0 0 1px ${danger ? 'rgba(255,95,111,.45)' : LL.edge}`,
        fontFamily: F.num, fontWeight: 700, fontSize: 15, letterSpacing: '.04em', whiteSpace: 'nowrap', ...style,
      }}>{children}</button>
  )
}

/** A full-phone sheet over the run. `onClose` adds the scrim tap and a close button. */
export function Sheet({ title, sub, children, foot, onClose, z = 40 }: {
  title?: ReactNode; sub?: ReactNode; children: ReactNode; foot?: ReactNode; onClose?: () => void; z?: number
}) {
  return (
    <div className="ll-fade-in" style={{ position: 'absolute', inset: 0, zIndex: z, background: 'rgba(5,3,10,.72)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}
      onClick={onClose}>
      <div className="ll-sheet-in" onClick={e => e.stopPropagation()} role="dialog" aria-modal
        style={{
          maxHeight: `calc(100% - ${safeTop} - 12px)`, display: 'flex', flexDirection: 'column',
          background: `linear-gradient(180deg, #24163a, ${LL.panelSolid} 30%, #120b1d)`, borderRadius: '22px 22px 0 0',
          boxShadow: `0 -1px 0 ${LL.edge}, 0 -20px 60px rgba(0,0,0,.6)`, paddingBottom: `calc(${safeBottom} + 12px)`,
        }}>
        {(title || onClose) && (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'flex-start', gap: 10, padding: '16px 16px 8px' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {title && <div style={{ fontFamily: F.disp, fontWeight: 700, fontSize: 21, lineHeight: 1.15, color: LL.ink }}>{title}</div>}
              {sub && <div style={{ marginTop: 4, fontSize: 14, lineHeight: 1.35, color: LL.dim }}>{sub}</div>}
            </div>
            {onClose && (
              <button type="button" className="ll-press" onClick={onClose} aria-label="Close"
                style={{ flex: 'none', width: 40, height: 40, borderRadius: 20, background: 'rgba(243,235,255,.08)', color: LL.ink, fontSize: 20, lineHeight: '40px' }}>×</button>
            )}
          </div>
        )}
        <div className="ll-scroll" style={{ flex: 1, minHeight: 0, padding: '4px 16px 8px' }}>{children}</div>
        {foot && <div style={{ flex: 'none', display: 'flex', gap: 10, padding: '8px 16px 0' }}>{foot}</div>}
      </div>
    </div>
  )
}

/** A card read in full, with what can be done with it. */
export function CardSheet({ inst, note, actions, onClose }: { inst: string; note?: ReactNode; actions?: ReactNode; onClose: () => void }) {
  const face = faceOf(inst, false)
  return (
    <Sheet onClose={onClose} foot={actions}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, paddingTop: 4 }}>
        <CardFace card={face} variant="full" scrollText style={{ width: 'min(300px, 100%)', boxShadow: '0 0 40px rgba(219,166,243,.25)' }} />
        {note && <div style={{ maxWidth: 320, fontSize: 14, lineHeight: 1.4, color: LL.dim, textAlign: 'center' }}>{note}</div>}
      </div>
    </Sheet>
  )
}

/** A short line of small type: what a number means. */
export const Cap = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <span style={{ fontFamily: F.num, fontWeight: 600, fontSize: 11, letterSpacing: '.08em', color: LL.dim, ...style }}>{children}</span>
)
