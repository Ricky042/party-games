// War of Light ML bot (docs/ml.md): a rival's playing style, as a fixed nudge on buy choices. It is added to the net's
// score of every buy option whose card fits, before the net samples or picks. The shards keep the nudge beside each
// option, so the trainer adds the same one (ml/wolml/ppo.py) and the rival learns around it. Nothing is rewarded.
// Engines are built on cardKeywords here, not in features.ts: the net reads that one, and nothing here reaches the app.
import { dcCard } from '../../../data/dcCards'
import { CARD_IDS, KIND, type Decision, type Opt } from './encode'
import { COLOURS, cardKeywords, type Kw } from './features'

export const STYLE_BETA = 1.5

/** The ways of building a deck that a style rival (or engine practice) leans towards. A card with a `core` keyword is
 *  the engine's own; one with only a `partners` keyword feeds it. */
export const ENGINES = {
  madness: { core: ['Madness', 'Discard'], partners: ['Mill', 'Delirium'] },
  mill: { core: ['Mill'], partners: ['Discard', 'Madness'] },
  delirium: { core: ['Delirium', 'Destroy'], partners: ['Devour', 'Dredge', 'Mill'] },
  undying: { core: ['Undying', 'PilePlay'], partners: ['Mill'] },
  devour: { core: ['Devour', 'Destroy'], partners: ['Dredge', 'Tithe', 'Delirium'] },
  dredge: { core: ['Dredge', 'Tithe'], partners: ['Destroy', 'Devour', 'Delirium'] },
  resurrect: { core: ['Resurrect'], partners: ['Destroy', 'Devour', 'Dredge'] },
} as const satisfies Record<string, { core: readonly Kw[]; partners: readonly Kw[] }>

export type EngineName = keyof typeof ENGINES

export const isEngine = (name: string): name is EngineName => Object.keys(ENGINES).includes(name)

/** What a card that only feeds an engine weighs, beside one of its own (1). */
export const PARTNER = 0.5

/** How much a card fits an engine: its core 1, else a partner PARTNER, else 0. The larger counts, never the sum. */
export function engineWeight(engine: EngineName, cardId: string): 1 | typeof PARTNER | 0 {
  if (!cardId) return 0
  const { core, partners } = ENGINES[engine]
  const kw = cardKeywords(cardId)
  return core.some(k => kw.has(k)) ? 1 : partners.some(k => kw.has(k)) ? PARTNER : 0
}

export type Style = {
  /** mill: cards that Mill or work with Delirium; colour: cards of one Lantern colour; rush: the Super-Villain; cards:
   *  the cards named; engine: an engine's cards, its partners at half */
  kind: 'mill' | 'colour' | 'rush' | 'cards' | 'engine'
  colour?: string
  cards?: string[]
  engine?: EngineName
  beta: number
}

const KINDS: readonly Style['kind'][] = ['mill', 'colour', 'rush', 'cards', 'engine']

/** A style as written in a plan, a file or a bot name: 'mill', 'colour:red', 'rush', 'engine:madness', or the object
 *  (beta optional). */
export type StyleSpec = string | (Omit<Style, 'beta'> & { beta?: number })

/** A written style, checked; beta defaults to STYLE_BETA. Throws on one that could nudge nothing. */
export function styleOfSpec(spec: StyleSpec): Style {
  const [kind, arg] = typeof spec === 'string' ? spec.split(':') : []
  const s: Exclude<StyleSpec, string> = typeof spec === 'string'
    ? { kind: kind as Style['kind'], ...(!arg ? {} : kind === 'engine' ? { engine: arg as EngineName } : { colour: arg }) }
    : spec
  if (!KINDS.includes(s.kind)) throw new Error(`style: no such style ${JSON.stringify(spec)}`)
  if (s.kind === 'colour' && !(COLOURS as readonly string[]).includes(s.colour ?? '')) throw new Error(`style: no such colour in ${JSON.stringify(spec)}`)
  if (s.kind === 'cards' && !s.cards?.length) throw new Error(`style: no cards in ${JSON.stringify(spec)}`)
  if (s.kind === 'engine' && !isEngine(s.engine ?? '')) throw new Error(`style: no such engine in ${JSON.stringify(spec)}`)
  const beta = s.beta ?? STYLE_BETA
  if (!Number.isFinite(beta)) throw new Error(`style: beta in ${JSON.stringify(spec)}`)
  return { ...s, beta }
}

const BUYS: ReadonlySet<number> = new Set([KIND.buyLineUp, KIND.buySv, KIND.buyKick, KIND.buyCryptOwn, KIND.buyCryptFoe])

/** What the style adds to an option's score: beta on a buy that fits (an engine's partner: its share of it), else 0. */
export function styleBias(style: Style, opt: Opt): number {
  if (!BUYS.has(opt.kind)) return 0
  if (style.kind === 'rush') return opt.kind === KIND.buySv ? style.beta : 0
  const id = CARD_IDS[opt.c1]
  if (!id) return 0
  if (style.kind === 'engine') return style.beta * engineWeight(style.engine!, id)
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
