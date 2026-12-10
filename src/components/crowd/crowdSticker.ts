// The crowd's emotes as stickers (the user's call: "Clash Royale style", our own art): chunky glossy drawings with a
// thick dark outline, a shine and a drop shadow, on a 64 grid. The little "Bloop" (a round blob with two nubs) is the
// crowd's mascot and pulls the faces; POW, GG and CORN are objects. `stickerSvg(e, uid)` is the markup inside a 64 × 64
// viewBox; `uid` keeps each copy's gradients its own.
import type { CrowdEmote } from '../../hooks/talkStore'

export const OUT = '#1d1430'
const SW = 3

const grad = (id: string, hi: string, lo: string) =>
  `<radialGradient id="${id}" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${lo}"/><stop offset="1" stop-color="${lo}" stop-opacity=".92"/></radialGradient>`
const lin = (id: string, top: string, bottom: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`
/** the shadow under the sticker */
const ground = (cx = 32, w = 20) => `<ellipse cx="${cx}" cy="59.5" rx="${w}" ry="3" fill="${OUT}" opacity=".28"/>`
/** a shine, top left of a round shape */
const shine = (cx: number, cy: number, rx: number, ry: number, rot = -28) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".6" transform="rotate(${rot} ${cx} ${cy})"/>`
/** Bloop: two nubs, the round body, its shine and a darker belly line */
function bloop(uid: string, hi: string, lo: string, cy = 36): string {
  return `<defs>${grad(uid + 'b', hi, lo)}</defs>${ground()}`
    + `<path d="M17 ${cy - 14} Q13 ${cy - 26} 22 ${cy - 23}Z M47 ${cy - 14} Q51 ${cy - 26} 42 ${cy - 23}Z" fill="${lo}" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`
    + `<circle cx="32" cy="${cy}" r="21" fill="url(#${uid}b)" stroke="${OUT}" stroke-width="${SW}"/>`
    + `<path d="M15 ${cy + 8} Q32 ${cy + 22} 49 ${cy + 8}" fill="none" stroke="${OUT}" stroke-width="1.6" opacity=".22" stroke-linecap="round"/>`
    + shine(23, cy - 11, 7, 3.6)
}
/** a big eye, pupil looking `dx`, `dy` */
const eye = (x: number, y: number, r = 6, dx = 0, dy = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${OUT}" stroke-width="2.4"/><circle cx="${x + dx}" cy="${y + dy}" r="${r * 0.52}" fill="${OUT}"/><circle cx="${x + dx - r * 0.18}" cy="${y + dy - r * 0.22}" r="${r * 0.18}" fill="#fff"/>`
const star4 = (x: number, y: number, s: number, fill = '#ffe45c') =>
  `<path d="M${x} ${y - s} Q${x + s * 0.22} ${y - s * 0.22} ${x + s} ${y} Q${x + s * 0.22} ${y + s * 0.22} ${x} ${y + s} Q${x - s * 0.22} ${y + s * 0.22} ${x - s} ${y} Q${x - s * 0.22} ${y - s * 0.22} ${x} ${y - s}Z" fill="${fill}" stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round"/>`
const drop = (x: number, y: number, s = 1, fill = '#7fd4ff') =>
  `<path d="M${x} ${y - 6 * s} Q${x + 4.4 * s} ${y + 0.5 * s} ${x + 3.2 * s} ${y + 3.2 * s} Q${x} ${y + 6.2 * s} ${x - 3.2 * s} ${y + 3.2 * s} Q${x - 4.4 * s} ${y + 0.5 * s} ${x} ${y - 6 * s}Z" fill="${fill}" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/><ellipse cx="${x - 1.2 * s}" cy="${y + 1 * s}" rx="${0.9 * s}" ry="${1.6 * s}" fill="#fff" opacity=".8"/>`
function burstPts(n: number, ro: number, ri: number, cx = 32, cy = 32, turn = -90): string {
  const p: string[] = []
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = (turn + i * 180 / n) * Math.PI / 180; p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)) }
  return p.join(' ')
}
const MOUTH = '#6b1630'
const TONGUE = '#ff6f8e'

export const STICKER: Record<CrowdEmote, (uid: string) => string> = {
  // a fist through a starburst
  pow: uid => `<defs>${grad(uid + 's', '#fff27a', '#ff9a1f')}${lin(uid + 'f', '#fff1dc', '#f6c59a')}</defs>${ground(32, 18)}`
    + `<polygon points="${burstPts(9, 29, 17, 32, 31, -80)}" fill="url(#${uid}s)" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`
    + `<path d="M9 14 L4 9 M55 50 L60 55 M56 12 L61 7" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/>`
    + `<g transform="translate(32 32) scale(1.22) translate(-32.5 -32)"><rect x="19" y="21" width="27" height="22" rx="8" fill="url(#${uid}f)" stroke="${OUT}" stroke-width="${SW}"/>`
    + `<path d="M26 21.5 V29 M32.5 21.5 V29 M39 21.5 V29" stroke="${OUT}" stroke-width="2.2" stroke-linecap="round"/>`
    + `<path d="M19.5 33 Q27 30 34 34.5 Q31 40 22 40" fill="#ffe2c4" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>`
    + shine(26, 24.5, 4.5, 1.8, -8) + `</g>`,
  // eyes like saucers, an O mouth, sparkles
  wow: uid => bloop(uid, '#ffd27a', '#ff8a2a')
    + `<path d="M17 22 Q23 16 29 21 M35 21 Q41 16 47 22" fill="none" stroke="${OUT}" stroke-width="2.8" stroke-linecap="round"/>`
    + eye(24, 32, 7, 0, 0.6) + eye(40, 32, 7, 0, 0.6)
    + `<ellipse cx="32" cy="47" rx="4.6" ry="5.8" fill="${MOUTH}" stroke="${OUT}" stroke-width="2.4"/>`
    + star4(8, 14, 5.5) + star4(57, 20, 4.2) + star4(55, 6, 2.8, '#fff'),
  // eyes squeezed shut, a huge laugh, tears flying
  haha: uid => bloop(uid, '#fff38a', '#ffc21f')
    + `<path d="M18 31 Q23.5 24 29 31 M35 31 Q40.5 24 46 31" fill="none" stroke="${OUT}" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="M19 37 Q32 40 45 37 Q44 54 32 54 Q20 54 19 37Z" fill="${MOUTH}" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>`
    + `<path d="M21.5 38.2 Q32 40.6 42.5 38.2 L42 41 Q32 43 22 41Z" fill="#fff"/>`
    + `<ellipse cx="32" cy="50" rx="6.5" ry="3.4" fill="${TONGUE}"/>`
    + drop(9, 30, 1.1) + drop(55, 30, 1.1) + drop(5, 42, 0.7) + drop(59, 42, 0.7),
  // knocked out: X eyes, wobbly mouth, a sweat drop, stars round its head
  oof: uid => bloop(uid, '#cdeeff', '#5fa8e6')
    + `<path d="M19 27 L28 35 M28 27 L19 35 M36 27 L45 35 M45 27 L36 35" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round"/>`
    + `<path d="M22 46 Q24.5 42 27 46 Q29.5 50 32 46 Q34.5 42 37 46 Q39.5 50 42 46" fill="none" stroke="${OUT}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`
    + star4(16, 12, 4.4) + star4(33, 5, 3.6) + star4(48, 8, 4)
    + drop(52, 26, 1.15),
  // a gold cup that says it
  gg: uid => `<defs>${lin(uid + 'c', '#fff08a', '#e59a12')}${lin(uid + 'p', '#7e5bff', '#4a2ec2')}</defs>${ground(32, 16)}`
    + `<path d="M15 14 Q4 14 7 25 Q9 32 18 32 M49 14 Q60 14 57 25 Q55 32 46 32" fill="none" stroke="${OUT}" stroke-width="5.5" stroke-linecap="round"/>`
    + `<path d="M15 14 Q4 14 7 25 Q9 32 18 32 M49 14 Q60 14 57 25 Q55 32 46 32" fill="none" stroke="#f6b52a" stroke-width="2.4" stroke-linecap="round"/>`
    + `<path d="M14 8 H50 V20 Q50 38 32 40 Q14 38 14 20Z" fill="url(#${uid}c)" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`
    + `<rect x="28" y="39" width="8" height="8" fill="#e59a12" stroke="${OUT}" stroke-width="2.6"/>`
    + `<rect x="17" y="46" width="30" height="11" rx="3" fill="url(#${uid}p)" stroke="${OUT}" stroke-width="${SW}"/>`
    + `<text x="32" y="31" text-anchor="middle" font-family="Bangers, 'Arial Black', system-ui, sans-serif" font-weight="900" font-size="17" fill="${OUT}" letter-spacing=".5">GG</text>`
    + shine(20, 14, 2.6, 5, 0) + star4(57, 6, 3.6, '#fff') + star4(7, 44, 3, '#ffe45c'),
  // on fire, grinning, a look that means it
  clutch: uid => `<defs>${lin(uid + 'h', '#ffe14d', '#ff3d1f')}</defs>`
    + `<path d="M14 30 Q9 17 17 8 Q18 16 23 17 Q22 6 32 1 Q31 11 38 14 Q41 7 47 6 Q45 14 50 19 Q55 24 50 32Z" fill="url(#${uid}h)" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`
    + bloop(uid, '#ffb067', '#ff5a2a', 38)
    + `<path d="M17 28 L29 32 M47 28 L35 32" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round"/>`
    + `<path d="M20 34 Q24.5 30 29 34 Q24.5 38 20 34Z M35 34 Q39.5 30 44 34 Q39.5 38 35 34Z" fill="#fff" stroke="${OUT}" stroke-width="2.2"/><circle cx="25" cy="34.4" r="2.2" fill="${OUT}"/><circle cx="39" cy="34.4" r="2.2" fill="${OUT}"/>`
    + `<path d="M21 43 Q32 51 43 43 Q41 50 32 51 Q23 50 21 43Z" fill="#fff" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/><path d="M27 45.5 V49.5 M32 46.5 V51 M37 45.5 V49.5" stroke="${OUT}" stroke-width="1.4"/>`,
  // grumpy, thumb down
  boo: uid => bloop(uid, '#e2cbff', '#9b6ee0')
    + `<path d="M17 25 L28 29 M47 25 L36 29" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round"/>`
    + `<path d="M19 33 Q24 30 29 33 Q24 37 19 33Z M35 33 Q40 30 45 33 Q40 37 35 33Z" fill="#fff" stroke="${OUT}" stroke-width="2.2"/><circle cx="24" cy="33.6" r="2" fill="${OUT}"/><circle cx="40" cy="33.6" r="2" fill="${OUT}"/>`
    + `<path d="M24 48 Q32 41 40 48" fill="none" stroke="${OUT}" stroke-width="3" stroke-linecap="round"/>`
    + `<g transform="rotate(8 52 44) translate(52 46) scale(1.3) translate(-52 -46)"><rect x="43" y="34" width="17" height="14" rx="5" fill="#ffd9b0" stroke="${OUT}" stroke-width="2.6"/><rect x="47" y="45" width="7" height="14" rx="3.5" fill="#ffd9b0" stroke="${OUT}" stroke-width="2.6"/><path d="M45 38.5 H52 M45 42.5 H52" stroke="${OUT}" stroke-width="1.6" stroke-linecap="round"/></g>`,
  // a striped bucket, overflowing
  popcorn: uid => `<defs><clipPath id="${uid}k"><path d="M13 26 H51 L46 58 H18Z"/></clipPath></defs>${ground(32, 15)}`
    + [[19, 21, 6.5], [28, 15, 7.5], [38, 16, 7], [46, 22, 6.2], [32, 24, 6], [23, 27, 5], [42, 27, 5]].map(([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff7d6" stroke="${OUT}" stroke-width="2.4"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.28}" fill="#fff"/>`).join('')
    + `<g clip-path="url(#${uid}k)"><rect x="10" y="24" width="44" height="36" fill="#fff"/>${[13, 23, 33, 43].map(x => `<path d="M${x} 24 L${x + 5} 24 L${x + 4} 60 L${x - 1} 60Z" fill="#ff4f7a"/>`).join('')}</g>`
    + `<path d="M13 26 H51 L46 58 H18Z" fill="none" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`
    + `<rect x="11" y="24" width="42" height="6" rx="3" fill="#ff4f7a" stroke="${OUT}" stroke-width="2.6"/>`
    + `<circle cx="7" cy="12" r="3.4" fill="#fff7d6" stroke="${OUT}" stroke-width="2"/><circle cx="56" cy="8" r="3" fill="#fff7d6" stroke="${OUT}" stroke-width="2"/>`
    + `<path d="M16 33 L18.5 52" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`,
}

let n = 0
/** a fresh id for one copy's gradients */
export const stickerUid = () => 'cs' + (++n).toString(36)
export const stickerSvg = (e: CrowdEmote, uid: string) => STICKER[e](uid)
