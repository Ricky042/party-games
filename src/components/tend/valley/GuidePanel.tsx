// The tutorial's guide panel for Tend (/#/tutorials/tend), in the Valley Road look: a cream plate with an ink border and
// a hard ink drop, Bricolage for the heading, painted buttons like the phases' own, a gold progress line.
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { GuidePanelProps } from '../../../tutorial/types'
import { VR, VR_FONT } from './palette'
import { bigBtn } from './phases/PhaseFrame'

const SHADOW = `0 4px 0 ${VR.ink}, 0 18px 40px rgba(35,32,47,.35)`
const KEYFRAMES = '@keyframes pg-tend-guide-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){@keyframes pg-tend-guide-in{from{opacity:0}to{opacity:1}}}'
const small = (kind: 'ink' | 'go' | 'gold' | 'cream'): CSSProperties => ({ ...bigBtn(kind), height: 46, fontSize: 16, borderRadius: 12 })

export function TendGuidePanel({ W, safeTop, safeBottom, place, slim, k, n, title, text, hint, onNext, onBack, onExit, end, nudges }: GuidePanelProps & { W: number; safeTop: number; safeBottom: number }) {
  const el = useRef<HTMLDivElement>(null)
  const seen = useRef(nudges)
  useEffect(() => {
    if (nudges === seen.current) return
    seen.current = nudges
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.current?.animate(reduce
      ? [{ boxShadow: `0 0 0 3px ${VR.gold}` }, { boxShadow: SHADOW }]
      : [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
    { duration: reduce ? 140 : 280, easing: 'cubic-bezier(.65,0,.35,1)' })
  }, [nudges])
  const compact = W < 380
  const pos: CSSProperties = place === 'top' ? { top: safeTop + 10 } : { bottom: safeBottom + 10 }
  const box: CSSProperties = {
    position: 'absolute', left: 12, width: W - 24, ...pos, zIndex: 3, pointerEvents: 'auto', boxSizing: 'border-box',
    background: VR.cream, border: `1.5px solid ${VR.ink}`, borderRadius: 18, boxShadow: SHADOW, color: VR.ink, fontFamily: VR_FONT.ui,
    animation: 'pg-tend-guide-in 300ms cubic-bezier(.2,.8,.2,1) both',
  }
  const count = <span style={{ fontWeight: 700, fontSize: 13, color: 'rgba(35,32,47,.62)', flex: 'none' }}>{slim ? `${k + 1} of ${n}` : `Learn to play · ${k + 1} of ${n}`}</span>
  const exit = <button type="button" onClick={onExit} style={{ marginLeft: 'auto', marginRight: -8, height: 44, padding: '0 10px', border: 0, background: 'transparent', fontFamily: VR_FONT.ui, fontWeight: 800, fontSize: 14, color: VR.ink, cursor: 'pointer', flex: 'none' }}>Exit</button>
  const head: CSSProperties = { fontFamily: VR_FONT.display, fontWeight: 800, color: VR.ink }
  if (slim) {
    return (
      <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} style={{ ...box, padding: '0 14px 10px' }}>
        <style>{KEYFRAMES}</style>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {count}
          <span style={{ ...head, fontSize: 19, lineHeight: '24px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          {exit}
        </div>
        {hint && <Hint text={hint} />}
      </div>
    )
  }
  return (
    <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} style={{ ...box, padding: compact ? '2px 14px 14px' : '4px 16px 16px' }}>
      <style>{KEYFRAMES}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{count}{exit}</div>
      <div aria-hidden style={{ height: 5, borderRadius: 3, background: VR.sand, overflow: 'hidden', marginTop: -2, border: `1px solid ${VR.ink}` }}>
        <div style={{ width: `${((k + 1) / n) * 100}%`, height: '100%', background: VR.gold, transition: 'width 320ms cubic-bezier(.2,.8,.2,1)' }} />
      </div>
      <div style={{ ...head, fontSize: compact ? 21 : 23, marginTop: compact ? 10 : 12 }}>{title}</div>
      <p style={{ margin: '6px 0 0', fontSize: compact ? 14.5 : 15.5, lineHeight: compact ? '20px' : '22px', textWrap: 'pretty' } as CSSProperties}>{text}</p>
      {hint && <Hint text={hint} />}
      {onNext && !hint && !end && (
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          {onBack && <button type="button" onClick={onBack} style={{ ...small('cream'), flex: '0 0 96px', width: 'auto' }}>Back</button>}
          <button type="button" onClick={onNext} style={{ ...small('gold'), flex: 1 }}>Next</button>
        </div>
      )}
      {end && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {end.onPlayOn && <button type="button" onClick={end.onPlayOn} style={small('gold')}>Play on</button>}
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" onClick={end.onRestart} style={{ ...small('cream'), flex: 1 }}>Start again</button>
            <button type="button" onClick={end.onDone} style={{ ...small('ink'), flex: 1 }}>Done</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** what to do now, after a gold dot */
function Hint({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontWeight: 800, fontSize: 14, color: VR.ink }}>
      <span aria-hidden style={{ width: 10, height: 10, borderRadius: 5, background: VR.gold, border: `1.5px solid ${VR.ink}`, flex: 'none' }} />{text}
    </div>
  )
}
