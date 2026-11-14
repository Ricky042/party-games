// Look 5: Neon Arcade. Near-black blue, magenta / cyan / acid-yellow tubes, scanlines and a grid horizon,
// notched sharp cards, a glitchy chromatic title, hex-stamped chips, neon-outlined slabs.
import type { WingspanLook, Colors } from '../looks'

const c: Colors = {
  shell: '#FF2BD6', shellDeep: '#8A0F73', shellHi: '#FF7BE9',
  glass: '#0A0C1C', glassRaised: '#12142B', glassLine: '#4A4FA0',
  glow: '#2CF6FF', glowDim: '#8D9BFF', ink: '#E9EEFF', inkDim: '#A9B4E8', paper: '#FFFFFF', warn: '#FFE94D',
  well: '#05060F', wellB: '#0A0C1C', banner: '#1B0F36', disabledBg: '#14162A', disabledInk: '#9AA6D8',
  onGlow: '#05060F', outline: '#05060F', eggFill: '#E9EEFF', dotRing: '#E9EEFF', catchInk: '#FFE94D',
}
const UI = "'Rajdhani', 'Share Tech Mono', system-ui, sans-serif"
const DOT = "'Share Tech Mono', 'Rajdhani', ui-monospace, monospace"
const HEAD = "'Orbitron', 'Rajdhani', system-ui, sans-serif"
const GLITCH = '-1.5px 0 #FF2BD6, 1.5px 0 #2CF6FF'
const hex = 'polygon(12% 0, 88% 0, 100% 50%, 88% 100%, 12% 100%, 0 50%)'
const scan = 'repeating-linear-gradient(0deg, rgba(255,255,255,.035) 0 1px, transparent 1px 3px)'
const fan = 'repeating-conic-gradient(from 90deg at 50% 0%, rgba(255,43,214,.2) 0 .7deg, transparent .7deg 9deg)'
const rows = 'repeating-linear-gradient(180deg, rgba(44,246,255,.16) 0 1px, transparent 1px 13px)'

export const neon: WingspanLook = {
  id: 'neon', name: 'Neon Arcade', blurb: 'Cyberpunk night: neon tubes, scanlines, notched cards, glitch type.',
  c,
  font: { ui: UI, dot: DOT, head: HEAD },
  food: { invertebrate: '#FFE94D', seed: '#39FF88', fish: '#2CF6FF', fruit: '#FF4FD8', rodent: '#B88BFF', any: '#FFFFFF' },
  s: {
    screenBg: 'radial-gradient(110% 60% at 50% 0%, #1A1040 0%, #070812 62%)',
    screenOverlay: { backgroundImage: `${scan}, ${fan}, ${rows}`, backgroundSize: '100% 100%, 100% 30%, 100% 30%', backgroundPosition: '0 0, 0 100%, 0 100%', backgroundRepeat: 'repeat, no-repeat, no-repeat' },
    r: 0, bw: 1, dz: 0.95, capScale: 0.8, capCase: 'uppercase', slotBorder: 'dashed',
    btn: {
      family: UI, radius: 0, prefix: '',
      base: { fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase', fontSize: 15 },
      shell: { background: '#1A0820', color: '#FF8CEB', border: '2px solid #FF2BD6', boxShadow: '0 0 10px #FF2BD6aa, inset 0 0 10px #FF2BD644', textShadow: '0 0 6px #FF2BD6' },
      glass: { background: '#06171F', color: '#2CF6FF', border: '2px solid #2CF6FF', boxShadow: '0 0 10px #2CF6FF77, inset 0 0 10px #2CF6FF33', textShadow: '0 0 6px #2CF6FF88' },
      ghost: { background: 'transparent', color: c.inkDim, border: `1px solid ${c.glassLine}` },
      disabled: { background: c.disabledBg, color: c.disabledInk, border: '1px dashed #6A70C0', boxShadow: 'none', textShadow: 'none' },
    },
    tag: {
      base: { borderRadius: 0, fontFamily: DOT, fontWeight: 400, letterSpacing: '.1em' },
      you: { background: '#FFE94D', color: '#05060F', border: '1px solid #FFE94D' },
      turn: { background: '#FF2BD6', color: '#05060F', border: '1px solid #FF7BE9', boxShadow: '0 0 8px #FF2BD6' },
      host: { background: 'transparent', color: c.inkDim, border: `1px solid ${c.glassLine}` },
      away: { background: 'transparent', color: c.warn, border: `1px dashed ${c.warn}` },
      win: { background: '#2CF6FF', color: '#05060F', border: '1px solid #2CF6FF', boxShadow: '0 0 8px #2CF6FF' },
    },
    sheet: {
      scrim: 'rgba(2,3,12,.8)',
      panel: { background: 'linear-gradient(180deg, #12142B, #080A18)', borderRadius: 0, borderTop: '2px solid #2CF6FF', boxShadow: '0 -2px 18px #2CF6FF66, 0 -12px 40px #FF2BD633' },
      title: { fontFamily: HEAD, fontSize: 15, fontWeight: 700, letterSpacing: '.1em', color: '#E9EEFF', textTransform: 'uppercase', textShadow: GLITCH },
      titlePrefix: '// ',
      close: { background: '#06171F', color: '#2CF6FF', border: '1.5px solid #2CF6FF', borderRadius: 0 },
    },
    ball: 'neon', rule: '#FF2BD6', cursor: false, meters: false, tagDot: true, itemBg: '#0B0D22', itemEdge: '#FF2BD6', itemInk: '#2CF6FF',
    fx: { panel: '0 0 0 1px #4A4FA044', code: '0 0 0 1px #2CF6FF, 0 0 18px #2CF6FF77, inset 0 0 18px #FF2BD633', codeText: `${GLITCH}, 0 0 16px #2CF6FF99`, winText: `${GLITCH}, 0 0 14px #FFE94D88` },
    markStroke: 1.5, capTrack: '.18em',
  },
  card: {
    kind: 'neon', boxed: true,
    frame: (em, hair, selected) => ({
      borderRadius: 0, background: '#0B0D22', padding: `${em * 0.5}px`, gap: em * 0.3,
      border: `${Math.max(1.5, hair * 1.3)}px solid ${selected ? '#2CF6FF' : '#FF2BD6'}`,
      boxShadow: selected ? `0 0 ${em * 1.6}px #2CF6FFcc, inset 0 0 ${em}px #2CF6FF44` : `0 0 ${em * 0.9}px #FF2BD688, inset 0 0 ${em * 0.8}px #FF2BD633`,
    }),
    window: (_em, hair, main) => ({
      borderRadius: 0, border: `${hair}px solid #2CF6FF99`,
      background: `linear-gradient(180deg, ${main}44 0%, #070812 100%), repeating-linear-gradient(0deg, rgba(255,255,255,.05) 0 1px, transparent 1px 3px), #070812`,
    }),
    plate: (em, hair) => ({ borderTop: `${hair}px solid #4A4FA0`, padding: `${em * 0.2}px ${em * 0.1}px 0` }),
    costBg: 'rgba(5,6,15,.82)',
    badge: (em, hair, full) => ({ background: 'rgba(5,6,15,.8)', border: `${Math.max(1.5, hair * 1.3)}px solid #FFE94D`, borderRadius: 0, fontSize: em * (full ? 2 : 1.8), color: '#FFE94D', textShadow: '0 0 6px #FFE94D', boxShadow: `0 0 ${em * 0.7}px #FFE94D88, inset 0 0 ${em * 0.5}px #FFE94D44`, paddingTop: em * 0.05 }),
    chip: (color, em, full) => ({
      background: `linear-gradient(90deg, ${color} 0 ${em * 0.32}px, #05060F ${em * 0.32}px calc(100% - ${em * 0.32}px), ${color} calc(100% - ${em * 0.32}px))`,
      clipPath: hex, color: '#FFFFFF', fontWeight: 700, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.12}px ${em * 0.5}px`, letterSpacing: '.04em',
    }),
    nameFont: 'ui', nameScale: 1, nameTrack: '.02em', nameCw: 0.5, nameShadow: '0 0 6px #2CF6FF66', tilt: false, tape: false, stars: false, sheen: false,
    deco: (em, _w, full) => {
      const n = em * (full ? 1.5 : 1.3), bg = '#080A18'
      return { layers: [
        { top: 0, right: 0, width: n, height: n, background: `linear-gradient(225deg, ${bg} 0 calc(50% - 1px), #2CF6FF calc(50% - 1px) 50%, transparent 50%)` },
        { bottom: 0, left: 0, width: n, height: n, background: `linear-gradient(45deg, ${bg} 0 calc(50% - 1px), #2CF6FF calc(50% - 1px) 50%, transparent 50%)` },
      ] }
    },
  },
}
