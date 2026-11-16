// The Helper over a real screen: a ring round what a tip points at (no veil, taps pass straight through) and a card on
// the other half of the screen. Only the card's buttons take taps. The game supplies the skin (colours and face).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { findAim } from '../tutorial/Guide'
import type { Found } from '../tutorial/Guide'
import type { HelperApi } from './useHelper'

export interface HelperSkin {
  font: string
  ring: string
  card: string
  ink: string
  soft: string
  edge: string
  /** the main button's ground and text */
  go: string
  goInk: string
  /** the card's lower edge shadow */
  under: string
  /** the room the card leaves clear at the foot (a bar of buttons) */
  foot?: number
  /** the room it leaves clear at the head */
  head?: number
  /** where the card sits with nothing to point at (default: the foot) */
  rest?: 'top' | 'bottom'
}

const SAFE_TOP = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
const SAFE_BOTTOM = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
const reduce = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function HelperLayer({ helper, skin, learnLink }: { helper: HelperApi; skin: HelperSkin; learnLink?: string }) {
  const { offer, news, tip } = helper
  const [found, setFound] = useState<Found | null>(null)
  const aims = tip?.aim ?? null
  useEffect(() => {
    if (!aims) { setFound(null); return }
    const measure = () => {
      const f = findAim(document.documentElement, aims)
      setFound(was => (was && f && Math.abs(was.rect.x - f.rect.x) < 0.5 && Math.abs(was.rect.y - f.rect.y) < 0.5 && Math.abs(was.rect.w - f.rect.w) < 0.5 && Math.abs(was.rect.h - f.rect.h) < 0.5 ? was : f))
    }
    measure()
    const t = window.setInterval(measure, 250)
    return () => clearInterval(t)
  }, [aims])

  const ringEl = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!ringEl.current || reduce()) return
    ringEl.current.animate([{ transform: 'scale(1.1)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' })
  }, [tip?.id, !!found]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!offer && news.length === 0 && !tip) return null

  const H = window.innerHeight
  const slim = H < 700
  // the ring stays on the screen: a long aim (the road bar) is held 4px in from the edges
  const W = window.innerWidth
  const r = found && tip ? (() => {
    const x0 = Math.max(found.rect.x, 9), x1 = Math.min(found.rect.x + found.rect.w, W - 9)
    return { ...found.rect, x: x0, w: Math.max(0, x1 - x0) }
  })() : null
  // the card keeps clear of what it points at: top unless the target is high up
  const place: 'top' | 'bottom' = r ? (r.y + r.h / 2 > H * 0.4 ? 'top' : 'bottom') : skin.rest ?? 'bottom'
  const base: CSSProperties = {
    position: 'absolute', left: 12, right: 12, maxWidth: 456, margin: '0 auto', boxSizing: 'border-box', pointerEvents: 'auto',
    background: skin.card, color: skin.ink, fontFamily: skin.font, border: `1.5px solid ${skin.edge}`, borderRadius: 14,
    boxShadow: `0 4px 0 ${skin.under}`, padding: slim ? '9px 12px' : '12px 14px', maxHeight: '40%', overflow: 'auto',
    ...(place === 'top' ? { top: `calc(${SAFE_TOP} + ${skin.head ?? 12}px)` } : { bottom: `calc(${SAFE_BOTTOM} + ${skin.foot ?? 12}px)` }),
  }
  const btn = (main: boolean): CSSProperties => ({
    appearance: 'none', height: slim ? 38 : 44, padding: '0 16px', borderRadius: 11, cursor: 'pointer', fontFamily: skin.font, fontWeight: 800, fontSize: 15,
    border: `1.5px solid ${skin.edge}`, background: main ? skin.go : 'transparent', color: main ? skin.goInk : skin.ink, boxShadow: main ? `0 3px 0 ${skin.under}` : 'none',
  })
  const title: CSSProperties = { fontWeight: 800, fontSize: slim ? 16 : 18, lineHeight: 1.15 }
  const body: CSSProperties = { fontWeight: 600, fontSize: slim ? 13 : 15, lineHeight: 1.3, marginTop: 2 }
  const row: CSSProperties = { display: 'flex', gap: 8, marginTop: slim ? 8 : 10, justifyContent: 'flex-end', flexWrap: 'wrap', alignItems: 'center' }

  return (
    <div role="region" aria-label="Tips" style={{ position: 'fixed', inset: 0, zIndex: 60, pointerEvents: 'none' }}>
      {r && (
        <div ref={ringEl} aria-hidden style={{
          position: 'absolute', left: r.x - 5, top: r.y - 5, width: r.w + 10, height: r.h + 10, borderRadius: 11, pointerEvents: 'none',
          boxShadow: `0 0 0 3px ${skin.ring}, 0 0 18px 2px ${skin.ring}`, transition: 'left 200ms, top 200ms, width 200ms, height 200ms',
        }} />
      )}
      {offer ? (
        <div style={base} role="dialog" aria-label="First game tips">
          <div style={title}>First game?</div>
          <div style={body}>{helper.played ? 'New here? I can point things out as you play. Played before? I will show what has changed.' : 'I can point things out as you play. You can turn it off any time.'}</div>
          <div style={row}>
            {learnLink && <a href={learnLink} style={{ marginRight: 'auto', color: skin.ink, fontWeight: 700, fontSize: 14 }}>Learn to play first</a>}
            {helper.played && <button type="button" style={btn(false)} onClick={helper.played}>I&rsquo;ve played</button>}
            <button type="button" style={btn(false)} onClick={helper.skip}>No thanks</button>
            <button type="button" style={btn(true)} onClick={helper.accept}>Show me</button>
          </div>
        </div>
      ) : news.length > 0 ? (
        <div style={{ ...base, display: 'flex', flexDirection: 'column', overflow: 'hidden', maxHeight: '55%' }} role="dialog" aria-label="What's new">
          <div style={title}>What&rsquo;s new</div>
          {/* the list scrolls; OK and Show me stay in view under it */}
          <ul style={{ margin: '4px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 6, flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
            {news.map(n => <li key={n.title} style={body}><b>{n.title}.</b> {n.text}</li>)}
          </ul>
          <div style={row}>
            <button type="button" style={btn(false)} onClick={() => helper.closeNews(false)}>OK</button>
            {news.some(n => n.tipId) && <button type="button" style={btn(true)} onClick={() => helper.closeNews(true)}>Show me</button>}
          </div>
        </div>
      ) : tip && (
        <div style={base} role="status">
          <div style={title}>{tip.title}</div>
          <div style={body}>{tip.text}</div>
          <div style={row}>
            <button type="button" style={{ ...btn(false), marginRight: 'auto', border: 0, padding: 0, fontSize: 13, color: skin.soft }} onClick={() => helper.setOn(false)}>Turn tips off</button>
            <button type="button" style={btn(true)} onClick={helper.dismissTip}>Got it</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Menu rows for a game's menu: tips on or off, show them again. `button` is the menu's own button look. */
export function HelperMenuRows({ helper, button }: { helper: HelperApi; button: (label: string, onClick: () => void) => React.ReactNode }) {
  return (
    <>
      {button(helper.on ? 'Tips: on' : 'Tips: off', () => helper.setOn(!helper.on))}
      {button('Show tips again', helper.replay)}
    </>
  )
}
