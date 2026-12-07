// War of Light's Super-Villain passives, the draft (lab only, passiveDraft.ts): the banner under the player strip, the moment
// band when a passive hits someone, and the card that introduces a villain's passive. Words from passiveView.ts.
import { useEffect, useRef, useState } from 'react'
import type React from 'react'
import type { DcState } from '../../types/dc'
import { baseId, cardOf } from '../../utils/dc/core'
import { viewH, viewW } from '../../design/simulate'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { faceOf } from './view'
import { color, dcSkin, font, radius } from './tokens'
import { BONE, CORPS, CORPS_HEX, SALT_GOLD, SALT_NIGHT, type WlCorps } from './wlLook'
import { CommanderMark } from './wlMarks'
import { amDamageRows, aoHoardRows, passiveIntro, passiveMoments, PASSIVE_NAME, type PassiveBanner, type PassiveMoment } from './passiveView'
import { wolAmHealth, wolAmMax, wolPassive } from '../../utils/dc/wolPassives'

/** A Super-Villain's card read while he is on top: a loud strip in his colour saying his passive is live right now,
 *  and, for the Anti-Monitor, the damage board (who has struck him for how much) as the centre of it. */
export function OnTopPanel({ gs, me, sv }: { gs: DcState; me: string; sv: string }) {
  const pv = wolPassive(gs)
  const intro = passiveIntro(sv)
  if (!pv || !intro) return null
  const g = ground((cardOf(sv).wl?.colour ?? 'black') as WlCorps)
  const am = pv === 'antiMonitor'
  const rows = am ? amDamageRows(gs, me) : []
  const hp = am ? wolAmHealth(gs) : 0, max = am ? wolAmMax(gs) : 0
  const top = rows[0]?.dmg ?? 0
  // Agent Orange: what is under him, and whose it was (the user, 2026-12-08: a way to see what he has stolen from everyone)
  const ao = pv === 'agentOrange'
  const hoard = ao ? aoHoardRows(gs, me) : []
  return (
    <div data-dc="onTopPanel" style={{ flex: 'none', margin: '2px -11px 0', display: 'flex', flexDirection: 'column', borderTop: '2.5px solid ' + color.ink, borderBottom: '2.5px solid ' + color.ink }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 11px', background: g.bg, color: g.ink }}>
        <span aria-hidden style={{ fontFamily: font.display, fontSize: 16, lineHeight: 1 }}>▲</span>
        <span style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.05em', lineHeight: 1, flex: 1, minWidth: 0 }}>ON TOP NOW · {PASSIVE_NAME[pv]}</span>
        {am ? <span style={{ fontFamily: font.display, fontSize: 19, lineHeight: 1 }}>{hp}<span style={{ fontSize: 12, opacity: 0.8 }}> / {max}</span></span> : null}
      </div>
      {/* Saltroad: the passive's words on night too (a cream band glared on the Calamity's night face) */}
      <div style={{ padding: '5px 11px 6px', background: dcSkin() === 'salt' ? '#2a2e57' : color.card, color: dcSkin() === 'salt' ? BONE : color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.25 }}>
        {intro.body}
      </div>
      {am ? (
        <div style={{ padding: '5px 11px 7px', background: color.ink, color: color.card, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.1em', color: color.mutedOnInk }}>DAMAGE DEALT · MOST FIRST</div>
          {rows.length ? rows.map(r => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ flex: 'none', width: 74, fontFamily: font.body, fontWeight: r.me ? 800 : 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
              <span style={{ flex: 1, minWidth: 0, height: 11, borderRadius: 3, background: 'rgba(246,238,219,.18)', overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: Math.max(6, Math.round((r.dmg / top) * 100)) + '%', background: r.me ? color.gold : g.bg, boxShadow: g.bg === color.ink ? 'inset 0 0 0 1.5px #f6eedb' : undefined }} />
              </span>
              <span style={{ flex: 'none', width: 30, textAlign: 'right', fontFamily: font.display, fontSize: 20, lineHeight: 1 }}>{r.dmg}</span>
            </div>
          )) : <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13 }}>No one has struck him yet.</div>}
        </div>
      ) : null}
      {ao ? (
        <div data-dc="aoHoard" style={{ padding: '5px 11px 7px', background: color.ink, color: color.card, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.1em', color: color.mutedOnInk }}>UNDER HIM · {hoard.length} STOLEN</div>
          {hoard.length ? hoard.map(r => (
            <div key={r.inst} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ flex: 'none', width: 74, fontFamily: font.body, fontWeight: r.me ? 800 : 700, fontSize: 12, color: r.me ? color.gold : color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.from}</span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}{r.cost !== null ? <span style={{ opacity: 0.6, fontWeight: 700 }}> · costs {r.cost}</span> : null}</span>
            </div>
          )) : <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13 }}>Nothing under him.</div>}
        </div>
      ) : null}
    </div>
  )
}

/** The corps colour as a ground, with the ink on it. Krona's white gets an ink rule; Nekron's black, cream words. */
function ground(corps: WlCorps): { bg: string; ink: string } {
  // Saltroad: a Calamity has no House colour: night with gold, like its card
  if (dcSkin() === 'salt') return { bg: SALT_NIGHT, ink: SALT_GOLD }
  const h = CORPS_HEX[corps]
  return { bg: h.hex, ink: h.light ? color.ink : '#f6eedb' }
}

/** The villain's face in a disc. */
function Face({ sv, size }: { sv: string; size: number }) {
  return (
    <div style={{ flex: 'none', width: size, height: size, borderRadius: '50%', overflow: 'hidden', border: '2px solid ' + color.ink, boxShadow: '0 0 0 2px #f6eedb', background: color.ink }}>
      <CardArt cardId={baseId(sv)} type="villain" iconSize={size - 6} fit style={{ width: '100%', height: '100%' }} />
    </div>
  )
}

/** Relic's dark colours: a square of each. */
function Dots({ dots }: { dots: string[] }) {
  return (
    <div style={{ display: 'flex', gap: 3, flex: 'none' }}>
      {dots.map(d => <span key={d} title={d} style={{ width: 13, height: 13, borderRadius: 3, background: CORPS[d as WlCorps]?.cc ?? '#888', border: '2px solid ' + color.ink, boxShadow: 'inset 0 0 0 1.5px rgba(0,0,0,.35)' }} />)}
    </div>
  )
}

/** The count on the right of the banner: a cream box, red when it warns; its number slams when it changes. */
function CountBox({ count }: { count: NonNullable<PassiveBanner['count']> }) {
  return (
    <div style={{ flex: 'none', minWidth: 46, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2px 6px 1px', boxSizing: 'border-box',
      background: count.warn ? color.alarm : color.card, color: count.warn ? color.white : color.ink, border: '2px solid ' + color.ink, borderRadius: radius.mini }}>
      <span key={count.text} className="dc-anim dc-slam dc-ease-snap" style={{ fontFamily: font.display, fontSize: 20, lineHeight: 1, letterSpacing: '.02em', ['--d' as string]: '220ms' } as React.CSSProperties}>{count.text}</span>
      <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 8.5, letterSpacing: '.06em', lineHeight: 1.1 }}>{count.label}</span>
    </div>
  )
}

/** The banner under the player strip, while a passive is active: tap it to read the villain in full. */
export function PassiveBannerBar({ b, onOpen }: { b: PassiveBanner; onOpen: () => void }) {
  const g = ground(b.corps)
  const compact = viewH() < 740
  return (
    <div key={b.pv} role="button" aria-label={`${b.title}, ${b.passive}: ${b.line}. Read him in full`} data-dc="passiveBanner" data-sfx="cardOpen" onClick={onOpen}
      className="dc-anim dc-rise dc-ease-out"
      style={{ flex: 'none', margin: '-4px -12px 0', minHeight: compact ? 40 : 44, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
        padding: '4px max(12px, env(safe-area-inset-right, 0px)) 4px max(12px, env(safe-area-inset-left, 0px))', background: g.bg, color: g.ink,
        borderTop: b.corps === 'white' ? '2.5px solid ' + color.ink : undefined, borderBottom: '2.5px solid ' + color.ink, ['--d' as string]: '240ms', ['--y' as string]: '-12px' } as React.CSSProperties}>
      <Face sv={b.sv} size={compact ? 28 : 30} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <div style={{ fontFamily: font.display, fontSize: compact ? 15 : 16, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {b.title} <span style={{ opacity: 0.75 }}>· {b.passive}</span>
        </div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.line}</div>
      </div>
      {b.dots ? <Dots dots={b.dots} /> : null}
      {b.cmd ? <span style={{ flex: 'none', display: 'flex', padding: 4, background: color.ink, borderRadius: radius.mini }}><CommanderMark size={20} /></span> : null}
      {b.count ? <CountBox count={b.count} /> : null}
    </div>
  )
}

/** A passive hitting someone: a band over the banner's place, dropping in, holding, sliding up (the Rose band's pattern). */
export function PassiveMomentBand({ m, onDone }: { m: PassiveMoment; onDone: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const e = el.current
    const reduced = !!e?.closest('[data-dc-reduced]') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (e) {
      e.animate(reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: reduced ? 150 : 240, delay: 120, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' })
      e.animate(reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'translateY(-110%)', opacity: 0 }],
        { duration: reduced ? 150 : 200, delay: 2700, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' })
    }
    const t = window.setTimeout(() => done.current(), 2950)
    return () => window.clearTimeout(t)
  }, [])
  const g = ground(m.corps)
  return (
    <div ref={el} role="status" data-dc-pvmoment="" onClick={() => done.current()}
      style={{ position: 'fixed', left: 0, right: 0, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 55px)', zIndex: 58, cursor: 'pointer',
        display: 'flex', alignItems: 'center', gap: 10, padding: '8px max(12px, env(safe-area-inset-right, 0px)) 8px max(12px, env(safe-area-inset-left, 0px))',
        background: g.bg, color: g.ink, borderTop: '2.5px solid ' + color.ink, borderBottom: '2.5px solid ' + color.ink, boxShadow: '0 5px 0 rgba(0,0,0,.35)' }}>
      <div className="dc-anim dc-flip-b dc-ease-out" style={{ flex: 'none', ['--d' as string]: '280ms', ['--t' as string]: '300ms' } as React.CSSProperties}><Face sv={m.sv} size={44} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: font.shout, fontSize: viewW() < 390 ? 19 : 22, letterSpacing: '.04em', lineHeight: 1 }}>{m.shout}</div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.25, marginTop: 3 }}>{m.line}</div>
      </div>
      {m.dots ? <Dots dots={m.dots} /> : null}
      {m.big ? <div className="dc-anim dc-slam dc-ease-snap" style={{ flex: 'none', fontFamily: font.shout, fontSize: 30, lineHeight: 1, color: color.gold, WebkitTextStroke: '1.5px ' + color.ink, textShadow: '3px 3px 0 ' + color.ink, ['--d' as string]: '260ms', ['--t' as string]: '380ms' } as React.CSSProperties}>{m.big}</div> : null}
    </div>
  )
}

/** A villain turned face up: the card that explains his passive, under the strip. A tap or 6 s closes it. */
export function PassiveIntroCard({ sv, onDone }: { sv: string; onDone: () => void }) {
  const i = passiveIntro(sv)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => { const t = window.setTimeout(() => done.current(), 6000); return () => window.clearTimeout(t) }, [])
  if (!i) return null
  const g = ground((cardOf(sv).wl?.colour ?? 'black') as WlCorps)
  return (
    <div role="status" data-dc-pvintro="" onClick={() => done.current()} className="dc-anim dc-rise dc-ease-out"
      style={{ position: 'fixed', left: 10, right: 10, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 55px)', zIndex: 58, cursor: 'pointer',
        background: color.card, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: radius.cover, boxShadow: '4px 4px 0 ' + color.ink, overflow: 'hidden',
        ['--d' as string]: '260ms', ['--y' as string]: '-20px' } as React.CSSProperties}>
      <div style={{ background: g.bg, color: g.ink, padding: '7px 12px 6px', borderBottom: '2.5px solid ' + color.ink }}>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em' }}>NEW ON TOP · WHILE HE’S ON TOP</div>
        <div style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.03em', lineHeight: 1 }}>{i.title} · {i.passive}</div>
      </div>
      <div style={{ display: 'flex', gap: 10, padding: '9px 12px 8px', alignItems: 'center' }}>
        <CardFace card={faceOf(sv, false)} variant="mini" style={{ width: 52, height: 72, flex: 'none' }} />
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13.5, lineHeight: 1.3 }}>{i.body}</div>
      </div>
      <div style={{ position: 'relative', height: 18, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '0 12px', fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.08em', color: color.muted }}>
        <span aria-hidden style={{ position: 'absolute', left: 0, top: 0, height: 3, width: '100%', background: g.bg, transformOrigin: '0 0', animation: 'pvDrain 6s linear forwards' }} />
        TAP TO CLOSE
      </div>
      <style>{'@keyframes pvDrain{from{transform:scaleX(1)}to{transform:scaleX(0)}}[data-dc-reduced] [data-dc-pvintro] span[aria-hidden]{animation:none}'}</style>
    </div>
  )
}

type Item = { kind: 'moment'; m: PassiveMoment; at: number } | { kind: 'intro'; sv: string; key: string; at: number }

/** The passive beats, one at a time, after the reveal, the shown cards and the flips, and before the news (the caller
 *  holds the news while one is up). A reload replays nothing; Nekron's introduction comes at the start of a game. */
export function PassiveMoments({ gs, me, wait, takeover, motionLeft, onUp }: {
  gs: DcState; me: string; wait: boolean; takeover: React.MutableRefObject<boolean>; motionLeft: () => number; onUp: (up: boolean) => void
}) {
  const seen = useRef(gs.logCount)
  const prev = useRef<DcState>(gs)
  const [queue, setQueue] = useState<Item[]>(() => {
    // a game just begun with Nekron on top: his card first
    const fresh = !gs.log.some(e => e.kind === 'play' || e.kind === 'buy' || e.kind === 'reveal') && gs.log.filter(e => e.kind === 'turn').length <= 1
    return fresh && gs.svFaceUp && baseId(gs.superVillains[0] ?? '') === (gs.wlPool === 'saltroad' ? 'srcSphinx' : 'wlSvNekron') ? [{ kind: 'intro', sv: gs.superVillains[0], key: 'intro:start', at: Date.now() }] : []
  })
  const [live, setLive] = useState(false)
  useEffect(() => {
    if (gs.logCount < seen.current) { seen.current = gs.logCount; prev.current = gs; return } // an undo: nothing to tell
    const since = seen.current
    const ms = passiveMoments(prev.current, gs, since, me)
    const intros = gs.log.filter(e => e.n > since && e.kind === 'reveal' && !e.by && e.card && passiveIntro(e.card) && cardOf(e.card).superVillain)
    seen.current = gs.logCount
    prev.current = gs
    if (!ms.length && !intros.length) return
    const now = Date.now()
    setQueue(q => [...q, ...intros.map(e => ({ kind: 'intro' as const, sv: e.card!, key: 'intro:' + e.n, at: now })), ...ms.map(m => ({ kind: 'moment' as const, m, at: now }))]
      .filter(x => now - x.at < 8000).slice(-4))
  }, [gs, me])
  const front = queue[0]
  // the front waits for a clear screen; once it is up it stays until done
  useEffect(() => {
    if (!front || live) return
    const t0 = Date.now()
    const id = window.setInterval(() => {
      const blocked = wait || takeover.current || !!document.querySelector('[data-dc-reveal], [data-dc-show], [data-dc-show-wait], [data-dc-news]')
      if (!blocked && (motionLeft() <= 0 || Date.now() - t0 > 1200)) { setLive(true); window.clearInterval(id) }
    }, 120)
    return () => window.clearInterval(id)
  }, [front, live, wait, takeover, motionLeft])
  useEffect(() => { onUp(live && !!front); return () => onUp(false) }, [live, front, onUp])
  if (!front || !live) return null
  const next = () => { setLive(false); setQueue(q => q.slice(1)) }
  return front.kind === 'intro'
    ? <PassiveIntroCard key={front.key} sv={front.sv} onDone={next} />
    : <PassiveMomentBand key={front.m.key} m={front.m} onDone={next} />
}
