// 7 Wonders Duel, Nile: the full-screen card view (the mockup's `cardViewFor`, `.ov.show.cv`). The screen blurs and dims,
// a card is drawn big with its type tag and an x, and the `.fxp` panel under it has the effect's glyph plate, title,
// words, chain lines, a compact price line and the three choices (Take, Build wonder, Discard). Tapping the dim or the
// x puts it back. The card flies from its front-row place (`[data-front=slot]`, or `fromSelector`) and returns there;
// it is sized from the measured panel, so a guild's long text shrinks the card instead of pushing a control off screen.
// `readOnly` (a card read from the tree) leaves out the price and the buttons.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import '../../../design/duel-nile.css'
import type { Card, Effect } from '../../../types/duel'
import type { CostView } from '../view'
import { COLOURS, CHAINS } from '../art'
import { ChainTab, Coin, ResourceChip, effectWords } from '../glyphs'
import { useTableGeo } from '../Play'
import { planCardView } from '../liftLayout'
import { an, boxIn } from '../../lotr/motion'
import type { Box } from '../../lotr/motion'
import { CardFace, NILE_RATIO } from './CardFace'
import { isvg, CT as KIT } from './gen/kit.js'

const CT = KIT as unknown as { plateFill: string; plateEdge: string; ink: string }

const TYPE_TITLE: Record<string, string> = {
  blue: 'Victory points', green: 'Science symbol', red: 'Military strength', brown: 'Raw material', grey: 'Manufactured good', yellow: 'Commerce', purple: 'Guild',
}

/** The glyph for the plate by what the card does first (the mockup's `fx[0]`). */
export function plateGlyph(card: Card): string {
  const e: Effect | undefined = card.effects[0]
  if (!e) return 'wonder'
  switch (e.kind) {
    case 'produce': case 'choice': case 'trade': return e.resources[0]
    case 'points': return 'vp'
    case 'coins': case 'coinsPer': return 'coin'
    case 'shields': return 'shield'
    case 'science': return e.symbol === 'astrolabe' ? 'compass' : e.symbol === 'plumb' ? 'trowel' : e.symbol === 'law' ? 'scales' : e.symbol
    case 'guild': return 'crown'
    case 'playAgain': return 'again'
    case 'progressFromBox': return 'token'
    default: return 'wonder'
  }
}

/** The title the panel gives the card ("Science symbol", "Victory points · 3"). */
export function effectTitle(card: Card): string {
  const base = TYPE_TITLE[card.colour] ?? card.name
  const pts = card.effects.find(e => e.kind === 'points')
  return pts && pts.kind === 'points' && card.colour === 'blue' ? `${base} · ${pts.n}` : base
}

/** The chain facts of a card in words (empty when it has none). */
export function chainWords(card: Card, cost?: CostView, chainCard?: string): { chain: string; text: ReactNode; gives: boolean }[] {
  const out: { chain: string; text: ReactNode; gives: boolean }[] = []
  const nm = (k: string) => CHAINS[k]?.name.toLowerCase() ?? k
  if (card.chainFrom) {
    out.push({ chain: card.chainFrom, gives: false, text: cost?.kind === 'chain'
      ? <>Free now: {chainCard ? <>your <b>{chainCard}</b> gives</> : 'you have'} the {nm(card.chainFrom)}.</>
      : <>Built free by a card with the {nm(card.chainFrom)}.</> })
  }
  if (card.chainTo) out.push({ chain: card.chainTo, gives: true, text: <>Gives the {nm(card.chainTo)}: a later card with it is built free.</> })
  return out
}

function PriceChips({ cost, chainCard }: { cost: CostView; chainCard?: string }) {
  const item: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 3 }
  if (cost.kind === 'free') return <span style={item}><b>Costs nothing</b></span>
  if (cost.kind === 'chain') return <span style={item}><ChainTab chain={cost.chain ?? ''} size={16} style={{ background: '#F2E8D3' }} /><span>Free: {chainCard ? <>your <b>{chainCard}</b></> : 'your chain'}</span></span>
  return (
    <>
      {(cost.own ?? []).map((r, i) => <span key={'o' + i} style={item}><ResourceChip r={r} size={20} /><span style={{ opacity: 0.8 }}>yours</span></span>)}
      {(cost.trade ?? []).map((t, i) => <span key={'t' + i} style={item}>{t.n > 1 && <span>{t.n}×</span>}<ResourceChip r={t.resource} size={20} /><Coin n={t.n * t.each} size={20} /></span>)}
      {cost.printed ? <span style={item}><Coin n={cost.printed} size={20} /><span style={{ opacity: 0.8 }}>printed</span></span> : null}
      <b style={{ marginLeft: 'auto', color: cost.kind === 'short' ? '#ff9a8a' : undefined }}>
        {cost.kind === 'short' ? `${cost.coins} coins, you have ${cost.have}` : cost.coins ? `${cost.coins} coin${cost.coins === 1 ? '' : 's'}` : 'You make all of it'}
      </b>
    </>
  )
}

export interface NileLiftProps {
  card: Card
  /** what it costs you now (not needed when `readOnly`) */
  cost?: CostView
  theirName?: string; chainCard?: string
  discardCoins?: number; anyWonder?: boolean
  onBuild?: () => void; onDiscard?: () => void; onWonder?: () => void; onBack?: () => void
  /** putting it back: the view fades and the card returns to its place; the parent unmounts it after its own timer */
  closing?: boolean
  hint?: string
  /** a tree read: no price line and no buttons */
  readOnly?: boolean
  /** a line in the panel under the words ("Still under 2 cards.") */
  note?: string
  /** the front-row index the card flies from and back to (`[data-front=slot]`) */
  slot?: number
  /** or any element in the table to fly from, instead of `slot` */
  fromSelector?: string
  /** the parent flies the card itself (the tree read's tuck-back): set `cardRef` and read `onBox` */
  manual?: boolean
  cardRef?: RefObject<HTMLDivElement>
  /** the card's resting box in this view's px, once laid out */
  onBox?: (b: { x: number; y: number; w: number; h: number }) => void
  /** how many face-down cards taking it uncovers (the front card's "Reveals" tab; keeps the home card identical) */
  cover?: number
  /** after the put-back motion has finished (not called in manual mode) */
  onClosed?: () => void
  /** accepted for LiftView's callers, unused here */
  top?: number; bottom?: number; cardWidth?: number; compact?: boolean; tight?: boolean
  cardClass?: string; cardStyle?: CSSProperties; rowClass?: (i: number) => string | undefined; buttonsClass?: string
}

const CTRL_TOP = 10
/** The card's flight out of its place and back (ms). The parent's own put-back timer only needs to outlast LIFT_CLOSE_MS (it waits for `onClosed`). */
export const LIFT_OPEN_MS = 480
export const LIFT_CLOSE_MS = 580
export const TUCK_MS = 600

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** A flight between two boxes as many keyframes (one every 1/n of the way), not two: the eased progress `ease`, a gentle
 *  arc up (`arc` px at the middle), and a slight overshoot of the size near the end (`over`: +0.03 grows past, -0.03 dips under;
 *  both are zero at both ends, so it starts and lands exactly). The transforms are relative to `base`, the box the animated
 *  element really sits in, and `extra` adds other properties (opacity, a shadow) from the same samples. */
export type Rect4 = { x: number; y: number; w: number; h: number }
export function flyKf(a: Rect4, b: Rect4, base: Rect4, o: { n?: number; ease?: (t: number) => number; arc?: number; over?: number; extra?: (p: number, t: number) => Keyframe } = {}): Keyframe[] {
  const n = o.n ?? 18, ease = o.ease ?? easeInOutCubic, arc = o.arc ?? 0, over = o.over ?? 0
  const out: Keyframe[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = ease(t)
    const m = 1 + over * Math.sin(Math.PI * clamp01((p - 0.5) / 0.5))
    const w = a.w * Math.pow(b.w / a.w, p) * m, h = a.h * Math.pow(b.h / a.h, p) * m
    const cx = a.x + a.w / 2 + (b.x + b.w / 2 - a.x - a.w / 2) * p
    const cy = a.y + a.h / 2 + (b.y + b.h / 2 - a.y - a.h / 2) * p - arc * Math.sin(Math.PI * p)
    out.push({ offset: t, transform: `translate(${(cx - w / 2 - base.x).toFixed(2)}px,${(cy - h / 2 - base.y).toFixed(2)}px) scale(${(w / base.w).toFixed(4)},${(h / base.h).toFixed(4)})`, transformOrigin: '0 0', ...(o.extra?.(p, t) ?? {}) })
  }
  return out
}
/** A gentle arc for a flight of this length. */
export const arcFor = (a: Rect4, b: Rect4) => Math.min(26, Math.hypot(b.x - a.x, b.y - a.y) * 0.1)
const settle = (root: HTMLElement | null, a: Animation | null) => { if (a && root?.closest('.pg-7w-skip')) a.finish(); return a }

export function NileLift({ card, cost, chainCard, discardCoins = 0, anyWonder = false, onBuild, onDiscard, onWonder, onBack, closing, hint, readOnly, note, slot, fromSelector, manual, cardRef, onBox, onClosed, bottom, cover }: NileLiftProps) {
  const P = useTableGeo()
  const root = useRef<HTMLDivElement>(null)
  const ownCard = useRef<HTMLDivElement>(null)
  const cardEl = cardRef ?? ownCard
  const dim = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), ctrls = useRef<HTMLDivElement>(null)
  const [panelH, setPanelH] = useState(0)
  const [from, setFrom] = useState<Box | null | undefined>(undefined)
  const [shown, setShown] = useState(false)
  const home = useRef<HTMLDivElement>(null)
  const art = COLOURS[card.colour]
  const can = !cost || cost.kind !== 'short'
  const bottomPad = bottom ?? P.inset.bottom + 12
  const top0 = P.inset.top + 56
  const room = P.H - top0 - bottomPad
  const plan = planCardView(room, panelH, Math.min(280, P.W - 72), NILE_RATIO)
  const cardW = plan.cardW, cardH = Math.round(cardW * NILE_RATIO)
  const x = Math.round((P.W - cardW) / 2)
  const y = Math.round(top0 + Math.max(0, (room - Math.min(panelH, plan.panelMax) - 12 - cardH) / 2))
  // The real front card is drawn at 120 logical units and this view's at 180, so the cost badge and the icon strip
  // differ in proportion from the front card's. While the card flies, a copy of the front card's own drawing, at the
  // slot's exact size, is crossfaded over the big one, so the swap at the slot changes nothing.

  // the panel's height, and where the card flies from
  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    const read = () => setPanelH(Math.round(el.getBoundingClientRect().height))
    read()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])
  useLayoutEffect(() => {
    const sel = fromSelector ?? (slot !== undefined ? `[data-front="${slot}"]` : undefined)
    const el = sel ? root.current?.parentElement?.querySelector(sel) : null
    setFrom(el ? boxIn(root.current, el) : null)
  }, [slot, fromSelector])
  useLayoutEffect(() => { if (panelH > 0) onBox?.({ x, y, w: cardW, h: cardH }) }, [x, y, cardW, cardH, panelH]) // eslint-disable-line react-hooks/exhaustive-deps

  // it flies out of its place and grows (380)
  const ready = panelH > 0 && from !== undefined
  useLayoutEffect(() => {
    if (!ready) return
    setShown(true)
    const el = cardEl.current
    if (manual || !el) return
    if (from) {
      // the same sampled path drives the card and its slot-size copy, so the crossfade never separates them
      const a: Rect4 = { x: from.x, y: from.y, w: from.w, h: from.h }, b: Rect4 = { x, y, w: cardW, h: cardH }
      const opts = { ease: easeOutCubic, arc: arcFor(a, b), over: 0.025 }
      settle(root.current, an(el, flyKf(a, b, b, opts), LIFT_OPEN_MS, 0, 'linear'))
      settle(root.current, an(home.current, flyKf(a, b, a, { ...opts, extra: (_p, t) => ({ opacity: t < 0.1 ? 1 : t < 0.5 ? 1 - (t - 0.1) / 0.4 : 0 }) }), LIFT_OPEN_MS, 0, 'linear'))
    }
    else settle(root.current, an(el, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], 260, 0, 'settle'))
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  // put back: the view fades, the card goes home. The home copy stays clear until the flying card is nearly there, so no second, larger edge shows behind it
  useLayoutEffect(() => {
    if (!closing) return
    // the dim goes slowly, the panel and buttons early, all while the card is already on its way
    const fades = [[dim.current, 460], [panel.current, 260], [ctrls.current, 260]].map(([e, ms]) => settle(root.current, an(e as Element, [{ opacity: 1 }, { opacity: 0 }], ms as number, 0, 'sine')))
    if (manual) return
    const el = cardEl.current, o = { transformOrigin: '0 0' }
    // the shadow eases to the slot card's own (0 8px 12px at .42) so the swap changes nothing
    const k = from ? cardW / from.w : 1
    const D = LIFT_CLOSE_MS
    let fly: Animation | null
    if (from) {
      const a: Rect4 = { x, y, w: cardW, h: cardH }, b: Rect4 = { x: from.x, y: from.y, w: from.w, h: from.h }
      const sh = (p: number) => ({ filter: `drop-shadow(0 ${(18 + (8 * k - 18) * p).toFixed(1)}px ${(24 + (12 * k - 24) * p).toFixed(1)}px rgba(0,0,0,${(0.6 + (0.42 - 0.6) * p).toFixed(3)}))` })
      fly = an(el, flyKf(a, b, a, { ease: easeInOutCubic, arc: arcFor(a, b), over: -0.03, extra: (p) => sh(p) }), D, 0, 'linear')
    } else fly = an(el, [{ opacity: 1 }, { opacity: 0 }], 220, 0, 'linear')
    settle(root.current, fly)
    if (from) {
      // one frame swap at landing: the flying card stays whole until it is at the slot, the home copy stays unseen
      // (and parked at the slot) until that same frame, so the card is never on screen twice
      settle(root.current, an(el, [{ opacity: 1 }, { opacity: 1, offset: 0.997 }, { opacity: 0, offset: 0.997 }, { opacity: 0 }], D, 0, 'linear'))
      settle(root.current, an(home.current, [{ transform: 'none', opacity: 0, ...o }, { transform: 'none', opacity: 0, offset: 0.997, ...o }, { transform: 'none', opacity: 1, offset: 0.997, ...o }, { transform: 'none', opacity: 1, ...o }], D, 0, 'linear'))
    }
    Promise.all([...fades, fly].map(a => a?.finished.catch(() => null))).then(() => onClosed?.())
  }, [closing]) // eslint-disable-line react-hooks/exhaustive-deps

  const close = closing ? undefined : onBack
  const words = card.effects.map(effectWords).join('. ') + '.'
  const chains = chainWords(card, cost, chainCard)
  // the guilds' laurel with a coin in it: one coin and one point
  const cvp = card.effects.find(e => e.kind === 'guild' && e.coins && e.coins === e.points)
  const legend = cvp && cvp.kind === 'guild' ? `The laurel with a coin: ${cvp.coins} coin and ${cvp.coins} VP for each card` : null
  const short = !can
  const takeSub = !cost ? '' : cost.kind === 'free' || cost.kind === 'chain' ? 'Free' : short ? `need ${cost.coins}, have ${cost.have}` : `${cost.coins} coin${cost.coins === 1 ? '' : 's'}`
  const off: CSSProperties = { opacity: 0.4, cursor: 'default' }
  const btn: CSSProperties = { height: 46, touchAction: 'manipulation' }

  return (
    <div ref={root} className="w7n" style={{ zIndex: 35 }}>
      <div className="ov show cv" style={{ zIndex: 35 }}>
        <div ref={dim} className="dim" data-sfx={readOnly ? 'cardClose' : 'back'} onClick={close} />
        <div ref={ctrls}>
          <div className="tag" style={{ top: P.inset.top + CTRL_TOP + 13 }}>{art.name} card</div>
          <button type="button" data-sfx={readOnly ? 'cardClose' : 'back'} className="x pg-focus" aria-label="Put it back" onClick={close} style={{ top: P.inset.top + CTRL_TOP, touchAction: 'manipulation' }}>×</button>
        </div>
        <div ref={cardEl} data-lifted-card role="img" aria-label={`${card.name}, ${art.name}, Age ${card.age}. ${words}`}
          style={{ position: 'absolute', left: x, top: y, width: cardW, height: cardH, pointerEvents: 'none', visibility: shown ? 'visible' : 'hidden', filter: 'drop-shadow(0 18px 24px rgba(0,0,0,.6))' }}>
          <CardFace card={card} cost={cost} width={cardW} cover={cover} />
        </div>
        {from && !manual && !readOnly && (
          <div ref={home} aria-hidden data-lift-home style={{ position: 'absolute', left: from.x, top: from.y, width: from.w, height: Math.round(from.w * NILE_RATIO), pointerEvents: 'none', opacity: 0, transformOrigin: '0 0', visibility: shown ? 'visible' : 'hidden' }}>
            <span style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 8px 12px rgba(0,0,0,.42))' }}>
              <CardFace card={card} cost={cost} width={from.w} cover={cover} />
            </span>
          </div>
        )}
        <div ref={panel} className="fxp" style={{ bottom: bottomPad, maxHeight: plan.panelMax, display: 'flex', flexDirection: 'column', padding: '14px 16px 16px', boxSizing: 'border-box' }}>
          <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
            <div className="row">
              <div aria-hidden style={{ width: 60, height: 60, flex: 'none', borderRadius: '50%', background: CT.plateFill, boxShadow: `inset 0 0 0 1.2px ${CT.plateEdge}`, display: 'grid', placeItems: 'center' }}
                dangerouslySetInnerHTML={{ __html: isvg(plateGlyph(card), 34, CT.ink, CT.plateFill).replace('<svg ', '<svg style="width:34px;height:34px" ') }} />
              <div style={{ minWidth: 0 }}>
                <h3 style={{ color: 'var(--ink)' }}>{effectTitle(card)}</h3>
                <p>{words}</p>
              </div>
            </div>
            {legend && <div style={{ marginTop: 5, fontSize: 12.5, lineHeight: 1.3, color: 'var(--ink2)' }}>{legend}</div>}
            {chains.map(c => (
              <div key={c.chain + c.gives} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5, fontSize: 12.5, lineHeight: 1.3, color: 'var(--ink2)' }}>
                <ChainTab chain={c.chain} size={16} style={{ background: '#F2E8D3', flex: 'none' }} /><span>{c.text}</span>
              </div>
            ))}
            {note && <div role="status" style={{ marginTop: 6, fontSize: 13, fontWeight: 650, color: 'var(--ink)' }}>{note}</div>}
          </div>
          {!readOnly && cost && (
            <>
              <div role="list" aria-label="What it costs you" style={{ flex: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px', marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 12.5, color: 'var(--ink)' }}>
                <PriceChips cost={cost} chainCard={chainCard} />
              </div>
              {hint && <div style={{ flex: 'none', marginTop: 4, fontSize: 11.5, color: 'var(--ink2)' }}>{hint}</div>}
              <div className="acts" style={{ flex: 'none', marginTop: 10 }}>
                <button type="button" data-duel="take" data-sfx="build" className={can ? 'pri pg-focus' : 'pg-focus'} disabled={short || closing} style={{ ...btn, ...(short ? off : null) }} onClick={onBuild}>Take card<small>{takeSub}</small></button>
                <button type="button" data-duel="wonder" data-sfx="sheetOpen" className="pg-focus" disabled={!anyWonder || closing} style={{ ...btn, ...(!anyWonder ? off : null) }} onClick={onWonder}>Build wonder<small>{anyWonder ? 'pick a wonder' : 'none you can build'}</small></button>
                <button type="button" data-duel="discard" data-sfx="discardPress" className={short ? 'pri pg-focus' : 'pg-focus'} disabled={closing} style={btn} onClick={onDiscard} aria-label={`Discard it for ${discardCoins} coins`}>Discard<small>+{discardCoins} coin{discardCoins === 1 ? '' : 's'}</small></button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
