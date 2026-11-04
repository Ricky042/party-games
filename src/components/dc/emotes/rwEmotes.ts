// The Rework's table-talk kits (design_handoff_rework/design/rw-emotes.js, ported as written): with no heroes, each seat
// is a masked rookie in its seat's costume colour (README §4), on the DC chat handoff's grid and poses, so the 8 moods,
// the taunts and the memes all work unchanged. Kit ids are `rwSeat0`…`rwSeat5`, by seat number.
import type { EmoteKit, EmoteLib } from './emoteArt'

const COSTUME = ['#c8323a', '#2f5fd0', '#e07b22', '#2e8f57', '#7a4fc2', '#4a5163']
const DARK = ['#8e1f26', '#1f3f94', '#a8561a', '#1f6640', '#55348e', '#2f3442']
const SKIN = [['#f0c49b', '#d39a6c'], ['#c98e62', '#a06a42'], ['#8a5a3b', '#6a4229'], ['#e8b58c', '#c08560'], ['#6b4429', '#4f3020'], ['#f3d2b3', '#d8ad88']]
const HAIR = ['#1f2433', '#6b4226', '#1b1620', '#c98e2a', '#2a1a14', '#8a2f1f']
const HAIRD = [
  'M36,48 Q32,20 60,18 Q88,20 84,48 Q80,32 68,30 Q58,34 48,30 Q40,34 36,48Z',
  'M36,47 Q30,14 60,14 Q90,14 84,47 Q82,28 70,25 L64,31 L58,24 L50,30 Q40,30 36,47Z',
  'M34,52 Q28,16 60,15 Q92,16 86,52 Q84,34 74,30 Q60,38 46,30 Q36,36 34,52Z',
  'M37,46 Q36,22 60,20 Q84,22 83,46 Q76,34 60,33 Q44,34 37,46Z',
  'M35,50 Q30,18 60,17 Q90,18 85,50 Q80,30 60,29 Q40,30 35,50Z',
  'M36,48 Q34,20 62,18 Q90,22 84,48 Q74,28 52,31 Q42,36 36,48Z',
]
const MASK = 'M33,46 Q39,37 50,40 Q55,42 60,44 Q65,42 70,40 Q81,37 87,46 Q85,57 74,58 Q66,58 60,51 Q54,58 46,58 Q35,57 33,46Z'

export function reworkKits(lib: EmoteLib): Record<string, EmoteKit> {
  const { YEL, S, face } = lib
  const sh = (d: string, f: string, w = 2.5) => `<path d="${d}" fill="${f}" ${S} stroke-width="${w}"/>`
  const K: Record<string, EmoteKit> = {}
  for (let i = 0; i < 6; i++) {
    const c = COSTUME[i], d = DARK[i], [sk, ss] = SKIN[i]
    K['rwSeat' + i] = {
      name: 'Seat ' + (i + 1), set: 'rework', mask: true, skin: sk, neck: sk, suit: c, cape: d, glove: d, sleeve: c, hi: '#ffffff',
      pal: Object.entries({ costume: c, trim: d, skin: sk, hair: HAIR[i], chevron: YEL }),
      base: face(sk, ss),
      over: sh(HAIRD[i], HAIR[i]) + sh(MASK, c, 2.4),
      chest: sh('M46,101 L60,110 L74,101 L74,108 L60,117 L46,108Z', YEL, 2),
    }
  }
  return K
}

/** A seat's rookie, by seat number (0–5). */
export const rwSeatHero = (seat: number) => 'rwSeat' + (((seat % 6) + 6) % 6)

/** Each rookie's name colours for table talk: the costume's trim by day, the costume at night (heroTalk.ts). */
export const RW_TALK_COLORS: Record<string, [dark: string, light: string]> = Object.fromEntries(
  COSTUME.map((c, i) => ['rwSeat' + i, [DARK[i], c]]),
)
