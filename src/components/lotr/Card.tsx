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
/** the Fellowship's pale blue (design's token colour, now unused there: the token is amber) */
export const BLU = '#B6CFEA'

// Colours follow the side, not the viewer (the user's call, 2026-10-28; design had yours amber, theirs ember):
// the Fellowship's token, units, flames, marks and Regions are amber; Sauron's are ember (a blue fire, 'b', was tried and dropped).
export const sideLit = (s: Side | null | undefined): 'y' | 'o' => (s === 'sauron' ? 'o' : 'y')
export const flameCol = (s: Side | null | undefined) => (s === 'sauron' ? EMB : AMB)
export const mapCol = (s: Side | null | undefined) => (s === 'sauron' ? EMB : AMB)

export const chainMark = (k: string) => `chains/${k}` as MarkName
export const MANEUVER_MARK = { move: 'parts/maneuverMove', loseCoin: 'parts/maneuverCoinLoss', removeUnit: 'parts/maneuverRemoveUnit' } as const

/** A side's token (U.tk): amber with the star, ember with the eye, slate before sides are drawn; `ring` when moving. */
export function Tok({ side, s, ring, style }: { side: Side | 'none'; s: number; ring?: string | null; style?: CSSProperties }) {
  return (
    <span role="img" aria-label={side === 'fellowship' ? 'Fellowship' : side === 'sauron' ? 'Sauron' : 'Side not drawn yet'}
      style={{
        width: s, height: s, borderRadius: '50%', background: side === 'fellowship' ? AMB : side === 'sauron' ? EMB : '#3A3A50',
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
    case 'blue': return <>{Array.from({ length: c.rings ?? 0 }, (_, i) => <Mark key={i} name="parts/ring" size={s} />)}</>
    case 'green': return <Mark name={RACE_MARK[c.race ?? 'elves']} size={s * 1.05} />
    // the regions it can go to sit in the plate beside the units (the user's call, 2026-10-28): the foot is cost only
    case 'red': return <>{c.units}<Mark name="parts/banner" size={s * 0.9} />{c.regions && <>
      <i className="sep" style={{ height: s * 0.7, margin: `0 ${Math.round(s * 0.18)}px` }} />
      {c.regions.map(r => <Mark key={r} name={REGION_MARK[r]} size={s * 0.85} />)}
    </>}</>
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
  /**
   * the window's height, or 'auto' (the table's front cards) and 'fit' (the read): the picture fills down to the cost
   * line, or the whole card when it costs nothing
   */
  wh?: number | 'auto' | 'fit'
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
  /** v3 item 2: how many face-down cards taking this one turns over (the "Reveals n" tab on its top edge) */
  flips?: number
  z?: number
  flat?: boolean
  onClick?: () => void
  label?: string
  style?: CSSProperties
  slot?: number
  elRef?: Ref<HTMLElement>
}

/**
 * A card (U.cardHTML): a picture window with the effect plate across its foot, then the cost, a price badge. The
 * picture runs to the card's edges (no cream frame: the user's call, 2026-10-28); a red card's regions sit in its plate.
 */
export const CardFace = memo(function CardFace(p: CardFaceProps) {
  const { c, w } = p
  const h = p.h ?? Math.round(w * 1.57)
  const fit = p.wh === 'fit'
  const auto = p.wh === 'auto' || fit
  const ph = p.ph ?? Math.round(fit ? Math.min(w * 0.3, 72) : Math.min(w * 0.27, 58))
  const ps = Math.round(fit ? Math.min(w * 0.22, 46) : Math.min(w * 0.2, 36))
  const ms = Math.round(fit ? Math.min(w * 0.15, 40) : Math.min(w * 0.145, 24))
  const costN = (c.skills ?? []).length + (c.coins ? 1 : 0) + (c.chainFrom ? 1 : 0)
  const costRows = costN * (ms + 4) > w - 12 ? 2 : 1
  const inner = h - 2
  // the badge hangs 13 over the card's foot: the cost sits clear above it. A card with no cost has no foot: its
  // picture runs down to the plate, which grows 11 px so the badge never covers its mark (v3, R1f)
  const under = p.badge != null && costN > 0 ? 13 : 0
  const padB = p.badge != null && (!costN || p.bare) ? 11 : 0
  const pad = Math.max(4, Math.round(ms * 0.3))
  const foot = p.bare || !costN ? 0 : pad * 2 + costRows * (ms + 4) + under
  const wh = auto || p.bare ? inner - foot : Math.min(inner, typeof p.wh === 'number' ? p.wh : Math.round(w * 0.86))
  const Tag = p.onClick ? 'button' : 'div'
  const chn = Math.round(Math.max(22, Math.min(54, w * 0.17)))
  return (
    <Tag ref={p.elRef as never} className={`cd t-${c.colour}${p.sel ? ' sel' : ''}${p.dim ? ' dim' : ''}`} data-slot={p.slot} onClick={p.onClick} aria-label={p.label}
      style={{ left: p.x, top: p.y, width: w, height: h, zIndex: p.z, ...p.style }}>
      <div className="win" style={{ height: wh, borderRadius: wh >= inner ? 3 : undefined }}>
        {!p.flat && <CardScene c={c} />}
        {ph > 0 && <div className="pl" style={{ height: ph + padB, paddingBottom: padB, fontSize: Math.round(ps * 0.85) }}><Plate c={c} s={ps} /></div>}
      </div>
      {!!p.flips && <FlipTab n={p.flips} />}
      {c.chainTo && !p.bare && (
        <i className="chn" style={{ width: chn, height: chn, right: -Math.round(chn * 0.22), top: -Math.round(chn * 0.22) }}><Mark name={chainMark(c.chainTo)} size={Math.round(chn * 0.6)} /></i>
      )}
      {!p.bare && costN > 0 && (
        <div className="pc" style={{ position: 'absolute', left: 0, right: 0, top: wh + 1, height: foot - under, margin: 0, gap: Math.max(1, Math.round(ms * 0.12)), alignContent: 'center' }}>
          <Cost c={c} s={ms} />
        </div>
      )}
      {p.badge != null && <div className={`cb${p.badgeShort ? ' short' : ''}`}>{p.badge}</div>}
      {p.tag != null && <div className="ctag" style={{ background: p.tagColour ?? EMB }}>{p.tag}</div>}
    </Tag>
  )
})

/** v3 item 2 (U.flipTab): a dark tab centred on a front card's top edge, "Reveals n" beside a card-back mark. */
export function FlipTab({ n }: { n: number }) {
  return (
    <div data-flips={n} aria-label={`Taking it turns over ${n} ${n === 1 ? 'card' : 'cards'}`} style={{
      position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: -13, height: 16, padding: '0 6px 0 4px', borderRadius: '5px 5px 0 0',
      background: '#1E1C1A', color: INK, display: 'flex', alignItems: 'center', gap: 4, font: "800 10px/1 'Work Sans'", whiteSpace: 'nowrap', zIndex: 1,
    }}>
      <i style={{ width: 7, height: 10, borderRadius: 1.5, background: '#3A3A44', boxShadow: 'inset 0 0 0 1px #8A8A98', flex: 'none' }} />Reveals {n}
    </div>
  )
}

/**
 * v3 item 4 (U.glyph): a face-up mini in the layout shows its plate's mark in the strip left visible at its top, in the
 * card's ink: a skill (or two), a coin with its number, the rings, the Race, "2⚑" and its Regions, or the maneuvers.
 */
export function Glyph({ c, mw, band }: { c: Card; mw: number; band: number }) {
  // a red card's strip holds its units, the flag and its two Regions (no room for the flag on the smallest minis); a
  // blue card's, one mark per ring
  const flag = mw >= 28
  const many = c.colour === 'purple' ? 3 : c.colour === 'red' ? (flag ? 3.6 : 2.6) : c.colour === 'blue' ? Math.max(1, c.rings ?? 1) : c.colour === 'grey' && (c.choice ?? c.gives ?? []).length > 1 ? 2 : 1
  const s = Math.max(8, Math.round(Math.min(band - 3, (mw - 4) / many, mw * 0.42)))
  const txt: CSSProperties = { display: 'flex', alignItems: 'center', font: `800 ${s}px/1 'Work Sans'` }
  const tight = { display: 'inline-flex', margin: '0 -0.75px' }
  const g = c.colour === 'red' ? <span style={txt}>{c.units}{flag && <span style={tight}><Mark name="parts/banner" size={s * 0.85} /></span>}{(c.regions ?? []).map(r => <span key={r} style={tight}><Mark name={REGION_MARK[r]} size={s} /></span>)}</span>
    : c.colour === 'grey' ? <>{(c.choice ?? c.gives ?? []).slice(0, 2).map((k, i) => <Mark key={i} name={SKILL_MARK[k]} size={s} />)}</>
    : c.colour === 'yellow' ? <Coin n={c.gain} size={s + 1} />
    : c.colour === 'blue' ? <>{Array.from({ length: c.rings ?? 0 }, (_, i) => <Mark key={i} name="parts/ring" size={s} />)}</>
    : c.colour === 'green' ? <Mark name={RACE_MARK[c.race ?? 'elves']} size={s + 1} />
    : <>{(c.maneuvers ?? []).map((m, i) => <Mark key={i} name={MANEUVER_MARK[m]} size={s} />)}</>
  return <span aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, height: band, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, color: 'var(--tk)', pointerEvents: 'none' }}>{g}</span>
}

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

/** The count pair (U.cnt): yours first, theirs second, each in its side's colour. */
export function Count({ a, b, icon, s = 21, ca = AMB, cb = EMB }: { a: number; b: number; icon: ReactNode; s?: number; ca?: string; cb?: string }) {
  return (
    <div className="cnt" style={{ fontSize: s }}>
      <span style={{ color: MUT, display: 'flex' }}>{icon}</span>
      <span data-count="me" style={{ color: ca }}><Roll value={a} /></span><span className="d">·</span><span data-count="them" style={{ color: cb }}><Roll value={b} /></span>
    </div>
  )
}
