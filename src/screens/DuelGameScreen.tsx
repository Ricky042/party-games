import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, MutableRefObject, ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { cue as playCue } from '../audio/useSound'
import type { CostView } from '../components/duel/view'
import type { Age, Card, DuelState, ProgressToken, Science, Wonder } from '../types/duel'
import { NileTable } from '../components/duel/nile/NileTable'
import { NileLift } from '../components/duel/nile/CardView'
import { NileCitySheet, NileTokenSheet, NileWonderSheet } from '../components/duel/nile/Sheets'
import type { WonderCoin, WonderCoins } from '../components/duel/nile/CitiesTab'
import { NileCardPick as CardPickPanel, NileProgress as ProgressPanel, NileStarter, NileWonderPick } from '../components/duel/nile/screens'
import { Moment } from '../components/duel/Scene'
import { useTableGeo } from '../components/duel/Play'
import type { TablePlan } from '../components/duel/Play'
import { CARDS, PROGRESS, WONDERS } from '../data/duelCards'
import {
  buildFromDiscard, buildWonder, cardPrice, chooseProgress, chooseStarter, citySummary, constructCard, costViewOf,
  destroyCard, discardCard, discardValue, duelPatch, opponentOf, revealsIfTaken, scoreFor, shortName, slotViews, wonderOpen, wonderPrice,
} from '../utils/duelLogic'
import { DuelMenu } from './DuelMenu'
import { TreeRead } from '../components/duel/TreeRead'
import { tradeList } from '../components/duel/nile/tradeList'
import { structureLayout } from '../components/duel/shapes'
import { frontSlotOrder, planNileTable, treeRowsLeft, treeShift } from '../components/duel/nile/plan'
import { Cinema, markWatched } from '../components/duel/nile/Cinema'
import type { PairPick } from '../components/duel/nile/Cinema'
import { TakeShow, TokenFly } from '../components/duel/nile/TakeShow'
import type { Box } from '../components/duel/nile/TakeShow'
import { momentsBetween, openingMoment, pairSymbol, watchedPick } from './duelMoments'
import type { MomentSpec, WatchedPick } from './duelMoments'
import { reflowAt, rowRect, sequenceBetween, timingOf, useSequenceClock } from './duelSequence'
import { dealCues, settleCues } from './duelBeats'
import type { TimedCue } from '../audio/derive/duelShow'
import type { Sequence, Timing } from './duelSequence'

/** A moment's whole life on screen (pg-7w-announce, 1.2 s), then the next. */
const MOMENT_MS = 1250
/** The deal: each tree tile leaves the deck DEAL_TILE ms after the last, then the front row's cards DEAL_FRONT ms apart; each flight takes DEAL_FLY. The new Age's light fades in over the old for DEAL_BASE first. */
const DEAL_BASE = 500, DEAL_TILE = 32, DEAL_FRONT = 70, DEAL_FLY = 420
/** The token the opponent chose stays ringed this long, then flies to their plate (TokenFly, 600 ms). */
const WATCH_RING_MS = 900
const WATCH_FLY_MS = 650

type GameHook = ReturnType<typeof useGame>
type Seq = Sequence & { n: number; t: Timing; from: Box | null }
/** A moment's cinematic comes in by a gold flash after a Wonder's build, and by a fade after the coins lost at the front. */
const enterOf = (m: MomentSpec): 'flash' | 'fade' | undefined => (m.key.startsWith('w-') ? 'flash' : m.key.startsWith('t-') || m.key.startsWith('age-') ? 'fade' : undefined)

/**
 * 7 Wonders Duel's table: the Nile table (`nile/NileTable.tsx`) with the lifted card (`NileLift`), the panels for a
 * choice, the moments and cinematics, and the show for a card taken.
 *
 * After any move, either player's, `sequenceBetween` compares the states and replays it in two stages (duelSequence.tsx):
 * the SHOW (`TakeShow`: the card rises from its slot, or from the lifted card's place for your own move, says what it
 * was and flies to what it changed; the War tab shows for a pawn walk), then the SETTLE (the uncovered cards turn, the new
 * cards rise into the row, the coins bump). A tap skips it. The moments (cinematics) follow it. A new Age (or the first)
 * holds its cards back until its cinematic has played, then fades its light in and deals them. When the opponent has a
 * progress token to choose you watch them choose; the token they take is ringed and flies to their plate. Nothing is
 * written for any of it: it all comes from comparing states, so a reload replays nothing.
 */
export function DuelGameScreen({ game, opening, onFinale, onSettled }: { game: GameHook; opening?: boolean; /** a tutorial's guide: whether nothing is playing (no show, cinematic, deal, watched pick or war peek) */ onSettled?: (settled: boolean) => void; /** the game has ended and its last move has played out (the show, the war track, the moments): the ending follows (DuelDraftThenTable) */ onFinale?: () => void }) {
  const { duelGameState: gs, myPlayerId, updateRoomPaths } = game
  const [lifted, setLifted] = useState<number | null>(null)
  const [wonderStep, setWonderStep] = useState(false)
  const [chosenWonder, setChosenWonder] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | undefined>()
  const [starter, setStarter] = useState<'you' | 'them' | undefined>()
  const [menu, setMenu] = useState(false)
  // which city's sheet is open (the table when none)
  const [camera, setCamera] = useState<'table' | 'you' | 'them'>('table')
  const [busy, setBusy] = useState(false)
  const [moments, setMoments] = useState<(MomentSpec & { n: number; leaving?: boolean })[]>(() => (opening ? [{ ...openingMoment(), n: 0 }] : []))
  // an Age's cards come in after its cinematic: `started` is when that has played (the backdrop fades, the cards are dealt)
  const [ageChange, setAgeChange] = useState<{ from: Age; n: number; started: boolean } | null>(() => (opening ? { from: 1, n: 0, started: false } : null))
  const [seq, setSeq] = useState<Seq | null>(null)
  // the War tab is held up after a lost token's show, until the cinematic's fade covers it (no cut back to the table in between)
  const [warHold, setWarHold] = useState(false)
  const seqRef = useRef<Seq | null>(null)
  seqRef.current = seq
  const [skipping, setSkipping] = useState(false)
  const [closing, setClosing] = useState(false)
  // a card read from the tree (its Age, as a new Age reuses the slot numbers)
  const [treeRead, setTreeRead] = useState<{ age: Age; i: number } | null>(null)
  // the progress token tapped on the Science tab: the sheet shows them all, this one marked
  const [readToken, setReadToken] = useState<string | null>(null)
  // a Wonder read in full (from a city, or from the Build a Wonder panel)
  const [readWonder, setReadWonder] = useState<string | null>(null)
  // the opponent took a progress token: it is ringed, then flies to their plate
  const [watched, setWatched] = useState<(WatchedPick & { n: number; stage: 'ring' | 'fly'; from?: { x: number; y: number; w: number; h: number }; to?: { x: number; y: number } }) | null>(null)
  // the state the comparison last ran on: the render before it has run is not idle (a new pending choice must not flash before the show)
  const [seen, setSeen] = useState<DuelState | null>(null)
  const prevRef = useRef<DuelState | null>(null)
  // the science pair's pick screen (the pair scene itself): the symbol it is a pair of, and the last screen shown (kept while it fades out once the choice is made)
  const [pairSym, setPairSym] = useState<Science | undefined>()
  const pairRef = useRef<PairPick | null>(null)
  const [pairN, setPairN] = useState(0)
  const counter = useRef(0)
  /** the lifted card's box on the page, taken just before you save it (so the show starts from it) */
  const liftBox = useRef<Box | null>(null)
  const liftCost = useRef<CostView | undefined>(undefined)
  const [readCard, setReadCard] = useState<string | null>(null)
  const [readClosing, setReadClosing] = useState(false)
  /** the table's geometry, kept for the front row's re-flow */
  const geo = useRef<TablePlan | null>(null)
  // a layout effect: the sequence is in place before the first paint of the new state (no frame of the new table before the show holds it)
  useLayoutEffect(() => {
    const prev = prevRef.current
    prevRef.current = gs
    setSeen(gs)
    if (gs?.pending?.kind === 'progress' && prev?.pending?.kind !== 'progress') setPairSym(pairSymbol(prev, gs, gs.pending.for))
    if (!prev || !gs) return
    const run = sequenceBetween(prev, gs, myPlayerId)
    if (run) {
      const mine = run.actor === myPlayerId
      const from = mine ? liftBox.current : null
      liftBox.current = null
      setSkipping(false)
      setWarHold(false)
      setSeq({ ...run, n: ++counter.current, t: timingOf(run, mine), from })
    }
    const found = momentsBetween(prev, gs, myPlayerId)
    if (found.length) setMoments(q => [...q, ...found.map(m => ({ ...m, n: ++counter.current }))])
    if (prev.age !== gs.age) setAgeChange({ from: prev.age, n: ++counter.current, started: false })
    const took = watchedPick(prev, gs, myPlayerId)
    if (took) setWatched({ ...took, n: ++counter.current, stage: 'ring' })
  }, [gs, myPlayerId])
  const endSeq = useCallback(() => { if (seqRef.current?.t.linger) setWarHold(true); setSeq(null); setSkipping(false) }, [])
  const clock = useSequenceClock(seq, skipping, endSeq)
  useEffect(() => {
    if (!closing) return
    // NileLift calls onClosed when its put-back has played; this is only the net if it never does
    const t = window.setTimeout(() => { setLifted(null); setClosing(false) }, 900)
    return () => window.clearTimeout(t)
  }, [closing])
  useEffect(() => {
    if (!moments.length || seq || moments[0].cinema) return
    const t = window.setTimeout(() => setMoments(q => q.slice(1)), MOMENT_MS)
    return () => window.clearTimeout(t)
  }, [moments, seq])
  // the Age's light and cards wait for its cinematic: once no Age moment is queued and no sequence is playing, it starts
  // (an Age's cinematic that has started its exit fade no longer holds it: the light and the deal begin under the fade)
  const ageQueued = moments.some(m => m.key.startsWith('age-') && !m.leaving)
  useEffect(() => {
    if (ageChange && !ageChange.started && !ageQueued && !seq) setAgeChange({ ...ageChange, started: true })
  }, [ageChange, ageQueued, seq])
  const ageChangeRef = useRef(ageChange)
  ageChangeRef.current = ageChange
  const ageStarted = ageChange?.started
  // the held War tab goes once a cinematic's fade (0.36 s) has covered it
  useEffect(() => {
    // (a game that has ended keeps the War tab up under its ending's cinematic)
    if (!warHold || seq || gs?.phase === 'ended') return
    const t = window.setTimeout(() => setWarHold(false), moments[0]?.cinema ? 500 : moments.length ? 400 : 0)
    return () => window.clearTimeout(t)
  }, [warHold, seq, moments, gs?.phase])
  useEffect(() => {
    if (!ageStarted) return
    const cur = prevRef.current
    const t = window.setTimeout(() => setAgeChange(null), (ageChangeRef.current?.from !== cur?.age ? DEAL_BASE : 0) + DEAL_TILE * (cur?.structure.length ?? 20) + DEAL_FRONT * 6 + DEAL_FLY + 120)
    return () => window.clearTimeout(t)
  }, [ageStarted, ageChange?.n])
  // the opponent's token: ringed for a moment, then it flies to their plate
  // (the ring and the flight run only once the table is idle: not while a sequence or a moment is playing)
  const idle = !moments.length && !seq && seen === gs
  const watchN = watched?.n, watchStage = watched?.stage
  useEffect(() => {
    if (!watchN || !idle) return
    if (watchStage === 'ring') {
      const t = window.setTimeout(() => {
        const tk = (document.querySelector('.pairtk.chosen .rg') ?? document.querySelector('.otk.chosen .tkr'))?.getBoundingClientRect()
        const plate = document.querySelector('.pbar.opp')?.getBoundingClientRect()
        setWatched(w => (w && w.n === watchN ? { ...w, stage: 'fly', from: tk ? { x: tk.left, y: tk.top, w: tk.width, h: tk.height } : undefined, to: plate ? { x: plate.left + plate.width / 2, y: plate.top + plate.height / 2 } : undefined } : w))
      }, WATCH_RING_MS)
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(() => setWatched(w => (w && w.n === watchN ? null : w)), WATCH_FLY_MS)
    return () => window.clearTimeout(t)
  }, [watchN, watchStage, idle])
  // the game has ended: once the last move has played out (its show, the war track, the moments) the ending follows
  const ended = gs?.phase === 'ended'
  useEffect(() => {
    if (!ended || !onFinale || seq || moments.length || seen !== gs || ageChange) return
    const t = window.setTimeout(onFinale, warHold ? 350 : 500)
    return () => window.clearTimeout(t)
  }, [ended, onFinale, seq, moments.length, seen, gs, ageChange, warHold])
  // sound: your turn once the last move has played out (never on a reload: the ref starts at what is true now), and the lift of a card
  const tutorialSettled = idle && !ageChange && !watched && !warHold
  useEffect(() => { onSettled?.(tutorialSettled) }, [tutorialSettled]) // eslint-disable-line react-hooks/exhaustive-deps
  const turnReady = gs?.turn === myPlayerId && !gs?.pending && gs?.phase === 'playing' && idle && !ageChange
  const turnReadyRef = useRef(turnReady)
  useEffect(() => {
    if (turnReady && !turnReadyRef.current) playCue('duel', 'yourTurn')
    turnReadyRef.current = turnReady
  }, [turnReady])
  useEffect(() => { if (lifted !== null) playCue('duel', 'lift') }, [lifted])
  // sound: the beats of the animations, played from the effects that start them (never on a reload: each one waits for a sequence, a deal, a moment or a pick to begin)
  const settleN = seq && clock.stage === 'settle' ? seq.n : 0
  useEffect(() => {
    const s = seqRef.current
    const cur = prevRef.current
    if (!settleN || !s || !cur) return
    const openNow = frontSlotOrder(cur.age, slotViews(cur, myPlayerId).filter(v => v.accessible && !v.taken).map(v => v.index))
    const ids = playCues(settleCues({ slot: s.slot, openBefore: s.openBefore, openNow, flipped: s.flipped, risen: s.risen, coins: s.coins }))
    return () => ids.forEach(id => window.clearTimeout(id))
  }, [settleN]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ageStarted) return
    const cur = prevRef.current
    const base = ageChangeRef.current?.from !== cur?.age ? DEAL_BASE : 0
    const ids = playCues(dealCues({ tiles: (cur?.structure ?? []).filter(t => !t.taken).length, base, tileMs: DEAL_TILE }))
    return () => ids.forEach(id => window.clearTimeout(id))
  }, [ageStarted, ageChange?.n])
  const ringHeard = useRef('')
  useEffect(() => {
    if (!watchN || !idle) return
    const k = `${watchN}-${watchStage}`
    if (ringHeard.current === k) return
    ringHeard.current = k
    playCue('duel', watchStage === 'fly' ? 'tokenFly' : 'tokenRing')
  }, [watchN, watchStage, idle])
  // a moment's banner (one with no cinematic) as it comes up
  const bannerN = moments.length > 0 && !seq && !moments[0].cinema ? moments[0].n : 0
  useEffect(() => { if (bannerN) playCue('duel', 'announce') }, [bannerN])
  const room = gs?.roomCode
  useEffect(() => { if (room) markWatched(room) }, [room])
  const endCinema = useCallback(() => setMoments(q => q.slice(1)), [])
  const leaveCinema = useCallback(() => setMoments(q => (q.length ? [{ ...q[0], leaving: true }, ...q.slice(1)] : q)), [])
  if (!gs || !gs.players[myPlayerId]) return null

  const themId = opponentOf(gs, myPlayerId)
  const me = gs.players[myPlayerId], them = gs.players[themId]
  const theirName = shortName(them.name)
  const yourTurn = gs.turn === myPlayerId && !gs.pending && gs.phase === 'playing'
  const cards = (ids: string[]) => ids.map(id => CARDS[id]).filter(Boolean) as Card[]
  const built = (ws: typeof me.wonders) => ws.filter(w => w.builtWith).map(w => WONDERS[w.wonderId]).filter(Boolean) as Wonder[]
  const slots = slotViews(gs, myPlayerId).map(s => (s.index === lifted ? { ...s, selected: true } : s))
  // the pawn and the tokens from this player's side: positive is towards their capital
  const dir = myPlayerId === gs.seatOrder[0] ? 1 : -1

  async function save(next: DuelState | null) {
    if (!gs || !next || busy) return
    setBusy(true)
    // where the lifted card is, for the show to start from
    if (lifted !== null) {
      const b = document.querySelector('[data-lifted-card]')?.getBoundingClientRect()
      liftBox.current = b ? { x: b.left, y: b.top, w: b.width, h: b.height } : null
      liftCost.current = liftedCard ? costViewOf(gs, myPlayerId, cardPrice(gs, myPlayerId, liftedCard)) : undefined
    }
    try { await updateRoomPaths(duelPatch(gs, next)) } finally { setBusy(false) }
    setLifted(null); setWonderStep(false); setChosenWonder(null); setPicked(undefined)
  }

  const liftedSlot = lifted !== null ? gs.structure[lifted] : null
  const liftedCard = liftedSlot && liftedSlot.faceUp && !liftedSlot.taken ? CARDS[liftedSlot.cardId] : null
  const openWonders = me.wonders.filter(w => wonderOpen(gs, myPlayerId, w.wonderId))
  const reveal = lifted !== null ? gs.structure.map((_, i) => i).filter(i => {
    const t = gs.structure[i]
    return !t.taken && !t.faceUp && t.coveredBy.includes(lifted) && t.coveredBy.every(j => j === lifted || gs.structure[j].taken)
  }) : []

  const prompt = yourTurn ? 'Your turn · choose a card'
    : gs.pending && gs.pending.for === myPlayerId ? 'Your choice'
    : them.connected === false ? `${theirName} is away · waiting for them`
    : `${theirName} is choosing…`

  // what each unbuilt Wonder costs its owner in coins now, for the Cities tab (read only)
  const coinsOf = (pid: string): Record<string, WonderCoin> => {
    const out: Record<string, WonderCoin> = {}
    for (const w of gs.players[pid].wonders) {
      if (w.builtWith || w.out || !WONDERS[w.wonderId] || !wonderOpen(gs, pid, w.wonderId)) continue
      const cv = costViewOf(gs, pid, wonderPrice(gs, pid, w.wonderId))
      out[w.wonderId] = { coins: cv.coins, afford: cv.kind !== 'short' }
    }
    return out
  }
  const wonderCoins: WonderCoins = { you: coinsOf(myPlayerId), them: coinsOf(themId) }

  // ── the cities the table's sheets show ───────────────────────────────────────────────────────────
  const cityOf = (pid: string, side: 'you' | 'them') => {
    const p = gs.players[pid]
    const sum = citySummary(gs, pid, myPlayerId)
    const score = scoreFor(gs, pid)
    const trade = tradeList(gs, pid)
    return (
      <NileCitySheet city={sum} side={side} cards={cards(p.city)} progress={p.progress.map(id => PROGRESS[id]).filter(Boolean)}
        wonders={p.wonders.filter(w => WONDERS[w.wonderId]).map(w => {
          const open = !w.builtWith && wonderOpen(gs, pid, w.wonderId)
          return { wonder: WONDERS[w.wonderId], state: w.builtWith ? 'built' : open ? 'open' : 'out',
            cost: open && pid === myPlayerId ? costViewOf(gs, pid, wonderPrice(gs, pid, w.wonderId)) : null }
        })}
        points={[['Points', score.total], ['Blue', score.blue], ['Shields', sum.shields], ['Coins', p.coins]]}
        prices={trade?.prices} fixed={trade?.fixed}
        onBack={() => setCamera('table')} onReadWonder={setReadWonder} />
    )
  }

  // ── a Wonder read in full ───────────────────────────────────────────────────────────────────────
  let reading: ReactNode = null
  const readOwner = readWonder ? gs.seatOrder.find(pid => gs.players[pid]?.wonders.some(w => w.wonderId === readWonder)) : undefined
  if (readWonder && WONDERS[readWonder] && readOwner) {
    const w = gs.players[readOwner].wonders.find(x => x.wonderId === readWonder)!
    const open = !w.builtWith && wonderOpen(gs, readOwner, readWonder)
    reading = <NileWonderSheet wonder={WONDERS[readWonder]} theirName={theirName}
      state={w.builtWith ? 'built' : open ? 'open' : 'out'} owner={readOwner === myPlayerId ? 'Yours' : `${theirName}’s`}
      cost={open && readOwner === myPlayerId ? costViewOf(gs, myPlayerId, wonderPrice(gs, myPlayerId, readWonder)) : null}
      coins={(readOwner === myPlayerId ? wonderCoins.you : wonderCoins.them)?.[readWonder]}
      onClose={() => setReadWonder(null)} />
  }

  // ── a card or token read from beside the front row ──────────────────────────────────────────────
  const onTree = (i: number) => {
    if (closing || lifted !== null) return
    // a card you can take is the front row's: it lifts from there, as if you'd tapped it there
    if (yourTurn && slots[i]?.accessible) { setLifted(i); setWonderStep(false); setChosenWonder(null) }
    else { playCue('duel', 'read'); setTreeRead({ age: gs.age, i }) }
  }
  const treeSlot = treeRead && treeRead.age === gs.age ? gs.structure[treeRead.i] : null
  const treeCard = treeRead && treeSlot && treeSlot.faceUp && !treeSlot.taken ? CARDS[treeSlot.cardId] : null
  const treeCovering = treeSlot ? treeSlot.coveredBy.filter(j => !gs.structure[j].taken).length : 0
  const tokens = gs.progressOnBoard.map(id => PROGRESS[id]).filter(Boolean)

  // ── the lifted card ─────────────────────────────────────────────────────────────────────────────
  let overlay: ReactNode = null
  // the lifted card goes over the whole screen, dimming it edge to edge
  let full: ReactNode = null
  if (liftedCard && lifted !== null && yourTurn && camera === 'table') {
    const price = cardPrice(gs, myPlayerId, liftedCard)
    const chainCard = price.chain ? cards(me.city).find(c => c.chainTo === price.chain)?.name : undefined
    const reveals = revealsIfTaken(gs, lifted)
    if (wonderStep) overlay = (
      <NileWonderPick cardName={liftedCard.name} picked={chosenWonder} busy={busy}
        items={me.wonders.flatMap(w => {
          const wonder = WONDERS[w.wonderId]
          if (!wonder) return []
          const open = wonderOpen(gs, myPlayerId, w.wonderId)
          const cost = open ? costViewOf(gs, myPlayerId, wonderPrice(gs, myPlayerId, w.wonderId)) : null
          return [{ wonder, cost, can: open && cost?.kind !== 'short', state: w.builtWith ? 'built' as const : w.out || !open ? 'out' as const : 'open' as const }]
        })}
        onPick={setChosenWonder} onRead={setReadWonder} onClose={() => { setWonderStep(false); setChosenWonder(null) }}
        onBuild={() => chosenWonder && save(buildWonder(gs, myPlayerId, lifted, chosenWonder, Math.random))} />
    )
    else full = (
      <NileLift key={lifted} card={liftedCard} cost={costViewOf(gs, myPlayerId, price)} theirName={theirName} chainCard={chainCard}
        discardCoins={discardValue(gs, myPlayerId)}
        anyWonder={openWonders.some(w => costViewOf(gs, myPlayerId, wonderPrice(gs, myPlayerId, w.wonderId)).kind !== 'short')}
        onBuild={() => save(constructCard(gs, myPlayerId, lifted))}
        onDiscard={() => save(discardCard(gs, myPlayerId, lifted))}
        onWonder={() => setWonderStep(true)}
        onBack={() => setClosing(true)} closing={closing} slot={lifted}
        cover={slots[lifted]?.cover}
        onClosed={() => { setLifted(null); setClosing(false) }}
        hint={reveals ? `Taking it turns over ${reveals} card${reveals === 1 ? '' : 's'}.` : undefined}
      />
    )
  }

  // ── a choice a move called for (only the player making it sees the panel) ───────────────────────
  const pend = gs.pending
  if (pend && pend.for === myPlayerId && idle) {
    if (pend.kind === 'progress') {
      // a science pair: the pair scene is the pick screen (below)
    } else if (pend.kind === 'progressFromBox') {
      overlay = <ProgressPanel
        title="The Great Library"
        line="Take one of these three progress tokens."
        tokens={pend.options.map(id => PROGRESS[id]).filter(Boolean)} picked={picked} onPick={setPicked}
        onTake={() => picked && save(chooseProgress(gs, myPlayerId, picked))} />
    } else if (pend.kind === 'destroy') {
      overlay = <CardPickPanel title="Discard one of theirs" line={`Choose one of ${theirName}’s cards to put on the discard pile.`}
        cards={cards(pend.options)} picked={picked} onPick={setPicked} action={c => `Discard their ${c.name}`}
        onAct={() => picked && save(destroyCard(gs, myPlayerId, picked))} />
    } else if (pend.kind === 'fromDiscard') {
      overlay = <CardPickPanel title="From the discard pile" line="Build one of these for free."
        cards={cards(pend.options)} picked={picked} onPick={setPicked} action={c => `Build ${c.name}`}
        onAct={() => picked && save(buildFromDiscard(gs, myPlayerId, picked))} />
    } else if (pend.kind === 'chooseStarter') {
      const behind = gs.pawn !== 0
      overlay = <NileStarter age={(gs.age + 1) as 2 | 3} theirName={theirName} picked={starter} onPick={setStarter}
        reason={behind ? 'You’re behind at the front, so you choose who starts the next Age.' : 'The front is level and you took the last card, so you choose.'}
        onYou={() => save(chooseStarter(gs, myPlayerId, myPlayerId, Math.random))}
        onThem={() => save(chooseStarter(gs, myPlayerId, themId, Math.random))} />
    }
  } else if (pend && pend.for !== myPlayerId && idle && pend.kind === 'progressFromBox') {
    // the opponent is choosing a progress token: you watch (no Take button)
    overlay = <ProgressPanel
      title="The Great Library"
      line={`${theirName} is choosing a progress token.`}
      tokens={pend.options.map(id => PROGRESS[id]).filter(Boolean)} watching={theirName} />
  } else if (watched && watched.kind === 'progressFromBox' && idle) {
    // they have chosen: it is ringed, then the panel clears and the token flies to their plate
    overlay = <div className={watched.stage === 'fly' ? 'pg-7w-fade-away' : undefined} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <ProgressPanel title="The Great Library" line={`${theirName} took a progress token.`}
        tokens={watched.options.map(id => PROGRESS[id]).filter(Boolean) as ProgressToken[]} watching={theirName} chosen={watched.id} />
    </div>
  }

  // a science pair is chosen on the pair scene itself: the tokens the game offers, over the scene, your Take (or the watcher's wait, the ringed token). When the choice is made it fades out.
  const tk = (ids: string[]) => ids.map(id => PROGRESS[id]).filter(Boolean) as ProgressToken[]
  const symbol: Science = pairSym ?? 'wheel'
  let pairNow: PairPick | null = null
  if (pend && pend.kind === 'progress' && idle) {
    pairNow = pend.for === myPlayerId
      ? { tokens: tk(pend.options), symbol, picked, onPick: setPicked, onTake: () => { if (picked) void save(chooseProgress(gs, myPlayerId, picked)) } }
      : { tokens: tk(pend.options), symbol, watching: theirName }
  } else if (watched && watched.kind === 'progress' && idle) {
    pairNow = { tokens: tk(watched.options), symbol, watching: theirName, chosen: watched.id, closing: watched.stage === 'fly' }
  }
  if (pairNow) pairRef.current = pairNow
  const pairShown: PairPick | null = pairNow ?? (pairRef.current ? { ...pairRef.current, closing: true, onPick: undefined, onTake: undefined } : null)

  // the Age's cards wait for its cinematic (and the first Age's for its own)
  const ageHeld = (!!ageChange && !ageChange.started) || ageQueued
  const ageDeal = !!ageChange?.started
  const openNow = frontSlotOrder(gs.age, slots.filter(s => s.accessible && !s.taken).map(s => s.index))
  // the settle: from the clock's stage, so every class is added when it starts (a remount during the show, as the War tab comes and goes, cannot delay it)
  const settled = !!seq && clock.stage === 'settle'
  const heldRisen = seq && clock.holdFlip ? seq.flipped.filter(i => openNow.includes(i)) : []
  const drawnRow = openNow.filter(i => !heldRisen.includes(i))
  const lateRisen = seq ? seq.risen.filter(i => seq.flipped.includes(i)) : []
  const P0 = geo.current
  // the tree's rows left (the front row grows as it shrinks): the old count is held through a take's show, the new one comes at the settle
  const untakenNow = gs.structure.map((_, i) => i).filter(i => !gs.structure[i].taken)
  const heldRows = !!seq && !settled
  const treeRows = treeRowsLeft(gs.age, heldRows && seq ? [...untakenNow, seq.slot] : untakenNow)
  const Pold = P0 && seq ? planNileTable(P0.W, P0.H, P0.inset, gs.age, treeRowsLeft(gs.age, [...untakenNow, seq.slot])) : undefined
  const deck = P0 ? { x: P0.W / 2, y: P0.content!.y + P0.content!.h / 2 } : null
  const mini = P0?.mini
  const treeL = mini ? structureLayout(gs.age, mini.w, mini.h, 2, mini.band) : null
  const shift = mini ? treeShift(gs.age, mini.w, mini.h, 2, mini.band, gs.structure.map(t => t.taken)) : 0
  const tileCentre = (i: number) => (P0 && mini && treeL ? { x: P0.map.x + (P0.map.w - treeL.width) / 2 + shift + treeL.slots[i].left + mini.w / 2, y: P0.map.y + treeL.slots[i].top + mini.h / 2 } : null)
  const dealBase = ageChange && ageChange.from === gs.age ? 0 : DEAL_BASE
  const dealTiles = gs.structure.map((_, i) => i).filter(i => !gs.structure[i].taken)
  const frontClass = (i: number) => (ageDeal ? 'pg-7w-deal' : seq && settled && seq.risen.includes(i) ? (seq.flipped.includes(i) ? 'pg-7w-rise pg-7w-rise-late' : 'pg-7w-rise') : undefined)
  const frontStyle = (i: number): CSSProperties | undefined => {
    if (ageDeal) {
      const r = P0 ? rowRect(P0, openNow, i) : null
      return { ['--7w-delay' as string]: `${dealBase + DEAL_TILE * dealTiles.length + 120 + Math.max(0, openNow.indexOf(i)) * DEAL_FRONT}ms`,
        ...(r && deck ? { ['--7w-from-x' as string]: `${Math.round(deck.x - (r.x + r.w / 2))}px`, ['--7w-from-y' as string]: `${Math.round(deck.y - (r.y + r.h / 2))}px` } : {}) } as CSSProperties
    }
    if (!seq || !P0) return undefined
    if (seq.risen.includes(i)) {
      if (!settled) return { opacity: 0 }
      if (!seq.flipped.includes(i)) return undefined
      // it was a face-down tile: it slots into the row from where its tile stood
      const r = rowRect(P0, openNow, i), c = tileCentre(i)
      return { ['--7w-k' as string]: Math.min(3, lateRisen.indexOf(i)),
        ...(r && c && mini ? { ['--7w-from-x' as string]: `${Math.round(c.x - (r.x + r.w / 2))}px`, ['--7w-from-y' as string]: `${Math.round(c.y - (r.y + r.h / 2))}px`, ['--7w-from-s' as string]: (mini.w / r.w).toFixed(3) } : {}) } as CSSProperties
    }
    // the cards that stay wait where they stood until the settle; they then slide to the row as drawn
    return reflowAt(P0, seq.openBefore, drawnRow, i, settled && !heldRisen.length ? 'go' : 'hold', Pold)
  }
  // per-tile rules (the table's tiles take a class only): the deal's flight from the deck and the flips' stagger
  const tileCss = ageDeal && deck
    ? dealTiles.map((i, k) => { const c = tileCentre(i); return c ? `[data-tile="${i}"] .pg-7w-deal{--7w-delay:${dealBase + k * DEAL_TILE}ms;--7w-from-x:${Math.round(deck.x - c.x)}px;--7w-from-y:${Math.round(deck.y - c.y)}px}` : '' }).join('')
    : settled && seq ? seq.flipped.map((i, k) => `[data-tile="${i}"] .pg-7w-flip{--7w-k:${Math.min(3, k)}}`).join('') : ''
  const dealMs = DEAL_TILE * dealTiles.length + DEAL_FRONT * openNow.length + DEAL_FLY + 120
  const cin = moments[0]?.cinema
  const showFx = !!seq && camera === 'table'

  return (
    <>
      <div className={`${seq ? 'pg-7w-seq' : ''} ${skipping ? 'pg-7w-skip' : ''}`} style={{ ['--7w-at' as string]: `${seq?.t.showMs ?? 0}ms` } as CSSProperties}>
      <NileTable
        age={gs.age} code={gs.roomCode}
        you={citySummary(gs, myPlayerId, myPlayerId)} them={citySummary(gs, themId, myPlayerId)}
        yourCards={cards(me.city)} theirCards={cards(them.city)}
        yourWonders={built(me.wonders)} theirWonders={built(them.wonders)}
        slots={slots} pawn={dir * gs.pawn}
        tokens={seq ? seq.tokensBefore : gs.militaryTokens.map(t => ({ ...t, at: dir * t.at }))}
        tokenClass={seq && seq.tokensLost.length ? { at: seq.tokensLost[0], className: 'pg-7w-token' } : undefined}
        pawnClass={seq && seq.pawnFrom !== dir * gs.pawn ? 'pg-7w-pawn' : undefined} pawnFrom={seq?.pawnFrom}
        warPeek={(!!seq && (clock.peek || (!!seq.t.linger && skipping))) || warHold} pawnDelay={seq?.t.pawnAt} tokenDelay={seq?.t.tokenAt}
        warPeekMs={seq && seq.t.peek && !seq.t.linger ? seq.t.peek[1] - seq.t.peek[0] : undefined}
        treeRows={treeRows} hidden={ageHeld} holdDown={seq && clock.holdFlip ? seq.flipped : undefined} wonderCoins={wonderCoins}
        frontClass={frontClass} frontStyle={frontStyle}
        youStatusClass={seq?.coins.you ? 'pg-7w-bump' : undefined} themStatusClass={seq?.coins.them ? 'pg-7w-bump' : undefined}
        yourTurn={yourTurn} prompt={prompt} moveLabel={gs.pending && gs.pending.for === myPlayerId ? 'Your choice' : undefined}
        playing={!!seq || !!ageChange || moments.length > 0} onWonder={setReadWonder}
        lifted={lifted ?? undefined} reveal={reveal} liftClosing={closing}
        onSlot={i => { if (closing) return; setLifted(i); setWonderStep(false); setChosenWonder(null) }}
        onCity={who => setCamera(c => (c === who ? 'table' : who))}
        prevAge={ageChange && ageChange.from !== gs.age ? ageChange.from : undefined}
        backdropClass={ageChange && ageChange.from !== gs.age ? (ageChange.started ? 'pg-7w-age-in' : 'pg-7w-ageheld') : undefined}
        mapClass={ageDeal ? () => 'pg-7w-deal' : seq && settled ? (i => (seq.flipped.includes(i) ? 'pg-7w-flip' : undefined)) : undefined}
        onMenu={() => setMenu(true)}
        youTrade={tradeList(gs, myPlayerId)} themTrade={tradeList(gs, themId)} onReadCard={id => { setReadClosing(false); setReadCard(id) }}
        onTree={onTree} treeOut={treeCard && treeRead ? treeRead.i : undefined}
        progress={tokens} onToken={setReadToken}
        full={<>
          <GeoSync to={geo} />
          {tileCss && <style>{tileCss}</style>}
          {ageDeal && deck && <Deck x={deck.x} y={deck.y} ms={dealMs + 200} />}
          {full}
          {treeCard && treeRead && <TreeRead key={treeRead.i} age={gs.age} slots={slots} i={treeRead.i} card={treeCard}
            line={treeCovering ? `Still under ${treeCovering} card${treeCovering === 1 ? '' : 's'}.` : 'Nothing is over it.'} onClosed={() => setTreeRead(null)} />}
          {seq && CARDS[seq.cardId] && <TakeShow key={seq.n} seq={seq} mine={seq.actor === myPlayerId} t={seq.t} from={seq.from} card={CARDS[seq.cardId]}
            who={seq.actor === myPlayerId ? 'You' : shortName(gs.players[seq.actor]?.name ?? 'They')} wonder={seq.wonderId ? WONDERS[seq.wonderId] : undefined} theirName={theirName}
            cost={seq.actor === myPlayerId && !seq.wonderId ? liftCost.current : undefined} />}
          {readCard && CARDS[readCard] && <NileLift key={readCard} card={CARDS[readCard]} readOnly theirName={theirName} closing={readClosing}
            onBack={() => setReadClosing(true)} onClosed={() => { setReadCard(null); setReadClosing(false) }} />}
          {camera !== 'table' && cityOf(camera === 'you' ? myPlayerId : themId, camera)}
          {readToken && tokens.length > 0 && <NileTokenSheet tokens={tokens} tapped={readToken} onClose={() => setReadToken(null)} />}
          {reading}
          {watched?.stage === 'fly' && watched.from && watched.to && <TokenFly key={watched.n} id={watched.id} from={watched.from} to={watched.to} />}
        </>}
      >
        {overlay}
        {/* the skip layers are the table's: over a city they'd swallow its scroll */}
        {showFx && <button type="button" data-sfx="skip" aria-label="Skip" onClick={() => setSkipping(true)}
          style={{ position: 'absolute', inset: 0, zIndex: 32, background: 'transparent', border: 0, padding: 0 }} />}
        {pairShown && !seq && <Cinema key={`pair${pairN}`} cinema="pair" pick={pairShown} text={{ you: shortName(me.name), them: theirName }} onDone={() => { pairRef.current = null; setPairN(n => n + 1) }} />}
        {moments.length > 0 && !seq && cin && (
          <Cinema key={moments[0].n} cinema={cin} text={{ you: shortName((moments[0].by === 'them' ? them : me).name), them: shortName((moments[0].by === 'them' ? me : them).name), ...(moments[0].coinLoss ? { coinLoss: moments[0].coinLoss } : {}) }} onDone={endCinema} onLeave={leaveCinema} enter={enterOf(moments[0])} pick={moments[0].symbol ? { tokens: [], symbol: moments[0].symbol } : undefined} />
        )}
        {moments.length > 0 && !seq && !cin && (
          <>
            <Moment key={moments[0].n} className="pg-7w-announce" style={{ top: '36%' }} title={moments[0].title} line={moments[0].line} tone={moments[0].tone} />
            {camera === 'table' && <button type="button" data-sfx="skip" aria-label="Skip" onClick={() => setMoments([])}
              style={{ position: 'absolute', inset: 0, zIndex: 31, background: 'transparent', border: 0, padding: 0 }} />}
          </>
        )}
      </NileTable>
      </div>
      <DuelMenu game={game} open={menu} setOpen={setMenu} />
    </>
  )
}

/** Keeps the table's geometry where the screen's front-row re-flow can read it (it is drawn inside the table's provider). */
function GeoSync({ to }: { to: MutableRefObject<TablePlan | null> }) {
  to.current = useTableGeo()
  return null
}

/** The deck the Age's cards are dealt from: three card backs stacked at the deck point, gone once the deal is over. */
function Deck({ x, y, ms }: { x: number; y: number; ms: number }) {
  return (
    <div aria-hidden style={{ position: 'absolute', left: x - 24, top: y - 34, width: 48, height: 68, pointerEvents: 'none', zIndex: 5, animation: `pg-7w-deck ${ms}ms ease-out both` }}>
      {[2, 1, 0].map(k => (
        <span key={k} style={{ position: 'absolute', inset: 0, transform: `translate(${k * 2}px, ${-k * 2}px) rotate(${(k - 1) * 3}deg)`, borderRadius: 7, background: 'linear-gradient(160deg,#4a2a6a,#241036)', border: '1.5px solid #ffd58a', boxShadow: '0 4px 10px #0008' }} />
      ))}
    </div>
  )
}

/** Plays each timed cue at its time (those at 0 at once). Returns the timers, for the effect to clear. */
function playCues(list: TimedCue[]): number[] {
  const ids: number[] = []
  for (const c of list) {
    if (c.at <= 0) playCue('duel', c.cue)
    else ids.push(window.setTimeout(() => playCue('duel', c.cue), c.at))
  }
  return ids
}
