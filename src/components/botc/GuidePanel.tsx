// The tutorial's guide panel for Clocktower (/#/tutorials/botc) and Prey (/#/tutorials/prey), Claude's design (2026-12-03).
// Clocktower: a Bone card as the game prints them (thickness edge, a brass frame line inside), the heading in Cinzel in
// ink, a candle that burns down as the lesson goes on, and a gold button as the game's own "your move" is gold.
// Prey keeps its own flavour: the lamp's raised teal plate, Bodoni, the accent line, a neuromod hexagon for each step.
import { useEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { GuidePanelProps } from '../../tutorial/types'
import { PrimaryButton, SecondaryButton } from '../../design/components'
import { C, CINZEL_T, CLOCKTOWER, T, chalkA, inkA } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'

/** A candle: the flame lit, the wax shorter the further the lesson has gone (0 to 1). */
function Candle({ burnt }: { burnt: number }) {
  const wax = 14 - Math.round(burnt * 7)
  return (
    <svg width="14" height="26" viewBox="0 0 14 26" aria-hidden style={{ flex: 'none', display: 'block', overflow: 'visible' }}>
      <ellipse cx="7" cy={22 - wax - 4} rx="6" ry="6.5" fill={CLOCKTOWER.gold} opacity=".28" />
      <path d={`M7 ${22 - wax - 9}c2.4 2.2 3 4 3 5.4a3 3 0 0 1-6 0c0-1.4.6-3.2 3-5.4z`} fill={CLOCKTOWER.gold} stroke={CLOCKTOWER.goldEdge} strokeWidth="1" />
      <rect x="3.5" y={22 - wax} width="7" height={wax} rx="1" fill={C.bone} stroke={C.boneEdge} strokeWidth="1.2" />
      <path d="M2 24.5h10" stroke={CLOCKTOWER.brassOnBone} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function Hex({ on, colour }: { on: boolean; colour: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden style={{ display: 'block' }}>
      <path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" fill={on ? colour : 'none'} stroke={colour} strokeWidth="2.6" />
    </svg>
  )
}

const KEYFRAMES = '@keyframes pg-botc-guide-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@keyframes pg-botc-flicker{0%,100%{opacity:1}50%{opacity:.82}}@media (prefers-reduced-motion:reduce){@keyframes pg-botc-guide-in{from{opacity:0}to{opacity:1}}}'

export function BotcGuidePanel({ W, safeTop, safeBottom, place, slim, k, n, title, text, hint, onNext, onBack, onExit, end, nudges }: GuidePanelProps & { W: number; safeTop: number; safeBottom: number }) {
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const el = useRef<HTMLDivElement>(null)
  const seen = useRef(nudges)
  const shadow = ct ? `0 3px 0 ${C.boneEdge}, 0 18px 44px rgba(0,0,0,.5)` : '0 3px 0 rgba(0,0,0,.35), 0 18px 44px rgba(0,0,0,.45)'
  // a tap turned away: the card shakes once (reduced motion: its edge lights)
  useEffect(() => {
    if (nudges === seen.current) return
    seen.current = nudges
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.current?.animate(reduce
      ? [{ boxShadow: `0 0 0 2px ${ct ? CLOCKTOWER.gold : lamp.accent}` }, { boxShadow: shadow }]
      : [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
    { duration: reduce ? 140 : 280, easing: 'cubic-bezier(.65,0,.35,1)' })
  }, [nudges, ct, lamp.accent, shadow])

  const compact = W < 380
  const pos: CSSProperties = place === 'top' ? { top: safeTop + 10 } : { bottom: safeBottom + 10 }
  const ink = C.ink
  const quiet = ct ? inkA(0.68) : C.smoke
  const box: CSSProperties = {
    position: 'absolute', left: 12, width: W - 24, ...pos, zIndex: 3, pointerEvents: 'auto', boxSizing: 'border-box',
    background: ct ? C.bone : lamp.raised, color: ct ? ink : C.chalk, borderRadius: ct ? 14 : 16,
    border: ct ? `1px solid ${C.boneEdge}` : `1.5px solid ${chalkA(0.22)}`, boxShadow: shadow,
    animation: 'pg-botc-guide-in 300ms cubic-bezier(.2,.8,.2,1) both',
  }
  const frame: ReactNode = ct ? <span aria-hidden style={{ position: 'absolute', inset: 4, borderRadius: 10, border: `1px solid ${CLOCKTOWER.brassOnBone}55`, pointerEvents: 'none' }} /> : null

  const exit = (
    <button type="button" className="pg-focus" onClick={onExit}
      style={{ marginLeft: 'auto', marginRight: -8, height: 44, padding: '0 8px', border: 0, background: 'transparent', ...T.label, color: quiet, cursor: 'pointer', flex: 'none' }}>Exit</button>
  )
  const count = <span style={{ ...T.small, color: quiet, flex: 'none' }}>{slim ? `${k + 1} of ${n}` : `Learn to play · ${k + 1} of ${n}`}</span>
  const mark = ct
    ? <span style={{ animation: 'pg-botc-flicker 2.4s ease-in-out infinite', display: 'flex' }}><Candle burnt={n > 1 ? k / (n - 1) : 0} /></span>
    : null
  const heading: CSSProperties = ct
    ? { ...CINZEL_T.heading, fontSize: compact ? 20 : 22, lineHeight: compact ? '24px' : '27px', color: ink }
    : { ...T.heading, fontSize: compact ? 22 : 24 }
  const body: CSSProperties = { ...(compact ? { ...T.body, fontSize: 15, lineHeight: '21px' } : T.body), margin: '6px 0 0', textWrap: 'pretty', color: ct ? ink : C.chalk } as CSSProperties

  if (slim) {
    return (
      <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} style={{ ...box, padding: '0 14px 10px' }}>
        <style>{KEYFRAMES}</style>{frame}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, position: 'relative' }}>
          {mark}{count}
          <span style={{ ...heading, fontSize: 18, lineHeight: '22px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          {exit}
        </div>
        {hint && <Hint text={hint} ct={ct} accent={lamp.accent} />}
      </div>
    )
  }
  const progress = (k + 1) / n
  return (
    <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} style={{ ...box, padding: compact ? '4px 16px 14px' : '6px 18px 16px' }}>
      <style>{KEYFRAMES}</style>{frame}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, position: 'relative' }}>{mark}{count}{exit}</div>
      {ct ? (
        <div aria-hidden style={{ height: 2, borderRadius: 1, background: inkA(0.14), overflow: 'hidden', marginTop: -2, position: 'relative' }}>
          <div style={{ width: `${progress * 100}%`, height: '100%', background: CLOCKTOWER.brassOnBone, transition: 'width 320ms cubic-bezier(.2,.8,.2,1)' }} />
        </div>
      ) : (
        <div aria-hidden style={{ display: 'flex', gap: 3, flexWrap: 'wrap', marginTop: -2 }}>
          {Array.from({ length: n }, (_, i) => <Hex key={i} on={i <= k} colour={lamp.accent} />)}
        </div>
      )}
      <div style={{ ...heading, marginTop: compact ? 10 : 12, position: 'relative' }}>{title}</div>
      <p style={{ ...body, position: 'relative' }}>{text}</p>
      {hint && <Hint text={hint} ct={ct} accent={lamp.accent} />}
      {onNext && !hint && !end && (
        <div style={{ display: 'flex', gap: 10, marginTop: 14, position: 'relative' }}>
          {onBack && <div style={{ flex: '0 0 96px' }}>{ct ? <Btn kind="plain" label="Back" onClick={onBack} /> : <SecondaryButton compact label="Back" onClick={onBack} />}</div>}
          <div style={{ flex: 1 }}>{ct ? <Btn kind="gold" label="Next" onClick={onNext} /> : <PrimaryButton compact label="Next" onClick={onNext} />}</div>
        </div>
      )}
      {end && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14, position: 'relative' }}>
          {end.onPlayOn && (ct ? <Btn kind="gold" label="Play on" onClick={end.onPlayOn} /> : <PrimaryButton compact label="Play on" onClick={end.onPlayOn} />)}
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}>{ct ? <Btn kind="plain" label="Start again" onClick={end.onRestart} /> : <SecondaryButton compact label="Start again" onClick={end.onRestart} />}</div>
            <div style={{ flex: 1 }}>{ct ? <Btn kind="plain" label="Done" onClick={end.onDone} /> : <SecondaryButton compact label="Done" onClick={end.onDone} />}</div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Clocktower's buttons on Bone: the game's gold, or a plain inked outline. */
function Btn({ kind, label, onClick }: { kind: 'gold' | 'plain'; label: string; onClick: () => void }) {
  const gold = kind === 'gold'
  return (
    <button type="button" className="pg-press pg-focus" onClick={onClick}
      style={{
        width: '100%', height: 44, borderRadius: 10, boxSizing: 'border-box', touchAction: 'manipulation', cursor: 'pointer', ...T.label, fontSize: 14,
        fontWeight: gold ? 640 : 600,
        background: gold ? CLOCKTOWER.gold : 'transparent', color: C.ink,
        border: gold ? 'none' : `1.5px solid ${inkA(0.4)}`,
        boxShadow: gold ? `inset 0 -3px 0 ${CLOCKTOWER.goldEdge}` : 'none',
      }}>{label}</button>
  )
}

/** what to do now, after a lit dot (a candle's gold on Bone, the lamp's accent on Prey) */
function Hint({ text, ct, accent }: { text: string; ct: boolean; accent: string }) {
  const dot = ct ? CLOCKTOWER.gold : accent
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, ...T.label, color: ct ? CLOCKTOWER.brassOnBone : accent, fontWeight: 620, position: 'relative' }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: dot, boxShadow: ct ? `0 0 0 1.5px ${CLOCKTOWER.goldEdge}, 0 0 8px ${dot}` : `0 0 10px ${dot}`, flex: 'none' }} />{text}
    </div>
  )
}
