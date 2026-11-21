// 7 Wonders Duel's main table in the Nile Sunset v2 look: the header (Age pill, whose move, room code, Menu), their plate
// on top, yours at the bottom, the sunset behind, and a bar of four tabs between: TABLE (the tree, the prompt, the front
// row), WAR (the road between the capitals), SCIENCE (the pillars and the progress tokens) and CITIES (both cities).
// The same `TableProps` as the old front-row table, so the game screen's lifted card, panels, moments, cinematics and
// sequences are unchanged: anything that plays forces the Table tab first (`mustShowTable`), and a pawn that moves shows
// the War tab for a moment, then returns. A city still opens as the camera glide (`camera`, `yourCity`, `theirCity`).
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { SceneRoot, useBox } from '../Scene'
import { TableGeo, useInset } from '../Play'
import type { TableProps } from '../Play'
import { NileBackdrop, NileBar, NilePlate, TabBackdrop } from './TablePlates'
import { TableTab } from './TableTab'
import { WarTab } from './WarTab'
import { ScienceTab } from './ScienceTab'
import { CitiesTab } from './CitiesTab'
import { NileCardsTab } from './CardsTab'
import { SciShowCtx } from './TakeShow'
import type { SciShow } from './TakeShow'
import { NILE_TABS, mustShowTable, moveLabel, planNileTable } from './plan'
import type { NileTab } from './plan'

/** The four tabs of plan.ts and the Cards page after them (every card and token each city holds). */
type Tab = NileTab | 'cards'
const TABS: Tab[] = [...NILE_TABS, 'cards']
const ICON: Record<Tab, string> = {
  table: '<rect x="3" y="7" width="9" height="13" rx="1.8"/><rect x="9" y="4" width="9" height="13" rx="1.8" transform="rotate(14 13 10)"/>',
  war: '<path d="M5 19L18 6M15 5h4v4M19 19L6 6M9 5H5v4"/><path d="M3 21l3-3M21 21l-3-3"/>',
  science: '<circle cx="12" cy="12" r="1.8"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>',
  cities: '<path d="M3 20V11l5-3v12M9 20V5l6-2v17M16 20V10l5 2v8"/>',
  cards: '<rect x="4" y="6" width="10" height="14" rx="1.8"/><path d="M8 4h9a2 2 0 0 1 2 2v11"/><path d="M7 11h4M7 14.5h4"/>',
}
const NAME: Record<Tab, string> = { table: 'Table', war: 'War', science: 'Science', cities: 'Cities', cards: 'Cards' }

function TabBar({ tab, onTab, style }: { tab: Tab; onTab: (t: Tab) => void; style?: CSSProperties }) {
  return (
    <div className="w7n" style={{ position: 'absolute', overflow: 'visible', inset: 'auto', ...style, left: 0, width: '100%' }}>
      <nav className="tabs" role="tablist" aria-label="Table, war, science, cities, cards" style={{ height: '100%', padding: '4px 6px', gap: 2, alignItems: 'stretch' }}>
        {TABS.map(k => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} data-tab={k} data-sfx="tab" className={`${k === tab ? 'on' : ''} pg-focus`} onClick={() => onTab(k)} style={{ minHeight: 44, touchAction: 'manipulation', letterSpacing: '.05em', padding: 0, minWidth: 0 }}>
            <svg viewBox="0 0 24 24" aria-hidden dangerouslySetInnerHTML={{ __html: ICON[k] }} />{NAME[k]}
          </button>
        ))}
      </nav>
    </div>
  )
}

const SCI_FADE = 200

export function NileTable(p: TableProps) {
  const [ref, box] = useBox<HTMLDivElement>()
  const W = p.size?.w ?? (box.w || 375), H = p.size?.h ?? (box.h || 731)
  const inset = useInset(ref.current, H)
  const P = planNileTable(W, H, inset, p.age, p.treeRows)
  const content = P.content!, tabsR = P.tabs!
  const [chosen, setChosen] = useState<Tab>(p.initialTab ?? 'table')
  // a science take asks for the Science page over the table (TakeShow tells us when and which symbol)
  const [sciShow, setSciShow] = useState<SciShow | null>(null)
  const force = mustShowTable({ lifted: p.lifted, treeOut: p.treeOut, playing: p.playing })
  const tab: Tab = force ? 'table' : chosen
  useEffect(() => { if (force) setChosen('table') }, [force])
  // the pawn moves in a sequence: the screen says when the War tab shows over the table (`warPeek`), and the pawn walks inside it
  const peek = !!p.warPeek
  const bgTab = peek ? 'war' : tab === 'table' ? null : tab
  const sciOn = !!sciShow && tab === 'table'
  const sciAnim = sciShow ? `pg-7w-tabin ${SCI_FADE}ms linear ${sciShow.at}ms both, pg-7w-tabout 220ms linear ${Math.max(sciShow.at + SCI_FADE, sciShow.at + sciShow.ms - 220)}ms forwards` : undefined

  const layer: CSSProperties = { position: 'absolute', left: 0, width: W, top: content.y, height: content.h, overflow: 'visible' }
  const whole: CSSProperties = { position: 'absolute', inset: 0, overflow: 'visible' }
  const war = (
    <WarTab W={W} H={content.h} pawn={p.pawn} tokens={p.tokens} theirName={p.them.name} pawnClass={p.pawnClass} pawnFrom={p.pawnFrom} tokenClass={p.tokenClass} pawnDelay={p.pawnDelay} tokenDelay={p.tokenDelay} />
  )
  return (
    <SceneRoot>
      <TableGeo.Provider value={P}>
        <SciShowCtx.Provider value={setSciShow}>
        <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
          <div className="pg-7w-camera" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H }}>
            <div className={p.worldClass} style={{ position: 'absolute', inset: 0 }}>
              {p.prevAge && p.prevAge !== p.age && <NileBackdrop age={p.prevAge} />}
              <NileBackdrop age={p.age} className={p.backdropClass} />
              {bgTab && <TabBackdrop key={"bg-" + bgTab} tab={bgTab} />}
              {/* the tab's content, between the plates */}
              {tab === 'table' && <div className="w7n" style={whole}><TableTab P={P} age={p.age} slots={p.slots} yourTurn={p.yourTurn} prompt={p.prompt} lifted={p.lifted} reveal={p.reveal} liftClosing={p.liftClosing} treeOut={p.treeOut} hidden={p.hidden || peek} holdDown={p.holdDown}
                onTree={p.onTree} onSlot={p.onSlot} mapClass={p.mapClass} frontClass={p.frontClass} frontStyle={p.frontStyle} /></div>}
              {tab === 'war' && <div key="war" className="pg-7w-tabin w7n" style={layer}>{war}</div>}
              {tab === 'science' && <div key="sci" className="pg-7w-tabin w7n" style={layer}>
                <ScienceTab W={W} H={content.h} you={p.you} them={p.them} board={p.progress ?? []} onToken={p.onToken} />
              </div>}
              {tab === 'cards' && <div key="crd" className="pg-7w-tabin w7n" style={layer}>
                <NileCardsTab W={W} H={content.h} you={p.you} them={p.them} youCards={p.yourCards.map(c => c.id)} themCards={p.theirCards.map(c => c.id)} youTrade={p.youTrade} themTrade={p.themTrade} wonderCoins={p.wonderCoins} onRead={p.onReadCard} onReadToken={p.onToken} onReadWonder={p.onWonder} />
              </div>}
              {tab === 'cities' && <div key="cit" className="pg-7w-tabin w7n" style={layer}>
                <CitiesTab W={W} H={content.h} you={p.you} them={p.them} onCity={p.onCity} onWonder={p.onWonder} wonderCoins={p.wonderCoins} />
              </div>}
              {peek && tab === 'table' && (
                <div aria-hidden key="peek" className="pg-7w-tabin w7n" style={{ ...layer, pointerEvents: 'none', zIndex: 12, ...(p.warPeekMs ? { animation: `pg-7w-tabin 180ms linear both, pg-7w-tabout 220ms linear ${Math.max(180, p.warPeekMs - 220)}ms forwards` } : {}) }}>{war}</div>
              )}

              {sciOn && sciShow && (
                <div aria-hidden key={'sci' + sciShow.symbol} className="w7n" style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 11, animation: sciAnim }}>
                  <TabBackdrop tab="science" />
                  <div style={layer}>
                    <ScienceTab W={W} H={content.h} you={p.you} them={p.them} board={p.progress ?? []} peek={{ symbol: sciShow.symbol, mine: sciShow.mine, land: sciShow.land - sciShow.at }} />
                  </div>
                </div>
              )}
              {/* the plates sit over the tab's layer, so a tap on either reaches its city */}
              <div style={{ position: 'absolute', left: P.theirStatus.x, top: P.theirStatus.y, width: P.theirStatus.w, height: P.theirStatus.h, zIndex: sciOn ? 13 : undefined }}>
                <NilePlate city={p.them} side="them" onOpen={p.onCity ? () => p.onCity!('them') : undefined} turn={!p.yourTurn} className={p.themStatusClass} />
              </div>
              <div style={{ position: 'absolute', left: P.yourStatus.x, top: P.yourStatus.y, width: P.yourStatus.w, height: P.yourStatus.h, zIndex: sciOn ? 13 : undefined }}>
                <NilePlate city={p.you} side="you" onOpen={p.onCity ? () => p.onCity!('you') : undefined} turn={p.yourTurn} className={p.youStatusClass} />
              </div>
              {/* the tab bar, over a shade that reaches the screen's foot (the home indicator) */}
              <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: tabsR.y, bottom: 0, background: 'linear-gradient(180deg, rgba(20,8,30,0), rgba(20,8,30,.86) 35%)', pointerEvents: 'none', zIndex: sciOn ? 13 : undefined }} />
              <TabBar tab={tab} onTab={setChosen} style={{ top: tabsR.y, height: tabsR.h, visibility: p.lifted !== undefined ? 'hidden' : undefined, zIndex: sciOn ? 13 : undefined }} />

              {p.overlay && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H, pointerEvents: 'none', zIndex: 30 }}>{p.overlay}</div>}
            </div>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: inset.top, zIndex: 6 }}>
            <NileBar age={p.age} code={p.code} onMenu={p.onMenu} height={P.bar.h} label={moveLabel(p.yourTurn, p.moveLabel)} />
          </div>
          <div className="pg-7w-over" style={{ position: 'absolute', left: 0, right: 0, top: inset.top, bottom: inset.bottom, pointerEvents: 'none' }}>{p.children}</div>
          {p.full}
        </div>
        </SciShowCtx.Provider>
      </TableGeo.Provider>
    </SceneRoot>
  )
}
