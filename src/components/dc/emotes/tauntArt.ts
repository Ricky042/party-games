// Taunts and memes (final_A/dc-chat/design/taunt-art.js, ported as written): 16 small rectangular emotes (viewBox
// 120 × 100) drawn with a hero's kit and the shared parts (emoteArt.ts withHero): the mood ground with 12 light rays
// and the halftone, the hero at 80%, the word stamped top-left (or at the bottom for LET HIM COOK). Loops in emotes.css.
import type { DcEmoteMood } from '../../../types/dc'
import type { EmoteParts } from './emoteArt'
import { withHero } from './emoteArt'

export interface TauntDef { id: DcEmoteMood; label: string; word: string; bg: string; ws?: number; wx?: number; wy?: number }
export const TAUNTS: TauntDef[] = [
  { id: 'lol', label: 'Point & laugh', word: 'LOL!', bg: '#f4cd4b' },
  { id: 'sip', label: 'Sip', word: 'SIP.', bg: '#8fd3d0' },
  { id: 'popcorn', label: 'Popcorn', word: 'NOM', bg: '#c9b6ec' },
  { id: 'zzz', label: 'Too slow', word: 'ZZZ', bg: '#9fb4ea' },
  { id: 'bye', label: 'Bye-bye', word: 'BYE!', bg: '#f28ab8' },
  { id: 'ez', label: 'Big brain', word: 'EZ', bg: '#9ad46f' },
  { id: 'loser', label: 'Loser L', word: 'L', bg: '#ef6b4e' },
  { id: 'cool', label: 'Shades', word: 'COOL.', bg: '#f7a64a' },
]
export const MEMES: TauntDef[] = [
  { id: 'skill', label: 'Skill issue', word: 'SKILL ISSUE', ws: 13, wx: 42, bg: '#9ad46f' },
  { id: 'ratio', label: 'Ratio', word: '', bg: '#8fd3d0' },
  { id: 'cook', label: 'Let him cook', word: 'LET HIM COOK', ws: 14, wx: 60, wy: 91, bg: '#f7a64a' },
  { id: 'aura', label: '+1000 aura', word: '+1000 AURA', ws: 13, wx: 40, bg: '#c9b6ec' },
  { id: 'sus', label: 'Sus', word: 'SUS', bg: '#ef6b4e' },
  { id: 'npc', label: 'NPC', word: 'NPC', bg: '#b9c2cc' },
  { id: 'w', label: 'Big W', word: '', bg: '#f4cd4b' },
  { id: 'mew', label: 'Mewing', word: 'SHH…', bg: '#9fb4ea' },
]
export const TAUNT = Object.fromEntries([...TAUNTS, ...MEMES].map(t => [t.id, t])) as Record<string, TauntDef>
/** A taunt or a meme (a tile), not one of the 8 square emotes. */
export const isTaunt = (mood: string) => !!TAUNT[mood]

let uid = 0
function art(id: string, P: EmoteParts): string {
  const { K, head, BODY, hand, fist, palm, chinHand, forearm, S, INK, MOUTH, TEAR } = P
  const G = (d: string, f: string, w = 2.5) => `<path d="${d}" fill="${f}" ${S} stroke-width="${w}"/>`
  const L = (d: string, c = INK, w = 2.4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
  const eyeC = K.mask ? (K.eye || '#fff') : INK
  const HD = (cls: string, inner: string) => `<g class="hd ${cls}" style="transform-origin:60px 90px;transform-box:view-box">${inner}</g>`
  switch (id) {
    case 'lol': return `<g class="bd tb">${BODY()}</g>${HD('tbob', `<g transform="rotate(-8 60 88)">${head('shut', 'up', 'laugh', `<path class="tear" d="M41,55 q-3,5 0,8 q3,-3 0,-8Z" fill="${TEAR}" ${S} stroke-width="1.4"/>`)}</g>`)}
${hand(fist(), 88, 112, 10, 1)}${hand(chinHand(), 30, 96, -62, 1.05, 'jab')}${L('M14,28 L22,34 M10,44 L19,46 M104,30 L96,36', INK, 2.6)}`
    case 'sip': return `<g class="bd">${BODY()}</g>${HD('', head('smug', 'think', 'flat') + `<g class="mug" style="transform-origin:78px 100px;transform-box:view-box"><g transform="translate(6,2)">
<rect x="58" y="64" width="22" height="24" rx="3" fill="#f6eedb" ${S}/>${L('M80,69 q9,0 9,8 q0,8 -9,8', INK, 3)}<path d="M61,66 L77,66" stroke="#7a4a2a" stroke-width="3"/>
${K.name === 'Batman' ? `<path d="M64,78 Q66,75 68,77 L69,74.5 L70,76.5 L71,74.5 L72,77 Q74,75 76,78 Q73,77.5 72,80 Q71,79 70,80.5 Q69,79 68,80 Q67,77.5 64,78Z" fill="${INK}"/>` : `<rect x="58" y="74" width="22" height="7" fill="${K.mugC || K.suit}"/>`}${hand(fist(), 69, 108, 0, .95)}</g></g>`)}
${[0, .5, 1].map((d, i) => `<path class="stm" style="animation-delay:${d}s" d="M${72 + i * 6},60 q-4,-6 0,-11 q4,-5 0,-11" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`).join('')}`
    case 'popcorn': {
      const k = (x: number, y: number, r = 4.2) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#fff6d8" ${S} stroke-width="1.6"/><circle cx="${x + 1}" cy="${y - 1}" r="1.3" fill="#f4cd4b"/></g>`
      return `<g class="bd">${BODY()}</g>${HD('', head('wide', 'up', `<path d="M53,77 Q60,83 67,77" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><circle cx="72" cy="74" r="3.2" fill="${K.skinSh || '#d39a6c'}" opacity=".7"/>`))}
<g class="kern">${k(78, 86)}${k(86, 83)}${k(94, 86)}${k(101, 84)}${k(90, 79)}${k(82, 80, 3.6)}${k(97, 79, 3.6)}</g>
${G('M72,88 L106,88 L101,122 L77,122Z', '#fff')}${L('M79,88 L81,122 M89,88 L89,122 M99,88 L97,122', '#d02d27', 4.2)}${G('M72,88 L106,88 L101,122 L77,122Z', 'none')}
<g class="toss" style="transform-origin:40px 112px;transform-box:view-box">${hand(fist(), 40, 104, -14, .95)}</g><g class="fly">${k(52, 70, 3.4)}</g>`
    }
    case 'zzz': return `<g class="bd">${BODY()}</g>${HD('nod', head(`<path d="M45,51 Q50,55 55,51 M65,51 Q70,55 75,51" fill="none" stroke="${eyeC}" stroke-width="3.2" stroke-linecap="round"/>`, 'sad', `<ellipse cx="60" cy="78" rx="6.5" ry="8.5" fill="${MOUTH}" ${S} stroke-width="2.2"/><path d="M55.5,82 Q60,79 64.5,82 Q62,86 60,86 Q58,86 55.5,82Z" fill="#e0646a"/>`) + `<g class="pat" style="transform-origin:46px 110px;transform-box:view-box">${hand(palm(), 46, 98, 22, .95)}</g>`)}
${([[86, 40, 15, 0], [96, 26, 19, .45], [106, 10, 23, .9]] as const).map(([x, y, s, d]) => `<text class="z" style="animation-delay:${d}s" x="${x}" y="${y}" text-anchor="middle" font-family="Bangers" font-size="${s}" fill="#fff" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke">Z</text>`).join('')}`
    case 'bye': return `<g class="bd">${BODY()}</g>${HD('tilt2', head('wink', null, 'smug'))}
${hand(palm(), 94, 98, 14, 1.05, 'wave')}${L('M104,50 Q110,58 108,68 M112,46 Q119,58 116,72', INK, 2.6)}`
    case 'ez': return `<g class="bd">${BODY()}</g>${HD('', head('smug', 'think', 'smirk') + `<g class="tap" style="transform-origin:100px 82px;transform-box:view-box">${hand(chinHand(), 100, 82, -15, 1)}</g>`)}
<g class="spark" style="transform-origin:100px 26px;transform-box:view-box"><polygon points="${P.star(4, 10, 2.8, 100, 26)}" fill="#fff" ${S} stroke-width="1.8"/></g>`
    case 'loser': {
      const lh = forearm() + `<rect x="-11" y="-20" width="22" height="21" rx="7" fill="${K.glove}" ${S}/><rect x="-11" y="-40" width="7" height="24" rx="3.4" fill="${K.glove}" ${S}/><rect x="-28" y="-19" width="20" height="7" rx="3.4" fill="${K.glove}" ${S}/>${L('M-1,-20 L-1,-14 M5,-19 L5,-14', INK, 1.8)}`
      return `<g class="bd">${BODY()}</g>${HD('wig', head('wink', null, `<path d="M50,76 Q60,81 70,76" fill="none" stroke="${K.lip || INK}" stroke-width="2.6" stroke-linecap="round"/><g class="tng" style="transform-origin:61px 78px;transform-box:view-box"><path d="M55.5,78 Q55,90 61,90 Q67,90 66.5,78Z" fill="#e0646a" ${S} stroke-width="2"/><path d="M61,80 L61,86" stroke="#b8434b" stroke-width="1.6" stroke-linecap="round"/></g>`) + `<g class="lw" style="transform-origin:102px 80px;transform-box:view-box">${hand(lh, 102, 80, -6, .95)}</g>`)}`
    }
    case 'skill': return `<g class="shr" style="transform-origin:60px 120px;transform-box:view-box"><g class="bd">${BODY()}</g>${HD('', head('smug', 'up', 'smug'))}${hand(palm(), 22, 94, -58, .9)}${hand(palm(), 98, 94, 58, .9)}</g>`
    case 'ratio': return `<g class="bd">${BODY()}</g>${HD('', head('smug', 'think', 'smirk'))}<g class="sign" style="transform-origin:96px 108px;transform-box:view-box"><path d="M95,36 L96,104" stroke="#8a5a2a" stroke-width="5" stroke-linecap="round"/><path d="M95,36 L96,104" stroke="${INK}" stroke-width="1.6" fill="none" opacity=".5"/>
<rect x="66" y="8" width="56" height="30" rx="3" fill="#fff" ${S}/><text x="94" y="31" text-anchor="middle" font-family="Bangers" font-size="22" letter-spacing="1" fill="${INK}">RATIO</text>${hand(fist(), 96, 104, 0, .9)}</g>`
    case 'cook': return `<g class="bd">${BODY()}</g>${HD('', head('shut', null, 'smirk') + `<path d="M42,22 Q36,10 46,8 Q50,0 60,4 Q70,0 74,8 Q84,10 78,22 L76,30 L44,30Z" fill="#fff" ${S}/><path d="M44,30 L76,30 L76,24 L44,24Z" fill="#fff" ${S} stroke-width="2"/>`)}
<g class="fl">${G('M14,100 Q12,90 18,86 Q18,94 22,92 Q22,84 28,80 Q28,90 32,92 Q36,88 36,82 Q42,90 40,100Z', '#f4cd4b', 2)}</g>${G('M8,100 L46,100 Q44,110 27,110 Q10,110 8,100Z', '#3a3a42')}${L('M46,102 L62,96', INK, 4)}
<g class="flip" style="transform-origin:27px 92px;transform-box:view-box">${K.name === 'Batman' ? `<path d="M16,94 Q21,89 24,92 L26,88 L27,91 L28,88 L30,92 Q33,89 38,94 Q33,93 31,97 Q29,95 27,98 Q25,95 23,97 Q21,93 16,94Z" fill="${INK}" stroke="${INK}" stroke-width="1"/>` : `<ellipse cx="27" cy="93" rx="11" ry="4" fill="#e8b25a" ${S} stroke-width="2"/>`}</g>
<g class="spat" style="transform-origin:94px 104px;transform-box:view-box">${L('M96,96 L104,58', INK, 6)}${L('M96,96 L104,58', '#8a5a2a', 3.4)}${G('M98,60 L110,62 L112,46 L100,44Z', '#c9cdd4', 2.2)}${hand(fist(), 94, 104, 8, .9)}</g>`
    case 'aura': return `<g class="au" style="transform-origin:60px 70px;transform-box:view-box"><path d="M8,121 Q8,86 30,82 Q26,52 34,34 Q44,10 60,8 Q76,10 86,34 Q94,52 90,82 Q112,86 112,121" fill="none" stroke="#fff6c0" stroke-width="10" stroke-linejoin="round"/><path d="M8,121 Q8,86 30,82 Q26,52 34,34 Q44,10 60,8 Q76,10 86,34 Q94,52 90,82 Q112,86 112,121" fill="none" stroke="${P.YEL}" stroke-width="4" stroke-linejoin="round"/></g>
<g class="bd">${BODY()}</g>${HD('', head('smug', 'smug', 'smug'))}<g>${G('M22,104 L92,96 L96,108 L26,116Z', K.sleeve || K.glove || INK, 2.5)}${G('M98,104 L28,96 L24,108 L94,116Z', K.sleeve || K.glove || INK, 2.5)}${hand(fist(), 95, 101, -75, .85)}${hand(fist(), 25, 101, 75, .85)}</g>
${([[16, 40, 0], [104, 28, .4], [100, 66, .8]] as const).map(([x, y, d]) => `<polygon class="spk2" style="animation-delay:${d}s;transform-origin:${x}px ${y}px;transform-box:view-box" points="${P.star(4, 8, 2.2, x, y)}" fill="#fff" ${S} stroke-width="1.6"/>`).join('')}`
    case 'sus': {
      const sq = `<path d="M44,50 L56,50 L55,53 L45,53Z M76,48 L64,48 L65,52 L75,52Z" fill="${K.mask ? (K.eye || '#fff') : '#fff'}" ${S} stroke-width="2"/><circle cx="53.5" cy="51.5" r="1.5" fill="${INK}"/><circle cx="73" cy="50" r="1.5" fill="${INK}"/>`
      return `<g class="lean" style="transform-origin:60px 120px;transform-box:view-box"><g class="bd">${BODY()}</g>${HD('', head(sq, 'think', 'flat') + hand(chinHand(), 74, 108, -12, 1))}</g><g class="qm">${['?', '?'].map((q, i) => `<text x="${94 + i * 10}" y="${34 - i * 12}" font-family="Bangers" font-size="${18 + i * 4}" fill="#fff" stroke="${INK}" stroke-width="3.5" paint-order="stroke">${q}</text>`).join('')}</g>`
    }
    case 'npc': {
      const dot = `<circle cx="50" cy="50" r="3" fill="${K.mask ? (K.eye || '#fff') : INK}" ${K.mask ? S : ''} ${K.mask ? 'stroke-width="1.6"' : ''}/><circle cx="70" cy="50" r="3" fill="${K.mask ? (K.eye || '#fff') : INK}" ${K.mask ? S : ''} ${K.mask ? 'stroke-width="1.6"' : ''}/>`
      return `<g class="idle"><g class="bd">${BODY()}</g>${HD('', head(dot, null, `<path d="M53,77 L67,77" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`))}</g>
<g><path d="M86,22 Q86,12 98,12 L106,12 Q116,12 116,22 Q116,32 106,32 L96,32 L90,38 L92,31 Q86,29 86,22Z" fill="#fff" ${S} stroke-width="2.2"/>${[0, 1, 2].map(i => `<circle class="dd" style="animation-delay:${i * .2}s" cx="${94 + i * 7}" cy="22" r="2.2" fill="${INK}"/>`).join('')}</g>`
    }
    case 'w': return `<g class="bd">${BODY()}</g>${HD('', head('shut', 'up', 'laugh'))}<g class="wc" style="transform-origin:60px 110px;transform-box:view-box">${hand(fist(), 30, 108, -20, .85)}${hand(fist(), 90, 108, 20, .85)}<rect x="74" y="34" width="40" height="44" rx="5" transform="rotate(10 94 56)" fill="${P.YEL}" ${S} stroke-width="3"/><text x="94" y="70" transform="rotate(10 94 56)" text-anchor="middle" font-family="Bangers" font-size="38" fill="#fff" stroke="${INK}" stroke-width="4" paint-order="stroke">W</text></g>`
    case 'mew': {
      const side = `<g class="sl"><path d="M45,49 L55,49 L54,52 L46,52Z M75,49 L65,49 L66,52 L74,52Z" fill="${K.mask ? (K.eye || '#fff') : '#fff'}" ${S} stroke-width="2"/>${K.mask ? '' : '<circle cx="47.5" cy="50.6" r="1.6" fill="' + INK + '"/><circle cx="67.5" cy="50.6" r="1.6" fill="' + INK + '"/>'}</g>`
      return `<g class="bd">${BODY()}</g>${HD('', head(side, 'smug', `<path d="M53,77 L67,77" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M41,70 L50,84 L70,84 L79,70" fill="none" stroke="${K.skinSh || INK}" stroke-width="2.4" stroke-linejoin="round"/>`) + hand(chinHand(), 68, 100, 0, .9))}`
    }
    case 'cool': return `<g class="bd">${BODY()}</g>${HD('', head('n', null, 'smug') + `<g class="shd"><path d="M39,43 L81,43 L80,48 Q78,57 69,56.5 Q62,56 61.5,48.5 L58.5,48.5 Q58,56 51,56.5 Q42,57 40,48Z" fill="#141414" ${S} stroke-width="2.2"/><path class="gl" d="M44,46.5 L50,46.5 M65,46.5 L71,46.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g>`)}
<g>${G('M22,104 L92,96 L96,108 L26,116Z', K.sleeve || K.glove || INK, 2.5)}${G('M98,104 L28,96 L24,108 L94,116Z', K.sleeve || K.glove || INK, 2.5)}${hand(fist(), 95, 101, -75, .85)}${hand(fist(), 25, 101, 75, .85)}</g>`
  }
  return ''
}

/** A taunt or meme tile, as SVG markup filling its box (120 × 100), drawn with `hero`'s kit (a kit id, emoteHeroId). */
export function taunt(id: string, o: { hero?: string; still?: boolean } = {}) {
  const t = TAUNT[id], u = 'tn' + (++uid)
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = i * 30 * Math.PI / 180, b = (i * 30 + 12) * Math.PI / 180
    return `${60},${46} ${(60 + 120 * Math.cos(a)).toFixed(1)},${(46 + 120 * Math.sin(a)).toFixed(1)} ${(60 + 120 * Math.cos(b)).toFixed(1)},${(46 + 120 * Math.sin(b)).toFixed(1)}`
  }).map(p => `<polygon points="${p}" fill="#fff" opacity=".22"/>`).join('')
  const fig = withHero(o.hero || 'batman', P => art(id, P))
  const wx = t.wx || 22, wy = t.wy || 22
  const wordEl = t.word ? `<g class="tw" style="transform-origin:${wx}px ${wy - 4}px;transform-box:view-box"><text x="${wx}" y="${wy}" transform="rotate(${t.wy ? -3 : -8} ${wx} ${wy - 4})" text-anchor="middle" font-family="Bangers" font-size="${t.ws || (t.word.length > 3 ? 17 : 20)}" letter-spacing=".5" fill="#fff" stroke="#1d1712" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${t.word}</text></g>` : ''
  return `<svg class="tn tn-${id}${o.still ? ' still' : ''}" viewBox="0 0 120 100" width="100%" height="100%" style="overflow:visible;display:block"><defs><pattern id="${u}" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.05" fill="rgba(29,23,18,.16)"/></pattern><clipPath id="c${u}"><rect x="3" y="3" width="114" height="94" rx="13"/></clipPath></defs>
<rect x="3" y="3" width="114" height="94" rx="13" fill="${t.bg}"/><g clip-path="url(#c${u})"><g class="rays" style="transform-origin:60px 46px;transform-box:view-box">${rays}</g><rect x="0" y="0" width="120" height="100" fill="url(#${u})"/>
<g transform="translate(13,4) scale(.8)">${fig}</g></g><rect x="3" y="3" width="114" height="94" rx="13" fill="none" stroke="#1d1712" stroke-width="3.5"/>
${wordEl}</svg>`
}
