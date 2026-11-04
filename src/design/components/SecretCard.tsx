import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { C, T, RADIUS, CARD_SHADOW, CARD_EDGE, inkA, typeFor, CLOCKTOWER } from '../tokens'

// A: cards show their thickness (a Bone edge) under the drop shadow
const CARD_REST = `${CARD_EDGE}, ${CARD_SHADOW}`
const CARD_HELD = `0 14px 0 -6px ${inkA(0.35)}, ${CARD_EDGE}`
import { Icon } from '../icons'
import { useGameTheme } from '../theme'
import { BACK_TIERS, backTier } from '../cardBacks'
import { PrintedCardBack } from './PrintedCardBack'
import { revealFontSize } from '../utils'

// The medallion face is drawn at the design's card size and zoomed to fit (see SecretCard)
const FACE_W = 240, FACE_H = 336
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
      // The held card lifts and tilts away from the pointer; capture keeps pointerleave from hiding it mid-hold
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* not capturable */ }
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
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color, padding: '4px 12px 4px 8px', borderRadius: 999, border: `1.5px solid ${color}` }}>
      <Icon name={alignment} size={16} strokeWidth={2} />
      <span style={{ ...T.small, fontWeight: 600, color }}>{alignment === 'good' ? 'Good' : 'Evil'}</span>
    </span>
  )
}

/**
 * Card back: the game's printed back (PrintedCardBack), sized by tier. Kept under the name
 * CardBack for its callers. `radius` only rounds the wrapper (for a shadow passed in `style`).
 */
export function CardBack({ width, height, radius, style }: { width: number; height: number; radius?: number; style?: CSSProperties }) {
  const { lamp, cardBack } = useGameTheme()
  return (
    <div style={{ width, height, borderRadius: radius ?? BACK_TIERS[backTier(width)].radius, position: 'relative', flex: 'none', ...style }}>
      <PrintedCardBack id={cardBack} lamp={lamp} width={width} height={height} style={{ display: 'block' }} />
    </div>
  )
}

/**
 * The secret card. Face down by default. Bone face: emblem + kind label, value in T.reveal
 * (40, stepping to 34 / 28 for long words), optional detail and chip. `face` overrides the
 * whole face body for special cases (the Mole's redaction, the Fake Artist's broken stroke).
 */
export function SecretCard({
  kind, value, detail, chip, face, medallion, faceLabel, width = 240, onHeldChange, faceUp, deal, onFirstSeen, hint, hintNoun = 'role', holdRing, hintExtra,
}: {
  kind: SecretKind
  value?: string
  detail?: ReactNode
  chip?: ReactNode
  face?: ReactNode
  /** The role's medallion: the face becomes the centred S06 layout (medallion, name, ability, chip at the foot). */
  medallion?: ReactNode
  /** The label at the top of the face (default: `kind`). Only seen while the card is held. */
  faceLabel?: string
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
  /** Called when the card is held or let go (for a hint drawn elsewhere on the screen). */
  onHeldChange?: (held: boolean) => void
  /** Always face up, flat, with no hold (e.g. My card, where the player has asked to see it). */
  faceUp?: boolean
}) {
  const { emblem, lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const hold = useHoldToSee(onFirstSeen)
  const held = faceUp || hold.held
  const handlers = faceUp ? {} : hold.handlers
  const height = Math.round(width * 7 / 5)
  const small = width < 200
  useEffect(() => { onHeldChange?.(held) }, [held, onHeldChange])
  const medallionFace = !!medallion && !face
  const valueSize = value ? revealFontSize(value) : 40

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      <div style={{ position: 'relative' }}>
      <div
        className={`pg-card ${faceUp ? 'pg-card-static' : 'pg-focus'} ${deal ? 'pg-deal' : ''}`}
        data-held={held}
        role={faceUp ? 'img' : 'button'}
        tabIndex={faceUp ? undefined : 0}
        aria-pressed={faceUp ? undefined : held}
        aria-label={faceUp ? `${kind}: ${value ?? ''}` : held ? `${kind}. Let go to hide it.` : `${kind}, face down. Hold to see it.`}
        {...handlers}
        style={{ width, height, borderRadius: RADIUS.card, cursor: faceUp ? 'default' : 'pointer' }}
      >
        <div className="pg-card-inner" style={{ width, height, boxShadow: held ? CARD_HELD : CARD_REST, borderRadius: RADIUS.card }}>
          <div className="pg-back"><CardBack width={width} height={height} /><span className="pg-foil" aria-hidden /></div>
          <div className="pg-face" aria-hidden={!held} style={{
            background: C.bone, padding: medallionFace ? 0 : small ? '12px 12px' : '16px 18px', boxSizing: 'border-box',
            display: 'flex', flexDirection: 'column',
            // Clocktower: a thin engraved frame line just inside the card's edge
            boxShadow: ct ? `inset 0 0 0 5px ${C.bone}, inset 0 0 0 6px ${CLOCKTOWER.brassOnBone}` : undefined,
          }}>
            {medallionFace ? (
              <div style={{ width: FACE_W, height: FACE_H, zoom: width / FACE_W, padding: '16px 18px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: C.ink }}>
                  <Icon name={emblem} size={18} color={ct ? lamp.deep : undefined} />
                  <span style={{ ...T.small, fontWeight: 560, color: inkA(0.7) }}>{faceLabel ?? kind}</span>
                </div>
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, textAlign: 'center' }}>
                  {medallion}
                  {value && (
                    <div style={{ ...typeFor(lamp).reveal, fontSize: ct ? 30 : Math.min(valueSize, 34), lineHeight: '34px', color: C.ink }}>
                      {value}
                    </div>
                  )}
                  {detail && <div style={{ ...T.small, fontSize: 14, lineHeight: '20px', color: inkA(0.85) }}>{detail}</div>}
                </div>
                {chip && <div style={{ alignSelf: 'center' }}>{chip}</div>}
              </div>
            ) : (
            <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: C.ink }}>
              <Icon name={emblem} size={18} color={ct ? lamp.deep : undefined} />
              <span style={{ ...T.small, fontWeight: 560, color: inkA(0.7) }}>{kind}</span>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
              {face ?? (
                <>
                  {value && (
                    <div style={{ ...typeFor(lamp).reveal, fontSize: small ? Math.min(valueSize, 28) : valueSize, lineHeight: 1.1, color: C.ink, overflowWrap: 'anywhere' }}>
                      {value}
                    </div>
                  )}
                  {detail && <div style={{ ...T.body, fontSize: small ? 13 : 16, lineHeight: small ? '18px' : '24px', color: inkA(0.85) }}>{detail}</div>}
                  {chip && <div>{chip}</div>}
                </>
              )}
            </div>
            </>
            )}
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
