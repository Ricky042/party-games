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
          // --pg-solo-top: the height of the solo test strip above the screen (App.tsx sets it; 0 otherwise)
          ? { position: 'fixed', top: 'var(--pg-solo-top, 0px)', left: 0, right: 0, height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))', overflow: 'hidden' }
          : { position: 'relative', minHeight: 'var(--pg-app-h, 100dvh)' }),
        background: sky ? 'transparent' : lightsDown ? lamp.night : lamp.table,
        zIndex: sky ? 1 : undefined,
        paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))',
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
