// The tutorial's guide panel in the Newsstand look (/#/tutorials/dc): a paper card with an ink edge and a hard shadow,
// Bangers for the count and the heading, a gold Next; in Justice League Dark's night edition the card goes dark with a
// mystic edge. Not drawn by design: built without a round at the user's ask (2026-11-05), as Middle-earth's was.
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { color, font, night as nightTone } from './tokens'
import { dcAuto, dcCue } from './sound'

/** `onPlayOn`: left out once the game is over */
export interface DcGuideEnd { onPlayOn?: () => void; onRestart: () => void; onDone: () => void }

export function DcGuidePanel({ W, safeTop, safeBottom, night, place, slim, k, n, title, text, hint, onNext, onBack, onExit, end, nudges }: {
  W: number; safeTop: number; safeBottom: number
  /** Justice League Dark's night edition */
  night: boolean
  place: 'top' | 'bottom'
  /** over a takeover or a choice: one line and the hint */
  slim?: boolean
  k: number; n: number
  title: string; text: string
  hint?: string
  onNext?: () => void
  onBack?: (() => void) | null
  onExit: () => void
  end?: DcGuideEnd
  nudges: number
}) {
  const el = useRef<HTMLDivElement>(null)
  const seen = useRef(nudges)
  useEffect(() => { dcAuto('page', 'guide:' + title + ':' + k) }, [title, k])
  useEffect(() => {
    if (nudges === seen.current) return
    seen.current = nudges
    dcCue('error')
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.current?.animate(reduce
      ? [{ opacity: 0.6 }, { opacity: 1 }]
      : [{ transform: 'rotate(0)' }, { transform: 'rotate(-1.2deg)' }, { transform: 'rotate(1deg)' }, { transform: 'rotate(-.5deg)' }, { transform: 'rotate(0)' }],
    { duration: reduce ? 120 : 280, easing: 'cubic-bezier(.65,0,.35,1)' })
  }, [nudges])
  const ground = night ? nightTone.band : color.card
  const ink = night ? color.card : color.ink
  const edge = night ? nightTone.mystic : color.ink
  const accent = night ? nightTone.mystic : color.stamp
  const pos: CSSProperties = place === 'top' ? { top: safeTop + 10 } : { bottom: safeBottom + 10 }
  const card: CSSProperties = {
    position: 'absolute', left: 12, width: W - 24, ...pos, zIndex: 3, pointerEvents: 'auto', boxSizing: 'border-box',
    background: ground, color: ink, border: '2.5px solid ' + edge, borderRadius: 6, boxShadow: '4px 4px 0 #000',
    animation: 'dc-guide-in 260ms cubic-bezier(.2,.8,.2,1) both',
  }
  const count = <span style={{ fontFamily: font.display, fontSize: 15, letterSpacing: '.06em', color: night ? nightTone.mystic : color.muted, flex: 'none' }}>{slim ? `${k + 1} OF ${n}` : `LEARN TO PLAY · ${k + 1} OF ${n}`}</span>
  const exit = <button data-sfx="back" onClick={onExit} style={{ marginLeft: 'auto', marginRight: -8, height: 44, padding: '0 8px', border: 0, background: 'none', color: ink, fontFamily: font.display, fontSize: 18, letterSpacing: '.05em', cursor: 'pointer', flex: 'none' }}>EXIT</button>
  const hintEl = hint ? (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: slim ? 2 : 10, fontFamily: font.body, fontWeight: 700, fontSize: 15, lineHeight: '20px', color: accent }}>
      <span aria-hidden style={{ width: 9, height: 9, borderRadius: '50%', background: accent, flex: 'none' }} />{hint}
    </div>
  ) : null
  const btn = (primary: boolean): CSSProperties => ({
    height: 48, flex: primary ? '1 1 0' : '0 0 96px', minWidth: 0, borderRadius: 4, cursor: 'pointer', whiteSpace: 'nowrap',
    fontFamily: font.display, fontSize: 21, letterSpacing: '.05em',
    ...(primary ? { background: color.gold, color: color.ink, border: '2.5px solid ' + color.ink, boxShadow: '2px 2px 0 #000' } : { background: 'transparent', color: ink, border: '2.5px solid ' + edge }),
  })
  const label = `Learn to play, step ${k + 1} of ${n}: ${title}`
  if (slim) {
    return (
      <div key={k} ref={el} role="dialog" aria-label={label} style={{ ...card, padding: '0 12px 8px' }}>
        <style>{KEYFRAMES}</style>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {count}
          <span style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title.toUpperCase()}</span>
          {exit}
        </div>
        {hintEl}
      </div>
    )
  }
  return (
    <div key={k} ref={el} role="dialog" aria-label={label} style={{ ...card, padding: '2px 14px 14px' }}>
      <style>{KEYFRAMES}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{count}{exit}</div>
      <div aria-hidden style={{ height: 4, background: night ? 'rgba(246,238,219,.15)' : 'rgba(43,33,25,.15)', marginTop: -4 }}>
        <div style={{ width: `${((k + 1) / n) * 100}%`, height: '100%', background: night ? nightTone.mystic : color.alarm, transition: 'width 320ms cubic-bezier(.2,.8,.2,1)' }} />
      </div>
      <div style={{ fontFamily: font.display, fontSize: 30, lineHeight: 1, letterSpacing: '.03em', marginTop: 10 }}>{title.toUpperCase()}</div>
      {text ? <p style={{ margin: '6px 0 0', fontFamily: font.body, fontWeight: 600, fontSize: 16, lineHeight: '22px', textWrap: 'pretty' } as CSSProperties}>{text}</p> : null}
      {hintEl}
      {onNext && !hint && !end && (
        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
          {onBack && <button data-sfx="back" style={btn(false)} onClick={onBack}>BACK</button>}
          <button data-sfx="page" style={btn(true)} onClick={onNext}>NEXT</button>
        </div>
      )}
      {end && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {end.onPlayOn && <button data-sfx="playAgain" style={{ ...btn(true), flex: 'none' }} onClick={end.onPlayOn}>PLAY ON</button>}
          <div style={{ display: 'flex', gap: 10 }}>
            <button data-sfx="playAgain" style={{ ...btn(false), flex: '1 1 0' }} onClick={end.onRestart}>START AGAIN</button>
            <button data-sfx="ok" style={{ ...btn(false), flex: '1 1 0' }} onClick={end.onDone}>DONE</button>
          </div>
        </div>
      )}
    </div>
  )
}

const KEYFRAMES = '@keyframes dc-guide-in{from{transform:translateY(8px);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion: reduce){[role=dialog][aria-label^="Learn to play"]{animation-duration:120ms!important}}'
