import type { ReactNode } from 'react'
import { C, T, RADIUS, CARD_SHADOW, chalkA } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme } from '../theme'
import { cardBackBackground } from '../cardBacks'
import { useHoldToSee } from './SecretCard'

/**
 * A secret panel of any height (what you learned tonight, your team). Face down it shows the
 * game's card back and "Hold to see …"; press and hold (or tap for 5 s) to read it on Bone.
 * Same gesture and keyboard behaviour as SecretCard.
 */
export function HoldToReveal({ label, children, minHeight = 96 }: { label: string; children: ReactNode; minHeight?: number }) {
  const { lamp, cardBack, emblem } = useGameTheme()
  const { held, handlers } = useHoldToSee()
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
        background: held ? C.bone : cardBackBackground(cardBack, lamp, 0.35), overflow: 'hidden',
      }}
    >
      {held ? (
        <div style={{ padding: '14px 16px', color: C.ink }}>{children}</div>
      ) : (
        <div style={{ minHeight, display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px' }}>
          <span style={{
            width: 40, height: 40, borderRadius: '50%', background: lamp.deep, border: `1.5px solid ${chalkA(0.3)}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: lamp.accent, flex: 'none',
          }}>
            <Icon name={emblem} size={22} />
          </span>
          <span>
            <span style={{ ...T.label, color: C.chalk, display: 'block' }}>{label}</span>
            <span style={{ ...T.small, color: C.chalk, opacity: 0.85 }}>Hold to see it. Let go and it hides again.</span>
          </span>
        </div>
      )}
    </div>
  )
}
