import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Card, Choice, LotrPlayer, LotrState, Step, TokenPower } from '../types/lotr'
import { CARDS, RACES, REGIONS, REGION_NAMES } from '../data/lotrCards'
import {
  cardPrice, choose, discardCard, isAvailable, isPresent, lotrPatch, opponentOf, playAgain, playCard, raceSymbols, revealsIfTaken, takeLandmark, waitingFor,
} from '../utils/lotrLogic'
import { ConfirmRoomExit } from '../components/shared'
import { EMBER, Mark, RACE_MARK, REGION_MARK } from '../components/lotr/Parts'
import { Bowl, DangerStrip, FrontCardV2, Icon, MenuDots, PlayerBar, Road, Sky, Structure, Tabs, barInfo, findDanger, frontBadge, frontPh, frontPlan, miniPlan, ringOf, tableGeom } from '../components/lotr/TableV2'
import type { Cover, Danger, Lit, Tab } from '../components/lotr/TableV2'
import { useFrame } from '../components/lotr/frame'
import { CardFace, Count, Glyph, flameCol, sideLit } from '../components/lotr/Card'
import { CardReadV2, MenuV2, SoundSheetV2 } from '../components/lotr/ReadsV2'
import { ChoiceSheetV2, LookAway } from '../components/lotr/ChoicesV2'
import { RulesSheet } from '../components/lotr/Reads'
import { LandmarkReadV2, LandmarksView, MapTab, PlayedTab, TokenReadV2, ViewsList } from '../components/lotr/ViewsV2'
import { EndV2 } from '../components/lotr/EndV2'
import { ChapterOpening, OpeningV2 } from '../components/lotr/OpeningsV2'
import { dealDelays, dealMs, useBeatsV2 } from '../components/lotr/BeatsV2'
import { useLotrTurnSound } from '../components/lotr/LotrAudio'
import { RoadRead } from '../components/lotr/RoadV3'
import { BeatMapV2, BeatSheetV2 } from '../components/lotr/BeatSheetV2'
import { CatchUpV2, PopupV2 } from '../components/lotr/PopupsV2'
import { T, an, boxIn, layoutBoxIn, transient } from '../components/lotr/motion'
import type { Box } from '../components/lotr/motion'
import type { ReadPhase } from '../components/lotr/Sheet'
import { cardTitle } from '../components/lotr/view'

type GameHook = ReturnType<typeof useGame>

/** The front row as shown: available face-up cards, left to right; this beat's taken ones are gone. */
function shownFront(st: LotrState, gaps: number[]): number[] {
  return st.layout.map((s, i) => ({ s, i }))
    .filter(({ s, i }) => !gaps.includes(i) && isAvailable(st, i) && s.faceUp)
    .sort((a, b) => a.s.x - b.s.x || a.s.row - b.s.row)
    .map(({ i }) => i)
}

interface ReadState { id: number; i: number | null; card: Card; from: Box | null; phase: ReadPhase; covers?: Cover[] }

const sheetKey = (s: Step, st: LotrState) => `${s.kind}${st.steps.length}`

/**
 * Duel for Middle-earth's table, round 2 (final_A/lotr/v2: T1, O1, D1–D3, C1–C8, M1, P1, R1–R3, PP1, CU1, CH1–CH3,
 * E1–E5): the night sky carries the three ways to win, the opponent's bar sits on top and yours at the foot, the
 * chapter's layout and its front cards between. Tap a card to read it, and play or discard it there. Every move plays
 * as design's beats (components/lotr/BeatsV2.tsx).
 */
export function LotrGameScreen({ game, onSettled }: { game: GameHook; onSettled?: (settled: boolean) => void }) {
  const { lotrGameState: gs, myPlayerId: me, lotrAmHost, updateRoomPaths, leaveGame, closeRoom } = game
  const F = useFrame()
  const [tab, setTab] = useState<Tab>('table')
  const [read, setRead] = useState<ReadState | null>(null)
  // reads on their way out when another card was tapped: each finishes its own flight beside the new read
  const [flying, setFlying] = useState<ReadState[]>([])
  const readSeq = useRef(0)
  const [landmarkRead, setLandmarkRead] = useState<string | null>(null)
  const [tokenRead, setTokenRead] = useState<{ t: TokenPower; owner: string } | null>(null)
  const [menu, setMenu] = useState(false)
  const [soundOpen, setSoundOpen] = useState(false)
  const [tabMenu, setTabMenu] = useState(false)
  const [rules, setRules] = useState(false)
  const [roadRead, setRoadRead] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [showTable, setShowTable] = useState(false)
  // a choice lowered to look at the rest of the game; it's still waiting, with what's selected in it
  const [looking, setLooking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  // a choice sheet after its choice: lowering (M26), or held up until the beat's own pieces take its place (C4 → M13)
  const [leaving, setLeaving] = useState<{ step: Step; st: LotrState; key: string; hold?: boolean } | null>(null)
  // the round 1 sheets still in use (Landmarks, How to play, the views list) are placed on its 812 grid
  const top = (y: number) => `calc(var(--safe-top) + ${y - 47}px)`
  const rootRef = useRef<HTMLDivElement>(null)
  const shownDanger = useRef<Danger | null>(null)
  const dangerSeen = useRef<string | null>(null)
  // M27: switching tabs, the new view fades in rising (the user's call: design's 180 at 80 read as a blink on the phone)
  const viewEl = useRef<HTMLDivElement>(null)
  const firstTab = useRef(true)
  useLayoutEffect(() => {
    if (firstTab.current) { firstTab.current = false; return }
    // dropped once played: a held animation keeps the whole table in its own layer (on a phone, its art drew shifted)
    transient(an(viewEl.current, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, 0, 'slide'))
  }, [tab])

  // OP1 then CH1 when a game starts (M29, M30): no event announces it, so the screen plays it; a tap skips
  const fresh = !!gs && gs.phase === 'playing' && gs.chapter === 1 && gs.layout.every(sl => !sl.taken)
  // `cut`: chapter I's opening follows OP1 at once, with no fade that would show the table between them
  const [opening, setOpening] = useState<{ kind: 'op' | 'ch'; leaving?: boolean; cut?: boolean } | null>(() => (fresh ? { kind: 'op' } : null))
  // chapter I deals once its opening has gone, as the others do (the user's call)
  const [firstDeal, setFirstDeal] = useState(false)
  useEffect(() => {
    if (!firstDeal) return
    const t = window.setTimeout(() => setFirstDeal(false), T(dealMs(gs?.layout ?? [])))
    return () => clearTimeout(t)
  }, [firstDeal]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── the beats ────────────────────────────────────────────────────────────────────────────────────
  // a read, a menu or the opening and its deal hold them: the other player's first move waits until they've gone
  const reading = (read != null && read.phase === 'open') || !!landmarkRead || !!tokenRead || menu || soundOpen || rules || tabMenu || roadRead || !!opening || firstDeal
  const view = tab === 'map' ? 'map' : tab !== 'table' || reading ? 'away' : 'table'
  const beats = useBeatsV2({ gs, me, rootRef, view, F })
  const { shown, pieces, busy: beating } = beats
  useLotrTurnSound(gs, me, beating)

  const them = gs ? opponentOf(gs, me) : ''
  const live = !!gs && gs.phase === 'playing' && gs.turn === me && gs.steps.length === 0
  const step = gs && !beating ? waitingFor(gs, me) : null
  const lookingAround = looking && !!step
  // the other player's Alliance tokens, on this phone too (the user's call): the window while they choose, then what they
  // kept. It stays up through the moment between their answer arriving and the beat that shows it.
  const liveTokens = gs?.phase === 'playing' && !beating && gs.steps[0]?.kind === 'tokens' && gs.steps[0].by === them ? gs.steps[0] : null
  const watchBridge = useRef<Step | null>(null)
  if (beats.keeping || looking || !(liveTokens || beating)) watchBridge.current = null
  else if (liveTokens) watchBridge.current = liveTokens
  const watchStep: Step | null = beats.keeping ? { kind: 'tokens', by: beats.keeping.by, options: beats.keeping.options }
    : tab === 'table' || looking ? liveTokens ?? watchBridge.current : null
  const watchAway = looking && !!liveTokens && !beats.keeping
  useEffect(() => { if (beats.keeping) setLooking(false) }, [beats.keeping])
  // looking around, it's still your move: the table doesn't read as the opponent's turn
  const shownMyTurn = shown.myTurn ?? (live || lookingAround)
  // the table as the beats have it so far: the layout, the chapter, each player's cards and tokens
  const ds: LotrState | null = useMemo(() => {
    if (!gs) return gs
    if (!shown.layout && !shown.players) return gs
    const players: Record<string, LotrPlayer> = { ...gs.players }
    if (shown.players) for (const [id, p] of Object.entries(shown.players)) if (players[id]) players[id] = { ...players[id], cards: p.cards, tokens: p.tokens }
    return { ...gs, players, layout: shown.layout ?? gs.layout, chapter: shown.chapter ?? gs.chapter }
  }, [gs, shown.layout, shown.chapter, shown.players])
  const front = useMemo(() => (ds ? shownFront(ds, shown.gaps) : []), [ds, shown.gaps])
  const liveFront = useMemo(() => (gs ? shownFront(gs, []) : []), [gs])
  // the row as it stood: a card not in it has just joined
  const frontWas = useRef<Set<string>>(new Set())
  const chapterNow = ds?.chapter
  useLayoutEffect(() => { frontWas.current = new Set(front.map(i => `${chapterNow}-${i}`)) }, [front, chapterNow])

  useEffect(() => {
    if (!opening) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const t = opening.kind === 'op' ? window.setTimeout(() => setOpening({ kind: 'ch', cut: true }), reduce ? 1600 : 2600)
      : !opening.leaving ? window.setTimeout(() => setOpening({ kind: 'ch', leaving: true, cut: true }), reduce ? 1600 : 2900)
      : window.setTimeout(() => { setOpening(null); setFirstDeal(true) }, reduce ? 140 : 540) // after its 500 ms lift has fully faded
    return () => clearTimeout(t)
  }, [opening])
  const skipOpening = () => setOpening(o => (!o ? o : o.kind === 'op' ? { kind: 'ch', cut: true } : { kind: 'ch', leaving: true, cut: true }))

  useEffect(() => { setLooking(false); if (step) { setTab('table'); setRead(null); setFlying([]); setLandmarkRead(null) } }, [step?.kind, gs?.steps.length]) // eslint-disable-line react-hooks/exhaustive-deps
  // a card being read that can no longer be taken closes its read
  useEffect(() => { if (read?.i != null && read.phase === 'open' && live && !liveFront.includes(read.i)) setRead(null) }, [liveFront]) // eslint-disable-line react-hooks/exhaustive-deps
  // the tutorial (/#/tutorials/lotr) waits for this: nothing playing, no opening, no deal, no sheet lowering
  const settled = !beating && !opening && !firstDeal && !leaving
  useEffect(() => { onSettled?.(settled) }, [settled]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!gs || !ds || !gs.players[me]) return null
  const mine = ds.players[me]
  const opp = ds.players[them]
  const coinsOf = (pid: string) => shown.coins?.[pid] ?? gs.players[pid]?.coins ?? 0

  async function commit(next: LotrState | null, what: string) {
    if (!gs) return
    if (!next) { setError(`That ${what} isn't possible right now.`); return }
    setError(null); setSending(true)
    try { await updateRoomPaths(lotrPatch(gs, next)) } catch { setError('Couldn’t reach the table. Check your connection and try again.') } finally { setSending(false) }
  }
  // where the slot rests, not where it's drawn: a card measured mid-press is 96 % of its size, and the read flew back to that
  const slotBox = (i: number) => layoutBoxIn(rootRef.current, rootRef.current?.querySelector(`[data-slot="${i}"]`) ?? rootRef.current?.querySelector(`[data-tile="${i}"]`))
  const tileBox = (i: number) => layoutBoxIn(rootRef.current, rootRef.current?.querySelector(`[data-tile="${i}"]`))
  /** the minis lying over one in the tree, ring included, in its own px: any later row, not only those it's officially covered by */
  const coversOf = (i: number): Cover[] => {
    const a = tileBox(i)
    if (!a) return []
    const out: Cover[] = []
    ds.layout.forEach((s, j) => {
      const b = !s.taken && !shown.gaps.includes(j) && s.row > ds.layout[i].row ? tileBox(j) : null
      if (!b) return
      const tile = rootRef.current?.querySelector(`[data-tile="${j}"]`)
      const look = tile ? getComputedStyle(tile) : null
      const ring = look ? ringOf(look.boxShadow) : 0
      const x0 = b.x - ring - a.x, x1 = b.x + b.w + ring - a.x, y = b.y - ring - a.y
      if (x0 < a.w && x1 > 0 && y < a.h) out.push({ x0, x1, y, r: (parseFloat(look?.borderTopLeftRadius ?? '') || 0) + ring })
    })
    return out
  }
  const openRead = (i: number | null, card: Card) => {
    // a card tapped while the last one is still flying home: that one carries on, this one opens a read of its own
    if (read && read.phase !== 'open') setFlying(f => [...f, read])
    setRead({ id: ++readSeq.current, i, card, from: i != null ? slotBox(i) : null, phase: 'open' })
  }
  const dropRead = (id?: number) => { setRead(r => (r?.id === id ? null : r)); setFlying(f => f.filter(r => r.id !== id)) }
  // M24: the read closes, its card flying back to its slot
  const closeRead = () => {
    // it flies back to where its slot rests now
    setRead(r => (r ? { ...r, phase: 'closing', from: r.i != null ? slotBox(r.i) ?? r.from : r.from, covers: r.i != null && !front.includes(r.i) ? coversOf(r.i) : undefined } : r))
    // the read's own card hands over to the row's when its flight has finished (onClosed); this is only a fallback
    const id = read?.id
    window.setTimeout(() => dropRead(id), 2000)
  }
  // M1, M4: played or discarded from the read: the sheet lowers and the take flies the card from where it is; the
  // card stays up until that flight replaces it (however long the table takes to answer), or 2.5 s at most
  const leaveRead = () => {
    beats.fromRead(boxIn(rootRef.current, rootRef.current?.querySelector('[data-read-card]')))
    const id = read?.id
    const gone = () => dropRead(id)
    beats.handOff(gone)
    setRead(r => (r ? { ...r, phase: 'leaving' } : r))
    window.setTimeout(gone, 2500)
  }
  // acting while beats are still to play (a read holds the queue): they jump to their end state first
  const settle = () => { if (beating) beats.flush() }
  const doPlay = (i: number) => { leaveRead(); settle(); void commit(playCard(gs, me, i, Math.random), 'move') }
  const doDiscard = (i: number) => { leaveRead(); settle(); void commit(discardCard(gs, me, i, Math.random), 'discard') }
  const doBuild = (id: string) => { setLandmarkRead(null); setTab('table'); settle(); void commit(takeLandmark(gs, me, id, Math.random), 'Landmark') }
  const doChoose = (c: Choice) => {
    const s = waitingFor(gs, me)
    if (s && ('region' in c || 'from' in c)) {
      beats.markChoice('from' in c ? `Move to ${REGION_NAMES[c.to]}` : s.kind === 'units' ? `Place in ${REGION_NAMES[c.region]}` : `Remove from ${REGION_NAMES[c.region]}`)
    } else if (s && s.kind === 'tokens') {
      // an Alliance stays up until M13's sheet and seals take its place
      const key = sheetKey(s, gs)
      const gone = () => setLeaving(l => (l?.key === key ? null : l))
      setLeaving({ step: s, st: gs, key, hold: true })
      beats.handOff(gone)
      window.setTimeout(gone, 2500)
    } else if (s) {
      // M26: the sheet lowers after its choice (a map choice stays as the beat sheet)
      setLeaving({ step: s, st: gs, key: 'leaving' })
      window.setTimeout(() => setLeaving(l => (l?.key === 'leaving' ? null : l)), 420)
    }
    void commit(choose(gs, me, c, Math.random), 'choice')
  }
  const backToChoice = () => { setLooking(false); setTab('table'); setRead(null); setFlying([]); setLandmarkRead(null); setRoadRead(false) }
  const exitConfirm = confirming && <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
    onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />

  // ── the end (after the last move's beats have played) ─────────────────────────────────────────────
  if (gs.phase === 'ended' && !showTable && !beating) {
    return (
      <>
        <div className="lotr" style={{ height: 'var(--pg-app-h)' }}><div className="v2">
          <EndV2 F={F} st={gs} me={me} isHost={lotrAmHost} onTable={() => setShowTable(true)}
            onPlayAgain={() => void commit(playAgain(gs, Math.random), 'new game')} onLeave={() => setConfirming(lotrAmHost ? 'close' : 'leave')} />
        </div></div>
        {exitConfirm}
      </>
    )
  }

  const ended = gs.phase === 'ended'
  const mySide = mine.side ?? 'fellowship'
  const oppSide = opp?.side ?? 'sauron'

  // ── what the sky shows: braziers, counts, the road (as the beats have them so far) ──────────────────
  const races = (pid: string) => new Set(shown.lit ? RACES.filter(r => shown.lit!.has(`${pid} race ${r}`)) : raceSymbols(ds.players[pid] ?? { cards: [], tokens: [] } as never).races)
  const holds = (pid: string, r: (typeof REGIONS)[number]) => (shown.lit ? shown.lit.has(`${pid} region ${r}`) : isPresent(gs, pid, r))
  const myR = races(me), thR = races(them)
  const eagle = (pid: string) => (raceSymbols(ds.players[pid] ?? { cards: [], tokens: [] } as never).eagle ? 1 : 0)
  // a brazier burns in its holder's side's colour: the Fellowship amber, Sauron ember
  const raceLit = (r: (typeof RACES)[number]): Lit => (myR.has(r) ? sideLit(mySide) : thR.has(r) ? sideLit(oppSide) : '')
  const regLit = (r: (typeof REGIONS)[number]): Lit => (holds(me, r) ? sideLit(mySide) : holds(them, r) ? sideLit(oppSide) : '')
  const fellowship = mySide === 'fellowship' ? me : them
  const sauron = mySide === 'fellowship' ? them : me
  const fQuest = shown.road ? shown.road.fr : gs.players[fellowship]?.quest ?? 0
  const gap = shown.road ? shown.road.gap : 14 - (gs.players[sauron]?.quest ?? 0)
  // M34: danger is told once the move's beats have played, on both phones; through the beats the strip as it stood
  // stays put (the user's call), and so does its band, so nothing wipes or resizes each move
  if (!beating) shownDanger.current = ended ? null : findDanger(gs, me, them)
  const danger = shownDanger.current
  if (!danger) dangerSeen.current = null

  const plan = frontPlan(front, liveFront, ds.chapter === gs.chapter)
  const g = tableGeom(F, Math.max(1, plan.length), !!danger)
  const reads = read ? [...flying, read] : flying
  const outOfSlot = reads.flatMap(r => (r.i != null ? [r.i] : []))
  // the read's card as the table draws it, for its way back (M24)
  const smallFace = (c: Card, i: number) => {
    const price = cardPrice(ds, me, c)
    return <CardFace c={c} x={0} y={0} w={g.cw} h={g.ch} wh="auto" ph={frontPh(g)} badge={frontBadge(c, price.total, !!price.chained)} badgeShort={price.total > coinsOf(me)}
      dim={!(shownMyTurn && !ended)} flips={revealsIfTaken(ds, i)} />
  }
  // a card going back to the tree: the mini it lands as
  const tileFace = (c: Card) => {
    const m = miniPlan(F, g, ds.chapter)
    return <i className={`mi t-${c.colour}`} style={{ left: 0, top: 0, width: g.mw, height: m.mh }}><Glyph c={c} mw={g.mw} band={m.band} /></i>
  }
  const x0 = F.c ? 92 : F.big ? 118 : 104
  const stp = Math.min(46, (F.W - x0 - 30) / 6.6)
  const myInfo = barInfo(ds, me, coinsOf(me))
  const oppInfo = barInfo(ds, them, coinsOf(them))
  const theyThink = !shownMyTurn && !ended && !beating
  // the layout waits, unseen, under an opening, and deals when it has gone
  const hideLayout = shown.hideLayout || !!opening
  const dealing = shown.dealTiles || firstDeal
  const deals = firstDeal ? dealDelays(ds.layout) : shown.deal
  const tableView = (
    <>
      <Sky F={F} h={g.sky} chapter={ds.chapter} />
      <div className="abs" style={{ left: 0, top: g.sky, width: F.W, height: F.H - g.sky, background: '#1A1A1E' }} />

      {/* the opponent's bar: lit ember with the thinking dots while they move (M37) */}
      <PlayerBar F={F} y={g.ob} h={g.obH} ts={F.c ? 28 : 32} side={oppSide} name={opp?.name} on={!shownMyTurn && !ended} info={oppInfo} coinKey={them}
        away={opp?.connected === false} right={<MenuDots onClick={() => setMenu(true)} />} />

      {/* Races and Regions: the counts, then a brazier each */}
      <div className="abs" style={{ left: 16, top: g.b1 + 12 }} role="group" aria-label={`Races: you ${myR.size + eagle(me)}, ${opp?.name} ${thR.size + eagle(them)}, of 6`}>
        <Count a={myR.size + eagle(me)} b={thR.size + eagle(them)} icon={<Icon name="people" />} s={F.c ? 18 : 21} ca={flameCol(mySide)} cb={flameCol(oppSide)} />
      </div>
      {RACES.map((r, i) => (
        <Bowl key={r} id={r} x={x0 + i * stp} y={g.b1} mark={RACE_MARK[r]} lit={raceLit(r)} shared={myR.has(r) && thR.has(r) ? flameCol(oppSide) : undefined}
          extra={danger?.races?.includes(r) ? (danger.who === 'them' ? 'want' : 'mywant') : undefined} />
      ))}
      <div className="abs" style={{ left: 16, top: g.b2 + 12 }} role="group" aria-label={`Regions: you ${REGIONS.filter(r => holds(me, r)).length}, ${opp?.name} ${REGIONS.filter(r => holds(them, r)).length}, of 7`}>
        <Count a={REGIONS.filter(r => holds(me, r)).length} b={REGIONS.filter(r => holds(them, r)).length} icon={<Mark name="parts/banner" size={(F.c ? 18 : 21) + 1} />} s={F.c ? 18 : 21} ca={flameCol(mySide)} cb={flameCol(oppSide)} />
      </div>
      {REGIONS.map((r, i) => (
        <Bowl key={r} id={r} x={x0 - 10 + i * stp} y={g.b2} mark={REGION_MARK[r]} lit={regLit(r)} shared={holds(me, r) && holds(them, r) ? flameCol(oppSide) : undefined}
          extra={danger?.region === r ? (danger.who === 'them' ? 'want' : 'mywant') : undefined} />
      ))}

      <Road F={F} y0={g.road} fr={Math.max(0, Math.min(14, fQuest))} gap={gap} danger={gap <= 1} onTap={() => setRoadRead(true)} />

      {/* any face-up card in the layout opens its read: the ones still covered can be read, not taken */}
      {!hideLayout && <Structure F={F} g={g} st={ds} flipping={shown.flip} gaps={shown.gaps} dealt={dealing} out={outOfSlot.filter(i => !front.includes(i))}
        onPick={i => openRead(i, CARDS[ds.layout[i].cardId])} />}

      {danger && <DangerStrip F={F} g={g} d={danger} seen={dangerSeen} />}

      {/* the card being read flies out of the row, leaving its space empty (nothing slides), and flies back into it */}
      {!hideLayout && front.map(i => {
        const k = plan.indexOf(i)
        const c = CARDS[ds.layout[i].cardId]
        const price = cardPrice(ds, me, c)
        const deal = deals.get(i)
        const out = outOfSlot.includes(i) || i === shown.told
        const key = `${ds.chapter}-${i}`
        const joining = !dealing && frontWas.current.size > 0 && !frontWas.current.has(key)
        const from = joining ? tileBox(i) : null
        return (
          <FrontCardV2 key={key} F={F} g={g} k={k} c={c} slot={i} mine={shownMyTurn && !ended}
            price={price.total} short={price.total > coinsOf(me)} chainFree={!!price.chained} flips={revealsIfTaken(plan === liveFront ? gs : ds, i)} arrive={from ? { from, delay: deal ?? 240 } : undefined}
            label={`${cardTitle(c)}, ${price.total === 0 ? 'free' : `${price.total} coins`}`}
            onClick={() => openRead(i, c)}
            style={out ? { visibility: 'hidden' } : deal != null && dealing ? { pointerEvents: 'none', animation: `lotr-rise 360ms cubic-bezier(.3,1.4,.5,1) ${deal}ms backwards` } : undefined} />
        )
      })}

      {error && <div className="abs" role="alert" style={{ left: 16, right: 16, top: g.bar - 28, font: "500 14px/20px 'Work Sans'", color: EMBER, zIndex: 7 }}>{error}</div>}

      {/* your bar: lit amber on your turn; dimmed to 70 % while they think (M37) */}
      <PlayerBar F={F} y={g.bar} h={g.barH} ts={F.c ? 30 : 34} side={mySide} on={shownMyTurn && !ended} bottom info={myInfo} coinKey={me} waiting={theyThink}
        right={F.c ? (<>
          {(lookingAround || watchAway) && <button className="bt p" onClick={backToChoice} style={{ flex: 'none', height: 44, width: 72, marginLeft: 4, font: "700 14px/1 'Work Sans'" }}>Choice</button>}
          <button aria-label="Views" onClick={() => setTabMenu(true)} style={{ position: 'relative', width: 44, height: 44, borderRadius: 8, border: '1.5px solid rgba(243,238,228,.38)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 4 }}>
            <Icon name="views" />{gs.landmarksOpen.length > 0 && <em className="vb">{gs.landmarksOpen.length}</em>}
          </button>
        </>) : undefined} />
      {ended && (
        <button className="bt p abs" style={{ left: 16, right: 16, top: g.bar - 64, zIndex: 8 }} onClick={() => setShowTable(false)}>Back to the end</button>
      )}
    </>
  )

  const beatMap = (b: { x: number; y: number; w: number; h: number }) => (beats.board
    ? <BeatMapV2 st={gs} me={me} board={beats.board} anim={beats.mapAnim} still={beats.mapStill} {...b} /> : null)
  const chapterOpen = shown.chapterOpen

  return (
    <div className="lotr" style={{ height: 'var(--pg-app-h)' }}>
      <div className="v2" ref={rootRef}>
        <div ref={viewEl} className="abs" style={{ inset: 0 }}>
          {tab === 'table' && tableView}
          {tab === 'map' && <MapTab F={F} st={gs} me={me} onClose={() => setTab('table')} onLandmark={id => setLandmarkRead(id)}
            beat={beats.board && beats.mapAnim ? beatMap : undefined} />}
          {tab === 'landmarks' && <LandmarksView F={F} st={gs} me={me} onClose={() => setTab('table')} onRead={id => setLandmarkRead(id)} />}
          {tab === 'played' && <PlayedTab F={F} st={ds} me={me} onClose={() => setTab('table')} onCard={c => openRead(null, c)} onToken={(t, owner) => setTokenRead({ t, owner })} onLandmark={id => setLandmarkRead(id)} />}
        </div>
        <Tabs F={F} on={tab} badge={gs.landmarksOpen.length} onTab={setTab} onChoice={lookingAround || watchAway ? backToChoice : undefined} choiceLabel={watchAway ? 'Their choice' : undefined} />

        {pieces.map(p => <span key={p.id} style={{ display: 'contents' }}>{p.node}</span>)}

        {/* M5–M8, M36: the beat sheet */}
        {beats.sheet && tab === 'table' && beats.board && <BeatSheetV2 F={F} sheet={beats.sheet} onSkip={beats.skip}>{beatMap}</BeatSheetV2>}

        {/* M38: the other player's move in a popup */}
        {beats.popup && tab === 'table' && <PopupV2 key={beats.popup.key} F={F} st={gs} s={beats.popup.s} ms={beats.popup.ms} from={beats.popup.from} closing={beats.popup.closing} onClose={beats.closePopup} />}

        {/* M41: catching up */}
        {beats.catchUp && <CatchUpV2 F={F} st={gs} them={them} rows={beats.catchUp.rows} watchMs={beats.catchUp.watchMs} onWatch={beats.watch} onShow={beats.showTable} />}

        {/* choices (C1–C8): only for the player whose step it is, once the beats before it have played */}
        {leaving && !leaving.hold && <ChoiceSheetV2 key="leaving" F={F} st={leaving.st} me={me} step={leaving.step} onChoose={() => {}} onLook={() => {}} closing />}
        {!step && !leaving && watchStep && <LookAway F={F} away={watchAway}>
          <ChoiceSheetV2 key={`watch-${watchStep.kind === 'tokens' ? watchStep.options.join() : ''}`} F={F} st={gs} me={me} step={watchStep} onChoose={() => {}} onLook={beats.keeping ? undefined : () => setLooking(true)}
            watching={{ name: opp?.name ?? '', ...(beats.keeping ? { kept: beats.keeping.token } : {}), onContinue: beats.closeKeep }} />
        </LookAway>}
        <LookAway F={F} away={lookingAround}>
          {leaving?.hold
            ? <ChoiceSheetV2 key={leaving.key} F={F} st={leaving.st} me={me} step={leaving.step} onChoose={() => {}} onLook={() => {}} />
            : step && !ended && <ChoiceSheetV2 key={sheetKey(step, gs)} F={F} st={gs} me={me} step={step} onChoose={doChoose} onLook={() => setLooking(true)} />}
        </LookAway>

        {/* reads */}
        {(!step || lookingAround) && reads.map(r => (
          <CardReadV2 key={r.id} F={F} st={ds} me={me} c={r.card} from={r.from} phase={r.phase} small={r.i == null ? undefined : front.includes(r.i) ? smallFace(r.card, r.i) : tileFace(r.card)} covers={r.covers}
            canTake={r.i != null && live && liveFront.includes(r.i)} sending={sending} reveals={r.i != null ? revealsIfTaken(gs, r.i) : 0}
            onPlay={() => r.i != null && doPlay(r.i)} onDiscard={() => r.i != null && doDiscard(r.i)} onClose={closeRead}
            onClosed={() => dropRead(r.id)} />
        ))}
        {(!step || lookingAround) && landmarkRead && <LandmarkReadV2 F={F} st={gs} me={me} id={landmarkRead} canTake={live && !sending && gs.landmarksOpen.includes(landmarkRead)}
          onBuild={() => doBuild(landmarkRead)} onClose={() => setLandmarkRead(null)} />}
        {tokenRead && <TokenReadV2 F={F} t={tokenRead.t} owner={tokenRead.owner} onClose={() => setTokenRead(null)} />}

        {/* VW1: at 375 the tab bar folds into one button and this short list */}
        {tabMenu && <ViewsList F={F} st={gs} me={me} onClose={() => setTabMenu(false)} onPick={t => { setTabMenu(false); setTab(t) }} />}

        {/* M29, M30: the opening and the chapter openings */}
        {opening?.kind === 'op' && mine.side && opp?.side && (
          <OpeningV2 F={F} me={{ name: mine.name, side: mine.side }} them={{ name: opp.name, side: opp.side }} onSkip={skipOpening} />
        )}
        {(opening?.kind === 'ch' || chapterOpen) && (
          <ChapterOpening F={F} chapter={chapterOpen?.chapter ?? 1} gap={14 - (gs.players[sauron]?.quest ?? 0)} cut={!chapterOpen && opening?.cut}
            leaving={chapterOpen ? chapterOpen.leaving : opening?.leaving} onSkip={chapterOpen ? beats.skipOpening : skipOpening}
            begins={{ side: gs.players[gs.turn]?.side ?? 'sauron', you: gs.turn === me, name: gs.players[gs.turn]?.name ?? '' }} />
        )}

        {menu && <MenuV2 F={F} isHost={lotrAmHost} onRules={() => { setMenu(false); setRules(true) }} onSound={() => { setMenu(false); setSoundOpen(true) }}
          onLeave={() => { setMenu(false); setConfirming(lotrAmHost ? 'close' : 'leave') }} onClose={() => setMenu(false)} />}
        {rules && <RulesSheet top={top} onClose={() => setRules(false)} />}
        {soundOpen && <SoundSheetV2 F={F} onClose={() => setSoundOpen(false)} />}
        {/* RD1, M54: the road, read */}
        {roadRead && (!step || lookingAround) && <RoadRead F={F} fr={Math.max(0, Math.min(14, gs.players[fellowship]?.quest ?? 0))} gap={14 - (gs.players[sauron]?.quest ?? 0)} onClose={() => setRoadRead(false)} />}
        {exitConfirm}
      </div>
    </div>
  )
}
