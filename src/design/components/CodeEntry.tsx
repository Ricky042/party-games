import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { C, T, RADIUS, chalkA } from '../tokens'
import { useGameTheme } from '../theme'
import { sanitizeCode } from '../utils'

/**
 * Six boxes (44 × 56, compact 36 × 46) with an extra 14 px gap after box 3.
 * One real <input> sits invisibly over the boxes, which gives auto-advance, backspace,
 * paste-fills-all and one-time-code autofill for free. Auto-uppercases and rejects
 * anything outside the room-code alphabet (so 0 O 1 I never get in).
 */
export function CodeEntry({
  value, onChange, onComplete, error, compact, autoFocus, label = 'Room code', boxWidth, boxHeight, cascade,
}: {
  value: string
  onChange: (code: string) => void
  onComplete?: (code: string) => void
  error?: boolean
  compact?: boolean
  autoFocus?: boolean
  label?: string
  /** Home: boxes this wide, 30 px characters (and 62 tall unless boxHeight says otherwise) */
  boxWidth?: number
  /** Home (HV4 place card): 58 */
  boxHeight?: number
  /** Open rooms: a code filled from a ticket arrives left to right, 40 ms apart (motion-openrooms.css) */
  cascade?: boolean
}) {
  const { lamp } = useGameTheme()
  const inputRef = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const w = boxWidth ?? (compact ? 36 : 44), h = boxHeight ?? (boxWidth ? 62 : compact ? 46 : 56)
  const charSize = boxWidth ? 30 : compact ? 22 : 28
  const active = Math.min(value.length, 5)

  function handle(raw: string) {
    const next = sanitizeCode(raw)
    onChange(next)
    if (next.length === 6 && value.length < 6) onComplete?.(next)
  }

  return (
    <div style={{ position: 'relative', display: 'inline-flex', gap: 6 }} onClick={() => inputRef.current?.focus()}>
      {Array.from({ length: 6 }, (_, i) => {
        const ch = value[i]
        const isActive = focused && i === active
        const border = error ? `2px solid ${C.evil}` : isActive ? `2px solid ${C.chalk}` : `1.5px solid ${chalkA(0.2)}`
        return (
          <div key={i} aria-hidden style={{
            width: w, height: h, borderRadius: RADIUS.input, background: lamp.raised, border, boxSizing: 'border-box',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: i === 3 ? 14 : 0, flex: 'none',
          }}>
            {ch ? (
              <span className={cascade ? 'pg-or-char' : undefined} style={{ '--pg-i': i, ...T.code, fontSize: charSize, lineHeight: `${charSize + 4}px`, letterSpacing: 0, color: C.chalk } as CSSProperties}>{ch}</span>
            ) : isActive ? (
              <span style={{ width: 2, height: compact ? 22 : 28, background: C.chalk }} />
            ) : (
              <span style={{ width: 14, height: 2, background: chalkA(0.25), marginTop: 14 }} />
            )}
          </div>
        )
      })}
      <input
        ref={inputRef}
        className="pg-code-input"
        value={value}
        onChange={e => handle(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        maxLength={6}
        inputMode="text"
        autoCapitalize="characters"
        autoComplete="one-time-code"
        autoCorrect="off"
        spellCheck={false}
        aria-label={label}
        aria-invalid={!!error}
        style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.01,
          border: 'none', outline: 'none', padding: 0, fontSize: 16, // 16 px stops iOS zooming on focus
        }}
      />
    </div>
  )
}
