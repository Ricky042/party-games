import type { CSSProperties, ReactNode } from 'react'
import { useGameTheme } from '../theme'

/**
 * Flat table surface for every screen: lamp.table, or lamp.night with the lights down.
 * No gradients, textures, glows or starfields. Content column is max 480 px, centred.
 */
export function Screen({
  children, style, contentStyle, fixedHeight,
}: {
  children: ReactNode
  style?: CSSProperties
  contentStyle?: CSSProperties
  /** Play screens: exactly one viewport tall (lists scroll inside), instead of min-height. */
  fixedHeight?: boolean
}) {
  const { lamp, lightsDown } = useGameTheme()
  return (
    <div
      className="pg-screen"
      data-lights={lightsDown ? 'down' : 'up'}
      style={{
        minHeight: '100dvh',
        height: fixedHeight ? '100dvh' : undefined,
        overflow: fixedHeight ? 'hidden' : undefined,
        background: lightsDown ? lamp.night : lamp.table,
        paddingTop: 'env(safe-area-inset-top)',
        display: 'flex', flexDirection: 'column',
        ...style,
      }}
    >
      <div style={{
        width: '100%', maxWidth: 480, margin: '0 auto', flex: 1, minHeight: 0,
        display: 'flex', flexDirection: 'column',
        ...contentStyle,
      }}>
        {children}
      </div>
    </div>
  )
}
