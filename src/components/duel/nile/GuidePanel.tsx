// The tutorial's guide panel in the Nile Sunset look (/#/tutorials/duel): a plum glass plate with the table's gold line,
// the count and Exit, a Georgia heading, a line or two, then the amber Next (and Back), a hint for the move asked for,
// or the three ways out at the end. Claude's design (2026-12-03), from the table's plates and sheets.
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { GuidePanelProps } from '../../../tutorial/types'

const ACCENT = '#ffbe5c'
const ACCENT_INK = '#2b1230'
const INK = '#fbeed8'
const INK2 = '#d6b497'
const LINE = 'rgba(255,203,130,.3)'
const PLATE = 'rgba(42,22,54,.94)'
const SHADOW = '0 18px 50px rgba(18,6,26,.7), 0 0 24px rgba(255,170,70,.12)'
const FD = "Georgia, 'Palatino Linotype', serif"
const FB = "system-ui, -apple-system, 'Segoe UI', sans-serif"

export function DuelGuidePanel({ W, safeTop, safeBottom, place, slim, k, n, title, text, hint, onNext, onBack, onExit, end, nudges }: GuidePanelProps & { W: number; safeTop: number; safeBottom: number }) {
  const el = useRef<HTMLDivElement>(null)
  const seen = useRef(nudges)
  // a tap turned away: the plate sways once (reduced motion: its line glows)
  useEffect(() => {
    if (nudges === seen.current) return
    seen.current = nudges
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.current?.animate(reduce
      ? [{ borderColor: ACCENT }, { borderColor: LINE }]
      : [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }],
    { duration: reduce ? 160 : 300, easing: 'cubic-bezier(.65,0,.35,1)' })
  }, [nudges])
  const compact = W < 380
  const pos: CSSProperties = place === 'top' ? { top: safeTop + 10 } : { bottom: safeBottom + 10 }
  const box: CSSProperties = {
    position: 'absolute', left: 12, width: W - 24, ...pos, zIndex: 3, pointerEvents: 'auto', boxSizing: 'border-box',
    background: PLATE, border: '1px solid ' + LINE, borderRadius: 20, boxShadow: SHADOW, color: INK,
    backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
    animation: 'pg-7w-guide-in 320ms cubic-bezier(.2,.8,.2,1) both',
  }
  const exit = (
    <button type="button" data-sfx="back" onClick={onExit} style={{ marginLeft: 'auto', marginRight: -8, height: 40, padding: '0 8px', border: 0, background: 'transparent', font: `600 13px ${FB}`, letterSpacing: '.08em', color: INK2, cursor: 'pointer', flex: 'none' }}>EXIT</button>
  )
  const kicker = <span style={{ font: `700 11px ${FB}`, letterSpacing: '.14em', color: INK2, textTransform: 'uppercase' }}>{slim ? `${k + 1} of ${n}` : `Learn to play · ${k + 1} of ${n}`}</span>
  if (slim) {
    return (
      <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} style={{ ...box, padding: '2px 14px 10px' }}>
        <style>{KEYFRAMES}</style>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {kicker}
          <span style={{ font: `400 19px/1.1 ${FD}`, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          {exit}
        </div>
        {hint && <Hint text={hint} />}
      </div>
    )
  }
  const btn: CSSProperties = { height: 48, flex: '1 1 0', borderRadius: 14, font: `700 15px ${FB}`, letterSpacing: '.02em', cursor: 'pointer' }
  const primary: CSSProperties = { ...btn, border: 0, background: ACCENT, color: ACCENT_INK, boxShadow: '0 0 18px rgba(255,170,70,.35)' }
  const secondary: CSSProperties = { ...btn, border: '1px solid ' + LINE, background: 'rgba(255,200,130,.1)', color: INK }
  return (
    <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} style={{ ...box, padding: compact ? '4px 14px 14px' : '6px 18px 16px' }}>
      <style>{KEYFRAMES}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{kicker}{exit}</div>
      {/* the progress: a gold line along the plate, fading at its ends like the table's hairlines */}
      <div aria-hidden style={{ height: 2, borderRadius: 1, background: 'rgba(255,203,130,.14)', overflow: 'hidden' }}>
        <div style={{ width: `${((k + 1) / n) * 100}%`, height: '100%', background: `linear-gradient(90deg, rgba(255,190,92,.4), ${ACCENT})`, transition: 'width 320ms cubic-bezier(.2,.8,.2,1)' }} />
      </div>
      <div style={{ font: `400 ${compact ? 22 : 25}px/1.12 ${FD}`, marginTop: compact ? 9 : 11, color: INK }}>{title}</div>
      <p style={{ margin: '7px 0 0', font: `500 ${compact ? 14 : 15}px/${compact ? 20 : 22}px ${FB}`, color: INK, opacity: 0.94, textWrap: 'pretty' } as CSSProperties}>{text}</p>
      {hint && <Hint text={hint} />}
      {onNext && !hint && !end && (
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          {onBack && <button type="button" data-sfx="back" style={{ ...secondary, flex: '0 0 92px' }} onClick={onBack}>Back</button>}
          <button type="button" data-sfx="confirm" style={primary} onClick={onNext}>Next</button>
        </div>
      )}
      {end && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {end.onPlayOn && <button type="button" data-sfx="confirm" style={{ ...primary, flex: 'none' }} onClick={end.onPlayOn}>Play on</button>}
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" data-sfx="back" style={secondary} onClick={end.onRestart}>Start again</button>
            <button type="button" data-sfx="back" style={secondary} onClick={end.onDone}>Done</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** what to do now, after a lit sun-dot */
function Hint({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginTop: 10, font: `600 14px/20px ${FB}`, color: ACCENT }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: ACCENT, boxShadow: `0 0 10px ${ACCENT}`, flex: 'none' }} />{text}
    </div>
  )
}

const KEYFRAMES = '@keyframes pg-7w-guide-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){@keyframes pg-7w-guide-in{from{opacity:0}to{opacity:1}}}'
