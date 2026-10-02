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
  /** Play screens: exactly the screen (lists scroll inside), instead of min-height. Pinned to the top and sized to
   *  --pg-app-h (design/appHeight.ts): on an iPhone home-screen app the viewport comes up short until it's scrolled. */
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
        ...(fixedHeight
          ? { position: 'fixed', top: 0, left: 0, right: 0, height: 'var(--pg-app-h, 100dvh)', overflow: 'hidden' }
          : { position: 'relative', minHeight: 'var(--pg-app-h, 100dvh)' }),
        background: sky ? 'transparent' : lightsDown ? lamp.night : lamp.table,
        zIndex: sky ? 1 : undefined,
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
