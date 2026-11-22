import { useEffect, useId } from 'react'
import type { ReactNode } from 'react'
import { C, RADIUS, chalkA, CLOCKTOWER, typeFor } from '../tokens'
import { useGameTheme } from '../theme'
import { IconButton } from './Buttons'

/**
 * Bottom sheet on lamp.raised: 24 px top radius, drag handle, Bodoni title + close.
 * Scrim rgba(10,8,6,.55). Slides up 260 ms (.pg-sheet). Escape or scrim tap closes.
 */
export function Sheet({
  title, onClose, children, footer, maxHeight = 'calc(var(--pg-app-h, 100dvh) * 0.85)',
}: {
  title: string
  onClose: () => void
  children: ReactNode
  /** pinned under the scrolling content; carries the bottom safe-area padding itself */
  footer?: ReactNode
  maxHeight?: string
}) {
  const { lamp, lightsDown } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const surface = ct ? CLOCKTOWER.raised : lightsDown ? lamp.nightRaised : lamp.raised
  const titleId = useId()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60 }}>
      <div onClick={onClose} className="pg-scrim-in" style={{ position: 'absolute', inset: 0, background: 'rgba(10,8,6,.55)' }} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="pg-sheet"
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, margin: '0 auto', maxWidth: 480,
          maxHeight, display: 'flex', flexDirection: 'column',
          background: surface, borderRadius: `${RADIUS.sheet}px ${RADIUS.sheet}px 0 0`,
          boxShadow: `0 -1px 0 ${chalkA(0.12)}`,
          padding: '10px 16px 0', boxSizing: 'border-box',
        }}
      >
        <div style={{ width: 36, height: 4, borderRadius: 2, background: chalkA(0.3), margin: '0 auto 14px', flex: 'none' }} />
        <div style={{ display: 'flex', alignItems: 'center', flex: 'none' }}>
          <h2 id={titleId} style={{ ...typeFor(lamp).heading, color: ct ? CLOCKTOWER.brass : C.chalk, flex: 1, margin: 0 }}>{title}</h2>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: footer ? 12 : 'calc(16px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))' }}>
          {children}
        </div>
        {footer && (
          <div style={{ flex: 'none', paddingTop: 10, paddingBottom: 'calc(16px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', borderTop: `1px solid ${chalkA(0.1)}` }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
