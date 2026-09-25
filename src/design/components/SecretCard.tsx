import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { C, T, RADIUS, CARD_SHADOW, HELD_SHADOW, inkA } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme } from '../theme'
import { cardBackBackground } from '../cardBacks'
import { hexA, revealFontSize } from '../utils'

const TAP_MS = 250
const TAP_SHOW_MS = 5000

/**
 * Hold to see: pointerdown turns the card face up, pointerup/cancel/leave turns it back.
 * A tap (< 250 ms) shows it for 5 s. Space/Enter toggles, Escape hides.
 * `onFirstSeen` fires the first time the card is face up (unlocks "I’ve seen my role").
 */
export function useHoldToSee(onFirstSeen?: () => void) {
  const [held, setHeld] = useState(false)
  const downAt = useRef(0)
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const seen = useRef(false)

  const show = useCallback(() => {
    setHeld(true)
    if (!seen.current) { seen.current = true; onFirstSeen?.() }
  }, [onFirstSeen])

  const clearTap = () => { if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null } }
  useEffect(() => clearTap, [])

  const hide = useCallback(() => { clearTap(); setHeld(false) }, [])

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return
      clearTap()
      downAt.current = Date.now()
      show()
    },
    onPointerUp: () => {
      if (!downAt.current) return
      const quick = Date.now() - downAt.current < TAP_MS
      downAt.current = 0
      if (quick) tapTimer.current = setTimeout(() => { tapTimer.current = null; setHeld(false) }, TAP_SHOW_MS)
      else setHeld(false)
    },
    onPointerCancel: () => { downAt.current = 0; hide() },
    onPointerLeave: () => { if (downAt.current) { downAt.current = 0; hide() } },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; if (held) hide(); else { clearTap(); show() } }
      else if (e.key === 'Escape') hide()
    },
  }
  return { held, handlers, hide }
}

export type SecretKind = 'Your role' | 'Your location' | 'Your word' | 'Your room and role' | 'Earth card' | string

/** Alignment chip for a card face: glyph + word, on-bone colours. */
export function AlignmentChip({ alignment, onBone = true }: { alignment: 'good' | 'evil'; onBone?: boolean }) {
  const color = alignment === 'good' ? (onBone ? C.goodOnBone : C.good) : (onBone ? C.evilOnBone : C.evil)
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color }}>
      <Icon name={alignment} size={18} strokeWidth={1.9} />
      <span style={{ ...T.label, fontWeight: 620, color }}>{alignment === 'good' ? 'Good' : 'Evil'}</span>
    </span>
  )
}

/** Card back: game pattern, inset frame (4.5% of width), centred plate (38%) with the emblem (20%). */
export function CardBack({ width, height, radius = RADIUS.card, style }: { width: number; height: number; radius?: number; style?: CSSProperties }) {
  const { lamp, cardBack, emblem } = useGameTheme()
  const inset = Math.max(3, Math.round(width * 0.045))
  const plate = Math.round(width * 0.38)
  return (
    <div style={{
      width, height, borderRadius: radius, background: cardBackBackground(cardBack, lamp, 0.5),
      position: 'relative', boxSizing: 'border-box', ...style,
    }}>
      <div style={{ position: 'absolute', inset, border: `1.5px solid ${hexA(lamp.accent, 0.55)}`, borderRadius: Math.max(2, radius - inset) }} />
      <div style={{
        position: 'absolute', left: '50%', top: '50%', width: plate, height: plate, transform: 'translate(-50%, -50%)',
        borderRadius: '50%', background: lamp.deep, border: `1.5px solid ${hexA(lamp.accent, 0.7)}`, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: lamp.accent,
      }}>
        <Icon name={emblem} size={Math.max(12, Math.round(width * 0.2))} strokeWidth={1.6} />
      </div>
    </div>
  )
}

/**
 * The secret card. Face down by default. Bone face: emblem + kind label, value in T.reveal
 * (40, stepping to 34 / 28 for long words), optional detail and chip. `face` overrides the
 * whole face body for special cases (the Mole's redaction, the Fake Artist's broken stroke).
 */
export function SecretCard({
  kind, value, detail, chip, face, width = 240, deal, onFirstSeen, hint, hintNoun = 'role', holdRing, hintExtra,
}: {
  kind: SecretKind
  value?: string
  detail?: ReactNode
  chip?: ReactNode
  face?: ReactNode
  width?: number
  deal?: boolean
  onFirstSeen?: () => void
  /** Show the "Hold the card to see your …" lines under the card. */
  hint?: boolean
  hintNoun?: string
  /** Dashed ring at the bottom-right corner marking where to hold (Reveal screens). */
  holdRing?: boolean
  /** Extra sentence after "Let go and it turns back over." */
  hintExtra?: string
}) {
  const { emblem } = useGameTheme()
  const { held, handlers } = useHoldToSee(onFirstSeen)
  const height = Math.round(width * 7 / 5)
  const small = width < 200
  const valueSize = value ? revealFontSize(value) : 40

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      <div style={{ position: 'relative' }}>
      <div
        className={`pg-card pg-focus ${deal ? 'pg-deal' : ''}`}
        data-held={held}
        role="button"
        tabIndex={0}
        aria-pressed={held}
        aria-label={held ? `${kind}. Let go to hide it.` : `${kind}, face down. Hold to see it.`}
        {...handlers}
        style={{ width, height, borderRadius: RADIUS.card, cursor: 'pointer' }}
      >
        <div className="pg-card-inner" style={{ width, height, boxShadow: held ? HELD_SHADOW : CARD_SHADOW, borderRadius: RADIUS.card }}>
          <div className="pg-back"><CardBack width={width} height={height} /></div>
          <div className="pg-face" aria-hidden={!held} style={{
            background: C.bone, padding: small ? '12px 12px' : '16px 18px', boxSizing: 'border-box',
            display: 'flex', flexDirection: 'column',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: C.ink }}>
              <Icon name={emblem} size={18} />
              <span style={{ ...T.small, fontWeight: 560, color: inkA(0.7) }}>{kind}</span>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
              {face ?? (
                <>
                  {value && (
                    <div style={{ ...T.reveal, fontSize: small ? Math.min(valueSize, 28) : valueSize, lineHeight: 1.1, color: C.ink, overflowWrap: 'anywhere' }}>
                      {value}
                    </div>
                  )}
                  {detail && <div style={{ ...T.body, fontSize: small ? 13 : 16, lineHeight: small ? '18px' : '24px', color: inkA(0.85) }}>{detail}</div>}
                  {chip && <div>{chip}</div>}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      {holdRing && !held && (
        <span aria-hidden style={{
          position: 'absolute', right: -14, bottom: -14, width: 64, height: 64, borderRadius: '50%',
          border: '2px dashed rgba(243,240,231,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none',
        }}>
          <span style={{ width: 18, height: 18, borderRadius: '50%', background: 'rgba(243,240,231,0.55)' }} />
        </span>
      )}
      </div>
      {hint && (
        <div style={{ textAlign: 'center' }} aria-live="polite">
          <div style={{ ...T.lead, color: C.chalk }}>{held ? 'Holding' : `Hold the card to see your ${hintNoun}`}</div>
          <div style={{ ...T.small, color: C.smoke, marginTop: 4 }}>{held ? 'Let go to hide it.' : `Let go and it turns back over.${hintExtra ? ` ${hintExtra}` : ''}`}</div>
        </div>
      )}
    </div>
  )
}

/** 40 × 56 card back for the MiniCard row on play screens. */
export function MiniCard({ onClick, label = 'My card' }: { onClick?: () => void; label?: string }) {
  const back = <CardBack width={40} height={56} radius={6} style={{ boxShadow: CARD_SHADOW }} />
  if (!onClick) return back
  return (
    <button type="button" className="pg-focus" onClick={onClick} aria-label={label} style={{ borderRadius: 6, padding: 0, background: 'transparent', flex: 'none' }}>
      {back}
    </button>
  )
}
