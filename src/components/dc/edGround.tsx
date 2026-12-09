// Emerald Dawn's newsroom ground for the choice screens: a deep green with a fine dot screen and a black ribbon that
// names the choice, so Recall, Surveil, Resurrect and the pick bands read as one set (the user, 2026-12-09: keep the
// newsstand style, more detail, the art first). Other sets keep their own grounds: isEd() is false there.
import { wlPoolKey } from '../../utils/dc/wolPatch'
import type React from 'react'
import { color, font } from './tokens'
import { Shout } from './Frame'
import { CardFace } from './CardFace'
import type { CardFaceData } from './types'
import { viewH, viewW } from '../../design/simulate'

export const isEd = (): boolean => wlPoolKey() === 'balanced'
export const ED_A = '#12372a'
export const ED_B = '#1b4d39'

/** A fine halftone over a ground (put it right after the rays). */
export function EdDots() {
  return <span aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,.08) 1px, transparent 1.6px)', backgroundSize: '6px 6px', pointerEvents: 'none' }} />
}

/** The black ribbon in a ground's top-left corner: ★ and the choice's name. */
export function EdKicker({ label }: { label: string }) {
  return <span aria-hidden style={{ position: 'absolute', left: 0, top: 0, height: 15, padding: '0 10px 0 8px', background: color.ink, color: color.gold, borderBottomRightRadius: 6, fontFamily: font.display, fontSize: 11, letterSpacing: '.12em', lineHeight: '15px', zIndex: 2 }}>★ {label.toUpperCase()}</span>
}

// ── The choice band (the user, 2026-12-10: "they're all the same design ... the choices should be a bit more cinematic") ──
// Each keyword has its own colour and shout, a headline that slams in, and a rail of EVERY place to fill (never just two),
// sized to fit, so Select 4 shows four and nothing overlaps.

export interface EdTheme { a: string; b: string; accent: string; word: string; sub: string }
export const edTheme = (verb: string): EdTheme => {
  const v = verb.toUpperCase()
  if (v.startsWith('DESTROY')) return { a: '#8e1511', b: '#c51f1c', accent: '#ffd9d4', word: 'DESTROY!', sub: 'GONE FOR GOOD' }
  if (v === 'RECALL') return { a: '#0f2c5c', b: '#1d52a3', accent: '#bcdcff', word: 'RECALL!', sub: 'BACK TO YOUR HAND' }
  if (v === 'DEVOUR') return { a: '#5a1410', b: '#8e2a1d', accent: '#ffc9b0', word: 'DEVOUR!', sub: 'INTO YOUR CRYPT' }
  if (v.startsWith('DISCARD')) return { a: '#2b2119', b: '#4a3a2c', accent: '#f6eedb', word: 'DISCARD!', sub: 'INTO YOUR DISCARD PILE' }
  if (v.startsWith('RISE')) return { a: '#2b1650', b: '#5a2fa8', accent: '#e3d2ff', word: 'RISE!', sub: 'PAY WITH A CARD' }
  if (v.startsWith('KNOCK')) return { a: '#8e1511', b: '#c51f1c', accent: '#ffd9d4', word: 'KNOCK OUT!', sub: 'THEIR COMMANDER' }
  if (v.includes('TOP')) return { a: '#1a2350', b: '#33407a', accent: '#d8d4ff', word: 'ON TOP!', sub: 'BACK ON YOUR DECK' }
  if (v.includes('HAND')) return { a: '#12372a', b: '#1b4d39', accent: '#c9f2d4', word: 'TAKE!', sub: 'INTO YOUR HAND' }
  return { a: ED_A, b: ED_B, accent: '#c9f2d4', word: v + '!', sub: '' }
}

const BAND_CSS = '@keyframes ed-sweep{from{transform:rotate(0)}to{transform:rotate(360deg)}}@media (prefers-reduced-motion: reduce){.ed-sweep{animation:none!important}}'

/** The top band of a pick: the asking card, the shout, the count, and every place to fill. */
export function EdChoiceBand({ verb, words, source, picked, limit, ordered, destroy, onBack, onReadSource }: {
  verb: string; words: string; source: CardFaceData; picked: { key: string; card: CardFaceData }[]; limit: number; ordered?: boolean; destroy?: boolean
  onBack: (key: string) => void; onReadSource?: () => void
}) {
  const th = edTheme(verb)
  const tight = viewH() < 700
  const places = Math.min(limit, 6)
  const gap = 12
  const avail = viewW() - 24 - 16
  const w = Math.max(44, Math.min(tight ? 64 : 92, Math.floor((avail - gap * (places - 1)) / places)))
  const h = Math.round(w * 1.38)
  const shown = picked.slice(0, places)
  const more = limit - places
  return (
    <div data-dc="edBand" style={{ flex: 'none', position: 'relative', overflow: 'hidden', margin: '0 -12px', padding: '20px 12px ' + (destroy ? 30 : 16) + 'px', background: th.a, color: color.card, display: 'flex', flexDirection: 'column', gap: 10,
      ...(destroy ? { clipPath: 'polygon(0 0,100% 0,100% 92%,94% 100%,88% 93%,81% 100%,74% 92%,67% 100%,60% 93%,53% 100%,46% 92%,39% 100%,32% 93%,25% 100%,18% 92%,11% 100%,5% 93%,0 100%)' } : { borderBottom: '2.5px solid ' + color.ink }) }}>
      <style>{BAND_CSS}</style>
      <div aria-hidden className="ed-sweep" style={{ position: 'absolute', left: '50%', top: '30%', width: '150vmax', height: '150vmax', marginLeft: '-75vmax', marginTop: '-75vmax', opacity: 0.5, animation: 'ed-sweep 60s linear infinite',
        background: `repeating-conic-gradient(from 0deg, ${th.b} 0 6deg, ${th.a} 6deg 18deg)` }} />
      <EdDots />
      <EdKicker label={verb} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <div role={onReadSource ? 'button' : undefined} aria-label={'Read ' + source.name} onClick={onReadSource} style={{ flex: 'none', transform: 'rotate(-4deg)', cursor: onReadSource ? 'pointer' : undefined, position: 'relative' }}>
          <CardFace card={source} variant="mini" riseBand={false} nameSize={10} style={{ width: tight ? 50 : 60, height: tight ? 70 : 84, boxShadow: '3px 3px 0 #000' }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="dc-anim dc-slam dc-ease-snap" style={{ ['--d' as string]: '380ms', ['--k' as string]: 1.8, ['--ra' as string]: '-8deg', ['--rb' as string]: '-2deg', transformOrigin: '0 60%' } as React.CSSProperties}>
            <Shout size={tight ? 34 : 42} style={{ color: th.accent, whiteSpace: 'nowrap' }}>{th.word}</Shout>
          </div>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.08em', lineHeight: 1.25, marginTop: 3, color: th.accent, opacity: 0.9 }}>{words}</div>
        </div>
        <div style={{ flex: 'none', textAlign: 'center', minWidth: 58 }}>
          <div key={picked.length} className="dc-anim dc-pop dc-ease-snap" style={{ ['--d' as string]: '200ms', fontFamily: font.display, fontSize: tight ? 34 : 42, lineHeight: 0.9, color: color.gold, textShadow: '2px 2px 0 ' + color.ink } as React.CSSProperties}>{picked.length}<span style={{ fontSize: '.5em', color: th.accent }}>/{limit}</span></div>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.1em', color: th.accent, opacity: 0.85 }}>{ordered ? '1 IS FIRST' : 'CHOSEN'}</div>
        </div>
      </div>
      <div style={{ position: 'relative', display: 'flex', gap, justifyContent: 'center', alignItems: 'flex-end' }}>
        {Array.from({ length: places }, (_, i) => {
          const c = shown[i]
          return c ? (
            <div key={c.key} className="dc-anim dc-slam dc-ease-snap" style={{ ['--d' as string]: '260ms', ['--k' as string]: 1.5, ['--ra' as string]: (i % 2 ? '6deg' : '-6deg'), ['--rb' as string]: (i % 2 ? '1.5deg' : '-1.5deg'), position: 'relative', flex: 'none', width: w, height: h } as React.CSSProperties}>
              <CardFace card={c.card} variant="mini" riseBand={false} nameSize={Math.max(9, Math.round(w / 8))} style={{ width: w, height: h, boxShadow: '3px 3px 0 #000' }} />
              {ordered ? <span style={{ position: 'absolute', left: -6, top: -6, zIndex: 3, width: 22, height: 22, borderRadius: '50%', border: '2px solid ' + color.ink, background: color.gold, color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 13 }}>{i + 1}</span> : null}
              {destroy ? <span aria-hidden style={{ position: 'absolute', left: '50%', top: '42%', transform: 'translate(-50%,-50%) rotate(-12deg)', fontFamily: font.display, fontSize: Math.max(14, w / 3.6), color: color.gold, WebkitTextStroke: '1.5px ' + color.ink, letterSpacing: '.04em', pointerEvents: 'none' }}>TORN</span> : null}
              <button onClick={() => onBack(c.key)} data-sfx="unselect" aria-label={'Put ' + c.card.name + ' back'} style={{ position: 'absolute', right: -5, top: -9, zIndex: 4, width: 26, height: 26, borderRadius: '50%', border: '2px solid ' + color.ink, background: color.card, color: color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1, cursor: 'pointer', padding: 0 }}>↩</button>
            </div>
          ) : (
            <div key={'e' + i} style={{ flex: 'none', width: w, height: h, border: '2.5px dashed ' + th.accent, borderRadius: 6, opacity: 0.75, display: 'flex', alignItems: 'center', justifyContent: 'center', color: th.accent, fontFamily: font.display, fontSize: Math.max(16, w / 3) }}>{i + 1}</div>
          )
        })}
        {more > 0 ? <span style={{ flex: 'none', alignSelf: 'center', fontFamily: font.display, fontSize: 18, color: th.accent }}>+{more}</span> : null}
      </div>
    </div>
  )
}

// ── The cinematic layer shared by every Emerald Dawn takeover (news, avoided, attack, confirmed, shown, choices) ──
// A fine dot screen, a dark vignette, a speed-line fan from the headline, and black letterbox ribbons top and bottom
// carrying the kicker. Put it right after the RaysLayer; the content above it must be position: relative.

const STAR = (() => {
  const pts: string[] = []
  const n = 18
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2
    const r = i % 2 ? 40 : 50
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`)
  }
  return `polygon(${pts.join(',')})`
})()

export function EdScene({ label, tag, fan = '28%' }: { label: string; tag?: string; fan?: string }) {
  return (
    <>
      <EdDots />
      <span aria-hidden style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% ' + fan + ', transparent 38%, rgba(0,0,0,.5) 100%)', pointerEvents: 'none' }} />
      <span aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 7, background: color.ink, pointerEvents: 'none', zIndex: 1 }} />
      <EdKicker label={label} />
      {tag ? <span aria-hidden style={{ position: 'absolute', right: 0, top: 0, height: 15, padding: '0 8px 0 10px', background: color.ink, color: color.mutedOnInk, borderBottomLeftRadius: 6, fontFamily: font.display, fontSize: 11, letterSpacing: '.12em', lineHeight: '17px', zIndex: 3 }}>{tag}</span> : null}
    </>
  )
}

/** A comic starburst behind a shout: fill is the burst's colour (dark by default so the gold shout pops). */
export function EdBurst({ children, fill = 'rgba(0,0,0,.55)', ring = color.gold, pad = 26 }: { children: React.ReactNode; fill?: string; ring?: string; pad?: number }) {
  return (
    <div style={{ position: 'relative', display: 'inline-block', padding: `${pad * 0.7}px ${pad * 1.6}px` }}>
      <span aria-hidden style={{ position: 'absolute', inset: 0, background: ring, clipPath: STAR, opacity: 0.9 }} />
      <span aria-hidden style={{ position: 'absolute', inset: 4, background: fill, clipPath: STAR }} />
      <div style={{ position: 'relative' }}>{children}</div>
    </div>
  )
}
