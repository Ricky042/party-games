// Hero emotes (final_A/dc-chat/design/emote-art.js, ported as written): the 8 poses drawn in code on a 120 grid, and
// every hero a KIT (colours + head and body layers) dropped onto them. Batman's kit is here; the other 17 are in
// emoteHeroes.ts. The burst's colour is the mood, the same on every hero. The loops are CSS keyframes on named groups
// (emotes.css); `still` stops them. The stand-in stays only for a hero added later, before theirs are drawn.
import type { DcEmoteMood } from '../../../types/dc'
import { heroKits } from './emoteHeroes'
import { reworkKits } from './rwEmotes'

const INK = '#1d1712', YEL = '#f4cd4b', MOUTH = '#7a1f1f', TEAR = '#4fa3e0'

export interface EmoteMood { id: DcEmoteMood; label: string; word: string; color: string }
export const EMOTE_MOODS: EmoteMood[] = [
  { id: 'laugh', label: 'Laugh', word: 'HA HA!', color: '#f4cd4b' },
  { id: 'angry', label: 'Angry', word: 'GRRR!', color: '#ef6b4e' },
  { id: 'cry', label: 'Crying', word: 'SOB!', color: '#8cc0ea' },
  { id: 'gg', label: 'Thumbs up · GG', word: 'GG!', color: '#9ad46f' },
  { id: 'wow', label: 'Shocked', word: 'WOW!', color: '#f7a64a' },
  { id: 'think', label: 'Thinking', word: 'HMM…', color: '#c9b6ec' },
  { id: 'taunt', label: 'Taunt', word: 'COME ON!', color: '#f28ab8' },
  { id: 'facepalm', label: 'Facepalm', word: 'UGH.', color: '#b9c2cc' },
]
export const MOOD = Object.fromEntries(EMOTE_MOODS.map(m => [m.id, m])) as Partial<Record<DcEmoteMood, EmoteMood>>

/** A hero's kit: colours, and the layers drawn back → neck → base → over → eyes → brows → mouth → top, then chest (or a
 *  whole body). `mask`: glowing slit eyes in `eye`; otherwise white eyes with ink pupils. */
export interface EmoteKit {
  name: string; set: 'base' | 'jld' | 'rework'
  mask?: boolean; fins?: boolean; lash?: boolean
  cowl?: string; hi?: string; skin?: string; suit?: string; cape?: string; glove?: string; gloveHi?: string; sleeve?: string; cuff?: string
  neck?: string; eye?: string; eyeBack?: string; brow?: string; lip?: string
  /** the skin's shade (the taunts' cheeks and jaw line); a mug's band (SIP.) */
  skinSh?: string; mugC?: string
  back?: string; base: string; over?: string; top?: string; chest?: string; body?: string
  /** the colours, as named in Hero Emotes.html */
  pal?: [string, string][]
}

let uid = 0
let K: EmoteKit
export function star(n: number, ro: number, ri: number, cx: number, cy: number) {
  const p: string[] = []
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = (-90 + i * 180 / n) * Math.PI / 180; p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)) }
  return p.join(' ')
}
const S = `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`
/** shared head shapes for the kits */
export const lib = {
  INK, YEL, S, star,
  // Batman-style lower face (masked heroes): the skin under a cowl
  lower: (sk: string, sh: string) => `<path d="M40,63 Q46,57 53,59 L60,67 L67,59 Q74,57 80,63 L80,71 Q77,84 60,87 Q43,84 40,71 Z" fill="${sk}" ${S}/><path d="M45,79 Q60,88 75,79" fill="none" stroke="${sh}" stroke-width="2.2" stroke-linecap="round"/>`,
  // an open face (unmasked heroes), with or without ears
  face: (sk: string, sh: string, ears = true) => (ears ? `<path d="M39,50 Q31,48 31,56 Q32,64 39,63Z M81,50 Q89,48 89,56 Q88,64 81,63Z" fill="${sk}" ${S}/>` : '') + `<path d="M37,44 Q37,25 60,24 Q83,25 83,44 L82,64 Q79,84 60,88 Q41,84 38,64Z" fill="${sk}" ${S} stroke-width="3"/><path d="M46,81 Q60,89 74,81" fill="none" stroke="${sh}" stroke-width="2.2" stroke-linecap="round"/>`,
  // the standard torso: outer = cape/shoulders, inner = suit
  torso: (cape: string, suit: string) => `<path d="M4,121 Q8,96 34,88 L60,95 L86,88 Q112,96 116,121Z" fill="${cape}" ${S} stroke-width="3"/><path d="M24,121 Q28,99 44,91 L60,97 L76,91 Q92,99 96,121Z" fill="${suit}" ${S}/>`,
}
export type EmoteLib = typeof lib

// hands: wrist at 0,0, fingers up (−y). Colours come from the kit: glove (hand), sleeve (forearm), fins (Batman's gauntlet fins)
const forearm = () => `<path d="M-9,0 L-10,26 L10,26 L9,0Z" fill="${K.sleeve || K.glove}" ${S}/>` + (K.fins ? `<path d="M-10,6 L-17,9 L-10,12Z M-10,13 L-17,16 L-10,19Z" fill="${K.glove}" ${S}/>` : '') + (K.cuff ? `<path d="M-9.3,0 L-9.6,5 L9.6,5 L9.3,0Z" fill="${K.cuff}" ${S} stroke-width="2"/>` : '')
const fist = () => forearm() + `<rect x="-11" y="-20" width="22" height="21" rx="7" fill="${K.glove}" ${S}/><path d="M-5,-20 L-5,-14 M1,-20 L1,-14 M6,-19 L6,-14 M-11,-9 Q-2,-6 5,-10" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`
const thumb = () => forearm() + `<rect x="-11" y="-18" width="22" height="19" rx="7" fill="${K.glove}" ${S}/><path d="M-2,-13 L11,-13 M-2,-8 L11,-8 M-2,-3 L10,-3" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><path d="M-11,-15 L-11,-31 Q-11,-37 -5,-37 Q1,-37 1,-31 L1,-17Z" fill="${K.glove}" ${S}/><path d="M-9,-31 Q-7,-34 -4,-34" fill="none" stroke="${K.gloveHi || K.hi}" stroke-width="1.6" stroke-linecap="round"/>`
const palm = (cls = '') => forearm() + `<path d="M-12,-8 L-20,-17 Q-23,-21 -19,-23 L-10,-15Z" fill="${K.glove}" ${S}/>` + [-8.5, -3, 2.5, 8].map((x, i) => `<g class="${cls} f${i}" style="transform-origin:${x}px -17px;transform-box:view-box"><rect x="${x - 2.9}" y="${-33 + Math.abs(i - 1.5) * 2}" width="5.8" height="${17 - Math.abs(i - 1.5) * 2}" rx="2.9" fill="${K.glove}" ${S}/></g>`).join('') + `<rect x="-12" y="-20" width="24" height="21" rx="7" fill="${K.glove}" ${S}/>`
const chinHand = () => forearm() + `<rect x="-11" y="-20" width="22" height="21" rx="7" fill="${K.glove}" ${S}/><rect x="-11" y="-38" width="6.5" height="22" rx="3.2" fill="${K.glove}" ${S}/><path d="M-1,-20 L-1,-14 M5,-19 L5,-14" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`
const hand = (fn: string, x: number, y: number, r = 0, s = 1, cls = '') => `<g transform="translate(${x},${y}) rotate(${r}) scale(${s})"><g class="${cls}" style="transform-origin:0 0;transform-box:view-box">${fn}</g></g>`
// eyes: masked heroes get glowing slits (kit.eye, default white); open faces get white eyes with ink pupils
function eyes(e: string) {
  const m = K.mask, f = m ? (K.eye || '#fff') : '#fff', L = m ? f : INK
  const P = (pts: [number, number][], r = 1.9) => m ? '' : pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`).join('')
  const lash = K.lash && e !== 'shut' && e !== 'palm' ? `<path d="M45,47.5 L41,44.5 M75,47.5 L79,44.5" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>` : ''
  const o: Record<string, string> = {
    n: `<path d="M45,46 L55,50 L54,53 L46,51Z M75,46 L65,50 L66,53 L74,51Z" fill="${f}" ${S} stroke-width="2"/>` + P([[50, 50.3], [70, 50.3]]),
    angry: `<path d="M44,44 L56,51 L55,54 L45,50Z M76,44 L64,51 L65,54 L75,50Z" fill="${f}" ${S} stroke-width="2"/>` + P([[50.5, 50.6], [69.5, 50.6]]),
    shut: `<path d="M45,52 Q50,45 55,52 M65,52 Q70,45 75,52" fill="none" stroke="${L}" stroke-width="3.2" stroke-linecap="round"/>`,
    sad: `<path d="M45,51 L55,47 L55,51 L46,54Z M75,51 L65,47 L65,51 L74,54Z" fill="${f}" ${S} stroke-width="2"/>` + P([[50.5, 50.8], [69.5, 50.8]]),
    wide: `<g class="eyes"><ellipse cx="50" cy="49" rx="5.8" ry="6.4" fill="${f}" ${S} stroke-width="2"/><ellipse cx="70" cy="49" rx="5.8" ry="6.4" fill="${f}" ${S} stroke-width="2"/>${P([[50, 49.5], [70, 49.5]], 2.7)}</g>`,
    wink: `<path d="M45,46 L55,50 L54,53 L46,51Z" fill="${f}" ${S} stroke-width="2"/><path d="M65,51 Q70,47 75,51" fill="none" stroke="${L}" stroke-width="3.2" stroke-linecap="round"/>` + P([[50, 50.3]]),
    smug: `<path d="M45,49 L55,49 L54,52 L46,52Z M75,49 L65,49 L66,52 L74,52Z" fill="${f}" ${S} stroke-width="2"/>` + P([[51.5, 50.6], [71.5, 50.6]], 1.6),
    think: `<path d="M45,51 L55,51" stroke="${L}" stroke-width="3" stroke-linecap="round"/><path d="M75,45 L65,48 L66,52 L74,50Z" fill="${f}" ${S} stroke-width="2"/>` + P([[70, 49]]),
    palm: `<path d="M45,51 L54,51" stroke="${L}" stroke-width="3" stroke-linecap="round"/>`,
  }
  // a pose can pass its own eyes (the taunts: sleepy, squinting, sliding)
  return (K.eyeBack || '') + (o[e] ?? e) + (o[e] ? lash : '')
}
function brow(b: string) {
  const c = K.brow || INK
  return ({
    angry: `<path d="M42,40 L57,47 M78,40 L63,47" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>`,
    sad: `<path d="M44,45 L56,40 M76,45 L64,40" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
    up: `<path d="M44,40 Q50,36 56,40 M64,40 Q70,36 76,40" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
    smug: `<path d="M44,45 L56,46"  stroke="${c}" stroke-width="3" stroke-linecap="round"/><g class="brow"><path d="M64,42 Q70,37 77,41" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/></g>`,
    think: `<path d="M44,47 L56,48" stroke="${c}" stroke-width="3" stroke-linecap="round"/><path d="M64,41 Q70,36 77,40" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
  } as Record<string, string>)[b]
}
function mouth(m: string) {
  const l = K.lip || INK
  return ({
    laugh: `<path d="M47,71 Q60,68 73,71 Q71,87 60,87 Q49,87 47,71Z" fill="${MOUTH}" ${S}/><path d="M49.5,72 Q60,70 70.5,72 L69.5,75.5 Q60,74 50.5,75.5Z" fill="#fff"/><path d="M54,83 Q60,80 66,83" fill="none" stroke="#e0646a" stroke-width="2.4" stroke-linecap="round"/>`,
    grit: `<rect x="49" y="72" width="22" height="9" rx="2.5" fill="#fff" ${S} stroke-width="2.2"/><path d="M49,76.5 L71,76.5 M54.5,72 L54.5,81 M60,72 L60,81 M65.5,72 L65.5,81" stroke="${INK}" stroke-width="1.5"/>`,
    cry: `<path d="M50,84 Q51,73 60,73 Q69,73 70,84 Q65,80 60,81 Q55,80 50,84Z" fill="${MOUTH}" ${S} stroke-width="2.2"/><path d="M54,76 Q60,74.5 66,76" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
    smirk: `<path d="M51,76 Q60,83 70,72" fill="none" stroke="${l}" stroke-width="2.6" stroke-linecap="round"/><path d="M68,71 L71,73" stroke="${l}" stroke-width="2" stroke-linecap="round"/>`,
    o: `<ellipse class="om" cx="60" cy="78" rx="5" ry="6.5" fill="${MOUTH}" ${S} stroke-width="2.2"/>`,
    flat: `<path d="M54,78 Q60,77 67,75" fill="none" stroke="${l}" stroke-width="2.6" stroke-linecap="round"/>`,
    smug: `<path d="M50,77 Q57,80 64,77 Q68,75 71,72" fill="none" stroke="${l}" stroke-width="2.6" stroke-linecap="round"/>`,
    sigh: `<path d="M53,80 Q60,76 67,80" fill="none" stroke="${l}" stroke-width="2.6" stroke-linecap="round"/>`,
  } as Record<string, string>)[m] ?? m
}
// layer order: back (hair/collar/halo behind) → neck → base (cowl or face) → over (hair, masks, beards) → eyes → brows → mouth → extras → top (hats, tiaras, fangs)
function head(e: string, b: string | null, m: string, x = '') {
  return `${K.back || ''}<path d="M50,80 L50,93 L70,93 L70,80Z" fill="${K.neck || K.cowl || K.skin}" ${S}/>${K.base}${K.over || ''}${eyes(e)}${b ? brow(b) : ''}${mouth(m)}${x}${K.top || ''}`
}
const BODY = () => K.body || (lib.torso(K.cape ?? INK, K.suit ?? INK) + (K.chest || ''))
const word = (t: string, x: number, y: number, r: number, s: number, c = '#fff') => `<g class="wd" style="transform-origin:${x}px ${y}px;transform-box:view-box"><text x="${x}" y="${y}" transform="rotate(${r} ${x} ${y})" text-anchor="middle" font-family="Bangers" font-size="${s}" letter-spacing=".5" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${t}</text></g>`
// the 8 square emotes' figures (the taunts and memes are tauntArt.ts)
const FIG: Record<string, () => string> = {
  laugh: () => `<g class="bd">${BODY()}</g><g class="hd" style="transform-origin:60px 90px;transform-box:view-box"><g transform="rotate(-7 60 88)">${head('shut', null, 'laugh')}</g></g>
<path class="tk" d="M26,40 Q22,48 26,56 M20,36 Q14,48 20,60 M94,40 Q98,48 94,56 M100,36 Q106,48 100,60" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>${word('HA HA!', 88, 24, 10, 21)}`,
  angry: () => `<g class="bd">${BODY()}</g><g class="hd" style="transform-origin:60px 90px;transform-box:view-box">${head('angry', 'angry', 'grit')}</g>
<g class="vein" style="transform-origin:83px 25px;transform-box:view-box"><path d="M76,19 Q81,23 80,28 M90,19 Q85,23 86,28 M76,31 Q81,27 86,28" fill="none" stroke="#c4171b" stroke-width="3.2" stroke-linecap="round"/></g>
${hand(fist(), 98, 72, 14, 1, 'shk')}${word('GRRR!', 28, 24, -12, 21)}`,
  cry: () => `<g class="bd heave">${BODY()}</g><g class="hd heave" style="transform-origin:60px 90px;transform-box:view-box">${head('sad', 'sad', 'cry', `<path d="M48,54 Q45,64 47,74 M72,54 Q75,64 73,74" fill="none" stroke="${TEAR}" stroke-width="4.5" stroke-linecap="round"/><path d="M47,57 Q46,62 46.5,66" fill="none" stroke="#d8eefc" stroke-width="1.5" stroke-linecap="round"/>`)}</g>
${([[44, 70, 0], [76, 70, .35], [46, 70, .7], [74, 70, 1.05]] as const).map(([x, y, d]) => `<path class="drop" style="animation-delay:${d}s" d="M${x},${y} q-3.5,6 0,9 q3.5,-3 0,-9Z" fill="${TEAR}" ${S} stroke-width="1.6"/>`).join('')}${word('SOB!', 92, 24, 10, 22)}`,
  gg: () => `<g class="bd">${BODY()}</g><g class="hd" style="transform-origin:60px 90px;transform-box:view-box">${head('wink', null, 'smirk')}</g>
${hand(thumb(), 92, 90, -8, 1.05, 'pump')}<g class="spk" style="transform-origin:101px 41px;transform-box:view-box"><polygon points="${star(4, 9, 2.6, 101, 41)}" fill="#fff" ${S} stroke-width="1.8"/></g>${word('GG!', 27, 28, -12, 27)}`,
  wow: () => `<g class="jump"><g class="bd">${BODY()}</g><g class="hd">${head('wide', 'up', 'o')}</g>
${hand(palm(), 26, 74, -28, .95)}${hand(palm(), 94, 74, 28, .95)}</g>
<g class="shock"><path d="M20,22 L27,31 M14,40 L24,43 M100,22 L93,31 M106,40 L96,43 M60,4 L60,13" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>${word('WOW!', 60, 26, -6, 20)}`,
  think: () => `<g class="bd">${BODY()}</g><g class="hd tilt" style="transform-origin:60px 90px;transform-box:view-box">${head('think', 'think', 'flat')}${hand(chinHand(), 74, 108, -12, 1)}</g>
<circle class="dt d1" cx="88" cy="32" r="3" fill="#fff" ${S} stroke-width="2"/><circle class="dt d2" cx="96" cy="23" r="4.3" fill="#fff" ${S} stroke-width="2"/><g class="dt d3"><circle cx="106" cy="11" r="7.5" fill="#fff" ${S} stroke-width="2"/><text x="106" y="15.5" text-anchor="middle" font-family="Bangers" font-size="13" fill="${INK}">?</text></g>${word('HMM…', 27, 26, -10, 20)}`,
  taunt: () => `<g class="bd">${BODY()}</g><g class="hd tilt2" style="transform-origin:60px 90px;transform-box:view-box">${head('smug', 'smug', 'smug')}</g>
${hand(palm('crl'), 96, 100, 18, 1.05)}${word('COME ON!', 40, 22, -8, 18)}`,
  facepalm: () => `<g class="bd">${BODY()}</g><g class="hd droop" style="transform-origin:60px 90px;transform-box:view-box">${head('palm', null, 'sigh')}
<g class="slap">${hand(palm(), 70, 88, -12, 1.35)}</g></g><path class="sweat" d="M30,38 q-4,7 0,10 q4,-3 0,-10Z" fill="#bfe3fb" ${S} stroke-width="1.8"/>${word('UGH.', 28, 24, -10, 22)}`,
}

// ── Batman ──
const B = { cowl: '#3d4760', hi: '#5d6a88', skin: '#f0c49b', skinSh: '#d39a6c', suit: '#7d8799', cape: '#262c3d', glove: '#2c3346' }
const BATMAN: EmoteKit = {
  name: 'Batman', set: 'base', mask: true, fins: true, cowl: B.cowl, hi: B.hi, skin: B.skin, skinSh: B.skinSh, suit: B.suit, cape: B.cape, glove: B.glove,
  pal: [['cowl', B.cowl], ['skin', B.skin], ['suit', B.suit], ['cape', B.cape], ['glove', B.glove]],
  base: `<path d="M40,13 L46,33 Q53,30 60,30 Q67,30 74,33 L80,13 L85,40 Q89,55 84,68 L79,80 Q60,90 41,80 L36,68 Q31,55 35,40 Z" fill="${B.cowl}" ${S} stroke-width="3"/>
<path d="M39,42 Q43,35 51,33" fill="none" stroke="${B.hi}" stroke-width="3" stroke-linecap="round"/><path d="M42,20 L44,28" stroke="${B.hi}" stroke-width="2" stroke-linecap="round"/>` + lib.lower(B.skin, B.skinSh),
  chest: `<ellipse cx="60" cy="109" rx="13" ry="7.5" fill="${YEL}" ${S} stroke-width="2.2"/><path d="M49.5,109 Q53,105 56,107 L58,103.6 L60,106 L62,103.6 L64,107 Q67,105 70.5,109 Q66.5,108 64.5,112 Q62,110 60,113 Q58,110 55.5,112 Q53.5,108 49.5,109Z" fill="${INK}"/>`,
}
/** Every hero drawn, by the handoff's ids (`emoteHeroId` maps the game's). */
export const HEROES: Record<string, EmoteKit> = { batman: BATMAN, ...heroKits(lib), ...reworkKits(lib) }

/** The game's hero ids that the handoff names differently. */
const APP_TO_KIT: Record<string, string> = {
  johnConstantineCharacter: 'constantine', swampThingJld: 'swamp', doctorFate: 'fate', doctorFateLordOfOrder: 'fateOrder',
  deadmanCharacter: 'deadman', detectiveChimpCharacter: 'chimp', madameXanaduCharacter: 'xanadu', manBatCharacter: 'manbat',
  wonderWomanCharacter: 'wonderWomanJld',
}
/** The kit for a hero of the game's, or undefined for one not drawn (it gets the stand-in). */
export const emoteHeroId = (hero: string | undefined) => { const id = hero ? APP_TO_KIT[hero] ?? hero : ''; return HEROES[id] ? id : undefined }

/** A hero's emote, as SVG markup, filling its box. */
export function hero(id: string, mood: DcEmoteMood, o: { still?: boolean } = {}) {
  K = HEROES[id] || BATMAN
  const m = MOOD[mood] ?? EMOTE_MOODS[0], idd = 'ht' + (++uid)
  return `<svg class="emo em-${mood}${o.still ? ' still' : ''}" data-hero="${HEROES[id] ? id : 'batman'}" viewBox="0 0 120 120" width="100%" height="100%" style="overflow:visible;display:block"><defs><pattern id="${idd}" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.05" fill="rgba(29,23,18,.16)"/></pattern></defs>
<g class="bst" style="transform-origin:60px 60px;transform-box:view-box"><polygon points="${star(16, 58, 49, 60, 60)}" fill="${m.color}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><polygon points="${star(16, 58, 49, 60, 60)}" fill="url(#${idd})"/></g>
${FIG[mood]()}</svg>`
}

/** Stand-in, kept for any hero added later before their 8 are drawn: the same burst, their card art in a disc, the word. */
export function standIn(art: string | undefined, mood: DcEmoteMood, o: { still?: boolean } = {}) {
  const m = MOOD[mood] ?? EMOTE_MOODS[0], id = 'ht' + (++uid)
  return `<div class="emo em-${mood} stand${o.still ? ' still' : ''}" style="position:relative;width:100%;height:100%"><svg viewBox="0 0 120 120" width="100%" height="100%" style="overflow:visible;display:block;position:absolute;inset:0"><defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.05" fill="rgba(29,23,18,.16)"/></pattern></defs>
<g class="bst" style="transform-origin:60px 60px;transform-box:view-box"><polygon points="${star(16, 58, 49, 60, 60)}" fill="${m.color}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><polygon points="${star(16, 58, 49, 60, 60)}" fill="url(#${id})"/></g>
</svg><i style="position:absolute;left:20%;top:21.7%;width:60%;height:60%;border-radius:50%;background:${art ? `url(${art}) center 25%/cover` : INK};box-shadow:0 0 0 2.5px ${INK};box-sizing:border-box"></i><svg viewBox="0 0 120 120" width="100%" height="100%" style="overflow:visible;display:block;position:absolute;inset:0">${word(m.word, 60, 22, -6, 20)}</svg></div>`
}

/** The shared parts, drawn with a hero's kit (the taunts and memes, tauntArt.ts). */
export interface EmoteParts {
  K: EmoteKit; head: typeof head; BODY: typeof BODY; hand: typeof hand; fist: typeof fist; thumb: typeof thumb; palm: typeof palm
  chinHand: typeof chinHand; forearm: typeof forearm; word: typeof word; S: string; INK: string; YEL: string; MOUTH: string; TEAR: string; star: typeof star
}
export function withHero<T>(id: string, fn: (p: EmoteParts) => T): T {
  const prev = K
  K = HEROES[id] || BATMAN
  try { return fn({ K, head, BODY, hand, fist, thumb, palm, chinHand, forearm, word, S, INK, YEL, MOUTH, TEAR, star }) } finally { K = prev }
}
