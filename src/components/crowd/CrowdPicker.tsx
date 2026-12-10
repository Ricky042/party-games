// The watcher's emote picker (decision 639): a small button, and a tray from the bottom with the eight emotes. A tap sends
// one and the tray closes; the button then counts the 3 s cooldown. Only watchers draw this. `inline`: the little chip that
// sits in DC's watcher strip; otherwise a round button at the right edge of the generic watch screens.
import { useEffect, useRef, useState } from 'react'
import { CROWD_COOLDOWN_MS, CROWD_EMOTES, sendCrowd } from '../../hooks/talkStore'
import type { CrowdEmote } from '../../hooks/talkStore'
import { ensureSignedIn } from '../../firebase'
import { haptic } from '../../audio/haptics'
import { useGameTheme } from '../../design/theme'
import { C, chalkA } from '../../design/tokens'
import { color, font } from '../dc/tokens'
import { CROWD_ART } from './crowdArt'
import { stickerSvg } from './crowdSticker'

const BOT = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
const INK = '#2b2119'

/** Counts down from `until` (a time in ms), 0 when it has passed. */
function useCoolLeft(until: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (until <= Date.now()) return
    setNow(Date.now())
    const t = window.setInterval(() => { setNow(Date.now()); if (Date.now() >= until) window.clearInterval(t) }, 100)
    return () => window.clearInterval(t)
  }, [until])
  return Math.max(0, until - now)
}

export function CrowdPicker({ room, dc = false, inline = false, send }: { room: string; dc?: boolean; inline?: boolean
  /** the lab's and tests' stand-in for the write */
  send?: (e: CrowdEmote) => Promise<void> | void }) {
  const [open, setOpen] = useState(false)
  const [until, setUntil] = useState(0)
  const [failed, setFailed] = useState(false)
  const left = useCoolLeft(until)
  const cool = left > 0
  const busy = useRef(false)
  const { lamp } = useGameTheme()
  const secs = Math.ceil(left / 1000)

  const go = async (e: CrowdEmote) => {
    if (cool || busy.current) return
    busy.current = true
    setFailed(false)
    try {
      if (send) await send(e)
      else {
        const uid = await ensureSignedIn()
        if (!uid) throw new Error('not signed in')
        await sendCrowd(room, uid, e)
      }
      setUntil(Date.now() + CROWD_COOLDOWN_MS)
      setOpen(false)
      haptic('tap')
    } catch { setFailed(true) } finally { busy.current = false }
  }

  const label = cool ? `React, ${secs} seconds` : 'React to the game'
  const glyph = stickerSvg('pow', 'cpt')
  const trigger = inline
    ? (
      <button type="button" className="pg-focus" aria-label={label} aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ flex: 'none', minWidth: 40, height: 40, padding: 0, borderRadius: 20, boxSizing: 'border-box', cursor: 'pointer', border: '1.5px solid rgba(238,224,196,.35)', background: 'transparent', color: color.newsprint,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 15, opacity: cool ? 0.6 : 1, touchAction: 'manipulation' }}>
        {cool ? secs : <svg width="22" height="22" viewBox="0 0 64 64" aria-hidden style={{ overflow: 'visible' }} dangerouslySetInnerHTML={{ __html: glyph }} />}
      </button>
    ) : (
      <button type="button" className="pg-focus" aria-label={label} aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ position: 'fixed', zIndex: 40, right: 8, bottom: `calc(${BOT} + 112px)`, width: 44, height: 44, borderRadius: 22, boxSizing: 'border-box', cursor: 'pointer', border: `1px solid ${chalkA(0.28)}`, background: lamp.raised, color: C.chalk,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 16, boxShadow: '0 3px 6px rgba(10,8,6,.4)', opacity: cool ? 0.6 : 1, touchAction: 'manipulation' }}>
        {cool ? secs : <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden style={{ overflow: 'visible' }} dangerouslySetInnerHTML={{ __html: glyph }} />}
      </button>
    )
  const dark = !dc
  return (
    <>
      {trigger}
      {open && (
        <>
          <div aria-hidden onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 64, background: 'transparent' }} />
          <div role="dialog" aria-label="React" style={{ position: 'fixed', zIndex: 65, left: 8, right: 8, bottom: `calc(${BOT} + 8px)`, maxWidth: 420, margin: '0 auto', boxSizing: 'border-box', padding: '10px 10px 12px',
            background: dark ? lamp.raised : color.card, color: dark ? C.chalk : INK, borderRadius: dark ? 18 : 14, border: dark ? `1px solid ${chalkA(0.28)}` : `2.5px solid ${INK}`, boxShadow: dark ? '0 8px 24px rgba(10,8,6,.5)' : `4px 4px 0 ${INK}` }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: '0 4px 8px' }}>
              <span style={dc ? { fontFamily: font.display, fontSize: 20, letterSpacing: '.05em' } : { fontSize: 14, fontWeight: 700 }}>{dc ? 'REACT' : 'React'}</span>
              <span role="status" style={{ fontSize: 12, fontWeight: 600, opacity: 0.8, fontFamily: font.body }}>{failed ? 'Couldn’t send. Try again.' : 'Everyone at the table sees it.'}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {CROWD_EMOTES.map(e => {
                const a = CROWD_ART[e]
                return (
                  <button key={e} type="button" className="pg-focus" aria-label={a.label} disabled={cool} onClick={() => { void go(e) }}
                    style={{ minHeight: 74, minWidth: 0, padding: '6px 2px 5px', boxSizing: 'border-box', borderRadius: dc ? 10 : 12, cursor: cool ? 'default' : 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 2,
                      background: dc ? '#fffaf0' : lamp.table, color: dc ? INK : C.chalk, border: dc ? `2.5px solid ${INK}` : `1px solid ${chalkA(0.22)}`, boxShadow: dc ? `2px 2px 0 ${INK}` : 'none', opacity: cool ? 0.4 : 1, touchAction: 'manipulation' }}>
                    <svg width="40" height="40" viewBox="0 0 64 64" aria-hidden style={{ overflow: 'visible' }} dangerouslySetInnerHTML={{ __html: stickerSvg(e, 'cp' + e) }} />
                    <span style={dc ? { fontFamily: font.display, fontSize: 13, letterSpacing: '.04em', lineHeight: 1 } : { fontSize: 10.5, fontWeight: 700, lineHeight: 1 }}>{a.word}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
    </>
  )
}
