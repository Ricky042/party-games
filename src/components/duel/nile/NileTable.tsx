// 7 Wonders Duel's main table in the Nile Sunset v2 look: the header (Age pill, whose move, room code, Menu), their plate
// on top, yours at the bottom, the sunset behind, and a bar of four tabs between: TABLE (the tree, the prompt, the front
// row), WAR (the road between the capitals), SCIENCE (the pillars and the progress tokens) and CITIES (both cities).
// The same `TableProps` as the old front-row table, so the game screen's lifted card, panels, moments, cinematics and
// sequences are unchanged: anything that plays forces the Table tab first (`mustShowTable`), and a pawn that moves shows
// the War tab for a moment, then returns. A city still opens as the camera glide (`camera`, `yourCity`, `theirCity`).
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { SceneRoot, useBox, useSkin } from '../Scene'
import { TableGeo, useInset } from '../Play'
import type { TableProps } from '../Play'
import { NileBackdrop, NileBar, NilePlate, TabBackdrop } from './TablePlates'
import { TableTab } from './TableTab'
import { WarTab } from './WarTab'
import { ScienceTab } from './ScienceTab'
import { CitiesTab } from './CitiesTab'
import { NILE_TABS, mustShowTable, moveLabel, planNileTable, tabToShow } from './plan'
import type { NileTab } from './plan'

const ICON: Record<NileTab, string> = {
  table: '<rect x="3" y="7" width="9" height="13" rx="1.8"/><rect x="9" y="4" width="9" height="13" rx="1.8" transform="rotate(14 13 10)"/>',
  war: '<path d="M5 19L18 6M15 5h4v4M19 19L6 6M9 5H5v4"/><path d="M3 21l3-3M21 21l-3-3"/>',
  science: '<circle cx="12" cy="12" r="1.8"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>',
  cities: '<path d="M3 20V11l5-3v12M9 20V5l6-2v17M16 20V10l5 2v8"/>',
}
const NAME: Record<NileTab, string> = { table: 'Table', war: 'War', science: 'Science', cities: 'Cities' }

/** The pawn's walk plays on the War tab from 520 ms of the sequence (the pawn and token start at 620 and 640 there), gone again by 1000, so the cards turning over from 1020 show. */
const WAR_IN = 520, WAR_OUT = 1000

function TabBar({ tab, onTab, style }: { tab: NileTab; onTab: (t: NileTab) => void; style?: CSSProperties }) {
  return (
    <div className="w7n" style={{ position: 'absolute', overflow: 'visible', inset: 'auto', ...style, left: 0, width: '100%' }}>
      <nav className="tabs" role="tablist" aria-label="Table, war, science, cities" style={{ height: '100%', padding: '4px 10px', alignItems: 'stretch' }}>
        {NILE_TABS.map(k => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} data-tab={k} className={`${k === tab ? 'on' : ''} pg-focus`} onClick={() => onTab(k)} style={{ minHeight: 44, touchAction: 'manipulation' }}>
            <svg viewBox="0 0 24 24" aria-hidden dangerouslySetInnerHTML={{ __html: ICON[k] }} />{NAME[k]}
          </button>
        ))}
      </nav>
    </div>
  )
}

export function NileTable(p: TableProps) {
  const skin = useSkin()
  const [ref, box] = useBox<HTMLDivElement>()
  const W = p.size?.w ?? (box.w || 375), H = p.size?.h ?? (box.h || 731)
  const inset = useInset(ref.current, H)
  const P = planNileTable(W, H, inset, p.age)
  const content = P.content!, tabsR = P.tabs!
  const [chosen, setChosen] = useState<NileTab>(p.initialTab ?? 'table')
  const force = mustShowTable({ lifted: p.lifted, treeOut: p.treeOut, playing: p.playing })
  const tab = tabToShow(chosen, force)
  useEffect(() => { if (force) setChosen('table') }, [force])
  // the pawn moved in a sequence: the War tab shows over the table while it walks
  const walking = !!p.pawnClass
  const [peek, setPeek] = useState(false)
  useEffect(() => {
    if (!walking) { setPeek(false); return }
    const a = window.setTimeout(() => setPeek(true), WAR_IN), b = window.setTimeout(() => setPeek(false), WAR_OUT)
    return () => { window.clearTimeout(a); window.clearTimeout(b) }
  }, [walking])

  const bgTab = peek ? 'war' : tab === 'table' ? null : tab
  const cam = p.camera ?? 'table'
  const shift = cam === 'you' ? -(P.yourStatus.y - (inset.top + P.bar.h + 4)) : 0
  const [leaving, setLeaving] = useState<'you' | 'them' | null>(null)
  useEffect(() => {
    if (cam !== 'table') { setLeaving(cam); return }
    const t = window.setTimeout(() => setLeaving(null), 560)
    return () => window.clearTimeout(t)
  }, [cam])
  const showYou = cam === 'you' || leaving === 'you', showThem = cam === 'them' || leaving === 'them'

  const layer: CSSProperties = { position: 'absolute', left: 0, width: W, top: content.y, height: content.h, overflow: 'visible' }
  const whole: CSSProperties = { position: 'absolute', inset: 0, overflow: 'visible' }
  const war = (
    <WarTab W={W} H={content.h} pawn={p.pawn} tokens={p.tokens} theirName={p.them.name} pawnClass={p.pawnClass} pawnFrom={p.pawnFrom} tokenClass={p.tokenClass} />
  )
  const themOpen = cam === 'them'
  const theirPanelTop = P.theirStatus.y + P.theirStatus.h + 4
  const yourPanelTop = P.yourStatus.y + P.yourStatus.h + 4
  return (
    <SceneRoot>
      <TableGeo.Provider value={P}>
        <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
          <div className="pg-7w-camera" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H, transform: shift ? `translateY(${shift}px)` : undefined }}>
            <div className={p.worldClass} style={{ position: 'absolute', inset: 0 }}>
              {p.prevAge && p.prevAge !== p.age && <NileBackdrop age={p.prevAge} />}
              <NileBackdrop age={p.age} className={p.backdropClass} />
              {bgTab && <TabBackdrop key={"bg-" + bgTab} tab={bgTab} />}
              <div style={{ position: 'absolute', left: P.theirStatus.x, top: P.theirStatus.y, width: P.theirStatus.w, height: P.theirStatus.h }}>
                <NilePlate city={p.them} side="them" onOpen={p.onCity ? () => p.onCity!('them') : undefined} turn={!p.yourTurn} className={p.themStatusClass} />
              </div>

              {/* the tab's content, between the plates */}
              {tab === 'table' && <div className="w7n" style={whole}><TableTab P={P} age={p.age} slots={p.slots} yourTurn={p.yourTurn} prompt={p.prompt} lifted={p.lifted} reveal={p.reveal} liftClosing={p.liftClosing} treeOut={p.treeOut}
                onTree={p.onTree} onSlot={p.onSlot} mapClass={p.mapClass} frontClass={p.frontClass} frontStyle={p.frontStyle} /></div>}
              {tab === 'war' && <div key="war" className="pg-7w-tabin w7n" style={layer}>{war}</div>}
              {tab === 'science' && <div key="sci" className="pg-7w-tabin w7n" style={layer}>
                <ScienceTab W={W} H={content.h} you={p.you} them={p.them} board={p.progress ?? []} onToken={p.onToken} />
              </div>}
              {tab === 'cities' && <div key="cit" className="pg-7w-tabin w7n" style={layer}>
                <CitiesTab W={W} H={content.h} you={p.you} them={p.them} onCity={p.onCity} onWonder={p.onWonder} />
              </div>}
              {walking && tab === 'table' && (
                <div aria-hidden className="w7n" style={{ ...layer, opacity: peek ? 1 : 0, transition: 'opacity 120ms linear', pointerEvents: 'none', zIndex: 12 }}>{war}</div>
              )}

              <div style={{ position: 'absolute', left: P.yourStatus.x, top: P.yourStatus.y, width: P.yourStatus.w, height: P.yourStatus.h }}>
                <NilePlate city={p.you} side="you" onOpen={p.onCity ? () => p.onCity!('you') : undefined} turn={p.yourTurn} className={p.youStatusClass} />
              </div>
              {/* the tab bar, over a shade that reaches the screen's foot (the home indicator) */}
              <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: tabsR.y, bottom: 0, background: 'linear-gradient(180deg, rgba(20,8,30,0), rgba(20,8,30,.86) 35%)', pointerEvents: 'none' }} />
              <TabBar tab={tab} onTab={setChosen} style={{ top: tabsR.y, height: tabsR.h, visibility: p.lifted !== undefined ? 'hidden' : undefined }} />

              {p.yourCity && showYou && <div style={{ position: 'absolute', left: 0, right: 0, top: yourPanelTop, height: H - inset.top - P.bar.h - P.yourStatus.h - 8, paddingBottom: inset.bottom, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', background: skin.plate, borderRadius: '22px 22px 0 0' }}>{p.yourCity}</div>}
              {p.theirCity && showThem && <div style={{ position: 'absolute', left: 0, right: 0, top: theirPanelTop, height: H - theirPanelTop, paddingBottom: inset.bottom, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', background: skin.plate, borderRadius: '22px 22px 0 0', transform: themOpen ? 'none' : `translateY(${H - theirPanelTop}px)`, transition: 'transform 520ms cubic-bezier(.2,.8,.2,1)' }}>{p.theirCity}</div>}
              {p.overlay && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H, pointerEvents: 'none', zIndex: 30 }}>{p.overlay}</div>}
            </div>
          </div>
          {/* your city slides the tab's content up under the header: a solid strip keeps it out of sight */}
          <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, height: inset.top + P.bar.h + 4, background: '#1c0f26', opacity: cam === 'you' ? 1 : 0, transition: 'opacity 200ms linear', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: inset.top, zIndex: 6 }}>
            <NileBar age={p.age} code={p.code} onMenu={p.onMenu} height={P.bar.h} label={moveLabel(p.yourTurn, p.moveLabel)}
              title={cam === 'you' ? 'Your city' : cam === 'them' ? `${p.them.name}’s city` : undefined} />
          </div>
          <div className="pg-7w-over" style={{ position: 'absolute', left: 0, right: 0, top: inset.top, bottom: inset.bottom, pointerEvents: 'none' }}>{p.children}</div>
          {p.full}
        </div>
      </TableGeo.Provider>
    </SceneRoot>
  )
}
