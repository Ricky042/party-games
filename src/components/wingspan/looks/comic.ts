// Look 8: Pop-art Comic Book. Ben-Day halftone, thick black outlines, flat loud primaries, panel cards with a
// caption box, burst points badge, skewed sticker buttons with hard offset shadows, an onomatopoeia stamp.
import type { WingspanLook, Colors } from '../looks'

const K = '#111111', Y = '#FFD91F', R = '#E3202B', B = '#0B2A9E', P = '#FF2E93'
const c: Colors = {
  shell: R, shellDeep: '#8E0F18', shellHi: '#FF5560',
  glass: Y, glassRaised: '#FFFFFF', glassLine: K,
  glow: B, glowDim: '#0B2A9E', ink: K, inkDim: '#3A3A3A', paper: '#FFFFFF', warn: '#8A2B00',
  well: '#FFE65C', wellB: '#FFEE8A', banner: '#FFFFFF', disabledBg: '#DADADA', disabledInk: '#3A3A3A',
  onGlow: '#FFFFFF', outline: K, eggFill: '#FFFFFF', dotRing: K, catchInk: B,
}
const UI = "'Comic Neue', 'Patrick Hand', system-ui, sans-serif"
const BANG = "'Bangers', 'Luckiest Guy', system-ui, sans-serif"
const LUCKY = "'Luckiest Guy', 'Bangers', system-ui, sans-serif"
const svg = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`
const starPts = (n: number, ro: number, ri: number) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (Math.PI * i) / n - Math.PI / 2, r = i % 2 ? ri : ro
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`
}).join(' ')
const burst = (fill: string) => svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${starPts(11, 48, 35)}" fill="${fill}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/></svg>`)
/** a Ben-Day dot layer as an image (set backgroundSize beside it) */
const dotImg = (col: string, size: number) => `radial-gradient(circle, ${col} ${size * 0.2}px, transparent ${size * 0.26}px)`
const hard = (n: number) => `${n}px ${n}px 0 ${K}`

export const comic: WingspanLook = {
  id: 'comic', name: 'Comic Book', blurb: 'Pop-art panels: halftone dots, thick outlines, loud primaries, burst badges.',
  c,
  font: { ui: UI, dot: BANG, head: LUCKY },
  food: { invertebrate: '#FFD91F', seed: '#2FBF4A', fish: '#1FA3FF', fruit: '#FF2E93', rodent: '#8A3FFC', any: '#FFFFFF' },
  s: {
    screenBg: Y,
    screenOverlay: { backgroundImage: `${dotImg('rgba(227,32,43,.28)', 10)}, linear-gradient(180deg, transparent 70%, rgba(227,32,43,.12) 100%)`, backgroundSize: '10px 10px, 100% 100%' },
    r: 0.5, bw: 3, dz: 1, capScale: 1.1, capCase: 'uppercase', slotBorder: 'solid',
    btn: {
      family: UI, radius: 4, prefix: '',
      base: { fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', fontSize: 15 },
      shell: { background: R, color: '#FFFFFF', border: `3px solid ${K}`, boxShadow: hard(4), transform: 'rotate(-1deg) skewX(-5deg)' },
      glass: { background: '#FFFFFF', color: K, border: `3px solid ${K}`, boxShadow: hard(4), transform: 'rotate(0.6deg) skewX(-5deg)' },
      ghost: { background: 'transparent', color: K, border: `2.5px dashed ${K}` },
      disabled: { background: c.disabledBg, color: c.disabledInk, border: `3px dashed ${c.inkDim}`, boxShadow: 'none', transform: 'none' },
    },
    tag: {
      base: { borderRadius: 2, border: `2px solid ${K}`, fontWeight: 800, letterSpacing: '.06em' },
      you: { background: '#FFFFFF', color: K },
      turn: { background: R, color: '#FFFFFF', transform: 'rotate(-3deg)' },
      host: { background: '#FFFFFF', color: c.inkDim },
      away: { background: '#FFFFFF', color: c.warn, borderStyle: 'dashed' },
      win: { background: P, color: K, transform: 'rotate(-4deg)' },
    },
    sheet: {
      scrim: 'rgba(17,17,17,.62)',
      panel: { backgroundColor: '#FFFFFF', backgroundImage: dotImg('rgba(31,163,255,.3)', 9), backgroundSize: '9px 9px', borderRadius: 0, borderTop: `5px solid ${K}`, boxShadow: `0 -5px 0 ${R}` },
      title: { fontFamily: LUCKY, fontSize: 24, letterSpacing: '.03em', color: R, textTransform: 'uppercase', textShadow: `2px 2px 0 ${K}` },
      titlePrefix: 'POW! ',
      close: { background: Y, color: K, border: `3px solid ${K}`, borderRadius: 3, boxShadow: hard(2) },
    },
    ball: 'burst', rule: K, cursor: false, meters: false, tagDot: false, itemBg: B, itemEdge: K, itemInk: '#FFFFFF',
    fx: { panel: hard(3), code: `${hard(5)}, inset 0 0 0 3px #FFFFFF`, codeText: `3px 3px 0 ${R}`, winText: `3px 3px 0 ${K}` },
    markStroke: 2.2,
  },
  card: {
    kind: 'panel', boxed: true,
    frame: (em, hair, selected) => ({
      borderRadius: em * 0.2, background: '#FFFFFF', padding: `${em * 0.5}px`, gap: em * 0.35,
      border: `${Math.max(2.5, hair * 2.4)}px solid ${K}`,
      boxShadow: selected ? `0 0 0 ${em * 0.3}px ${R}, ${em * 0.5}px ${em * 0.5}px 0 ${em * 0.3}px ${K}` : `${em * 0.4}px ${em * 0.4}px 0 ${K}`,
    }),
    window: (em, hair, main) => ({ borderRadius: 0, border: `${Math.max(2, hair * 2)}px solid ${K}`, backgroundColor: main, backgroundImage: dotImg('rgba(17,17,17,.28)', Math.max(4, em * 0.7)), backgroundSize: `${Math.max(4, em * 0.7)}px ${Math.max(4, em * 0.7)}px` }),
    plate: (em, hair) => ({ background: '#FFF3A0', border: `${Math.max(2, hair * 1.8)}px solid ${K}`, padding: `${em * 0.25}px ${em * 0.5}px ${em * 0.3}px`, boxShadow: `${em * 0.2}px ${em * 0.2}px 0 ${K}` }),
    costBg: 'rgba(255,255,255,.92)',
    badge: (em, _h, full) => ({ background: `${burst(Y)} center / 100% 100% no-repeat`, color: K, border: 'none', borderRadius: 0, fontSize: em * (full ? 2.2 : 1.9), minWidth: em * (full ? 3 : 2.5), paddingTop: em * 0.15 }),
    chip: (color, em, full) => ({ background: '#FFFFFF', color: K, fontWeight: 700, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.06}px ${em * 0.4}px ${em * 0.06}px ${em * 0.85}px`, borderRadius: 1, letterSpacing: '.02em', border: `${Math.max(1.5, em * 0.16)}px solid ${K}`, boxShadow: `inset ${em * 0.45}px 0 0 ${color}` }),
    nameFont: 'head', nameScale: 1.0, nameTrack: '.03em', nameCw: 0.55, nameShadow: 'none', tilt: true, tape: false, stars: false, sheen: false,
    deco: (em, w, full) => (full || w >= 76)
      ? { layers: [], stamp: { text: full ? 'POW!' : 'ZAP!', style: { right: em * 0.5, bottom: em * (full ? 8.5 : 5.2), transform: 'rotate(-8deg)', background: Y, color: K, border: `${Math.max(1.5, em * 0.18)}px solid ${K}`, padding: `0 ${em * 0.4}px`, fontFamily: BANG, fontSize: Math.max(9, em * (full ? 1.7 : 1.3)), letterSpacing: '.06em', lineHeight: 1.15, zIndex: 2 } } }
      : { layers: [] },
  },
}
