// 7 Wonders Duel, round 2: the card lifted, its price built up in front of you, and the three choices
// (HANDOFF_SEVENWONDERS.md §5.2). The card rises out of the front row to the middle (a shared-element move: the
// screen sets --7w-from-x/y/s from the front-row rect); the price lines arrive one by one; the buttons last.

import type { CSSProperties, ReactNode } from 'react'
import type { Card, Wonder, Resource } from '../../types/duel'
import type { CostView } from './view'
import { RESOURCES, WONDER, WONDER_ART, WONDER_FALLBACK, CHAINS } from './art'
import { ResourceChip, Coin, ChainTab, Glyph, CostBadge, Effects, LABEL_FONT, effectWords } from './glyphs'
import { LiftedCard } from './Faces'
import { Btn, useSkin } from './Scene'
import { TYPE } from './skin'

const TICK = 'M5 12.5l4.5 4.5L19 7.5'

export interface PriceLine { key: string; icon: ReactNode; text: ReactNode; right?: ReactNode; strong?: boolean }

/** The price as lines, in the order they build up: what you make (ticked), what you'd buy (and why it costs that),
 *  the printed coins, then the total. A chain is one line: the card in your city that makes it free. */
export function priceLines(_card: Card, cost: CostView, theirName: string, chainCard?: string): PriceLine[] {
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

export function PriceList({ lines, rowClass, style }: { lines: PriceLine[]; rowClass?: (i: number) => string | undefined; style?: CSSProperties }) {
  const skin = useSkin()
  return (
    <div role="list" aria-label="What it costs you" style={{ display: 'flex', flexDirection: 'column', gap: 2, ...style }}>
      {lines.map((l, i) => (
        <div key={l.key} role="listitem" className={rowClass?.(i)} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 34, borderTop: l.strong && i > 0 ? `1px solid ${skin.plateEdge}` : undefined, paddingTop: l.strong && i > 0 ? 4 : 0 }}>
          <span style={{ width: 30, display: 'flex', justifyContent: 'center', flex: 'none' }}>{l.icon}</span>
          <span style={{ ...LABEL_FONT, fontSize: TYPE.body, lineHeight: '21px', flex: 1, fontWeight: l.strong ? 700 : 450 }}>{l.text}</span>
          {l.right}
        </div>
      ))}
    </div>
  )
}

/** The lifted view over the dimmed scene: the card, its price, Build / Discard / Wonder, and "Put it back". */
export function LiftView({ card, cost, theirName, chainCard, discardCoins, anyWonder, onBuild, onDiscard, onWonder, onBack, cardClass, cardStyle, rowClass, buttonsClass, top = 64, bottom = 12, cardWidth = 196, hint, closing }: {
  card: Card; cost: CostView; theirName: string; chainCard?: string
  discardCoins: number; anyWonder: boolean
  onBuild?: () => void; onDiscard?: () => void; onWonder?: () => void; onBack?: () => void
  /** motion: the card's rise (pg-7w-lift with --7w-from-*), the price lines' stagger, the buttons' arrival */
  cardClass?: string; cardStyle?: CSSProperties; rowClass?: (i: number) => string | undefined; buttonsClass?: string
  top?: number; bottom?: number; cardWidth?: number
  hint?: string
  /** putting it back: everything but the card fades away while the card returns to its place */
  closing?: boolean
}) {
  const skin = useSkin()
  const can = cost.kind !== 'short'
  const lines = priceLines(card, cost, theirName, chainCard)
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 35 }}>
      <div onClick={closing ? undefined : onBack} className={closing ? 'pg-7w-fade-away' : 'pg-7w-scrim'} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,6,8,.72) 55%, rgba(10,6,8,.94) 80%)' }} />
      <div style={{ position: 'absolute', left: 16, right: 16, top, bottom, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <div style={{ position: 'relative' }}>
          {/* the outer div is placed; the card inside moves (never both on one element) */}
          <LiftedCard card={card} width={cardWidth} className={cardClass} style={cardStyle} />
        </div>
        <div className={closing ? 'pg-7w-fade-away' : undefined} style={{ alignSelf: 'stretch', padding: '8px 12px', borderRadius: 16, background: skin.plate, boxShadow: `inset 0 0 0 1px ${skin.plateEdge}`, color: skin.plateInk }}>
          <PriceList lines={lines} rowClass={rowClass} />
          {hint && <div style={{ ...LABEL_FONT, fontSize: TYPE.small, color: skin.plateInkSoft, marginTop: 4 }}>{hint}</div>}
        </div>
        <div className={closing ? 'pg-7w-fade-away' : buttonsClass} style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto', pointerEvents: closing ? 'none' : undefined }}>
          {can
            ? <Btn kind="primary" label={cost.kind === 'free' || cost.kind === 'chain' ? 'Build it · free' : cost.coins ? `Build it · ${cost.coins} coin${cost.coins === 1 ? '' : 's'}` : 'Build it'} onClick={onBuild} />
            : <Btn kind="primary" label={`Discard it · +${discardCoins} coins`} sub={`You can't build it: ${cost.coins} coins, you have ${cost.have}`} onClick={onDiscard} />}
          <div style={{ display: 'flex', gap: 8 }}>
            {can && <Btn label={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>Discard <Coin n={`+${discardCoins}`} size={24} /></span>} ariaLabel={`Discard it for ${discardCoins} coins`} onClick={onDiscard} />}
            <Btn label="A Wonder…" disabled={!anyWonder} sub={anyWonder ? undefined : 'none you can build'} onClick={onWonder} />
          </div>
          <Btn kind="quiet" label="Put it back" onClick={onBack} />
        </div>
      </div>
    </div>
  )
}

/** A Wonder as a plaque: our silhouette, its name, its effect, and what it costs you now. */
export function WonderPlaque({ wonder, state = 'open', cost, selected, onClick, width = 343, className, style, compact }: {
  wonder: Wonder; state?: 'open' | 'built' | 'out'; cost?: CostView | null; selected?: boolean; onClick?: () => void; width?: number | string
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
  return onClick
    ? <button type="button" className={`pg-focus ${className ?? ''}`} aria-label={label} aria-pressed={selected} onClick={onClick} style={{ ...box, cursor: 'pointer', minHeight: 56 }}>{body}</button>
    : <div role="img" aria-label={label} className={className} style={box}>{body}</div>
}
