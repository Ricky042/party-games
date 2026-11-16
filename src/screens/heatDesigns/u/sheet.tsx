// Design V's pieces: the stage (the track's world with safe areas measured), a full-bleed circuit that eases with the sheet,
// the standings row, the pace pill, and the lacquer bottom sheet with a brass grabber and three tabs of detail.
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { HeatState } from '../../../types/heat'
import { standings } from '../../../utils/heat/heatView'
import { Flame } from '../o/kit'
import { EASE, HANDLE, useSheet } from '../s/parts'
import { BRASS_LIT, CREAM, FD, FL, FN, chipOf, eyebrowOf, lacquerOf, short, useT, washiOf, THEMES } from './theme'
import { Brassline, CarIcon, Plaque, Root, colorOf, safeBottom, safeTop, useSize } from './kit'
import { Circuit } from './Circuit'
import { logLine } from './logic'
import { ell } from './parts'

export { EASE, HANDLE, useSheet }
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

/** The circuit: as large as the space above the sheet allows, eased to size as the sheet moves; its edges melt into the world. */
export function MapLayer({ state, me, activeId, nextCorner, w, top, h0, h, dragging }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; w: number; top: number; h0: number; h: number; dragging: boolean }) {
  const sc0 = Math.min(w / MAP_W, h0 / MAP_H)
  const W0 = Math.floor(MAP_W * sc0), H0 = Math.floor(MAP_H * sc0)
  const sc = Math.min(w / MAP_W, Math.max(60, h) / MAP_H)
  const k = sc / sc0
  const dy = (h - h0) / 2
  const mask = 'linear-gradient(to right, transparent, #000 14%, #000 86%, transparent), linear-gradient(to bottom, transparent, #000 6%, #000 94%, transparent)'
  return (
    <div style={{ position: 'absolute', left: Math.round((w - W0) / 2), top: Math.round(top + h0 / 2 - H0 / 2), width: W0, height: H0, transform: `translateY(${dy}px) scale(${k})`, transformOrigin: 'center', transition: dragging ? 'none' : `transform .36s ${EASE}, opacity .3s`, opacity: h < 150 ? 0 : 1,
      WebkitMaskImage: mask, WebkitMaskComposite: 'source-in', maskImage: mask, maskComposite: 'intersect', lineHeight: 0 }}>
      <Circuit state={state} w={W0} h={H0} meId={me} activeId={activeId} nextCorner={nextCorner} />
    </div>
  )
}

/** Everyone across the top: place, car, and how many spaces ahead (+) or behind (-) of you. */
export function StandingsRow({ state, me, activeId, pad, st }: { state: HeatState; me: string; activeId?: string; pad: number; st: number }) {
  const t = useT()
  const rows = standings(state)
  const mine = state.players[me]
  return (
    <div style={{ ...chipOf(t), position: 'absolute', left: pad, right: pad, top: st + 8, height: TOP_ROW, padding: '0 8px', gap: 2, justifyContent: 'space-between' }}>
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
  )
}

/** A chip anchored just above the sheet. */
export function Floating({ sheetH, dragging, pad, hidden, children }: { sheetH: number; dragging: boolean; pad: number; hidden?: boolean; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: pad, right: pad, bottom: sheetH + 10, transition: dragging ? 'none' : `bottom .36s ${EASE}, opacity .25s`, opacity: hidden ? 0 : 1, pointerEvents: hidden ? 'none' : 'auto' }}>{children}</div>
  )
}

/** A washi note card that floats over the map (pace notes, who is moving). */
export function Note({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const t = useT()
  return <div style={{ ...washiOf(t), borderRadius: 18, padding: '6px 12px 6px 8px', display: 'flex', alignItems: 'center', gap: 9, boxShadow: '0 8px 18px rgba(3,16,30,.5), 0 2px 0 rgba(40,60,70,.4), inset 0 1.5px 0 #fff', ...style }}>{children}</div>
}

export function PacePill({ n, speed }: { n: NonNullable<ReturnType<typeof import('../../../utils/heat/heatView').paceNotes>>; speed: number }) {
  const t = useT()
  const total = n.crossed.reduce((a, c) => a + c.heat, 0)
  const cost = n.spin ? { t: 'Spin out!', c: t.hot } : n.crossed.length === 0 ? { t: 'Clear road', c: '#3E7A58' } : total > 0 ? { t: `-${total} Heat`, c: t.hot } : { t: 'Free', c: '#3E7A58' }
  return (
    <Note>
      <Plaque n={n.corner.limit} size={38} hot />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ ...eyebrowOf(t, 8.5), color: t.tag }}>Next corner · lap {n.lap}/{n.laps}</div>
        <div style={{ ...ell, fontFamily: FD, fontWeight: 800, fontSize: 14, lineHeight: 1.1, textTransform: 'uppercase' }}>{n.corner.name}</div>
        <div style={{ fontSize: 11, fontWeight: 700, color: t.inkSoft }}>{n.corner.away} spaces ahead{n.crossed.length > 1 ? ` · ${n.crossed.length} corners at this speed` : ''}</div>
      </div>
      <div style={{ textAlign: 'right', flex: 'none' }}>
        <div style={{ fontFamily: FN, fontWeight: 800, fontSize: 19, lineHeight: 1, color: cost.c }}>{cost.t}</div>
        <div style={{ fontSize: 10.5, fontWeight: 800, color: t.inkSoft, marginTop: 2 }}>{speed > 0 ? `at speed ${speed}` : 'pick cards'}</div>
      </div>
    </Note>
  )
}

/** The lacquered sheet: a brass grabber, then a column of content. */
export function SheetShell({ h, dragging, handlers, pad, children }: { h: number; dragging: boolean; handlers: ReturnType<typeof useSheet>['handlers']; pad: number; children: ReactNode }) {
  const t = useT()
  return (
    <div className="au-sheet" style={{ ...lacquerOf(t), borderRadius: '26px 26px 0 0', position: 'absolute', left: 0, right: 0, bottom: 0, height: h, overflow: 'hidden', transition: dragging ? 'none' : `height .36s ${EASE}`, boxShadow: '0 -10px 28px rgba(3,16,30,.55), inset 0 2px 0 rgba(255,255,255,.3), 0 -2px 0 rgba(232,190,100,.75)', display: 'flex', flexDirection: 'column' }}>
      <Brassline inset={4} radius={22} />
      <div {...handlers} role="button" aria-label="Drag the sheet" style={{ height: HANDLE, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'grab', touchAction: 'none', position: 'relative' }}>
        <span style={{ width: 52, height: 6, borderRadius: 6, background: 'linear-gradient(#FBE6A2, #D4A94E 60%, #7A5A18)', boxShadow: '0 1px 2px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.7)' }} />
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `0 ${pad}px`, position: 'relative' }}>{children}</div>
    </div>
  )
}

const RULES = [
  ['Gear', 'Your gear is how many cards you play: 1st gear 1 card up to 4th gear 4. Shift one gear free; two cost 1 Heat.'],
  ['Corners', 'Cross a corner faster than its limit and you pay 1 Heat for each point over. Too little Heat in your engine and you spin out.'],
  ['Heat', 'Hot gears (3rd, 4th) fill your hand with Heat cards. Low gears cool the engine down.'],
  ['Slipstream', 'End right behind another car and you may draft 2 extra spaces for free.'],
  ['Boost and adrenaline', 'Boost costs 1 Heat for extra speed. Cars at the back get +1 adrenaline.'],
]

/** The sheet's detail pages (full height): standings, the log, the rules. */
export function Pages({ state, me, first, sb }: { state: HeatState; me: string; first: 'standings' | 'log' | 'rules'; sb: number }) {
  const t = useT()
  const [tab, setTab] = useState(first)
  const mine = state.players[me]
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: sb + 6 }}>
      <div style={{ display: 'flex', gap: 5, flex: 'none' }}>
        {(['standings', 'log', 'rules'] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} style={{ ...eyebrowOf(t, 10), flex: 1, cursor: 'pointer', border: 0, padding: '6px 0', borderRadius: 99, color: tab === k ? t.lacq : t.eyebrow, background: tab === k ? `linear-gradient(${BRASS_LIT}, #D4A94E)` : 'rgba(255,255,255,.07)', boxShadow: tab === k ? '0 0 10px rgba(255,190,90,.6)' : 'inset 0 0 0 1px rgba(232,190,100,.3)' }}>{k === 'standings' ? 'Standings' : k === 'log' ? 'Log' : 'Rules'}</button>
        ))}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: 'rgba(0,0,0,.28)', borderRadius: 14, padding: '6px 9px', boxShadow: 'inset 0 2px 6px rgba(0,0,0,.4)' }}>
        {tab === 'standings' && standings(state).map((r) => {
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
        {tab === 'log' && (() => {
          const rows = state.log.slice(-9).reverse()
          if (!rows.length) return <div style={{ fontSize: 12, opacity: 0.8, padding: 4 }}>Nobody has moved yet.</div>
          return rows.map((e) => {
            const p = state.players[e.pid]
            return <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, lineHeight: 1.55, fontWeight: 700 }}><CarIcon color={colorOf(p?.seatIndex ?? 0)} size={12} /><span style={ell}><b>{short(p?.name ?? '', 8)}</b> {logLine(state, e)}</span><span style={{ marginLeft: 'auto', opacity: 0.55, fontSize: 10.5 }}>R{e.r}</span></div>
          })
        })()}
        {tab === 'rules' && RULES.map(([h, x]) => <div key={h} style={{ fontSize: 12, lineHeight: 1.35, fontWeight: 600, padding: '3px 0' }}><b style={{ color: BRASS_LIT }}>{h}.</b> {x}</div>)}
      </div>
    </div>
  )
}

void THEMES
