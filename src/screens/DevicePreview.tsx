import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'

/**
 * Phone sizes (Development tools › Phone sizes, or /#/devices). The app in several phone-sized frames side by side,
 * each a full copy of it (its own tab: create a room or a solo test game in each). Browsers only report a notch and a
 * home indicator on a real iPhone, so each frame tells the app its insets through `?safe=top,bottom` (main.tsx sets
 * --pg-safe-top / --pg-safe-bottom, which every safe-area read in the app falls back from), and the frame draws the
 * Dynamic Island or notch and the home indicator over it, so content under them shows the way it would on the phone.
 * Frames are scaled down to fit; the app inside runs at the phone's real size.
 */
interface Device { id: string; name: string; w: number; h: number; top: number; bottom: number; cutout: 'island' | 'notch' | 'none' }

const DEVICES: Device[] = [
  { id: 'se', name: 'iPhone SE', w: 375, h: 667, top: 20, bottom: 0, cutout: 'none' },
  { id: 'mini', name: 'iPhone 13 mini', w: 375, h: 812, top: 50, bottom: 34, cutout: 'notch' },
  { id: 'iphone', name: 'iPhone 15 / 16', w: 393, h: 852, top: 59, bottom: 34, cutout: 'island' },
  { id: 'pro', name: 'iPhone 16 Pro', w: 402, h: 874, top: 62, bottom: 34, cutout: 'island' },
  { id: 'max', name: 'iPhone Pro Max', w: 430, h: 932, top: 59, bottom: 34, cutout: 'island' },
  { id: 'android', name: 'Small Android', w: 360, h: 780, top: 0, bottom: 0, cutout: 'none' },
]
const STORE = 'pg-devices'
const BEZEL = 10

function load(): string[] {
  try { const v = JSON.parse(localStorage.getItem(STORE) ?? 'null'); if (Array.isArray(v)) return v } catch { /* default */ }
  return ['se', 'iphone', 'max']
}

export default function DevicePreview() {
  const [shown, setShown] = useState<string[]>(load)
  const [zoom, setZoom] = useState<'fit' | number>('fit')
  const [gen, setGen] = useState(0)
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const on = () => setView({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(shown)) } catch { /* fine */ } }, [shown])

  const devices = DEVICES.filter(d => shown.includes(d.id))
  // fit: every chosen phone side by side within the window (the tallest sets the height)
  const scale = useMemo(() => {
    if (zoom !== 'fit') return zoom
    const totalW = devices.reduce((n, d) => n + d.w + BEZEL * 2, 0) + Math.max(0, devices.length - 1) * 16 + 32
    const maxH = Math.max(...devices.map(d => d.h + BEZEL * 2 + 28), 1)
    return Math.max(0.3, Math.min(1, (view.w) / totalW, (view.h - 72) / maxH))
  }, [zoom, devices, view])

  const toggle = (id: string) => setShown(s => (s.includes(id) ? s.filter(x => x !== id) : DEVICES.map(d => d.id).filter(x => x === id || s.includes(x))))
  const bar: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: '10px 16px', background: '#1B1714', color: '#F2EADB', font: '600 14px system-ui, sans-serif', position: 'sticky', top: 0, zIndex: 2 }
  const chip = (on: boolean): CSSProperties => ({ padding: '6px 10px', borderRadius: 999, border: '1px solid #5A4E3E', background: on ? '#F2EADB' : 'transparent', color: on ? '#1B1714' : '#F2EADB', font: 'inherit', cursor: 'pointer' })

  return (
    <div style={{ minHeight: '100vh', background: '#0E0C0A', overflow: 'auto' }}>
      <div style={bar}>
        <span style={{ marginRight: 4 }}>Phone sizes</span>
        {DEVICES.map(d => <button key={d.id} type="button" style={chip(shown.includes(d.id))} onClick={() => toggle(d.id)}>{d.name}</button>)}
        <span style={{ flex: 1 }} />
        {(['fit', 1, 0.75, 0.5] as const).map(z => <button key={String(z)} type="button" style={chip(zoom === z)} onClick={() => setZoom(z)}>{z === 'fit' ? 'Fit' : `${Math.round(z * 100)}%`}</button>)}
        <button type="button" style={chip(false)} onClick={() => setGen(g => g + 1)}>Reload all</button>
        <a href="#/" style={{ ...chip(false), textDecoration: 'none' }}>Back to the app</a>
      </div>
      <div style={{ display: 'flex', gap: 16, padding: 16, alignItems: 'flex-start', justifyContent: devices.length ? 'center' : 'flex-start', flexWrap: zoom === 'fit' ? 'nowrap' : 'wrap' }}>
        {devices.map(d => <Phone key={d.id + gen} d={d} scale={scale} />)}
        {!devices.length && <p style={{ color: '#CDBFA6', font: '16px system-ui' }}>Choose a phone above.</p>}
      </div>
    </div>
  )
}

function Phone({ d, scale }: { d: Device; scale: number }) {
  const W = d.w + BEZEL * 2, H = d.h + BEZEL * 2
  const src = `${window.location.origin}${window.location.pathname}?safe=${d.top},${d.bottom}#/`
  return (
    <div style={{ flex: 'none', width: W * scale, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{ width: W * scale, height: H * scale, position: 'relative' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${scale})`, transformOrigin: '0 0', borderRadius: 54, background: '#000', boxShadow: '0 0 0 2px #3A332C' }}>
          <div style={{ position: 'absolute', left: BEZEL, top: BEZEL, width: d.w, height: d.h, borderRadius: d.cutout === 'none' ? 6 : 44, overflow: 'hidden', background: '#111' }}>
            <iframe title={d.name} src={src} style={{ width: d.w, height: d.h, border: 0, display: 'block' }} />
            {/* what the phone draws over the app: the status bar's cutout and the home indicator */}
            {d.cutout === 'island' && <span aria-hidden style={{ position: 'absolute', left: '50%', top: 11, width: 124, height: 36, marginLeft: -62, borderRadius: 20, background: '#000', pointerEvents: 'none' }} />}
            {d.cutout === 'notch' && <span aria-hidden style={{ position: 'absolute', left: '50%', top: 0, width: 160, height: 32, marginLeft: -80, borderRadius: '0 0 20px 20px', background: '#000', pointerEvents: 'none' }} />}
            {d.bottom > 0 && <span aria-hidden style={{ position: 'absolute', left: '50%', bottom: 8, width: 134, height: 5, marginLeft: -67, borderRadius: 3, background: 'rgba(255,255,255,.85)', mixBlendMode: 'difference', pointerEvents: 'none' }} />}
          </div>
        </div>
      </div>
      <span style={{ color: '#CDBFA6', font: '600 13px system-ui, sans-serif' }}>{d.name} · {d.w} × {d.h}</span>
    </div>
  )
}
