import { useId } from 'react'
import { C, T, RADIUS } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme } from '../theme'
import { IconButton } from './Buttons'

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

/** Label on the left; 44 px raised pill with the value and a down chevron. A native <select> sits over it. */
export function SelectRow<V extends string>({
  label, value, options, onChange, disabled,
}: {
  label: string
  value: V
  options: { value: V; label: string }[]
  onChange: (v: V) => void
  disabled?: boolean
}) {
  const { lamp } = useGameTheme()
  const id = useId()
  const current = options.find(o => o.value === value)?.label ?? value
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <label htmlFor={id} style={{ ...T.label, color: C.chalk, flex: 1 }}>{label}</label>
      <div style={{
        position: 'relative', height: 44, padding: '0 10px 0 14px', borderRadius: RADIUS.button, background: lamp.raised,
        display: 'flex', alignItems: 'center', gap: 6, opacity: disabled ? 0.6 : 1,
      }}>
        <span style={{ ...T.label, color: C.chalk }}>{current}</span>
        <Icon name="down" size={18} color={C.smoke} />
        <select
          id={id}
          className="pg-focus"
          value={value}
          disabled={disabled}
          onChange={e => onChange(e.target.value as V)}
          style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', cursor: disabled ? 'default' : 'pointer' }}
        >
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    </div>
  )
}
