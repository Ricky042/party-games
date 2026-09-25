import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { C, T, RADIUS, chalkA } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme } from '../theme'

/**
 * Label (T.label) + 52 px box on lamp.raised. Focus: 2 px Chalk. Error: 2 px Danger,
 * then an alert icon + message 8 px below. Helper text 6 px below in Smoke.
 */
export function Field({
  label, value, onChange, placeholder, helper, error, maxLength, autoFocus, onKeyDown, autoComplete, inputMode, disabled,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  helper?: string
  error?: string | null
  maxLength?: number
  autoFocus?: boolean
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void
  autoComplete?: string
  inputMode?: 'text' | 'numeric'
  disabled?: boolean
}) {
  const { lamp } = useGameTheme()
  const [focused, setFocused] = useState(false)
  const id = useId()
  const border = error ? `2px solid ${C.evil}` : focused ? `2px solid ${C.chalk}` : `1.5px solid ${chalkA(0.18)}`
  return (
    <div>
      <label htmlFor={id} style={{ ...T.label, color: C.chalk, display: 'block', marginBottom: 8 }}>{label}</label>
      <div style={{
        height: 52, borderRadius: RADIUS.input, background: lamp.raised, border, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', padding: '0 14px',
      }}>
        <input
          id={id}
          className="pg-input"
          value={value}
          onChange={e => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          maxLength={maxLength}
          autoFocus={autoFocus}
          onKeyDown={onKeyDown}
          autoComplete={autoComplete}
          inputMode={inputMode}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : helper ? `${id}-help` : undefined}
          style={{ ...T.body, color: C.chalk, background: 'transparent', border: 'none', outline: 'none', width: '100%', padding: 0 }}
        />
      </div>
      {error ? (
        <div id={`${id}-err`} role="alert" style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginTop: 8 }}>
          <Icon name="alert" size={18} color={C.evil} strokeWidth={2} />
          <span style={{ ...T.small, color: C.chalk }}>{error}</span>
        </div>
      ) : helper ? (
        <div id={`${id}-help`} style={{ ...T.small, color: C.smoke, marginTop: 6 }}>{helper}</div>
      ) : null}
    </div>
  )
}
