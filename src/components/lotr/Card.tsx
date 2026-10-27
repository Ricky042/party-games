// Duel for Middle-earth, round 2: a card's face, a Landmark tile and the small parts, as design's ui.js draws them
// (U.cardHTML, U.plate, U.cost, U.tk, U.mini; final_A/lotr/v2). Sizes are design's formulas of the card's width.
import { memo } from 'react'
import type { CSSProperties, ReactNode, Ref } from 'react'
import { Roll } from './Roll'
import type { Card, Side } from '../../types/lotr'
import { LANDMARKS } from '../../data/lotrCards'
import { CardScene, LandmarkScene } from './art'
import { Coin, Mark, REGION_MARK, SKILL_MARK, RACE_MARK } from './Parts'
import type { MarkName } from './marks'

export const AMB = '#FFB547', EMB = '#E5664A', INK = '#F3EEE4', MUT = '#BCB6AB', BG = '#1A1A1E'

export const chainMark = (k: string) => `chains/${k}` as MarkName
export const MANEUVER_MARK = { move: 'parts/maneuverMove', loseCoin: 'parts/maneuverCoinLoss', removeUnit: 'parts/maneuverRemoveUnit' } as const

/** A side's token (U.tk): pale blue with the star, ember with the eye, slate before sides are drawn; `ring` when moving. */
export function Tok({ side, s, ring, style }: { side: Side | 'none'; s: number; ring?: string | null; style?: CSSProperties }) {
  return (
    <span role="img" aria-label={side === 'fellowship' ? 'Fellowship' : side === 'sauron' ? 'Sauron' : 'Side not drawn yet'}
      style={{
        width: s, height: s, borderRadius: '50%', background: side === 'fellowship' ? '#B6CFEA' : side === 'sauron' ? EMB : '#3A3A50',
        color: '#1A1410', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #08090F', flex: 'none',
        boxShadow: ring ? `0 0 0 2px ${BG},0 0 0 4px ${ring}` : undefined, ...style,
      }}>
      {side !== 'none' && <Mark name={side === 'fellowship' ? 'parts/sideFellowship' : 'parts/sideSauron'} size={Math.round(s * 0.6)} />}
    </span>
  )
}

/** The effect plate's marks (U.plate), at mark size s. */
export function Plate({ c, s }: { c: Card; s: number }) {
  switch (c.colour) {
    case 'grey':
      if (c.choice) return <>{c.choice.map((k, i) => <span key={k} style={{ display: 'contents' }}>{i > 0 && <i className="sep" style={{ height: s * 0.7 }} />}<Mark name={SKILL_MARK[k]} size={s * 0.8} /></span>)}</>
      return <>{(c.gives ?? []).map((k, i) => <Mark key={i} name={SKILL_MARK[k]} size={s} />)}</>
    case 'yellow': return <Coin n={c.gain} size={s * 1.1} />
    case 'blue': return (c.rings ?? 0) > 2 ? <>{c.rings}<Mark name="parts/ring" size={s} /></> : <>{Array.from({ length: c.rings ?? 0 }, (_, i) => <Mark key={i} name="parts/ring" size={s} />)}</>
    case 'green': return <Mark name={RACE_MARK[c.race ?? 'elves']} size={s * 1.05} />
    case 'red': return <>{c.units}<Mark name="parts/banner" size={s * 0.9} /></>
    case 'purple': return <>{(c.maneuvers ?? []).map((m, i) => <Mark key={i} name={MANEUVER_MARK[m]} size={s * 0.8} />)}</>
  }
}

/** A card's printed cost (U.cost): its coins, its skills, the chaining symbol that makes it free. */
export function Cost({ c, s }: { c: Card; s: number }) {
  return (
    <>
      {c.coins ? <Coin n={c.coins} size={s + 3} /> : null}
      {(c.skills ?? []).map((k, i) => <Mark key={i} name={SKILL_MARK[k]} size={s} />)}
      {c.chainFrom && <span className="or"><Mark name={chainMark(c.chainFrom)} size={s} /></span>}
    </>
  )
}

export interface CardFaceProps {
  c: Card
  x: number
  y: number
  w: number
  h?: number
  /** the window's height, or 'auto' (the table's front cards: the picture fills down to the cost line) */
  wh?: number | 'auto'
  /** the effect plate's height */
  ph?: number
  sel?: boolean
  dim?: boolean
  /** no chain badge, regions or cost (the reads' picks, P1) */
  bare?: boolean
  /** the price badge under the card */
  badge?: ReactNode
  badgeShort?: boolean
  tag?: ReactNode
  tagColour?: string
  z?: number
  flat?: boolean
  onClick?: () => void
  label?: string
  style?: CSSProperties
  slot?: number
  elRef?: Ref<HTMLElement>
}

/** A card (U.cardHTML): a picture window with the effect plate across its foot, then regions and cost, a price badge. */
export const CardFace = memo(function CardFace(p: CardFaceProps) {
  const { c, w } = p
  const h = p.h ?? Math.round(w * 1.57)
  const ph = p.ph ?? Math.round(Math.min(w * 0.27, 58))
  const ps = Math.round(Math.min(w * 0.2, 36))
  const auto = p.wh === 'auto'
  const ms = Math.round(Math.min(w * (auto ? 0.13 : 0.145), 24))
  const costN = (c.skills ?? []).length + (c.coins ? 1 : 0) + (c.chainFrom ? 1 : 0)
  const costRows = auto && costN * (ms + 1) > w - 12 ? 2 : 1
  const wh = auto ? h - 3 - (c.regions ? ms + 9 : 0) - costRows * (ms + 2) - 19 : (p.wh || Math.round(w * 0.86))
  const wide = w > 150 && !auto
  const Tag = p.onClick ? 'button' : 'div'
  return (
    <Tag ref={p.elRef as never} className={`cd t-${c.colour}${p.sel ? ' sel' : ''}${p.dim ? ' dim' : ''}`} data-slot={p.slot} onClick={p.onClick} aria-label={p.label}
      style={{ left: p.x, top: p.y, width: w, height: h, zIndex: p.z, ...p.style }}>
      <div className="win" style={{ height: wh }}>
        {!p.flat && <CardScene c={c} />}
        {ph > 0 && <div className="pl" style={{ height: ph, fontSize: Math.round(ps * 0.85) }}><Plate c={c} s={ps} /></div>}
      </div>
      {c.chainTo && !p.bare && (
        <i className="chn" style={{ width: Math.min(22, w * 0.3), height: Math.min(22, w * 0.3) }}><Mark name={chainMark(c.chainTo)} size={Math.min(13, w * 0.17)} /></i>
      )}
      {!p.bare && <>
        {c.regions && <div className="rg" style={wide ? { marginTop: 12, gap: 10 } : auto ? { marginTop: 4 } : undefined}>{c.regions.map(r => <Mark key={r} name={REGION_MARK[r]} size={ms} />)}</div>}
        <div className="pc" style={wide ? { marginTop: 14, gap: 4 } : auto ? { marginTop: 4 } : undefined}><Cost c={c} s={ms} /></div>
      </>}
      {p.badge != null && <div className={`cb${p.badgeShort ? ' short' : ''}`}>{p.badge}</div>}
      {p.tag != null && <div className="ctag" style={{ background: p.tagColour ?? EMB }}>{p.tag}</div>}
    </Tag>
  )
})

/** A Landmark tile (frames M1, P1): its picture, then its name between the landmark and fortress marks. */
export function LandmarkTile({ id, x, y, w, h, z, onClick }: { id: string; x: number; y: number; w: number; h: number; z?: number; onClick?: () => void }) {
  const lm = LANDMARKS[id]
  const big = h > 110
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className="tile" style={{ left: x, top: y, width: w, height: h, zIndex: z }} onClick={onClick} aria-label={lm?.name}>
      <div className="tw" style={{ bottom: big ? 30 : 24 }}><LandmarkScene id={id} /></div>
      <div className="tn" style={{ height: big ? 30 : 24, fontSize: big ? 15 : 12 }}>
        <Mark name="parts/landmark" size={big ? 18 : 14} />{lm?.name}<Mark name="parts/fortress" size={big ? 18 : 14} />
      </div>
    </Tag>
  )
}

/** A Race seal (U.seal): the cream disc with the Race's mark and name. */
export function Seal({ race, s, on, label }: { race: keyof typeof RACE_MARK; s: number; on?: boolean; label?: string }) {
  return (
    <span className={`seal${on ? ' on' : ''}`} style={{ width: s, height: s }}>
      <Mark name={RACE_MARK[race]} size={s * 0.36} />{label && <b>{label}</b>}
    </span>
  )
}

/** The count pair (U.cnt): yours in amber, theirs in ember. */
export function Count({ a, b, icon, s = 21 }: { a: number; b: number; icon: ReactNode; s?: number }) {
  return (
    <div className="cnt" style={{ fontSize: s }}>
      <span style={{ color: MUT, display: 'flex' }}>{icon}</span>
      <span data-count="me" style={{ color: AMB }}><Roll value={a} /></span><span className="d">·</span><span data-count="them" style={{ color: EMB }}><Roll value={b} /></span>
    </div>
  )
}
