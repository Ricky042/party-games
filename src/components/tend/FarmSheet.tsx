// Tend's farm sheet, "the farm ledger": the farm grid (tap to till, fence, plant, water, place animals) and the ledger
// of cost boxes, chop/mine/neighbor tracks and energy bars. Presentational: the sheet comes in and every change goes
// out through onSheet, built with the engine in src/utils/tend/. Goods gained (a harvest, a track box, a finished
// line) wait in a tray until they are spent, so "a gained good is spent at once" stays true.
import type { TendSheet, TendWork } from '../../types/tend'
import type { TendTask } from '../../types/tendData'
import { endTask, type TendPlay } from '../../utils/tend/tendTask'
import { CargoView } from './CargoView'
import { fishingRod, energyUsesLeft } from '../../utils/tend/tendSheet'
import { Dig } from './Dig'
import { Fish } from './Fish'
import { fishUnlocked } from '../../utils/tend/tendFishing'
import { GoodChip, goodName } from './Goods'
import { TEND, TEND_FONT } from './theme'
import { usePlay } from './usePlay'
import { Btn, FarmGrid, GoodMenu, LedgerList, NeighborsPanel, PickerPanel, TASK_NAME, TasksPanel, ToolBelt, label } from './SheetParts'

export type PlayChange = Partial<TendPlay>

/** Giving neighbor cards away: the cards beside the two tracks, and the move (it returns the goods the crossed boxes gave). */
export interface FarmNeighbors { hand: string[]; onGift: (side: 'left' | 'right') => string[] | null }

export interface FarmSheetProps {
  sheet: TendSheet
  /** Goods in hand, the task being performed, which card halves are claimed and the free tasks waiting (all saved with the player). */
  tray: string[]
  work: TendWork | null
  cards: string
  free: string[]
  /** Any change, sent together as one update. */
  onPlay: (change: PlayChange) => void
  /** Frozen: the round is finished, or this is a spectator. */
  disabled?: boolean
  /** The two task cards chosen this round (ids). */
  picks?: string[]
  neighbors?: FarmNeighbors
}


// ================================================================= the sheet

export function FarmSheet(props: FarmSheetProps) {
  const { sheet, tray, work, cards, free, disabled, picks = [], neighbors } = props
  const play = usePlay(props)
  const { showTasks, setShowTasks, setShowDig, edit, setEdit, showFish, setShowFish, showNeighbors, setShowNeighbors, view, setView, place, setPlace, picker, setPicker, note, mode, picked, history, menu, setMenu, say, send, undo, placeInCargo, tapEnergy, highlight, tapSquare, digArea, digOpen, geodes, fishOpen, fishTarget, fishCatch, geodeOpen, tapDig, hint, cur } = play

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8, padding: '0 10px 10px', position: 'relative' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div role="tablist" style={{ flex: 1, display: 'flex', background: TEND.fieldRaised, borderRadius: 10, border: `1.5px solid ${TEND.fieldEdge}`, padding: 2 }}>
          {(['field', 'ledger', 'cargo'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} type="button" onClick={() => { setView(v); setMenu(null) }} style={{
              appearance: 'none', flex: 1, minHeight: 44, borderRadius: 8, border: 0, cursor: 'pointer', fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14,
              background: view === v ? TEND.paper : 'transparent', color: view === v ? TEND.ink : TEND.paperTextSoft,
            }}>{v === 'field' ? 'Field' : v === 'ledger' ? 'Ledger' : 'Cargo'}</button>
          ))}
        </div>
        {neighbors && <Btn aria="Neighbor cards" on={showNeighbors} onClick={() => setShowNeighbors(!showNeighbors)}>Cards</Btn>}
        {<Btn aria="This round's tasks" on={showTasks} onClick={() => setShowTasks(!showTasks)}>Tasks{free.length > 0 ? ` +${free.length}` : ''}</Btn>}
        <Btn aria="Undo" disabled={disabled || !history.length} onClick={undo}>Undo</Btn>
      </div>

      {/* the content */}
      {view === 'field' ? (
        <div style={{ flex: 1, minHeight: 0, position: 'relative', borderRadius: 12, background: TEND.fieldRaised, border: `1.5px solid ${TEND.fieldEdge}` }}>
          <FarmGrid sheet={sheet} picked={picked} highlight={highlight} selectedDie={mode.k === 'move' ? mode.from : undefined} onTap={tapSquare} />
        </div>
      ) : view === 'cargo' ? (
        <CargoView sheet={sheet} place={place} disabled={disabled} onPlace={placeInCargo} onCancel={() => setPlace(null)} onPick={() => (edit ? setPicker(true) : say('Place goods from your hand (tap a good, Place in cargo). Edit lets you place any good.', true))} say={say} />
      ) : (
        <LedgerList play={play} sheet={sheet} disabled={disabled} />
      )}

      {/* the task being performed */}
      {work && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', background: TEND.fieldRaised, border: `1.5px solid ${TEND.mint}`, borderRadius: 10, padding: '4px 4px 4px 10px' }} aria-label="Task being performed">
          <span style={{ flex: 1, minWidth: 90, fontWeight: 800, fontSize: 13 }}>
            <span style={{ ...label, color: TEND.mint }}>{TASK_NAME[work.task as TendTask] ?? work.task}</span> · {work.left} action{work.left === 1 ? '' : 's'} left
          </span>
          {(work.task === 'chop' || work.task === 'mine') && <Btn onClick={() => setShowDig(true)}>{work.task === 'chop' ? 'Woods' : 'Mines'}</Btn>}
          {work.task === 'fish' && <Btn onClick={() => setShowFish('fish')}>Fishing</Btn>}
          <Btn disabled={disabled || work.energy >= 1 || energyUsesLeft(sheet) === 0} onClick={tapEnergy}>Energy +1</Btn>
          <Btn disabled={disabled} on onClick={() => { const e = endTask(cur); if (e) send(e, 'Task finished.') }}>Done</Btn>
        </div>
      )}

      {edit && <button type="button" onClick={() => setEdit(false)} style={{ appearance: 'none', minHeight: 44, border: `1.5px dashed ${TEND.warn}`, borderRadius: 10, background: 'transparent', color: TEND.warn, fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Edit mode on: corrections are not checked. Tap to turn off.</button>}

      {/* what just happened */}
      <div style={{ minHeight: 20, fontSize: 13, fontWeight: 700, color: note?.bad ? TEND.warn : note ? TEND.mint : TEND.paperTextSoft, lineHeight: 1.25 }} role="status" aria-live="polite">
        {note ? note.text : view === 'field' ? hint : view === 'cargo' ? (place ? 'Tap a box where it should go. Dotted boxes fit.' : 'Fill rows for free tasks and stalls for points.') : 'Tap a box to cross it out. Goods you gain wait below.'}
      </div>

      {/* goods waiting to be spent */}
      {tray.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', paddingBottom: 2 }} aria-label="Goods in hand">
          <span style={{ ...label, color: TEND.paperTextSoft, flex: 'none' }}>In hand</span>
          {tray.map((g, i) => (
            <button key={i} type="button" onClick={() => setMenu(menu === i ? null : i)} aria-label={`${goodName(g)}: options`} style={{
              appearance: 'none', flex: 'none', padding: 4, minWidth: 44, minHeight: 44, borderRadius: 10, display: 'grid', placeItems: 'center', cursor: 'pointer',
              background: menu === i ? TEND.paper : TEND.fieldRaised, border: `1.5px solid ${menu === i ? TEND.mint : TEND.fieldEdge}`,
            }}><GoodChip id={g} size={28} /></button>
          ))}
        </div>
      )}
      <GoodMenu play={play} disabled={disabled} go={(to) => (to === 'geode' ? setShowFish('geode') : setView(to))} />

      {fishOpen && <Fish key={showFish === 'geode' ? `g${geodes}` : 'f'} mode={showFish === 'geode' ? 'geode' : 'fish'} work={work} rod={fishingRod(sheet)} places={fishUnlocked(cur)} geodes={geodes} note={note} disabled={disabled}
        onTarget={fishTarget} onCatch={fishCatch} onGeode={geodeOpen} onClose={() => setShowFish(null)} />}
      {digOpen && <Dig note={note} sheet={sheet} area={digArea} work={work} disabled={disabled} onReveal={tapDig} onClose={() => setShowDig(false)} />}

      {showTasks && <TasksPanel play={play} sheet={sheet} work={work} cards={cards} free={free} picks={picks} disabled={disabled} />}
      {showNeighbors && neighbors && <NeighborsPanel play={play} neighbors={neighbors} disabled={disabled} />}
      {picker && <PickerPanel play={play} />}

      {/* the tools (field only) */}
      {view === 'field' && <ToolBelt play={play} sheet={sheet} disabled={disabled} />}
    </div>
  )
}
