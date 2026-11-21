// 7 Wonders Duel, round 2: the card lifted, its price built up in front of you, and the three choices
// (HANDOFF_SEVENWONDERS.md §5.2). The card rises out of the front row to the middle (a shared-element move: the
// screen sets --7w-from-x/y/s from the front-row rect); the price lines arrive one by one; the buttons last.

import type { CSSProperties, ReactNode } from 'react'
import type { Card, Wonder, Resource } from '../../types/duel'
import type { CostView } from './view'
import { RESOURCES, WONDER, WONDER_ART, WONDER_FALLBACK, CHAINS } from './art'
import { ResourceChip, Coin, ChainTab, Glyph, CostBadge, Effects, EffectGlyph, LABEL_FONT, effectWords } from './glyphs'
import { LiftedCard } from './Faces'
import { Btn, Panel, useSkin } from './Scene'
import { TYPE } from './skin'

const TICK = 'M5 12.5l4.5 4.5L19 7.5'

export interface PriceLine { key: string; icon: ReactNode; text: ReactNode; right?: ReactNode; strong?: boolean }

/** The price as lines, in the order they build up: what you make (ticked), what you'd buy (and why it costs that),
 *  the printed coins, then the total. A chain is one line: the card in your city that makes it free. */
export function priceLines(_card: Card | Wonder, cost: CostView, theirName: string, chainCard?: string): PriceLine[] {
  const R = (r: Resource) => RESOURCES[r].name
  if (cost.kind === 'free') return [{ key: 'free', icon: <Glyph d={TICK} size={20} sw={2.6} />, text: 'Costs nothing', strong: true }]
  if (cost.kind === 'chain') return [{ key: 'chain', icon: <ChainTab chain={cost.chain ?? ''} size={16} gives style={{ background: '#F2E8D3' }} />, text: <>Free: your <b>{chainCard ?? 'card'}</b> gives the {CHAINS[cost.chain ?? '']?.name.toLowerCase()}</>, strong: true }]
  const lines: PriceLine[] = []
  ;(cost.own ?? []).forEach((r, i) => lines.push({ key: 'o' + i, icon: <ResourceChip r={r} size={24} />, text: <>{R(r)}: <b>yours</b></>, right: <Glyph d={TICK} size={20} sw={2.6} /> }))
  ;(cost.trade ?? []).forEach((t, i) => lines.push({ key: 't' + i, icon: <ResourceChip r={t.resource} size={24} />,
    text: <>{t.n > 1 ? `${t.n} × ` : ''}{R(t.resource)}: buy at <b>{t.each}</b>{t.each > 2 ? <span style={{ opacity: 0.8 }}> ({theirName} makes {t.each - 2})</span> : t.each === 1 ? <span style={{ opacity: 0.8 }}> (your price)</span> : null}</>,
    right: <Coin n={t.n * t.each} size={24} /> }))
  if (cost.printed) lines.push({ key: 'p', icon: <Coin size={22} />, text: 'Printed on the card', right: <Coin n={cost.printed} size={24} /> })
  lines.push({ key: 'total', icon: <CostBadge cost={cost} size={26} />, strong: true,
    text: cost.kind === 'short' ? <>{cost.coins} coins: you have {cost.have}</> : cost.coins ? <>{cost.coins} coin{cost.coins === 1 ? '' : 's'} in all</> : 'You make all of it' })
  return lines
}

export function PriceList({ lines, rowClass, style, compact, tight }: { lines: PriceLine[]; rowClass?: (i: number) => string | undefined; style?: CSSProperties; compact?: boolean; tight?: boolean }) {
  const skin = useSkin()
  return (
    <div role="list" aria-label="What it costs you" style={{ display: 'flex', flexDirection: 'column', gap: 2, ...style }}>
      {lines.map((l, i) => (
        <div key={l.key} role="listitem" className={rowClass?.(i)} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: tight ? 24 : compact ? 28 : 34, borderTop: l.strong && i > 0 ? `1px solid ${skin.plateEdge}` : undefined, paddingTop: l.strong && i > 0 ? 4 : 0 }}>
          <span style={{ minWidth: 30, display: 'flex', justifyContent: 'center', flex: 'none' }}>{l.icon}</span>
          <span style={{ ...LABEL_FONT, fontSize: TYPE.body, lineHeight: '21px', flex: 1, fontWeight: l.strong ? 700 : 450 }}>{l.text}</span>
          {l.right}
        </div>
      ))}
    </div>
  )
}

/** The lifted view over the dimmed scene: the card, its price, Build / Discard / Wonder, and "Put it back". */
export function LiftView({ card, cost, theirName, chainCard, discardCoins, anyWonder, onBuild, onDiscard, onWonder, onBack, cardClass, cardStyle, rowClass, buttonsClass, top = 64, bottom = 12, cardWidth = 168, hint, closing, compact, tight }: {
  card: Card; cost: CostView; theirName: string; chainCard?: string
  discardCoins: number; anyWonder: boolean
  onBuild?: () => void; onDiscard?: () => void; onWonder?: () => void; onBack?: () => void
  /** motion: the card's rise (pg-7w-lift with --7w-from-*), the price lines' stagger, the buttons' arrival */
  cardClass?: string; cardStyle?: CSSProperties; rowClass?: (i: number) => string | undefined; buttonsClass?: string
  top?: number; bottom?: number; cardWidth?: number
  hint?: string
  /** putting it back: everything but the card fades away while the card returns to its place */
  closing?: boolean
  /** a short phone: tighter price lines and buttons */
  compact?: boolean
  /** a tall price box on a short phone: tighter still */
  tight?: boolean
}) {
  const skin = useSkin()
  const can = cost.kind !== 'short'
  const lines = priceLines(card, cost, theirName, chainCard)
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 35 }}>
      <div onClick={closing ? undefined : onBack} className={closing ? 'pg-7w-fade-away' : 'pg-7w-scrim'} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,6,8,.86) 40%, rgba(10,6,8,.96) 75%)' }} />
      <div style={{ position: 'absolute', left: 16, right: 16, top, bottom, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: tight ? 6 : compact ? 8 : 12 }}>
        <div style={{ position: 'relative' }}>
          {/* the outer div is placed; the card inside moves (never both on one element) */}
          <LiftedCard card={card} cost={cost} width={cardWidth} className={cardClass} style={cardStyle} />
        </div>
        <div className={closing ? 'pg-7w-fade-away' : undefined} style={{ alignSelf: 'stretch', flex: '0 1 auto', minHeight: 0, overflowY: 'auto', padding: compact ? '4px 12px' : '8px 12px', borderRadius: 16, background: skin.plate, boxShadow: `inset 0 0 0 1px ${skin.plateEdge}`, color: skin.plateInk }}>
          <PriceList lines={lines} rowClass={rowClass} compact={compact} tight={tight} />
          {hint && <div style={{ ...LABEL_FONT, fontSize: TYPE.small, color: skin.plateInkSoft, marginTop: 4 }}>{hint}</div>}
        </div>
        <div className={closing ? 'pg-7w-fade-away' : buttonsClass} style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: tight ? 6 : compact ? 6 : 8, marginTop: 'auto', flex: 'none', pointerEvents: closing ? 'none' : undefined }}>
          {can
            ? <Btn kind="primary" style={tight ? { minHeight: 42 } : compact ? { minHeight: 46 } : undefined} label={cost.kind === 'free' || cost.kind === 'chain' ? 'Build it · free' : cost.coins ? `Build it · ${cost.coins} coin${cost.coins === 1 ? '' : 's'}` : 'Build it'} onClick={onBuild} />
            : <Btn kind="primary" style={tight ? { minHeight: 42 } : compact ? { minHeight: 46 } : undefined} label={`Discard it · +${discardCoins} coins`} sub={`You can't build it: ${cost.coins} coins, you have ${cost.have}`} onClick={onDiscard} />}
          <div style={{ display: 'flex', gap: 8 }}>
            {can && <Btn style={tight ? { minHeight: 42 } : compact ? { minHeight: 46 } : undefined} label={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>Discard <Coin n={`+${discardCoins}`} size={24} /></span>} ariaLabel={`Discard it for ${discardCoins} coins`} onClick={onDiscard} />}
            <Btn style={tight ? { minHeight: 42 } : compact ? { minHeight: 46 } : undefined} label="A Wonder…" disabled={!anyWonder} sub={anyWonder ? undefined : 'none you can build'} onClick={onWonder} />
          </div>
          <Btn kind="quiet" style={tight ? { minHeight: 40 } : undefined} label="Put it back" onClick={onBack} />
        </div>
      </div>
    </div>
  )
}

/** A circled "i": read this in full. */
const INFO = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 11v5.5M12 7.6v.01'

/** A Wonder as a plaque: our silhouette, its name, its effect, and what it costs you now. `onRead` adds a way to
 *  read it in full (`WonderReadPanel`): a button of its own when tapping the plaque already chooses it, otherwise the
 *  whole plaque. */
export function WonderPlaque({ wonder, state = 'open', cost, selected, onClick, onRead, width = 343, className, style, compact }: {
  wonder: Wonder; state?: 'open' | 'built' | 'out'; cost?: CostView | null; selected?: boolean; onClick?: () => void; onRead?: () => void; width?: number | string
  className?: string; style?: CSSProperties; compact?: boolean
}) {
  const skin = useSkin()
  const h = compact ? 56 : 72
  const body = (
    <>
      <span style={{ width: h, height: h, flex: 'none', borderRadius: 12, background: WONDER.plate, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Glyph d={WONDER_ART[wonder.id] ?? WONDER_FALLBACK} size={h * 0.74} color={WONDER.gold} sw={1.6} />
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, textAlign: 'left' }}>
        <span style={{ ...skin.display, fontSize: 20, lineHeight: '22px', color: skin.plateInk }}>{wonder.name.replace(/^The /, '')}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ display: 'flex', borderRadius: 8, background: skin.card.face, padding: '2px 6px' }}><Effects effects={wonder.effects} size={20} compact gap={3} /></span>
          {state === 'open' && !compact && <span style={{ display: 'flex', gap: 2 }}>{wonder.cost.map((r, i) => <ResourceChip key={i} r={r} size={18} />)}</span>}
        </span>
      </span>
      <span style={{ flex: 'none' }}>
        {state === 'built' ? <span style={{ ...LABEL_FONT, fontSize: TYPE.small, fontWeight: 700, color: '#9ED08A' }}>Built</span>
          : state === 'out' ? <span style={{ ...LABEL_FONT, fontSize: TYPE.small, fontWeight: 700, color: skin.danger }}>Out</span>
          : cost ? <CostBadge cost={cost} size={30} /> : null}
      </span>
    </>
  )
  const box: CSSProperties = { width, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 12, padding: 8, borderRadius: 16, border: 'none',
    background: selected ? '#3A2E26' : skin.plate, boxShadow: selected ? `0 0 0 2.5px ${skin.you.colour}` : `inset 0 0 0 1px ${skin.plateEdge}`, opacity: state === 'out' ? 0.55 : 1, color: skin.plateInk, ...style }
  const label = `${wonder.name}: ${wonder.effects.map(effectWords).join('. ')}${state === 'built' ? '. Built' : state === 'out' ? '. Out of the game' : ''}`
  const readLabel = `Read ${wonder.name}: what it costs and does`
  const info = (
    <span aria-hidden style={{ width: 36, height: 36, flex: 'none', borderRadius: 999, background: '#2A211F', boxShadow: `inset 0 0 0 1px ${skin.plateEdge}`, color: skin.plateInk, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Glyph d={INFO} size={22} sw={2} />
    </span>
  )
  // choosing and reading are two buttons side by side (a button can't hold another)
  if (onClick && onRead) return (
    <div className={className} style={box}>
      <button type="button" data-sfx={selected ? 'unselect' : 'select'} className="pg-focus" aria-label={label} aria-pressed={selected} onClick={onClick}
        style={{ flex: 1, minWidth: 0, minHeight: 40, display: 'flex', alignItems: 'center', gap: 12, padding: 0, border: 'none', background: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer', touchAction: 'manipulation' }}>{body}</button>
      <button type="button" className="pg-focus" aria-label={readLabel} onClick={onRead}
        style={{ width: 44, height: 44, flex: 'none', margin: '0 -4px 0 -8px', padding: 0, border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'manipulation' }}>{info}</button>
    </div>
  )
  const tap = onClick ?? onRead
  return tap
    ? <button type="button" className={`pg-focus ${className ?? ''}`} aria-label={onClick ? label : readLabel} aria-pressed={onClick ? selected : undefined} onClick={tap}
        style={{ ...box, cursor: 'pointer', minHeight: 56, touchAction: 'manipulation' }}>{body}{!onClick && info}</button>
    : <div role="img" aria-label={label} className={className} style={box}>{body}</div>
}

/** A Wonder read in full: what it costs (printed, and for you now when you could build it) and what it does, in
 *  glyphs and in words. Opened from a plaque's `onRead`: in the draft, a city and the Build a Wonder panel. */
export function WonderReadPanel({ wonder, state = 'open', cost, theirName = 'They', owner, onClose }: {
  wonder: Wonder
  /** 'open': not built yet; 'built'; 'out' (the seventh Wonder was built) */
  state?: 'open' | 'built' | 'out'
  /** what it costs you now (your own unbuilt Wonder, in the game) */
  cost?: CostView | null
  theirName?: string
  /** whose it is, once someone has it ("Yours", "Ana’s") */
  owner?: string
  onClose: () => void
}) {
  const skin = useSkin()
  const counts = new Map<Resource, number>()
  wonder.cost.forEach(r => counts.set(r, (counts.get(r) ?? 0) + 1))
  const words = [...counts].map(([r, n]) => `${n > 1 ? n : 'a'} ${RESOURCES[r].name.toLowerCase()}`)
  const costWords = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? 'nothing'
  const status = state === 'built' ? 'Built' : state === 'out' ? 'Out of the game: the seventh Wonder was built' : 'Not built yet'
  const h3: CSSProperties = { ...skin.display, fontSize: 20, lineHeight: '24px', margin: '14px 0 6px', color: skin.plateInk }
  return (
    <Panel title={wonder.name.replace(/^The /, '')} onClose={onClose} maxHeight="92%" footer={<Btn label="Back" onClick={onClose} sfx="sheetClose" />}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <span style={{ width: 84, height: 84, flex: 'none', borderRadius: 16, background: WONDER.plate, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Glyph d={WONDER_ART[wonder.id] ?? WONDER_FALLBACK} size={64} color={WONDER.gold} sw={1.6} />
        </span>
        <span style={{ ...LABEL_FONT, fontSize: TYPE.body, lineHeight: '21px', color: skin.plateInkSoft }}>
          {owner ? <><b style={{ color: skin.plateInk }}>{owner}</b> · </> : null}{status}
        </span>
      </div>
      <h3 style={h3}>It costs</h3>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ display: 'flex', gap: 3 }}>{wonder.cost.map((r, i) => <ResourceChip key={i} r={r} size={28} />)}</span>
        <span style={{ ...LABEL_FONT, fontSize: TYPE.body, lineHeight: '21px' }}>{costWords[0].toUpperCase() + costWords.slice(1)}.</span>
      </div>
      {cost && (
        <>
          <h3 style={h3}>What it costs you now</h3>
          <div style={{ padding: '6px 10px', borderRadius: 14, background: '#2A211F', boxShadow: `inset 0 0 0 1px ${skin.plateEdge}` }}>
            <PriceList lines={priceLines(wonder, cost, theirName)} />
          </div>
        </>
      )}
      <h3 style={h3}>It does</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {wonder.effects.map((e, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ minWidth: 64, flex: 'none', display: 'flex', justifyContent: 'center', padding: '4px 6px', borderRadius: 10, background: skin.card.face }}><EffectGlyph e={e} size={26} /></span>
            <span style={{ ...LABEL_FONT, fontSize: TYPE.body, lineHeight: '21px' }}>{effectWords(e)}.</span>
          </div>
        ))}
      </div>
    </Panel>
  )
}
