// The Tend lab at /#/tend-lab: the lobby and the round on pretend data. The lobby: seat count 1-6, host or guest,
// away, the Advanced tasks switch and a pretend Start. The farm sheet: a mid-game sheet built with the real engine
// (or a fresh one), every tool live, and a pretend round end. Nothing here touches the database. Use the phone-size
// preview at /#/devices for 375, 390 and 430 wide. `/#/tend-lab?farm` opens the farm sheet first; `/#/tend-lab?scene`
// opens the Valley Road panorama (decision 377) with its stops, a round slider and the sky. `/#/tend-lab?valley` (or ?farm)
// plays the round on the Valley Road stage, the live look; `?ledger` shows the old farm-ledger shell to compare (the
// lab menu's "Valley look" switches). Deep links for checks: &stop=woods|farm|pond|mines|shop|depot,
// &task=tend|chop|mine|fish (a running task; with fish, &rod=1|2 pays a rod), &sheet=tasks|menu|neighbors|picker, &fresh (a fresh sheet and an empty hand),
// &depot=row (manifest row 1 at 11 of 12: place the Red card in hand at the row's end for a free Tend task),
// &phase=neighbors|gifts|choose|done|season|season2|results (the round's full-screen phases, on a pretend table of four).
// `&helper=offer|tip|news` shows the Helper (first-game offer, a tip, or what's new) on the round; it resets its saved state first.
// `/#/tend-lab?icons` is the icon contact sheet (every drawing at 24, 32 and 44 px).
// `/#/tend-lab?create` is the valley's create-or-join screen (Home's Create room for Tend); the plain lab is the waiting room.
import { useState } from 'react'
import { HelperLayer } from '../helper/HelperLayer'
import { useHelper } from '../helper/useHelper'
import { TEND_HELP } from '../helper/content/tend'
import { TEND_HELPER_SKIN } from '../components/tend/valley/HelperSkin'
import { tendHelperCtx } from '../utils/helper/tendHelperCtx'
import { TendCreate, TendLobby } from '../components/tend/Lobby'
import { TendAudio } from '../components/tend/TendAudio'
import { TendSoundPanel } from './TendSoundPanel'
import { TendPlay } from '../components/tend/Play'
import { SceneLab } from '../components/tend/valley/SceneLab'
import { IconsLab } from '../components/tend/valley/icons/IconsLab'
import { TEND, TEND_FONT } from '../components/tend/theme'
import { finalScores, newTendGame, nextRound, TASK_CARD_BY_ID, type TendGame } from '../utils/tend/tendRound'
import type { TendTableView } from '../components/tend/Play'
import { TEND_MAX_PLAYERS } from '../utils/tend/tendLogic'
import { buildLabRowSheet, buildLabSheet } from '../utils/tend/tendLabSheet'
import { newSheet } from '../utils/tend/tendSheet'
import { withScratchSeed } from '../utils/tend/tendScratch'
import type { TendSheet, TendWork } from '../types/tend'
import type { StopId } from '../utils/tend/tendValley'

/** The lab's hash options: `?valley&stop=shop&task=chop&sheet=tasks`. */
const hashOpt = (k: string): string | null => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
const VALLEY = new URLSearchParams(window.location.hash.split('?')[1] ?? '').has('valley')
const LEDGER = new URLSearchParams(window.location.hash.split('?')[1] ?? '').has('ledger')
const FRESH = new URLSearchParams(window.location.hash.split('?')[1] ?? '').has('fresh')
const PHASE = hashOpt('phase')
const PHASE_ROUND = PHASE === 'season' ? 6 : PHASE === 'season2' ? 10 : PHASE === 'results' ? 12 : 4
const STOP_IDS = ['woods', 'farm', 'pond', 'mines', 'shop', 'depot']
const TASK_IDS = ['tend', 'chop', 'mine', 'fish']
/** A running task from the hash, with the sheet it needs (a scratch card for Chop and Mine, more water for Fish). */
function hashTask(sheet: TendSheet): { sheet: TendSheet; work: TendWork | null } {
  const t = hashOpt('task')
  if (!t || !TASK_IDS.includes(t)) return { sheet, work: null }
  const work: TendWork = { task: t as TendWork['task'], from: 'c0', left: t === 'fish' ? 3 : t === 'tend' ? 2 : 6, energy: 0 }
  if (t === 'chop' || t === 'mine') return { sheet: withScratchSeed(sheet, 11), work }
  if (t === 'fish') {
    // &rod=1|2: the rod's line paid, to see the catch widen
    const rod = hashOpt('rod')
    const marks = rod === '1' || rod === '2' ? { ...sheet.marks, [`rod-${rod}`]: '1111' } : sheet.marks
    return { sheet: { ...sheet, marks, locations: { lake: 1, grotto: 1 } }, work }
  }
  return { sheet, work }
}

/** A table as it stands at a round: dealt, then turned through the real round steps. */
const dealTable = (round: number): TendGame => {
  let t = newTendGame(Math.random, true)
  for (let r = 1; r < round; r++) t = nextRound(t, Math.random)
  return t
}
const twoCards = (t: TendGame) => {
  const cond = t.faceUp.find((id) => TASK_CARD_BY_ID[id]?.condition)
  return [t.faceUp[0], cond && cond !== t.faceUp[0] ? cond : t.faceUp[1]]
}

const NAMES = ['Mara', 'Jonas', 'Priya', 'Tomasz', 'Beatrix', 'Ollie']

/** The Helper on the lab's round: &helper=offer|tip|news sets this phone's saved state first, then it plays for real. */
function LabHelper({ round, picking, done, nbOpen, hasWork, trayCount }: { round: number; picking: boolean; done: boolean; nbOpen: boolean; hasWork: boolean; trayCount: number }) {
  const mode = hashOpt('helper')
  // seeded before useHelper first reads its saved state (a later effect would be overwritten by its own save)
  useState(() => {
    try {
      const v = TEND_HELP.version
      if (mode === 'offer') localStorage.removeItem('pg-helper-tend')
      else if (mode === 'tip') localStorage.setItem('pg-helper-tend', JSON.stringify({ offer: 'on', seen: [], version: v, plays: 1 }))
      else if (mode === 'news') localStorage.setItem('pg-helper-tend', JSON.stringify({ offer: 'on', seen: [], version: v - 1, plays: 2 }))
    } catch { /* the lab shows what it can */ }
    return true
  })
  const stop = hashOpt('stop') ?? 'farm'
  const ctx = tendHelperCtx({ ended: false, nbOpen, picking, done, round, stop, workLeft: hasWork ? 3 : null, trayCount, canEnergy: hasWork })
  const helper = useHelper(TEND_HELP, ctx, { roomKey: 'lab', enabled: !!mode })
  return <HelperLayer helper={helper} skin={TEND_HELPER_SKIN} />
}

export default function TendLab() {
  const [count, setCount] = useState(3)
  const [host, setHost] = useState(true)
  const [advanced, setAdvanced] = useState(false)
  const [away, setAway] = useState(false)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [labName, setLabName] = useState('Mara')
  const [view, setView] = useState<'lobby' | 'create' | 'farm' | 'scene' | 'icons'>(() => (window.location.hash.includes('icons') ? 'icons' : window.location.hash.includes('create') ? 'create' : window.location.hash.includes('scene') ? 'scene' : window.location.hash.includes('farm') || VALLEY || LEDGER ? 'farm' : 'lobby'))
  const [look, setLook] = useState<'ledger' | 'valley'>(LEDGER ? 'ledger' : 'valley')
  const [start] = useState(() => hashTask(FRESH ? newSheet() : hashOpt('depot') === 'row' ? buildLabRowSheet() : buildLabSheet()))
  const [sheet, setSheet] = useState<TendSheet>(start.sheet)
  const [done, setDone] = useState(PHASE === 'done' || PHASE === 'results')
  const [round, setRound] = useState(PHASE_ROUND)
  const [table, setTable] = useState(() => dealTable(PHASE_ROUND))
  const [picks, setPicks] = useState<string[]>(() => (PHASE && PHASE !== 'done' && PHASE !== 'results' ? [] : twoCards(table)))
  const [labTray, setLabTray] = useState<string[]>(() => (!LEDGER && (VALLEY || window.location.hash.includes('farm')) && !FRESH ? ['wood', 'wood', 'orange-rock', 'pineapple', 'coin', 'coin', 'red-card'] : []))
  const [labWork, setLabWork] = useState<TendWork | null>(start.work)
  const [labCards, setLabCards] = useState('0000')
  const [labFree, setLabFree] = useState<string[]>([])
  const [labHand, setLabHand] = useState<string[]>(PHASE === 'gifts' ? ['', 'nb-orange-nest'] : ['nb-pineapple', 'nb-blue-sea-creature-or-yellow-fish'])
  const [nbMode, setNbMode] = useState<'off' | 'round1' | 'gifts'>(PHASE === 'neighbors' ? 'round1' : PHASE === 'gifts' ? 'gifts' : 'off')
  const [nbOffer, setNbOffer] = useState<string[]>([])
  const [nbPending, setNbPending] = useState(true)
  const nb = nbMode === 'off' ? null : {
    round: nbMode === 'round1' ? 1 : round, final: false,
    hand: nbMode === 'round1' ? ['', labHand[1]] : labHand, offer: nbOffer,
    pending: nbMode === 'gifts' && nbPending ? [{ side: 'left' as const, card: 'nb-red-mask-fish-or-pink-squid' }, { side: 'right' as const, card: 'nb-pineapple' }] : [],
    deckEmpty: false,
    onClaim: () => { setNbPending(false); setLabTray((t) => [...t, 'pineapple', 'red-mask-fish']) },
    onDraw: () => setNbOffer(['nb-exo-wood', 'nb-orange-nest']),
    onPick: (c: string) => { setLabHand([c, labHand[1]]); setNbOffer([]); setNbMode('off') },
    onSwap: () => setNbOffer([]),
    onFinish: () => setNbMode('off'),
  }
  // &phase: a pretend table of four (you are the host, two have finished)
  const labSeats = NAMES.slice(0, 4).map((name, i) => ({
    id: `p${i}`, name, you: i === 0, host: i === 0, done: i === 0 ? done : i < 3,
    seasonPoints: [[14, 9, 11], [11, 16, 8], [17, 7, 12], [9, 12, 10]][i].map((n, k) => (k < (round >= 10 || PHASE === 'results' ? (PHASE === 'results' ? 3 : 2) : round >= 6 ? 1 : 0) ? n : 0)),
  }))
  const labTable: TendTableView | undefined = PHASE ? {
    seats: labSeats, objectives: table.objectives, ended: PHASE === 'results',
    final: PHASE === 'results' ? finalScores([sheet, buildLabSheet(), newSheet(), buildLabSheet()], labSeats.map((s) => s.seasonPoints)) : undefined,
    onPlayAgain: () => setNote('Play again'),
  } : undefined
  const seats = NAMES.slice(0, count).map((name, i) => ({ id: `p${i}`, name, isHost: i === 0, away: away && i === 1 }))
  const chip = (on: boolean) => ({
    appearance: 'none', minHeight: 44, padding: '0 12px', borderRadius: 10, cursor: 'pointer', fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 13,
    background: on ? TEND.mint : TEND.fieldRaised, color: on ? TEND.field : TEND.paperText, border: `1.5px solid ${on ? TEND.mint : TEND.fieldEdge}`,
  } as const)
  const strip = (top: number, children: React.ReactNode) => (
    <div data-sfx-ignore style={{ position: 'fixed', left: 8, right: 8, top: `calc(var(--pg-safe-top, 0px) + ${top}px)`, zIndex: 5, display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', background: 'rgba(14,36,27,.96)', borderRadius: 12, padding: 6 }}>
      {children}
    </div>
  )

  if (view === 'scene') return <SceneLab onBack={() => setView('lobby')} />
  if (view === 'icons') return <IconsLab onBack={() => setView('lobby')} />
  if (view === 'create') return <TendCreate name={labName} setName={setLabName} busy={false} nameErr={note} onBack={() => setView('lobby')} onCreate={() => setNote(labName.trim() ? null : 'Enter your name so everyone knows who you are.')} />

  if (view === 'farm') {
    return (
      <>
        <TendAudio music round={round} ended={false} />
        <TendSoundPanel />
        <TendPlay round={round} nb={nb} neighbors={{ hand: labHand, onGift: (side) => { const i = side === 'left' ? 0 : 1; if (!labHand[i]) return null; setLabHand(labHand.map((x, j) => (j === i ? '' : x))); setLabTray((t) => [...t, 'red-card']); return ['red-card'] } }} season={round <= 5 ? 1 : round <= 9 ? 2 : 3} sheet={sheet} tray={labTray} work={labWork} cards={labCards} free={labFree} onPlay={(c) => { if (c.sheet) setSheet(c.sheet); if (c.tray) setLabTray(c.tray); if (c.work !== undefined) setLabWork(c.work); if (c.cards) setLabCards(c.cards); if (c.free) setLabFree(c.free) }} done={done} amHost allDone={labTable ? labSeats.every((x) => x.done) : done} doneCount={labTable ? labSeats.filter((x) => x.done).length : done ? 1 : 0} seatCount={labTable ? 4 : 1}
          faceUp={table.faceUp} picks={picks} onPick={(ids) => { setPicks(ids); setLabCards('0000') }}
          onFinish={() => setDone(true)} onNext={() => { setRound(Math.min(12, round + 1)); setDone(false); setPicks([]); setLabCards('0000'); setLabWork(null); setLabFree([]); setLabTray([]); setTable(dealTable(Math.min(12, round + 1))) }} onExit={() => setOpen(!open)} exitLabel="Lab"
          look={look} table={labTable} valleyStart={{ stop: STOP_IDS.includes(hashOpt('stop') ?? '') ? hashOpt('stop') as StopId : undefined, sheet: (['tasks', 'menu', 'neighbors', 'picker'] as const).find((k) => k === hashOpt('sheet')) }} />
        <LabHelper round={round} picking={picks.length < 2 && !done} done={done} nbOpen={nbMode !== 'off'} hasWork={!!labWork} trayCount={labTray.length} />
        {open && strip(62, <>
          <button style={chip(false)} onClick={() => { setSheet(buildLabSheet()); setDone(false); setOpen(false) }}>Mid-game</button>
          <button style={chip(false)} onClick={() => { setSheet(newSheet()); setDone(false); setOpen(false) }}>Fresh</button>
          <button style={chip(done)} onClick={() => setDone(!done)}>Round done</button>
          <button style={chip(false)} onClick={() => { setPicks([]); setOpen(false) }}>Choose tasks</button>
          <button style={chip(false)} onClick={() => { setSheet(withScratchSeed(sheet, 11)); setLabWork({ task: 'chop', from: 'c0', left: 6, energy: 0 }); setOpen(false) }}>Chop task</button>
          <button style={chip(false)} onClick={() => { setSheet(withScratchSeed(sheet, 11)); setLabWork({ task: 'mine', from: 'c0', left: 6, energy: 0 }); setOpen(false) }}>Mine task</button>
          <button style={chip(false)} onClick={() => { setSheet({ ...sheet, locations: { lake: 1, grotto: 1 } }); setLabWork({ task: 'fish', from: 'c0', left: 3, energy: 0 }); setOpen(false) }}>Fish task</button>
          <button style={chip(false)} onClick={() => { setLabTray((t) => [...t, 'geode', 'geode']); setOpen(false) }}>Geodes</button>
          <button style={chip(false)} onClick={() => { setNbMode('round1'); setLabHand(['nb-pineapple', 'nb-blue-sea-creature-or-yellow-fish']); setNbOffer([]); setOpen(false) }}>Neighbor r1</button>
          <button style={chip(false)} onClick={() => { setNbMode('gifts'); setNbPending(true); setLabHand(['', 'nb-orange-nest']); setNbOffer([]); setOpen(false) }}>Neighbor gifts</button>
          <button style={chip(look === 'valley')} onClick={() => { setLook(look === 'valley' ? 'ledger' : 'valley'); setOpen(false) }}>Valley look</button>
          <button style={chip(false)} onClick={() => { setView('lobby'); setOpen(false) }}>Lobby</button>
          <button style={chip(false)} onClick={() => { window.location.hash = '#/labs' }}>Labs</button>
        </>)}
      </>
    )
  }

  return (
    <>
      <TendAudio music round={0} ended={false} />
      <TendSoundPanel />
      <TendLobby roomCode="K7QM2D" seats={seats} maxSeats={TEND_MAX_PLAYERS} minSeats={1} meId={host ? 'p0' : `p${Math.min(1, count - 1)}`} amHost={host && count > 0}
        advanced={advanced} error={note} onLeave={() => setNote('Leave and Close ask first in the real room.')}
        onAdvanced={setAdvanced} onStart={() => setNote('Start deals the table in the real room.')} />
      {/* the lab's own controls: a small button that opens the strip, so the code and Start stay visible */}
      <button data-sfx-ignore style={{ ...chip(open), position: 'fixed', right: 8, top: 'calc(var(--pg-safe-top, 0px) + 60px)', zIndex: 6, minWidth: 44 }} onClick={() => setOpen(!open)}>Lab</button>
      {open && strip(108, <>
        {[1, 2, 3, 4, 5, 6].map(n => <button key={n} style={{ ...chip(count === n), minWidth: 44 }} onClick={() => setCount(n)}>{n}</button>)}
        <button style={chip(host)} onClick={() => setHost(!host)}>{host ? 'Host' : 'Guest'}</button>
        <button style={chip(away)} onClick={() => setAway(!away)}>Away</button>
        <button style={chip(false)} onClick={() => { setView('farm'); setOpen(false) }}>Farm sheet</button>
        <button style={chip(false)} onClick={() => { setView('create'); setOpen(false) }}>Create screen</button>
        <button style={chip(false)} onClick={() => { setView('scene'); setOpen(false) }}>Valley scene</button>
        <button style={chip(false)} onClick={() => { window.location.hash = '#/labs' }}>Labs</button>
      </>)}
    </>
  )
}
