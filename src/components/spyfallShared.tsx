// Spyfall's own noir case-file design system — distinct from BotC's gothic gold/Cinzel and
// What On Earth's pulp-comic Bungee/Baloo 2. See design_handoff_party_games/HANDOFF_spyfall.md
// for the full visual spec (desk-lamp-lit interrogation room, manila paper cards instead of
// translucent glass, rubber-stamp verdicts, redacted bars standing in for hidden information).
import type { CSSProperties, ReactNode } from 'react'
import { PrimaryButton } from '../design/components'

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

// Unified design step 3: Spyfall sits on its lamp table. The desk-lamp glow and dust motes
// are gone (flat tables, no ambient motion); these stay as no-ops until the Spyfall rebuild.
export const BG_SPYFALL = 'var(--pg-table)'

export function DeskLampGlow(_props: { tint?: string; swing?: boolean }) {
  return null
}

export function DustMotes() {
  return null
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
// Unified design step 3: the primary action is the shared Highlighter button in every game.
export function SpyfallCTA({ label, onClick, disabled }: {
  label: string; onClick?: () => void; disabled?: boolean; fontSize?: number
}) {
  return <PrimaryButton label={label} onClick={onClick} disabled={disabled} />
}
