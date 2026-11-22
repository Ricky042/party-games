// Tend "Valley Road": the frame every full-screen phase sits in (SPEC.md group 7). The panorama for the round with a
// title chip and the menu, the round's step pills (Neighbors, Choose, Work, Finish) straddling its foot, then a sand
// panel that scrolls, and a foot for the big button. On the short phone the panorama is the 56 px strip and the pills
// sit under it.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { useFrame } from '../../../lotr/frame'
import { Panorama } from '../scene/Panorama'
import { panoHeight, seasonFor, type StopId } from '../../../../utils/tend/tendValley'
import { ROUND_STEPS, type RoundStep } from '../../../../utils/tend/tendPhases'
import { SAFE_BOTTOM, SAFE_TOP, TEND_FONT } from '../../theme'
import { SKY, VR, VR_FONT } from '../palette'

export const UI = TEND_FONT.ui
export const SOFT = '#5C5670'

/** A small caps section label. */
export const label: CSSProperties = { fontSize: 12, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: SOFT }

/** The big button at the foot: ink (or green, gold, cream), 56 tall, a hard shadow; dim when off. */
export function bigBtn(kind: 'ink' | 'go' | 'gold' | 'cream', off = false): CSSProperties {
  const bg = { ink: VR.ink, go: '#6BBF4A', gold: VR.gold, cream: VR.cream }[kind]
  return {
    appearance: 'none', width: '100%', height: 56, borderRadius: 14, border: `1.5px solid ${VR.ink}`, cursor: off ? 'default' : 'pointer',
    background: off ? '#9C8F87' : bg, color: kind === 'ink' || off ? VR.cream : VR.ink, fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 18,
    boxShadow: off ? 'none' : `0 4px 0 ${kind === 'ink' ? 'rgba(35,32,47,.45)' : VR.ink}`, opacity: off ? 0.62 : 1, padding: '0 12px',
  }
}

export function PhaseFrame({ round, stop = 'farm', title, sub, step, onExit, exitLabel, extra, foot, children, panelRef }: {
  round: number
  stop?: StopId
  title: ReactNode
  sub: ReactNode
  step?: RoundStep | null
  onExit?: () => void
  exitLabel?: string
  extra?: ReactNode
  foot?: ReactNode
  children: ReactNode
  panelRef?: React.Ref<HTMLDivElement>
}) {
  const fr = useFrame()
  const h = panoHeight(fr.W, fr.H)
  const [menu, setMenu] = useState(false)
  const at = step ? ROUND_STEPS.findIndex((s) => s.id === step) : -1
  const overlap = step && !fr.c ? 22 : 0
  return (
    <div className="tv-stage" style={{
      position: 'fixed', top: 'var(--pg-solo-top, 0px)', left: 0, right: 0, height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))',
      background: VR.sand, color: VR.ink, fontFamily: UI, overflow: 'hidden', display: 'flex', flexDirection: 'column',
    }}>
      <div style={{ position: 'relative', flex: 'none', paddingTop: SAFE_TOP, background: SKY[seasonFor(round)][0] }}>
        <Panorama stop={stop} round={Math.min(round, 12)} />
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: overlap + (fr.c ? 7 : 8), display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ minWidth: 0, flex: '0 1 auto', padding: fr.c ? '5px 10px' : '6px 12px', borderRadius: 11, background: VR.ink, color: VR.cream, lineHeight: 1.12 }}>
            <div style={{ fontFamily: VR_FONT.display, fontWeight: 800, fontSize: fr.c ? 15 : 17, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
            <div style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>
          </div>
          <span style={{ flex: '1 0 0' }} />
          {onExit && (
            <button type="button" data-sfx={menu ? 'menuClose' : 'menuOpen'} aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)} style={{
              appearance: 'none', flex: 'none', width: 44, height: 44, borderRadius: 11, background: VR.cream, border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${VR.ink}`,
              display: 'grid', placeItems: 'center', cursor: 'pointer', color: VR.ink,
            }}>
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
            </button>
          )}
        </div>
      </div>
      {menu && onExit && (
        <>
          <div data-sfx="menuClose" onClick={() => setMenu(false)} style={{ position: 'absolute', inset: 0, zIndex: 20 }} />
          <div style={{ position: 'absolute', right: 10, top: `calc(${SAFE_TOP} + ${Math.min(h, 60)}px)`, zIndex: 21, background: VR.cream, border: `1.5px solid ${VR.ink}`, borderRadius: 13, boxShadow: `0 3px 0 ${VR.ink}`, padding: 8, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 160 }}>
            <button type="button" onClick={() => { setMenu(false); onExit() }} style={{ ...bigBtn('ink'), height: 44, fontSize: 15 }}>{exitLabel ?? 'Leave'}</button>
            {extra}
          </div>
        </>
      )}

      {step && (
        <div aria-label="This round" style={{ flex: 'none', position: 'relative', zIndex: 2, margin: fr.c ? '6px 10px 0' : `-${overlap}px 10px 0`, display: 'flex', gap: 2, padding: 4, borderRadius: 22, background: 'rgba(247,241,227,.94)', boxShadow: '0 3px 0 rgba(35,32,47,.18)' }}>
          {ROUND_STEPS.map((s, i) => (
            <span key={s.id} aria-current={i === at ? 'step' : undefined} style={{
              flex: 1, height: 36, borderRadius: 18, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: fr.W < 380 ? 13 : 14, whiteSpace: 'nowrap',
              background: i === at ? VR.ink : 'transparent', color: i === at ? VR.cream : i < at ? VR.ink : SOFT,
            }}>{s.name}{i < at ? ' ✓' : ''}</span>
          ))}
        </div>
      )}

      <div ref={panelRef} style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: '12px 12px 10px', position: 'relative' }}>
        {children}
      </div>
      {foot && <div style={{ flex: 'none', padding: '6px 12px', paddingBottom: `calc(12px + ${SAFE_BOTTOM})` }}>{foot}</div>}
    </div>
  )
}
