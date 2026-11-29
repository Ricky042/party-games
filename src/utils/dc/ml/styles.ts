// War of Light ML bot (docs/ml.md): a rival's playing style, as a fixed nudge on buy choices. It is added to the net's
// score of every buy option whose card fits, before the net samples or picks. The shards keep the nudge beside each
// option, so the trainer adds the same one (ml/wolml/ppo.py) and the rival learns around it. Nothing is rewarded.
import { dcCard } from '../../../data/dcCards'
import { CARD_IDS, KIND, type Decision, type Opt } from './encode'
import { COLOURS, cardKeywords } from './features'

export const STYLE_BETA = 1.5

export type Style = {
  /** mill: cards that Mill or work with Delirium; colour: cards of one Lantern colour; rush: the Super-Villain; cards:
   *  the cards named */
  kind: 'mill' | 'colour' | 'rush' | 'cards'
  colour?: string
  cards?: string[]
  beta: number
}

const KINDS: readonly Style['kind'][] = ['mill', 'colour', 'rush', 'cards']

/** A style as written in a plan, a file or a bot name: 'mill', 'colour:red', 'rush', or the object (beta optional). */
export type StyleSpec = string | (Omit<Style, 'beta'> & { beta?: number })

/** A written style, checked; beta defaults to STYLE_BETA. Throws on one that could nudge nothing. */
export function styleOfSpec(spec: StyleSpec): Style {
  const [kind, arg] = typeof spec === 'string' ? spec.split(':') : []
  const s: Exclude<StyleSpec, string> = typeof spec === 'string'
    ? { kind: kind as Style['kind'], ...(arg ? { colour: arg } : {}) }
    : spec
  if (!KINDS.includes(s.kind)) throw new Error(`style: no such style ${JSON.stringify(spec)}`)
  if (s.kind === 'colour' && !(COLOURS as readonly string[]).includes(s.colour ?? '')) throw new Error(`style: no such colour in ${JSON.stringify(spec)}`)
  if (s.kind === 'cards' && !s.cards?.length) throw new Error(`style: no cards in ${JSON.stringify(spec)}`)
  const beta = s.beta ?? STYLE_BETA
  if (!Number.isFinite(beta)) throw new Error(`style: beta in ${JSON.stringify(spec)}`)
  return { ...s, beta }
}

const BUYS: ReadonlySet<number> = new Set([KIND.buyLineUp, KIND.buySv, KIND.buyKick, KIND.buyCryptOwn, KIND.buyCryptFoe])

/** What the style adds to an option's score: beta on a buy that fits, else 0. */
export function styleBias(style: Style, opt: Opt): number {
  if (!BUYS.has(opt.kind)) return 0
  if (style.kind === 'rush') return opt.kind === KIND.buySv ? style.beta : 0
  const id = CARD_IDS[opt.c1]
  if (!id) return 0
  const fits = style.kind === 'mill' ? cardKeywords(id).has('Mill') || cardKeywords(id).has('Delirium')
    : style.kind === 'colour' ? dcCard(id).wl?.colour === style.colour
      : style.cards!.includes(id)
  return fits ? style.beta : 0
}

/** netBot's `bias` for a style: each option's nudge, or null when none of them gets one. */
export function biasOf(style: Style): (d: Decision) => Float64Array | null {
  return d => {
    const b = Float64Array.from(d.options, o => styleBias(style, o))
    return b.some(x => x !== 0) ? b : null
  }
}
