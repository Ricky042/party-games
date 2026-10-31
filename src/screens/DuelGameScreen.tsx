import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Age, Card, DuelState, Wonder } from '../types/duel'
import { FrontRowTable } from '../components/duel/Play'
import { LiftView, WonderPlaque, WonderReadPanel } from '../components/duel/Lift'
import { CardPickPanel, ProgressPanel, StarterPanel } from '../components/duel/Views'
import { Btn, Moment, Panel } from '../components/duel/Scene'
import { useTableGeo } from '../components/duel/Play'
import { CityView } from '../components/duel/CityView'
import { CARDS, PROGRESS, WONDERS } from '../data/duelCards'
import {
  buildFromDiscard, buildWonder, cardPrice, chooseProgress, chooseStarter, citySummary, constructCard, costViewOf,
  destroyCard, discardCard, discardValue, duelPatch, opponentOf, revealsIfTaken, scoreFor, slotViews, wonderOpen, wonderPrice,
} from '../utils/duelLogic'
import { DuelMenu } from './DuelMenu'
import { TreeRead } from '../components/duel/TreeRead'
import { ProgressBadge } from '../components/duel/CityView'
import { boxIn } from '../components/lotr/motion'
import type { Box } from '../components/lotr/motion'
import { momentsBetween } from './duelMoments'
import type { MomentSpec } from './duelMoments'
import { Ghost, liftFrom, liftFromBox, sequenceBetween, SEQUENCE_MS } from './duelSequence'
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
export function DuelGameScreen({ game }: { game: GameHook }) {
  const { duelGameState: gs, myPlayerId, updateRoomPaths } = game
  const [lifted, setLifted] = useState<number | null>(null)
  const [wonderStep, setWonderStep] = useState(false)
  const [chosenWonder, setChosenWonder] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | undefined>()
  const [menu, setMenu] = useState(false)
  // the camera: the table, or a city (yours below the table, theirs beyond the horizon)
  const [camera, setCamera] = useState<'table' | 'you' | 'them'>('table')
  const [busy, setBusy] = useState(false)
  const [moments, setMoments] = useState<(MomentSpec & { n: number })[]>([])
  const [ageChange, setAgeChange] = useState<{ from: Age; n: number } | null>(null)
  const [seq, setSeq] = useState<(Sequence & { n: number }) | null>(null)
  const [skipping, setSkipping] = useState(false)
  const [closing, setClosing] = useState(false)
  // a card read from the tree (its Age, as a new Age reuses the slot numbers), and where a card lifted from there starts
  const [treeRead, setTreeRead] = useState<{ age: Age; i: number } | null>(null)
  const [liftBox, setLiftBox] = useState<Box | null>(null)
  // a progress token read in full, from beside the tree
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
    if (!moments.length || seq) return
    const t = window.setTimeout(() => setMoments(q => q.slice(1)), MOMENT_MS)
    return () => window.clearTimeout(t)
  }, [moments, seq])
  useEffect(() => {
    if (!ageChange) return
    const t = window.setTimeout(() => setAgeChange(null), AGE_CHANGE_MS)
    return () => window.clearTimeout(t)
  }, [ageChange])
  if (!gs || !gs.players[myPlayerId]) return null

  const themId = opponentOf(gs, myPlayerId)
  const me = gs.players[myPlayerId], them = gs.players[themId]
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
    : them.connected === false ? `${them.name} is away · waiting for them`
    : `${them.name} is choosing…`

  // ── the cities the camera moves to ───────────────────────────────────────────────────────────────
  const cityOf = (pid: string, side: 'you' | 'them') => {
    const p = gs.players[pid]
    const sum = citySummary(gs, pid, myPlayerId)
    const score = scoreFor(gs, pid)
    return (
      <CityView city={sum} side={side} cards={cards(p.city)} progress={p.progress.map(id => PROGRESS[id]).filter(Boolean)}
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
    reading = <WonderReadPanel wonder={WONDERS[readWonder]} theirName={them.name}
      state={w.builtWith ? 'built' : open ? 'open' : 'out'} owner={readOwner === myPlayerId ? 'Yours' : `${them.name}’s`}
      cost={open && readOwner === myPlayerId ? costViewOf(gs, myPlayerId, wonderPrice(gs, myPlayerId, readWonder)) : null}
      onClose={() => setReadWonder(null)} />
  }

  // ── a card or token read from beside the front row ──────────────────────────────────────────────
  const onTree = (i: number, el: HTMLElement) => {
    if (closing || lifted !== null) return
    if (yourTurn && slots[i]?.accessible) {
      setLiftBox(boxIn(el.closest('.pg-7w-camera')?.parentElement as HTMLElement | null, el))
      setLifted(i); setWonderStep(false); setChosenWonder(null)
    } else setTreeRead({ age: gs.age, i })
  }
  const treeSlot = treeRead && treeRead.age === gs.age ? gs.structure[treeRead.i] : null
  const treeCard = treeRead && treeSlot && treeSlot.faceUp && !treeSlot.taken ? CARDS[treeSlot.cardId] : null
  const treeCovering = treeSlot ? treeSlot.coveredBy.filter(j => !gs.structure[j].taken).length : 0
  const tokens = gs.progressOnBoard.map(id => PROGRESS[id]).filter(Boolean)
  const tokenRead = readToken ? PROGRESS[readToken] : null
  const tokenWords = tokenRead?.effects.find(e => e.kind === 'text')

  // ── the lifted card ─────────────────────────────────────────────────────────────────────────────
  let overlay: ReactNode = null
  // the lifted card goes over the whole screen, dimming it edge to edge
  let full: ReactNode = null
  if (liftedCard && lifted !== null && yourTurn && camera === 'table') {
    const price = cardPrice(gs, myPlayerId, liftedCard)
    const chainCard = price.chain ? cards(me.city).find(c => c.chainTo === price.chain)?.name : undefined
    if (wonderStep) overlay = (
      <Panel title="Build a Wonder" onClose={() => { setWonderStep(false); setChosenWonder(null) }}
        footer={<Btn kind="primary" disabled={!chosenWonder || busy}
          label={chosenWonder ? `Build ${WONDERS[chosenWonder].name.replace(/^The /, '')}` : 'Choose a Wonder'}
          onClick={() => chosenWonder && save(buildWonder(gs, myPlayerId, lifted, chosenWonder, Math.random))} />}>
        <p style={{ margin: '0 0 10px' }}>{liftedCard.name} goes under it, face down.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {me.wonders.map(w => {
            const wonder = WONDERS[w.wonderId]
            if (!wonder) return null
            const open = wonderOpen(gs, myPlayerId, w.wonderId)
            const cost = open ? costViewOf(gs, myPlayerId, wonderPrice(gs, myPlayerId, w.wonderId)) : null
            const can = open && cost?.kind !== 'short'
            return <WonderPlaque key={w.wonderId} wonder={wonder} width="100%" cost={cost}
              state={w.builtWith ? 'built' : w.out || !open ? 'out' : 'open'} selected={chosenWonder === w.wonderId}
              onClick={can ? () => setChosenWonder(w.wonderId) : undefined} onRead={() => setReadWonder(w.wonderId)} />
          })}
        </div>
      </Panel>
    )
    else full = (
      <Lifted render={(P, top, bottom, cardWidth) => <LiftView
        top={top} bottom={bottom} cardWidth={cardWidth}
        cardClass={closing ? 'pg-7w-putback' : 'pg-7w-lift'}
        cardStyle={liftBox ? liftFromBox(P, liftBox, top, cardWidth) : liftFrom(P, slots.filter(x => x.accessible && !x.taken).map(x => x.index), lifted, top, cardWidth)}
        rowClass={() => 'pg-7w-row'} buttonsClass="pg-7w-buttons" closing={closing}
        card={liftedCard} cost={costViewOf(gs, myPlayerId, price)} theirName={them.name} chainCard={chainCard}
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
      overlay = <CardPickPanel title="Discard one of theirs" line={`Choose one of ${them.name}’s cards to put on the discard pile.`}
        cards={cards(pend.options)} picked={picked} onPick={setPicked} action={c => `Discard their ${c.name}`}
        onAct={() => picked && save(destroyCard(gs, myPlayerId, picked))} />
    } else if (pend.kind === 'fromDiscard') {
      overlay = <CardPickPanel title="From the discard pile" line="Build one of these for free."
        cards={cards(pend.options)} picked={picked} onPick={setPicked} action={c => `Build ${c.name}`}
        onAct={() => picked && save(buildFromDiscard(gs, myPlayerId, picked))} />
    } else if (pend.kind === 'chooseStarter') {
      const behind = gs.pawn !== 0
      overlay = <StarterPanel age={(gs.age + 1) as 2 | 3} theirName={them.name}
        reason={behind ? 'You’re behind at the front, so you choose who starts the next Age.' : 'The front is level and you took the last card, so you choose.'}
        onYou={() => save(chooseStarter(gs, myPlayerId, myPlayerId, Math.random))}
        onThem={() => save(chooseStarter(gs, myPlayerId, themId, Math.random))} />
    }
  }

  return (
    <>
      <div className={skipping ? 'pg-7w-skip' : undefined}>
      <FrontRowTable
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
        yourTurn={yourTurn} prompt={prompt}
        lifted={lifted ?? undefined} reveal={reveal}
        onSlot={i => { if (closing) return; setLiftBox(null); setLifted(i); setWonderStep(false); setChosenWonder(null) }}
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
        {tokenRead && (
          <Panel title={tokenRead.name} onClose={() => setReadToken(null)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 8 }}>
              <ProgressBadge token={tokenRead} size={56} />
              <p style={{ margin: 0, fontSize: 16, lineHeight: '22px' }}>{tokenWords?.kind === 'text' ? tokenWords.text : tokenRead.short}</p>
            </div>
          </Panel>
        )}
        {reading}
        {seq && seq.actor !== myPlayerId && (
          <div key={'b' + seq.n} className="pg-7w-banner" role="status"
            style={{ position: 'absolute', left: 16, right: 16, top: 56, zIndex: 25, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
            <span style={{ padding: '6px 14px', borderRadius: 999, background: 'rgba(33,26,25,.92)', color: '#F6EEDD', fontWeight: 700, fontSize: 16 }}>
              {them.name} {seq.what === 'construct' ? 'builds' : seq.what === 'discard' ? 'discards' : 'builds a Wonder with'} {CARDS[seq.cardId]?.name ?? 'a card'}
            </span>
          </div>
        )}
        {seq && <button type="button" aria-label="Skip" onClick={() => setSkipping(true)}
          style={{ position: 'absolute', inset: 0, zIndex: 32, background: 'transparent', border: 0, padding: 0 }} />}
        {moments.length > 0 && !seq && (
          <>
            <Moment key={moments[0].n} className="pg-7w-announce" style={{ top: '36%' }} title={moments[0].title} line={moments[0].line} tone={moments[0].tone} />
            <button type="button" aria-label="Skip" onClick={() => setMoments([])}
              style={{ position: 'absolute', inset: 0, zIndex: 31, background: 'transparent', border: 0, padding: 0 }} />
          </>
        )}
      </FrontRowTable>
      </div>
      <DuelMenu game={game} open={menu} setOpen={setMenu} />
    </>
  )
}

/**
 * The lifted card over the whole table: its content clear of the notch and the home indicator, and the card as large
 * as the phone's height allows (196 to 280 px wide), leaving room for the price and the buttons.
 */
function Lifted({ render }: { render: (P: ReturnType<typeof useTableGeo>, top: number, bottom: number, cardWidth: number) => ReactNode }) {
  const P = useTableGeo()
  const top = P.inset.top + 56, bottom = P.inset.bottom + 12
  // under the card: the price (about 4 lines) and the buttons (Build, Discard and a Wonder, Put it back), with gaps
  const room = P.H - top - bottom - 170 - 172 - 24
  const cardWidth = Math.max(180, Math.min(280, Math.round(room / 1.3), P.W - 64))
  return <div style={{ position: 'absolute', inset: 0, zIndex: 35 }}>{render(P, top, bottom, cardWidth)}</div>
}
