// The dungeon builder prototype at /#/dungeon-lab: build a dungeon, try it in five looks. No rules yet; the stepping
// stone for Hoard Rush (docs/games/hoard-rush.md). Saved on this phone only.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as RPointerEvent, ReactElement } from 'react'
import '../components/dungeon/dungeon.css'
import { Board } from '../components/dungeon/Board'
import { LOOKS, lookById, mix } from '../components/dungeon/looks'
import type { Look } from '../components/dungeon/looks'
import { Prop, Box } from '../components/dungeon/props'
import { applyTool, generateDungeon, starterDungeon, toolName, TRAY } from '../components/dungeon/model'
import type { Cell, Tool } from '../components/dungeon/model'
import { haptic } from '../audio/haptics'

const KEY = 'dungeon-lab-v1'
const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

interface Saved { look: string; rot: number; wallsUp: boolean; cells: Cell[] }

function load(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Saved
    return Array.isArray(s.cells) && s.cells.length === 49 ? s : null
  } catch { return null }
}

function ToolIcon({ tool, look }: { tool: Tool; look: Look }) {
  const floor = <polygon points="-40,0 0,-20 40,0 0,20" fill={look.floorA} stroke={look.ink} strokeWidth={2} />
  let art: ReactElement
  if (tool === 'dig') {
    art = <g transform="translate(0,-26) rotate(-30)">
      <path d="M0,26 L0,-20" stroke="#8a5a2c" strokeWidth={6} strokeLinecap="round" />
      <path d="M-26,-14 Q0,-34 26,-14 Q0,-24 -26,-14 Z" fill="url(#dg-tray-metal)" stroke={look.ink} strokeWidth={2} />
    </g>
  } else if (tool === 'wall') {
    art = <g transform="translate(0,10)"><Box u0={-0.36} u1={0.36} v0={-0.36} v1={0.36} z1={34} top={look.rockTop} left={look.wallL} right={look.wallR} ink={look.ink} sw={2} /></g>
  } else if (tool === 'erase') {
    art = <g transform="translate(0,-14) rotate(28)">
      <path d="M0,-30 L0,8" stroke="#8a5a2c" strokeWidth={5} strokeLinecap="round" />
      <path d="M-12,8 L12,8 L16,26 L-16,26 Z" fill="#d9b25a" stroke={look.ink} strokeWidth={2} />
      {[-8, 0, 8].map(x => <line key={x} x1={x} y1={12} x2={x * 1.3} y2={25} stroke="#a07a2a" strokeWidth={1.6} />)}
    </g>
  } else {
    art = <g transform="scale(0.82)"><Prop id={tool} look={look} /></g>
  }
  return (
    <svg viewBox="-52 -72 104 100" width="100%" height="100%" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id="dg-tray-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2f5fa" /><stop offset="1" stopColor="#5a6270" /></linearGradient>
      </defs>
      {floor}
      {art}
    </svg>
  )
}

function RoundButton({ label, onClick, children, active, look }: { label: string; onClick: () => void; children: ReactElement; active?: boolean; look: Look }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="dg-btn" style={{
      width: 46, height: 46, borderRadius: 16, border: `2px solid ${active ? look.ui : 'rgba(255,255,255,0.16)'}`,
      background: `linear-gradient(180deg, ${mix(look.bg[0], '#ffffff', 0.16)}, ${mix(look.bg[0], '#000000', 0.3)})`,
      boxShadow: `0 4px 0 ${mix(look.bg[1], '#000', 0.4)}, 0 6px 14px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.18)`,
      color: active ? look.ui : '#f4ead8', display: 'grid', placeItems: 'center', cursor: 'pointer', touchAction: 'manipulation', padding: 0,
    }}>{children}</button>
  )
}

const ico = { width: 22, height: 22, fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export default function DungeonLab() {
  const saved = useMemo(load, [])
  const [lookId, setLookId] = useState(saved?.look ?? 'keep')
  const [rot, setRot] = useState(saved?.rot ?? 0)
  const [wallsUp, setWallsUp] = useState(saved?.wallsUp ?? false)
  const [cells, setCells] = useState<Cell[]>(() => saved?.cells ?? starterDungeon())
  const [tab, setTab] = useState('shape')
  const [tool, setTool] = useState<Tool>('dig')
  const [history, setHistory] = useState<Cell[][]>([])
  const counter = useRef(Math.max(0, ...(saved?.cells ?? []).map(c => c.stamp)))
  const [freshSince, setFreshSince] = useState(counter.current + 1)
  const [cascade, setCascade] = useState(false)
  const look = lookById(lookId)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ look: lookId, rot, wallsUp, cells })) } catch { /* private mode: nothing saved */ }
  }, [lookId, rot, wallsUp, cells])

  // painting: one stroke from finger down to finger up, one undo step
  const stroke = useRef<{ last: number; before: Cell[]; changed: boolean } | null>(null)
  const cellsRef = useRef(cells)
  cellsRef.current = cells

  const paintAt = useCallback((x: number, y: number) => {
    const s = stroke.current
    if (!s) return
    const el = document.elementFromPoint(x, y)?.closest('[data-cell]')
    if (!el) return
    const i = Number(el.getAttribute('data-cell'))
    if (i === s.last) return
    s.last = i
    const next = applyTool(cellsRef.current, i, tool, ++counter.current)
    if (!next) return
    s.changed = true
    cellsRef.current = next
    setCells(next)
    haptic(tool === 'dig' || tool === 'wall' || tool === 'erase' ? 'tap' : 'select')
  }, [tool])

  const onDown = (e: RPointerEvent) => {
    e.preventDefault()
    stroke.current = { last: -1, before: cellsRef.current, changed: false }
    setFreshSince(counter.current + 1)
    setCascade(false)
    paintAt(e.clientX, e.clientY)
  }
  useEffect(() => {
    const move = (e: PointerEvent) => { if (stroke.current) paintAt(e.clientX, e.clientY) }
    const up = () => {
      const s = stroke.current
      stroke.current = null
      if (s?.changed) setHistory(h => [...h.slice(-30), s.before])
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up) }
  }, [paintAt])

  const replaceAll = (next: Cell[]) => {
    const stamp = ++counter.current
    setHistory(h => [...h.slice(-30), cells])
    setFreshSince(stamp)
    setCascade(true)
    setCells(next.map(c => ({ ...c, stamp })))
    haptic('confirm')
  }
  const undo = () => {
    if (!history.length) return
    setCells(history[history.length - 1])
    setHistory(h => h.slice(0, -1))
    setFreshSince(counter.current + 1)
    haptic('tap')
  }
  const turn = () => { setRot(r => (r + 1) % 4); haptic('tap') }

  const fresh = useCallback((c: Cell) => c.stamp >= freshSince, [freshSince])

  const hint = tool === 'dig' ? 'Drag across rock to dig out rooms'
    : tool === 'wall' ? 'Drag across floor to fill it back with rock'
    : tool === 'erase' ? 'Drag over things to clear them away'
    : `Tap a square to place: ${toolName(tool)}`

  const air = useMemo(() => Array.from({ length: 22 }, (_, i) => {
    const r = (k: number) => { const s = Math.sin(i * 91.7 + k * 13.3) * 9999; return s - Math.floor(s) }
    return { left: `${r(1) * 100}%`, top: `${20 + r(2) * 80}%`, delay: `${-r(3) * 9}s`, dur: `${6 + r(4) * 6}s` }
  }), [])

  const tabs = TRAY
  const tools = tabs.find(t => t.id === tab)?.tools ?? []

  const panel: CSSProperties = {
    background: `linear-gradient(180deg, ${mix(look.bg[0], '#000', 0.15)}ee, ${mix(look.bg[1], '#000', 0.2)}f5)`,
    borderTop: `2px solid ${mix(look.ui, '#000', 0.45)}`,
    boxShadow: '0 -10px 30px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08)',
  }

  return (
    <div style={{
      height: 'var(--pg-app-h)', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column',
      background: `radial-gradient(120% 75% at 50% 42%, ${look.bg[0]} 0%, ${mix(look.bg[0], look.bg[1], 0.6)} 55%, ${look.bg[1]} 100%)`,
      color: '#f4ead8', fontFamily: 'Figtree, system-ui, sans-serif', userSelect: 'none', WebkitUserSelect: 'none', transition: 'background 0.5s',
    }}>
      <div className={`dg-air ${look.particle}`} key={look.particle}>
        {air.map((a, i) => <i key={i} style={{ left: a.left, top: a.top, animationDelay: `${a.delay}, ${a.delay}`, animationDuration: look.particle === 'fireflies' ? `${a.dur}, 2.2s` : a.dur }} />)}
      </div>

      {/* top: title and the looks */}
      <div style={{ padding: `calc(${safeTop} + 10px) 16px 6px`, position: 'relative', zIndex: 2 }}>
        <div className="flex items-center" style={{ gap: 12 }}>
          <RoundButton label="Back" look={look} onClick={() => { window.location.hash = '#/labs' }}>
            <svg viewBox="0 0 24 24" {...ico}><path d="M15 5 L8 12 L15 19" /></svg>
          </RoundButton>
          <div className="flex-1" style={{ minWidth: 0 }}>
            <div style={{ fontFamily: 'Cinzel, serif', fontWeight: 700, fontSize: 'clamp(20px, 6.2vw, 26px)', lineHeight: 1, letterSpacing: 1.5,
              background: 'linear-gradient(180deg, #fff6cf, #ffd25a 55%, #c98a1e)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
              filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.6))' }}>Dungeon Builder</div>
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.7, marginTop: 4, letterSpacing: 0.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Hoard Rush · prototype</div>
          </div>
        </div>
        <div className="flex items-center" style={{ gap: 10, marginTop: 12 }}>
          {LOOKS.map(l => (
            <button key={l.id} aria-label={l.name} onClick={() => { setLookId(l.id); haptic('select') }} className="dg-btn" style={{
              width: 38, height: 38, borderRadius: 12, padding: 0, cursor: 'pointer', flex: '0 0 auto',
              background: `linear-gradient(135deg, ${l.swatch[0]} 0%, ${l.swatch[0]} 38%, ${l.swatch[1]} 40%, ${mix(l.swatch[1], '#000', 0.4)} 100%)`,
              border: l.id === lookId ? '3px solid #fff4d0' : '2px solid rgba(255,255,255,0.2)',
              boxShadow: l.id === lookId ? `0 0 0 3px ${mix(l.swatch[0], '#000', 0.2)}, 0 0 18px ${l.swatch[0]}` : '0 3px 8px rgba(0,0,0,0.5)',
              transform: l.id === lookId ? 'translateY(-2px)' : 'none', transition: 'transform 0.2s, box-shadow 0.2s',
            }} />
          ))}
          <div style={{ minWidth: 0, marginLeft: 4, flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: look.ui, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{look.name}</div>
            <div style={{ fontSize: 11, opacity: 0.65, lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{look.blurb}</div>
          </div>
        </div>
      </div>

      {/* the board */}
      <div className="flex-1" style={{ position: 'relative', minHeight: 0, zIndex: 1 }}>
        <div onPointerDown={onDown} style={{ position: 'absolute', inset: '0 6px 62px', touchAction: 'none' }}>
          <Board cells={cells} look={look} rot={rot} wallsUp={wallsUp} fresh={fresh} cascade={cascade} />
        </div>
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(90% 70% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)' }} />
        <div className="flex justify-center" style={{ position: 'absolute', left: 0, right: 0, bottom: 10, gap: 12 }}>
          <RoundButton label="Turn the view" look={look} onClick={turn}>
            <svg viewBox="0 0 24 24" {...ico}><path d="M20 12 A8 8 0 1 1 16.5 5.4" /><path d="M17 1.5 L17 6 L12.5 6" /></svg>
          </RoundButton>
          <RoundButton label={wallsUp ? 'Cut the walls down' : 'Raise the walls'} look={look} active={wallsUp} onClick={() => { setWallsUp(w => !w); haptic('tap') }}>
            <svg viewBox="0 0 24 24" {...ico}><path d="M3 20 H21" /><path d={wallsUp ? 'M5 20 V6 H19 V20' : 'M5 20 V14 H19 V20'} /><path d={wallsUp ? 'M5 11 H19 M5 15.5 H19 M10 6 V11 M14 11 V15.5' : 'M10 14 V20'} /></svg>
          </RoundButton>
          <RoundButton label="Undo" look={look} onClick={undo}>
            <svg viewBox="0 0 24 24" {...ico} opacity={history.length ? 1 : 0.4}><path d="M9 14 L4 9 L9 4" /><path d="M4 9 H14 A6 6 0 0 1 14 21 H9" /></svg>
          </RoundButton>
          <RoundButton label="Surprise me" look={look} onClick={() => replaceAll(generateDungeon(Math.floor(Math.random() * 1e9)))}>
            <svg viewBox="0 0 24 24" {...ico}><rect x="4" y="4" width="16" height="16" rx="4" /><circle cx="9" cy="9" r="1.2" fill="currentColor" /><circle cx="15" cy="15" r="1.2" fill="currentColor" /><circle cx="15" cy="9" r="1.2" fill="currentColor" /><circle cx="9" cy="15" r="1.2" fill="currentColor" /></svg>
          </RoundButton>
          <RoundButton label="Start over" look={look} onClick={() => replaceAll(starterDungeon())}>
            <svg viewBox="0 0 24 24" {...ico}><path d="M4 7 H20" /><path d="M9 7 V4 H15 V7" /><path d="M6 7 L7 20 H17 L18 7" /></svg>
          </RoundButton>
        </div>
      </div>

      {/* the tray */}
      <div style={{ ...panel, position: 'relative', zIndex: 2, borderRadius: '22px 22px 0 0', padding: `10px 0 calc(${safeBottom} + 10px)` }}>
        <div style={{ textAlign: 'center', fontSize: 12.5, fontWeight: 700, opacity: 0.8, padding: '0 16px 8px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{hint}</div>
        <div className="flex justify-between" style={{ gap: 4, padding: '0 14px 10px' }}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => { setTab(t.id); haptic('tap') }} className="dg-btn" style={{
              flex: '0 1 auto', height: 32, padding: '0 clamp(8px, 2.6vw, 13px)', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: 13,
              border: 'none', color: t.id === tab ? mix(look.bg[1], '#000', 0.2) : '#f4ead8',
              background: t.id === tab ? `linear-gradient(180deg, ${mix(look.ui, '#fff', 0.35)}, ${look.ui})` : 'rgba(255,255,255,0.08)',
              boxShadow: t.id === tab ? `0 3px 0 ${mix(look.ui, '#000', 0.45)}` : 'inset 0 0 0 1px rgba(255,255,255,0.1)',
            }}>{t.label}</button>
          ))}
        </div>
        <div className="dg-scroll flex" style={{ gap: 10, padding: '6px 16px 4px' }}>
          {tools.map(t => {
            const on = t === tool
            return (
              <button key={t} onClick={() => { setTool(t); haptic('select') }} className="dg-card" style={{
                flex: '0 0 auto', width: 'clamp(70px, 20vw, 84px)', padding: '6px 4px 7px', borderRadius: 16, cursor: 'pointer', fontFamily: 'inherit',
                border: `2px solid ${on ? look.ui : 'rgba(255,255,255,0.12)'}`,
                background: on ? `linear-gradient(180deg, ${mix(look.bg[0], look.ui, 0.28)}, ${mix(look.bg[0], '#000', 0.25)})` : `linear-gradient(180deg, ${mix(look.bg[0], '#ffffff', 0.08)}, ${mix(look.bg[1], '#000', 0.1)})`,
                boxShadow: on ? `0 0 18px ${look.ui}66, 0 4px 0 ${mix(look.ui, '#000', 0.55)}` : '0 4px 0 rgba(0,0,0,0.45)',
                transform: on ? 'translateY(-4px)' : 'none', color: '#f4ead8',
              }}>
                <div style={{ height: 52 }}><ToolIcon tool={t} look={look} /></div>
                <div style={{ fontSize: 11.5, fontWeight: 800, marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{toolName(t)}</div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
