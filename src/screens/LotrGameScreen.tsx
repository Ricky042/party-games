import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Card, Choice, LotrState, Region, TokenPower } from '../types/lotr'
import { CARDS, LANDMARKS, QUEST_BONUSES, REGIONS, REGION_NAMES } from '../data/lotrCards'
import {
  cardPrice, choose, discardCard, discardValue, isPresent, lotrPatch, opponentOf, playAgain, playCard, raceSymbols,
  revealsIfTaken, takeLandmark, unitsIn, waitingFor,
} from '../utils/lotrLogic'
import { ConfirmRoomExit } from '../components/shared'
import { viewH } from '../design/simulate'
import { AMBER, Coin, EMBER, Mark, RACE_MARK, SKILL_MARK, SideToken, Ui } from '../components/lotr/Parts'
import { FrontCard, Hero, Mini, StructureMap, TabBar, roadPositions, roadX, roadY } from '../components/lotr/Table'
import type { Tab } from '../components/lotr/Table'
import { ChoiceSheet } from '../components/lotr/Choices'
import { CardRead, LandmarkRead, LandmarksSheet, MapScreen, MenuSheet, PlayedView, RulesSheet, TokenRead } from '../components/lotr/Reads'
import { EndView } from '../components/lotr/End'
import { cardTitle, frontSlots, preselect } from '../components/lotr/view'
import type { MarkName } from '../components/lotr/marks'

type GameHook = ReturnType<typeof useGame>

const COLOUR_INK: Record<string, string> = { grey: '#A7A398', yellow: '#E2B648', blue: '#36659A', green: '#4A7739', red: '#A33A26', purple: '#5E3F80' }
const FRONT_W = 80, FRONT_GAP = 8, SMALL_W = 64, SMALL_GAP = 6

/** The front row's x positions: four or fewer at 80 wide; five or six shrink to 64 (E, the user's call, 2026-10-27). */
function frontLayout(n: number): { left: number[]; small: boolean; w: number } {
  const small = n > 4
  // 64 wide (E) unless six won't fit in 343: then as wide as fits
  const w = small ? Math.min(SMALL_W, Math.floor((343 - (n - 1) * SMALL_GAP) / n)) : FRONT_W, gap = small ? SMALL_GAP : FRONT_GAP
  const total = n * w + (n - 1) * gap
  const start = n === 4 ? 15.5 : (375 - total) / 2
  return { left: Array.from({ length: n }, (_, k) => start + k * (w + gap)), small, w }
}

interface Fx { id: number; until: number; node: ReactNode }

/**
 * Duel for Middle-earth's table (final_A/lotr frames T1, O1, C1–C8, M1, P1, R1–R3, E1–E5; motion M1–M21): the night
 * sky carries the three ways to win, the chapter's cards sit below it, and every choice rises over the table.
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
  const [busy, setBusy] = useState(false)
  const compact = viewH() < 740
  const top = (y: number) => `calc(var(--safe-top) + ${y - 47}px)`

  // ── the beats (H) ────────────────────────────────────────────────────────────────────────────────
  const [fx, setFx] = useState<Fx[]>([])
  const fxId = useRef(0)
  const addFx = (ms: number, node: ReactNode) => {
    const id = ++fxId.current
    setFx(f => [...f, { id, until: Date.now() + ms, node }])
    window.setTimeout(() => setFx(f => f.filter(x => x.id !== id)), ms)
  }
  const [shownRoad, setShownRoad] = useState<{ hob: number; naz: number } | null>(null)
  const [roadGhost, setRoadGhost] = useState<number | null>(null)
  const [flaring, setFlaring] = useState<string[]>([])
  const [dousing, setDousing] = useState<string[]>([])
  const [dealt, setDealt] = useState<number | undefined>(undefined)
  const [turnBeat, setTurnBeat] = useState(0)
  const [pip, setPip] = useState<string | null>(null)
  const [landed, setLanded] = useState<Partial<Record<Region, number>>>({})
  const [banner, setBanner] = useState<{ key: number; card?: Card; title: string; line: string } | null>(null)
  const prev = useRef<LotrState | null>(null)
  const frontPos = useRef<Map<number, { left: number; small: boolean }>>(new Map())
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(t => clearTimeout(t)), [])
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)) }

  const them = gs ? opponentOf(gs, me) : ''
  const fellowship = gs ? gs.seatOrder.find(id => gs.players[id]?.side === 'fellowship') ?? me : me
  const sauron = gs ? opponentOf(gs, fellowship) : them

  useEffect(() => {
    const p = prev.current
    prev.current = gs ?? null
    if (!gs || !p || p.phase !== 'playing') return
    const now = gs

    // M9 / M11: one hop per Quest step; M10 a bonus burst; the lights go down at a gap of 3 or less
    const a = roadPositions(p, fellowship, sauron), b = roadPositions(now, fellowship, sauron)
    if (a.hob !== b.hob || a.naz !== b.naz) {
      const steps = Math.max(Math.abs(b.hob - a.hob), Math.abs(b.naz - a.naz))
      for (let k = 1; k <= steps; k++) {
        later(k * 240 - 240, () => setShownRoad({
          hob: a.hob + Math.sign(b.hob - a.hob) * Math.min(k, Math.abs(b.hob - a.hob)),
          naz: a.naz + Math.sign(b.naz - a.naz) * Math.min(k, Math.abs(b.naz - a.naz)),
        }))
      }
      later(steps * 240 + 60, () => setShownRoad(null))
      for (const [pid, at] of [[fellowship, (q: number) => 14 + q + 0], [sauron, (q: number) => (now.players[fellowship]?.quest ?? 0) + q]] as const) {
        const q0 = p.players[pid]?.quest ?? 0, q1 = now.players[pid]?.quest ?? 0
        for (const bonus of QUEST_BONUSES.filter(x => x.at > q0 && x.at <= q1)) {
          const i = at(bonus.at)
          later((bonus.at - q0) * 240, () => addFx(700, (
            <span className="abs fx" style={{ left: roadX(i) - 15, top: `calc(${top(0)} + ${roadY(i, 282) - 15}px)`, width: 30, height: 30, borderRadius: '50%', boxShadow: `0 0 0 2px ${AMBER}`, zIndex: 6, animation: 'lotr-burst 260ms cubic-bezier(.2,.8,.2,1) both' }} />
          )))
        }
      }
      if (b.hob - b.naz <= 3 && a.hob - a.naz > 3) {
        later(steps * 240, () => addFx(1300, <div className="abs fx" style={{ left: 0, right: 0, top: 0, height: top(320), background: 'rgba(229,102,74,.28)', zIndex: 2, animation: 'lotr-wash 1200ms cubic-bezier(.65,0,.35,1) both' }} />))
      }
    }

    // M13: a brazier lit or put out
    const keys = (st: LotrState, pid: string) => new Set<string>([...raceSymbols(st.players[pid]).races, ...REGIONS.filter(r => isPresent(st, pid, r))])
    const lit = [me, them].flatMap(pid => [...keys(now, pid)].filter(k => !keys(p, pid).has(k)))
    const out = [me, them].flatMap(pid => [...keys(p, pid)].filter(k => !keys(now, pid).has(k) && ![me, them].some(o => keys(now, o).has(k))))
    if (lit.length || out.length) { setFlaring(lit); setDousing(out); later(460, () => { setFlaring([]); setDousing([]) }) }

    // M6: your units landing (on the map)
    const land: Partial<Record<Region, number>> = {}
    for (const r of REGIONS) { const d = unitsIn(now, r, me) - unitsIn(p, r, me); if (d > 0) land[r] = d }
    if (Object.keys(land).length) { setLanded(land); later(900, () => setLanded({})) }

    // M14: a chapter ends and the next is dealt
    if (now.chapter !== p.chapter) {
      addFx(1250, <div className="abs fx" style={{ inset: 0, background: 'rgba(8,9,15,.7)', zIndex: 15, animation: 'lotr-dim 1200ms cubic-bezier(.65,0,.35,1) both' }} />)
      setDealt(now.chapter)
      later(700 + 20 * 40 + 420, () => setDealt(undefined))
    }

    // M15: your turn begins (or another one)
    if (now.turn === me && now.steps.length === 0 && (p.turn !== me || JSON.stringify(p.last) !== JSON.stringify(now.last))) setTurnBeat(t => t + 1)

    // M1, M3, M4, M5, M16: a move
    if (JSON.stringify(p.last) !== JSON.stringify(now.last) && now.last) {
      const L = now.last
      const card = L.cardId ? CARDS[L.cardId] : undefined
      const slotIndex = card ? p.layout.findIndex(s => s.cardId === card.id && !s.taken) : -1
      const pos = slotIndex >= 0 ? frontPos.current.get(slotIndex) : undefined
      if (L.by === me && card && pos) {
        const t = top(compact ? 436 : 432)
        // M1: the card lifts, then travels down to the tray shrinking and fading; M3 on to the Played tab, M4 sinks
        addFx(700, (
          <div className="abs fx" style={{ left: pos.left, top: t, zIndex: 25, pointerEvents: 'none', ['--fy' as string]: '-10px', ['--ty' as string]: L.what === 'discard' ? '50px' : '150px',
            ['--tx' as string]: L.what === 'play' ? `${232 - pos.left - 40}px` : '0px', ['--ts' as string]: L.what === 'play' ? 0.25 : 0.5, ['--to' as string]: 0,
            animation: `lotr-mv 420ms cubic-bezier(.65,0,.35,1) 180ms both` } as CSSProperties}>
            <FrontCard c={card} left={0} top="0px" small={pos.small} label={cardTitle(card)} style={{ position: 'relative', transform: 'translateY(-10px)' }} />
          </div>
        ))
        if (L.what === 'play') { setPip(COLOUR_INK[card.colour]); later(1200, () => setPip(null)) }
        if (L.what === 'discard') {
          for (let k = 0; k < (L.coins ?? 0); k++) {
            addFx(200 + k * 90 + 460, (
              <span className="abs fx" style={{ left: pos.left + 30, top: `calc(${t} + 60px)`, zIndex: 26, ['--tx' as string]: `${300 - pos.left}px`, ['--ty' as string]: '130px', ['--fs' as string]: 0.6,
                animation: `lotr-mv 420ms cubic-bezier(.65,0,.35,1) ${200 + k * 90}ms both` } as CSSProperties}><Coin size={20} /></span>
            ))
          }
        }
      }
      if (L.what === 'landmark' && L.landmarkId) {
        const lm = LANDMARKS[L.landmarkId]
        addFx(1300, (
          <div className="abs fx" style={{ left: 0, right: 0, top: top(150), display: 'flex', justifyContent: 'center', zIndex: 25, pointerEvents: 'none', ['--fy' as string]: '-60px',
            animation: 'lotr-land 420ms cubic-bezier(.3,1.4,.5,1) both, lotr-fade-out 260ms linear 1040ms forwards' } as CSSProperties}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, height: 36, padding: '0 12px', borderRadius: 10, background: '#E9E3D6', color: '#1E1C1A', font: '700 13px var(--ui)', boxShadow: '0 6px 0 #08090F' }}>
              <Ui name="tower" size={16} />{lm.name}<span className="sht" style={{ color: '#5A5560' }}>· {REGION_NAMES[lm.region]}</span>
            </span>
          </div>
        ))
      }
      if (L.by !== me) {
        const name = now.players[them]?.name ?? ''
        const title = L.what === 'landmark' && L.landmarkId ? `${name} built ${LANDMARKS[L.landmarkId].name}`
          : L.what === 'discard' ? `${name} discarded a card` : card ? `${name} played ${cardTitle(card)}` : `${name} moved`
        const sideThem = now.players[them]?.side
        let line = ''
        const nb = roadPositions(now, fellowship, sauron)
        if (b.hob !== a.hob || b.naz !== a.naz) line = sideThem === 'sauron' ? `The Nine move ${b.naz - a.naz}. Now ${nb.hob - nb.naz} behind.` : `Frodo and Sam walk ${b.hob - a.hob}. ${28 - nb.hob} to Mount Doom.`
        else if (L.what === 'discard') line = `+${L.coins} coins.`
        else if (L.what === 'landmark' && L.landmarkId) line = `A fortress in ${REGION_NAMES[LANDMARKS[L.landmarkId].region]}.`
        else if (card?.colour === 'yellow') line = `+${card.gain} coins.`
        else if (card?.colour === 'red') { const r = REGIONS.find(x => unitsIn(now, x, them) > unitsIn(p, x, them)); line = r ? `${unitsIn(now, r, them) - unitsIn(p, r, them)} units in ${REGION_NAMES[r]}.` : 'Their units fought yours.' }
        else if (card?.colour === 'green') line = `A ${card.race} symbol.`
        else if (card?.colour === 'grey') line = 'A new skill every turn.'
        else if (card?.colour === 'purple') line = 'Three maneuvers.'
        setBanner({ key: Date.now(), card, title, line })
        later(1860, () => setBanner(null))
        if (sideThem === 'sauron' && b.naz !== a.naz) { setRoadGhost(a.naz); later(1860, () => setRoadGhost(null)) }
      }
    }
  }, [gs]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── what's on the table ──────────────────────────────────────────────────────────────────────────
  const front = useMemo(() => (gs ? frontSlots(gs) : []), [gs])
  const step = gs ? waitingFor(gs, me) : null
  const myTurn = !!gs && gs.phase === 'playing' && gs.turn === me && gs.steps.length === 0
  const theirSteps = !!gs && gs.steps.length > 0 && gs.steps[0].by !== me

  useEffect(() => {
    if (!gs) return
    if (myTurn && (sel == null || !front.some(f => f.i === sel))) setSel(preselect(gs, me))
    if (!myTurn && sel != null && !front.some(f => f.i === sel)) setSel(null)
  }, [gs, myTurn]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step) { setTab('table'); setRead(null); setLandmarkRead(null); setLandmarksOpen(false) } }, [step?.kind, gs?.steps.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!gs || !gs.players[me]) return null
  const mine = gs.players[me]
  const opp = gs.players[them]

  async function commit(next: LotrState | null, what: string) {
    if (!gs) return
    if (!next) { setError(`That ${what} isn't possible right now.`); return }
    setError(null); setBusy(true)
    try { await updateRoomPaths(lotrPatch(gs, next)) } catch { setError('Couldn’t reach the table. Check your connection and try again.') } finally { setBusy(false) }
  }
  const doPlay = (i: number) => { setRead(null); void commit(playCard(gs, me, i, Math.random), 'move') }
  const doDiscard = (i: number) => { setRead(null); void commit(discardCard(gs, me, i, Math.random), 'discard') }
  const doBuild = (id: string) => { setLandmarkRead(null); setLandmarksOpen(false); void commit(takeLandmark(gs, me, id, Math.random), 'Landmark') }
  const doChoose = (c: Choice) => void commit(choose(gs, me, c, Math.random), 'choice')

  // ── the end ─────────────────────────────────────────────────────────────────────────────────────
  if (gs.phase === 'ended' && !showTable) {
    return (
      <>
        <EndView st={gs} me={me} top={top} isHost={lotrAmHost} onTable={() => setShowTable(true)}
          onPlayAgain={() => void commit(playAgain(gs, Math.random), 'new game')} onLeave={() => setConfirming(lotrAmHost ? 'close' : 'leave')} />
        {confirming && <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />}
      </>
    )
  }

  const selCard = sel != null ? CARDS[gs.layout[sel]?.cardId] : null
  const selPrice = selCard ? cardPrice(gs, me, selCard) : null
  const short = selPrice ? Math.max(0, selPrice.total - mine.coins) : 0
  const revealSel = sel != null && myTurn ? revealsIfTaken(gs, sel) : 0
  const revealIdx = sel != null && myTurn ? gs.layout.map((s, k) => (!s.taken && !s.faceUp && s.coveredBy.includes(sel) && s.coveredBy.every(j => j === sel || gs.layout[j].taken) ? k : -1)).filter(k => k >= 0) : []
  const fl = frontLayout(front.length)
  const frontTop = top(gs.chapter === 3 ? 436 : 432)
  frontPos.current = new Map(front.map((f, k) => [f.i, { left: fl.left[k], small: fl.small }]))
  const ended = gs.phase === 'ended'
  // another turn: the last move was yours and the turn stayed with you (an Elves token, a Quest bonus, the Ents)
  const again = myTurn && gs.last?.by === me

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

  const tray = (
    <div className="tray" style={{ top: top(compact ? 564 + 3 : 564), paddingBottom: compact ? 'calc(var(--safe-bottom) + 12px)' : undefined, zIndex: 5 }}>
      <span key={`edge${turnBeat}`} className="edge fx" style={{ background: myTurn ? AMBER : EMBER, ...(myTurn ? { animation: 'lotr-sx 420ms cubic-bezier(.65,0,.35,1) both' } : {}) }} />
      {!myTurn && <span className="edge" style={{ background: EMBER }} />}
      <div className="th">
        <SideToken side={(myTurn || step ? mine : opp)?.side ?? 'fellowship'} size={26} />
        <b key={`t${turnBeat}`} className={myTurn ? 'fx' : undefined} style={{ font: '400 24px/28px var(--disp)', fontWeight: 400, ...(myTurn ? { animation: 'lotr-rise 260ms cubic-bezier(.2,.8,.2,1) 200ms both' } : {}) }}>
          {ended ? 'The end' : myTurn || step ? 'Your turn' : `${opp?.name}'s turn`}
        </b>
        <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, font: '700 15px var(--ui)' }}>
          <Coin size={22} n={(myTurn || step ? mine : opp)?.coins} /><span key={(myTurn || step ? mine : opp)?.coins} className="tick">{(myTurn || step ? mine : opp)?.coins}</span>
        </span>
        {compact && <button className="iconbt" aria-label="Views" onClick={() => setTabMenu(true)} style={{ marginRight: -8 }}><Ui name="cards" size={20} /></button>}
      </div>
      {again && <div className="sht" style={{ marginTop: 2, color: AMBER }}>Another turn</div>}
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
            <button className="bt s" disabled={busy} onClick={() => sel != null && doDiscard(sel)}><Coin size={22} n={`+${discardValue(gs, me)}`} /></button>
            <button className="bt p" disabled={busy || short > 0} onClick={() => sel != null && doPlay(sel)}>{short > 0 ? `Short by ${short}` : compact && selPrice.total === 0 ? 'Play · free' : 'Play'}</button>
          </div>
        </>
      ) : step ? (
        <div className="sht" style={{ marginTop: 10 }}>Choose, then the turn goes on.</div>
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
    <div className="lotr" style={{ background: '#1A1A1E' }}>
      {tab === 'table' && <>
        <Hero st={gs} me={me} them={them} top={top} hob={shownRoad?.hob} naz={shownRoad?.naz} ghost={roadGhost}
          flaring={flaring} dousing={dousing} onMenu={() => setMenu(true)} coinsTick />
        <StructureMap st={gs} top={top(gs.chapter === 3 ? 314 : 326)} selected={myTurn ? sel : null} reveal={revealIdx} dealt={dealt}
          onPick={i => { if (front.some(f => f.i === i)) { setSel(i); setRead(i) } }} />
        {front.map((f, k) => {
          const c = CARDS[f.slot.cardId]
          const price = cardPrice(gs, me, c)
          const deal = dealt != null ? { animation: `lotr-deal 420ms cubic-bezier(.2,.8,.2,1) ${300 + k * 80}ms both` } : undefined
          return (
            <FrontCard key={`${gs.chapter}-${f.i}`} c={c} left={fl.left[k]} top={frontTop} small={fl.small}
              sel={myTurn && sel === f.i} dim={!myTurn} cost={myTurn ? price.total : null} short={price.total > mine.coins}
              revealN={myTurn ? revealsIfTaken(gs, f.i) : 0} style={{ zIndex: 6, ...(fl.small ? { width: fl.w } : {}), ...deal }}
              label={`${cardTitle(c)}${myTurn ? `, ${price.total === 0 ? 'free' : `${price.total} coins`}` : ''}`}
              onClick={myTurn ? () => (sel === f.i ? setRead(f.i) : setSel(f.i)) : () => { setReadCard(c) }} />
          )
        })}
        {tray}
      </>}
      {tab === 'map' && <MapScreen st={gs} me={me} top={top} mapH={compact ? 400 : 460} landed={landed} />}
      {tab === 'played' && <PlayedView st={gs} me={me} top={top} onCard={c => setReadCard(c)} onToken={(t, owner) => setTokenRead({ t, owner })} />}
      {showNav && <TabBar tab={tab} onTab={t => { if (t === 'landmarks') { setTab('table'); setLandmarksOpen(true) } else setTab(t) }}
        landmarks={gs.landmarksOpen.length} pip={pip} bottom="calc(var(--safe-bottom) + 2px)" />}

      {/* O1 / M16: what Priya just did */}
      {banner && tab === 'table' && (
        <div key={banner.key} className="abs row fx" style={{ left: 16, right: 16, top: top(compact ? 187 : 196), minHeight: 64, gap: 10, padding: '8px 14px', borderRadius: 14, background: '#141418',
          boxShadow: `0 0 0 1.5px ${EMBER},0 8px 0 #08090F`, zIndex: 16, animation: 'lotr-banner 1860ms cubic-bezier(.2,.8,.2,1) both' }} role="status">
          <SideToken side={opp?.side ?? 'sauron'} size={32} />
          {banner.card ? <Mini c={banner.card} w={30} h={40} /> : <span className="chip" style={{ height: 40 }}><Ui name="tower" size={18} /></span>}
          <div style={{ font: '500 14px/19px var(--ui)' }}><b style={{ fontWeight: 700 }}>{banner.title}</b><br /><span className="sht">{banner.line}</span></div>
        </div>
      )}

      {fx.map(f => <span key={f.id} style={{ display: 'contents' }}>{f.node}</span>)}

      {/* choices (C1–C8): only for the player whose step it is */}
      {step && !ended && <ChoiceSheet st={gs} me={me} step={step} onChoose={doChoose} top={top} compact={compact} mapH={mapH} />}

      {/* reads */}
      {!step && read != null && gs.layout[read] && (
        <CardRead st={gs} me={me} c={CARDS[gs.layout[read].cardId]} top={top} compact={compact} canTake={myTurn && front.some(f => f.i === read)} reveals={revealsIfTaken(gs, read)}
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
    </div>
  )
}
