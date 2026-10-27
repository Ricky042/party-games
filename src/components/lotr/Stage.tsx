// Duel for Middle-earth fills the phone (CLAUDE.md, "Every screen fills the phone"): design's frames are 375 wide, and
// iPhone 14 (390 × 844) and 14 Pro Max (430 × 932) have the same shape as 375 × 812, so the whole game is laid out on
// design's 375 grid and scaled to the phone's width. Positions stay exactly as drawn; nothing sits in empty space.
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode, Ref } from 'react'
import { viewW } from '../../design/simulate'

export const DESIGN_W = 375

export function useStageScale(): number {
  const [k, setK] = useState(() => viewW() / DESIGN_W)
  useEffect(() => {
    const on = () => setK(viewW() / DESIGN_W)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return k
}

/** The game's root: `.lotr` at 375 wide and the phone's height ÷ scale, scaled to fill. Safe areas are divided back. */
export function Stage({ children, rootRef, style }: { children: ReactNode; rootRef?: Ref<HTMLDivElement>; style?: CSSProperties }) {
  const k = useStageScale()
  return (
    <div style={{ position: 'relative', width: '100%', height: 'var(--pg-app-h)', overflow: 'hidden', background: '#1A1A1E' }}>
      <div ref={rootRef} className="lotr" style={{
        width: DESIGN_W, height: `calc(var(--pg-app-h) / ${k})`, transform: `scale(${k})`, transformOrigin: '0 0',
        ['--safe-top' as string]: `calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) / ${k})`,
        ['--safe-bottom' as string]: `calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) / ${k})`,
        ...style,
      } as CSSProperties}>
        {children}
      </div>
    </div>
  )
}
