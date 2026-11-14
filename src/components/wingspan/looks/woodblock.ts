// Look 6: Ukiyo-e woodblock print. Washi cream, indigo, vermilion, thick black key-lines, seigaiha wave bands,
// hanko seal stamps, title cartouches, brush display type with a quiet serif body.
import type { WingspanLook, Colors } from '../looks'

const INK = '#14110F', WASHI = '#EFE4C8', PAPER = '#F7EFD9', INDIGO = '#1F3A6B', RED = '#C42F22'
const c: Colors = {
  shell: RED, shellDeep: '#7E1810', shellHi: '#DE5A48',
  glass: WASHI, glassRaised: PAPER, glassLine: INK,
  glow: '#A8231A', glowDim: '#2B4C7E', ink: INK, inkDim: '#4A4339', paper: PAPER, warn: '#7A4100',
  well: '#E6D9B8', wellB: '#E1D3AE', banner: '#F3E3B0', disabledBg: '#DDD0AE', disabledInk: '#4A4339',
  onGlow: PAPER, outline: INK, eggFill: '#FBF6E8', dotRing: INK, catchInk: '#7E1810',
}
const BODY = "'Shippori Mincho', 'Hiragino Mincho ProN', Georgia, serif"
const BRUSH = "'Zen Antique', 'Shippori Mincho', Georgia, serif"
const svg = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`
const wave = (col: string) => svg(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><g fill="none" stroke="${col}" stroke-width="1.6"><circle cx="20" cy="20" r="18"/><circle cx="20" cy="20" r="12"/><circle cx="20" cy="20" r="6"/><circle cx="0" cy="10" r="18"/><circle cx="0" cy="10" r="12"/><circle cx="0" cy="10" r="6"/><circle cx="40" cy="10" r="18"/><circle cx="40" cy="10" r="12"/><circle cx="40" cy="10" r="6"/></g></svg>`)
const fibre = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .27  0 0 0 0 .15  0 0 0 .09 0"/></filter><rect width="140" height="140" filter="url(#n)"/></svg>`)
const dbl = (h: number) => `inset 0 0 0 ${h}px ${PAPER}, inset 0 0 0 ${h * 2}px ${INK}`

export const woodblock: WingspanLook = {
  id: 'woodblock', name: 'Woodblock Print', blurb: 'Ukiyo-e: washi paper, indigo and vermilion, key-lines, wave bands, red hanko seals.',
  c,
  font: { ui: BODY, dot: BODY, head: BRUSH },
  food: { invertebrate: '#E9B63A', seed: '#6F9B5A', fish: '#3E7DB8', fruit: '#D4382A', rodent: '#8A5FA0', any: '#F7EFD9' },
  s: {
    screenBg: WASHI,
    screenOverlay: { backgroundImage: `${wave('rgba(31,58,107,.4)')}, ${fibre}`, backgroundSize: '24px 12px, 140px 140px', backgroundRepeat: 'repeat-x, repeat', backgroundPosition: '0 0, 0 0' },
    r: 0.2, bw: 2, dz: 0.95, capScale: 1.05, capCase: 'none', slotBorder: 'solid',
    btn: {
      family: BODY, radius: 2, prefix: '',
      base: { fontWeight: 700, letterSpacing: '.06em' },
      shell: { background: RED, color: PAPER, border: `3px solid ${INK}`, boxShadow: `3px 3px 0 ${INK}` },
      glass: { background: INDIGO, color: PAPER, border: `3px solid ${INK}`, boxShadow: `3px 3px 0 ${INK}` },
      ghost: { background: 'transparent', color: INK, border: `2px solid ${INK}` },
      disabled: { background: c.disabledBg, color: c.disabledInk, border: `2px dashed ${c.inkDim}`, boxShadow: 'none' },
    },
    tag: {
      base: { borderRadius: 2, fontWeight: 800 },
      you: { background: RED, color: PAPER, border: `1.5px solid ${INK}`, transform: 'rotate(-3deg)' },
      turn: { background: INDIGO, color: PAPER, border: `1.5px solid ${INK}` },
      host: { background: 'transparent', color: INK, border: `1.5px solid ${INK}` },
      away: { background: 'transparent', color: c.warn, border: `1.5px dashed ${c.warn}` },
      win: { background: RED, color: PAPER, border: `1.5px solid ${INK}`, transform: 'rotate(-4deg)' },
    },
    sheet: {
      scrim: 'rgba(20,17,15,.55)',
      panel: { backgroundImage: `${wave('rgba(31,58,107,.4)')}, ${fibre}`, backgroundSize: '24px 12px, 140px 140px', backgroundRepeat: 'repeat-x, repeat', backgroundColor: PAPER, borderRadius: 0, borderTop: `4px solid ${INK}`, boxShadow: `0 -3px 0 ${RED}` },
      title: { fontFamily: BRUSH, fontSize: 26, letterSpacing: '.04em', color: c.glow, textTransform: 'none', fontWeight: 400 },
      titlePrefix: '',
      close: { background: PAPER, color: INK, border: `2.5px solid ${INK}`, borderRadius: 2 },
    },
    ball: 'seal', rule: INK, cursor: false, meters: false, tagDot: false, itemBg: INDIGO, itemEdge: INK, itemInk: PAPER,
    fx: { panel: `2px 2px 0 ${INK}`, code: `3px 3px 0 ${INK}, ${dbl(3)}`, codeText: 'none', winText: 'none' },
    markStroke: 2,
  },
  card: {
    kind: 'print', boxed: true,
    frame: (em, hair, selected) => ({
      borderRadius: em * 0.15, background: PAPER, padding: `${em * 0.5}px ${em * 0.5}px ${em * 1.5}px`, gap: em * 0.35,
      border: `${Math.max(2, hair * 2.2)}px solid ${INK}`,
      boxShadow: selected ? `0 0 0 ${em * 0.3}px ${RED}, ${em * 0.3}px ${em * 0.3}px 0 ${em * 0.3}px ${INK}` : `${em * 0.3}px ${em * 0.3}px 0 ${INK}`,
    }),
    window: (_em, hair, main) => ({ borderRadius: 0, border: `${Math.max(1.5, hair * 1.8)}px solid ${INK}`, background: `radial-gradient(ellipse at 50% 85%, ${main}bb 0%, ${main}55 60%, #E9DEC0 100%)` }),
    plate: (em, hair) => ({ background: PAPER, border: `${Math.max(1.5, hair * 1.6)}px solid ${INK}`, boxShadow: `inset 0 0 0 ${hair * 1.2}px ${PAPER}, inset 0 0 0 ${hair * 2.2}px ${RED}`, padding: `${em * 0.3}px ${em * 0.55}px ${em * 0.35}px`, borderRadius: 1 }),
    costBg: 'rgba(247,239,217,.92)',
    badge: (em, hair, full) => ({ background: RED, color: PAPER, border: `${Math.max(1.5, hair * 1.6)}px solid ${INK}`, borderRadius: em * 0.3, fontSize: em * (full ? 2.1 : 1.8), fontWeight: 800, transform: 'rotate(-5deg)', boxShadow: `inset 0 0 0 ${hair * 1.2}px ${RED}, inset 0 0 0 ${hair * 2.3}px ${PAPER}`, paddingTop: em * 0.05 }),
    chip: (color, em, full) => ({ background: PAPER, color: INK, fontWeight: 800, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.06}px ${em * 0.35}px`, borderRadius: 1, letterSpacing: '.02em', border: `${Math.max(1.5, em * 0.14)}px solid ${INK}`, boxShadow: `inset ${em * 0.4}px 0 0 ${color}` , paddingLeft: em * 0.8 }),
    nameFont: 'ui', nameScale: 1, nameTrack: '.01em', nameCw: 0.6, nameShadow: 'none', tilt: false, tape: false, stars: false, sheen: false,
    deco: (em, _w, _full, _main) => ({ layers: [
      { left: 0, right: 0, bottom: 0, height: em * 1.2, backgroundImage: wave('#2B4C7E'), backgroundSize: `${em * 2.4}px ${em * 1.2}px`, backgroundRepeat: 'repeat-x', backgroundColor: '#E9DEC0', borderTop: `${Math.max(1.5, em * 0.18)}px solid ${INK}` },
    ] }),
  },
}
