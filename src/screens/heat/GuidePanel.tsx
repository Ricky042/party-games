// The tutorial's guide panel for Heat (/#/tutorials/heat), in the game's own Autumn Touge look: a lacquer plate with a brass
// line and corner studs in the track's colours, a Cinzel heading in brass, a lit progress rail, and the brass Next with its
// chevrons. A tap turned away makes it shake once. Claude's design (2026-12-03).
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { GuidePanelProps } from '../../tutorial/types'
import type { HeatState } from '../../types/heat'
import { BRASS_LIT, CREAM, FD, FL, FU, THEMES, ThemeCtx, eyebrowOf, lacquerOf, useT } from './u/theme'
import { Brassline, Btn, Chevrons, Stud } from './u/kit'
import './u/u.css'

const SHADOW = '0 -2px 0 rgba(232,190,100,.75), 0 18px 40px rgba(3,10,26,.6)'

export function HeatGuidePanel({ st, ...p }: GuidePanelProps & { W: number; safeTop: number; safeBottom: number; st: HeatState }) {
  return <ThemeCtx.Provider value={THEMES[st.settings.track]}><Plate {...p} /></ThemeCtx.Provider>
}

function Plate({ W, safeTop, safeBottom, place, slim, k, n, title, text, hint, onNext, onBack, onExit, end, nudges }: GuidePanelProps & { W: number; safeTop: number; safeBottom: number }) {
  const t = useT()
  const el = useRef<HTMLDivElement>(null)
  const seen = useRef(nudges)
  // a tap turned away: the plate shakes once (reduced motion: its edge lights)
  useEffect(() => {
    if (nudges === seen.current) return
    seen.current = nudges
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.current?.animate(reduce
      ? [{ boxShadow: `0 0 0 2px ${BRASS_LIT}` }, { boxShadow: SHADOW }]
      : [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
    { duration: reduce ? 140 : 280, easing: 'cubic-bezier(.65,0,.35,1)' })
  }, [nudges])
  const compact = W < 380
  const pos: CSSProperties = place === 'top' ? { top: safeTop + 10 } : { bottom: safeBottom + 10 }
  const box: CSSProperties = {
    ...lacquerOf(t), position: 'absolute', left: 12, width: W - 24, ...pos, zIndex: 3, pointerEvents: 'auto', boxSizing: 'border-box', boxShadow: `0 4px 0 ${t.lacqDeep}, ${SHADOW}`,
    borderRadius: 20, animation: 'pg-heat-guide-in 300ms cubic-bezier(.2,.8,.2,1) both',
  }
  const exit = (
    <button type="button" className="pg-focus" onClick={onExit} style={{ marginLeft: 'auto', marginRight: -8, height: 44, padding: '0 8px', border: 0, background: 'transparent', ...eyebrowOf(t, 11), color: BRASS_LIT, cursor: 'pointer', flex: 'none' }}>Exit</button>
  )
  const count = <span style={{ ...eyebrowOf(t, 10.5), flex: 'none' }}>{slim ? `${k + 1} of ${n}` : `Learn to play · ${k + 1} of ${n}`}</span>
  const label = `Learn to play, step ${k + 1} of ${n}: ${title}`
  if (slim) {
    return (
      <div key={k} ref={el} role="dialog" aria-label={label} style={{ ...box, padding: '0 16px 10px' }}>
        <style>{KEYFRAMES}</style>
        <Brassline inset={4} radius={16} />
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>
          {count}
          <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 16, letterSpacing: 0.8, textTransform: 'uppercase', color: BRASS_LIT, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: '44px' }}>{title}</span>
          {exit}
        </div>
        {hint && <Hint text={hint} />}
      </div>
    )
  }
  return (
    <div key={k} ref={el} role="dialog" aria-label={label} style={{ ...box, padding: compact ? '2px 18px 16px' : '4px 20px 18px' }}>
      <style>{KEYFRAMES}</style>
      <Brassline inset={4} radius={16} />
      <Stud style={{ left: 8, top: 8, transform: 'scale(.7)' }} /><Stud style={{ right: 8, top: 8, transform: 'scale(.7)' }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>{count}{exit}</div>
      <div aria-hidden style={{ position: 'relative', height: 4, borderRadius: 3, background: 'rgba(0,0,0,.45)', boxShadow: 'inset 0 1px 2px rgba(0,0,0,.6)', overflow: 'hidden', marginTop: -2 }}>
        <div style={{ width: `${((k + 1) / n) * 100}%`, height: '100%', borderRadius: 3, background: `linear-gradient(90deg, #D4A94E, ${BRASS_LIT})`, boxShadow: `0 0 8px rgba(${t.glowRGB},.8)`, transition: 'width 320ms cubic-bezier(.2,.8,.2,1)' }} />
      </div>
      <div style={{ position: 'relative', fontFamily: FD, fontWeight: 800, fontSize: compact ? 21 : 23, lineHeight: 1.1, letterSpacing: 1, textTransform: 'uppercase', color: BRASS_LIT, textShadow: '0 2px 0 rgba(0,0,0,.45)', marginTop: compact ? 10 : 12 }}>{title}</div>
      <p style={{ position: 'relative', fontFamily: FU, fontWeight: 600, fontSize: compact ? 14.5 : 15.5, lineHeight: compact ? '20px' : '22px', color: CREAM, margin: '6px 0 0', textWrap: 'pretty' } as CSSProperties}>{text}</p>
      {hint && <Hint text={hint} />}
      {onNext && !hint && !end && (
        <div style={{ position: 'relative', display: 'flex', gap: 10, marginTop: 14 }}>
          {onBack && <div style={{ flex: '0 0 96px' }}><Btn tone="lacquer" onClick={onBack} style={{ width: '100%' }}>Back</Btn></div>}
          <div style={{ flex: 1 }}><Btn big onClick={onNext} style={{ width: '100%', minHeight: 48 }}>Next <Chevrons size={18} color="#3A1A02" /></Btn></div>
        </div>
      )}
      {end && (
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {end.onPlayOn && <Btn big onClick={end.onPlayOn} style={{ width: '100%', minHeight: 48 }}>Play on <Chevrons size={18} color="#3A1A02" /></Btn>}
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}><Btn tone="slate" onClick={end.onRestart} style={{ width: '100%' }}>Start again</Btn></div>
            <div style={{ flex: 1 }}><Btn tone="lacquer" onClick={end.onDone} style={{ width: '100%' }}>Done</Btn></div>
          </div>
        </div>
      )}
    </div>
  )
}

/** what to do now, after a lit lamp */
function Hint({ text }: { text: string }) {
  const t = useT()
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontFamily: FL, fontWeight: 800, fontSize: 15, letterSpacing: 1, textTransform: 'uppercase', color: BRASS_LIT }}>
      <span aria-hidden style={{ width: 9, height: 9, borderRadius: 5, background: BRASS_LIT, boxShadow: `0 0 10px 2px rgba(${t.glowRGB},.9)`, flex: 'none' }} />{text}
    </div>
  )
}

const KEYFRAMES = '@keyframes pg-heat-guide-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){@keyframes pg-heat-guide-in{from{opacity:0}to{opacity:1}}}'
