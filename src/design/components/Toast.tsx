import { useEffect } from 'react'
import { C, T, CARD_SHADOW } from '../tokens'
import { Icon } from '../icons'
import type { IconName } from '../icons'

/**
 * Bone card, 2.5 s, top of the play area. Only for other people's actions
 * ("Priya joined", "Sam nominated Dela"). The parent positions it and clears it via onDone.
 */
export function Toast({
  message, icon = 'person', onDone, duration = 2500,
}: {
  message: string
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
      background: C.bone, boxShadow: CARD_SHADOW, color: C.ink,
    }}>
      <Icon name={icon} size={18} strokeWidth={2} />
      <span style={{ ...T.label, color: C.ink }}>{message}</span>
    </div>
  )
}
