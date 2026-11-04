// The tutorial's guide panel in Middle-earth's round 2 look (/#/tutorials/lotr): the popup's dark card with a cream
// edge, the count and Exit, a Caslon heading, a line or two, then Next (and Back), a hint for the move asked for, or
// the three ways out at the end. Not drawn by design: the user asked for it built without a round (2026-11-05).
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { Frame } from './frame'
import { AMB, BG, INK, MUT } from './Card'

/** `onPlayOn`: left out once the game is over */
export interface GuideEnd { onPlayOn?: () => void; onRestart: () => void; onDone: () => void }

export function GuidePanel({ F, place, k, n, title, text, hint, onNext, onBack, onExit, end, nudges, slim }: {
  F: Frame
  place: 'top' | 'bottom'
  /** over a choice sheet, which fills the screen: one line and the hint, clear of the sheet's map */
  slim?: boolean
  k: number; n: number
  title: string; text: string
  /** a move is asked for: this, in place of Next */
  hint?: string
  onNext?: () => void
  onBack?: (() => void) | null
  onExit: () => void
  end?: GuideEnd
  nudges: number
}) {
  const el = useRef<HTMLDivElement>(null)
  const seen = useRef(nudges)
  // a tap turned away: the panel shakes once (reduced motion: the edge flashes)
  useEffect(() => {
    if (nudges === seen.current) return
    seen.current = nudges
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.current?.animate(reduce
      ? [{ boxShadow: `0 0 0 1.5px ${AMB}, 0 20px 60px rgba(0,0,0,.6)` }, { boxShadow: EDGE }]
      : [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
    { duration: reduce ? 120 : 280, easing: 'cubic-bezier(.65,0,.35,1)' })
  }, [nudges])
  const gap = 12
  const pos: CSSProperties = place === 'top' ? { top: F.st + gap } : { bottom: F.sb + gap }
  const btn: CSSProperties = { height: 44, flex: '1 1 0', font: "700 15px/1 'Work Sans'", borderRadius: 6 }
  const exit = <button onClick={onExit} style={{ marginLeft: 'auto', marginRight: -10, height: 44, padding: '0 10px', font: "600 14px/1 'Work Sans'", color: MUT, flex: 'none' }}>Exit</button>
  if (slim) {
    return (
      <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} className="abs" style={{
        left: 16, width: F.W - 32, ...pos, zIndex: 3, pointerEvents: 'auto', background: BG, borderRadius: 14, boxShadow: EDGE,
        padding: '0 14px 10px', animation: 'lotr-rise8 300ms cubic-bezier(.2,.8,.2,1) both',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="fl" style={{ flex: 'none' }}>{k + 1} of {n}</span>
          <span className="disp" style={{ fontSize: 20, lineHeight: 1.1, color: INK, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          {exit}
        </div>
        {hint && <Hint text={hint} />}
      </div>
    )
  }
  return (
    <div key={k} ref={el} role="dialog" aria-label={`Learn to play, step ${k + 1} of ${n}: ${title}`} className="abs" style={{
      left: 16, width: F.W - 32, ...pos, zIndex: 3, pointerEvents: 'auto', background: BG, borderRadius: 14, boxShadow: EDGE,
      padding: F.c ? '12px 14px 14px' : '14px 16px 16px', animation: 'lotr-rise8 300ms cubic-bezier(.2,.8,.2,1) both',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: -6 }}>
        <span className="fl">Learn to play · {k + 1} of {n}</span>
        {exit}
      </div>
      <div aria-hidden style={{ height: 3, borderRadius: 2, background: 'rgba(243,238,228,.12)', marginTop: -4, overflow: 'hidden' }}>
        <div style={{ width: `${((k + 1) / n) * 100}%`, height: '100%', background: AMB, transition: 'width 320ms cubic-bezier(.2,.8,.2,1)' }} />
      </div>
      <div className="disp" style={{ fontSize: F.c ? 22 : F.big ? 27 : 25, lineHeight: 1.1, marginTop: F.c ? 10 : 12, color: INK }}>{title}</div>
      <p style={{ margin: '8px 0 0', font: F.c ? "500 14px/20px 'Work Sans'" : "500 15px/22px 'Work Sans'", color: INK, textWrap: 'pretty' } as CSSProperties}>{text}</p>
      {hint && <Hint text={hint} />}
      {onNext && !hint && !end && (
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          {onBack && <button className="bt s" style={{ ...btn, flex: '0 0 96px' }} onClick={onBack}>Back</button>}
          <button className="bt p" style={btn} onClick={onNext}>Next</button>
        </div>
      )}
      {end && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {end.onPlayOn && <button className="bt p" style={{ ...btn, flex: 'none' }} onClick={end.onPlayOn}>Play on</button>}
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="bt s" style={btn} onClick={end.onRestart}>Start again</button>
            <button className="bt s" style={btn} onClick={end.onDone}>Done</button>
          </div>
        </div>
      )}
    </div>
  )
}

const EDGE = '0 0 0 1.5px rgba(243,238,228,.38), 0 20px 60px rgba(0,0,0,.6)'

/** what to do now, after an amber dot */
function Hint({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, font: "600 14px/20px 'Work Sans'", color: AMB }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: AMB, boxShadow: `0 0 10px ${AMB}`, flex: 'none' }} />{text}
    </div>
  )
}
