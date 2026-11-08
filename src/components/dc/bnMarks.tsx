// Blackest Night's marks (design_handoff_blackest_night SPEC §1; paths from design/bn-parts.js), 24 × 24 like the
// type marks: Rise (an arrow up off a line), Surveil (an eye), Crypt (a headstone), two sides (↻), the Black Lantern
// ring (also the set's mark), When discarded (a card into a pile), the discard pile (two cards).
import { color } from './tokens'

type MarkProps = { size?: number; color?: string }

export function RiseMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flex: 'none' }}>
      <path d="M12 16V4M6.5 9.5L12 4l5.5 5.5M4 20h16" />
    </svg>
  )
}

export function SurveilMark({ size = 13, color: c = color.ink }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <path d="M1.8 12C4.6 7 8 4.8 12 4.8S19.4 7 22.2 12C19.4 17 16 19.2 12 19.2S4.6 17 1.8 12z" fill={color.white} stroke={c} strokeWidth={2.1} strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3.6" fill={c} />
    </svg>
  )
}

/** The headstone: the Crypt. `fill` is the stone (grey by default). */
export function CryptMark({ size = 16, fill = '#c5bdb0' }: { size?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <path d="M5 21.5V10a7 7 0 0 1 14 0v11.5z" fill={fill} stroke={color.ink} strokeWidth={2.1} strokeLinejoin="round" />
      <path d="M12 8.2v7M9 11h6" stroke={color.ink} strokeWidth={2.1} strokeLinecap="round" />
      <path d="M2.5 21.5h19" stroke={color.ink} strokeWidth={2.1} strokeLinecap="round" />
    </svg>
  )
}

/** ↻: a card with two sides. */
export function TwoSidesMark({ size = 13, color: c = color.ink }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flex: 'none' }}>
      <path d="M19.5 10A8 8 0 0 0 5 7.2M4.5 14A8 8 0 0 0 19 16.8" />
      <path d="M4.4 2.8v4.6H9M19.6 21.2v-4.6H15" />
    </svg>
  )
}

/** The Black Lantern ring, also Blackest Night's set mark. */
export function LanternRingMark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <circle cx="12" cy="13.5" r="8.5" fill="none" stroke={color.ink} strokeWidth={5} />
      <circle cx="12" cy="13.5" r="8.5" fill="none" stroke={color.lantern} strokeWidth={2.4} />
      <path d="M8 2.2h8l-1.6 4.6H9.6z" fill={color.ink} stroke={color.lanternLight} strokeWidth={1.3} strokeLinejoin="round" />
    </svg>
  )
}

/** When discarded: a card going down into a pile. */
export function WhenDiscardedMark({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color.ink} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flex: 'none' }}>
      <rect x="7" y="2" width="10" height="11" rx="1.5" fill={color.white} />
      <path d="M12 13v5M9 15.5l3 3 3-3M3.5 21.5h17" />
    </svg>
  )
}

/** The discard pile: two cards, one on the other. */
export function DiscardPileMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <rect x="6.5" y="2.5" width="12" height="15" rx="2" fill="#f6eedb" stroke={color.ink} strokeWidth={1.8} transform="rotate(8 12 10)" />
      <rect x="4" y="5.5" width="12" height="15" rx="2" fill="#f6eedb" stroke={color.ink} strokeWidth={1.8} transform="rotate(-6 10 13)" />
    </svg>
  )
}

/** Madness (final_A/dc-pass, Round B 14): a mask cracked down the middle. */
export function MadnessMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.1} strokeLinejoin="round" strokeLinecap="round" aria-hidden style={{ flex: 'none' }}>
      <path d="M2.5 8.5c0-1.8 2-3 4.5-3 2 0 3.4.9 5 .9s3-.9 5-.9c2.5 0 4.5 1.2 4.5 3 0 4.3-2.6 8-5.6 8-1.8 0-2.6-1.6-3.9-1.6s-2.1 1.6-3.9 1.6c-3 0-5.6-3.7-5.6-8z" />
      <path d="M6 10.4l2.4-.9 1.4 1.4M18 10.4l-2.4-.9-1.4 1.4" />
      <path d="M12.6 3l-1.4 3.4 1.8 2-1.6 2.6 1.2 3" />
    </svg>
  )
}

/** Haunt (final_A/dc-pass, Round B 15): a ghost shaped like the Crypt's headstone. */
export function HauntMark({ size = 14, fill = '#f6eedb' }: { size?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <path d="M5 21.5V10a7 7 0 0 1 14 0v11.5l-2.3-2-2.3 2-2.4-2-2.3 2-2.4-2z" fill={fill} stroke={color.ink} strokeWidth={2.1} strokeLinejoin="round" />
      <circle cx="9.6" cy="10.6" r="1.5" fill={color.ink} />
      <circle cx="14.4" cy="10.6" r="1.5" fill={color.ink} />
    </svg>
  )
}

/** The REVISED mark (final_A/dc-pass, Round B 10): a violet disc with a white R. */
export function RevisedMark({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <circle cx="12" cy="12" r="10" fill={color.lantern} stroke={color.ink} strokeWidth={2} />
      <path d="M9 17.5v-11h3.4a3.1 3.1 0 0 1 0 6.2H9m3.6 0 3.2 4.8" fill="none" stroke={color.white} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
