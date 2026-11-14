// The look picker for the Wingspan labs and the local table: a small ◐ button that sits in the header strip (the SOLO
// TEST bar, or the card lab's header), never floating over the screen. It switches the whole look live and remembers
// the choice (looks.ts keeps it in localStorage). A dev tool, so it keeps its own plain styling in every look.
import { useState } from 'react'
import { LOOK_IDS, LOOKS, setLook, useWsLook } from './looks'

export function LookBar() {
  const look = useWsLook()
  const [open, setOpen] = useState(false)
  const btn = (on: boolean) => ({
    appearance: 'none' as const, height: 44, minWidth: 44, padding: '0 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
    border: `2px solid ${on ? '#fff' : '#ffffff55'}`, background: on ? '#fff' : '#1b1b22', color: on ? '#1b1b22' : '#fff', fontFamily: 'system-ui, sans-serif', whiteSpace: 'nowrap' as const,
  })
  return (
    <div style={{ position: 'relative', flex: 'none', fontFamily: 'system-ui, sans-serif' }}>
      <button type="button" aria-label={`Look: ${look.name}. Change look`} aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ ...btn(false), width: 44, padding: 0, fontSize: 18, background: open ? '#fff' : 'transparent', color: open ? '#1b1b22' : '#F1ECE0', border: '1px solid #F1ECE066' }}>{open ? '×' : '◐'}</button>
      {open && (
        <div style={{ position: 'absolute', right: 0, top: 46, zIndex: 300, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'stretch', padding: 6, borderRadius: 10, maxHeight: 'calc(var(--pg-app-h, 100dvh) - 70px)', overflowY: 'auto', background: '#101114ee', boxShadow: '0 6px 20px #000a' }}>
          {LOOK_IDS.map(id => (
            <button key={id} type="button" aria-pressed={id === look.id} onClick={() => { setLook(id); setOpen(false) }} style={btn(id === look.id)}>{LOOKS[id].name}</button>
          ))}
          <a href="#/wingspan-looks" style={{ ...btn(false), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>All looks</a>
        </div>
      )}
    </div>
  )
}
