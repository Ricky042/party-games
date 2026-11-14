// The handheld's two boxes: the dialogue box (text types out, a ▼ blinks when it's done) and the battle menu
// (a 2 x 2 list with a ▶ cursor on the chosen command).
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { WS, WS_FONT } from './theme'
import { Tag } from './ui'

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** The dialogue box. The full text is laid out invisibly (so the box never changes height) and typed over it; a tap shows it all. */
export function DialogBox({ text, warn, tag, who }: { text: string; warn?: boolean; tag?: string; who?: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (warn || reduced()) { setN(text.length); return }
    setN(0)
    const id = window.setInterval(() => setN(k => { if (k >= text.length) { window.clearInterval(id); return k }; return k + 1 }), 16)
    return () => window.clearInterval(id)
  }, [text, warn])
  const done = n >= text.length
  return (
    <div role="status" aria-live="polite" onClick={() => setN(text.length)} className="ws-dialog"
      style={{ flex: 'none', position: 'relative', minHeight: 54, padding: '7px 26px 7px 9px', boxSizing: 'border-box', background: '#FFFEF4', border: '3px solid #202020', borderRadius: 4,
        boxShadow: 'inset 0 0 0 2px #FFFFFF, inset 0 0 0 4px #8E8E7E, 3px 3px 0 #20202044', fontFamily: WS_FONT.ui, fontSize: 13, lineHeight: 1.3, color: warn ? WS.warn : WS.ink, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
      {tag && <Tag kind="turn">{tag}</Tag>}
      <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
        <span style={{ visibility: 'hidden' }} aria-hidden>{text}</span>
        <span aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>{text.slice(0, n)}</span>
        <span className="ws-sr">{text}</span>
        {who && <span className="ws-sr">{who}</span>}
      </div>
      <span aria-hidden className={done ? 'ws-blink' : undefined} style={{ position: 'absolute', right: 8, bottom: 5, fontSize: 11, color: WS.shell, opacity: done ? 1 : 0 }}>▼</span>
    </div>
  )
}

export interface BattleItem { key: string; top: string; sub?: string; active?: boolean; disabled?: boolean; onClick: () => void; onDisabled?: () => void }

/** The battle menu: a boxed 2 x 2 (or a row) of commands. The chosen one wears the ▶. */
export function BattleMenu({ items, compact, children }: { items: BattleItem[]; compact?: boolean; children?: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div role="group" aria-label="Commands" style={{ display: 'grid', gridTemplateColumns: compact ? `repeat(${items.length}, 1fr)` : '1fr 1fr', gap: 6, padding: 6, boxSizing: 'border-box', background: '#FFFEF4', border: '3px solid #202020', borderRadius: 4,
        boxShadow: 'inset 0 0 0 2px #FFFFFF, inset 0 0 0 4px #8E8E7E' }}>
        {items.map(it => (
          <button key={it.key} type="button" aria-disabled={it.disabled || undefined} aria-pressed={it.active || undefined}
            onClick={() => { if (it.disabled) it.onDisabled?.(); else it.onClick() }}
            style={{ appearance: 'none', cursor: 'pointer', minHeight: compact ? 44 : 42, padding: '0 6px 0 22px', position: 'relative', textAlign: 'left', border: 'none', borderRadius: 2, boxSizing: 'border-box',
              background: it.active ? '#F8D030' : 'transparent', color: it.disabled ? WS.disabledInk : WS.ink, fontFamily: WS_FONT.ui, fontWeight: 600, letterSpacing: '.05em', display: 'flex', flexDirection: 'column', justifyContent: 'center', WebkitTapHighlightColor: 'transparent' }}>
            <span aria-hidden className={it.active ? 'ws-cursor' : undefined} style={{ position: 'absolute', left: 6, top: '50%', transform: 'translateY(-50%)', color: it.disabled ? 'transparent' : WS.shell, opacity: it.active ? 1 : 0.35, fontSize: 13 }}>▶</span>
            <span style={{ fontSize: compact ? 13 : 15, lineHeight: 1.05, textTransform: 'uppercase', textDecoration: it.disabled ? 'line-through' : undefined }}>{it.top}</span>
            {it.sub && <span style={{ fontSize: 10.5, fontWeight: 500, lineHeight: 1.1, opacity: 0.9 }}>{it.sub}</span>}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
