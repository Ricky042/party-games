import { useEffect } from 'react'
import { C, T, CARD_SHADOW } from '../tokens'
import { Icon } from '../icons'
import type { IconName } from '../icons'

/**
 * Bone card, 2.5 s, top of the play area. Only for other people's actions
 * ("Priya joined", "Sam nominated Dela"). The parent positions it and clears it via onDone.
 */
export function Toast({
  message, detail, icon = 'person', onDone, duration = 2500,
}: {
  message: string
  /** a second, smaller line, never more than one line (cut with …) */
  detail?: string
  icon?: IconName
  onDone?: () => void
  duration?: number
}) {
  useEffect(() => {
    if (!onDone) return
    const t = setTimeout(onDone, duration)
    return () => clearTimeout(t)
  }, [message, onDone, duration])

  return (
    <div role="status" style={{
      display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 10,
      background: C.bone, boxShadow: CARD_SHADOW, color: C.ink, maxWidth: '100%', boxSizing: 'border-box',
    }}>
      <Icon name={icon} size={18} strokeWidth={2} style={{ flex: 'none' }} />
      {detail ? (
        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span style={{ ...T.label, color: C.ink }}>{message}</span>
          <span style={{ ...T.small, color: C.ink, opacity: 0.75, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{detail}</span>
        </span>
      ) : <span style={{ ...T.label, color: C.ink }}>{message}</span>}
    </div>
  )
}
