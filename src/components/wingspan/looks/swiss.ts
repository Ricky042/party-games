// Look 9: Swiss / International Style. Paper and black with one signal orange-red, a visible grid, no shadows,
// no gradients, no rounded corners, a neo-grotesk face, big numerals, tiny tracked labels, black bar buttons.
import type { WingspanLook, Colors } from '../looks'

const K = '#111111', PAPER = '#F4F3EF', ACC = '#D02A08', W = '#FFFFFF'
const c: Colors = {
  shell: ACC, shellDeep: K, shellHi: ACC,
  glass: PAPER, glassRaised: W, glassLine: K,
  glow: ACC, glowDim: '#444444', ink: K, inkDim: '#4A4A4A', paper: W, warn: K,
  well: '#E9E8E2', wellB: '#E9E8E2', banner: W, disabledBg: '#E4E3DD', disabledInk: '#555555',
  onGlow: W, outline: K, eggFill: W, dotRing: K, catchInk: ACC,
}
const UI = "'Inter Tight', 'Helvetica Neue', Arial, sans-serif"
const GRO = "'Space Grotesk', 'Inter Tight', 'Helvetica Neue', Arial, sans-serif"
const line = 'rgba(17,17,17,.09)'

export const swiss: WingspanLook = {
  id: 'swiss', name: 'Swiss Grid', blurb: 'International Style: paper, black, one orange-red, a strict grid, huge numerals.',
  c,
  font: { ui: UI, dot: GRO, head: GRO },
  food: { invertebrate: '#6A6A6A', seed: '#B5B5AD', fish: '#FFFFFF', fruit: ACC, rodent: '#D9D8D0', any: '#F4F3EF' },
  s: {
    screenBg: PAPER,
    screenOverlay: {
      backgroundImage: `linear-gradient(${ACC}, ${ACC}), linear-gradient(90deg, ${line} 1px, transparent 1px), linear-gradient(${line} 1px, transparent 1px)`,
      backgroundSize: '56px 6px, 24px 24px, 24px 24px', backgroundRepeat: 'no-repeat, repeat, repeat', backgroundPosition: '12px 0, 0 0, 0 0',
    },
    r: 0, bw: 1, dz: 0.95, capScale: 0.68, capCase: 'uppercase', slotBorder: 'solid',
    btn: {
      family: UI, radius: 0, prefix: '',
      base: { fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase', fontSize: 13 },
      shell: { background: K, color: W, border: `1px solid ${K}`, boxShadow: 'none' },
      glass: { background: W, color: K, border: `1.5px solid ${K}`, boxShadow: 'none' },
      ghost: { background: 'transparent', color: K, border: `1px solid ${K}` },
      disabled: { background: c.disabledBg, color: c.disabledInk, border: '1px dashed #777777', boxShadow: 'none' },
    },
    tag: {
      base: { borderRadius: 0, letterSpacing: '.16em', fontWeight: 700 },
      you: { background: K, color: W, border: `1px solid ${K}` },
      turn: { background: ACC, color: W, border: `1px solid ${ACC}` },
      host: { background: 'transparent', color: K, border: `1px solid ${K}` },
      away: { background: 'transparent', color: K, border: `1px dashed ${K}` },
      win: { background: ACC, color: W, border: `1px solid ${ACC}` },
    },
    sheet: {
      scrim: 'rgba(17,17,17,.55)',
      panel: { background: PAPER, borderRadius: 0, borderTop: `8px solid ${K}`, boxShadow: 'none' },
      title: { fontFamily: GRO, fontSize: 24, fontWeight: 700, letterSpacing: '-.01em', color: K, textTransform: 'uppercase' },
      titlePrefix: '',
      close: { background: K, color: W, border: `1px solid ${K}`, borderRadius: 0 },
    },
    ball: 'block', rule: K, cursor: false, meters: false, tagDot: false, itemBg: K, itemEdge: K, itemInk: W,
    fx: { panel: 'none', code: `inset 0 0 0 1px ${K}`, codeText: 'none', winText: 'none' },
    markStroke: 1.6, capTrack: '.2em',
  },
  card: {
    kind: 'grid', boxed: true,
    frame: (em, hair, selected) => ({
      borderRadius: 0, background: W, padding: `${em * 0.5}px`, gap: em * 0.35,
      border: `${Math.max(1, hair)}px solid ${K}`, borderTop: `${em * 0.7}px solid ${selected ? ACC : K}`,
      boxShadow: selected ? `inset 0 0 0 ${Math.max(2, em * 0.2)}px ${ACC}` : 'none',
    }),
    window: (_em, hair) => ({ borderRadius: 0, background: '#E9E8E2', border: `${hair}px solid ${K}` }),
    plate: (em, hair) => ({ borderTop: `${hair}px solid ${K}`, padding: `${em * 0.25}px 0 0` }),
    costBg: 'rgba(255,255,255,.94)',
    badge: (em, _h, full) => ({ background: W, color: K, border: 'none', borderRadius: 0, fontSize: em * (full ? 3.3 : 2.5), fontWeight: 700, letterSpacing: '-.04em', padding: `0 ${em * 0.25}px`, paddingTop: 0 }),
    chip: (_color, em, full) => ({ background: W, color: K, fontWeight: 700, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.06}px ${em * 0.3}px`, borderRadius: 0, letterSpacing: '.06em', border: `${Math.max(1, em * 0.1)}px solid ${K}` }),
    nameFont: 'ui', nameScale: 1, nameTrack: '-.01em', nameCw: 0.5, nameShadow: 'none', tilt: false, tape: false, stars: false, sheen: false,
  },
}
