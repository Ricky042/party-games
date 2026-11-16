// Plain styles for Heat's placeholder screens (HeatLobbyScreen, HeatGameScreen). They go when the real screens land.
// Colours come from the game's lamp and the shared chalk, as on every screen.
import type { CSSProperties } from 'react'
import { C, chalkA } from '../design/tokens'
import type { Lamp } from '../design/tokens'

export const heatPage = (lamp: Lamp): CSSProperties => ({
  height: 'var(--pg-app-h)', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10,
  padding: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 12px) 14px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 12px)',
  background: lamp.table, color: C.chalk, fontFamily: 'system-ui, sans-serif', fontSize: 14, lineHeight: 1.35, overflow: 'hidden',
})

export const heatBox: CSSProperties = { border: `1px solid ${chalkA(0.25)}`, borderRadius: 10, padding: 10 }

export const heatButton = (lamp: Lamp, on: boolean): CSSProperties => ({
  minHeight: 40, padding: '6px 12px', borderRadius: 8, border: `1px solid ${chalkA(0.45)}`, font: 'inherit', fontWeight: 600,
  background: on ? lamp.accent : 'transparent', color: on ? lamp.night : C.chalk, cursor: 'pointer',
})
