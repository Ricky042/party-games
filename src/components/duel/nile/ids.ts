import type { CSSProperties } from 'react'
// Real ids -> the mockup's keys (wonder art and cinematics are keyed by the mockup's short names).
export const WONDER_KEY: Record<string, string> = {
  pyramids: 'pyramids', templeOfArtemis: 'artemis', hangingGardens: 'gardens', greatLibrary: 'library', colossus: 'colossus',
  greatLighthouse: 'lighthouse', mausoleum: 'mausoleum', circusMaximus: 'circus', piraeus: 'piraeus', sphinx: 'sphinx',
  statueOfZeus: 'zeus', appianWay: 'appian',
}

/** The poster look of each Wonder (#410): `k` the accent, `b` the tile body (top, bottom), `tag` the mood of its sky (the
 *  sky itself is `WSKY` in `gen/kit.js`, from `tools/duel-nile/wonderposter.mjs`). */
export interface WonderTone { k: string; b: [string, string]; tag: string }
export const WONDER_TONE: Record<string, WonderTone> = {
  pyramids: { k: '#ffb35c', b: ['#5a2a38', '#24121e'], tag: 'Desert dusk' },
  greatLibrary: { k: '#ffc24d', b: ['#4a2e18', '#1c120c'], tag: 'Amber lamplight' },
  colossus: { k: '#e08a3c', b: ['#5a3418', '#22140a'], tag: 'Bronze harbour' },
  templeOfArtemis: { k: '#6fd6a0', b: ['#16403a', '#081a1c'], tag: 'Moonlit grove' },
  hangingGardens: { k: '#9be05c', b: ['#1f4a2a', '#0a1c12'], tag: 'Green terraces' },
  mausoleum: { k: '#c9b4f0', b: ['#3c3858', '#14122a'], tag: 'Marble dusk' },
  circusMaximus: { k: '#ff6a55', b: ['#5a1420', '#1e080e'], tag: 'Red arena' },
  greatLighthouse: { k: '#7ab8ff', b: ['#10305a', '#050c1c'], tag: 'Sea at night' },
  piraeus: { k: '#4cc8f0', b: ['#143e86', '#071634'], tag: 'Blue harbour' },
  sphinx: { k: '#e8b070', b: ['#6a4020', '#221408'], tag: 'Sand and stars' },
  statueOfZeus: { k: '#ffd84d', b: ['#6a4c14', '#221808'], tag: 'Gold sky' },
  appianWay: { k: '#ff8fa8', b: ['#4a2a4a', '#180e1c'], tag: 'Rose road' },
}
const FALLBACK_TONE: WonderTone = { k: '#ffd58a', b: ['#3a2a52', '#140a22'], tag: '' }
export const wonderTone = (id: string): WonderTone => WONDER_TONE[id] ?? FALLBACK_TONE
/** The tone as the CSS variables the poster rules read. */
export const toneVars = (id: string) => { const t = wonderTone(id); return { '--k': t.k, '--b1': t.b[0], '--b2': t.b[1] } as CSSProperties }

/** A faint line emblem for each Wonder (a 48-unit box, drawn as a stroke). */
export const WONDER_EMBLEM: Record<string, string> = {
  pyramids: 'M3 42L24 7L45 42Z M13 42L24 23L35 42 M24 7V42',
  greatLibrary: 'M5 11H21Q24 12 24 16V41Q22 38 19 38H5Z M43 11H27Q24 12 24 16V41Q26 38 29 38H43Z M10 18H19 M10 24H19 M29 18H38 M29 24H38',
  colossus: 'M24 4a5 5 0 1 0 0 10a5 5 0 1 0 0-10Z M24 14V30M24 20L10 12M24 20L38 12M24 30L15 44M24 30L33 44',
  templeOfArtemis: 'M31 5A19 19 0 1 0 31 43A14 14 0 1 1 31 5Z M6 42L42 6M42 6H31M42 6V17',
  hangingGardens: 'M6 42Q6 9 42 6Q42 40 6 42Z M6 42L30 18 M16 33H26 M22 27H31',
  mausoleum: 'M3 42H45 M8 42V24H40V42 M3 24L24 5L45 24Z M18 42V30H30V42 M24 5V1',
  circusMaximus: 'M24 6a18 18 0 1 0 0 36a18 18 0 1 0 0-36Z M24 21a3 3 0 1 0 0 6a3 3 0 1 0 0-6Z M24 6V42M6 24H42M11 11L37 37M37 11L11 37',
  greatLighthouse: 'M19 43L21 15H27L29 43Z M17 15H31L24 6Z M31 11L46 5M31 15L46 21M17 11L2 5M17 15L2 21',
  piraeus: 'M24 4.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9Z M24 14V43M14 22H34M6 31Q9 44 24 43Q39 44 42 31M6 31L3 35M42 31L45 35',
  sphinx: 'M3 24Q24 4 45 24Q24 44 3 24Z M24 17a7 7 0 1 0 0 14a7 7 0 1 0 0-14Z M24 21.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z M24 4V0M10 8L8 4M38 8L40 4',
  statueOfZeus: 'M29 3L11 27H22L18 45L37 20H26Z',
  appianWay: 'M17 44L22 4M31 44L26 4M24 42V36M24 30V24M24 18V12',
}
/** The emblem as an SVG string (`fill` none, stroke the current colour). */
export const emblemSvg = (id: string, sw = 2.2) =>
  `<svg viewBox="-2 -2 52 52" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="${WONDER_EMBLEM[id] ?? WONDER_EMBLEM.pyramids}"/></svg>`
