import type { CSSProperties, ReactNode } from 'react'
import { C, T, RADIUS, BUTTON_EDGE, chalkA } from '../tokens'
import { Icon } from '../icons'
import type { IconName } from '../icons'

interface ButtonProps {
  label: ReactNode
  onClick?: () => void
  disabled?: boolean
  icon?: IconName
  compact?: boolean          // 44 tall instead of 56
  type?: 'button' | 'submit'
  style?: CSSProperties
  ariaLabel?: string
}

const base: CSSProperties = {
  width: '100%', borderRadius: RADIUS.button,
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  boxSizing: 'border-box', flex: 'none', touchAction: 'manipulation',
}

/** Highlighter "your move" button. At most one per screen, only for the viewer's own action. */
export function PrimaryButton({ label, onClick, disabled, icon, compact, type = 'button', style, ariaLabel }: ButtonProps) {
  return (
    <button
      type={type}
      className="pg-press pg-focus"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      style={{
        ...base,
        ...T.label,
        height: compact ? 44 : 56,
        fontSize: compact ? 14 : 16,
        fontWeight: disabled ? 600 : 640,
        background: disabled ? chalkA(0.08) : C.highlighter,
        color: disabled ? chalkA(0.45) : C.ink,
        boxShadow: disabled ? 'none' : BUTTON_EDGE,
        cursor: disabled ? 'default' : 'pointer',
        ...style,
      }}
    >
      {icon && <Icon name={icon} size={20} strokeWidth={1.9} />}
      {label}
    </button>
  )
}

function OutlineButton({ label, onClick, disabled, icon, compact, type = 'button', style, ariaLabel, danger }: ButtonProps & { danger?: boolean }) {
  const color = danger ? C.evil : C.chalk
  return (
    <button
      type={type}
      className="pg-sink pg-focus"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      style={{
        ...base,
        ...T.label,
        height: compact ? 44 : 56,
        fontSize: compact ? 14 : 16,
        fontWeight: 600,
        background: 'transparent',
        border: `1.5px solid ${danger ? 'rgba(255,112,98,.6)' : chalkA(0.45)}`,
        color,
        opacity: disabled ? 0.45 : 1,
        cursor: disabled ? 'default' : 'pointer',
        ...style,
      }}
    >
      {icon && <Icon name={icon} size={20} strokeWidth={1.9} />}
      {label}
    </button>
  )
}

export function SecondaryButton(props: ButtonProps) {
  return <OutlineButton {...props} />
}

/** Only for Close room and Leave room. */
export function DangerButton(props: ButtonProps) {
  return <OutlineButton {...props} danger />
}

/** 44 × 44 hit area, 24 px icon. `label` becomes the aria-label (required). */
export function IconButton({
  icon, label, onClick, secondary, color, disabled, size = 24, style,
}: {
  icon: IconName
  label: string
  onClick?: () => void
  secondary?: boolean
  color?: string
  disabled?: boolean
  size?: number
  style?: CSSProperties
}) {
  return (
    <button
      type="button"
      className="pg-focus"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      style={{
        width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center',
        flex: 'none', borderRadius: RADIUS.button, background: 'transparent',
        color: color ?? (secondary ? C.smoke : C.chalk),
        opacity: disabled ? 0.45 : 1, touchAction: 'manipulation',
        ...style,
      }}
    >
      <Icon name={icon} size={size} />
    </button>
  )
}
