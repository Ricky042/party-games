// 7 Wonders Duel, round 2: the game screen, concept "the front row" (recommended; HANDOFF_SEVENWONDERS.md §5).
//
// One space, three places, one camera. The table is home: their city on the far horizon at the top, the front line,
// the whole structure as a tree with the progress tokens beside it, the accessible cards large in the front row, your city in the foreground at
// the bottom. Tap a city's status (or swipe) and the camera glides to that city; the table's edge stays in view so
// you always know the way back. Presentational: positions come from `planTable`, so the motion can move a card from
// exactly where it is to exactly where it goes.

import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'
import { viewH } from '../../design/simulate'
import type { CSSProperties, ReactNode } from 'react'
import type { Age, Card, ProgressToken, Wonder } from '../../types/duel'
import type { CitySummary, SlotView } from './view'
import type { Rect } from './Pieces'
import { StructureMap, TOKEN_SIZE, frontRowRects, treeWidth, Skyline, SideStatus, FrontLine } from './Pieces'
import { FrontCard, FRONT_RATIO } from './Faces'
import { ProgressBadge } from './CityView'
import { Backdrop, Bar, useBox, useSkin, SceneRoot } from './Scene'
import { TYPE } from './skin'
import { LABEL_FONT } from './glyphs'

/** How much of the screen's top and bottom the notch and the home indicator take (px), inside the scene. */
export interface Inset { top: number; bottom: number }
const NO_INSET: Inset = { top: 0, bottom: 0 }

export interface TablePlan {
  W: number; H: number; short: boolean; inset: Inset
  bar: Rect; theirStatus: Rect; theirSkyline: Rect; horizon: number; front: Rect; map: Rect; prompt: Rect; row: Rect; yourSkyline: Rect; yourStatus: Rect
}

/** The table's regions for a W × H screen. The table fills the whole screen, so the sky and the ground (and the
 *  cities, the dimming behind a lifted card) reach its edges on every phone; `inset` keeps the content itself clear
 *  of the notch and the home indicator. Under 680 px between them the skylines go (the status plates keep the facts)
 *  so the front row keeps cards of 90 px or more (82 px on a short phone, the least it keeps). The tree takes what six open cards don't need, so its icons grow with the phone. */
export function planTable(W: number, H: number, inset: Inset = NO_INSET): TablePlan {
  const t = inset.top
  const short = H - inset.top - inset.bottom < 680
  const g = 16, iw = W - 2 * g
  const bar = { x: 0, y: t, w: W, h: 48 }
  const theirStatus = { x: g, y: t + 54, w: iw, h: 52 }
  const theirSkyline = { x: g, y: t + (short ? 106 : 110), w: iw, h: short ? 0 : 40 }
  const horizon = theirSkyline.y + theirSkyline.h + (short ? 6 : 2)
  const front = { x: g, y: horizon + 6, w: iw, h: 28 }
  const yourStatus = { x: g, y: H - inset.bottom - 20 - 52, w: iw, h: 52 }
  const yourSkyline = { x: g, y: yourStatus.y - (short ? 0 : 50), w: iw, h: short ? 0 : 48 }
  const mapY = front.y + front.h + 8
  const sixCards = 2 * Math.ceil((short ? 82 : 90) * FRONT_RATIO) + 18
  const mapH = Math.max(84, Math.min(short ? 100 : Math.round(H * 0.135), yourSkyline.y - 8 - sixCards - 6 - 26 - 2 - mapY))
  const map = { x: g, y: mapY, w: iw, h: mapH }
  const prompt = { x: g, y: map.y + mapH + 2, w: iw, h: 26 }
  const row = { x: g, y: prompt.y + prompt.h + 6, w: iw, h: yourSkyline.y - 8 - (prompt.y + prompt.h + 6) }
  return { W, H, short, inset, bar, theirStatus, theirSkyline, horizon, front, map, prompt, row, yourSkyline, yourStatus }
}

/** The table's geometry, for what's drawn over it (a lifted card, a card on its way out): the same plan, the same box. */
export const TableGeo = createContext<TablePlan>(planTable(375, 812))
export const useTableGeo = () => useContext(TableGeo)

/** The notch and the home indicator, measured where the scene actually sits (in solo test mode the strip above
 *  already clears the notch). */
function useInset(el: HTMLElement | null, H: number): Inset {
  const [inset, setInset] = useState<Inset>(NO_INSET)
  useLayoutEffect(() => {
    if (!el) return
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-top:var(--pg-safe-top, env(safe-area-inset-top, 0px));padding-bottom:var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
    document.body.appendChild(probe)
    const cs = getComputedStyle(probe)
    const safeTop = parseFloat(cs.paddingTop) || 0, safeBottom = parseFloat(cs.paddingBottom) || 0
    probe.remove()
    const rect = el.getBoundingClientRect()
    const next = { top: Math.max(0, Math.round(safeTop - rect.top)), bottom: Math.max(0, Math.round(rect.bottom - (viewH() - safeBottom))) }
    setInset(v => (v.top === next.top && v.bottom === next.bottom ? v : next))
  }, [el, H])
  return inset
}

const at = (r: Rect, extra: CSSProperties = {}): CSSProperties => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, ...extra })

export interface TableProps {
  age: Age
  code: string
  you: CitySummary; them: CitySummary
  yourCards: Card[]; theirCards: Card[]
  yourWonders: Wonder[]; theirWonders: Wonder[]
  slots: SlotView[]
  pawn: number; tokens: { at: number; coins: 2 | 5 }[]
  yourTurn: boolean
  /** the line above the front row ("Your turn: choose a card", "Ana is choosing") */
  prompt?: ReactNode
  /** the slot of the lifted card (its front-row card is hidden; its map slot is marked) and what taking it reveals */
  lifted?: number; reveal?: number[]
  camera?: 'table' | 'you' | 'them'
  /** the city views the camera moves to */
  yourCity?: ReactNode; theirCity?: ReactNode
  onSlot?: (i: number) => void; onCity?: (who: 'you' | 'them') => void; onMenu?: () => void
  /** tap a face-up card in the tree */
  onTree?: (i: number) => void
  /** the card being read from the tree: its place (the front row's, if it's there) stands empty */
  treeOut?: number
  /** a lifted card is going back: the tree's marks for it go first, or the dimming lifts off them */
  liftClosing?: boolean
  /** the progress tokens still in play, beside the tree, and tapping one */
  progress?: ProgressToken[]
  onToken?: (id: string) => void
  /** over the table (moments), and over everything (the lifted card, panels) */
  overlay?: ReactNode
  children?: ReactNode
  /** motion hooks */
  frontClass?: (slot: number) => string | undefined
  frontStyle?: (slot: number) => CSSProperties | undefined
  mapClass?: (slot: number) => string | undefined
  buildingClass?: (cardId: string) => string | undefined
  pawnClass?: string; pawnFrom?: number; tokenClass?: { at: number; className: string }
  youStatusClass?: string; themStatusClass?: string
  backdropClass?: string; prevAge?: Age
  worldClass?: string
  /** draw at a fixed size (the harness); otherwise the screen measures itself */
  size?: { w: number; h: number }
  /** drawn over the whole screen, edge to edge (a lifted card and its dimming, a card on its way out) */
  full?: ReactNode
}

export function FrontRowTable(p: TableProps) {
  const skin = useSkin()
  const [ref, box] = useBox<HTMLDivElement>()
  const W = p.size?.w ?? (box.w || 375), H = p.size?.h ?? (box.h || 731)
  const inset = useInset(ref.current, H)
  const P = planTable(W, H, inset)
  const open = p.slots.filter(s => s.accessible && !s.taken)
  const shown = open.filter(s => s.index !== p.lifted)
  const R = frontRowRects(open.length, P.row.w, P.row.h)
  const cam = p.camera ?? 'table'
  // your city leaves the bottom of the table in view above it (your status plate), below the notch
  const peek = (P.short ? 120 : 132) + inset.top
  const shift = cam === 'you' ? -(H - peek) : cam === 'them' ? H - (P.horizon + 8) : 0
  // a city is drawn only while the camera is on it or travelling back (it lies beyond the table's edges, and on a
  // tall phone those edges are on screen, behind the notch and the home indicator)
  const [leaving, setLeaving] = useState<'you' | 'them' | null>(null)
  useEffect(() => {
    if (cam !== 'table') { setLeaving(cam); return }
    const t = window.setTimeout(() => setLeaving(null), 560)
    return () => window.clearTimeout(t)
  }, [cam])
  const showYou = cam === 'you' || leaving === 'you', showThem = cam === 'them' || leaving === 'them'
  return (
    <SceneRoot>
      <TableGeo.Provider value={P}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
        {/* the world: their city above the table, yours below; the camera moves it (transform only) */}
        <div className="pg-7w-camera" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H, transform: shift ? `translateY(${shift}px)` : undefined }}>
        <div className={p.worldClass} style={{ position: 'absolute', inset: 0 }}>
          {p.prevAge && p.prevAge !== p.age && <Backdrop age={p.prevAge} horizon={P.horizon} plain={!P.short} />}
          <Backdrop age={p.age} horizon={P.horizon} className={p.backdropClass} plain={!P.short} />
          {/* their city, far */}
          <div style={at(P.theirStatus)}><SideStatus city={p.them} side="them" onOpen={p.onCity ? () => p.onCity!('them') : undefined} turn={!p.yourTurn} className={p.themStatusClass} /></div>
          {!P.short && <div style={at(P.theirSkyline)}><Skyline cards={p.theirCards} wonders={p.theirWonders} width={P.theirSkyline.w} height={P.theirSkyline.h} age={p.age} buildingClass={p.buildingClass} label={`${p.them.name}’s city: ${p.theirCards.length} buildings`} /></div>}
          {/* the front line */}
          <div style={at(P.front)}><FrontLine pawn={p.pawn} tokens={p.tokens} width={P.front.w} theirName={p.them.name} pawnClass={p.pawnClass} pawnFrom={p.pawnFrom} tokenClass={p.tokenClass} compact /></div>
          {/* the tree, the progress tokens in a column each side */}
          <div style={at(P.map, { display: 'flex', justifyContent: 'center', alignItems: 'center' })}>
            <StructureMap age={p.age} slots={p.slots} width={treeWidth(P.map.w)} height={P.map.h} lifted={p.liftClosing ? undefined : p.lifted} reveal={p.liftClosing ? undefined : p.reveal} slotClass={p.mapClass} onPick={p.onTree} out={p.treeOut !== undefined && p.slots[p.treeOut]?.accessible ? undefined : p.treeOut} />
            {[p.progress?.slice(0, 3), p.progress?.slice(3)].map((column, side) => (
              <div key={side} style={{ position: 'absolute', top: 0, bottom: 0, [side ? 'right' : 'left']: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
                {column?.map(t => (
                  <button key={t.id} type="button" className="pg-focus" onClick={p.onToken ? () => p.onToken!(t.id) : undefined} aria-label={`Progress token: ${t.name}. Read it`}
                    style={{ width: TOKEN_SIZE, height: TOKEN_SIZE, padding: 0, border: 0, borderRadius: '50%', background: 'transparent', cursor: 'pointer', touchAction: 'manipulation' }}>
                    <ProgressBadge token={t} size={TOKEN_SIZE} />
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div style={at(P.prompt, { display: 'flex', alignItems: 'center', justifyContent: 'center', ...LABEL_FONT, fontSize: TYPE.lead, fontWeight: 650, color: skin.ink, textAlign: 'center' })} role="status">{p.prompt}</div>
          {/* the front row: the accessible cards, large */}
          <div style={at(P.row)} role="group" aria-label="The cards you can take">
            {open.map((s, k) => {
              const r = R.rects[k]
              if (!s.card) return null
              const hidden = s.index === p.lifted || s.index === p.treeOut
              // the outer div is placed; the card inside may move (rise in, lift, fly) via frontClass
              return (
                <div key={s.index} data-front={s.index} style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, visibility: hidden ? 'hidden' : undefined, ...p.frontStyle?.(s.index) }}>
                  <FrontCard card={s.card} cost={s.cost} width={r.w} onClick={p.onSlot && p.yourTurn ? () => p.onSlot!(s.index) : undefined} dim={!p.yourTurn} className={p.frontClass?.(s.index)}
                    cover={s.cover} />
                </div>
              )
            })}
            {!shown.length && !open.length && <div style={{ ...LABEL_FONT, fontSize: TYPE.body, color: skin.inkSoft, textAlign: 'center', paddingTop: 40 }}>The Age is over.</div>}
          </div>
          {/* your city, near */}
          {!P.short && <div style={at(P.yourSkyline)}><Skyline cards={p.yourCards} wonders={p.yourWonders} width={P.yourSkyline.w} height={P.yourSkyline.h} near age={p.age} buildingClass={p.buildingClass} label={`Your city: ${p.yourCards.length} buildings`} /></div>}
          <div style={at(P.yourStatus)}><SideStatus city={p.you} side="you" onOpen={p.onCity ? () => p.onCity!('you') : undefined} turn={p.yourTurn} className={p.youStatusClass} /></div>
          {/* the city views, beyond the table's edges */}
          {p.yourCity && showYou && <div style={{ position: 'absolute', left: 0, right: 0, top: H, height: H - peek, paddingBottom: inset.bottom, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', background: skin.plate, borderRadius: '22px 22px 0 0' }}>{p.yourCity}</div>}
          {p.theirCity && showThem && <div style={{ position: 'absolute', left: 0, right: 0, top: -(H - P.horizon - 8), height: H - P.horizon - 8, paddingTop: inset.top, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', background: skin.plate, borderRadius: '0 0 22px 22px' }}>{p.theirCity}</div>}
          {p.overlay && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H, pointerEvents: 'none', zIndex: 30 }}>{p.overlay}</div>}
        </div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: inset.top, zIndex: cam === 'them' ? -1 : undefined }}>
          <Bar age={p.age} code={p.code} onMenu={p.onMenu} title={cam === 'you' ? 'Your city' : cam === 'them' ? `${p.them.name}’s city` : undefined} />
        </div>
        {/* what's laid over the table sits clear of the notch and the home indicator; panels reach past them */}
        <div className="pg-7w-over" style={{ position: 'absolute', left: 0, right: 0, top: inset.top, bottom: inset.bottom, pointerEvents: 'none' }}>{p.children}</div>
        {p.full}
      </div>
      </TableGeo.Provider>
    </SceneRoot>
  )
}
