// The tutorial's guide panel for Harmonies (/#/tutorials/harmonies), in the app's own design system as the game is: a
// raised plate in the game's lamp, a Bodoni heading, the body in the sans, the accent's progress line, PrimaryButton
// Next and SecondaryButton Back. Claude's design (2026-12-03).
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { GuidePanelProps } from '../../tutorial/types'
import { PrimaryButton, SecondaryButton } from '../../design/components'
import { C, T, chalkA } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'

export function HarmoniesGuidePanel({ W, safeTop, safeBottom, place, slim, k, n, title, text, hint, onNext, onBack, onExit, end, nudges }: GuidePanelProps & { W: number; safeTop: number; safeBottom: number }) {
  const { lamp } = useGameTheme()
  const el = useRef<HTMLDivElement>(null)
  const seen = useRef(nudges)
  // a tap turned away: the plate shakes once (reduced motion: its edge lights)
  useEffect(() => {
    if (nudges === seen.current) return
    seen.current = nudges
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.current?.animate(reduce
      ? [{ boxShadow: `0 0 0 2px ${lamp.accent}` }, { boxShadow: SHADOW }]
      : [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
    { duration: reduce ? 140 : 280, easing: 'cubic-bezier(.65,0,.35,1)' })
  }, [nudges, lamp.accent])
  const compact = W < 380
  const pos: CSSProperties = place === 'top' ? { top: safeTop + 10 } : { bottom: safeBottom + 10 }
  const box: CSSProperties = {
    position: 'absolute', left: 12, width: W - 24, ...pos, zIndex: 3, pointerEvents: 'auto', boxSizing: 'border-box',
    background: lamp.raised, border: `1.5px solid ${chalkA(0.22)}`, borderRadius: 16, boxShadow: SHADOW, color: C.chalk,
    animation: 'pg-hm-guide-in 300ms cubic-bezier(.2,.8,.2,1) both',
  }
  const exit = (
    <button type="button" className="pg-focus" onClick={onExit} style={{ marginLeft: 'auto', marginRight: -8, height: 44, padding: '0 8px', border: 0, background: 'transparent', ...T.label, color: C.smoke, cursor: 'pointer', flex: 'none' }}>Exit</button>
  )
  const count = <span style={{ ...T.small, color: C.smoke, flex: 'none' }}>{slim ? `${k + 1} of ${n}` : `Learn to play · ${k + 1} of ${n}`}</span>
  if (slim) {
    return (
      <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} style={{ ...box, padding: '0 14px 10px' }}>
        <style>{KEYFRAMES}</style>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {count}
          <span style={{ ...T.heading, fontSize: 20, lineHeight: '24px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          {exit}
        </div>
        {hint && <Hint text={hint} colour={lamp.accent} />}
      </div>
    )
  }
  return (
    <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} style={{ ...box, padding: compact ? '2px 14px 14px' : '4px 16px 16px' }}>
      <style>{KEYFRAMES}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{count}{exit}</div>
      <div aria-hidden style={{ height: 3, borderRadius: 2, background: chalkA(0.12), overflow: 'hidden', marginTop: -2 }}>
        <div style={{ width: `${((k + 1) / n) * 100}%`, height: '100%', background: lamp.accent, transition: 'width 320ms cubic-bezier(.2,.8,.2,1)' }} />
      </div>
      <div style={{ ...T.heading, fontSize: compact ? 22 : 24, marginTop: compact ? 10 : 12 }}>{title}</div>
      <p style={{ ...(compact ? { ...T.body, fontSize: 15, lineHeight: '21px' } : T.body), margin: '6px 0 0', textWrap: 'pretty' } as CSSProperties}>{text}</p>
      {hint && <Hint text={hint} colour={lamp.accent} />}
      {onNext && !hint && !end && (
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          {onBack && <div style={{ flex: '0 0 96px' }}><SecondaryButton compact label="Back" onClick={onBack} /></div>}
          <div style={{ flex: 1 }}><PrimaryButton compact label="Next" onClick={onNext} /></div>
        </div>
      )}
      {end && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {end.onPlayOn && <PrimaryButton compact label="Play on" onClick={end.onPlayOn} />}
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}><SecondaryButton compact label="Start again" onClick={end.onRestart} /></div>
            <div style={{ flex: 1 }}><SecondaryButton compact label="Done" onClick={end.onDone} /></div>
          </div>
        </div>
      )}
    </div>
  )
}

const SHADOW = '0 3px 0 rgba(0,0,0,.35), 0 18px 44px rgba(0,0,0,.45)'

/** what to do now, after a lit dot */
function Hint({ text, colour }: { text: string; colour: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, ...T.label, color: colour }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: colour, boxShadow: `0 0 10px ${colour}`, flex: 'none' }} />{text}
    </div>
  )
}

const KEYFRAMES = '@keyframes pg-hm-guide-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){@keyframes pg-hm-guide-in{from{opacity:0}to{opacity:1}}}'
