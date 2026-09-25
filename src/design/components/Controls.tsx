import { useId, useState } from 'react'
import { C, T, RADIUS, chalkA } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme } from '../theme'
import { IconButton } from './Buttons'
import { Sheet } from './Sheet'

/** Raised track, radius 12, padding 4, 44 px segments; active segment is Chalk with Ink text. */
export function Segmented<V extends string>({
  options, value, onChange, label, disabled,
}: {
  options: { value: V; label: string }[]
  value: V
  onChange: (v: V) => void
  label: string
  disabled?: boolean
}) {
  const { lamp } = useGameTheme()
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', padding: 4, borderRadius: 12, background: lamp.raised, gap: 4 }}>
      {options.map(o => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            className="pg-focus"
            disabled={disabled}
            onClick={() => onChange(o.value)}
            style={{
              flex: 1, height: 44, borderRadius: 8, ...T.label,
              background: on ? C.chalk : 'transparent', color: on ? C.ink : C.chalk,
              opacity: disabled && !on ? 0.5 : 1, touchAction: 'manipulation',
            }}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Label on the left; minus / value (T.tally) / plus on a raised pill. */
export function Stepper({
  label, value, onChange, min, max, step = 1, disabled, format,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number
  disabled?: boolean
  format?: (v: number) => string
}) {
  const { lamp } = useGameTheme()
  const id = useId()
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span id={id} style={{ ...T.label, color: C.chalk, flex: 1 }}>{label}</span>
      <div role="group" aria-labelledby={id} style={{ display: 'flex', alignItems: 'center', borderRadius: RADIUS.button, background: lamp.raised }}>
        <IconButton icon="minus" label={`Decrease ${label.toLowerCase()}`} disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - step))} />
        <span aria-live="polite" style={{ ...T.tally, color: C.chalk, minWidth: 36, textAlign: 'center' }}>{format ? format(value) : value}</span>
        <IconButton icon="plus" label={`Increase ${label.toLowerCase()}`} disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + step))} />
      </div>
    </div>
  )
}

/**
 * Label on the left; a 44 px raised pill with the value and a down chevron. Tapping it opens a
 * bottom sheet listing the options (one 52 px row each, a check on the current one); picking
 * one closes the sheet. Long lists scroll inside the sheet.
 */
export function SelectRow<V extends string>({
  label, value, options, onChange, disabled,
}: {
  label: string
  value: V
  options: { value: V; label: string }[]
  onChange: (v: V) => void
  disabled?: boolean
}) {
  const { lamp, lightsDown } = useGameTheme()
  const [open, setOpen] = useState(false)
  const id = useId()
  const current = options.find(o => o.value === value)?.label ?? value
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <span id={id} style={{ ...T.label, color: C.chalk, flex: 1 }}>{label}</span>
      <button
        type="button"
        className="pg-focus pg-sink"
        aria-labelledby={id}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => setOpen(true)}
        style={{
          height: 44, maxWidth: '62%', padding: '0 10px 0 14px', borderRadius: RADIUS.button,
          background: lightsDown ? lamp.nightRaised : lamp.raised, border: `1.5px solid ${chalkA(0.18)}`,
          display: 'flex', alignItems: 'center', gap: 6, opacity: disabled ? 0.5 : 1,
          cursor: disabled ? 'default' : 'pointer', touchAction: 'manipulation',
        }}
      >
        <span style={{ ...T.label, color: C.chalk, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current}</span>
        <Icon name="down" size={18} color={C.smoke} />
      </button>
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <div role="listbox" aria-label={label} style={{ paddingTop: 4 }}>
            {options.map(o => {
              const on = o.value === value
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={on}
                  className="pg-focus"
                  onClick={() => { onChange(o.value); setOpen(false) }}
                  style={{
                    width: '100%', minHeight: 52, display: 'flex', alignItems: 'center', gap: 12, padding: '0 4px',
                    background: 'transparent', textAlign: 'left', borderBottom: `1px solid ${chalkA(0.08)}`,
                  }}
                >
                  <span style={{ ...T.body, color: C.chalk, fontWeight: on ? 600 : 420, flex: 1 }}>{o.label}</span>
                  {on && <Icon name="check" size={20} color={lamp.accent} strokeWidth={2.2} />}
                </button>
              )
            })}
          </div>
        </Sheet>
      )}
    </div>
  )
}
