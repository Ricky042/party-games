// The crowd's eight emotes (decision 639): a word and a small drawing each, on a 24 grid. DC draws them as newsstand
// bursts (its own colours, Bangers); every other game uses its lamp. `glyph(fill, ink)` is SVG markup for a 24 × 24 box.
import { CROWD_EMOTES } from '../../hooks/talkStore'
import type { CrowdEmote } from '../../hooks/talkStore'

export interface CrowdArtEntry {
  label: string
  /** the shout on the chip */
  word: string
  /** the burst's colour in DC */
  color: string
  glyph: (fill: string, ink: string) => string
}

const S = (ink: string, w = 1.6) => `stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
function burst(n: number, ro: number, ri: number, cx = 12, cy = 12): string {
  const p: string[] = []
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = (-90 + i * 180 / n) * Math.PI / 180; p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)) }
  return p.join(' ')
}
const face = (fill: string, ink: string) => `<circle cx="12" cy="12" r="9.5" fill="${fill}" ${S(ink)}/>`

export const CROWD_ART: Record<CrowdEmote, CrowdArtEntry> = {
  pow: { label: 'Pow', word: 'POW!', color: '#f4cd4b',
    glyph: (f, k) => `<polygon points="${burst(8, 11.5, 6)}" fill="${f}" ${S(k)}/><polygon points="${burst(8, 5.2, 2.6)}" fill="${k}" opacity=".18"/>` },
  wow: { label: 'Wow', word: 'WOW!', color: '#f7a64a',
    glyph: (f, k) => `${face(f, k)}<circle cx="8.6" cy="9.6" r="1.3" fill="${k}"/><circle cx="15.4" cy="9.6" r="1.3" fill="${k}"/><ellipse cx="12" cy="16" rx="2.4" ry="3" fill="${k}"/><path d="M6.5 5.6 Q8.6 4.2 10.7 5.2 M13.3 5.2 Q15.4 4.2 17.5 5.6" fill="none" ${S(k, 1.3)}/>` },
  haha: { label: 'Ha ha', word: 'HA HA!', color: '#f4cd4b',
    glyph: (f, k) => `${face(f, k)}<path d="M6.6 10.6 Q8.6 7.8 10.6 10.6 M13.4 10.6 Q15.4 7.8 17.4 10.6" fill="none" ${S(k)}/><path d="M6.8 14 Q12 15 17.2 14 Q16.4 20 12 20 Q7.6 20 6.8 14Z" fill="${k}" ${S(k, 1)}/><path d="M9.6 18 Q12 16.6 14.4 18" fill="none" stroke="${f}" stroke-width="1.3" stroke-linecap="round"/>` },
  oof: { label: 'Oof', word: 'OOF.', color: '#8cc0ea',
    glyph: (f, k) => `${face(f, k)}<path d="M6.8 8.2 L10.2 11.6 M10.2 8.2 L6.8 11.6 M13.8 8.2 L17.2 11.6 M17.2 8.2 L13.8 11.6" fill="none" ${S(k, 1.5)}/><path d="M7.6 17 Q9.8 14.8 12 17 Q14.2 19.2 16.4 17" fill="none" ${S(k, 1.5)}/>` },
  gg: { label: 'GG', word: 'GG!', color: '#9ad46f',
    glyph: (f, k) => `<rect x="2.5" y="4.5" width="19" height="15" rx="5" fill="${f}" ${S(k)}/><text x="12" y="16.2" text-anchor="middle" font-family="Bangers, system-ui, sans-serif" font-size="12.5" letter-spacing=".5" fill="${k}">GG</text>` },
  clutch: { label: 'Clutch', word: 'CLUTCH!', color: '#ef6b4e',
    glyph: (f, k) => `<path d="M7 20 L7.6 14 Q4.6 13.4 4.8 10.2 Q5 8.6 6.4 8.4 L6.6 6.6 Q7.2 5.2 8.8 5.6 Q9.6 4.4 11.2 4.8 Q12.6 4 13.8 5.2 Q16.2 5 17 7 Q19.2 7.6 19.2 10.2 L18.2 14.6 L17.4 20Z" fill="${f}" ${S(k)}/><path d="M9 8.6 L9 12 M12 8.2 L12 11.8 M15 8.8 L15 12" fill="none" ${S(k, 1.3)}/>` },
  boo: { label: 'Boo', word: 'BOO!', color: '#c9b6ec',
    glyph: (f, k) => `<path d="M5 3.8 L9.6 3.8 L9.6 13.4 L5 13.4Z" fill="${k}" opacity=".85"/><path d="M10.6 4 L18 4 Q20 4 20 6 L19 12 Q18.6 13.8 17 13.8 L14.6 13.8 L15.4 17.4 Q15.6 20.4 13 20.4 Q11.4 20.4 11.2 18.4 L10.6 13.6Z" fill="${f}" ${S(k)}/>` },
  popcorn: { label: 'Popcorn', word: 'CORN!', color: '#f28ab8',
    glyph: (f, k) => `<circle cx="8" cy="7.4" r="3.2" fill="#fff6d8" ${S(k, 1.3)}/><circle cx="12.4" cy="5.8" r="3.4" fill="#fff6d8" ${S(k, 1.3)}/><circle cx="16.4" cy="8" r="3" fill="#fff6d8" ${S(k, 1.3)}/><path d="M5.6 9.6 L18.4 9.6 L16.8 20.6 L7.2 20.6Z" fill="${f}" ${S(k)}/><path d="M9.6 9.8 L10 20.4 M12 9.8 L12 20.4 M14.4 9.8 L14 20.4" fill="none" stroke="${k}" stroke-width="1.1" opacity=".5"/>` },
}

export const crowdArt = (e: CrowdEmote): CrowdArtEntry => CROWD_ART[e]
export { CROWD_EMOTES }
