import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { C, T, chalkA } from '../tokens'
import { Icon } from '../icons'
import { viewH, viewW } from '../simulate'

/**
 * Developer-only switcher for Solo test mode. It used to be a 44 px strip pinned to the top, which pushed every game
 * down and so changed the very layouts being tested. Now it's a small floating button over the game that takes no
 * space: it shows who you're playing as; tap it to switch player or leave the test; drag it anywhere out of the way
 * (where you leave it is remembered). Hatched, so it's never mistaken for game UI.
 */
const POS_KEY = 'pg-solo-pos'
const SIZE = 48
/** A press that moves less than this is a tap, not a drag. */
const DRAG_SLOP = 6

function loadPos(): { x: number; y: number } | null {
  try { const v = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null'); return v && typeof v.x === 'number' ? v : null } catch { return null }
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const initials = (name: string) => name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()

export function SoloStrip({
  players, activeId, onSelect, onExit,
}: {
  players: { id: string; name: string }[]
  activeId: string | null
  onSelect: (id: string) => void
  onExit?: () => void
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(loadPos)
  const [open, setOpen] = useState(false)
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const active = players.find(p => p.id === activeId)

  // the app's area: the screen, or the simulated phone's (Development tools)
  const bounds = () => ({ w: viewW(), h: viewH() })
  const place = pos ?? { x: bounds().w - SIZE - 12, y: Math.round(bounds().h * 0.42) }

  useEffect(() => { if (pos) try { localStorage.setItem(POS_KEY, JSON.stringify(pos)) } catch { /* fine */ } }, [pos])

  function down(e: ReactPointerEvent) {
    drag.current = { dx: e.clientX - place.x, dy: e.clientY - place.y, sx: e.clientX, sy: e.clientY, moved: false }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  function move(e: ReactPointerEvent) {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < DRAG_SLOP) return
    d.moved = true
    const { w, h } = bounds()
    setPos({ x: clamp(e.clientX - d.dx, 4, w - SIZE - 4), y: clamp(e.clientY - d.dy, 4, h - SIZE - 4) })
  }
  function up() {
    const d = drag.current
    drag.current = null
    if (d && !d.moved) setOpen(o => !o)
  }

  const menuLeft = place.x > bounds().w / 2
  return (
    <div ref={box} style={{ position: 'fixed', left: place.x, top: place.y, zIndex: 60 }}>
      <button
        type="button" className="pg-focus" aria-expanded={open}
        aria-label={`Solo test: playing as ${active?.name ?? 'nobody'}. Switch player`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null }}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(o => !o) } }}
        style={{
          width: SIZE, height: SIZE, borderRadius: '50%', border: `2px solid ${chalkA(0.55)}`, padding: 0, touchAction: 'none',
          background: 'repeating-linear-gradient(135deg, #1D1A17 0 6px, #2C2824 6px 12px)', color: C.chalk,
          boxShadow: '0 6px 14px rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          ...T.label, fontWeight: 700, fontSize: 15, opacity: open ? 1 : 0.88, cursor: 'grab',
        }}
      >
        {active ? initials(active.name) : <Icon name="flask" size={20} color={C.chalk} />}
      </button>
      {open && (
        <div role="menu" aria-label="Solo test" style={{
          position: 'absolute', top: 0, [menuLeft ? 'right' : 'left']: SIZE + 8, minWidth: 168, maxHeight: 360, overflowY: 'auto',
          padding: 8, borderRadius: 14, background: '#1D1A17', border: `1px solid ${chalkA(0.25)}`, boxShadow: '0 10px 24px rgba(0,0,0,.6)',
          display: 'flex', flexDirection: 'column', gap: 4,
        }}>
          <span style={{ ...T.small, color: C.smoke, padding: '2px 6px', display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="flask" size={14} color={C.smoke} />Playing as</span>
          {players.map(p => {
            const on = p.id === activeId
            return (
              <button key={p.id} type="button" role="menuitemradio" aria-checked={on} className="pg-focus"
                onClick={() => { onSelect(p.id); setOpen(false) }}
                style={{
                  minHeight: 40, padding: '0 12px', borderRadius: 10, textAlign: 'left', border: 'none',
                  background: on ? C.chalk : 'transparent', color: on ? C.ink : C.chalk, ...T.label, fontWeight: 600,
                }}>
                {p.name}
              </button>
            )
          })}
          {onExit && (
            <button type="button" role="menuitem" className="pg-focus" onClick={() => { setOpen(false); onExit() }}
              style={{ minHeight: 40, marginTop: 4, padding: '0 12px', borderRadius: 10, textAlign: 'left', border: `1px solid ${chalkA(0.25)}`, background: 'transparent', color: C.chalk, ...T.label, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon name="leave" size={18} color={C.chalk} />Leave solo test
            </button>
          )}
        </div>
      )}
    </div>
  )
}
