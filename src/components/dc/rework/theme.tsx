// The Rework's own look, "Direct Edition" (design_handoff_rework/README.md §1): the DC game's Newsstand reworked as a
// 1980s direct-market comic. Blue-black ink, cool paper with a 45° line screen, Barlow Condensed for names and numbers,
// a cobalt masthead, chrome for flipped cards, and the six power sources. The Rework's screens are wrapped in RwTheme,
// which sets the DC tokens' custom properties (tokens.ts), so every shared piece takes these tones; the base set and
// Justice League Dark never are.
import { createContext, useContext } from 'react'
import type React from 'react'

export const rw = {
  ink: '#1a1b2b',
  paper: '#ebe8df',
  card: '#f8f5ec',
  white: '#ffffff',
  gold: '#f4cd4b',
  cobalt: '#2337a8',
  cobaltDeep: '#141d5e',
  chrome: '#c9cde0',
  /** a back face's ground, inside its source frame */
  flip: '#1a1b2b',
  alarm: '#d02d27',
  alarmDark: '#c51f1c',
  stamp: '#b30006',
  villain: '#8c3287',
  muted: '#4e4c5c',
  mutedOnInk: '#d9d8e3',
} as const

/** Tints of the chips in front of you (README §2.4): Location green, Deployed cyan, Ritual magenta. */
export const chipTint = { loc: '#e2efe5', dep: '#e3f2f7', rit: '#f5e6ef' } as const

/** Type: `display` Barlow Condensed 800 italic (names, titles, buttons, labels); `num` the same family upright
 *  (numbers, 600/700/800); `body` Archivo Narrow; `shout` Bangers for sound words and takeover shouts only. */
export const rwFont = {
  display: "'Barlow Condensed', system-ui, sans-serif",
  body: "'Archivo Narrow', system-ui, sans-serif",
  shout: "'Bangers', system-ui, sans-serif",
} as const

/** Barlow 800 italic, uppercase: a name, a title, a button. */
export const disp = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  fontFamily: rwFont.display, fontWeight: 800, fontStyle: 'italic', fontSize: size, lineHeight: 1, textTransform: 'uppercase', letterSpacing: '.005em', ...extra,
})
/** Barlow 800 upright: a number in a box. */
export const num = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  fontFamily: rwFont.display, fontWeight: 800, fontSize: size, lineHeight: 1, ...extra,
})
/** Archivo Narrow. */
export const body = (size: number, weight = 600, extra: React.CSSProperties = {}): React.CSSProperties => ({
  fontFamily: rwFont.body, fontWeight: weight, fontSize: size, lineHeight: 1.25, ...extra,
})
/** A shout: Bangers, gold, a 2 px ink stroke and a 4/4 ink shadow. */
export const shout = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  fontFamily: rwFont.shout, fontWeight: 400, fontSize: size, lineHeight: 0.9, letterSpacing: '.03em', color: rw.gold,
  WebkitTextStroke: (size >= 40 ? 2 : 1.5) + 'px ' + rw.ink, textShadow: (size >= 40 ? 4 : 3) + 'px ' + (size >= 40 ? 4 : 3) + 'px 0 ' + rw.ink, paintOrder: 'stroke fill', ...extra,
})

/** The paper ground and the ink ground, each with its line screen. */
export const rwGround = {
  paper: { background: rw.paper, backgroundImage: 'repeating-linear-gradient(45deg, rgba(26,27,43,.045) 0 1px, transparent 1px 5px)' },
  ink: { background: rw.ink, backgroundImage: 'repeating-linear-gradient(45deg, rgba(248,245,236,.05) 0 1px, transparent 1px 5px)' },
} as const

/** Safe areas (README §1.4, call 20): the notch + 5, at least 28; the bar's foot the home indicator + 6, at least 12. */
export const rwSafeTop = 'max(28px, calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 5px))'
export const rwSafeBottom = 'max(12px, calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 6px))'

/** The DC tokens' custom properties, set to Direct Edition. */
export const RW_VARS = {
  '--dc-ink': rw.ink,
  '--dc-newsprint': rw.paper,
  '--dc-card': rw.card,
  '--dc-muted': rw.muted,
  '--dc-muted-on-ink': rw.mutedOnInk,
  '--dc-display': "'RW Display'",
  '--dc-paper-screen': rwGround.paper.backgroundImage,
  '--dc-paper-size': 'auto',
  '--dc-ink-screen': rwGround.ink.backgroundImage,
  '--dc-ink-size': 'auto',
  '--dc-ground-dash': 'rgba(26,27,43,.45)',
} as React.CSSProperties

/** True inside the Rework's screens: the frame, the bar and the shared pieces read it. */
export const DcDirect = createContext(false)
export const useDcDirect = () => useContext(DcDirect)

/** Wraps a Rework screen in Direct Edition (nothing changes when `on` is false). */
export function RwTheme({ on = true, children }: { on?: boolean; children: React.ReactNode }) {
  if (!on) return <>{children}</>
  return (
    <div data-rw-theme style={{ display: 'contents', ...RW_VARS }}>
      <DcDirect.Provider value>{children}</DcDirect.Provider>
    </div>
  )
}
