import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Card, Choice, LotrState, TokenPower } from '../types/lotr'
import { CARDS } from '../data/lotrCards'
import {
  cardPrice, choose, discardCard, discardValue, isAvailable, lotrPatch, opponentOf, playAgain, playCard, revealsIfTaken, takeLandmark, waitingFor,
} from '../utils/lotrLogic'
import { ConfirmRoomExit } from '../components/shared'
import { viewH, viewW } from '../design/simulate'
import { AMBER, Coin, EMBER, Mark, RACE_MARK, SKILL_MARK, SideToken, Ui } from '../components/lotr/Parts'
import { FrontCard, Hero, StructureMap, TabBar } from '../components/lotr/Table'
import type { Tab } from '../components/lotr/Table'
import { ChoiceSheet } from '../components/lotr/Choices'
import { CardRead, LandmarkRead, LandmarksSheet, MapScreen, MenuSheet, PlayedView, RulesSheet, TokenRead } from '../components/lotr/Reads'
import { EndView } from '../components/lotr/End'
import { BannerView, useBeats } from '../components/lotr/Beats'
import { BeatMap, BeatSheet } from '../components/lotr/BeatSheet'
import { REGION_NAMES } from '../data/lotrCards'
import { cardTitle, preselect } from '../components/lotr/view'
import { Stage } from '../components/lotr/Stage'
import type { MarkName } from '../components/lotr/marks'

type GameHook = ReturnType<typeof useGame>

const FRONT_W = 80, FRONT_GAP = 8, SMALL_W = 64, SMALL_GAP = 6

/** The front row's x positions: four or fewer at 80 wide; five or six at 64, or as wide as fits (52 at six). */
function frontLayout(n: number): { left: number[]; small: boolean; w: number } {
  const small = n > 4
  const w = small ? Math.min(SMALL_W, Math.floor((343 - (n - 1) * SMALL_GAP) / n)) : FRONT_W, gap = small ? SMALL_GAP : FRONT_GAP
  const total = n * w + (n - 1) * gap
  const start = n === 4 ? 15.5 : (375 - total) / 2
  return { left: Array.from({ length: n }, (_, k) => start + k * (w + gap)), small, w }
}

/** The front row as shown: available face-up cards, plus this beat's taken ones kept as gaps (O1), left to right. */
function shownFront(st: LotrState, gaps: number[]): { i: number; gap: boolean }[] {
  return st.layout.map((s, i) => ({ s, i }))
    .filter(({ s, i }) => gaps.includes(i) || (isAvailable(st, i) && s.faceUp))
    .sort((a, b) => a.s.x - b.s.x || a.s.row - b.s.row)
    .map(({ i }) => ({ i, gap: gaps.includes(i) }))
}

/**
 * Duel for Middle-earth's table (final_A/lotr frames T1, O1, C1–C8, M1, P1, R1–R3, E1–E5; motion M1–M21): the night
 * sky carries the three ways to win, the chapter's cards sit below it, and every choice rises over the table. Each
 * move plays as design's beats (components/lotr/Beats.tsx) before the next action.
 */
export function LotrGameScreen({ game }: { game: GameHook }) {
  const { lotrGameState: gs, myPlayerId: me, lotrAmHost, updateRoomPaths, leaveGame, closeRoom } = game
  const [tab, setTab] = useState<Tab>('table')
  const [sel, setSel] = useState<number | null>(null)
  const [read, setRead] = useState<number | null>(null)
  const [readCard, setReadCard] = useState<Card | null>(null)
  const [landmarkRead, setLandmarkRead] = useState<string | null>(null)
  const [landmarksOpen, setLandmarksOpen] = useState(false)
  const [tokenRead, setTokenRead] = useState<{ t: TokenPower; owner: string } | null>(null)
  const [menu, setMenu] = useState(false)
  const [tabMenu, setTabMenu] = useState(false)
  const [rules, setRules] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [showTable, setShowTable] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  // the stage is 375 wide: compact when its height, in design px, is under 740 (375 × 667)
  const compact = (viewH() * 375) / viewW() < 740
  const reducedMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const top = (y: number) => `calc(var(--safe-top) + ${y - 47}px)`
  const rootRef = useRef<HTMLDivElement>(null)

  // ── the beats (H) ────────────────────────────────────────────────────────────────────────────────
  // where the player is, for the beat queue: map beats play in place on the map; reads and the other tabs wait (MAP_BEATS.md)
  const reading = read != null || !!readCard || !!landmarkRead || landmarksOpen || !!tokenRead || menu || rules || tabMenu
  const view = tab === 'map' ? 'map' : tab === 'played' || reading ? 'away' : 'table'
  const beats = useBeats({ gs, me, rootRef, view })
  const { shown, pieces, banner, busy: beating } = beats

  const them = gs ? opponentOf(gs, me) : ''
  const live = !!gs && gs.phase === 'playing' && gs.turn === me && gs.steps.length === 0
  // actions wait for the beats; the table shows whose turn it was until M15 says otherwise
  const myTurn = live && !beating
  const shownMyTurn = shown.myTurn ?? live
  const step = gs && !beating ? waitingFor(gs, me) : null
  const theirSteps = !!gs && gs.steps.length > 0 && gs.steps[0].by !== me
  const ds: LotrState | null = useMemo(() => (gs && shown.layout ? { ...gs, layout: shown.layout, chapter: shown.chapter ?? gs.chapter } : gs), [gs, shown.layout, shown.chapter])
  const front = useMemo(() => (ds ? shownFront(ds, shown.gaps) : []), [ds, shown.gaps])

  useEffect(() => {
    if (!gs) return
    const live = shownFront(gs, []).map(f => f.i)
    if (myTurn && (sel == null || !live.includes(sel))) setSel(preselect(gs, me))
    if (!myTurn && sel != null && !live.includes(sel)) setSel(null)
  }, [gs, myTurn]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step) { setTab('table'); setRead(null); setLandmarkRead(null); setLandmarksOpen(false) } }, [step?.kind, gs?.steps.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!gs || !ds || !gs.players[me]) return null
  const mine = gs.players[me]
  const opp = gs.players[them]
  const coinsOf = (pid: string) => shown.coins?.[pid] ?? gs.players[pid]?.coins ?? 0

  async function commit(next: LotrState | null, what: string) {
    if (!gs) return
    if (!next) { setError(`That ${what} isn't possible right now.`); return }
    setError(null); setSending(true)
    try { await updateRoomPaths(lotrPatch(gs, next)) } catch { setError('Couldn’t reach the table. Check your connection and try again.') } finally { setSending(false) }
  }
  const doPlay = (i: number) => { setRead(null); void commit(playCard(gs, me, i, Math.random), 'move') }
  const doDiscard = (i: number) => { setRead(null); void commit(discardCard(gs, me, i, Math.random), 'discard') }
  const doBuild = (id: string) => { setLandmarkRead(null); setLandmarksOpen(false); void commit(takeLandmark(gs, me, id, Math.random), 'Landmark') }
  const doChoose = (c: Choice) => {
    // a map choice: the beat sheet stays open after it, the pressed button fading (MAP_BEATS.md, a)
    const s = waitingFor(gs, me)
    if (s && ('region' in c || 'from' in c)) {
      beats.markChoice('from' in c ? `Move to ${REGION_NAMES[c.to]}` : s.kind === 'units' ? `Place in ${REGION_NAMES[c.region]}` : `Remove from ${REGION_NAMES[c.region]}`)
    }
    void commit(choose(gs, me, c, Math.random), 'choice')
  }

  // ── the end (after the last move's beats have played) ─────────────────────────────────────────────
  if (gs.phase === 'ended' && !showTable && !beating) {
    return (
      <>
        <EndView st={gs} me={me} top={top} isHost={lotrAmHost} onTable={() => setShowTable(true)}
          onPlayAgain={() => void commit(playAgain(gs, Math.random), 'new game')} onLeave={() => setConfirming(lotrAmHost ? 'close' : 'leave')} />
        {confirming && <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />}
      </>
    )
  }

  const selCard = sel != null && myTurn ? CARDS[gs.layout[sel]?.cardId] : null
  const selPrice = selCard ? cardPrice(gs, me, selCard) : null
  const short = selPrice ? Math.max(0, selPrice.total - mine.coins) : 0
  const revealSel = sel != null && myTurn ? revealsIfTaken(gs, sel) : 0
  const revealIdx = sel != null && myTurn ? gs.layout.map((s, k) => (!s.taken && !s.faceUp && s.coveredBy.includes(sel) && s.coveredBy.every(j => j === sel || gs.layout[j].taken) ? k : -1)).filter(k => k >= 0) : []
  const fl = frontLayout(front.length)
  const frontTop = top(ds.chapter === 3 ? 436 : 432)
  const ended = gs.phase === 'ended'
  const trayCoinsOf = shownMyTurn || step ? me : them

  const effectChip = (c: Card): ReactNode => {
    switch (c.colour) {
      case 'blue': return <><SideToken side={mine.side ?? 'fellowship'} size={18} />+{c.rings}</>
      case 'yellow': return <><Coin size={18} />+{c.gain}</>
      case 'green': return <><Mark name={RACE_MARK[c.race ?? 'elves']} size={16} />{c.race && c.race[0].toUpperCase() + c.race.slice(1)}</>
      case 'red': return <>{c.units}<Mark name="parts/banner" size={16} /></>
      case 'grey': return <>{(c.choice ?? c.gives ?? []).map((s, k) => <Mark key={k} name={SKILL_MARK[s]} size={16} />)}</>
      case 'purple': return <>{(c.maneuvers ?? []).map((m, k) => <Mark key={k} name={m === 'move' ? 'parts/maneuverMove' : m === 'loseCoin' ? 'parts/maneuverCoinLoss' : 'parts/maneuverRemoveUnit'} size={16} />)}</>
    }
  }

  // M15: the tray edge draws left to right in amber (420 slide); "Your turn" rises 8 px and fades in (260 settle at 200)
  const tray = (
    <div className="tray" data-tray style={{ top: top(compact ? 567 : 564), paddingBottom: compact ? 'calc(var(--safe-bottom) + 12px)' : undefined, zIndex: 5 }}>
      {shownMyTurn
        ? <span key={`edge${shown.turnBeat}`} className="edge fx" style={{ background: AMBER, animation: shown.turnBeat ? 'lotr-sx 420ms cubic-bezier(.65,0,.35,1) both' : undefined }} />
        : <span className="edge" style={{ background: EMBER }} />}
      <div className="th">
        <SideToken side={(shownMyTurn || step ? mine : opp)?.side ?? 'fellowship'} size={26} />
        <b key={`t${shown.turnBeat}`} className={shownMyTurn && shown.turnBeat ? 'fx' : undefined}
          style={{ font: '400 24px/28px var(--disp)', fontWeight: 400, ...(shownMyTurn && shown.turnBeat ? { animation: 'lotr-rise8 260ms cubic-bezier(.2,.8,.2,1) 200ms both' } : {}) }}>
          {ended ? 'The end' : shownMyTurn || step ? 'Your turn' : `${opp?.name}'s turn`}
        </b>
        <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, font: '700 15px var(--ui)' }}>
          <span data-coin={trayCoinsOf} style={{ display: 'inline-flex' }}><Coin size={22} n={coinsOf(trayCoinsOf)} /></span>
          <span key={coinsOf(trayCoinsOf)} className="tick">{coinsOf(trayCoinsOf)}</span>
        </span>
        {compact && <button className="iconbt" aria-label="Views" onClick={() => setTabMenu(true)} style={{ marginRight: -8 }}><Ui name="cards" size={20} /></button>}
      </div>
      {shown.again && shownMyTurn && <div className="sht" style={{ marginTop: 2, color: AMBER }}>Another turn</div>}
      {ended ? (
        <div className="btns" style={{ marginTop: 12 }}><button className="bt p" onClick={() => setShowTable(false)}>Back to the end</button></div>
      ) : myTurn && selCard && selPrice ? (
        <>
          {!compact && (
            <div className="row" style={{ gap: 8, margin: '10px 0 12px' }}>
              <span className="chip">{effectChip(selCard)}</span>
              {revealSel > 0 && <span className="chip"><i className="bk" />{revealSel}</span>}
              {selCard.chainTo && <span className="chip"><Mark name={`chains/${selCard.chainTo}` as MarkName} size={16} /></span>}
              <span className="chip" style={{ marginLeft: 'auto', ...(selPrice.total === 0 ? { background: AMBER, color: '#2A1806' } : {}) }}>{selPrice.total === 0 ? 'Free' : <><Coin size={18} n={selPrice.total} /></>}</span>
            </div>
          )}
          <div className="btns" style={compact ? { marginTop: 12 } : undefined}>
            <button className="bt s" disabled={sending} onClick={() => sel != null && doDiscard(sel)}><Coin size={22} n={`+${discardValue(gs, me)}`} /></button>
            <button className="bt p" disabled={sending || short > 0} onClick={() => sel != null && doPlay(sel)}>{short > 0 ? `Short by ${short}` : compact && selPrice.total === 0 ? 'Play · free' : 'Play'}</button>
          </div>
        </>
      ) : step ? (
        <div className="sht" style={{ marginTop: 10 }}>Choose, then the turn goes on.</div>
      ) : beating && shownMyTurn ? (
        <div className="sht" style={{ marginTop: 10 }}>&nbsp;</div>
      ) : theirSteps ? (
        <div className="sht" style={{ marginTop: 10 }}>{opp?.name} is choosing.</div>
      ) : (
        <div className="sht" style={{ marginTop: 10 }}>Your cards are shown as they will be when {opp?.name} is done.</div>
      )}
      {error && <div className="sht" role="alert" style={{ color: EMBER, marginTop: 6 }}>{error}</div>}
    </div>
  )

  const mapH = compact ? 380 : 420
  const showNav = !compact || tab !== 'table'

  return (
    <Stage rootRef={rootRef}>
      {tab === 'table' && <>
        <Hero st={gs} me={me} them={them} top={top} hob={shown.road?.hob} naz={shown.road?.naz} ghost={banner?.ghost ?? null}
          flaring={shown.flaring} dousing={shown.dousing} onMenu={() => setMenu(true)} coinsTick
          lit={shown.lit} coins={shown.coins} hop={shown.hop} />
        <StructureMap st={ds} top={top(ds.chapter === 3 ? 314 : 326)} selected={myTurn ? sel : null} reveal={revealIdx} dealt={shown.dealTiles}
          flipping={shown.flip} gaps={shown.gaps}
          onPick={i => { if (myTurn && front.some(f => f.i === i && !f.gap)) { setSel(i); setRead(i) } }} />
        {front.map((f, k) => {
          const c = CARDS[ds.layout[f.i].cardId]
          if (f.gap) return <div key={`${ds.chapter}-${f.i}`} className="fc gone" style={{ left: fl.left[k], top: frontTop, ...(fl.small ? { width: fl.w, height: 100 } : {}) }} />
          const price = cardPrice(gs, me, c)
          const deal = shown.deal.get(f.i)
          return (
            <FrontCard key={`${ds.chapter}-${f.i}`} slot={f.i} c={c} left={fl.left[k]} top={frontTop} small={fl.small}
              sel={myTurn && sel === f.i} dim={!shownMyTurn} cost={myTurn ? price.total : null} short={price.total > mine.coins}
              revealN={myTurn ? revealsIfTaken(gs, f.i) : 0}
              style={{ zIndex: 6, ...(fl.small ? { width: fl.w } : {}), transition: 'transform 180ms cubic-bezier(.2,.8,.2,1), opacity 260ms linear 200ms',
                ...(deal != null ? { animation: `lotr-deal 420ms cubic-bezier(.2,.8,.2,1) ${deal}ms backwards` } : {}) }}
              label={`${cardTitle(c)}${myTurn ? `, ${price.total === 0 ? 'free' : `${price.total} coins`}` : ''}`}
              onClick={myTurn ? () => (sel === f.i ? setRead(f.i) : setSel(f.i)) : () => { setReadCard(c) }} />
          )
        })}
        {tray}
      </>}
      {tab === 'map' && <MapScreen st={gs} me={me} top={top} mapH={compact ? 400 : 460}
        beat={beats.board && beats.mapAnim ? (h: number) => <BeatMap st={gs} me={me} board={beats.board!} anim={beats.mapAnim} still={beats.mapStill} w={343} h={h} reduced={reducedMotion} /> : undefined} />}
      {tab === 'played' && <PlayedView st={gs} me={me} top={top} onCard={c => setReadCard(c)} onToken={(t, owner) => setTokenRead({ t, owner })} />}
      {showNav && <TabBar tab={tab} onTab={t => { if (t === 'landmarks') { setTab('table'); setLandmarksOpen(true) } else setTab(t) }}
        landmarks={gs.landmarksOpen.length} pip={shown.pip} bottom="calc(var(--safe-bottom) + 2px)" />}

      {/* M16 / O1: what Priya did, over the beats it announces */}
      {banner && tab === 'table' && <BannerView b={banner} opp={opp} top={top(compact ? 187 : 196)} />}

      {pieces.map(p => <span key={p.id} style={{ display: 'contents' }}>{p.node}</span>)}

      {/* M5–M8: the beat sheet (MAP_BEATS.md, B1–B4) */}
      {beats.sheet && tab === 'table' && beats.board && (
        <BeatSheet sheet={beats.sheet} top={top} compact={compact} mapH={mapH} onSkip={beats.skip}>
          <BeatMap st={gs} me={me} board={beats.board} anim={beats.mapAnim} still={beats.mapStill} w={343} h={mapH} reduced={reducedMotion} />
        </BeatSheet>
      )}

      {/* choices (C1–C8): only for the player whose step it is, once the beats before it have played */}
      {step && !ended && <ChoiceSheet st={gs} me={me} step={step} onChoose={doChoose} top={top} compact={compact} mapH={mapH} />}

      {/* reads */}
      {!step && read != null && gs.layout[read] && (
        <CardRead st={gs} me={me} c={CARDS[gs.layout[read].cardId]} top={top} compact={compact} canTake={myTurn && front.some(f => f.i === read && !f.gap)} reveals={revealsIfTaken(gs, read)}
          onPlay={() => doPlay(read)} onDiscard={() => doDiscard(read)} onClose={() => setRead(null)} />
      )}
      {!step && readCard && <CardRead st={gs} me={me} c={readCard} top={top} compact={compact} canTake={false} reveals={0} onClose={() => setReadCard(null)} />}
      {!step && landmarksOpen && !landmarkRead && <LandmarksSheet st={gs} me={me} top={top} onRead={id => setLandmarkRead(id)} onClose={() => setLandmarksOpen(false)} />}
      {!step && landmarkRead && <LandmarkRead st={gs} me={me} id={landmarkRead} top={top} canTake={myTurn && gs.landmarksOpen.includes(landmarkRead)}
        onBuild={() => doBuild(landmarkRead)} onClose={() => setLandmarkRead(null)} />}
      {tokenRead && <TokenRead t={tokenRead.t} owner={tokenRead.owner} top={top} onClose={() => setTokenRead(null)} />}

      {tabMenu && (
        <>
          <div className="dimmer" onClick={() => setTabMenu(false)} />
          <div className="sheet plain" style={{ top: top(420) }}>
            <div className="grab" />
            {([['map', 'map', 'The map'], ['played', 'cards', 'Everything played'], ['landmarks', 'tower', `Landmarks (${gs.landmarksOpen.length})`]] as const).map(([t, icon, label]) => (
              <button key={t} className="opt" style={{ marginBottom: 8 }} onClick={() => { setTabMenu(false); if (t === 'landmarks') setLandmarksOpen(true); else setTab(t) }}>
                <Ui name={icon} size={20} />{label}
              </button>
            ))}
          </div>
        </>
      )}
      {menu && <MenuSheet code={gs.roomCode} isHost={lotrAmHost} top={top} onRules={() => { setMenu(false); setRules(true) }}
        onLeave={() => { setMenu(false); setConfirming(lotrAmHost ? 'close' : 'leave') }} onClose={() => setMenu(false)} />}
      {rules && <RulesSheet top={top} onClose={() => setRules(false)} />}
      {confirming && <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
        onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />}
    </Stage>
  )
}
