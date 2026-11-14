// Wingspan Pocket's switchable looks. One WingspanLook is active at a time (module-level `current`, saved in
// localStorage, or chosen by `?look=` on the hash). theme.ts reads the active look through WS / WS_FONT / WS_FOOD,
// so the screens keep their code; ui.tsx, marks.tsx and PokeCard.tsx read the structural tokens (`s`, `card`).
// A look is a restyle only: same layouts, same behaviour.
import { useSyncExternalStore } from 'react'
import type { CSSProperties } from 'react'
import { neon } from './looks/neon'
import { woodblock } from './looks/woodblock'
import { meadow } from './looks/meadow'
import { comic } from './looks/comic'
import { swiss } from './looks/swiss'

export type LookId = 'pokedex' | 'notebook' | 'menu' | 'holo' | 'neon' | 'woodblock' | 'meadow' | 'comic' | 'swiss'
export const LOOK_IDS: LookId[] = ['pokedex', 'notebook', 'menu', 'holo', 'neon', 'woodblock', 'meadow', 'comic', 'swiss']

export interface Colors {
  shell: string; shellDeep: string; shellHi: string
  glass: string; glassRaised: string; glassLine: string
  glow: string; glowDim: string
  ink: string; inkDim: string; paper: string; warn: string
  well: string; wellB: string; banner: string
  disabledBg: string; disabledInk: string
  onGlow: string      // text on a glow-coloured chip
  outline: string     // the dark line round the item marks
  eggFill: string
  dotRing: string     // ring round a mini card's type dot
  catchInk: string    // caption text on the table (CAN CATCH), readable on the screen background
}

type TagKind = 'you' | 'turn' | 'host' | 'away' | 'win'

export interface CardLook {
  kind: 'dex' | 'polaroid' | 'summary' | 'holo' | 'neon' | 'print' | 'wash' | 'panel' | 'grid'
  /** window + name plate laid out in a column (every look but the Pokédex) */
  boxed: boolean
  frame: (em: number, hair: number, selected: boolean, full: boolean, main: string) => CSSProperties
  window: (em: number, hair: number, main: string, full: boolean) => CSSProperties
  plate: (em: number, hair: number, pad: number, full: boolean) => CSSProperties
  costBg: string
  badge: (em: number, hair: number, full: boolean) => CSSProperties
  chip: (color: string, em: number, full: boolean) => CSSProperties
  nameFont: 'ui' | 'head'
  nameScale: number
  /** letter-spacing on the name, and the average glyph width (in em) used to shrink a name to fit */
  nameTrack: string
  nameCw: number
  nameShadow: string
  tilt: boolean
  tape: boolean
  stars: boolean
  sheen: boolean
  /** a gentle bob on the selected card (Meadow) */
  bob?: boolean
  /** optional decoration: absolutely positioned layers on the card frame, and a static stamp word (Comic) */
  deco?: (em: number, w: number, full: boolean, main: string) => { layers: CSSProperties[]; stamp?: { text: string; style: CSSProperties } }
}

export interface Structure {
  screenBg: string
  screenOverlay: CSSProperties
  /** scale for every border radius in the screens */
  r: number
  /** scale for the 1px hairlines round panels */
  bw: number
  /** numerals face size factor (VT323 reads small, so other faces are drawn smaller) */
  dz: number
  /** caption size factor */
  capScale: number
  capCase: 'uppercase' | 'none'
  slotBorder: 'dashed' | 'solid'
  btn: { family: string; radius: number; base: CSSProperties; shell: CSSProperties; glass: CSSProperties; ghost: CSSProperties; disabled: CSSProperties; prefix: string }
  tag: Record<TagKind, CSSProperties> & { base: CSSProperties }
  sheet: { scrim: string; panel: CSSProperties; title: CSSProperties; titlePrefix: string; close: CSSProperties; body?: CSSProperties }
  ball: 'ball' | 'sticker' | 'pixel' | 'chrome' | 'neon' | 'seal' | 'leaf' | 'burst' | 'block'
  /** speckle colours on the egg mark (default: pink and blue) */
  eggSpeck?: string[]
  /** letter-spacing on captions (default follows capScale) */
  capTrack?: string
  /** colour of the rules under the header and over the action bar */
  rule: string
  /** a ▶ cursor on what is selected, active or in use */
  cursor: boolean
  /** HP-bar style segmented meters for eggs and XP */
  meters: boolean
  /** the lit dot on the TURN tag */
  tagDot: boolean
  itemBg: string; itemEdge: string; itemInk: string
  fx: { panel: string; code: string; codeText: string; winText: string }
  markStroke: number
}

export interface WingspanLook {
  id: LookId
  name: string
  blurb: string
  c: Colors
  font: { ui: string; dot: string; head: string }
  food: Record<'invertebrate' | 'seed' | 'fish' | 'fruit' | 'rodent' | 'any', string>
  s: Structure
  card: CardLook
}

const FOOD = { invertebrate: '#F2B632', seed: '#8CCB5A', fish: '#4DB6E8', fruit: '#E8587A', rodent: '#B084F0', any: '#FFF1A8' }

// ───────────────────────────── 1. pokedex (the current look, unchanged) ─────────────────────────────
const dexC: Colors = {
  shell: '#C9302C', shellDeep: '#8E1F1D', shellHi: '#E5524A',
  glass: '#0B151A', glassRaised: '#12232B', glassLine: '#24424D',
  glow: '#6CF5C2', glowDim: '#2E8F78', ink: '#E8F5F1', inkDim: '#8FB3AB', paper: '#F1ECE0', warn: '#FFC857',
  well: '#0a1519', wellB: '#0e2027', banner: '#0f2a2c', disabledBg: '#16262c', disabledInk: '#A9C7C0',
  onGlow: '#0B151A', outline: '#0B151A', eggFill: '#F7F1E3', dotRing: '#F1ECE0', catchInk: '#6CF5C2',
}
const dexShellGrad = `linear-gradient(160deg, ${dexC.shellHi}, ${dexC.shell} 60%, ${dexC.shellDeep})`
const pokedex: WingspanLook = {
  id: 'pokedex', name: 'Field Pokédex', blurb: 'Dark teal glass, a red shell, dot-matrix numerals.',
  c: dexC,
  font: { ui: "'Chakra Petch', 'Barlow Condensed', system-ui, sans-serif", dot: "'VT323', 'Chakra Petch', ui-monospace, monospace", head: "'VT323', 'Chakra Petch', ui-monospace, monospace" },
  food: FOOD,
  s: {
    screenBg: `radial-gradient(120% 70% at 50% 0%, #143038 0%, ${dexC.glass} 60%)`,
    screenOverlay: { backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,.028) 0 1px, transparent 1px 3px), linear-gradient(155deg, rgba(108,245,194,.07) 0%, transparent 32%)' },
    r: 1, bw: 1, dz: 1, capScale: 1, capCase: 'uppercase', slotBorder: 'dashed',
    btn: {
      family: "'Chakra Petch', 'Barlow Condensed', system-ui, sans-serif", radius: 12, prefix: '',
      base: { fontWeight: 700, letterSpacing: '.04em' },
      shell: { background: `linear-gradient(180deg, ${dexC.shellHi} 0%, ${dexC.shell} 55%, ${dexC.shellDeep} 100%)`, color: dexC.paper, border: `1px solid ${dexC.shellDeep}`, boxShadow: 'inset 0 1px 0 #ffffff55, 0 2px 0 #4a0f0e' },
      glass: { background: dexC.glassRaised, color: dexC.ink, border: `1px solid ${dexC.glassLine}`, boxShadow: 'inset 0 1px 0 #ffffff12' },
      ghost: { background: 'transparent', color: dexC.inkDim, border: `1px solid ${dexC.glassLine}` },
      disabled: { background: dexC.disabledBg, color: dexC.disabledInk, border: `1px dashed ${dexC.glowDim}`, boxShadow: 'none' },
    },
    tag: {
      base: { borderRadius: 6 },
      you: { background: dexC.paper, color: '#1d1512' },
      turn: { background: dexC.shell, color: dexC.paper, border: `1px solid ${dexC.shellHi}` },
      host: { background: 'transparent', color: dexC.inkDim, border: `1px solid ${dexC.glassLine}` },
      away: { background: 'transparent', color: dexC.warn, border: `1px dashed ${dexC.warn}` },
      win: { background: dexC.glow, color: dexC.glass },
    },
    sheet: {
      scrim: 'rgba(3,10,12,.72)',
      panel: { background: `linear-gradient(180deg, ${dexC.glassRaised}, ${dexC.glass})`, borderRadius: '18px 18px 0 0', borderTop: `3px solid ${dexC.shell}`, boxShadow: `0 -1px 0 ${dexC.shellHi}, 0 -12px 30px #000a` },
      title: { fontFamily: "'VT323', 'Chakra Petch', ui-monospace, monospace", fontSize: 24, letterSpacing: '.06em', color: dexC.glow, textTransform: 'uppercase' },
      titlePrefix: '',
      close: { background: dexC.glassRaised, color: dexC.ink, border: `1px solid ${dexC.glassLine}`, borderRadius: 10 },
    },
    ball: 'ball', rule: dexC.shell, cursor: false, meters: false, tagDot: true, itemBg: dexShellGrad, itemEdge: dexC.shellDeep, itemInk: dexC.paper,
    fx: { panel: 'none', code: `inset 0 0 0 3px ${dexC.glass}, inset 0 0 0 4px ${dexC.shellDeep}`, codeText: `0 0 14px ${dexC.glow}66`, winText: `0 0 12px ${dexC.glow}55` },
    markStroke: 1.4,
  },
  card: {
    kind: 'dex', boxed: false,
    frame: (em, hair, selected, full) => ({
      borderRadius: full ? em * 1.1 : em * 0.9, background: 'linear-gradient(180deg, #1B3641 0%, #0F2029 100%)',
      border: `${hair}px solid ${selected ? dexC.glow : '#33606F'}`,
      boxShadow: selected ? `0 0 0 ${em * 0.2}px ${dexC.glow}55, 0 ${em * 0.4}px ${em * 1.2}px #000a` : `0 ${em * 0.3}px ${em * 0.8}px #0008`,
    }),
    window: () => ({}), plate: () => ({}),
    costBg: '#0A161C99',
    badge: (em, _h, full) => ({ background: dexC.shell, border: `${Math.max(1, em * 0.12)}px solid ${dexC.shellHi}`, borderRadius: em * 0.5, fontSize: em * (full ? 2 : 1.8), color: dexC.paper, paddingTop: em * 0.1 }),
    chip: (color, em, full) => ({ background: color, color: '#0B151A', fontWeight: 700, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.1}px ${em * 0.4}px`, borderRadius: em * 0.3, letterSpacing: '.02em' }),
    nameFont: 'ui', nameScale: 1, nameTrack: '.02em', nameCw: 0.56, nameShadow: '0 1px 2px #000', tilt: false, tape: false, stars: false, sheen: false,
  },
}

// ───────────────────────────── 2. notebook ─────────────────────────────
const nbC: Colors = {
  shell: '#B3372B', shellDeep: '#7F241C', shellHi: '#D2594B',
  glass: '#F4ECD8', glassRaised: '#FBF6E6', glassLine: '#BFB08A',
  glow: '#B3372B', glowDim: '#574429', ink: '#2E2B28', inkDim: '#524B41', paper: '#FFF9EA', warn: '#9A4B08',
  well: '#EFE5CC', wellB: '#EDE2C6', banner: '#FBF0C8', disabledBg: '#E8DFC8', disabledInk: '#524B41',
  onGlow: '#FFF9EA', outline: '#2E2B28', eggFill: '#FFFDF4', dotRing: '#FFFDF4', catchInk: '#8F2A20',
}
const NB_UI = "'Nunito', system-ui, sans-serif"
const NB_HAND = "'Patrick Hand', 'Nunito', system-ui, sans-serif"
const NB_HEAD = "'Caveat', 'Patrick Hand', cursive"
const nbKraft = 'linear-gradient(160deg, #EDDDB6, #DFC99A 60%, #D3BA88)'
const notebook: WingspanLook = {
  id: 'notebook', name: 'Field Notebook', blurb: 'Cream paper, pencil and one red pen. Polaroids, washi tape, stamps.',
  c: nbC,
  font: { ui: NB_UI, dot: NB_HAND, head: NB_HEAD },
  food: { ...FOOD, any: '#FFE27A' },
  s: {
    screenBg: nbC.glass,
    screenOverlay: { backgroundImage: 'radial-gradient(120% 60% at 50% 0%, rgba(255,255,255,.55), transparent 65%), linear-gradient(rgba(108,140,184,.17) 1px, transparent 1px), linear-gradient(90deg, rgba(108,140,184,.17) 1px, transparent 1px)', backgroundSize: '100% 100%, 22px 22px, 22px 22px' },
    r: 0.45, bw: 1, dz: 0.82, capScale: 1.25, capCase: 'none', slotBorder: 'dashed',
    btn: {
      family: NB_UI, radius: 4, prefix: '',
      base: { fontWeight: 800, letterSpacing: '.02em', borderRadius: '4px 7px 5px 8px / 7px 4px 8px 5px' },
      shell: { background: nbC.shell, color: nbC.paper, border: `2px solid ${nbC.shellDeep}`, boxShadow: '0 2px 0 rgba(60,30,10,.25), 0 4px 8px rgba(60,40,10,.25), inset 0 0 0 2px rgba(255,255,255,.28)', transform: 'rotate(-0.4deg)' },
      glass: { background: '#FFF1B8', color: nbC.ink, border: '1.5px solid #B9A56A', boxShadow: '0 2px 0 rgba(60,40,10,.18), 0 3px 6px rgba(60,40,10,.18)', transform: 'rotate(0.3deg)' },
      ghost: { background: 'transparent', color: nbC.inkDim, border: `1.5px dashed ${nbC.glassLine}` },
      disabled: { background: nbC.disabledBg, color: nbC.disabledInk, border: `1.5px dashed ${nbC.glassLine}`, boxShadow: 'none', transform: 'none' },
    },
    tag: {
      base: { borderRadius: 3, textTransform: 'uppercase', transform: 'rotate(-2deg)' },
      you: { background: 'transparent', color: nbC.shell, border: `1.5px solid ${nbC.shell}` },
      turn: { background: nbC.shell, color: nbC.paper, border: `1.5px solid ${nbC.shellDeep}` },
      host: { background: 'transparent', color: nbC.inkDim, border: `1.5px solid ${nbC.inkDim}` },
      away: { background: 'transparent', color: nbC.warn, border: `1.5px dashed ${nbC.warn}` },
      win: { background: nbC.shell, color: nbC.paper, border: `1.5px solid ${nbC.shellDeep}` },
    },
    sheet: {
      scrim: 'rgba(60,45,25,.5)',
      panel: {
        backgroundColor: '#FBF6E6',
        backgroundImage: 'linear-gradient(90deg, transparent 9px, rgba(179,55,43,.4) 9px 10.5px, transparent 10.5px), repeating-linear-gradient(180deg, transparent 0 25px, rgba(108,140,184,.16) 25px 26px)',
        borderRadius: '10px 10px 0 0', borderTop: '2px dashed #BFB08A', boxShadow: '0 -10px 26px rgba(60,40,10,.32)',
      },
      title: { fontFamily: NB_HEAD, fontSize: 30, letterSpacing: '.01em', color: nbC.shell, textTransform: 'none', fontWeight: 700 },
      titlePrefix: '',
      close: { background: '#FFF1B8', color: nbC.ink, border: '1.5px solid #B9A56A', borderRadius: 6 },
    },
    ball: 'sticker', rule: nbC.shell, cursor: false, meters: false, tagDot: true, itemBg: nbKraft, itemEdge: '#A68B58', itemInk: '#3B2E1A',
    fx: { panel: '0 2px 0 rgba(60,40,10,.12), 0 3px 8px rgba(60,40,10,.14)', code: '0 2px 0 rgba(60,40,10,.14), 0 4px 10px rgba(60,40,10,.16)', codeText: 'none', winText: 'none' },
    markStroke: 1.5,
  },
  card: {
    kind: 'polaroid', boxed: true,
    frame: (em, hair, selected, full) => ({
      borderRadius: em * 0.3, background: '#FFFDF4', padding: `${em * 0.6}px ${em * 0.6}px ${em * 0.5}px`, gap: em * 0.3,
      border: `${hair}px solid ${selected ? nbC.shell : '#E0D5B6'}`,
      boxShadow: selected ? `0 0 0 ${em * 0.25}px ${nbC.shell}66, 0 ${em * 0.5}px ${em * 1.2}px rgba(60,40,10,.4)` : `0 ${em * 0.3}px ${em * 0.9}px rgba(60,40,10,.35)`,
      ...(full ? { padding: `${em * 0.9}px ${em * 0.9}px ${em * 0.7}px` } : null),
    }),
    window: (em, hair, main) => ({ borderRadius: em * 0.15, background: `radial-gradient(ellipse at 50% 70%, ${main}99 0%, ${main}33 60%, #F1EAD6 100%)`, border: `${hair}px solid #D8CDB0`, boxShadow: `inset 0 0 ${em}px rgba(60,40,10,.12)` }),
    plate: () => ({}),
    costBg: 'rgba(255,253,244,.88)',
    badge: (em, _h, full) => ({ background: 'rgba(255,253,244,.9)', border: `${Math.max(1.5, em * 0.22)}px solid ${nbC.shell}`, borderRadius: '52% 48% 50% 50% / 50% 53% 47% 50%', fontSize: em * (full ? 2 : 1.8), color: nbC.shell, transform: 'rotate(-6deg)', paddingTop: em * 0.05 }),
    chip: (color, em, full) => ({ background: `${color}33`, color: nbC.ink, fontWeight: 800, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.08}px ${em * 0.35}px`, borderRadius: em * 0.15, letterSpacing: '.08em', border: `${Math.max(1.5, em * 0.16)}px solid ${color}`, transform: 'rotate(-1.5deg)' }),
    nameFont: 'head', nameScale: 1.35, nameTrack: '.01em', nameCw: 0.42, nameShadow: 'none', tilt: true, tape: true, stars: false, sheen: false,
  },
}

// ───────────────────────────── 3. menu (classic handheld RPG) ─────────────────────────────
const mnC: Colors = {
  shell: '#D83A2E', shellDeep: '#202020', shellHi: '#F06A5A',
  glass: '#CFE8C0', glassRaised: '#FFFEF4', glassLine: '#303030',
  glow: '#1B7A32', glowDim: '#4C6A3C', ink: '#202020', inkDim: '#55554A', paper: '#FFFFFF', warn: '#A64B00',
  well: '#EAE6CF', wellB: '#E4EBCB', banner: '#FFFEF4', disabledBg: '#D8D8CA', disabledInk: '#5A5A50',
  onGlow: '#FFFFFF', outline: '#202020', eggFill: '#FFFEF4', dotRing: '#202020', catchInk: '#0B3D18',
}
// Pixelify Sans for names and buttons (open C, round O, distinct l/I/1, spaced out); Silkscreen's heavy caps for labels and numerals
const MN_UI = "'Pixelify Sans', 'Silkscreen', ui-monospace, monospace"
const MN_DOT = "'Silkscreen', 'Pixelify Sans', ui-monospace, monospace"
const mnBox = (w: number) => `inset 0 0 0 ${w}px #FFFFFF, inset 0 0 0 ${w + 2}px #8E8E7E`
const menu: WingspanLook = {
  id: 'menu', name: 'Menu Screen', blurb: 'Classic handheld RPG: cream dialog boxes, pixel type, a ▶ cursor, HP bars.',
  c: mnC,
  font: { ui: MN_UI, dot: MN_DOT, head: MN_DOT },
  food: FOOD,
  s: {
    screenBg: 'linear-gradient(180deg, #BDE2F4 0%, #D3EEE2 34%, #C4E5A6 62%, #A9D58A 100%)',
    screenOverlay: { backgroundImage: 'repeating-conic-gradient(rgba(30,90,30,.06) 0% 25%, transparent 0% 50%)', backgroundSize: '24px 24px' },
    r: 0.34, bw: 3, dz: 0.74, capScale: 0.85, capCase: 'uppercase', slotBorder: 'dashed',
    btn: {
      family: MN_UI, radius: 4, prefix: '▶ ',
      base: { fontWeight: 600, letterSpacing: '.06em' },
      shell: { background: '#FFFEF4', color: mnC.ink, border: '3px solid #202020', boxShadow: `3px 3px 0 #20202066, ${mnBox(2)}` },
      glass: { background: '#F1F4DC', color: mnC.ink, border: '3px solid #202020', boxShadow: '3px 3px 0 #20202044' },
      ghost: { background: 'transparent', color: mnC.inkDim, border: '3px dashed #55554A' },
      disabled: { background: mnC.disabledBg, color: mnC.disabledInk, border: '3px dashed #77776A', boxShadow: 'none' },
    },
    tag: {
      base: { borderRadius: 0, border: '2px solid #202020', fontFamily: MN_DOT, fontWeight: 400, letterSpacing: '.04em' },
      you: { background: '#FFFFFF', color: mnC.ink },
      turn: { background: '#F8D030', color: mnC.ink },
      host: { background: '#EAE6CF', color: mnC.inkDim },
      away: { background: '#FFF0C8', color: mnC.warn, borderStyle: 'dashed' },
      win: { background: '#F8D030', color: mnC.ink },
    },
    sheet: {
      scrim: 'rgba(20,40,20,.55)',
      panel: { background: '#FFFEF4', borderRadius: '10px 10px 0 0', border: '4px solid #202020', borderBottom: 'none', boxShadow: `0 -4px 0 #20202033, ${mnBox(3)}` },
      title: { fontFamily: MN_DOT, fontSize: 20, letterSpacing: '.04em', color: mnC.ink, textTransform: 'uppercase' },
      titlePrefix: '▶ ',
      close: { background: '#F1F4DC', color: mnC.ink, border: '3px solid #202020', borderRadius: 4 },
    },
    ball: 'pixel', rule: '#202020', cursor: true, meters: true, tagDot: false, itemBg: '#FFFEF4', itemEdge: '#202020', itemInk: '#202020',
    fx: { panel: '3px 3px 0 #20202044', code: `3px 3px 0 #20202044, ${mnBox(2)}`, codeText: 'none', winText: 'none' },
    markStroke: 2,
  },
  card: {
    kind: 'summary', boxed: true,
    frame: (em, hair, selected) => ({
      borderRadius: em * 0.5, background: '#FFFEF4', padding: `${em * 0.55}px`, gap: em * 0.35,
      border: `${hair * 2.6}px solid ${selected ? mnC.shell : '#202020'}`,
      boxShadow: selected ? `0 0 0 ${em * 0.25}px ${mnC.shell}88, ${em * 0.3}px ${em * 0.3}px 0 #20202055` : `${em * 0.3}px ${em * 0.3}px 0 #20202055, inset 0 0 0 ${hair}px #fff, inset 0 0 0 ${hair * 2}px #A0A090`,
    }),
    window: (em, hair, main) => ({ borderRadius: em * 0.2, background: `linear-gradient(180deg, ${main}66 0%, #F2F6DA 100%)`, border: `${hair * 2}px solid #202020` }),
    plate: (em, hair) => ({ background: '#F1F4DC', border: `${hair * 1.6}px solid #202020`, borderRadius: em * 0.25, padding: `${em * 0.25}px ${em * 0.45}px ${em * 0.3}px` }),
    costBg: 'rgba(255,254,244,.9)',
    badge: (em, hair, full) => ({ background: '#FFFEF4', border: `${hair * 2}px solid #202020`, borderRadius: em * 0.25, fontSize: em * (full ? 2 : 1.8), fontWeight: 700, color: '#202020', boxShadow: `${hair * 2}px ${hair * 2}px 0 #20202055` }),
    chip: (color, em, full) => ({ background: color, color: '#202020', fontWeight: 700, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.05}px ${em * 0.4}px`, borderRadius: em * 0.2, letterSpacing: '.02em', border: `${Math.max(1.5, em * 0.16)}px solid #202020` }),
    nameFont: 'ui', nameScale: 1, nameTrack: '.05em', nameCw: 0.66, nameShadow: 'none', tilt: false, tape: false, stars: false, sheen: false,
  },
}

// ───────────────────────────── 4. holo (holographic trading cards) ─────────────────────────────
const hoC: Colors = {
  shell: '#8A3FFC', shellDeep: '#4A1B9E', shellHi: '#B77CFF',
  glass: '#120B2B', glassRaised: '#241647', glassLine: '#5E4CA6',
  glow: '#FFD76A', glowDim: '#D9CDFA', ink: '#F4F0FF', inkDim: '#D3C9F2', paper: '#FFFFFF', warn: '#FFB36B',
  well: '#0D0722', wellB: '#1A1038', banner: '#2A1B5A', disabledBg: '#1E1640', disabledInk: '#D3C9F2',
  onGlow: '#1B1034', outline: '#120B2B', eggFill: '#F7F1E3', dotRing: '#FFFFFF', catchInk: '#FFD76A',
}
const HO_UI = "'Barlow', system-ui, sans-serif"
const HO_HEAD = "'Bebas Neue', 'Barlow Condensed', sans-serif"
const goldEdge = 'linear-gradient(135deg, #FFF3B0 0%, #E0B13A 22%, #FFF6C8 42%, #B98A1E 60%, #F7D96B 80%, #FFF3B0 100%)'
const silverEdge = 'linear-gradient(135deg, #FFFFFF 0%, #9FD8FF 25%, #FFFFFF 45%, #FFB0F0 65%, #FFFFFF 100%)'
const holo: WingspanLook = {
  id: 'holo', name: 'Holo Cards', blurb: 'Violet foil, gold bevels, glossy pills, rarity stars.',
  c: hoC,
  font: { ui: HO_UI, dot: HO_HEAD, head: HO_HEAD },
  food: { ...FOOD, seed: '#9BE070', fish: '#5CCBFF', fruit: '#FF6B94' },
  s: {
    screenBg: 'radial-gradient(130% 55% at 20% 0%, #3A1E7A 0%, rgba(27,15,64,0) 100%), linear-gradient(180deg, #1B0F40 0%, #0B0620 100%)',
    screenOverlay: {
      backgroundImage: 'radial-gradient(1.5px 1.5px at 18% 22%, rgba(255,255,255,.7), transparent), radial-gradient(1px 1px at 72% 12%, rgba(255,255,255,.6), transparent), radial-gradient(1.5px 1.5px at 44% 58%, rgba(190,220,255,.6), transparent), radial-gradient(1px 1px at 88% 66%, rgba(255,255,255,.55), transparent), radial-gradient(1px 1px at 8% 82%, rgba(255,220,255,.55), transparent), linear-gradient(115deg, transparent 30%, rgba(120,200,255,.07) 44%, rgba(255,120,220,.08) 54%, transparent 68%)',
      backgroundSize: '170px 170px, 170px 170px, 170px 170px, 170px 170px, 170px 170px, 100% 100%',
    },
    r: 1.5, bw: 1, dz: 0.9, capScale: 1.1, capCase: 'uppercase', slotBorder: 'dashed',
    btn: {
      family: HO_UI, radius: 999, prefix: '',
      base: { fontWeight: 700, letterSpacing: '.05em' },
      shell: { background: 'linear-gradient(180deg, #C79BFF 0%, #8A3FFC 48%, #5B22C9 52%, #7A35EA 100%)', color: '#fff', border: '1px solid #E3CFFF', boxShadow: 'inset 0 1px 0 #ffffffaa, 0 4px 14px #6A2FE066, 0 0 0 1px #2A1260' },
      glass: { background: 'linear-gradient(180deg, #4A3890 0%, #2C1D62 48%, #1D1042 52%, #2E1F63 100%)', color: '#F4F0FF', border: '1px solid #8F7BD8', boxShadow: 'inset 0 1px 0 #ffffff44, 0 0 0 1px #1A0F3A' },
      ghost: { background: 'transparent', color: hoC.inkDim, border: `1px solid ${hoC.glassLine}` },
      disabled: { background: hoC.disabledBg, color: hoC.disabledInk, border: `1px dashed ${hoC.glowDim}`, boxShadow: 'none' },
    },
    tag: {
      base: { borderRadius: 999, padding: '2px 7px' },
      you: { background: goldEdge, color: '#2B1B00' },
      turn: { background: 'linear-gradient(180deg, #C79BFF, #7A35EA)', color: '#fff', border: '1px solid #E3CFFF' },
      host: { background: 'transparent', color: hoC.inkDim, border: `1px solid ${hoC.glassLine}` },
      away: { background: 'transparent', color: hoC.warn, border: `1px dashed ${hoC.warn}` },
      win: { background: goldEdge, color: '#2B1B00' },
    },
    sheet: {
      scrim: 'rgba(6,2,20,.78)',
      panel: { background: 'linear-gradient(180deg, #2C1D5C, #120B2B)', borderRadius: '24px 24px 0 0', borderTop: '3px solid #FFD76A', boxShadow: '0 -10px 40px rgba(123,63,228,.45), 0 -1px 0 #FFF3B0' },
      title: { fontFamily: HO_HEAD, fontSize: 30, letterSpacing: '.06em', color: hoC.glow, textTransform: 'uppercase' },
      titlePrefix: '',
      close: { background: 'linear-gradient(180deg, #4A3890, #2C1D62)', color: hoC.ink, border: '1px solid #8F7BD8', borderRadius: 999 },
    },
    ball: 'chrome', rule: hoC.shell, cursor: false, meters: false, tagDot: true, itemBg: 'linear-gradient(160deg, #5A2BD0, #2E1478 60%, #1B0B4A)', itemEdge: '#FFD76A', itemInk: '#FFFFFF',
    fx: { panel: '0 0 0 1px #00000044, 0 4px 14px rgba(0,0,0,.35)', code: `0 0 0 1px #FFD76A88, 0 0 24px rgba(138,63,252,.5)`, codeText: '0 0 16px #FFD76A88', winText: '0 0 14px #FFD76A88' },
    markStroke: 1.4,
  },
  card: {
    kind: 'holo', boxed: true,
    frame: (em, _h, selected) => {
      const edge = em * 0.5
      return {
        borderRadius: em * 1.1, border: `${edge}px solid transparent`, padding: `${em * 0.2}px`, gap: em * 0.3,
        background: `linear-gradient(180deg, #2C1D5C, #120B2B) padding-box, ${selected ? silverEdge : goldEdge} border-box`,
        boxShadow: selected ? `0 0 0 ${em * 0.22}px #fff, 0 0 ${em * 1.6}px #9FD8FF` : `0 ${em * 0.4}px ${em * 1.1}px #000b, 0 0 ${em * 0.9}px #7B3FE455`,
      }
    },
    window: (em, hair, main) => ({
      borderRadius: em * 0.5, border: `${hair}px solid #ffffff66`,
      background: `linear-gradient(125deg, ${main}dd 0%, #7BE3FF77 30%, #FF9EE277 55%, #FFE58A77 80%, ${main}dd 100%), #1A1040`,
    }),
    plate: (em, hair) => ({ background: 'linear-gradient(180deg, #2E1F66, #1A1040)', border: `${hair}px solid #FFD76A99`, borderRadius: em * 0.5, padding: `${em * 0.2}px ${em * 0.5}px ${em * 0.3}px` }),
    costBg: '#120B2BB3',
    badge: (em, _h, full) => ({ background: 'radial-gradient(circle at 35% 30%, #FFF6C8, #E0B13A 60%, #9A6D0F)', border: `${Math.max(1, em * 0.12)}px solid #FFF3B0`, borderRadius: '50%', fontSize: em * (full ? 2.1 : 1.9), color: '#2B1B00', paddingTop: em * 0.05 }),
    chip: (color, em, full) => ({ background: `linear-gradient(180deg, #ffffffaa, ${color} 45%, ${color})`, color: '#0B151A', fontWeight: 800, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.1}px ${em * 0.55}px`, borderRadius: 999, letterSpacing: '.04em', boxShadow: 'inset 0 1px 0 #fff8' }),
    nameFont: 'head', nameScale: 1.3, nameTrack: '.04em', nameCw: 0.4, nameShadow: '0 1px 3px #000', tilt: false, tape: false, stars: true, sheen: true,
  },
}

export const LOOKS: Record<LookId, WingspanLook> = { pokedex, notebook, menu, holo, neon, woodblock, meadow, comic, swiss }

// ───────────────────────────── the active look ─────────────────────────────
const KEY = 'wsLook'
const isId = (x: unknown): x is LookId => typeof x === 'string' && (LOOK_IDS as string[]).includes(x)

function queryLook(): { id: LookId; preview: boolean } | null {
  try {
    const h = window.location.hash
    const q = h.indexOf('?')
    if (q < 0) return null
    const p = new URLSearchParams(h.slice(q + 1))
    const id = p.get('look')
    return isId(id) ? { id, preview: p.get('preview') === '1' } : null
  } catch { return null }
}
function savedLook(): LookId | null {
  try { const v = window.localStorage.getItem(KEY); return isId(v) ? v : null } catch { return null }
}
function save(id: LookId) { try { window.localStorage.setItem(KEY, id) } catch { /* private window */ } }

let currentId: LookId = 'menu'
let version = 0
const listeners = new Set<() => void>()

if (typeof window !== 'undefined') {
  const q = queryLook()
  if (q) { currentId = q.id; if (!q.preview) save(q.id) } else currentId = savedLook() ?? 'menu'
  window.addEventListener('hashchange', () => {
    const n = queryLook()
    if (n && n.id !== currentId) setLook(n.id, !n.preview)
  })
}

export const getLook = (): WingspanLook => LOOKS[currentId]
export function setLook(id: LookId, persist = true) {
  if (id === currentId) return
  currentId = id
  version++
  if (persist) save(id)
  try {
    const h = window.location.hash
    if (/[?&]look=/.test(h)) window.history.replaceState(null, '', h.replace(/([?&]look=)[a-z]+/, '$1' + id))
  } catch { /* no history */ }
  listeners.forEach(f => f())
}
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
/** The active look; the component re-renders when it changes. */
export function useWsLook(): WingspanLook {
  useSyncExternalStore(subscribe, () => version)
  return getLook()
}
export const isPreview = (): boolean => queryLook()?.preview === true
