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
  const { lamp, lightsDown, flavor, skyPhase } = useGameTheme()
  // Clocktower (CV3): the sky is painted behind every screen by GameThemeProvider; the screen is see-through
  const sky = flavor?.id === 'botc' && !!skyPhase
  return (
    <div
      className="pg-screen"
      data-lights={lightsDown ? 'down' : 'up'}
      style={{
        minHeight: '100dvh',
        height: fixedHeight ? '100dvh' : undefined,
        overflow: fixedHeight ? 'hidden' : undefined,
        background: sky ? 'transparent' : lightsDown ? lamp.night : lamp.table,
        position: 'relative', zIndex: sky ? 1 : undefined,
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
