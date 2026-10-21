// Justice League Dark's marks, drawn from the design's SVGs (final_A/dc-jld/svg/, README §9) with their exact paths:
// the Seal, the score pile, the Transformed flourish, ready to Transform, unavoidable, and the level badges 1–4.
import { color, night } from './tokens'

const svg = (w: number, h: number, size: number, children: React.ReactNode, label?: string) => (
  <svg width={size * (w / h)} height={size} viewBox={`0 0 ${w} ${h}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ flex: 'none', display: 'block' }}>{children}</svg>
)
const STAR4 = 'M12 5.5l1.6 4.9 4.9 1.6-4.9 1.6L12 18.5l-1.6-4.9L5.5 12l4.9-1.6z'

/** svg/seal.svg: a mystic disc with a four-pointed star. */
export function SealMark({ size = 22 }: { size?: number; tone?: string }) {
  return svg(24, 24, size, <>
    <circle cx="12" cy="12" r="10.2" fill={night.mysticDeep} stroke={color.ink} strokeWidth="2" />
    <path d={STAR4} fill={color.card} />
  </>)
}

/** svg/score-pile.svg: two cards with the seal on them. */
export function ScorePileMark({ size = 24 }: { size?: number }) {
  return svg(24, 24, size, <>
    <rect x="6" y="2" width="12.5" height="15.5" rx="2" fill={color.card} stroke={color.ink} strokeWidth="1.8" />
    <rect x="3" y="5" width="12.5" height="15.5" rx="2" fill={color.card} stroke={color.ink} strokeWidth="1.8" />
    <circle cx="16" cy="17" r="6" fill={night.mysticDeep} stroke={color.ink} strokeWidth="1.8" />
    <path d="M16 13.4l.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9z" fill={color.card} />
  </>)
}

/** svg/flourish.svg: the Transformed flourish (38 × 24). */
export function Flourish({ size = 12, tone = night.mystic }: { size?: number; tone?: string }) {
  return svg(38, 24, size, <>
    <path d="M19 3l2.2 6.8 6.8 2.2-6.8 2.2L19 21l-2.2-6.8L10 12l6.8-2.2z" fill={tone} />
    <path d="M2 12h6M30 12h6" stroke={tone} strokeWidth="2.4" strokeLinecap="round" />
  </>)
}

/** svg/transform-ready.svg: the spark on a card ready to Transform. */
export function TransformReadyMark({ size = 13 }: { size?: number }) {
  return svg(24, 24, size, <>
    <circle cx="12" cy="12" r="10.2" fill={night.mysticDeep} stroke={color.ink} strokeWidth="2" />
    <path d="M12 4.5l1.9 5.6 5.6 1.9-5.6 1.9L12 19.5l-1.9-5.6L4.5 12l5.6-1.9z" fill={color.white} />
  </>)
}

/** svg/unavoidable.svg: a red octagon with an exclamation mark. */
export function UnavoidableMark({ size = 18 }: { size?: number }) {
  return svg(24, 24, size, <>
    <path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" fill={color.alarm} stroke={color.ink} strokeWidth="2" strokeLinejoin="round" />
    <path d="M12 6.5v7" stroke={color.white} strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="12" cy="17.4" r="1.7" fill={color.white} />
  </>)
}

const DIGIT: Record<number, string> = {
  1: 'M21 6h2.6v10H21z',
  2: 'M19.5 6h6v2.3l-3.3 5.4h3.4V16h-6.4v-2.2l3.4-5.5h-3.1z',
  3: 'M19.5 6h6v2l-2.2 2.4c1.5.3 2.4 1.3 2.4 2.7 0 1.9-1.4 3-3.4 3-1 0-2-.3-2.8-.9l.9-2c.5.4 1.1.6 1.7.6.6 0 1-.3 1-.8 0-.6-.5-.9-1.4-.9h-.8v-1.8l1.8-2H19.5z',
  4: 'M22.4 6h2.7v6h1.2v2.2h-1.2V16h-2.5v-1.8h-4.1V12z M20.9 12h1.7V9.4z',
}

/** svg/level-1…4.svg: "L" and the level, then four pips, lit mystic up to the level (64 × 22). */
export function LevelBadgeMark({ level, height = 22 }: { level: number; height?: number }) {
  return svg(64, 22, height, <>
    <rect x="0.5" y="0.5" width="63" height="21" rx="3" fill={color.ink} stroke={color.ink} />
    <path d="M6 6h2.6v7.7H12V16H6z" fill={color.card} />
    <path d={DIGIT[level] ?? DIGIT[1]} fill={color.card} fillRule="evenodd" />
    {[38.5, 45, 51.5, 58].map((cx, i) => i < level
      ? <circle key={cx} cx={cx} cy="11" r="2.6" fill={night.mystic} />
      : <circle key={cx} cx={cx} cy="11" r="2.1" fill="none" stroke={color.card} strokeWidth="1.1" />)}
  </>, 'Level ' + level)
}
