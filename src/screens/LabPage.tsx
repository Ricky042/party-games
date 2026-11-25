// The plain page the development labs share (the changes lab, the list of motion labs): not part of the design system.
import type { CSSProperties, ReactNode } from 'react'

export const INK = '#2b2119', PAPER = '#f6eedb'
export const btn: CSSProperties = { minHeight: 44, padding: '0 12px', borderRadius: 8, border: `1.5px solid ${INK}`, background: PAPER, color: INK, fontWeight: 700, fontSize: 14, cursor: 'pointer', touchAction: 'manipulation' }
export const small: CSSProperties = { fontSize: 13, lineHeight: 1.4, opacity: 0.8 }

export function LabPage({ title, onBack, children }: { title: string; onBack?: () => void; children: ReactNode }) {
  return (
    <div style={{ height: 'var(--pg-app-h)', overflowY: 'auto', overflowX: 'hidden', overflowWrap: 'anywhere', background: PAPER, color: INK, fontFamily: 'system-ui, sans-serif', boxSizing: 'border-box',
      padding: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 12px) 16px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 16px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <button style={btn} onClick={onBack ?? (() => { window.location.hash = '' })}>‹ Back</button>
        <strong style={{ fontSize: 18 }}>{title}</strong>
      </div>
      {children}
    </div>
  )
}
