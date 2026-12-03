import type { CSSProperties } from 'react'
import type { FAGameState } from '../../types/fakeArtist'
import { C, T } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'

/**
 * Stroke colours are game data: who drew which line. 10 hues 36° apart at oklch(.80 .12 h),
 * assigned by the player's place in the draw order; the viewer's own strokes are Highlighter.
 * Always shown with a named legend (StrokeLegend), never colour alone.
 */
export function strokeColor(gs: FAGameState, playerId: string, myId: string | undefined): string {
  if (playerId === myId) return C.highlighter
  const order = gs.drawOrder.length ? gs.drawOrder : gs.seatOrder
  const i = Math.max(0, order.indexOf(playerId))
  return `oklch(0.80 0.12 ${(20 + i * 36) % 360})`
}

/** The shared drawing (400 × 400 viewBox) on the raised surface. */
export function DrawingView({ gs, myId, style }: { gs: FAGameState; myId?: string; style?: CSSProperties }) {
  const { lamp } = useGameTheme()
  const strokes = Object.values(gs.strokes ?? {}).sort((a, b) => a.stepIndex - b.stepIndex)
  return (
    <svg data-fa="drawing" viewBox="0 0 400 400" role="img" aria-label="The drawing"
      style={{ display: 'block', borderRadius: 14, background: lamp.raised, aspectRatio: '1', ...style }}>
      {strokes.map(s => (
        <path key={s.stepIndex} d={s.path || 'M 0 0'} stroke={strokeColor(gs, s.playerId, myId)} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  )
}

/** Who drew in which colour, in draw order. */
export function StrokeLegend({ gs, myId }: { gs: FAGameState; myId?: string }) {
  const order = gs.drawOrder.length ? gs.drawOrder : gs.seatOrder
  return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
      {order.map(id => {
        const p = gs.players[id]
        if (!p) return null
        const you = id === myId
        return (
          <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span aria-hidden style={{ width: 14, height: 4, borderRadius: 2, background: strokeColor(gs, id, myId) }} />
            <span style={{ ...T.small, color: you ? C.highlighter : C.chalk }}>{you ? 'You' : p.name}</span>
          </span>
        )
      })}
    </div>
  )
}
