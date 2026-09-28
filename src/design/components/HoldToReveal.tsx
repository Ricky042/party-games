import type { ReactNode } from 'react'
import { C, T, RADIUS, CARD_SHADOW } from '../tokens'
import { useGameTheme } from '../theme'
import { PrintedCardBack } from './PrintedCardBack'
import { useHoldToSee } from './SecretCard'

/**
 * A secret panel of any height (what you learned tonight, your team). Face down it shows the
 * game's card back and "Hold to see …"; press and hold (or tap for 5 s) to read it on Bone.
 * Same gesture and keyboard behaviour as SecretCard.
 */
export function HoldToReveal({ label, children, minHeight = 96 }: { label: string; children: ReactNode; minHeight?: number }) {
  const { lamp, cardBack } = useGameTheme()
  const { held, handlers } = useHoldToSee()
  // A chip-tier printed back beside the label (a full-width print would put its medallion under the text)
  const backH = Math.min(68, minHeight - 8)
  const backW = Math.round(backH * 0.7)
  return (
    <div
      className="pg-card pg-focus"
      role="button"
      tabIndex={0}
      aria-pressed={held}
      aria-label={held ? `${label}. Let go to hide it.` : `${label}, hidden. Hold to see it.`}
      {...handlers}
      style={{
        width: '100%', minHeight, borderRadius: RADIUS.card, boxShadow: CARD_SHADOW, cursor: 'pointer',
        background: held ? C.bone : lamp.raised, overflow: 'hidden',
      }}
    >
      {held ? (
        <div style={{ padding: '14px 16px', color: C.ink }}>{children}</div>
      ) : (
        <div style={{ minHeight, display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px' }}>
          <PrintedCardBack id={cardBack} lamp={lamp} width={backW} height={backH} style={{ display: 'block', flex: 'none', boxShadow: CARD_SHADOW, borderRadius: 6 }} />
          <span>
            <span style={{ ...T.label, color: C.chalk, display: 'block' }}>{label}</span>
            <span style={{ ...T.small, color: C.chalk, opacity: 0.85 }}>Hold to see it. Let go and it hides again.</span>
          </span>
        </div>
      )}
    </div>
  )
}
