// The two small notices App shows over any screen: your own connection (src/hooks/useConnectionNotice.ts) and the
// recap of a game just saved (src/hooks/useGameRecord.ts). Also used by the app lab, so they can be seen on demand.
import { C, T } from '../design/tokens'
import { Icon } from '../design/icons'
import { Toast } from '../design/components'
import type { ConnNotice } from '../hooks/useConnectionNotice'

const TOP = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'

/** Under the top strip, never over the action tray. Nothing when the link is fine. */
export function ConnectionBar({ notice }: { notice: ConnNotice }) {
  if (notice === 'ok') return null
  const lost = notice === 'lost'
  return (
    <div role="status" aria-live="polite" style={{ position: 'fixed', top: `calc(56px + ${TOP})`, left: 12, right: 12, zIndex: 44, boxSizing: 'border-box', padding: '10px 14px', borderRadius: 10, background: 'var(--pg-raised)', boxShadow: '0 8px 10px rgba(10,8,6,.55)', display: 'flex', alignItems: 'center', gap: 10, pointerEvents: 'none', ...T.label, color: C.chalk }}>
      <Icon name={lost ? 'alert' : 'check'} size={18} strokeWidth={2} color={lost ? C.evil : C.chalk} style={{ flex: 'none' }} />
      <span>{lost ? 'Connection lost. Reconnecting…' : 'Reconnected'}</span>
    </div>
  )
}

/** At the very top for a few seconds after a record is saved. */
export function RecapBanner({ id, message, detail, onDone }: { id: string; message: string; detail: string; onDone: () => void }) {
  return (
    <div style={{ position: 'fixed', top: `calc(8px + ${TOP})`, left: 12, right: 12, zIndex: 45, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <Toast key={id} message={message} detail={detail} icon="check" duration={4500} onDone={onDone} />
    </div>
  )
}
