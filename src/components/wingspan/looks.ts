// Wingspan Pocket's one look: the classic handheld menu (cream dialog boxes, pixel type, a ▶ cursor, HP bars).
// theme.ts reads it through WS / WS_FONT / WS_FOOD, and ui.tsx, marks.tsx and PokeCard.tsx read the structural
// tokens (`s`, `card`) through getLook(). The other eight looks (Pokédex, Notebook, Holo, Neon, Woodblock, Meadow,
// Comic, Swiss) and the switcher live in git history at commit df28fb5.
import type { CSSProperties } from 'react'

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
  frame: (em: number, hair: number, selected: boolean, full: boolean, main: string) => CSSProperties
  window: (em: number, hair: number, main: string, full: boolean) => CSSProperties
  plate: (em: number, hair: number, pad: number, full: boolean) => CSSProperties
  costBg: string
  badge: (em: number, hair: number, full: boolean) => CSSProperties
  chip: (color: string, em: number, full: boolean) => CSSProperties
  /** letter-spacing on the name, and the average glyph width (in em) used to shrink a name to fit */
  nameTrack: string
  nameCw: number
}

export interface Structure {
  screenBg: string
  screenOverlay: CSSProperties
  /** scale for every border radius in the screens */
  r: number
  /** scale for the 1px hairlines round panels */
  bw: number
  /** numerals face size factor (the pixel face reads small, so other faces are drawn smaller) */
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
  id: 'menu'
  name: string
  c: Colors
  font: { ui: string; dot: string; head: string }
  food: Record<'invertebrate' | 'seed' | 'fish' | 'fruit' | 'rodent' | 'any', string>
  s: Structure
  card: CardLook
}

const FOOD = { invertebrate: '#F2B632', seed: '#8CCB5A', fish: '#4DB6E8', fruit: '#E8587A', rodent: '#B084F0', any: '#FFF1A8' }

// ───────────────────────────── 3. menu (classic handheld RPG) ─────────────────────────────
const mnC: Colors = {
  shell: '#D83A2E', shellDeep: '#202020', shellHi: '#F06A5A',
  glass: '#CFE8C0', glassRaised: '#FFFEF4', glassLine: '#303030',
  glow: '#0F5A22', glowDim: '#33502A', ink: '#202020', inkDim: '#4A4A40', paper: '#FFFFFF', warn: '#7A3800',
  well: '#EAE6CF', wellB: '#E4EBCB', banner: '#FFFEF4', disabledBg: '#D8D8CA', disabledInk: '#5A5A50',
  onGlow: '#FFFFFF', outline: '#202020', eggFill: '#FFFEF4', dotRing: '#202020', catchInk: '#0B3D18',
}
// Pixelify Sans for names and buttons (open C, round O, distinct l/I/1, spaced out); Silkscreen's heavy caps for labels and numerals
const MN_UI = "'Pixelify Sans', 'Silkscreen', ui-monospace, monospace"
const MN_DOT = "'Silkscreen', 'Pixelify Sans', ui-monospace, monospace"
// text on a type chip: dark ink, or white where the type colour is dark (both stay at 4.5:1 or better)
const lum = (h: string) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
const inkOn = (bg: string) => (lum(bg) + 0.05) / (lum('#202020') + 0.05) >= (1.05) / (lum(bg) + 0.05) ? '#202020' : '#FFFFFF'
const mnBox = (w: number) => `inset 0 0 0 ${w}px #FFFFFF, inset 0 0 0 ${w + 2}px #8E8E7E`
const menu: WingspanLook = {
  id: 'menu', name: 'Menu Screen',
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

    frame: (em, hair, selected) => ({
      borderRadius: em * 0.5, background: '#FFFEF4', padding: `${em * 0.55}px`, gap: em * 0.35,
      border: `${hair * 2.6}px solid ${selected ? mnC.shell : '#202020'}`,
      boxShadow: selected ? `0 0 0 ${em * 0.25}px ${mnC.shell}88, ${em * 0.3}px ${em * 0.3}px 0 #20202055` : `${em * 0.3}px ${em * 0.3}px 0 #20202055, inset 0 0 0 ${hair}px #fff, inset 0 0 0 ${hair * 2}px #A0A090`,
    }),
    window: (em, hair, main) => ({ borderRadius: em * 0.2, background: `linear-gradient(180deg, ${main}66 0%, #F2F6DA 100%)`, border: `${hair * 2}px solid #202020` }),
    plate: (em, hair) => ({ background: '#F1F4DC', border: `${hair * 1.6}px solid #202020`, borderRadius: em * 0.25, padding: `${em * 0.25}px ${em * 0.45}px ${em * 0.3}px` }),
    costBg: 'rgba(255,254,244,.9)',
    badge: (em, hair, full) => ({ fontFamily: MN_UI, background: '#FFFEF4', border: `${hair * 2}px solid #202020`, borderRadius: em * 0.25, fontSize: em * (full ? 2 : 1.8), fontWeight: 700, color: '#202020', boxShadow: `${hair * 2}px ${hair * 2}px 0 #20202055` }),
    chip: (color, em, full) => ({ background: color, color: inkOn(color), fontWeight: 700, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.05}px ${em * 0.4}px`, borderRadius: em * 0.2, letterSpacing: '.02em', border: `${Math.max(1.5, em * 0.16)}px solid #202020` }),
    nameTrack: '.05em', nameCw: 0.66,
  },
}

/** The look (there is only one now). */
export const getLook = (): WingspanLook => menu
