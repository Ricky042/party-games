// Look 7: Watercolour Meadow. Soft hand-painted pastels, paper grain, no hard black lines, cloud-like cards that
// bob when selected, a soft serif with a rounded body face, grass and flower sprigs, leaf-framed seats.
import type { WingspanLook, Colors } from '../looks'

const INK = '#33402F', MOSS = '#2F6B35', BLUSH = '#F1A7AE', BUTTER = '#FFF1C2', CREAM = '#FFFDF4', LINE = '#B9C79A'
const c: Colors = {
  shell: BLUSH, shellDeep: '#B96470', shellHi: '#F7C8CC',
  glass: '#EAF1DC', glassRaised: '#FBF8EC', glassLine: LINE,
  glow: MOSS, glowDim: '#4B6534', ink: INK, inkDim: '#4F5D46', paper: CREAM, warn: '#8A5200',
  well: '#E2EBD0', wellB: '#DDE8C8', banner: BUTTER, disabledBg: '#E6E4D4', disabledInk: '#58604F',
  onGlow: CREAM, outline: '#4F5D46', eggFill: '#FFF6E6', dotRing: CREAM, catchInk: '#2F6B35',
}
const UI = "'Nunito', system-ui, sans-serif"
const SERIF = "'Fraunces', Georgia, serif"
const svg = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`
const grass = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="20" viewBox="0 0 72 20"><g fill="none" stroke="#8DB86A" stroke-width="1.6" stroke-linecap="round" opacity=".75"><path d="M4 20 Q6 9 3 2"/><path d="M9 20 Q9 11 13 5"/><path d="M15 20 Q14 12 10 8"/><path d="M40 20 Q42 10 38 3"/><path d="M46 20 Q46 12 51 7"/><path d="M52 20 Q51 13 47 9"/></g><g><circle cx="28" cy="11" r="2" fill="#F7B6BC"/><circle cx="25.6" cy="12.6" r="1.7" fill="#F7B6BC"/><circle cx="30.4" cy="12.6" r="1.7" fill="#F7B6BC"/><circle cx="28" cy="13.2" r="1.3" fill="#F5D45A"/><path d="M28 14 L28 20" stroke="#8DB86A" stroke-width="1.4"/><circle cx="62" cy="13" r="1.8" fill="#BFA8E8"/><circle cx="62" cy="13" r="0.8" fill="#F5D45A"/><path d="M62 15 L62 20" stroke="#8DB86A" stroke-width="1.3"/></g></svg>`)
const sprig = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="36" viewBox="0 0 64 36"><g fill="#9CCB6B"><path d="M32 34 C26 26 18 26 12 28 C16 20 26 20 32 30 Z"/><path d="M32 34 C38 26 46 26 52 28 C48 20 38 20 32 30 Z"/></g><g><circle cx="32" cy="14" r="5" fill="#F7B6BC"/><circle cx="26" cy="19" r="4.4" fill="#F7B6BC"/><circle cx="38" cy="19" r="4.4" fill="#F7B6BC"/><circle cx="28" cy="10" r="4.4" fill="#F7B6BC"/><circle cx="36" cy="10" r="4.4" fill="#F7B6BC"/><circle cx="32" cy="15" r="3.4" fill="#F5D45A"/></g></svg>`)
const grain = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="9"/><feColorMatrix values="0 0 0 0 .4  0 0 0 0 .38  0 0 0 0 .25  0 0 0 .1 0"/></filter><rect width="160" height="160" filter="url(#n)"/></svg>`)

export const meadow: WingspanLook = {
  id: 'meadow', name: 'Watercolour Meadow', blurb: 'Soft painted pastels, paper grain, cloud cards, grass sprigs, speckled eggs.',
  c,
  font: { ui: UI, dot: SERIF, head: SERIF },
  food: { invertebrate: '#F2C94C', seed: '#9CCB6B', fish: '#7FC3E6', fruit: '#EE8B9B', rodent: '#B79BE0', any: '#FFF1B0' },
  s: {
    screenBg: 'linear-gradient(180deg, #D3E9F5 0%, #E6F0DA 42%, #F6EBD2 100%)',
    screenOverlay: {
      backgroundImage: `${grass}, radial-gradient(60% 30% at 12% 14%, rgba(247,182,188,.38), transparent), radial-gradient(55% 28% at 92% 38%, rgba(255,241,194,.55), transparent), radial-gradient(70% 30% at 20% 78%, rgba(156,203,107,.28), transparent), ${grain}`,
      backgroundSize: '72px 20px, 100% 100%, 100% 100%, 100% 100%, 160px 160px', backgroundRepeat: 'repeat-x, no-repeat, no-repeat, no-repeat, repeat', backgroundPosition: '0 100%, 0 0, 0 0, 0 0, 0 0',
    },
    r: 1.7, bw: 1, dz: 0.88, capScale: 1.05, capCase: 'none', slotBorder: 'dashed',
    btn: {
      family: UI, radius: 999, prefix: '',
      base: { fontWeight: 800, letterSpacing: '.01em' },
      shell: { background: `linear-gradient(180deg, #F7C8CC, ${BLUSH})`, color: '#2F2A22', border: '1.5px solid #E58F99', boxShadow: '0 3px 8px rgba(185,100,112,.3), inset 0 1px 0 #ffffffaa' },
      glass: { background: 'linear-gradient(180deg, #F3F8E4, #DDEBC2)', color: INK, border: '1.5px solid #B9C79A', boxShadow: '0 3px 8px rgba(80,100,60,.2), inset 0 1px 0 #ffffffaa' },
      ghost: { background: 'transparent', color: c.inkDim, border: `1.5px dashed ${LINE}` },
      disabled: { background: c.disabledBg, color: c.disabledInk, border: `1.5px dashed ${LINE}`, boxShadow: 'none' },
    },
    tag: {
      base: { borderRadius: 999, padding: '2px 7px' },
      you: { background: BUTTER, color: INK, border: '1px solid #D8C071' },
      turn: { background: MOSS, color: CREAM, border: `1px solid ${MOSS}` },
      host: { background: 'transparent', color: c.inkDim, border: `1px solid ${LINE}` },
      away: { background: 'transparent', color: c.warn, border: `1px dashed ${c.warn}` },
      win: { background: BLUSH, color: '#2F2A22', border: '1px solid #E58F99' },
    },
    sheet: {
      scrim: 'rgba(60,80,50,.4)',
      panel: { backgroundImage: `${grass}, ${grain}`, backgroundSize: '72px 20px, 160px 160px', backgroundRepeat: 'repeat-x, repeat', backgroundPosition: '0 100%, 0 0', backgroundColor: '#FBF8EC', borderRadius: '30px 30px 0 0', boxShadow: '0 -8px 28px rgba(80,100,60,.3)' },
      title: { fontFamily: SERIF, fontSize: 24, fontWeight: 700, letterSpacing: '0', color: MOSS, textTransform: 'none' },
      titlePrefix: '',
      close: { background: '#F3F8E4', color: INK, border: '1.5px solid #B9C79A', borderRadius: 999 },
    },
    ball: 'leaf', rule: LINE, cursor: false, meters: false, tagDot: false, itemBg: '#F3EBC8', itemEdge: LINE, itemInk: '#4F5D46',
    fx: { panel: '0 3px 10px rgba(80,100,60,.2)', code: '0 4px 16px rgba(80,100,60,.25), inset 0 0 0 3px #FFFDF4', codeText: 'none', winText: 'none' },
    markStroke: 1.3, eggSpeck: ['#E58FA3', '#8FC9E5', '#E8B84A', '#9CCB6B'],
  },
  card: {
    kind: 'wash', boxed: true,
    frame: (em, hair, selected) => ({
      borderRadius: em * 1.6, background: CREAM, padding: `${em * 0.6}px ${em * 0.6}px ${em * 0.5}px`, gap: em * 0.3,
      border: `${hair * 1.5}px solid ${selected ? BLUSH : '#DCE6C4'}`,
      boxShadow: selected ? `0 0 0 ${em * 0.3}px ${BLUSH}88, 0 ${em * 0.7}px ${em * 1.6}px rgba(80,100,60,.35)` : `0 ${em * 0.4}px ${em * 1.2}px rgba(80,100,60,.25)`,
    }),
    window: (em, _h, main) => ({ borderRadius: em * 1.1, background: `radial-gradient(ellipse at 50% 70%, ${main}99 0%, ${main}40 58%, #F3F0D8 100%)`, boxShadow: `inset 0 0 ${em * 1.2}px rgba(80,100,60,.18)` }),
    plate: () => ({}),
    costBg: 'rgba(255,253,244,.88)',
    badge: (em, hair, full) => ({ background: BUTTER, color: INK, border: `${Math.max(1.5, hair * 1.6)}px solid ${BLUSH}`, borderRadius: '50%', fontSize: em * (full ? 2 : 1.8), fontWeight: 700, boxShadow: '0 2px 6px rgba(80,100,60,.25)', paddingTop: em * 0.05 }),
    chip: (color, em, full) => ({ background: `${color}66`, color: INK, fontWeight: 800, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.1}px ${em * 0.45}px`, borderRadius: 999, letterSpacing: '.01em', border: `${Math.max(1, em * 0.1)}px solid ${color}` }),
    nameFont: 'ui', nameScale: 1, nameTrack: '0', nameCw: 0.55, nameShadow: 'none', tilt: false, tape: false, stars: false, sheen: false, bob: true,
    deco: (em, w) => w < 62 ? { layers: [] } : { layers: [
      { top: -em * 0.1, left: '50%', width: em * 3.6, height: em * 2, transform: 'translateX(-50%)', backgroundImage: sprig, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: '50% 0' },
    ] },
  },
}
