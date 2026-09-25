import { C, T } from '../tokens'
import { Icon } from '../icons'
import type { IconName } from '../icons'
import { SecondaryButton } from './Buttons'

interface StateProps {
  title: string
  next?: string
  actionLabel?: string
  actionIcon?: IconName
  onAction?: () => void
}

/** What's here (T.lead), what to do next (T.small), one compact secondary action. */
export function EmptyState({ title, next, actionLabel, actionIcon, onAction }: StateProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
      <div style={{ ...T.lead, color: C.chalk }}>{title}</div>
      {next && <div style={{ ...T.small, color: C.smoke }}>{next}</div>}
      {actionLabel && (
        <div style={{ width: 180, marginTop: 6 }}>
          <SecondaryButton compact label={actionLabel} icon={actionIcon} onClick={onAction} />
        </div>
      )}
    </div>
  )
}

/** Same shape as EmptyState with a Danger alert icon before the title. */
export function ErrorState({ title, next, actionLabel, actionIcon, onAction }: StateProps) {
  return (
    <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Icon name="alert" size={22} color={C.evil} strokeWidth={2} />
        <span style={{ ...T.lead, color: C.chalk }}>{title}</span>
      </div>
      {next && <div style={{ ...T.small, color: C.smoke }}>{next}</div>}
      {actionLabel && (
        <div style={{ width: 180, marginTop: 6 }}>
          <SecondaryButton compact label={actionLabel} icon={actionIcon} onClick={onAction} />
        </div>
      )}
    </div>
  )
}
