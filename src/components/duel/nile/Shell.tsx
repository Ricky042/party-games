// The Nile screens' stage: the mockup's phone shell (`.w7n .phone.cphone.scr`) filling the real screen, a painted
// backdrop behind, and the mockup's head and foot. The scoped stylesheet is generated (tools/duel-nile/css.mjs).
import { useId, useMemo } from 'react'
import type { ReactNode } from 'react'
import '../../../design/duel-nile.css'
import { useBox } from '../Scene'
import { stage, seed } from './gen/kit.js'

export function NileShell({ kind, cls, children, overlay }: { kind: string; cls: string; children: ReactNode; overlay?: ReactNode }) {
  const [ref, { w, h }] = useBox<HTMLDivElement>()
  const id = 'n' + useId().replace(/[^A-Za-z0-9]/g, '')
  const bg = useMemo(() => {
    if (!w || !h) return ''
    seed(id)
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${stage(kind, w, h, cls === 'score' ? { sx: 0.9, sy: 0.085 } : undefined)}</svg>`
  }, [kind, cls, w, h, id])
  return (
    <div ref={ref} className="w7n" style={{ zIndex: 40, position: 'fixed', left: 0, right: 0, top: 'var(--pg-solo-top, 0px)', height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))' }}>
      <div className={`phone cphone scr ${cls}`}>
        <div className="bg" dangerouslySetInnerHTML={{ __html: bg }} />
        <div className="sbody">{children}</div>
      </div>
      {overlay}
    </div>
  )
}

export const Head = ({ kick, title, onBack }: { kick: string; title: string; onBack?: () => void }) => (
  <div className="dhead">{onBack && <button type="button" data-sfx="sheetClose" className="back" aria-label="Back" onClick={onBack}>‹</button>}<div><i>{kick}</i><b>{title}</b></div></div>
)
export const Foot = ({ children, note }: { children: ReactNode; note?: ReactNode }) => (
  <div className="lfoot">{children}{note ? <p>{note}</p> : null}</div>
)
export const Svg = ({ html, className, style }: { html: string; className?: string; style?: React.CSSProperties }) => (
  <span className={className} style={{ display: 'contents', ...style }} dangerouslySetInnerHTML={{ __html: html }} />
)
