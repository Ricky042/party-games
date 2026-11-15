// Tend "Valley Road" (decision 377, docs/design/tend-valley-road/SPEC.md section 3): the play stage. Five bands that
// never move, top to bottom: the panorama (title pill, coins and energy, the menu), the stop's board, a status line,
// the hand row (the task card, the neighbor cards, the goods), the road (six stops) and the bar. One `stop` replaces
// the ledger shell's tabs and overlays: Farm is the farm grid and tools, Shop the ledger, Depot the manifest and the
// Orders, Woods and Mines the scratch cards, Pond the fishing card. Tasks, neighbor cards, a good's menu, the good
// picker and the Geode card are sheets over the stage. The boards keep the farm-ledger look for now (step 3); state
// and handlers are usePlay's, shared with FarmSheet.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { TendPlayProps } from '../Play'
import { usePlay } from '../usePlay'
import { CargoView } from '../CargoView'
import { Dig } from '../Dig'
import { Fish } from '../Fish'
import { goodName } from '../Goods'
import { Btn, OrdersList, TASK_NAME } from '../SheetParts'
import { HomesteadBoard } from './boards/HomesteadBoard'
import { CommissaryBoard, SHOP_BG } from './boards/CommissaryBoard'
import { TendSheet } from './sheets/TendSheet'
import { EditToggle, GoodBody, NeighborsBody, PickerBody, TASK_COLOR, TASK_ICON, TasksBody } from './sheets/Sheets'
import { GoodIcon } from './icons/GoodIcon'
import { TEND, TEND_FONT, SAFE_BOTTOM, SAFE_TOP } from '../theme'
import { TEND_ITEM_BY_ID } from '../../../data/tend/items'
import { endTask, topDone } from '../../../utils/tend/tendTask'
import { energyUsesLeft, fishingRod } from '../../../utils/tend/tendSheet'
import { fishUnlocked } from '../../../utils/tend/tendFishing'
import { nextScoring, seasonFor, STOPS, stopBadges, stopForWork, stopIndex, type StopId } from '../../../utils/tend/tendValley'
import type { TendTask } from '../../../types/tendData'
import { useFrame } from '../../lotr/frame'
import { Panorama } from './scene/Panorama'
import { EASE, MS, reduced } from './motion'
import { FAMILY, SKY, TINT, VR, type Family } from './palette'

/** The lab's deep links: open at a stop, or with a sheet up. */
export interface ValleyStart { stop?: StopId; sheet?: 'tasks' | 'menu' | 'neighbors' | 'picker' }

const UI = TEND_FONT.ui
const RED = FAMILY.social

const CSS = `
@keyframes tv-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes tv-fade{from{opacity:0}to{opacity:1}}
@keyframes tv-up{from{transform:translateY(100%)}to{transform:none}}
.tv-stage .tv-rise{animation:tv-rise ${MS.boardRise}ms ${EASE.settle} both}
.tv-stage .tv-veil{animation:tv-fade 240ms ${EASE.settle} both}
.tv-stage .tv-sheet{animation:tv-up 420ms ${EASE.settle} both}
.tv-stage .tv-rover{transition:transform ${MS.travel}ms ${EASE.slide}}
@media (prefers-reduced-motion: reduce){
  .tv-stage .tv-rise,.tv-stage .tv-sheet{animation:tv-fade 120ms linear both}
  .tv-stage .tv-veil{animation-duration:120ms}
  .tv-stage .tv-rover{transition:none}
}
`

/** Zone sizes in px: the short phone's bands are a little tighter so the board keeps room. */
function zones(c: boolean) {
  return { hand: c ? 54 : 60, road: c ? 58 : 68, bar: 46, status: c ? 20 : 22 }
}

export function ValleyStage(p: TendPlayProps & { start?: ValleyStart }) {
  const fr = useFrame()
  const z = zones(fr.c)
  const disabled = p.done
  const neighbors = p.final ? undefined : p.neighbors
  const [stop, setStop] = useState<StopId>(() => p.start?.stop ?? stopForWork(p.work))
  const [depotPage, setDepotPage] = useState<'manifest' | 'orders'>('manifest')
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmLose, setConfirmLose] = useState(false)
  const boardRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const [moved, setMoved] = useState(false)
  // the board's height, to size the scratch and water grids so they fit without scrolling
  const zoneRef = useRef<HTMLDivElement>(null)
  const [boardH, setBoardH] = useState(400)
  useEffect(() => {
    const el = zoneRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setBoardH(el.clientHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  function travel(to: StopId) {
    if (to === stop) return
    // the old board fades out over the new one (a copy of its pixels, 120 ms); the new one rises in
    const from = boardRef.current, ghost = ghostRef.current
    if (from && ghost && !reduced()) {
      const copy = from.cloneNode(true) as HTMLElement
      copy.removeAttribute('id')
      ghost.replaceChildren(copy)
      const a = copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'linear', fill: 'forwards' })
      a.onfinish = () => { if (ghost.firstChild === copy) ghost.replaceChildren() }
    }
    setMoved(true)
    setStop(to)
    play.setMode({ k: 'none' })
    play.setPicked([])
    play.setNote(null)
  }

  const play = usePlay({ sheet: p.sheet, tray: p.tray, work: p.work, cards: p.cards, free: p.free, onPlay: p.onPlay, disabled, picks: p.picks, neighbors }, {
    onStart: (next) => { if (next.work) travel(stopForWork(next.work)) },
  })
  const { sheet, tray, work } = { sheet: p.sheet, tray: p.tray, work: p.work }
  const { note, edit, setEdit, place, setPlace, setPicker, say, placeInCargo, hint, history, undo, tapEnergy, send, cur,
    showTasks, setShowTasks, showNeighbors, setShowNeighbors, picker, menu, setMenu, showFish, setShowFish, geodes, fishTarget, fishCatch, geodeOpen, tapDig } = play

  // the lab's deep links: a sheet open at the start
  useEffect(() => {
    if (p.start?.sheet === 'tasks') setShowTasks(true)
    if (p.start?.sheet === 'menu' && tray.length) setMenu(Math.max(0, tray.findIndex((g) => g !== 'coin' && g !== 'wood')))
    if (p.start?.sheet === 'neighbors') setShowNeighbors(true)
    if (p.start?.sheet === 'picker') { setEdit(true); setPicker(true) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const badges = stopBadges({ sheet, tray, work })
  const at = STOPS[stopIndex(stop)]
  const coins = tray.filter((g) => g === 'coin').length
  const energy = energyUsesLeft(sheet)
  const pano = p.final ? 'Last neighbors' : `Round ${p.round} · ${nextScoring(p.round)}`


  // ---------------------------------------------------------------- the boards
  const banner = (task: TendTask, place: string) => (work?.task === task ? null : (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: VR.cream, color: VR.ink, borderRadius: 11, border: `1.5px solid ${VR.ink}`, padding: '4px 4px 4px 10px', flex: 'none' }}>
      <span style={{ flex: 1, fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>No {TASK_NAME[task]} task is running. Start one from your Tasks to {place}.</span>
      <Btn onClick={() => setShowTasks(true)} style={{ background: VR.ink, color: VR.cream, border: 0 }}>Open Tasks</Btn>
    </div>
  ))

  let board: ReactNode
  switch (stop) {
    case 'farm':
      board = <HomesteadBoard play={play} sheet={sheet} disabled={disabled} />
      break
    case 'shop':
      board = <CommissaryBoard play={play} sheet={sheet} tray={tray} disabled={disabled} onDepot={() => { setDepotPage('orders'); travel('depot') }} />
      break
    case 'depot':
      board = (
        <>
          <div role="tablist" style={{ display: 'flex', background: TEND.fieldRaised, borderRadius: 10, border: `1.5px solid ${TEND.fieldEdge}`, padding: 2, flex: 'none' }}>
            {(['manifest', 'orders'] as const).map((v) => (
              <button key={v} role="tab" aria-selected={depotPage === v} type="button" onClick={() => setDepotPage(v)} style={{
                appearance: 'none', flex: 1, minHeight: 44, borderRadius: 8, border: 0, cursor: 'pointer', fontFamily: UI, fontWeight: 800, fontSize: 14,
                background: depotPage === v ? TEND.paper : 'transparent', color: depotPage === v ? TEND.ink : TEND.paperTextSoft,
              }}>{v === 'manifest' ? 'Manifest' : 'Orders'}</button>
            ))}
          </div>
          {depotPage === 'manifest'
            ? <CargoView sheet={sheet} place={place} disabled={disabled} onPlace={placeInCargo} onCancel={() => setPlace(null)} onPick={() => (edit ? setPicker(true) : say('Place goods from your hand (tap a good, Place in cargo). Edit lets you place any good.', true))} say={say} />
            : <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 4 }}><OrdersList play={play} sheet={sheet} /></div>}
        </>
      )
      break
    case 'woods':
    case 'mines': {
      const task: TendTask = stop === 'woods' ? 'chop' : 'mine'
      board = (
        <>
          {banner(task, 'dig')}
          <Dig inline note={null} sheet={sheet} area={stop} work={work} disabled={disabled || work?.task !== task} onReveal={tapDig} onClose={() => travel('farm')}
            gridMax={Math.max(200, Math.min(fr.W - 36, boardH - (work?.task === task ? 96 : 156)))} />
        </>
      )
      break
    }
    case 'pond':
      board = (
        <>
          {banner('fish', 'fish')}
          <Fish inline key="pond" mode="fish" work={work?.task === 'fish' ? work : null} rod={fishingRod(sheet)} places={fishUnlocked(cur)} geodes={geodes} note={null}
            disabled={disabled || work?.task !== 'fish'} onTarget={fishTarget} onCatch={fishCatch} onGeode={geodeOpen} onClose={() => travel('farm')}
            gridMax={Math.max(170, Math.min(340, fr.W - 36, boardH - (work?.task !== 'fish' ? 300 : work.fish ? 64 : 240)))} />
        </>
      )
      break
  }

  const statusText = note ? note.text
    : stop === 'farm' ? (play.mode.k === 'none' && !disabled ? 'Pick a tool below. Goods pay for boxes at the Shop.' : hint)
      : stop === 'shop' ? 'Dashed boxes can be paid from your hand: tap the line.'
        : stop === 'depot' ? (depotPage === 'orders' ? 'Projects and badges: tap a box to pay it.' : place ? 'Tap a box where it should go. Dotted boxes fit.' : 'Fill rows for free tasks and stalls for points.')
          : stop === 'pond' ? (work?.task === 'fish' ? 'Set the dice or Roll for me, then tap a square.' : 'Look around: fishing needs a Fish task.')
            : work?.task === (stop === 'woods' ? 'chop' : 'mine') ? 'Dig a square in the top row or next to an open one.' : `Look around: digging needs a ${stop === 'woods' ? 'Chop' : 'Mine'} task.`

  // ---------------------------------------------------------------- the hand row
  const grouped: Array<{ id: string; n: number; first: number }> = []
  tray.forEach((g, i) => { const e = grouped.find((x) => x.id === g); if (e) e.n++; else grouped.push({ id: g, n: 1, first: i }) })
  const toDo = p.picks.filter((_id, i) => !topDone(p.cards, i)).length + p.free.length
  const tc = work ? TASK_COLOR[work.task as TendTask] ?? TASK_COLOR.tend : null

  // ---------------------------------------------------------------- the bar
  const last = p.round >= 12
  const barBtn = (bg: string, fg: string, off = false): CSSProperties => ({
    appearance: 'none', height: z.bar, borderRadius: 13, border: `1.5px solid ${VR.ink}`, background: bg, color: fg, fontFamily: UI, fontWeight: 800, fontSize: 16,
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: off ? 'default' : 'pointer', opacity: off ? 0.45 : 1,
    boxShadow: off ? 'none' : `0 3px 0 ${VR.ink}`, padding: '0 10px', whiteSpace: 'nowrap', minWidth: 0,
  })
  const energyOff = disabled || !work || work.energy >= 1 || energy === 0
  let main: ReactNode
  if (work) {
    main = (
      <>
        <button type="button" disabled={energyOff} onClick={tapEnergy} style={{ ...barBtn(VR.gold, VR.ink, energyOff), width: fr.c ? 112 : 128, flex: 'none' }}>⚡ Energy +1</button>
        <button type="button" disabled={disabled} onClick={() => { const e = endTask(cur); if (e) send(e, 'Task finished.') }} style={{ ...barBtn(FAMILY.farm, VR.ink, disabled), flex: 1 }}>
          Done with {TASK_NAME[work.task as TendTask] ?? work.task}
        </button>
      </>
    )
  } else if (!p.done) {
    main = (
      <button type="button" onClick={() => { if (tray.length && !confirmLose) setConfirmLose(true); else { setConfirmLose(false); p.onFinish() } }} style={{ ...barBtn(confirmLose ? RED : VR.ink, VR.cream), flex: 1 }}>
        {confirmLose ? `Lose ${tray.length} good${tray.length === 1 ? '' : 's'}? Tap again` : 'Finish round'}
      </button>
    )
  } else if (p.amHost && p.allDone) {
    main = <button type="button" onClick={p.onNext} style={{ ...barBtn(VR.gold, VR.ink), flex: 1 }}>{last || p.final ? 'Score the game' : 'Next round'}</button>
  } else {
    main = <button type="button" disabled style={{ ...barBtn(VR.cream, VR.ink, true), flex: 1 }}>Done {p.doneCount}/{p.seatCount}</button>
  }

  // ---------------------------------------------------------------- the sheets
  const sheetUp = picker ? 'picker' : showFish === 'geode' ? 'geode' : menu !== null && play.menuGood ? 'menu' : showNeighbors && neighbors ? 'neighbors' : showTasks ? 'tasks' : null
  const closeSheets = () => { setPicker(false); setShowFish(null); setMenu(null); setShowNeighbors(false); setShowTasks(false) }
  const tall = Math.round((fr.H - fr.st) * 0.86)
  // the back pill while a sheet is lowered to look around: just over the hand row, clear of the road and the bar
  const peekBottom = `calc(${z.hand + z.road + z.bar + 12 + 6}px + ${SAFE_BOTTOM})`

  return (
    <div className="tv-stage" style={{
      position: 'fixed', top: 'var(--pg-solo-top, 0px)', left: 0, right: 0, height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))',
      background: VR.sand, color: VR.ink, fontFamily: UI, overflow: 'hidden', display: 'flex', flexDirection: 'column',
    }}>
      <style>{CSS}</style>

      {/* the panorama */}
      <div style={{ position: 'relative', flex: 'none', paddingTop: SAFE_TOP, background: SKY[seasonFor(p.round)][0] }}>
        <Panorama stop={stop} round={Math.min(p.round, 12)} />
        <div style={{ position: 'absolute', left: fr.c ? 8 : 10, right: fr.c ? 8 : 10, bottom: fr.c ? 6 : 10, display: 'flex', alignItems: 'center', gap: fr.c ? 6 : 8 }}>
          <div style={{ minWidth: 0, flex: '0 1 auto', padding: fr.c ? '6px 10px' : '6px 11px', borderRadius: 11, background: VR.ink, color: VR.cream, lineHeight: 1.12 }}>
            {!fr.c && <div style={{ fontWeight: 800, fontSize: 16 }}>{at.title}</div>}
            <div style={{ fontSize: fr.c ? 13 : 12, fontWeight: fr.c ? 700 : 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {fr.c ? <><b style={{ fontWeight: 800 }}>{at.label}</b> · {pano}</> : <>{at.label} · {pano}</>}
            </div>
          </div>
          <span style={{ flex: '1 0 0' }} />
          <div data-coin-chip aria-label={`${coins} coins in hand, ${energy} energy uses`} style={{ flex: 'none', height: fr.c ? 36 : 40, padding: fr.c ? '0 7px' : '0 10px', borderRadius: 11, background: VR.cream, boxShadow: '0 3px 0 rgba(35,32,47,.35)', display: 'flex', alignItems: 'center', gap: fr.c ? 3 : 5, fontWeight: 800, fontSize: fr.c ? 15 : 18, fontVariantNumeric: 'tabular-nums' }}>
            <GoodIcon id="coin" size={fr.c ? 18 : 22} label="" />{coins}<i style={{ width: 1.5, height: 18, background: 'rgba(35,32,47,.25)', margin: fr.c ? '0 2px' : '0 3px' }} /><GoodIcon id="bolt" size={fr.c ? 16 : 19} label="" />{energy}
          </div>
          <button type="button" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} style={{
            appearance: 'none', flex: 'none', width: 44, height: 44, borderRadius: 11, background: VR.cream, border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${VR.ink}`,
            display: 'grid', placeItems: 'center', cursor: 'pointer', color: VR.ink,
          }}>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>
      {menuOpen && (
        <>
          <div onClick={() => setMenuOpen(false)} style={{ position: 'absolute', inset: 0, zIndex: 20 }} />
          <div style={{ position: 'absolute', right: 10, top: `calc(${SAFE_TOP} + ${fr.c ? 56 : 60}px)`, zIndex: 21, background: VR.cream, border: `1.5px solid ${VR.ink}`, borderRadius: 13, boxShadow: `0 3px 0 ${VR.ink}`, padding: 8, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 160 }}>
            <button type="button" onClick={() => { setMenuOpen(false); p.onExit() }} style={{ ...barBtn(VR.ink, VR.cream), height: 44, fontSize: 15 }}>{p.exitLabel}</button>
            {p.extra}
          </div>
        </>
      )}

      {/* the edit band */}
      {edit && (
        <button type="button" onClick={() => setEdit(false)} style={{
          appearance: 'none', flex: 'none', height: 32, margin: '4px 8px 0', borderRadius: 9, border: `1.5px dashed ${VR.ink}`, cursor: 'pointer', fontFamily: UI, fontWeight: 800, fontSize: 12, color: VR.ink,
          background: `repeating-linear-gradient(135deg, ${VR.gold} 0 10px, ${VR.cream} 10px 20px)`,
        }}>EDIT ON · rule checks are off · Turn off</button>
      )}

      {/* the board */}
      <div ref={zoneRef} style={{ flex: 1, minHeight: 0, position: 'relative', margin: stop === 'farm' ? '6px 2px 0' : '6px 8px 0' }}>
        <div ref={boardRef} key={stop} className={moved ? 'tv-rise' : undefined} aria-label={at.title}
          style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap: 6, color: TEND.paperText, background: stop === 'farm' ? 'transparent' : stop === 'shop' ? SHOP_BG : TEND.field, borderRadius: 14, padding: stop === 'farm' || stop === 'shop' ? 0 : 6, overflow: stop === 'shop' ? 'hidden' : undefined, boxSizing: 'border-box' }}>
          {board}
        </div>
        <div ref={ghostRef} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
      </div>

      {/* what just happened */}
      <div role="status" aria-live="polite" style={{
        flex: 'none', minHeight: z.status, padding: '3px 12px 0', fontSize: 13, fontWeight: 700, lineHeight: 1.25,
        color: note?.bad ? '#A8322E' : note ? '#2E6B1F' : 'rgba(35,32,47,.72)',
        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
      }}>{statusText}</div>

      {/* the hand row */}
      <div aria-label="Your hand" style={{ flex: 'none', height: z.hand, display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px' }}>
        <button type="button" aria-label={work ? `${TASK_NAME[work.task as TendTask]} task, ${work.left} left. Open tasks` : 'Tasks'} onClick={() => setShowTasks(true)} style={{
          appearance: 'none', flex: 'none', width: 112, height: z.hand - 6, borderRadius: 11, border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${VR.ink}`, transform: 'rotate(-2deg)',
          background: tc ? tc.bg : VR.cream, color: tc ? tc.fg : VR.ink, padding: '5px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', textAlign: 'left', cursor: 'pointer', fontFamily: UI,
        }}>
          <b style={{ fontWeight: 800, fontSize: 15, lineHeight: 1, display: 'flex', alignItems: 'center', gap: 5 }}>
            {work && TASK_ICON[work.task as TendTask] && <GoodIcon id={TASK_ICON[work.task as TendTask]} size={17} label="" />}
            {work ? TASK_NAME[work.task as TendTask] ?? work.task : 'Tasks'}
          </b>
          <span style={{ fontWeight: 700, fontSize: 12, lineHeight: 1, display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
            {work
              ? (
                <>
                  {Array.from({ length: Math.min(work.left, 4) }, (_v, i) => <i key={i} aria-hidden style={{ width: 9, height: 9, borderRadius: '50%', border: `2px solid ${tc!.fg}`, boxSizing: 'border-box', flex: 'none' }} />)}
                  {work.left} left{work.energy ? ' · ⚡' : ''}
                </>
              )
              : p.final ? 'none this round' : `${toDo} to do`}
          </span>
        </button>
        {neighbors && (
          <button type="button" aria-label={`Neighbor cards, ${neighbors.hand.filter(Boolean).length} held`} onClick={() => setShowNeighbors(true)} style={{ appearance: 'none', flex: 'none', position: 'relative', width: 44, height: z.hand - 4, background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
            <i style={{ position: 'absolute', left: 4, top: 5, width: 28, height: z.hand - 18, borderRadius: 6, background: VR.cream, border: `1.5px solid ${VR.ink}`, transform: 'rotate(-8deg)', boxShadow: `0 2px 0 ${VR.ink}` }} />
            <i style={{ position: 'absolute', left: 11, top: 5, width: 28, height: z.hand - 18, borderRadius: 6, background: RED, border: `1.5px solid ${VR.ink}`, transform: 'rotate(7deg)', boxShadow: `0 2px 0 ${VR.ink}` }} />
            <b style={{ position: 'absolute', right: 0, bottom: 1, minWidth: 18, height: 18, borderRadius: 9, background: VR.ink, color: VR.cream, fontSize: 12, fontWeight: 800, lineHeight: '18px', textAlign: 'center' }}>{neighbors.hand.filter(Boolean).length}</b>
          </button>
        )}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', gap: 5, overflowX: 'auto', alignItems: 'center', height: '100%', padding: '0 2px' }}>
          {grouped.length === 0 && <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(35,32,47,.6)', paddingLeft: 4 }}>No goods in hand</span>}
          {grouped.map((g) => {
            const fam = (TEND_ITEM_BY_ID[g.id]?.family ?? (g.id === 'geode' ? 'mining' : null)) as Family | null
            const on = menu !== null && tray[menu] === g.id
            return (
              <button key={g.id} data-hand-good={g.id} type="button" aria-label={`${goodName(g.id)}${g.n > 1 ? ` ×${g.n}` : ''}: options`} onClick={() => setMenu(on ? null : g.first)} style={{
                appearance: 'none', flex: 'none', position: 'relative', width: 44, height: Math.min(50, z.hand - 8), borderRadius: 10, padding: 0, cursor: 'pointer', display: 'grid', placeItems: 'center',
                background: fam && TINT[fam] ? TINT[fam] : '#EFE2C8', border: `1.5px solid ${on ? VR.ink : 'transparent'}`, boxShadow: '0 3px 0 rgba(35,32,47,.28)',
              }}>
                <GoodIcon id={g.id} size={30} label="" />
                {g.n > 1 && <i style={{ position: 'absolute', right: -3, bottom: -3, minWidth: 18, height: 18, borderRadius: 9, background: VR.ink, color: VR.cream, fontStyle: 'normal', fontSize: 12, fontWeight: 800, lineHeight: '18px', textAlign: 'center' }}>{g.n}</i>}
              </button>
            )
          })}
        </div>
      </div>

      {/* the road */}
      <nav aria-label="The road" style={{ flex: 'none', position: 'relative', height: z.road, background: VR.road, display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)' }}>
        <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: z.road - (fr.c ? 38 : 40), borderTop: `2px dashed ${VR.roadDash}` }} />
        <div aria-hidden className="tv-rover" style={{ position: 'absolute', top: fr.c ? -6 : -2, left: 0, width: `${100 / 6}%`, display: 'grid', placeItems: 'center', transform: `translateX(${stopIndex(stop) * 100}%)`, zIndex: 2, pointerEvents: 'none' }}>
          <Rover size={fr.c ? 18 : 22} />
        </div>
        {STOPS.map((s) => {
          const b = badges[s.id]
          const here = s.id === stop
          return (
            <button key={s.id} type="button" aria-current={here ? 'location' : undefined} aria-label={`${s.label}${b.count ? `, ${b.count} to do` : ''}${b.task ? ', your task is here' : ''}`} onClick={() => travel(s.id)} style={{
              appearance: 'none', background: 'none', border: 0, padding: `0 0 ${fr.c ? 4 : 5}px`, minHeight: 44, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 2,
              fontFamily: UI, fontWeight: here ? 800 : 700, fontSize: 12, color: VR.ink, position: 'relative',
            }}>
              <span style={{ position: 'relative', width: fr.c ? 28 : 30, height: fr.c ? 28 : 30, borderRadius: '50%', background: s.color, border: `2px solid ${VR.ink}`, boxSizing: 'border-box', boxShadow: here ? `0 0 0 3px ${VR.cream},0 0 0 5px ${VR.ink}` : 'none' }}>
                {b.count > 0 && <em style={{ position: 'absolute', right: -11, bottom: -6, minWidth: 18, height: 18, padding: '0 4px', boxSizing: 'border-box', borderRadius: 9, background: RED, border: `2px solid ${VR.cream}`, color: VR.cream, fontStyle: 'normal', fontSize: 11, fontWeight: 800, lineHeight: '14px', textAlign: 'center' }}>{b.count > 9 ? '9+' : b.count}</em>}
                {b.task && <em aria-hidden style={{ position: 'absolute', left: -10, bottom: -6, width: 18, height: 18, borderRadius: 9, background: VR.gold, border: `2px solid ${VR.ink}`, boxSizing: 'border-box', fontStyle: 'normal', fontSize: 10, lineHeight: '14px', textAlign: 'center' }}>★</em>}
              </span>
              {s.label}
            </button>
          )
        })}
      </nav>

      {/* the bar */}
      <div style={{ flex: 'none', display: 'flex', gap: 8, padding: '6px 8px', paddingBottom: `calc(6px + ${SAFE_BOTTOM})` }}>
        <button type="button" disabled={disabled || !history.length} onClick={undo} style={{ ...barBtn(VR.cream, VR.ink, disabled || !history.length), width: fr.c ? 80 : 92, flex: 'none' }}>Undo</button>
        {main}
      </div>

      {/* the sheets */}
      {sheetUp && sheetUp !== 'geode' && (
        <TendSheet key={sheetUp} onClose={closeSheets} peekBottom={peekBottom}
          back={sheetUp === 'tasks' ? 'Tasks' : sheetUp === 'neighbors' ? 'cards' : sheetUp === 'picker' ? 'goods' : play.menuGood ? goodName(play.menuGood) : 'the good'}
          title={sheetUp === 'tasks' ? 'Tasks' : sheetUp === 'neighbors' ? 'Neighbor cards' : sheetUp === 'picker' ? 'Place a good' : play.menuGood
            ? <><GoodIcon id={play.menuGood} size={34} label="" /><span style={{ minWidth: 0 }}>{goodName(play.menuGood)}</span></> : ''}
          extra={sheetUp === 'tasks' ? <EditToggle on={edit} onChange={setEdit} /> : undefined}>
          {sheetUp === 'tasks' && <TasksBody play={play} sheet={sheet} work={work} cards={p.cards} free={p.free} picks={p.picks} disabled={disabled} />}
          {sheetUp === 'neighbors' && neighbors && <NeighborsBody play={play} sheet={sheet} neighbors={neighbors} disabled={disabled} />}
          {sheetUp === 'picker' && <PickerBody play={play} />}
          {sheetUp === 'menu' && <GoodBody play={play} sheet={sheet} disabled={disabled} toShop={() => { setMenu(null); travel('shop') }}
            go={(to) => { if (to === 'geode') setShowFish('geode'); else if (to === 'cargo') { setDepotPage('manifest'); travel('depot') } else travel('farm') }} />}
        </TendSheet>
      )}
      {sheetUp === 'geode' && (
        <>
          <div className="tv-veil" onClick={closeSheets} style={{ position: 'absolute', inset: 0, zIndex: 10, background: 'rgba(35,32,47,.62)' }} />
          <div className="tv-sheet" style={{
            position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 11, borderRadius: '22px 22px 0 0', background: TEND.field, color: TEND.paperText, overflow: 'hidden',
            height: tall, paddingTop: 14, boxSizing: 'border-box',
          }}>
            <span aria-hidden style={{ position: 'absolute', left: '50%', top: 5, width: 44, height: 5, marginLeft: -22, borderRadius: 3, background: TEND.fieldEdge }} />
            {/* the Geode card keeps the ledger look until the Pond step */}
            <div style={{ position: 'relative', height: '100%' }}>
              <Fish key={`g${geodes}`} mode="geode" work={work} rod={fishingRod(sheet)} places={fishUnlocked(cur)} geodes={geodes} note={note} disabled={disabled}
                onTarget={fishTarget} onCatch={fishCatch} onGeode={geodeOpen} onClose={() => setShowFish(null)} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** The rover: a little cart that marks where you are on the road. */
function Rover({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="3" y="8" width="18" height="8.5" rx="3" fill={VR.cream} stroke={VR.ink} strokeWidth="1.2" />
      <rect x="13" y="4.5" width="6.5" height="5.5" rx="2" fill={FAMILY.fish} />
      <rect x="3" y="12.5" width="18" height="2" fill={RED} />
      <circle cx="7.5" cy="18" r="3.2" fill={VR.ink} />
      <circle cx="17" cy="18" r="3.2" fill={VR.ink} />
    </svg>
  )
}
