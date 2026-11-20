import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Age, Card, DuelState, Wonder } from '../types/duel'
import { NileTable } from '../components/duel/nile/NileTable'
import { LiftView, WonderReadPanel } from '../components/duel/Lift'
import { TokensPanel } from '../components/duel/Views'
import { NileCardPick as CardPickPanel, NileProgress as ProgressPanel, NileStarter, NileWonderPick } from '../components/duel/nile/screens'
import { Moment } from '../components/duel/Scene'
import { useTableGeo } from '../components/duel/Play'
import { CityView } from '../components/duel/CityView'
import { LIFT_CAPTION } from '../components/duel/Faces'
import { NILE_RATIO } from '../components/duel/nile/CardFace'
import { planLift } from '../components/duel/liftLayout'
import type { CostView } from '../components/duel/view'
import { CARDS, PROGRESS, WONDERS } from '../data/duelCards'
import {
  buildFromDiscard, buildWonder, cardPrice, chooseProgress, chooseStarter, citySummary, constructCard, costViewOf,
  destroyCard, discardCard, discardValue, duelPatch, opponentOf, revealsIfTaken, scoreFor, shortName, slotViews, wonderOpen, wonderPrice,
} from '../utils/duelLogic'
import { DuelMenu } from './DuelMenu'
import { TreeRead } from '../components/duel/TreeRead'
import { Cinema, markWatched } from '../components/duel/nile/Cinema'
import { momentsBetween, openingMoment } from './duelMoments'
import type { MomentSpec } from './duelMoments'
import { Ghost, liftFrom, sequenceBetween, SEQUENCE_MS } from './duelSequence'
import type { Sequence } from './duelSequence'

/** A moment's whole life on screen (pg-7w-announce, 1.2 s), then the next. */
const MOMENT_MS = 1250
/** The new Age's light fading in over the old (pg-7w-age, 0.9 s), then the deal. */
const AGE_CHANGE_MS = 1300
/** The lift's put-back, played in reverse before the card returns to the row (pg-7w-lift, 380 ms). */
const PUTBACK_MS = 380

type GameHook = ReturnType<typeof useGame>

/**
 * 7 Wonders Duel's table (HANDOFF_SEVENWONDERS.md §3, §9 step 6), still: no motion yet (step 10). Top to bottom:
 * their status and skyline, the front line, the map of the structure, the prompt, the cards you can take (large),
 * your skyline and status. Tapping a card lifts it with its price and the three choices; "A Wonder…" lists your
 * Wonders with what each costs you now. The choices a move can call for (a progress token, a card to discard or to
 * build from the pile, who starts the next Age) open as panels for the player making them; the moments and the
 * Age change come in step 8. Tapping a status plate moves the camera to that city (`CityView`, step 7).
 *
 * Moments (step 8): after each change, `momentsBetween` says what deserves announcing (a Wonder built, a science pair,
 * coins lost at the front, one step from a win, the seventh Wonder, a new Age). They show one at a time; a tap skips
 * them all. A choice panel waits until they've shown. A new Age fades its light in over the old and deals its cards.
 *
 * Motion (step 10): a tapped card lifts from its place in the row and its price builds line by line, then the
 * buttons; Put it back runs the lift in reverse. After any move, either player's, `sequenceBetween` replays what it
 * did one thing at a time (duelSequence.tsx): the card leaves for the city, the discard pile or a Wonder, its
 * building rises, the coin plates bump, the pawn steps and a token goes, uncovered cards turn over and rise into the
 * row. The other player's move opens with a banner naming it. A tap skips the sequence; the moments follow it.
 */
export function DuelGameScreen({ game, opening }: { game: GameHook; opening?: boolean }) {
  const { duelGameState: gs, myPlayerId, updateRoomPaths } = game
  const [lifted, setLifted] = useState<number | null>(null)
  const [wonderStep, setWonderStep] = useState(false)
  const [chosenWonder, setChosenWonder] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | undefined>()
  const [starter, setStarter] = useState<'you' | 'them' | undefined>()
  const [menu, setMenu] = useState(false)
  // the camera: the table, or a city (yours below the table, theirs beyond the horizon)
  const [camera, setCamera] = useState<'table' | 'you' | 'them'>('table')
  const [busy, setBusy] = useState(false)
  const [moments, setMoments] = useState<(MomentSpec & { n: number })[]>(() => (opening ? [{ ...openingMoment(), n: 0 }] : []))
  const [ageChange, setAgeChange] = useState<{ from: Age; n: number } | null>(null)
  const [seq, setSeq] = useState<(Sequence & { n: number }) | null>(null)
  const [skipping, setSkipping] = useState(false)
  const [closing, setClosing] = useState(false)
  // a card read from the tree (its Age, as a new Age reuses the slot numbers)
  const [treeRead, setTreeRead] = useState<{ age: Age; i: number } | null>(null)
  // the progress token tapped beside the tree: the panel shows them all, this one ringed
  const [readToken, setReadToken] = useState<string | null>(null)
  // a Wonder read in full (from a city, or from the Build a Wonder panel)
  const [readWonder, setReadWonder] = useState<string | null>(null)
  const prevRef = useRef<DuelState | null>(null)
  const counter = useRef(0)
  useEffect(() => {
    const prev = prevRef.current
    prevRef.current = gs
    if (!prev || !gs) return
    const run = sequenceBetween(prev, gs, myPlayerId)
    if (run) { setSkipping(false); setSeq({ ...run, n: ++counter.current }) }
    const found = momentsBetween(prev, gs, myPlayerId)
    if (found.length) setMoments(q => [...q, ...found.map(m => ({ ...m, n: ++counter.current }))])
    if (prev.age !== gs.age) setAgeChange({ from: prev.age, n: ++counter.current })
  }, [gs, myPlayerId])
  useEffect(() => {
    if (!seq) return
    const t = window.setTimeout(() => { setSeq(null); setSkipping(false) }, skipping ? 60 : SEQUENCE_MS)
    return () => window.clearTimeout(t)
  }, [seq, skipping])
  useEffect(() => {
    if (!closing) return
    const t = window.setTimeout(() => { setLifted(null); setClosing(false) }, PUTBACK_MS)
    return () => window.clearTimeout(t)
  }, [closing])
  useEffect(() => {
    if (!moments.length || seq || moments[0].cinema) return
    const t = window.setTimeout(() => setMoments(q => q.slice(1)), MOMENT_MS)
    return () => window.clearTimeout(t)
  }, [moments, seq])
  useEffect(() => {
    if (!ageChange) return
    const t = window.setTimeout(() => setAgeChange(null), AGE_CHANGE_MS)
    return () => window.clearTimeout(t)
  }, [ageChange])
  const room = gs?.roomCode
  useEffect(() => { if (room) markWatched(room) }, [room])
  const endCinema = useCallback(() => setMoments(q => q.slice(1)), [])
  if (!gs || !gs.players[myPlayerId]) return null

  const themId = opponentOf(gs, myPlayerId)
  const me = gs.players[myPlayerId], them = gs.players[themId]
  const theirName = shortName(them.name)
  const yourTurn = gs.turn === myPlayerId && !gs.pending
  const cards = (ids: string[]) => ids.map(id => CARDS[id]).filter(Boolean) as Card[]
  const built = (ws: typeof me.wonders) => ws.filter(w => w.builtWith).map(w => WONDERS[w.wonderId]).filter(Boolean) as Wonder[]
  const slots = slotViews(gs, myPlayerId).map(s => (s.index === lifted ? { ...s, selected: true } : s))
  // the pawn and the tokens from this player's side: positive is towards their capital
  const dir = myPlayerId === gs.seatOrder[0] ? 1 : -1

  async function save(next: DuelState | null) {
    if (!gs || !next || busy) return
    setBusy(true)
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

  // ── the cities the camera moves to ───────────────────────────────────────────────────────────────
  // both cities open as a sheet under the header (the Back button on top), so the layout side is always 'you'
  const cityOf = (pid: string, _side: 'you' | 'them') => {
    const p = gs.players[pid]
    const sum = citySummary(gs, pid, myPlayerId)
    const score = scoreFor(gs, pid)
    return (
      <CityView city={sum} side="you" cards={cards(p.city)} progress={p.progress.map(id => PROGRESS[id]).filter(Boolean)}
        wonders={p.wonders.filter(w => WONDERS[w.wonderId]).map(w => {
          const open = !w.builtWith && wonderOpen(gs, pid, w.wonderId)
          return { wonder: WONDERS[w.wonderId], state: w.builtWith ? 'built' : open ? 'open' : 'out',
            cost: open && pid === myPlayerId ? costViewOf(gs, pid, wonderPrice(gs, pid, w.wonderId)) : null }
        })}
        points={[['Points', score.total], ['Blue', score.blue], ['Shields', sum.shields], ['Coins', p.coins]]}
        onBack={() => setCamera('table')} onReadWonder={setReadWonder} />
    )
  }

  // ── a Wonder read in full ───────────────────────────────────────────────────────────────────────
  let reading: ReactNode = null
  const readOwner = readWonder ? gs.seatOrder.find(pid => gs.players[pid]?.wonders.some(w => w.wonderId === readWonder)) : undefined
  if (readWonder && WONDERS[readWonder] && readOwner) {
    const w = gs.players[readOwner].wonders.find(x => x.wonderId === readWonder)!
    const open = !w.builtWith && wonderOpen(gs, readOwner, readWonder)
    reading = <WonderReadPanel wonder={WONDERS[readWonder]} theirName={theirName}
      state={w.builtWith ? 'built' : open ? 'open' : 'out'} owner={readOwner === myPlayerId ? 'Yours' : `${theirName}’s`}
      cost={open && readOwner === myPlayerId ? costViewOf(gs, myPlayerId, wonderPrice(gs, myPlayerId, readWonder)) : null}
      onClose={() => setReadWonder(null)} />
  }

  // ── a card or token read from beside the front row ──────────────────────────────────────────────
  const onTree = (i: number) => {
    if (closing || lifted !== null) return
    // a card you can take is the front row's: it lifts from there, as if you'd tapped it there
    if (yourTurn && slots[i]?.accessible) { setLifted(i); setWonderStep(false); setChosenWonder(null) }
    else setTreeRead({ age: gs.age, i })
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
      <Lifted cost={costViewOf(gs, myPlayerId, price)} hint={!!revealsIfTaken(gs, lifted)} render={(P, top, bottom, cardWidth, compact, tight) => <LiftView
        top={top} bottom={bottom} cardWidth={cardWidth} compact={compact} tight={tight}
        cardClass={closing ? 'pg-7w-putback' : 'pg-7w-lift'}
        cardStyle={liftFrom(P, slots.filter(x => x.accessible && !x.taken).map(x => x.index), lifted, top, cardWidth)}
        rowClass={() => 'pg-7w-row'} buttonsClass="pg-7w-buttons" closing={closing}
        card={liftedCard} cost={costViewOf(gs, myPlayerId, price)} theirName={theirName} chainCard={chainCard}
        discardCoins={discardValue(gs, myPlayerId)}
        anyWonder={openWonders.some(w => costViewOf(gs, myPlayerId, wonderPrice(gs, myPlayerId, w.wonderId)).kind !== 'short')}
        onBuild={() => save(constructCard(gs, myPlayerId, lifted))}
        onDiscard={() => save(discardCard(gs, myPlayerId, lifted))}
        onWonder={() => setWonderStep(true)}
        onBack={() => setClosing(true)}
        hint={revealsIfTaken(gs, lifted) ? `Taking it turns over ${revealsIfTaken(gs, lifted)} card${revealsIfTaken(gs, lifted) === 1 ? '' : 's'}.` : undefined}
      />} />
    )
  }

  // ── a choice a move called for (only the player making it sees the panel) ───────────────────────
  const pend = gs.pending
  if (pend && pend.for === myPlayerId && !moments.length && !seq) {
    if (pend.kind === 'progress' || pend.kind === 'progressFromBox') {
      overlay = <ProgressPanel
        title={pend.kind === 'progress' ? 'A pair of symbols' : 'The Great Library'}
        line={pend.kind === 'progress' ? 'Two of the same science symbol: take a progress token.' : 'Take one of these three progress tokens.'}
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
  }

  return (
    <>
      <div className={skipping ? 'pg-7w-skip' : undefined}>
      <NileTable
        age={gs.age} code={gs.roomCode}
        you={citySummary(gs, myPlayerId, myPlayerId)} them={citySummary(gs, themId, myPlayerId)}
        yourCards={cards(me.city)} theirCards={cards(them.city)}
        yourWonders={built(me.wonders)} theirWonders={built(them.wonders)}
        slots={slots} pawn={dir * gs.pawn}
        tokens={seq ? seq.tokensBefore : gs.militaryTokens.map(t => ({ ...t, at: dir * t.at }))}
        tokenClass={seq && seq.tokensLost.length ? { at: seq.tokensLost[0], className: 'pg-7w-token' } : undefined}
        pawnClass={seq && seq.pawnFrom !== dir * gs.pawn ? 'pg-7w-pawn' : undefined} pawnFrom={seq?.pawnFrom}
        buildingClass={id => (seq && id === seq.built ? 'pg-7w-build' : undefined)}
        frontClass={i => (seq?.risen.includes(i) ? 'pg-7w-rise' : undefined)}
        youStatusClass={seq?.coins.you ? 'pg-7w-bump' : undefined} themStatusClass={seq?.coins.them ? 'pg-7w-bump' : undefined}
        yourTurn={yourTurn} prompt={prompt} moveLabel={gs.pending && gs.pending.for === myPlayerId ? 'Your choice' : undefined}
        playing={!!seq || !!ageChange || moments.length > 0} onWonder={setReadWonder}
        lifted={lifted ?? undefined} reveal={reveal} liftClosing={closing}
        onSlot={i => { if (closing) return; setLifted(i); setWonderStep(false); setChosenWonder(null) }}
        camera={camera} onCity={who => setCamera(c => (c === who ? 'table' : who))}
        prevAge={ageChange?.from} backdropClass={ageChange ? 'pg-7w-age-in' : undefined} mapClass={ageChange ? () => 'pg-7w-deal' : seq ? (i => (seq.flipped.includes(i) ? 'pg-7w-flip' : undefined)) : undefined}
        yourCity={cityOf(myPlayerId, 'you')} theirCity={cityOf(themId, 'them')}
        onMenu={() => setMenu(true)}
        onTree={onTree} treeOut={treeCard && treeRead ? treeRead.i : undefined}
        progress={tokens} onToken={setReadToken}
        full={<>
          {full}
          {treeCard && treeRead && <TreeRead key={treeRead.i} age={gs.age} slots={slots} i={treeRead.i} card={treeCard}
            line={treeCovering ? `Still under ${treeCovering} card${treeCovering === 1 ? '' : 's'}.` : 'Nothing is over it.'} onClosed={() => setTreeRead(null)} />}
          {seq && <Ghost key={seq.n} seq={seq} me={myPlayerId} />}
        </>}
      >
        {overlay}
        {readToken && tokens.length > 0 && <TokensPanel tokens={tokens} tapped={readToken} onClose={() => setReadToken(null)} />}
        {reading}
        {seq && seq.actor !== myPlayerId && (
          <Banner key={'b' + seq.n}>{theirName} {seq.what === 'construct' ? 'builds' : seq.what === 'discard' ? 'discards' : 'builds a Wonder with'} {CARDS[seq.cardId]?.name ?? 'a card'}</Banner>
        )}
        {/* the skip layers are the table's: over a city they'd swallow its scroll */}
        {seq && camera === 'table' && <button type="button" aria-label="Skip" onClick={() => setSkipping(true)}
          style={{ position: 'absolute', inset: 0, zIndex: 32, background: 'transparent', border: 0, padding: 0 }} />}
        {moments.length > 0 && !seq && moments[0].cinema && (
          <Cinema key={moments[0].n} cinema={moments[0].cinema} text={{ you: shortName(me.name), them: shortName(them.name) }} onDone={endCinema} />
        )}
        {moments.length > 0 && !seq && !moments[0].cinema && (
          <>
            <Moment key={moments[0].n} className="pg-7w-announce" style={{ top: '36%' }} title={moments[0].title} line={moments[0].line} tone={moments[0].tone} />
            {camera === 'table' && <button type="button" aria-label="Skip" onClick={() => setMoments([])}
              style={{ position: 'absolute', inset: 0, zIndex: 31, background: 'transparent', border: 0, padding: 0 }} />}
          </>
        )}
      </NileTable>
      </div>
      <DuelMenu game={game} open={menu} setOpen={setMenu} />
    </>
  )
}

/** "Priya builds …": under their plate, over the top of the tree, so it never covers a plate's name or coins. */
function Banner({ children }: { children: ReactNode }) {
  const P = useTableGeo()
  return (
    <div className="pg-7w-banner" role="status"
      style={{ position: 'absolute', left: 16, right: 16, top: P.theirStatus.y + P.theirStatus.h + 6 - P.inset.top, zIndex: 25, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <span style={{ padding: '6px 14px', borderRadius: 999, background: 'rgba(33,26,25,.92)', color: '#F6EEDD', fontWeight: 700, fontSize: 16, textAlign: 'center' }}>{children}</span>
    </div>
  )
}

/**
 * The lifted card over the whole table: its content starts under their plate (never over her name and coins), clear of
 * the home indicator, and the card as large as the room allows (96 to 236 px wide), leaving space for the price and
 * the buttons. A short phone gets tighter price lines and buttons (`compact`).
 */
function Lifted({ render, cost, hint }: { render: (P: ReturnType<typeof useTableGeo>, top: number, bottom: number, cardWidth: number, compact: boolean, tight: boolean) => ReactNode; cost: CostView; hint: boolean }) {
  const P = useTableGeo()
  const top = P.theirStatus.y + P.theirStatus.h + 6, bottom = P.inset.bottom + 12
  // the price box and the buttons are sized from this very cost (a guild's four-line box), so every control stays on screen
  const plan = planLift(P.H - top - bottom, P.W - 64, cost, hint, LIFT_CAPTION, NILE_RATIO)
  return <div style={{ position: 'absolute', inset: 0, zIndex: 35 }}>{render(P, top, bottom, plan.cardWidth, plan.compact, plan.tight)}</div>
}
