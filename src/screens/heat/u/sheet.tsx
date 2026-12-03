// Design V's pieces: the stage (the track's world with safe areas measured), a full-bleed circuit that eases with the sheet,
// the standings row, the pace pill, and the lacquer bottom sheet (one fixed height per screen: nothing drags or snaps).
import { memo, useContext, useRef, type CSSProperties, type ReactNode } from 'react'
import type { HeatState } from '../../../types/heat'
import { standings } from '../../../utils/heat/heatView'
import { Flame } from './base'
import { BRASS_LIT, CREAM, FD, FL, FN, chipOf, eyebrowOf, lacquerOf, short, useT, washiOf, THEMES } from './theme'
import { Brassline, CarIcon, Plaque, Root, colorOf, safeBottom, safeTop, upgradeLines, useSize } from './kit'
import { cardDef } from '../../../utils/heat/heatCards'
import { FxViewCtx } from './drive'
import { Circuit } from './Circuit'
import { logLine } from './logic'
import { Hand, ell } from './parts'
import { useLive } from '../live'

export const EASE = 'cubic-bezier(.25,.9,.3,1)'
export const TOP_ROW = 36
const MAP_W = 112, MAP_H = 152

/** The world, with the top and bottom safe areas measured, and a size handed to the children. */
export function Stage({ track, children }: { track: 'usa' | 'gb'; children: (s: { w: number; h: number; st: number; sb: number }) => ReactNode }) {
  return (
    <Root track={track} hzPx={0} hzFrac={0.3} dim={0.25}>
      {(s) => <Probed s={s}>{children}</Probed>}
    </Root>
  )
}
function Probed({ s, children }: { s: { w: number; h: number }; children: (s: { w: number; h: number; st: number; sb: number }) => ReactNode }) {
  const topRef = useRef<HTMLDivElement>(null)
  const botRef = useRef<HTMLDivElement>(null)
  const t = useSize(topRef)
  const b = useSize(botRef)
  return (
    <div style={{ position: 'absolute', inset: 0, touchAction: 'none' }}>
      <div ref={topRef} aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: 1, height: safeTop, pointerEvents: 'none' }} />
      <div ref={botRef} aria-hidden style={{ position: 'absolute', left: 0, bottom: 0, width: 1, height: safeBottom, pointerEvents: 'none' }} />
      {children({ ...s, st: t.h, sb: b.h })}
    </div>
  )
}

/** The circuit: as large as the box it is given (width w, height h from `top`), centred; its edges melt into the world. It never resizes. */
function MapLayerBase({ state, me, activeId, nextCorner, w, top, h, cover }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; w: number; top: number; h: number; cover?: number }) {
  const fx = useContext(FxViewCtx)
  const sc = Math.min(w / MAP_W, Math.max(60, h) / MAP_H)
  const W0 = Math.floor(MAP_W * sc), H0 = Math.floor(MAP_H * sc)
  const mask = 'linear-gradient(to right, transparent, #000 14%, #000 86%, transparent), linear-gradient(to bottom, transparent, #000 6%, #000 94%, transparent)'
  return (
    <div data-heat="map" style={{ position: 'absolute', left: Math.round((w - W0) / 2), top: Math.round(top + h / 2 - H0 / 2), width: W0, height: H0,
      WebkitMaskImage: mask, WebkitMaskComposite: 'source-in', maskImage: mask, maskComposite: 'intersect', lineHeight: 0 }}>
      <Circuit state={state} w={W0} h={H0} meId={me} activeId={activeId} nextCorner={nextCorner} job={fx.job} hold={fx.hold} spinAt={fx.spinAt} cover={Math.max(0, (cover ?? 0) - (h - H0) / 2)} />
    </div>
  )
}

/** The map only redraws when the race, the car in front or its size change (picking a gear or a card does not touch it). */
export const MapLayer = memo(MapLayerBase)

/** Everyone across the top: place, car, and how many spaces ahead (+) or behind (-) of you. */
function StandingsRowBase({ state, me, activeId, pad, st, menu = true }: { state: HeatState; me: string; activeId?: string; pad: number; st: number; menu?: boolean }) {
  const t = useT()
  const rows = standings(state)
  const mine = state.players[me]
  const live = useLive()
  return (
    <>
    {live && menu && <button aria-label="Menu and rules" data-sfx="sheetIn" onClick={live.openMenu} style={{ position: 'absolute', right: pad - 7, top: st + 8 + TOP_ROW - 1, width: 44, height: 44, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: 0, background: 'transparent', zIndex: 20 }}><span style={{ ...chipOf(t), width: 30, height: 30, justifyContent: 'center' }}><span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{[0, 1, 2].map((k) => <i key={k} style={{ width: 13, height: 2, borderRadius: 2, background: BRASS_LIT }} />)}</span></span></button>}
    {!(!menu || (pad < 14 && (state.race?.weather ?? -1) >= 0)) && <span style={{ ...eyebrowOf(t, 9), position: 'absolute', right: pad + (live ? 40 : 6), top: st + 8 + TOP_ROW + 9, color: '#FFF1D8', textShadow: '0 1px 3px rgba(0,0,0,.9)', pointerEvents: 'none', whiteSpace: 'nowrap' }}>Standings</span>}
    <div data-heat="standings" style={{ ...chipOf(t), position: 'absolute', left: pad, right: pad, top: st + 8, height: TOP_ROW, padding: '0 8px', gap: 2, justifyContent: 'space-between' }}>
      {rows.map((r) => {
        const p = state.players[r.id]
        const you = r.id === me, on = r.id === activeId
        const gap = p.dist - mine.dist
        return (
          <div key={r.id} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, height: 28, borderRadius: 99, background: on ? `linear-gradient(${BRASS_LIT}, #D4A94E)` : you ? 'rgba(251,230,162,.25)' : 'transparent', boxShadow: you && !on ? 'inset 0 0 0 1.5px rgba(251,230,162,.8)' : on ? '0 0 12px rgba(255,190,90,.8)' : 'none', color: on ? t.lacq : CREAM, transition: 'background .3s' }}>
            <span style={{ fontFamily: FN, fontWeight: 800, fontSize: 14, color: on ? t.lacq : t.accentLit }}>{r.place}</span>
            <CarIcon color={colorOf(p.seatIndex)} size={15} />
            <span style={{ fontFamily: FL, fontSize: 12.5, fontWeight: 800, whiteSpace: 'nowrap' }}>{you ? 'You' : gap === 0 ? '0' : gap > 0 ? `+${gap}` : `${gap}`}</span>
          </div>
        )
      })}
    </div>
    </>
  )
}

/** The row only redraws when the race, the mover or the sizes change (a gear or card pick does not touch it). */
export const StandingsRow = memo(StandingsRowBase)

/** A chip anchored just above the sheet. */
export function Floating({ sheetH, pad, lift = 0, children }: { sheetH: number; pad: number; lift?: number; children: ReactNode }) {
  return <div style={{ position: 'absolute', left: pad, right: pad, bottom: sheetH + 10 + lift }}>{children}</div>
}

/** A washi note card that floats over the map (pace notes, who is moving). */
export function Note({ children, style, hook }: { children: ReactNode; style?: CSSProperties; hook?: string }) {
  const t = useT()
  return <div data-heat={hook} style={{ ...washiOf(t), borderRadius: 18, padding: '6px 12px 6px 8px', display: 'flex', alignItems: 'center', gap: 9, boxShadow: '0 8px 18px rgba(3,16,30,.5), 0 2px 0 rgba(40,60,70,.4), inset 0 1.5px 0 #fff', ...style }}>{children}</div>
}

/** The detail note for an upgrade card: its family and one line per symbol. Tap to close. */
export function CardNote({ card, onClose }: { card: string; onClose: () => void }) {
  const t = useT()
  const d = cardDef(card)
  if (!d) return null
  return (
    <Note style={{ alignItems: 'flex-start', cursor: 'pointer', padding: '6px 12px' }}>
      <div onClick={onClose} role="button" aria-label="Close card note" style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.8, color: t.tag }}>{d.type} <span style={{ opacity: 0.6 }}>#{d.no}</span></div>
        {upgradeLines(d).map((l, i) => <div key={i} style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: t.inkSoft }}>{l}</div>)}
      </div>
    </Note>
  )
}

export function PacePill({ n, speed, compact }: { n: NonNullable<ReturnType<typeof import('../../../utils/heat/heatView').paceNotes>>; speed: number; compact?: boolean }) {
  const t = useT()
  const total = n.crossed.reduce((a, c) => a + c.heat, 0)
  const cost = n.spin ? { t: 'Spin out!', c: t.hot } : n.crossed.length === 0 ? { t: 'Clear road', c: '#3E7A58' } : total > 0 ? { t: `-${total} Heat`, c: t.hot } : { t: 'Free', c: '#3E7A58' }
  return (
    <Note hook="pace" style={compact ? { padding: '4px 12px 4px 8px', gap: 8 } : undefined}>
      <Plaque n={n.corner.limit} size={compact ? 30 : 38} hot />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ ...eyebrowOf(t, 8.5), color: t.tag, ...(compact ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : null) }}>Next corner · lap {n.lap}/{n.laps}{compact ? ` · ${n.corner.away} ahead` : ''}</div>
        <div style={{ ...ell, fontFamily: FD, fontWeight: 800, fontSize: 14, lineHeight: 1.1, textTransform: 'uppercase' }}>{n.corner.name}</div>
        {!compact && <div style={{ fontSize: 11, fontWeight: 700, color: t.inkSoft }}>{n.corner.away} spaces ahead{n.crossed.length > 1 ? ` · ${n.crossed.length} corners at this speed` : ''}</div>}
      </div>
      <div style={{ textAlign: 'right', flex: 'none' }}>
        <div style={{ fontFamily: FN, fontWeight: 800, fontSize: 19, lineHeight: 1, color: cost.c }}>{cost.t}</div>
        <div style={{ fontSize: 10.5, fontWeight: 800, color: t.inkSoft, marginTop: 2 }}>{speed > 0 ? `at speed ${speed}` : 'pick cards'}</div>
      </div>
    </Note>
  )
}

/** The lacquered sheet: a brass edge, then a column of content, at one fixed height. */
export function SheetShell({ h, pad, children, pop, max }: { max?: string; h: number; pad: number; children: ReactNode; pop?: boolean }) {
  const t = useT()
  const r = '26px 26px 0 0'
  return (
    <div className="au-sheet" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, ...(max ? { maxHeight: max } : {}) }}>
      <div style={{ ...lacquerOf(t), borderRadius: r, position: 'absolute', inset: 0, overflow: 'hidden', boxShadow: '0 -10px 28px rgba(3,16,30,.55), inset 0 2px 0 rgba(255,255,255,.3), 0 -2px 0 rgba(232,190,100,.75)' }}>
        <Brassline inset={4} radius={22} />
      </div>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: `${pop ? 0 : SHEET_TOP}px ${pad}px 0`, borderRadius: r, overflow: pop ? 'visible' : 'hidden' }}>{children}</div>
    </div>
  )
}

/** The room above a sheet's content (it used to hold the grabber). */
export const SHEET_TOP = 12
export const LIP = 24

/** The hand as cards lifting out of a box: they rise above the sheet's top edge and the box's front lip hides their feet. */
function PopTrayBase({ hand, cw, pop, vis, inner, pad, selected, setPick, dimHeat }: {
  hand: Parameters<typeof Hand>[0]['hand']; cw: number; pop: number; vis: number; inner: number; pad: number; selected: number[]; setPick: (i: number) => void; dimHeat: boolean
}) {
  const t = useT()
  const slot = vis + LIP - pop
  const side = Math.max(4, pad - 4)
  return (
    <div style={{ position: 'relative', flex: 'none', height: slot, margin: `0 ${-pad}px`, clipPath: 'inset(-400px 0 0 0)' }}>
      <div style={{ position: 'absolute', left: side, right: side, top: 8, bottom: 0, background: t.tray, borderRadius: '16px 16px 0 0', boxShadow: `inset 0 5px 12px rgba(0,0,0,.7), 0 0 0 1.5px ${t.trayEdge}` }} />
      <div style={{ position: 'absolute', left: pad + 8, width: inner - 16, top: 2 - pop }}>
        <Hand hand={hand} w={inner - 16} maxH={cw * 1.42} selected={selected} setPick={setPick} dimHeat={dimHeat} overlap={0.12} />
      </div>
      <div style={{ position: 'absolute', left: side, right: side, bottom: 0, height: LIP, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: `linear-gradient(${t.lacqLit}, ${t.lacq} 90%)`, borderRadius: '12px 12px 0 0', boxShadow: '0 -8px 12px rgba(0,0,0,.5), 0 -1.5px 0 rgba(232,190,100,.8), inset 0 1.5px 0 rgba(255,255,255,.35)' }}>
        <span style={{ width: 52, height: 6, borderRadius: 6, background: 'linear-gradient(#FBE6A2, #D4A94E 60%, #7A5A18)', boxShadow: '0 1px 2px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.7)' }} />
      </div>
    </div>
  )
}

/** The hand redraws only when the cards, the selection or the sizes change. */
export const PopTray = memo(PopTrayBase, (a, b) => a.hand === b.hand && a.cw === b.cw && a.pop === b.pop && a.vis === b.vis && a.inner === b.inner && a.pad === b.pad && a.dimHeat === b.dimHeat && a.selected.join() === b.selected.join())

export const RULES = [
  ['Gear', 'Your gear is how many cards you play: 1st gear 1 card up to 4th gear 4. Shift one gear free; two cost 1 Heat.'],
  ['Corners', 'Cross a corner faster than its limit and you pay 1 Heat for each point over. Too little Heat in your engine and you spin out.'],
  ['Heat', 'Hot gears (3rd, 4th) fill your hand with Heat cards. Low gears cool the engine down.'],
  ['Slipstream', 'End right behind another car and you may draft 2 extra spaces for free.'],
  ['Boost and adrenaline', 'Boost costs 1 Heat for extra speed. Cars at the back get +1 adrenaline.'],
]


/** The standings, one row per car (the Menu shows them). */
export function StandingsList({ state, me }: { state: HeatState; me: string }) {
  const t = useT()
  const mine = state.players[me]
  return (
    <>
      {standings(state).map((r) => {
        const p = state.players[r.id]
        const you = r.id === me
        const gap = p.dist - mine.dist
        return (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '3px 4px', borderRadius: 8, background: you ? 'rgba(251,230,162,.2)' : 'transparent', fontSize: 12.5, fontWeight: 800 }}>
            <span style={{ fontFamily: FN, width: 14, fontSize: 15, color: t.accentLit }}>{r.place}</span>
            <CarIcon color={colorOf(p.seatIndex)} size={17} />
            <span style={{ ...ell, flex: 1, minWidth: 0 }}>{p.name}{you ? ' (you)' : ''}</span>
            <span style={{ fontSize: 11, opacity: 0.85, display: 'flex', alignItems: 'center', gap: 2 }}><Flame size={10} still />{p.engine}</span>
            <span style={{ fontSize: 11, opacity: 0.85, width: 26, textAlign: 'right' }}>G{p.gear}</span>
            <span style={{ fontSize: 11, opacity: 0.85, width: 48, textAlign: 'right' }}>L{r.lap}·{r.space}</span>
            <span style={{ width: 28, textAlign: 'right', color: you ? BRASS_LIT : gap > 0 ? '#FF9A7A' : '#8FE0BE' }}>{you ? '-' : gap > 0 ? `+${gap}` : gap}</span>
          </div>
        )
      })}
    </>
  )
}

/** The latest moves, newest first (the Menu shows them). */
export function LogList({ state }: { state: HeatState }) {
  const rows = state.log.slice(-9).reverse()
  if (!rows.length) return <div style={{ fontSize: 12, opacity: 0.8, padding: 4 }}>Nobody has moved yet.</div>
  return (
    <>
      {rows.map((e) => {
        const p = state.players[e.pid]
        return <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, lineHeight: 1.55, fontWeight: 700 }}><CarIcon color={colorOf(p?.seatIndex ?? 0)} size={12} /><span style={ell}><b>{short(p?.name ?? '', 8)}</b> {logLine(state, e)}</span><span style={{ marginLeft: 'auto', opacity: 0.55, fontSize: 10.5 }}>R{e.r}</span></div>
      })}
    </>
  )
}

void THEMES
