// Last Light's look: deep space, the only colour the Corps' light; War of Light's cream card faces sit in that light
// like artefacts. Cinzel for the oath-like names, Chakra Petch for every number, Figtree for the words.
import type { CSSProperties } from 'react'
import type { WlColour } from '../../data/dcWolCards'
import { WL_COLOURS, wlInfo } from '../../data/dcWolCards'
import type { LlBond } from '../../types/lastLight'
import { CORPS_HEX } from '../dc/wlLook'
import { getGame } from '../../design/games'

const LAMP = getGame('lastLight')!.lamp

export const LL = {
  void: '#08060f',
  nebula: '#1c1030',
  panel: 'rgba(30,19,46,.86)',
  panelSolid: '#1a1029',
  edge: 'rgba(219,166,243,.26)',
  ink: '#f3ebff',
  dim: '#a395bb',
  faint: 'rgba(243,235,255,.12)',
  accent: LAMP.accent,
  foil: LAMP.foil,
  deep: LAMP.deep,
  flame: '#ffe2a0',
  ember: '#ffb84d',
  danger: '#ff5f6f',
  good: '#9ff0b4',
} as const

export const F = {
  disp: "'Cinzel', serif",
  num: "'Chakra Petch', system-ui, sans-serif",
  body: "'Figtree', system-ui, sans-serif",
} as const

/** Each seat's own light (tokens, Bond fills): not a Corps colour, so it never reads as one. */
export const SEAT = ['#ffd36a', '#7fd6ff', '#ff8fbd', '#a6f0a0'] as const
export const seatLight = (i: number) => SEAT[((i % 4) + 4) % 4]

/** A Corps' light (the strong colour); White and Black lifted so they glow on the dark. */
export function corpsLight(c: WlColour | undefined): string {
  if (!c) return LL.accent
  if (c === 'black') return '#8a7aa0'
  if (c === 'indigo') return '#7d79e0'
  return CORPS_HEX[c as keyof typeof CORPS_HEX]?.hex ?? LL.accent
}
export const corpsName = (c: WlColour) => WL_COLOURS[c]?.name ?? c
/** A card's (or foe's) Corps, if it has one. */
export const corpsOfId = (id: string): WlColour | undefined => wlInfo(id.split('#')[0])?.colour

/** A Bond's short name. */
export function bondName(b: LlBond): string {
  switch (b.k) {
    case 'will': return 'Will'
    case 'champion': return 'Champion'
    case 'light': return b.colour ? corpsName(b.colour) : 'Light'
    case 'spectrum': return 'Spectrum'
    case 'madness': return 'Madness'
    case 'undying': return 'Undying'
    case 'devour': return 'Devour'
    case 'resurrect': return 'Resurrect'
    case 'mill': return 'Mill'
    case 'delirium': return 'Delirium'
    case 'tithe': return 'Tithe'
    case 'strike': return 'Strike'
    case 'raid': return 'Raid'
  }
}

/** What a Bond asks, in a sentence (n: the number for this table). */
export function bondAsk(b: LlBond, n: number): string {
  const one = b.who === 'one'
  const pl = (k: number, w: string, ws = w + 's') => `${k} ${k === 1 ? w : ws}`
  switch (b.k) {
    case 'will': return b.lessPerColour ? `Make ${n} Power together this round, ${b.lessPerColour} less for each colour you play` : `Make ${n} Power together this round`
    case 'champion': return `One of you makes ${n} Power on their own this round`
    case 'light': return `Play ${pl(n, 'card')} of ${b.colour ? corpsName(b.colour) : ''} light this round`
    case 'spectrum': return `Play ${n} different colours between you this round`
    case 'madness': return `Set off Madness ${pl(n, 'time')} this round`
    case 'undying': return `Play ${pl(n, 'card')} from your discard piles with Undying`
    case 'devour': return `Devour ${pl(n, 'time')} this round`
    case 'resurrect': return `Resurrect ${pl(n, 'card')} this round`
    case 'mill': return `${n === 1 ? 'One of you reaches' : `${n} of you reach`} Mill ${b.at ?? 4} this round`
    case 'delirium': return `${n === 1 ? 'One of you has' : `${n} of you have`} Delirium ${b.at ?? 4}`
    case 'tithe': return `${n === 1 ? 'One of you has' : `${n} of you have`} Tithe ${b.at ?? 8}`
    case 'strike': return `Play ${pl(n, 'Attack card')} at him${one ? ', one of you' : ''}`
    case 'raid': return `Pour ${n} Power into him; it adds up across rounds`
  }
}

/** A Bond's light: its Corps for a colour Bond, the lantern's violet otherwise. */
export const bondLight = (b: LlBond) => (b.k === 'light' ? corpsLight(b.colour) : b.k === 'spectrum' ? '#ffffff' : LL.accent)

export const glass = (extra: CSSProperties = {}): CSSProperties => ({
  background: LL.panel, boxShadow: `inset 0 0 0 1px ${LL.edge}`, borderRadius: 14, ...extra,
})

/** The run's sky: a nebula over the void with a starfield (ll.css draws the stars). */
export const SKY: CSSProperties = {
  background: `radial-gradient(120% 70% at 50% 18%, #2a1642 0%, ${LL.nebula} 38%, ${LL.void} 82%)`,
  color: LL.ink, fontFamily: F.body,
}

export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
