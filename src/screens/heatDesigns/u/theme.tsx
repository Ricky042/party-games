// Designs U and V: the two painted worlds. USA is "Maple Pass at dusk"; Great Britain is "Ginkgo Valley at dawn". Everything
// that differs between them (palette, scenery, wordmark, surfaces) is one Theme; the components take it from context.
import { createContext, useContext, type CSSProperties } from 'react'

export type TrackId = 'usa' | 'gb'

export interface Theme {
  id: TrackId
  name: string; sub: string; mood: string
  /** the colour of the track: maple red / ginkgo gold */
  accent: string; accentLit: string; tag: string
  lacq: string; lacqLit: string; lacqDeep: string
  eyebrow: string; soft: string; glowRGB: string
  washiTop: string; washi: string; washiDeep: string; ink: string; inkSoft: string; fibre: string
  tray: string; trayEdge: string
  sky: string; ground: string; night: string
  leaves: string[]; leafKinds: ('maple' | 'ginkgo')[]
  mistRGB: string
  /** the heat/danger colour: the same vermilion in both */
  hot: string
  woodgrain: string
}

const silk = 'repeating-linear-gradient(0deg, rgba(160,210,255,.04) 0 1px, transparent 1px 5px), repeating-linear-gradient(90deg, rgba(160,210,255,.025) 0 1px, transparent 1px 9px)'
const grain = 'repeating-linear-gradient(92deg, rgba(255,170,130,.045) 0 1px, transparent 1px 6px), repeating-linear-gradient(88deg, rgba(0,0,0,.08) 0 2px, transparent 2px 11px)'

export const THEMES: Record<TrackId, Theme> = {
  usa: {
    id: 'usa', name: 'Maple Pass', sub: 'at dusk', mood: 'Red maples, lantern light and a low orange sun',
    accent: '#C8321F', accentLit: '#FF8A5C', tag: '#B3261E',
    lacq: '#3B0F14', lacqLit: '#6A1D22', lacqDeep: '#1C0709',
    eyebrow: '#F3A890', soft: '#E8B9A0', glowRGB: '255,170,90',
    washiTop: '#FFF6E2', washi: '#F7EBD0', washiDeep: '#E6D2A6', ink: '#1D1626', inkSoft: '#5B4757', fibre: 'rgba(120,80,30,.05)',
    tray: 'linear-gradient(180deg, #14060A, #2E0F15)', trayEdge: 'rgba(232,190,100,.45)',
    sky: 'linear-gradient(180deg, #081826 0%, #123246 22%, #3D3E7C 48%, #A4578F 70%, #F08C93 88%, #FFC48A 100%)',
    ground: 'linear-gradient(180deg, #5E4A78 0%, #2E3E64 14%, #17303F 42%, #0E1E2C 78%, #0A1520 100%)', night: '#0B1F2E',
    leaves: ['#C8321F', '#E04A2C', '#E8782A', '#F2B83A', '#B3261E', '#D95F2A', '#F7D452'], leafKinds: ['maple', 'maple', 'ginkgo'],
    mistRGB: '246,196,214', hot: '#E2412B', woodgrain: grain,
  },
  gb: {
    id: 'gb', name: 'Ginkgo Valley', sub: 'at dawn', mood: 'Golden ginkgo, a temple village and cold blue morning mist',
    accent: '#E0A52A', accentLit: '#FFE58A', tag: '#2D6A8E',
    lacq: '#12304A', lacqLit: '#235678', lacqDeep: '#08182A',
    eyebrow: '#A9D6E6', soft: '#B9D0DC', glowRGB: '255,214,150',
    washiTop: '#FBF8EC', washi: '#EEF0DE', washiDeep: '#CFDBC6', ink: '#14263A', inkSoft: '#4A6070', fibre: 'rgba(70,110,100,.06)',
    tray: 'linear-gradient(180deg, #06121E, #0F2A40)', trayEdge: 'rgba(232,200,120,.5)',
    sky: 'linear-gradient(180deg, #5E8EB8 0%, #8FB4CF 26%, #C4D6E0 50%, #F0DCD2 70%, #FFE2BC 88%, #FFF0CC 100%)',
    ground: 'linear-gradient(180deg, #D2DCC8 0%, #98BCA2 12%, #5E9284 40%, #3E6E6E 76%, #2C565C 100%)', night: '#0E2A3A',
    leaves: ['#F7D452', '#F2B83A', '#FFE58A', '#E8A92A', '#FFD86A', '#D9962A', '#FFF0A0'], leafKinds: ['ginkgo', 'ginkgo', 'ginkgo', 'maple'],
    mistRGB: '232,242,250', hot: '#E2412B', woodgrain: silk,
  },
}

export const ThemeCtx = createContext<Theme>(THEMES.usa)
export const useT = () => useContext(ThemeCtx)

export const FD = `'Cinzel', 'Forum', 'Figtree', serif`
export const FL = `'Barlow Condensed', 'Archivo Narrow', 'Figtree', system-ui, sans-serif`
export const FN = `'Bodoni Moda', 'Libre Caslon Display', serif`
export const FU = `'Figtree', system-ui, sans-serif`
export const CREAM = '#FFF6E2'
export const BRASS = '#D4A94E', BRASS_LIT = '#FBE6A2', BRASS_DEEP = '#7A5A18'

export const lacquerOf = (t: Theme): CSSProperties => ({
  background: `linear-gradient(172deg, rgba(255,255,255,.16) 0, rgba(255,255,255,0) 22%), ${t.woodgrain}, radial-gradient(130% 110% at 20% 0%, ${t.lacqLit}, ${t.lacq} 50%, ${t.lacqDeep})`,
  borderRadius: 16, color: CREAM,
  boxShadow: `0 4px 0 ${t.lacqDeep}, 0 14px 26px rgba(6,10,30,.55), inset 0 1.5px 0 rgba(255,255,255,.3), inset 0 -10px 18px rgba(0,0,0,.35)`,
})
export const washiOf = (t: Theme): CSSProperties => ({
  background: `repeating-linear-gradient(17deg, ${t.fibre} 0 1px, transparent 1px 5px), repeating-linear-gradient(-63deg, ${t.fibre} 0 1px, transparent 1px 7px), radial-gradient(130% 100% at 22% 0%, ${t.washiTop}, ${t.washi} 55%, ${t.washiDeep})`,
  borderRadius: 14, color: t.ink,
  boxShadow: `0 3px 0 ${t.id === 'usa' ? 'rgba(90,50,20,.5)' : 'rgba(30,60,70,.5)'}, 0 12px 22px rgba(6,10,30,.45), inset 0 0 0 1.5px ${t.id === 'usa' ? 'rgba(180,130,60,.4)' : 'rgba(100,150,140,.45)'}`,
})
export const chipOf = (t: Theme): CSSProperties => ({
  ...lacquerOf(t), borderRadius: 99, padding: '5px 10px', display: 'flex', alignItems: 'center', gap: 6,
  boxShadow: `0 3px 0 ${t.lacqDeep}, 0 8px 14px rgba(6,10,30,.5), inset 0 1px 0 rgba(255,255,255,.28), inset 0 0 0 1px rgba(232,190,100,.4)`,
})
export const eyebrowOf = (t: Theme, size = 11): CSSProperties => ({ fontFamily: FD, fontWeight: 700, letterSpacing: 1.6, textTransform: 'uppercase', fontSize: size, color: t.eyebrow })
export const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
export const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
export const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
