// Tend "Valley Road": the one sheet every panel rises in (SPEC.md group 6, motion.html "Sheet rise"). A cream panel
// with 22 px top corners and a grab handle over a 62% ink veil; the title left, then any extra (the Tasks sheet's
// Edit), "Look around" and "Close", all 44 tall. It rises 16 px and fades in over 320 ms (settle) while the veil fades
// in (240 ms); Close and a tap on the veil drop it (260 ms) first. "Look around" lowers it out of the way like Duel for
// Middle-earth's LookAway: it stays mounted (what's chosen in it stays chosen), the stage under it can be used, and a
// gold "Back to …" pill brings it back. Reduced motion: every move is a 120 ms fade.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { an, transient } from '../motion'
import { SAFE_BOTTOM, SAFE_TOP, TEND_FONT } from '../../theme'
import { VR, VR_FONT } from '../palette'

export const SHEET_SOFT = '#5C5670'

export function TendSheet({ title, extra, onClose, back, peekBottom, plain, children }: {
  title: ReactNode
  /** a short confirmation: no Look around or Close (the veil still closes it) */
  plain?: boolean
  extra?: ReactNode
  onClose: () => void
  /** what the back pill names while looking around ("Tasks") */
  back: string
  /** where the back pill sits while looking around: its distance from the stage's foot (CSS) */
  peekBottom: string
  children: ReactNode
}) {
  const veil = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [away, setAway] = useState(false)
  const held = useRef<Array<Animation | null>>([])
  const closing = useRef(false)

  // the rise
  useLayoutEffect(() => {
    transient(an(veil.current, [{ opacity: 0 }, { opacity: 1 }], 240, 0, 'linear'))
    transient(an(panel.current, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 320, 0, 'settle'))
  }, [])

  function look(next: boolean) {
    if (closing.current) return
    held.current.forEach((a) => a?.cancel())
    held.current = []
    const down = { transform: 'translateY(100%)' }, up = { transform: 'none' }
    if (next) {
      held.current = [an(panel.current, [up, down], 260, 0, 'in'), an(veil.current, [{ opacity: 1 }, { opacity: 0 }], 200, 0, 'linear')]
    } else {
      transient(an(panel.current, [down, up], 320, 0, 'settle'))
      transient(an(veil.current, [{ opacity: 0 }, { opacity: 1 }], 200, 0, 'linear'))
    }
    setAway(next)
  }

  function close() {
    if (closing.current) return
    closing.current = true
    held.current.forEach((a) => a?.cancel())
    const a = an(panel.current, [{ transform: 'none' }, { transform: 'translateY(100%)' }], 260, 0, 'in')
    an(veil.current, [{ opacity: 1 }, { opacity: 0 }], 200, 0, 'linear')
    if (a) a.finished.then(onClose, onClose)
    else onClose()
  }

  const btn = (dark: boolean) => ({
    appearance: 'none' as const, flex: 'none' as const, height: 44, padding: '0 12px', borderRadius: 11, border: `1.5px solid ${VR.ink}`, cursor: 'pointer',
    background: dark ? VR.ink : 'transparent', color: dark ? VR.cream : VR.ink, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 13, whiteSpace: 'nowrap' as const,
  })

  return (
    <>
      <div ref={veil} data-sfx="sheetClose" onClick={close} style={{ position: 'absolute', inset: 0, zIndex: 10, background: 'rgba(35,32,47,.62)', pointerEvents: away ? 'none' : undefined }} />
      <div ref={panel} role="dialog" aria-modal={!away} aria-hidden={away || undefined} style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 11, maxHeight: `calc(100% - ${SAFE_TOP} - 28px)`, display: 'flex', flexDirection: 'column',
        borderRadius: '22px 22px 0 0', background: VR.cream, color: VR.ink, fontFamily: TEND_FONT.ui, paddingTop: 18, boxSizing: 'border-box',
        boxShadow: '0 -2px 0 rgba(35,32,47,.18)', pointerEvents: away ? 'none' : undefined,
      }}>
        <span aria-hidden style={{ position: 'absolute', left: '50%', top: 7, width: 44, height: 5, marginLeft: -22, borderRadius: 3, background: '#B9A88A' }} />
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px 0 12px' }}>
          <h2 style={{ flex: 1, minWidth: 0, margin: 0, fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 24, lineHeight: 1.1, letterSpacing: '-.01em', display: 'flex', alignItems: 'center', gap: 6 }}>{title}</h2>
          {extra}
          {!plain && <button type="button" data-sfx="lookAround" onClick={() => look(true)} style={btn(false)}>Look around</button>}
          {!plain && <button type="button" data-sfx="sheetClose" onClick={close} style={btn(true)}>Close</button>}
        </div>
        <div style={{ flex: '0 1 auto', minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: '10px 12px', paddingBottom: `calc(14px + ${SAFE_BOTTOM})` }}>
          {children}
        </div>
      </div>
      {away && <BackPill back={back} bottom={peekBottom} onClick={() => look(false)} />}
    </>
  )
}

function BackPill({ back, bottom, onClick }: { back: string; bottom: string; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => { transient(an(ref.current, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 200, 120, 'settle')) }, [])
  return (
    <button ref={ref} type="button" data-sfx="back" onClick={onClick} style={{
      position: 'absolute', right: 10, bottom, zIndex: 12, height: 44, padding: '0 14px', borderRadius: 13, border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${VR.ink}`,
      background: VR.gold, color: VR.ink, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
    }}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M3 9l4-4 4 4" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      Back to {back}
    </button>
  )
}
