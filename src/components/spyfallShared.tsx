// Spyfall's own noir case-file design system — distinct from BotC's gothic gold/Cinzel and
// What On Earth's pulp-comic Bungee/Baloo 2. See design_handoff_party_games/HANDOFF_spyfall.md
// for the full visual spec (desk-lamp-lit interrogation room, manila paper cards instead of
// translucent glass, rubber-stamp verdicts, redacted bars standing in for hidden information).
import type { CSSProperties, ReactNode } from 'react'

export const SPYFALL_FONT_DISPLAY = '"Special Elite", monospace'   // stamps, headlines, badges, buttons
export const SPYFALL_FONT_BODY = '"Courier Prime", monospace'      // body copy, data, labels, timers

export const SPYFALL = {
  bgA: '#2e2415',
  bgB: '#0b0904',
  paper: '#e6dcc0',
  paperTab: '#cbb98d',
  ink: '#241f16',
  cream: '#e8d9b0',
  muted: '#9c8f74',
  stampRed: '#9c2b2e',
  stampRedLight: '#b23539',
  stampRedDeep: '#7a1d21',
  stampRedBright: '#c24448',
  inkBlue: '#33506b',
  brass: '#9c8558',
}

export const BG_SPYFALL = `radial-gradient(ellipse 90% 55% at 50% -10%, ${SPYFALL.bgA} 0%, ${SPYFALL.bgB} 58%)`

// Warm desk-lamp glow at the top of every screen — tinted red for danger (Mole's own views,
// the interrogation/vote screen) or blue for the "location is known and safe" witness views.
export function DeskLampGlow({ tint = 'rgba(232,201,130,.12)', swing = false }: { tint?: string; swing?: boolean }) {
  return (
    <div
      className={swing ? 'spyfall-swing' : ''}
      style={{
        position: 'absolute', top: -40, left: '50%', transform: swing ? undefined : 'translateX(-50%)',
        width: 340, height: 230, pointerEvents: 'none',
        background: `radial-gradient(ellipse 55% 100% at 50% 0%, ${tint}, transparent 70%)`,
        ...(swing ? { marginLeft: -170 } : {}),
      }}
    />
  )
}

// Dust motes drifting in the lamp light — same twinkling-dot technique as BotC's starfield /
// WOE's halftone, just retinted warm amber (with a couple of red-tinted specks).
export function DustMotes() {
  return (
    <div
      className="spyfall-dust"
      style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: [
          'radial-gradient(1px 1px at 14% 10%, rgba(232,217,176,.4), transparent)',
          'radial-gradient(1px 1px at 40% 6%, rgba(232,217,176,.3), transparent)',
          'radial-gradient(1px 1px at 68% 9%, rgba(156,43,46,.35), transparent)',
          'radial-gradient(1px 1px at 88% 13%, rgba(232,217,176,.25), transparent)',
          'radial-gradient(1px 1px at 25% 40%, rgba(232,217,176,.2), transparent)',
          'radial-gradient(1px 1px at 75% 55%, rgba(232,217,176,.25), transparent)',
        ].join(','),
      }}
    />
  )
}

// A manila/index-card surface — replaces the rest of the app's translucent glass panels for
// every info block (location briefing, role card, rules card, list rows). Optional torn-top
// edge for hero cards (not small chips/badges).
export function PaperCard({ children, torn, style, className }: {
  children: ReactNode; torn?: boolean; style?: CSSProperties; className?: string
}) {
  return (
    <div
      className={`spyfall-paper-grain spyfall-dossier-shadow ${torn ? 'spyfall-torn-top' : ''} ${className ?? ''}`}
      style={{ background: SPYFALL.paper, borderRadius: torn ? '0 8px 8px 8px' : 6, ...style }}
    >
      {children}
    </div>
  )
}

// A rotated ink-stamp badge — verdicts ("MOLE CAUGHT"), classification marks ("CLASSIFIED"),
// role tags ("HOST"). Always slightly off-angle, never perfectly level.
export function InkStamp({ label, color = SPYFALL.stampRed, rotate = -6, fontSize = 20, style }: {
  label: string; color?: string; rotate?: number; fontSize?: number; style?: CSSProperties
}) {
  return (
    <div style={{
      display: 'inline-block', border: `4px double ${color}`, borderRadius: 6, padding: '8px 18px',
      transform: `rotate(${rotate}deg)`, ...style,
    }}>
      <span style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize, letterSpacing: 2, color }}>{label}</span>
    </div>
  )
}

// A redacted black bar — stands in for hidden information (the Mole's blank location card,
// small "mugshot" placeholders on the vote screen). Not decorative — only where the game
// actually hides something from the viewer.
export function RedactBar({ width = '100%', height = 26, style }: { width?: number | string; height?: number; style?: CSSProperties }) {
  return <div className="spyfall-redact" style={{ width, height, ...style }} />
}

// The folder-tab room code treatment — a small darker-manila tab ("CASE FILE NO.") sitting
// above the paper card holding the actual code.
export function FolderTab({ label }: { label: string }) {
  return (
    <div style={{
      display: 'inline-block', padding: '4px 16px', background: SPYFALL.paperTab, borderRadius: '6px 6px 0 0',
      fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#3a2f1f',
    }}>
      {label}
    </div>
  )
}

// The big rubber-stamp CTA button (Open The Case / Seal The File / Reopen The Case / etc).
export function SpyfallCTA({ label, onClick, disabled, fontSize = 15 }: {
  label: string; onClick?: () => void; disabled?: boolean; fontSize?: number
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full touch-manipulation active:scale-[.97] transition-transform"
      style={{
        height: 52, borderRadius: 3,
        background: disabled ? 'rgba(156,43,46,.25)' : `linear-gradient(145deg, ${SPYFALL.stampRedLight}, ${SPYFALL.stampRedDeep})`,
        color: disabled ? 'rgba(242,230,208,.4)' : '#f2e6d0',
        fontFamily: SPYFALL_FONT_DISPLAY, fontSize, letterSpacing: 1.5,
        border: '1.5px dashed rgba(242,230,208,.4)',
        boxShadow: disabled ? 'none' : `0 8px 22px ${SPYFALL.stampRed}55`,
      }}
    >
      {label}
    </button>
  )
}
