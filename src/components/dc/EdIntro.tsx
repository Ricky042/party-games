// Emerald Dawn's opening (the user, 2026-12-09: "an intro animation now that the draft is gone", then "needs more of the
// newsstand design and theme"): an EXTRA EDITION splash in the table's own newsprint. About 3.3 s over the first turn.
// An ink masthead strip ("THE LANTERN GAZETTE · EXTRA"), the nine Corps stamped in one after another, EMERALD DAWN
// slammed on a green starburst over newsprint rays with a halftone screen, a white caption box for the standfirst, the
// seats as press photos with captions, and a red FIRST UP stamp. A tap ends it early. Reduced motion: the same page,
// still, for a moment. The tune is the War of Light opening (gameStart:wol), played by the screen.

import { useEffect, useState } from 'react'
import { HeroDisc } from './marks'
import { burstPath } from './art'
import { CORPS_HEX } from './wlLook'
import { color, font, ground, halftone, rays } from './tokens'
import { viewH } from '../../design/simulate'

const NINE = ['green', 'yellow', 'red', 'blue', 'violet', 'orange', 'indigo', 'black', 'white'] as const
const EMERALD = '#2e9e48'
export const ED_INTRO_MS = 3800

export interface EdIntroSeat { id: string; name: string }

const CSS = `
@keyframes ed-in-fade{from{opacity:0}to{opacity:1}}
@keyframes ed-in-out{to{opacity:0;transform:scale(1.03)}}
@keyframes ed-in-spin{from{transform:rotate(0)}to{transform:rotate(24deg)}}
@keyframes ed-in-drop{from{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:none}}
@keyframes ed-in-stamp{0%{opacity:0;transform:scale(2.6) rotate(var(--r,0deg))}55%{opacity:1;transform:scale(.92) rotate(var(--r,0deg))}100%{opacity:1;transform:scale(1) rotate(var(--r,0deg))}}
@keyframes ed-in-slam{0%{opacity:0;transform:scale(2.2) rotate(-9deg)}60%{opacity:1;transform:scale(.94) rotate(-3deg)}100%{opacity:1;transform:scale(1) rotate(-3deg)}}
@keyframes ed-in-burst{0%{opacity:0;transform:scale(.2) rotate(-20deg)}100%{opacity:1;transform:scale(1) rotate(0)}}
@keyframes ed-in-photo{from{opacity:0;transform:translateY(46px) rotate(var(--r,0deg)) scale(.8)}to{opacity:1;transform:rotate(var(--r,0deg))}}
@keyframes ed-in-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes ed-in-tick{from{transform:translateX(0)}to{transform:translateX(-50%)}}
[data-ed-intro][data-reduced] *{animation:none!important;opacity:1!important}
`

const TICKER = 'EMERALD DAWN · NINE CORPS ANSWER THE CALL · SUPER-VILLAINS RISE TO SUIT THE TABLE · THE CRYPT REMEMBERS · '

export function EdIntro({ seats, first, onDone }: { seats: EdIntroSeat[]; first: string; onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    const out = setTimeout(() => setLeaving(true), reduced ? 1400 : ED_INTRO_MS - 400)
    const done = setTimeout(onDone, reduced ? 1800 : ED_INTRO_MS)
    return () => { clearTimeout(out); clearTimeout(done) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const H = viewH()
  const tight = H < 740
  const word = Math.round(Math.min(78, Math.max(48, H * 0.074)))
  const photo = Math.round(Math.min(64, Math.max(40, H * 0.062)))
  const corps = tight ? 24 : H > 880 ? 34 : 28
  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()
  return (
    <div data-ed-intro="" data-reduced={reduced ? '' : undefined} role="presentation" onClick={() => { setLeaving(true); setTimeout(onDone, 200) }}
      style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', flexDirection: 'column', alignItems: 'stretch', color: color.ink, cursor: 'pointer', overflow: 'hidden', ...ground.newsprint,
        animation: leaving ? 'ed-in-out .35s ease forwards' : 'ed-in-fade .25s ease both' }}>
      <style>{CSS}</style>
      {/* the burst's rays, in newsprint tints with a halftone screen over the page */}
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: '40%', width: '160vmax', height: '160vmax', margin: '-80vmax 0 0 -80vmax', background: rays('rgba(46,158,72,.16)', 'rgba(244,205,75,.12)'), animation: 'ed-in-spin 3.3s linear both' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, ...halftone(6), opacity: 0.8 }} />

      {/* the masthead: ink strip, double rule, the date line */}
      <div style={{ position: 'relative', flex: 'none', paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', animation: 'ed-in-drop .45s ease-out both' }}>
        <div style={{ background: color.ink, color: color.card, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 12px', fontFamily: font.display, fontSize: 17, letterSpacing: '.1em' }}>
          <span>THE LANTERN GAZETTE</span><span style={{ color: color.gold }}>★ EXTRA ★</span>
        </div>
        <div style={{ height: 5, borderTop: '2px solid ' + color.ink, borderBottom: '1px solid ' + color.ink, margin: '3px 0 0' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 12px 0', fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.12em', color: color.ink }}>
          <span>{date}</span><span>PRICE · ONE WILL</span>
        </div>
      </div>

      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-around', padding: '8px 12px' }}>
        {/* the nine Corps, stamped in one after another */}
        <div style={{ display: 'flex', gap: tight ? 4 : 6, justifyContent: 'center' }}>
          {NINE.map((c, i) => (
            <span key={c} style={{ ['--r' as string]: (i % 2 ? 6 : -6) + 'deg', width: corps, height: corps, borderRadius: '50%', background: CORPS_HEX[c].hex, border: '2.5px solid ' + color.ink, boxShadow: '2px 2px 0 ' + color.ink,
              animation: `ed-in-stamp .35s ${(0.28 + 0.1 * i).toFixed(2)}s cubic-bezier(.2,.9,.3,1.2) both` }} />
          ))}
        </div>

        {/* the headline on its green starburst */}
        <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: word * 3 }}>
          <svg aria-hidden viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', width: 'min(150vw, 700px)', height: word * 3.7, animation: 'ed-in-burst .6s .9s cubic-bezier(.2,.9,.3,1.1) both' }}>
            <path d={burstPath} fill={EMERALD} stroke={color.ink} strokeWidth=".35" strokeLinejoin="round" transform="translate(0.4 0.5)" opacity=".35" />
            <path d={burstPath} fill={EMERALD} stroke={color.ink} strokeWidth=".35" strokeLinejoin="round" />
          </svg>
          <div style={{ position: 'relative', textAlign: 'center', animation: 'ed-in-slam .5s 1.05s cubic-bezier(.2,.9,.3,1.1) both' }}>
            {['EMERALD', 'DAWN'].map(w => (
              <div key={w} style={{ fontFamily: font.shout, fontSize: word, lineHeight: 0.92, letterSpacing: '.03em', color: color.gold, WebkitTextStroke: '2.5px ' + color.ink, textShadow: '4px 4px 0 ' + color.ink }}>{w}</div>
            ))}
          </div>
        </div>

        {/* the standfirst, in a caption box */}
        <div style={{ background: color.white, border: '2.5px solid ' + color.ink, boxShadow: '4px 4px 0 ' + color.ink, padding: '6px 12px', transform: 'rotate(-1.5deg)', textAlign: 'center', maxWidth: '80%',
          fontFamily: font.body, fontWeight: 800, fontSize: tight ? 12.5 : 14, letterSpacing: '.06em', lineHeight: 1.2, animation: 'ed-in-up .4s 1.5s ease both' }}>
          THE WAR AFTER: BATTERIES, WILL &amp; SUPER‑VILLAINS
        </div>

        {/* the seats as press photos with captions */}
        <div style={{ display: 'flex', gap: tight ? 8 : 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          {seats.map((s, i) => (
            <div key={s.id} style={{ ['--r' as string]: (i % 2 ? 3 : -3) + 'deg', display: 'flex', flexDirection: 'column', alignItems: 'center', background: color.white, border: '2px solid ' + color.ink, boxShadow: '3px 3px 0 ' + color.ink, padding: '4px 4px 2px', transform: 'rotate(var(--r))',
              animation: `ed-in-photo .45s ${(1.6 + 0.12 * i).toFixed(2)}s cubic-bezier(.2,.9,.3,1.1) both` }}>
              <HeroDisc spectrum={[]} size={photo} />
              <span style={{ marginTop: 2, fontFamily: font.display, fontSize: 14, letterSpacing: '.05em', maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name.toUpperCase()}</span>
            </div>
          ))}
        </div>

        {/* the red stamp */}
        <div style={{ ['--r' as string]: '-5deg', fontFamily: font.shout, fontSize: tight ? 22 : 26, letterSpacing: '.06em', color: color.alarm, border: '3px solid ' + color.alarm, borderRadius: 6, padding: '2px 12px 0', background: 'rgba(246,238,219,.6)', transform: 'rotate(var(--r))',
          animation: 'ed-in-stamp .35s 2.4s cubic-bezier(.2,.9,.3,1.2) both' }}>FIRST UP · {first.toUpperCase()}</div>
      </div>

      {/* the ticker along the foot */}
      <div style={{ position: 'relative', flex: 'none', background: color.ink, color: color.card, overflow: 'hidden', whiteSpace: 'nowrap', padding: '5px 0', paddingBottom: 'calc(5px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))' }}>
        <div style={{ display: 'inline-block', fontFamily: font.display, fontSize: 14, letterSpacing: '.1em', animation: 'ed-in-tick 9s linear infinite' }}>{TICKER + TICKER + TICKER + TICKER}</div>
      </div>
    </div>
  )
}
