// 7 Wonders Duel: the small pieces every surface uses (HANDOFF_SEVENWONDERS.md §9.2).
// Glyphs are stroke only on a 24-unit grid (design/icons.tsx's rule); a chip puts one on a tinted ground so the
// five resources read apart by shape AND tint. Numbers sit on coins, shields and laurels in Recursive.

import type { CSSProperties, ReactNode } from 'react'
import type { CardColour, Effect, Resource, Science, Mythology, Cost } from '../../types/duel'
import type { CostView } from './view'
import { COLOURS, RESOURCES, SHIELD, LAUREL, COIN, POINTS, SCIENCE, SCIENCE_INK, CHAINS, FACE, OPPONENT, MYTHOLOGIES } from './art'

// The game's UI face comes from its skin (skin.ts sets --7w-ui on the scene); Recursive outside it.
const NUM: CSSProperties = { fontFamily: "var(--7w-ui, 'Recursive'), system-ui, sans-serif", fontVariantNumeric: 'tabular-nums', fontWeight: 760 }
export const LABEL_FONT: CSSProperties = { fontFamily: "var(--7w-ui, 'Recursive'), system-ui, sans-serif" }

export function Glyph({ d, size = 24, color = 'currentColor', sw = 1.8, fill = 'none', style, title }: {
  d: string; size?: number; color?: string; sw?: number; fill?: string; style?: CSSProperties; title?: string
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} aria-label={title} style={{ display: 'block', flex: 'none', ...style }}>
      <path d={d} />
    </svg>
  )
}

/** A resource on its tinted chip (radius 22% of the size). */
export function ResourceChip({ r, size = 20, dim, style }: { r: Resource; size?: number; dim?: boolean; style?: CSSProperties }) {
  const a = RESOURCES[r]
  return (
    <span title={a.name} style={{ width: size, height: size, borderRadius: Math.round(size * 0.22), background: a.tint, boxShadow: `inset 0 0 0 1px rgba(31,26,21,.35)`,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', opacity: dim ? 0.45 : 1, ...style }}>
      <Glyph d={a.d} size={Math.round(size * 0.84)} color={FACE.ink} sw={size < 16 ? 2.2 : 1.9} />
    </span>
  )
}

/** A coin with its number. */
export function Coin({ n, size = 20, style, minus }: { n?: number | string; size?: number; style?: CSSProperties; minus?: boolean }) {
  return (
    <span title={n != null ? `${n} coins` : 'coins'} style={{ width: size, height: size, borderRadius: '50%', background: COIN.face, boxShadow: `inset 0 0 0 ${size >= 20 ? 1.5 : 1}px ${COIN.rim}`,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', color: COIN.ink, ...NUM, fontSize: Math.round(size * 0.58), lineHeight: 1, ...style }}>
      {n != null ? `${minus ? '−' : ''}${n}` : ''}
    </span>
  )
}

/** Shields: the red shield with how many on it. */
export function Shield({ n = 1, size = 20, style }: { n?: number; size?: number; style?: CSSProperties }) {
  return (
    <span title={`${n} shield${n === 1 ? '' : 's'}`} style={{ position: 'relative', width: size, height: size, display: 'inline-flex', flex: 'none', ...style }}>
      <Glyph d={SHIELD} size={size} color="#7E1F17" fill="#C23A2F" sw={1.4} />
      {n > 1 && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FBF6EC', ...NUM, fontSize: Math.round(size * 0.5), paddingBottom: 1 }}>{n}</span>}
    </span>
  )
}

/** Points: a laurel round the number. */
export function Points({ n, size = 20, color = POINTS.wreath, ink = FACE.ink, style }: { n: number | string; size?: number; color?: string; ink?: string; style?: CSSProperties }) {
  return (
    <span title={`${n} points`} style={{ position: 'relative', width: size, height: size, display: 'inline-flex', flex: 'none', ...style }}>
      <Glyph d={LAUREL} size={size} color={color} sw={2} />
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: ink, ...NUM, fontSize: Math.round(size * (String(n).length > 1 ? 0.44 : 0.54)), paddingBottom: Math.round(size * 0.08) }}>{n}</span>
    </span>
  )
}

/** A science symbol on its pale green disc. Seven shapes, one colour: the shape is the signal. */
export function ScienceGlyph({ s, size = 20, dim, style }: { s: Science; size?: number; dim?: boolean; style?: CSSProperties }) {
  return (
    <span title={SCIENCE[s].name} style={{ width: size, height: size, borderRadius: '50%', background: '#D5E8D6', boxShadow: `inset 0 0 0 1px ${SCIENCE_INK}`,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', opacity: dim ? 0.4 : 1, ...style }}>
      <Glyph d={SCIENCE[s].d} size={Math.round(size * 0.78)} color={SCIENCE_INK} sw={size < 18 ? 2.3 : 1.9} />
    </span>
  )
}

/** A chain symbol. `gives`: a filled tab (this card gives it); otherwise an outlined tab (this card is free with it). */
export function ChainTab({ chain, gives, size = 16, style }: { chain: string; gives?: boolean; size?: number; style?: CSSProperties }) {
  const c = CHAINS[chain]
  if (!c) return null
  return (
    <span title={`${gives ? 'Gives' : 'Free with'} the ${c.name.toLowerCase()}`} style={{ width: size + 4, height: size + 2, borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none',
      background: gives ? FACE.ink : 'transparent', boxShadow: gives ? undefined : `inset 0 0 0 1.25px ${FACE.ink}`, ...style }}>
      <Glyph d={c.d} size={size} color={gives ? FACE.paper : FACE.ink} sw={2} />
    </span>
  )
}

/** A card colour's mark on its band colour: the type at a glance, by colour AND shape. */
export function ColourMark({ colour, size = 20, style }: { colour: CardColour; size?: number; style?: CSSProperties }) {
  const a = COLOURS[colour]
  return (
    <span title={a.name} style={{ width: size, height: size, borderRadius: Math.round(size * 0.22), background: a.band, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', ...style }}>
      <Glyph d={a.mark} size={Math.round(size * 0.78)} color={a.on} sw={2} />
    </span>
  )
}

/** A Pantheon mythology's mark on its colour. */
export function MythMark({ m, size = 20, ring, style }: { m: Mythology; size?: number; /** on a dark ground: a Chalk ring so the disc holds 3 : 1 */ ring?: boolean; style?: CSSProperties }) {
  const a = MYTHOLOGIES[m]
  return (
    <span title={a.name} style={{ width: size, height: size, borderRadius: '50%', background: a.colour, boxShadow: ring ? '0 0 0 1.5px #F3F0E7' : 'inset 0 0 0 1.25px rgba(31,26,21,.7)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', ...style }}>
      <Glyph d={a.mark} size={Math.round(size * 0.7)} color={a.on} sw={2} />
    </span>
  )
}

/** The two sides' marks. You: a Highlighter square with a ring; them: a lilac circle. Shape differs, not just colour. */
export function SideMark({ you, size = 14, youColour = '#F6DC2E', style }: { you: boolean; size?: number; youColour?: string; style?: CSSProperties }) {
  return you
    ? <span aria-hidden style={{ width: size, height: size, borderRadius: 3, background: youColour, boxShadow: `0 0 0 1.5px ${FACE.ink}`, flex: 'none', display: 'inline-block', ...style }} />
    : <span aria-hidden style={{ width: size, height: size, borderRadius: '50%', background: OPPONENT.colour, boxShadow: `0 0 0 1.5px ${FACE.ink}`, flex: 'none', display: 'inline-block', ...style }} />
}

/** A Senator (Agora): your cube or their disc. */
export function Senator({ you, size = 12, style }: { you: boolean; size?: number; style?: CSSProperties }) {
  return <SideMark you={you} size={size} style={style} />
}

/** An offering token (Pantheon): a little bowl with its discount. */
export function Offering({ n, size = 20, style }: { n: number; size?: number; style?: CSSProperties }) {
  return (
    <span title={`Offering: ${n} off a Divinity`} style={{ position: 'relative', width: size, height: size, borderRadius: '50%', background: '#E9D7A8', boxShadow: 'inset 0 0 0 1.25px #8A6A24',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', color: FACE.ink, ...NUM, fontSize: Math.round(size * 0.5), ...style }}>
      −{n}
    </span>
  )
}

/** A card's printed cost: coins then resources. "Free" when there is none. */
export function PrintedCost({ cost, size = 14, gap = 2, wrap }: { cost: Cost; size?: number; gap?: number; wrap?: boolean }) {
  const rs = cost.resources ?? []
  if (!cost.coins && !rs.length) return <span style={{ ...LABEL_FONT, fontWeight: 650, fontSize: Math.max(10, Math.round(size * 0.78)), color: FACE.inkSoft, lineHeight: `${size}px` }}>free</span>
  return (
    <span style={{ display: 'inline-flex', flexWrap: wrap ? 'wrap' : 'nowrap', gap, alignItems: 'center' }}>
      {cost.coins ? <Coin n={cost.coins} size={size} /> : null}
      {rs.map((r, i) => <ResourceChip key={i} r={r} size={size} />)}
    </span>
  )
}

// ── the cost badge ────────────────────────────────────────────────────────────────────────────────
// What a card costs YOU now, in four shapes (§3.2 of the handoff): never colour alone.
//   free / chain   green pill, "Free" (chain: the chain glyph before it)
//   own            paper pill, a tick, and the printed coins if any
//   trade          gold pill, a coin with the total and the two-arrow trade mark
//   short          dark pill, a cross and the total (you can't pay it; you can still discard it or use it for a Wonder)
const TICK = 'M5 12.5l4.5 4.5L19 7.5'
const CROSS = 'M6.5 6.5l11 11M17.5 6.5l-11 11'
const PER_X = 'M7 7l10 10M17 7L7 17'
const WONDER_MARK = 'M3.5 19.5h17M6 19.5l2.5-4h7l2.5 4M8.5 15.5l1.6-4h3.8l1.6 4M10.1 11.5l1.9-6 1.9 6'
const PLAY_AGAIN = 'M17 8.5A6 6 0 1 0 18 13M17 4v4.5h-4.5'
const FROM_DISCARD = 'M7 4.5h10v15H7zM10 9.5l2-2 2 2M12 7.5v8'
const PROGRESS_STAR = 'M12 5l2 4.5 4.8.4-3.6 3.2 1.1 4.7L12 15.3l-4.3 2.5 1.1-4.7-3.6-3.2 4.8-.4z'
const TRADE = 'M4 8.5h13l-3-3M20 15.5H7l3 3'
export const COST_COLOURS = {
  free: { bg: '#2E6B3A', ink: '#FBF6EC' },
  own: { bg: '#FBF6EC', ink: '#1F1A15', edge: '#1F1A15' },
  trade: { bg: '#E8C04A', ink: '#1F1A15', edge: '#A57A12' },
  short: { bg: '#4A4038', ink: '#FBF6EC' },
} as const

export function costLabel(c: CostView): string {
  switch (c.kind) {
    case 'free': return 'Free'
    case 'chain': return `Free (chain: ${CHAINS[c.chain ?? '']?.name.toLowerCase() ?? 'chain'})`
    case 'own': return c.coins ? `You can pay: ${c.coins} coin${c.coins === 1 ? '' : 's'}` : 'You can pay it'
    case 'trade': return `${c.coins} coins with trading`
    case 'short': return `${c.coins} coins: you have ${c.have ?? 0}`
  }
}

export function CostBadge({ cost, size = 18, wide, style }: { cost: CostView; size?: number; wide?: boolean; style?: CSSProperties }) {
  const k = cost.kind === 'chain' ? 'free' : cost.kind
  const col = COST_COLOURS[k]
  const fs = Math.round(size * 0.66)
  const g = Math.round(size * 0.78)
  let inner: ReactNode
  if (cost.kind === 'free') inner = <span>Free</span>
  else if (cost.kind === 'chain') inner = <><Glyph d={CHAINS[cost.chain ?? '']?.d ?? TICK} size={g} color={col.ink} sw={2.2} /><span>Free</span></>
  else if (cost.kind === 'own') inner = <><Glyph d={TICK} size={g} color={col.ink} sw={2.8} />{cost.coins ? <span>{cost.coins}</span> : null}</>
  else if (cost.kind === 'trade') inner = <><Glyph d={TRADE} size={g} color={col.ink} sw={2.4} /><span>{cost.coins}</span></>
  else inner = <><Glyph d={CROSS} size={g} color={col.ink} sw={2.6} /><span>{cost.coins}</span></>
  return (
    <span role="img" aria-label={costLabel(cost)} title={costLabel(cost)} style={{
      height: size, minWidth: wide ? '100%' : size + 4, padding: `0 ${Math.round(size * 0.28)}px`, boxSizing: 'border-box', borderRadius: size / 2,
      background: col.bg, boxShadow: 'edge' in col ? `inset 0 0 0 1.25px ${col.edge}` : undefined, color: col.ink,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 2, flex: 'none',
      ...NUM, fontSize: fs, lineHeight: 1, whiteSpace: 'nowrap', ...style,
    }}>{inner}</span>
  )
}

// ── effects ───────────────────────────────────────────────────────────────────────────────────────
const SLASH = <span aria-hidden style={{ ...NUM, fontSize: 11, color: FACE.inkSoft, margin: '0 -1px' }}>/</span>
const PER = (colour: CardColour | 'brownGrey' | 'wonder' | 'coins', size: number) =>
  colour === 'wonder' ? <WonderMini size={size} /> : colour === 'coins' ? <Coin n={3} size={size} />
  : colour === 'brownGrey' ? <span style={{ display: 'inline-flex', gap: 1 }}><ColourMark colour="brown" size={size} /><ColourMark colour="grey" size={size} /></span>
  : <ColourMark colour={colour} size={size} />

/** A tiny Wonder mark (a stepped pyramid), for guilds and coins-per. */
export function WonderMini({ size = 16 }: { size?: number }) {
  return (
    <span title="Wonder" style={{ width: size, height: size, borderRadius: Math.round(size * 0.22), background: '#3A2A1E', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <Glyph d={WONDER_MARK} size={Math.round(size * 0.8)} color="#E8C04A" sw={2} />
    </span>
  )
}

/** One effect, drawn. `size` is the glyph size; `compact` drops words (structure size). */
export function EffectGlyph({ e, size = 20, compact }: { e: Effect; size?: number; compact?: boolean }) {
  const s = size
  const small = Math.round(s * 0.7)
  switch (e.kind) {
    case 'produce': {
      // "2 wood" as two chips, or chip + ×n when it would not fit
      const counts = new Map<Resource, number>()
      e.resources.forEach(r => counts.set(r, (counts.get(r) ?? 0) + 1))
      return <span style={{ display: 'inline-flex', gap: 2 }}>{[...counts].flatMap(([r, n]) => Array.from({ length: n }, (_, i) => <ResourceChip key={r + i} r={r} size={s} />))}</span>
    }
    case 'choice':
      return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>{e.resources.map((r, i) => <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>{i > 0 && SLASH}<ResourceChip r={r} size={e.resources.length > 2 ? Math.round(s * 0.78) : s} /></span>)}</span>
    case 'points': return <Points n={e.n} size={s} />
    case 'coins': return <Coin n={e.n} size={s} />
    case 'coinsPer': return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><Coin n={e.n} size={s} /><PerMark size={small} />{PER(e.per, small)}</span>
    case 'shields': return <span style={{ display: 'inline-flex', gap: 1 }}>{e.n <= 2 ? Array.from({ length: e.n }, (_, i) => <Shield key={i} size={s} />) : <Shield n={e.n} size={s} />}</span>
    case 'science': return <ScienceGlyph s={e.symbol} size={s} />
    case 'trade':
      return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>{e.resources.map((r, i) => <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>{i > 0 && SLASH}<ResourceChip r={r} size={e.resources.length > 1 ? Math.round(s * 0.8) : s} /></span>)}<span style={{ ...NUM, fontSize: Math.round(s * 0.55), color: FACE.ink }}>=</span><Coin n={1} size={small} /></span>
    case 'guild':
      // "for each … : points (coins)" in two halves that go onto two lines when the card is too narrow for one
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 2, rowGap: 3, minWidth: 0, maxWidth: '100%' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>{PER(e.per, small)}<PerMark size={small} /></span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><Points n={e.points} size={s} />{e.coins ? <Coin n={e.coins} size={small} /> : null}</span>
        </span>
      )
    case 'playAgain': return <PlayAgainMark size={s} />
    case 'destroy': return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><Glyph d={CROSS} size={small} color="#A92E24" sw={2.8} /><ColourMark colour={e.colour} size={s} /></span>
    case 'opponentLoses': return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><SideMark you={false} size={Math.round(s * 0.5)} /><Coin n={e.n} minus size={s} /></span>
    case 'fromDiscard': return <DiscardMark size={s} />
    case 'progressFromBox': return <ProgressMini size={s} three />
    case 'senators': return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>{Array.from({ length: e.n }, (_, i) => <Senator key={i} you size={Math.round(s * 0.55)} />)}{e.move && <Glyph d="M4 12h14l-4-4M18 12l-4 4" size={small} color={FACE.ink} />}</span>
    case 'conspire': return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}><ConspiracyMini size={s} />{SLASH}<Senator you size={Math.round(s * 0.55)} /><Senator you size={Math.round(s * 0.55)} /></span>
    case 'text': return compact ? <Glyph d="M5 12h.01M12 12h.01M19 12h.01" size={s} color={FACE.ink} sw={3.4} /> : <span style={{ ...LABEL_FONT, fontSize: 12, lineHeight: '15px', fontWeight: 520, color: FACE.ink }}>{e.text}</span>
  }
}

/** "for each": a small multiplication mark. */
export function PerMark({ size = 12 }: { size?: number }) {
  return <Glyph d={PER_X} size={size} color={FACE.inkSoft} sw={2.4} />
}
export function PlayAgainMark({ size = 20 }: { size?: number }) {
  return (
    <span title="Play again" style={{ width: size, height: size, borderRadius: '50%', background: FACE.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <Glyph d={PLAY_AGAIN} size={Math.round(size * 0.74)} color={FACE.paper} sw={2.4} />
    </span>
  )
}
export function DiscardMark({ size = 20 }: { size?: number }) {
  return (
    <span title="Build from the discard pile" style={{ width: size, height: size, borderRadius: Math.round(size * 0.2), background: '#5A4E3E', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <Glyph d={FROM_DISCARD} size={Math.round(size * 0.8)} color={FACE.paper} sw={2} />
    </span>
  )
}
/** A progress token, tiny (the disc and its seal). `three`: "one of three from the box". */
export function ProgressMini({ size = 20, three }: { size?: number; three?: boolean }) {
  const disc = <span style={{ width: size, height: size, borderRadius: '50%', background: '#2E6B3A', boxShadow: 'inset 0 0 0 1.5px #E8C04A', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
    <Glyph d={PROGRESS_STAR} size={Math.round(size * 0.7)} color="#E8C04A" sw={1.8} />
  </span>
  if (!three) return disc
  return <span title="A progress token from three in the box" style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}><span style={{ ...NUM, fontSize: Math.round(size * 0.55), color: FACE.ink }}>1/3</span>{disc}</span>
}
export function ConspiracyMini({ size = 20 }: { size?: number }) {
  return (
    <span title="Conspiracy" style={{ width: Math.round(size * 0.74), height: size, borderRadius: 3, background: '#2A282E', boxShadow: 'inset 0 0 0 1px #8C7A5A', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <Glyph d="M12 6a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM12 11v7M9.5 15.5h5" size={Math.round(size * 0.66)} color="#D9C79E" sw={2} />
    </span>
  )
}

/** A card's effects in one colour, for the tree's minis (as Middle-earth's): the shapes alone, on no ground of their own. */
export function MonoEffects({ effects, size: s, color, gap = 2 }: { effects: Effect[]; size: number; color: string; gap?: number }) {
  const small = Math.round(s * 0.72)
  const sw = s < 14 ? 2.6 : 2.2
  const row = (children: ReactNode) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>{children}</span>
  const g = (d: string, size = s, key?: number | string) => <Glyph key={key} d={d} size={size} color={color} sw={sw} />
  const num = (n: number | string, size: number) => <span style={{ ...NUM, fontSize: size, lineHeight: 1, color }}>{n}</span>
  const coin = (n: number | string, size = s, key?: string) => (
    <span key={key} style={{ width: size, height: size, borderRadius: '50%', boxShadow: `inset 0 0 0 1.25px ${color}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{num(n, Math.round(size * 0.58))}</span>
  )
  const per = (c: CardColour | 'brownGrey' | 'wonder' | 'coins') => c === 'wonder' ? g(WONDER_MARK, small) : c === 'coins' ? coin(3, small)
    : c === 'brownGrey' ? row(<>{g(COLOURS.brown.mark, small)}{g(COLOURS.grey.mark, small)}</>) : g(COLOURS[c].mark, small)
  const one = (e: Effect) => {
    switch (e.kind) {
      case 'produce': return row(e.resources.map((r, i) => g(RESOURCES[r].d, s, i)))
      case 'choice': return row(e.resources.map((r, i) => <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>{i > 0 && num('/', small)}{g(RESOURCES[r].d, e.resources.length > 2 ? small : s)}</span>))
      case 'points': return <Points n={e.n} size={s} color={color} ink={color} />
      case 'coins': return coin(e.n)
      case 'coinsPer': return row(<>{coin(e.n)}{g(PER_X, small)}{per(e.per)}</>)
      case 'shields': return e.n <= 2 ? row(Array.from({ length: e.n }, (_, i) => g(SHIELD, s, i)))
        : <span style={{ position: 'relative', width: s, height: s, display: 'inline-flex', flex: 'none' }}>{g(SHIELD)}<span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 1 }}>{num(e.n, Math.round(s * 0.5))}</span></span>
      case 'science': return g(SCIENCE[e.symbol].d)
      case 'trade': return row(<>{e.resources.map((r, i) => <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>{i > 0 && num('/', small)}{g(RESOURCES[r].d, e.resources.length > 1 ? small : s)}</span>)}{num('=', small)}{coin(1, small)}</>)
      case 'guild': return row(<>{per(e.per)}{g(PER_X, small)}<Points n={e.points} size={s} color={color} ink={color} />{e.coins ? coin(e.coins, small) : null}</>)
      case 'playAgain': return g(PLAY_AGAIN)
      case 'destroy': return row(<>{g(CROSS, small)}{g(COLOURS[e.colour].mark)}</>)
      case 'opponentLoses': return coin(`−${e.n}`)
      case 'fromDiscard': return g(FROM_DISCARD)
      case 'progressFromBox': return g(PROGRESS_STAR)
      default: return g('M5 12h.01M12 12h.01M19 12h.01')
    }
  }
  return <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap }}>{effects.map((e, i) => <span key={i} style={{ display: 'inline-flex' }}>{one(e)}</span>)}</span>
}

/** All of a card's effects in a row. */
export function Effects({ effects, size = 20, compact, gap = 3, wrap, style }: { effects: Effect[]; size?: number; compact?: boolean; gap?: number; wrap?: boolean; style?: CSSProperties }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexWrap: wrap ? 'wrap' : 'nowrap', gap, ...style }}>
      {effects.map((e, i) => <EffectGlyph key={i} e={e} size={size} compact={compact} />)}
    </span>
  )
}

/** One line of words for an effect (the large card, the reference and screen readers). */
export function effectWords(e: Effect): string {
  const R = (r: Resource) => RESOURCES[r].name.toLowerCase()
  const list = (rs: Resource[], j = ' or ') => rs.map(R).join(j)
  switch (e.kind) {
    case 'produce': {
      const counts = new Map<Resource, number>(); e.resources.forEach(r => counts.set(r, (counts.get(r) ?? 0) + 1))
      return 'Makes ' + [...counts].map(([r, n]) => `${n > 1 ? n + ' ' : ''}${R(r)}`).join(' and ') + ' every turn'
    }
    case 'choice': return `Makes one of ${list(e.resources)} every turn`
    case 'points': return `${e.n} point${e.n === 1 ? '' : 's'}`
    case 'coins': return `${e.n} coins now`
    case 'coinsPer': return `${e.n} coin${e.n === 1 ? '' : 's'} now for each ${e.per === 'wonder' ? 'Wonder you’ve built' : COLOURS[e.per].name.toLowerCase() + ' card in your city'}`
    case 'shields': return `${e.n} shield${e.n === 1 ? '' : 's'}: the pawn moves ${e.n} towards their capital`
    case 'science': return `The ${SCIENCE[e.symbol].name.toLowerCase()} science symbol`
    case 'trade': return `You buy ${list(e.resources)} from the bank for 1 coin each`
    case 'guild': return `At the end: ${e.points} point${e.points === 1 ? '' : 's'}${e.coins ? ` (and ${e.coins} coin now)` : ''} for each ${e.per === 'wonder' ? 'Wonder' : e.per === 'coins' ? '3 coins' : e.per === 'brownGrey' ? 'brown and grey card' : COLOURS[e.per].name.toLowerCase() + ' card'} in the city with the most`
    case 'playAgain': return 'Play again straight away'
    case 'destroy': return `Discard one of their ${COLOURS[e.colour].name.toLowerCase()} cards`
    case 'opponentLoses': return `They lose ${e.n} coins`
    case 'fromDiscard': return 'Build a card from the discard pile, free'
    case 'progressFromBox': return 'Choose a progress token from three set aside'
    case 'senators': return e.move ? `Place ${e.n} Senator${e.n === 1 ? '' : 's'}, or move one` : `Place ${e.n} Senator${e.n === 1 ? '' : 's'}`
    case 'conspire': return 'Place 2 Senators, or prepare a Conspiracy'
    case 'text': return e.text
  }
}
