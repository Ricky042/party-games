import { memo, Profiler, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { useGame } from '../hooks/useGame'
import type { DcAnswer, DcPrompt, DcState } from '../types/dc'
import type { HeroId } from '../components/dc/types'
import type { LineUpProps } from '../components/dc/LineUp'
import { ConfirmRoomExit } from '../components/shared'
import { useIsAway } from '../design/roomCodeContext'
import { viewH, viewW } from '../design/simulate'
import { color, font, typeLabel } from '../components/dc/tokens'
import { buzz } from '../components/dc/Frame'
import { armSound, chime } from '../components/dc/sound'
import { DcNight } from '../components/dc/night'
import { LocationChips } from '../components/dc/LocationChips'
import { PrimaryButton, SecondaryButton, WaitingButton } from '../components/dc/BottomBar'
import { AnswerBand, AttackAnswers, Thumb } from '../components/dc/RoundA'
import { KnockSheet } from '../components/dc/KnockSheet'
import type { KnockFoe } from '../components/dc/KnockSheet'
import type { AnswerRow } from '../components/dc/RoundA'
import type { ResultTag } from '../components/dc/view'
import { LogRows, LogSheet, NewsSheet, NotAScratch, ShownScreen, TurnRecap } from '../components/dc/NewsViews'
import type { ShownCard } from '../components/dc/NewsViews'
import { AbilityChip, CharactersView, ScoreMedal, SealToast, SpellSheet, SpreadView, TransformView, WatchNight, ZoneSheet } from '../components/dc/JldViews'
import type { SpreadPile } from '../components/dc/JldViews'
import { JLD_TRANSFORMED } from '../data/dcJldCards'
import type { CharacterChoice } from '../components/dc/JldViews'
import {
  AttackView, CardView, ChoiceView, DraftView, HandView, HeroView, MenuView, HeroesDealtView, PilesView, PlayerView, RackView, RevealView, WatchView, YourTurnBanner,
} from '../components/dc/Views'
import type { ChoiceCard, PileTab, TableCard } from '../components/dc/Views'
import { MotionRoot, MotionMonitor, monitor, motionDebug, useDcMotion, useExit, EXIT, A, T, ms } from '../components/dc/motion'
import type { DcMotionApi } from '../components/dc/motion'
import { StripTalkContext, TalkSettingsContext, useTableTalk, useTalkSettings } from '../components/dc/emotes/useTableTalk'
import { EmotePicker, TalkLayer } from '../components/dc/emotes/TalkLayer'
import { ChatPane, TalkSetRow } from '../components/dc/emotes/ChatPane'
import {
  actOf, askingCardOf, attackText, defenseLine, faceOf, happenedTo, heroName, heroText, logLine, logTurns, playerLabel, seatsOf, takeItLine,
  promptWaitsForPlay, rwFace, setWolView, turnRecap, untouchedBy,
} from '../components/dc/view'
import type { HappenedItem, TurnRecapData } from '../components/dc/view'
import type { RwSource } from '../types/dc'
import { RwTheme } from '../components/dc/rework/theme'
import { Mark, SeatDisc } from '../components/dc/rework/parts'
import type { MarkId } from '../components/dc/rework/parts'
import { CoverBand, PackBar, PriceLine, RwHandView, RwPackView, RwReadView, RwToast, RwWatchView, litNote } from '../components/dc/rework/RwViews'
import type { RwChipData, RwSeat, RwSlot, RwTableCard } from '../components/dc/rework/RwViews'
import { BlackLanternView, CryptPickerView, DiscardSheet, HauntsSheet, PileRail, RisePayView, RoseBand, SurveilView } from '../components/dc/BnViews'
import { CryptMark, HauntMark } from '../components/dc/bnMarks'
import { CardFace } from '../components/dc/CardFace'
import { TypeMark, VpMark } from '../components/dc/marks'
import { HowTag, PillBars, PillNote } from '../components/dc/PillBars'
import { barsOf } from '../components/dc/barsData'
import { CMD_SHORT, CMD_WORDS } from '../components/dc/pills'
import { CORPS } from '../components/dc/wlLook'
import { CommanderMark } from '../components/dc/wlMarks'
import { RwAttackView, RwCardCall, RwDraftView, RwRevealView, RwStartView } from '../components/dc/rework/RwTakeovers'
import type { RwAttackProps } from '../components/dc/rework/RwTakeovers'
import { RwBackstoriesView, RwKeywordsView, RwMenuView, RwPilesView, RwPlayerView } from '../components/dc/rework/RwSheets'
import { buildCall } from '../components/dc/rework/calls'
import { rwMoment } from '../components/dc/rework/moments'
import { keepCopies, playDealt, playPassOut, playRwBeats, playUnlocked } from '../components/dc/rework/beats'
import { rwSeatHero } from '../components/dc/emotes/rwEmotes'
import { countersOn, frontInst, fxLabel, isTransformed, modsOn, packPriceParts, svLocked, svPriceParts, transformCost } from '../utils/dc/rework'
import { dcCard } from '../data/dcCards'
import {
  answerDc, answerForAway, kickNeed, voteKick, attackOn, baseId, hauntWent, wolCallCost, wolCommanderInst, buyCard, canAct, undoTo, undoable, UNDO_MAX, cardOf, dcPatch, endTurn, foesOf, nextPlayAll, passAway, playCard, promptOf, riddlerGain,
  settleDc, superVillainCost, trackSettler, dcAbilities, activateDcAbility, transformReady, transformSource, vpOf, waitingOn,
  pipsPlayed, priceOf, draftOf, draftPool, hasRise, risesFree, threshold, thresholdLine, wolPileTypeList, wolTideCount, wolTithe, wolWorksFromPile, wolCanCycle, wolCycle, WL_CYCLE_COST, WL_SWEEP, wolUndyingPlayable, wolUndyingCards, wolUndyingLeft,
} from '../utils/dcLogic'
import { revisedIn, setRevisedView } from '../data/dcBnRevised'

type GameHook = ReturnType<typeof useGame>

/** A choice that comes with your play may turn in over the last of its beats, this long before they end (ms at 1×). */
const PROMPT_TAIL = 440
/** Play All: how long after one card the next is played (its motion starts beside the last card's), and how often it
 *  looks whether it can go (ms). */
const PLAY_ALL_GAP = 300
/** The panel of what was done to you waits for the motion that did it, at most this long (ms). */
const NEWS_WAIT = 1200
/** ... and nothing shows less than this after a takeover (or the news arriving), so what the takeover held back starts first (ms). */
const AFTER_TAKEOVER = 250
const PLAY_ALL_POLL = 60
const lastN = (st: DcState, pred: (e: DcState['log'][number]) => boolean) => [...st.log].reverse().find(pred)?.n ?? 0

/**
 * The DC Deck-Building Game (HANDOFF_DC.md S2–S7): your turn split over two screens (your hand, then the rack),
 * someone else's turn watched live, and the takeovers that come out of turn (an attack, a choice a card asks for, a
 * new Super-Villain). Moves go through the engine (utils/dcLogic.ts) and are written with dcPatch. Every phone settles
 * a prompt once everyone has answered (the engine is deterministic, so they agree). An away player is never answered for
 * on a timer: the game waits for them; on their own turn the host can press Skip.
 */
/** The motion lab (/#/dc-lab) starts a situation on the rack, or with reduced motion; the game never passes these.
 *  `monitor: false`: no motion monitor (Claude Design's previews of the real screen). */
export interface DcLabOptions { view?: 'hand' | 'rack'; reduced?: boolean; monitor?: false }

export function DcGameScreen({ game, lab, onSettled }: { game: GameHook; lab?: DcLabOptions
  /** the tutorial (/#/tutorials/dc) waits for this: no beat playing */
  onSettled?: (settled: boolean) => void }) {
  const { dcGameState: gs, myPlayerId: me } = game
  // the faces read the revised base set in a Blackest Night game (data/dcBnRevised.ts), before anything is drawn
  setRevisedView(revisedIn(gs))
  setWolView(!!gs?.wol, gs?.wlEvolve)
  const motion = useDcMotion({
    log: gs?.log, me, seats: gs?.seatOrder ?? [],
    face: inst => (gs?.set === 'rework' ? rwFace(gs, gs.turn?.pid ?? me, inst) : faceOf(inst)), isWeakness: inst => baseId(inst).startsWith('weakness'),
    lineUp: gs?.lineUp ?? [], hand: gs?.players[me]?.hand ?? [], turn: gs?.turn?.pid ?? '',
    heroName: pid => heroName(gs?.players[pid]?.hero ?? ''),
    heroOf: pid => gs?.players[pid]?.hero ?? '',
    nameOf: pid => gs?.players[pid]?.name ?? '',
    night: gs?.set === 'jld',
    cryptOf: inst => ((gs?.bn || gs?.wol) ? Object.keys(gs.players).find(pid => (gs.players[pid].crypt ?? []).includes(inst)) : undefined),
  })
  // The motion monitor (components/dc/motion/monitor.tsx): in solo test mode, the lab, or with ?dcmotion
  const [watch] = useState(() => (!!lab && lab.monitor !== false) || game.isSoloMode || motionDebug())
  // noted as the new room renders (before the screen's layout effect plans its beats), so the move's timeline is in order
  const seenGs = useRef(gs)
  if (watch && seenGs.current !== gs) { seenGs.current = gs; monitor.room() }
  // the screen says when a takeover or a choice is up, so the news waits for it; and which cards you picked yourself
  const takeover = useRef(false)
  const picks = useRef(new Set<string>())
  const [logOpen, setLogOpen] = useState(false)
  // Table talk (final_A/dc-chat): emotes and bubbles over the game, CHAT in the LOG sheet, the picker on a hold of YOU.
  // The LOG sheet opens on CHAT if anything is unread, else on the tab used last.
  const [logTab, setLogTab] = useState<'log' | 'chat'>('log')
  const talk = useTableTalk({ talk: game.dcTalk, me, turn: gs?.turn?.pid ?? '', chatOnScreen: logOpen && logTab === 'chat' })
  const unreadRef = useRef(0)
  unreadRef.current = talk.unread
  const openLog = useCallback((open: boolean) => { if (open && unreadRef.current > 0) setLogTab('chat'); setLogOpen(open) }, [])
  const [covered, setCovered] = useState(false)
  // the Rework: each seat's masked rookie in its seat colour (README §4) stands in for a hero
  const rwTalk = gs?.set === 'rework'
  const players = useMemo(() => Object.fromEntries((gs?.seatOrder ?? []).map((id, i) => [id, { name: gs?.players[id]?.name ?? '', hero: rwTalk ? rwSeatHero(i) : gs?.players[id]?.hero || undefined }])), [gs?.seatOrder, gs?.players, rwTalk])
  const myHero = rwTalk ? rwSeatHero(Math.max(0, gs?.seatOrder.indexOf(me) ?? 0)) : gs?.players[me]?.hero || undefined
  useEffect(() => { onSettled?.(!motion.busy) }, [motion.busy]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <RwTheme on={gs?.set === 'rework'}>
    <DcNight.Provider value={gs?.set === 'jld'}>
    <TalkSettingsContext.Provider value={talk.enabled ? talk.settings : null}>
    <StripTalkContext.Provider value={talk.enabled ? talk.strip : null}>
      <MotionRoot {...motion.root} reduced={lab?.reduced}>
        {/* React's own timing of the screen's redraw, for the monitor (reported by development builds only) */}
        {watch ? (
          <Profiler id="dc" onRender={(_id, _phase, ms) => monitor.rendered(ms)}>
            <DcGameBody game={game} motion={motion.api} initialView={lab?.view} takeover={takeover} picks={picks} onLog={openLog} onCovered={setCovered} />
          </Profiler>
        ) : <DcGameBody game={game} motion={motion.api} initialView={lab?.view} takeover={takeover} picks={picks} onLog={openLog} onCovered={setCovered} />}
        {/* Blackest Night's flips: inside the motion root, whose animations they use */}
        {(gs?.bn || gs?.wol) ? <BnFlips gs={gs} me={me} /> : null}
      </MotionRoot>
      {gs ? <TableNews gs={gs} me={me} takeover={takeover} picks={picks} motionLeft={motion.api.timeLeft} /> : null}
      {gs ? <TableShown gs={gs} me={me} takeover={takeover} motionLeft={motion.api.timeLeft} /> : null}
      {/* not over the hero draft: it has no seats for the bubbles and the tip to point at */}
      {gs && gs.turn && talk.enabled ? <TalkLayer talk={talk} players={players} seatOrder={gs.seatOrder} me={me} covered={covered} /> : null}
      {talk.enabled && talk.picker.open ? <EmotePicker hero={myHero} heroName={rwTalk ? 'Your rookie' : heroName(myHero ?? '')} coolLeft={talk.picker.coolLeft} onSend={talk.picker.send} onClose={talk.picker.close}
        tab={talk.picker.tab} onTab={talk.picker.setTab} /> : null}
      {logOpen && gs ? <LogSheet turns={logTurns(gs, me)} onClose={() => setLogOpen(false)} heroOf={pid => gs.players[pid]?.hero || undefined}
        disc={rwTalk ? pid => <SeatDisc seat={Math.max(0, gs.seatOrder.indexOf(pid))} initial={(gs.players[pid]?.name ?? '?')[0].toUpperCase()} size={24} /> : undefined}
        chat={talk.enabled ? { tab: logTab, onTab: setLogTab, unread: talk.unread, pane: <ChatPane msgs={talk.chat} me={me} players={players} onSend={t => { void talk.sendChat(t) }} /> } : undefined} /> : null}
      {watch ? <MotionMonitor /> : null}
    </StripTalkContext.Provider>
    </TalkSettingsContext.Provider>
    </DcNight.Provider>
    </RwTheme>
  )
}

/** Cards shown to everyone (final_A/dc-pass, Round A 5): each run of 'show' entries from one card is a screen, queued,
 *  until OK. It doesn't wait for a takeover: a hand shown comes before the choice it leads to, which is a takeover. It
 *  starts from now on loading, so a reload replays nothing. */
function TableShown({ gs, me, takeover, motionLeft }: { gs: DcState; me: string; takeover: React.MutableRefObject<boolean>; motionLeft: () => number }) {
  const seen = useRef(gs.logCount)
  const [queue, setQueue] = useState<{ source: string; sourceBy?: string; fa: boolean; cards: ShownCard[] }[]>([])
  useEffect(() => {
    const fresh = gs.log.filter(e => e.n > seen.current)
    seen.current = gs.logCount
    const groups: { source: string; sourceBy?: string; fa: boolean; cards: ShownCard[] }[] = []
    let last: (typeof groups)[number] | undefined
    for (const e of fresh) {
      if (e.kind !== 'show' || !e.card) continue
      const source = e.source ?? ''
      last = groups.find(g => g.source === source)
      if (!last) {
        // whose card it was: the latest play of it, or a Super-Villain appearing (its First Appearance)
        const played = [...gs.log].reverse().find(x => x.n < e.n && (x.kind === 'play' || x.kind === 'attack') && x.card && baseId(x.card) === baseId(source))
        const fa = !played && !!dcCard(baseId(source)).superVillain
        last = { source, ...(played?.by ? { sourceBy: played.by } : {}), fa, cards: [] }
        groups.push(last)
      }
      last.cards.push({ n: e.n, card: e.card, by: e.by, ...(e.note ? { note: e.note } : {}), ...(e.from ? { from: e.from } : {}) })
    }
    if (groups.length) setQueue(q => [...q, ...groups])
  }, [gs])
  // a Super-Villain's reveal is read first (its First Appearance shows the hands after it)
  const [revealUp, setRevealUp] = useState(false)
  // top cards also wait for an attack's takeover and its motion, so the attack is seen first (Zilius Zox, the user
  // 2026-11-08); a hand shown comes before the choice it leads to, which is a takeover, so it doesn't wait for one
  const handsFirst = !!queue[0]?.cards.some(c => c.from === 'hand')
  useEffect(() => {
    if (!queue.length) return
    const check = () => setRevealUp(!!document.querySelector('[data-dc-reveal]') || (!handsFirst && (takeover.current || motionLeft() > 0)))
    check()
    const iv = window.setInterval(check, 150)
    return () => clearInterval(iv)
  }, [queue.length, handsFirst, takeover, motionLeft])
  const cur = queue[0]
  // once a screen is up it stays until it's done: a motion or takeover starting under it used to hide it, show the news
  // sheet in the gap and bring it back with a new clock, flipping between the two (the user's playtest, 2026-11-10)
  const curKey = cur?.cards[0]?.n ?? -1
  const [upKey, setUpKey] = useState(-1)
  const up = !!cur && (upKey === curKey || !revealUp)
  useEffect(() => { if (up && upKey !== curKey) setUpKey(curKey) }, [up, upKey, curKey])
  if (!cur) return null
  // waiting to show: the news waits too (whenClear), so the top card comes before what it did to you
  if (!up) return <div data-dc-show-wait="" hidden />
  // your choice that follows (a hand shown, then you pick): the bar says so
  const pr = promptOf(gs, me)?.prompt
  const choice = cur.cards.some(c => c.from === 'hand') && pr && pr.kind !== 'defend'
    ? /discard/i.test(pr.text ?? '') ? 'CHOOSE YOUR DISCARD' : /destroy/i.test(pr.text ?? '') ? 'CHOOSE WHAT TO DESTROY' : 'YOUR CHOICE'
    : undefined
  return <ShownScreen key={cur.cards[0].n} source={cur.source} {...(cur.sourceBy ? { sourceBy: cur.sourceBy } : {})} firstAppearance={cur.fa} cards={cur.cards} me={me}
    nameOf={pid => gs.players[pid]?.name ?? ''} heroOf={pid => gs.players[pid]?.hero || undefined} {...(choice ? { choice } : {})} onDone={() => setQueue(q => q.slice(1))} />
}

/** What the table should hear about, over whatever screen is up: what was just done to your cards (a panel you dismiss) and
 *  what the last player took (a recap that goes by itself). Neither shows over a takeover or a choice, or cards being
 *  shown; the panel also waits, briefly, for the motion that did it (whenClear). Both start from now on loading, so a
 *  reload replays nothing. */
function TableNews({ gs, me, takeover, picks, motionLeft }: { gs: DcState; me: string; takeover: React.MutableRefObject<boolean>; picks: React.MutableRefObject<Set<string>>; motionLeft: () => number }) {
  const seen = useRef(gs.logCount)
  const lastTurn = useRef(lastN(gs, e => e.kind === 'turn'))
  const [items, setItems] = useState<HappenedItem[]>([])
  const [recap, setRecap] = useState<TurnRecapData | null>(null)
  const [clear, setClear] = useState(false)
  // attacks that hit you, kept until they've finished: one that did nothing to you says so
  const hits = useRef<number[]>([])
  useEffect(() => {
    const fresh = happenedTo(gs, me, seen.current, picks.current)
    for (const e of gs.log) if (e.n > seen.current && e.kind === 'hit' && e.by === me) hits.current.push(e.n)
    // a Defense of yours stopped an Attack: NOT A SCRATCH! (Round A 2), the Attack and the Defense
    for (const e of gs.log) {
      if (e.n <= seen.current || e.kind !== 'defend' || e.by !== me || !e.card || !e.to) continue
      const atk = [...gs.log].reverse().find(x => x.n < e.n && x.kind === 'attack' && x.card && baseId(x.card) === baseId(e.to!))
      const name = dcCard(baseId(e.to)).name
      fresh.push({ n: e.n, card: e.card, line: `You avoided ${name}.`, source: atk?.by ? `${gs.players[atk.by]?.name ?? ''}’s ${name}` : name, ...(atk?.by ? { by: atk.by } : {}), scratch: { attack: e.to, defense: e.card } })
    }
    seen.current = gs.logCount
    hits.current = hits.current.filter(n => {
      if (!gs.log.some(e => e.n === n)) return false
      const what = untouchedBy(gs, me, n)
      if (typeof what === 'object') fresh.push({ n, card: what.card, line: `${dcCard(what.card).name} didn’t affect you.`, source: what.source, scratch: { attack: what.card } })
      // kept while it's still going; let go once it's done, whatever it did
      return what === 'going'
    })
    if (fresh.length) setItems(x => [...x, ...fresh].sort((a, b) => a.n - b.n))
    const turnN = lastN(gs, e => e.kind === 'turn')
    if (turnN > lastTurn.current) {
      lastTurn.current = turnN
      const r = turnRecap(gs, me)
      setRecap(r)
    }
  }, [gs, me, picks])
  // Shown as soon as they can be (they waited for all the motion and a second more, so came late): never over a takeover
  // or cards being shown (a show panel); the recap, along the top, doesn't wait for the motion; the panel of what was
  // done to you waits for the motion that did it, at most NEWS_WAIT.
  const [panelClear, setPanelClear] = useState(false)
  const hasRecap = !!recap, hasItems = items.length > 0
  useEffect(() => whenClear(hasRecap, setClear, takeover, motionLeft, false), [hasRecap, takeover, motionLeft])
  // each new item waits again for the motion that brought it
  useEffect(() => { setPanelClear(false); return whenClear(hasItems, setPanelClear, takeover, motionLeft, true) }, [hasItems, items.length, takeover, motionLeft])
  // what happened to you (final_A/dc-pass, Round A 1): the news sheet under the seats
  const mine = gs.players[me]
  // an Attack that didn't affect you comes first, on its own screen (Round A 2)
  const sc = items.find(x => x.scratch)
  if (hasItems && sc) return panelClear ? <NotAScratch item={sc} me={me} heroOf={pid => gs.players[pid]?.hero || undefined} onDone={() => setItems(x => x.filter(y => y !== sc))} /> : null
  if (hasItems) return panelClear ? <NewsSheet items={items} heroOf={pid => gs.players[pid]?.hero || undefined} onDone={() => setItems([])}
    counts={{ hand: mine?.hand.length ?? 0, deck: mine?.deck.length ?? 0, discard: mine?.discard.length ?? 0 }} /> : null
  return recap && clear ? <TurnRecap key={recap.pid + lastTurn.current} recap={recap} hero={gs.players[recap.pid]?.hero || undefined} onDone={() => setRecap(null)} /> : null
}

/** Sets `set` once the news can show: nothing taking over the screen, no cards being shown (a show panel), and with
 *  `waitMotion` the motion done or NEWS_WAIT gone by. Checked now, then every 100 ms; returns the effect's cleanup. */
function whenClear(on: boolean, set: (v: boolean) => void, takeover: React.MutableRefObject<boolean>, motionLeft: () => number, waitMotion: boolean) {
  if (!on) { set(false); return }
  let t0 = Date.now()
  // a takeover closing lets what it held back start (cards shown after Parallax appears): a moment for it to begin
  const ready = () => {
    if (takeover.current) { t0 = Date.now(); return false }
    const t = Date.now() - t0
    return t >= AFTER_TAKEOVER && !document.querySelector('[data-dc-show], [data-dc-show-wait]') && (!waitMotion || motionLeft() <= 0 || t >= NEWS_WAIT)
  }
  if (ready()) { set(true); return }
  const iv = window.setInterval(() => { if (ready()) { set(true); clearInterval(iv) } }, 100)
  return () => clearInterval(iv)
}

/** The screen itself; DcGameScreen wraps it in the motion layer (components/dc/motion). */
/** Memoised: it re-renders when the room (`game`) or its own state changes, not when a beat starts or ends. */
const DcGameBody = memo(function DcGameBody({ game, motion, initialView = 'hand', takeover, picks, onLog, onCovered }: { game: GameHook; motion: DcMotionApi; initialView?: 'hand' | 'rack'
  /** a sheet covers the game (the menu, your hero, piles, a player): table talk's layer hides under it */
  onCovered?: (covered: boolean) => void
  takeover: React.MutableRefObject<boolean>; picks: React.MutableRefObject<Set<string>>; onLog: (open: boolean) => void }) {
  const { dcGameState: gs, myPlayerId: me, dcAmHost, updateRoomPaths, leaveGame } = game
  const isAway = useIsAway()
  const gsRef = useRef(gs)
  gsRef.current = gs

  const [view, setView] = useState<'hand' | 'rack'>(initialView)
  const viewRef = useRef(view)
  viewRef.current = view
  const [zoom, setZoom] = useState<{ inst: string; from: 'hand' | 'lineUp' | 'kick' | 'superVillain' | 'look'; index?: number } | null>(null)
  // a pill in the TAP or ON bar (or War of Light's commander) tapped: its note is open (Round B 16p, W4a)
  const [pillSel, setPillSel] = useState<{ kind: 'tap' | 'on' | 'cmd'; key: string } | null>(null)
  const [sheet, setSheet] = useState<{ kind: 'piles'; tab: string } | { kind: 'player'; pid: string } | { kind: 'zone'; tab: string } | null>(null)
  // Blackest Night: the discard pile opened over the hand (3b), and Rise's pay step (3c)
  const [pileOpen, setPileOpen] = useState(false)
  // Round B 15b: the list of your Haunts, from the Crypt's badge
  const [hauntsOpen, setHauntsOpen] = useState(false)
  const [risePay, setRisePay] = useState<{ inst: string; sel: string | null } | null>(null)
  // Surveil (4a): this question's cards back on top, in order, and those moved into the pile
  const [surv, setSurv] = useState<{ id: number; top: string[]; binned: string[] } | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [choiceTab, setChoiceTab] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [heroOpen, setHeroOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  /** a card opened in full from a choice (READ), over the choice */
  const [reading, setReading] = useState<string | null>(null)
  // a choice waiting for you, stepped out of to look at your hand, the rack or your cards (a pill brings you back)
  const [peek, setPeek] = useState(false)
  // the same for an attack's takeover with nothing to answer (on its way to you, or the hit to acknowledge): which one
  // ('i:' pending id, 'h:' hit entry), so the pill brings you back to it and a new attack still takes over
  const [lookAway, setLookAway] = useState('')
  // round 3 §1: cards that joined the rack (your Surges) while you were on your table; TO THE RACK's badge
  const [rackNew, setRackNew] = useState(0)
  // round 3 §3: watching, the sheet of everything the turn's player has played (opened from the ribbon)
  const [spellOpen, setSpellOpen] = useState(false)
  const [spellTab, setSpellTab] = useState<'cards' | 'log'>('cards')
  // what was on screen last commit, so a sheet or the spread coming back from reading a card doesn't open again
  const shownLast = useRef('')
  // table talk: its layer hides under a sheet; MUTE in a player's view and TABLE TALK in the menu
  const talkSettings = useTalkSettings()
  useEffect(() => { onCovered?.(menuOpen || heroOpen || !!sheet) }, [menuOpen, heroOpen, sheet, onCovered])
  const muteRow = (pid: string) => talkSettings ? { on: talkSettings.prefs.muted.includes(pid), onToggle: () => talkSettings.toggleMute(pid) } : undefined
  useEffect(() => { setSpellOpen(false) }, [gs?.turn?.pid])
  // Hand ↔ rack: the page being left stays drawn underneath while the new one slides over it.
  const [under, setUnder] = useState<'hand' | 'rack' | null>(null)
  const underTimer = useRef<number>()
  useEffect(() => () => clearTimeout(underTimer.current), [])
  const turnPage = (to: 'hand' | 'rack') => {
    // what's playing on this page ends here: nothing of it comes over to the other
    motion.finish()
    if (to === 'rack') setRackNew(0)
    motion.page(to === 'rack' ? 1 : -1)
    setUnder(to === 'rack' ? 'hand' : 'rack')
    setView(to)
    clearTimeout(underTimer.current)
    underTimer.current = window.setTimeout(() => setUnder(null), ms(T.page) + 80)
  }
  // Justice League Dark: a choice, Seal mode or a Transform turns in over the screen you were on, and turns away after;
  // nothing simply replaces the screen. `screenNow` is what this render draws, among those; while rendering, the old
  // screen is still there to copy, for the turn (see "Which screen" below).
  const screenNow = useRef('other')
  screenNow.current = 'other'
  const lastScreen = useRef('other')
  const screenTurn = useRef<{ el: HTMLElement; how: 'enter' | 'wipe' | 'leave' | 'fade' } | null>(null)
  screenTurn.current = null
  useLayoutEffect(() => {
    lastScreen.current = screenNow.current
    if (screenTurn.current) motion.turnScreen(screenTurn.current.el, screenTurn.current.how)
  })
  // After every render of this screen (not only when the room changes): measure, compare, play the motion.
  useLayoutEffect(() => { motion.sync() })
  useEffect(() => { shownLast.current = (zoom ? 'zoom' : spellOpen ? 'spell' : sheet ? 'sheet:' + sheet.kind + ('pid' in sheet ? sheet.pid : '') : '') })
  type AttackProps = React.ComponentProps<typeof AttackView>
  const attackExit = useExit<AttackProps, 'blocked' | 'taken'>()
  const [busy, setBusy] = useState(false)
  // What this phone has already shown (log numbers), so a reload replays nothing old.
  const [seenReveal, setSeenReveal] = useState(() => (gs ? lastN(gs, e => e.kind === 'reveal' && !e.by) : 0))
  const [ackHit, setAckHit] = useState(() => (gs ? lastN(gs, e => e.kind === 'hit' && e.by === me) : 0))
  const [dealtSeen, setDealtSeen] = useState(() => !gs || gs.logCount > 1)
  const [turnBanner, setTurnBanner] = useState(0)
  const lastTurnSeen = useRef(gs ? lastN(gs, e => e.kind === 'turn' && e.by === me) : 0)
  // the attacks you've closed (their attack entries in the log): BLOCK or TAKE IT before it resolved. Its hit, when it
  // comes, has nothing more to show you. (A count of hits to skip came apart when the others' answers arrived out of
  // step, and the attack came up again.)
  const closedAttacks = useRef(new Set<number>())
  const attackN = (cardId: string, by: string) => gs ? lastN(gs, e => e.kind === 'attack' && e.card === cardId && e.by === by) : 0
  // how far your hand row is swiped (it's off screen while a card is read)
  const handScroll = useRef(0)
  const settling = useRef(0)
  const acting = useRef(false)
  const [, tick] = useState(0)

  const compact = viewH() < 740

  // Undo: the states before each of your undoable moves this turn, kept here (they're already in memory, so keeping
  // them costs nothing). The engine says whether a move can be taken back (undoable) and restores one (undoTo).
  const undoStack = useRef<DcState[]>([])
  useEffect(() => { if (gs?.turn?.pid !== me) undoStack.current = [] }, [gs?.turn?.pid, me])

  async function save(make: (st: DcState) => DcState | null, undoing = false) {
    const cur = gsRef.current
    if (!cur) return
    if (acting.current) { monitor.dropped(); return }
    const next = make(cur)
    if (!next) return
    monitor.tap()
    const stack = undoStack.current
    if (undoing) stack.pop()
    else if (cur.turn?.pid === me && next.turn?.pid === me && !next.turn.ending && (!cur.pending || cur.pending.prompts[me])) {
      if (cur.pending) {
        // your answer to your own card's question: the history stands only if it's still all takeable back
        if (stack.length && !undoable(stack[stack.length - 1], next, me)) undoStack.current = []
      } else if (undoable(cur, next, me)) {
        stack.push(cur)
        if (stack.length > UNDO_MAX) stack.shift()
      } else undoStack.current = []
    } else if (next.turn?.pid !== me || next.turn.ending) undoStack.current = []
    const patch = dcPatch(cur, next)
    if (cur.undo) patch.undo = null   // a room from before undo moved to the phone: drop the copies it carried
    acting.current = true
    setBusy(true)
    const t0 = performance.now()
    try { await updateRoomPaths(patch) } finally { acting.current = false; setBusy(false); monitor.write(performance.now() - t0) }
  }

  // Vote kick: the host's phone answers a kicked player's prompts and passes their turns, as an away player's
  useEffect(() => {
    const out = gs?.kicked ?? []
    if (!gs || !dcAmHost || !out.length || busy) return
    const pid = waitingOn(gs).find(id => out.includes(id))
    if (pid) { void save(s => { const n = answerForAway(s, pid); return n ? settleDc(n) ?? n : null }); return }
    if (gs.turn && out.includes(gs.turn.pid) && !gs.turn.ending) void save(s => passAway(s, s.turn!.pid, me))
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, dcAmHost, busy])
  // Every phone carries on once the last answer is in (whoever answered last may have been on another phone).
  useEffect(() => {
    const pend = gs?.pending
    if (!gs || !pend || settling.current === pend.id) return
    const next = settleDc(gs)
    if (!next) return
    settling.current = pend.id
    void updateRoomPaths(dcPatch(gs, next))
  }, [gs, updateRoomPaths])
  // An attack of the turn's, once it's answered: only the turn's phone carries it on (core.ts, "The attack track"), so it
  // never crosses a move of that player's. `busy`: a write of theirs was under way when the last answer came in.
  useEffect(() => {
    if (!gs?.bg?.pending || gs.pending || busy || trackSettler(gs, isAway) !== me) return
    if (settleDc(gs)) void save(s => settleDc(s))
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy, me, isAway])

  // Events in the log: your turn beginning, your hit skipped after a prompt.
  useEffect(() => {
    if (!gs) return
    const myTurn = lastN(gs, e => e.kind === 'turn' && e.by === me)
    if (myTurn > lastTurnSeen.current) {
      lastTurnSeen.current = myTurn
      chime('turn')
      setView('hand'); setZoom(null); setSheet(null)
      handScroll.current = 0
      setTurnBanner(myTurn)
      const t = setTimeout(() => setTurnBanner(0), 1400)
      return () => clearTimeout(t)
    }
  }, [gs, me])
  // a hit of an attack you've closed: seen
  useEffect(() => {
    if (!gs) return
    const hit = [...gs.log].reverse().find(e => e.kind === 'hit' && e.by === me)
    if (!hit || hit.n <= ackHit || !hit.card) return
    const n = lastN(gs, e => e.kind === 'attack' && e.n < hit.n && e.card === hit.card)
    if (closedAttacks.current.has(n)) setAckHit(hit.n)
  }, [gs, me, ackHit])

  // Away players are never answered for: whatever they're asked waits for them to come back, unless they're voted out
  // (vote kick, the user 2026-11-08, in place of the host's Skip).

  // The prompt waiting for you, and a fresh selection whenever it changes. One you've answered isn't asked again: if
  // it's still open, your answer didn't reach the room (refused while another write of this phone was under way, or
  // lost), and it goes again by itself (below). The attack takeover came back after TAKE IT, as the others answered.
  const sent = useRef<{ id: number; a: DcAnswer; tries: number } | null>(null)
  const asked = gs ? promptOf(gs, me) : null
  const mine = asked && sent.current?.id !== asked.pending.id ? asked : null
  const prompt: DcPrompt | undefined = mine?.prompt
  const promptKey = mine ? `${mine.pending.id}` : ''
  // your answer: a card you picked yourself isn't news to you
  const answerMe = (a: DcAnswer) => {
    a.cards.forEach(c => picks.current.add(c))
    if (mine) sent.current = { id: mine.pending.id, a, tries: 0 }
    return save(s => answerDc(s, me, a))
  }
  useEffect(() => {
    const s = sent.current
    if (!s || !gs || busy) return
    const open = promptOf(gs, me)
    if (!open || open.pending.id !== s.id) return
    // three goes, then it's asked again
    if (s.tries >= 3) { sent.current = null; tick(x => x + 1); return }
    s.tries += 1
    void save(st => answerDc(st, me, s.a))
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy, me])
  // a question for you: a chime, unless it came of your own move on your turn (a card you just played asking)
  const promptChimed = useRef(promptKey)
  useEffect(() => {
    setSelected([]); setChoiceTab(''); setPeek(false)
    if (!promptKey || promptChimed.current === promptKey) return
    promptChimed.current = promptKey
    const t = gsRef.current?.turn
    if (!(t?.pid === me && !t.ending)) chime('call')
  }, [promptKey, me])
  // the last Seal mode's prompt: a Seal from the Line-Up keeps you on the rack (design: the card flies into the pill on the
  // LINE-UP line)
  const sealModeKey = useRef('')
  // Justice League Dark: a choice that comes with your own play waits for the card to land and its Power to reach the
  // count, not for the last spark to fade (they finish under the choice as it turns in). Decided while rendering, not in an effect: the commit that brings the play must draw
  // the table, or its beats are planned on the choice's screen (the card arrives with no flight, a Surge for the rack
  // plays over your hand).
  const [holdPrompt, setHoldPrompt] = useState('')
  // Round A 9c: your Attack's answers, once everyone has answered: the band stays, all ✓, for a moment (the engine
  // carries on at the last answer, so the wait itself is gone)
  const lastAtk = useRef<{ card: string; name: string; rows: AnswerRow[] } | null>(null)
  const [answered, setAnswered] = useState<{ card: string; name: string; rows: AnswerRow[] } | null>(null)
  useEffect(() => {
    const was = lastAtk.current
    if (!was || !gs) return
    const still = [gs.bg?.pending, gs.pending].some(x => x && x.cont.by === me && Object.keys(x.prompts).length && !x.prompts[me])
    if (still) return
    lastAtk.current = null
    setAnswered({ ...was, rows: was.rows.map(r => (r.choosing ? { ...r, choosing: false, text: 'Answered.' } : r)) })
    const t = window.setTimeout(() => setAnswered(null), 2500)
    return () => clearTimeout(t)
  }, [gs, me])
  const [promptWas, setPromptWas] = useState(promptKey)
  if (promptKey !== promptWas) {
    setPromptWas(promptKey)
    // Seal mode just ended: the rack, decided here so that what follows (its draw) is measured on it, not on your hand
    if (promptWas && sealModeKey.current === promptWas && gs?.turn?.pid === me) setView('rack')
    // ... and Blackest Night's, after a Rise: the card comes back to the hand and is played before it asks (#269)
    const risen = !!(gs?.bn || gs?.wol) && gs.log.slice(-4).some(e => e.kind === 'replay' && e.by === me)
    if (promptKey && (gs?.set === 'jld' || risen) && promptWaitsForPlay(gs!.log, me)) setHoldPrompt(promptKey)
  }
  useEffect(() => {
    if (!holdPrompt) return
    const key = holdPrompt
    let t = 0
    const after = (wait: number) => {
      t = window.setTimeout(() => {
        const left = motion.timeLeft() - ms(PROMPT_TAIL)
        if (left > 0) { after(left + 20); return }
        setHoldPrompt(h => (h === key ? '' : h))
      }, wait)
    }
    after(ms(T.play + 160))
    return () => clearTimeout(t)
    // the hold starting is what starts it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdPrompt])
  useEffect(() => { if (prompt?.kind === 'defend') buzz() }, [promptKey, prompt?.kind])
  // no Defense in hand: you still hear the attack as it's played, not when the others have finished deciding
  const incoming = gs ? attackOn(gs, me) : null
  const incomingId = incoming && incoming.by && !incoming.pending.prompts[me] ? incoming.pending.id : 0
  const [ackAttack, setAckAttack] = useState(0)
  useEffect(() => { if (incomingId) { buzz(); chime('call') } }, [incomingId])
  // the sound needs a tap first (sound.ts)
  useEffect(() => { armSound() }, [])

  // Play All: one card per move, so your hand stays and each card leaves it as it's played, the next one starting
  // PLAY_ALL_GAP after the last, beside its motion (overlapNext: neither cutting it short nor waiting for it), so each
  // +N POWER reaches the count as it lands. A round is the hand as it was when it began: a card drawn on the way joins
  // the next round as soon as it's face up in your hand (motion.dealing), not once the whole deal, and everything else,
  // has landed (the hand stood still for two seconds). A Location goes first; a card that asks something goes last,
  // alone, once the others have landed and been dealt, so its question doesn't cover them.
  const [playingAll, setPlayingAll] = useState(false)
  const playAllRound = useRef<string[] | null>(null)
  const playAllLast = useRef(0)
  useEffect(() => {
    playAllRound.current = null
    if (!playingAll) return
    const pid = me
    let t = 0
    // a timer of its own, reading the room through gsRef: waiting doesn't redraw the screen
    const step = () => {
      const st = gsRef.current
      const again = () => { t = window.setTimeout(step, PLAY_ALL_POLL) }
      if (!st || st.turn?.pid !== pid || st.turn.ending) { setPlayingAll(false); return }
      if (!canAct(st, pid) || acting.current) { again(); return }
      // Only the cards in your hand when you pressed it (the user, 2026-11-08): a card drawn since is never played, and
      // it stops when what's left of those asks something (it skips cards that ask) or none are left
      if (!playAllRound.current) playAllRound.current = st.players[pid].hand.filter(k => !motion.dealing(k))
      const pick = nextPlayAll(st, pid, playAllRound.current.filter(k => st.players[pid].hand.includes(k)))
      if (!pick || pick.asks) { setPlayingAll(false); return }
      if (Date.now() - playAllLast.current < PLAY_ALL_GAP) { again(); return }
      playAllLast.current = Date.now()
      if (!pick.asks) motion.overlapNext()
      const card = pick.card
      void save(s => playCard(s, pid, card))
      again()
    }
    step()
    return () => clearTimeout(t)
    // save and motion read the latest state through refs; it starts and stops with the button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingAll, me])
  useEffect(() => { setPlayingAll(false) }, [gs?.turn?.pid])

  const seats = useMemo(() => (gs ? seatsOf(gs, me, isAway) : []), [gs, me, isAway])

  // ── Justice League Dark ──
  const [charPick, setCharPick] = useState<string | null>(null)
  // a Transform or Revert of yours this phone hasn't shown yet (the takeover waits for its button)
  const [seenTf, setSeenTf] = useState(() => (gs ? lastN(gs, e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : 0))
  // a Revert that comes with your play (from your table) waits for the card to land too, as a choice does
  const tfN = gs?.set === 'jld' ? lastN(gs, e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : 0
  const tfKey = tfN > seenTf ? 'tf:' + tfN : ''
  const [tfWas, setTfWas] = useState(tfKey)
  if (tfKey !== tfWas) {
    setTfWas(tfKey)
    // (played from a card read in full, the screen before was that card; answering a choice, there's nothing left to land)
    if (tfKey && gs && !/^(prompt|seal)/.test(lastScreen.current) && promptWaitsForPlay(gs.log, me)) setHoldPrompt(tfKey)
  }
  const tfHeld = !!tfKey && holdPrompt === tfKey
  const held = tfHeld || (!!promptKey && holdPrompt === promptKey)
  // the Sealed toast (yours), and others' Transforms, for 1.6 s
  const [toast, setToast] = useState<{ n: number; title: string; line: string } | null>(null)
  // a dashed gap where a card was just Sealed from your hand (README 06)
  const [sealGap, setSealGap] = useState(false)
  const sealGapTimer = useRef<number>()
  useEffect(() => () => clearTimeout(sealGapTimer.current), [])
  const closeToast = (n: number) => setToast(x => (x && x.n === n ? null : x))
  // a card just Transformed into your hand: it pops in with a glow (README §5, "on INTO YOUR HAND")
  const [glowKey, setGlowKey] = useState<string | undefined>()
  const glowTimer = useRef<number>()
  useEffect(() => () => clearTimeout(glowTimer.current), [])
  const seenToast = useRef(gs?.logCount ?? 0)
  useEffect(() => {
    if (!gs || gs.set !== 'jld') return
    const fresh = gs.log.filter(e => e.n > seenToast.current)
    seenToast.current = gs.logCount
    const seals = fresh.filter(e => e.kind === 'seal' && e.by === me)
    const others = fresh.filter(e => (e.kind === 'transform' || e.kind === 'revert') && e.by !== me)
    const surges = fresh.filter(e => e.kind === 'surge' && e.by === me)
    if (surges.length && view === 'hand') setRackNew(x => x + surges.length)
    if (fresh.some(e => e.kind === 'turn')) setRackNew(0)
    if (seals.some(e => e.from === 'hand')) {
      setSealGap(true)
      clearTimeout(sealGapTimer.current)
      sealGapTimer.current = window.setTimeout(() => setSealGap(false), ms(760) + 1600)
    }
    // on your own turn the flights say it; a banner as well only got in the way
    const mine = gs.turn?.pid === me
    let next: { title: string; line: string } | null = null
    if (seals.length && !mine) {
      const last = seals[seals.length - 1]
      const pile = gs.players[me]?.scorePile ?? []
      next = {
        title: seals.length > 1 ? `${seals.length} SEALED` : `SEALED · ${last.card ? cardOf(last.card).name.toUpperCase() : ''}`,
        line: `${fromWord(last.from)} · ${pile.length} in your score pile · ${vpOf(pile)} VP at the end`,
      }
    } else if (others.length) {
      const e = others[others.length - 1]
      next = { title: `${(gs.players[e.by]?.name ?? '').toUpperCase()} ${e.kind === 'transform' ? 'TRANSFORMED' : 'REVERTED'}`, line: logLine(gs, e) }
    }
    if (!next) return
    setToast({ n: gs.logCount, ...next })
    // view: read for the badge only; the effect runs on the room's change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, me])

  // ── The Rework (design_handoff_rework): its own screens' state ──
  // a card in play being flipped (the flip screen, 15); the clear confirm (07b); the menu's own sheets
  // a card read in full: its other face, turned over to look at (README §2.5)
  const [rwOther, setRwOther] = useState(false)
  useEffect(() => { setRwOther(false) }, [zoom?.inst])
  const [rwSheet, setRwSheet] = useState<'keywords' | 'backstories' | null>(null)
  // upkeep (06) is one screen for the engine's two questions: which to keep, then what to discard for them
  const [rwKeep, setRwKeep] = useState<string[] | null>(null)
  const [rwDiscards, setRwDiscards] = useState<string[]>([])
  const rwPaid = useRef<string[] | null>(null)
  useEffect(() => { setRwKeep(null); setRwDiscards([]) }, [gs?.turn?.pid])
  const rwAttackExit = useExit<RwAttackProps, 'blocked' | 'taken'>()
  // a toast of the Rework's moments: a flip, Accelerate, Rampage, Conquer (README §3, holds 2.4 s or a tap)
  const [rwToast, setRwToast] = useState<{ n: number; mark: MarkId; title: string; line: string } | null>(null)
  const seenRw = useRef(gs?.logCount ?? 0)
  useEffect(() => {
    if (!gs || gs.set !== 'rework') return
    // the log starts again at the first turn (the deal isn't news)
    if (gs.logCount < seenRw.current) seenRw.current = 0
    const fresh = gs.log.filter(e => e.n > seenRw.current)
    seenRw.current = gs.logCount
    const next = rwMoment(gs, me, fresh)
    if (next) setRwToast({ n: gs.logCount, ...next })
  }, [gs, me])

  // the Rework's own beats over the motion layer (rework/beats.ts): its moments from the log, DEALT! as the first turn
  // begins (M1), Hush unlocked (M15)
  const rwSeen = useRef(gs?.logCount ?? 0)
  const rwDraft = useRef(!gs?.turn)
  const rwLock = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!gs || gs.set !== 'rework') return
    if (gs.logCount < rwSeen.current) rwSeen.current = 0
    const fresh = gs.log.filter(e => e.n > rwSeen.current)
    rwSeen.current = gs.logCount
    if (rwDraft.current && gs.turn) playDealt()
    rwDraft.current = !gs.turn
    playRwBeats(gs, me, fresh)
    const top = gs.superVillains[0] ?? null
    const lockedNow = svLocked(gs) ? top : null
    if (rwLock.current && !lockedNow && top === rwLock.current) playUnlocked()
    rwLock.current = lockedNow
  }, [gs, me])
  // M18 · the draft's pass: copies of the two you didn't keep, taken while they're drawn, slide off to your left
  const rwPass = useRef<{ step: string; copies: ReturnType<typeof keepCopies> }>({ step: '', copies: [] })
  useLayoutEffect(() => {
    if (!gs || gs.set !== 'rework' || gs.turn) return
    const pend = gs.pending
    const step = pend?.cont.card === '_rw' ? pend.cont.step : ''
    if (rwPass.current.step === 'draft1' && step === 'draft2') playPassOut(rwPass.current.copies, foesOf(gs, me)[0] ?? '')
    const kept = pend?.answers[me]?.cards[0]
    rwPass.current = { step, copies: step === 'draft1' && kept ? keepCopies([...document.querySelectorAll<HTMLElement>('[data-dc^="hand:"]')].filter(el => el.dataset.dc !== 'hand:' + kept)) : rwPass.current.copies }
  }, [gs, me])

  // Blackest Night (SPEC §5, Threshold on): when yours comes on, each Threshold tag in your hand turns gold, 60 apart,
  // once the gauge has flooded; `thFlash` holds while that plays
  const thOn = !!(gs?.bn || gs?.wol) && !!gs.turn && threshold(gs, me)
  const thWas = useRef(thOn)
  const [thFlash, setThFlash] = useState(false)
  useEffect(() => {
    const was = thWas.current
    thWas.current = thOn
    if (!thOn || was) return
    setThFlash(true)
    const id = window.setTimeout(() => setThFlash(false), 1600)
    return () => window.clearTimeout(id)
  }, [thOn])

  // ── Justice League Dark · 02 · Characters dealt: everyone keeps one before the first turn ──
  if (gs && gs.set === 'jld' && !gs.turn) {
    const pend = gs.pending
    const p = gs.players[me]
    if (!pend || pend.cont.card !== '_setup' || !p) return null
    const mine = pend.prompts[me]
    const kept = pend.answers[me]?.option
    const ids = p.dealt ?? mine?.options?.map(o => o.id) ?? []
    const choices: CharacterChoice[] = ids.map(id => {
      const lines = heroText(id).split('\n')
      const paid = lines.find(l => /^Discard [^:]+: /.test(l))
      return { id, name: heroName(id), text: lines.filter(l => l !== paid).join(' '), ...(paid ? { paid } : {}) }
    })
    const choosing = Object.keys(pend.prompts).filter(id => !pend.answers[id])
    const status = gs.seatOrder.filter(id => id !== me).map(id => {
      const name = gs.players[id]?.name ?? ''
      return pend.answers[id] ? `${name} has chosen` : isAway(id) ? `${name} is away · waiting for them` : `${name} is choosing`
    }).join(' · ')
    return (
      <CharactersView seats={seats} choices={choices} selected={kept ?? charPick} onSelect={setCharPick} status={status}
        waitingFor={kept || !mine ? choosing.map(id => gs.players[id]?.name ?? '') : undefined}
        onKeep={() => { if (charPick) void save(s => answerDc(s, me, { cards: [], option: charPick })) }} />
    )
  }
  // ── The Rework · 03–05 · the Backstory draft: everyone keeps one of three, then one of the two passed to them ──
  if (gs && gs.set === 'rework' && !gs.turn) {
    const pend = gs.pending
    const p = gs.players[me]
    if (!pend || pend.cont.card !== '_rw' || !p) return null
    const round = pend.cont.step === 'draft2' ? 2 : 1
    const ask = pend.prompts[me]
    const kept = pend.answers[me]?.cards[0]
    const order = gs.seatOrder
    const at = order.indexOf(me)
    const left = gs.players[foesOf(gs, me)[0]]
    const right = gs.players[order[(at - 1 + order.length) % order.length]]
    const seatsRw = order.map((id, i) => ({ id, name: gs.players[id]?.name ?? '', seat: i, isYou: id === me, away: isAway(id) }))
    const status = order.filter(id => id !== me).map(id => ({ seat: order.indexOf(id), initial: (gs.players[id]?.name ?? '?')[0].toUpperCase(),
      text: pend.answers[id] ? '✓ ' + (round === 2 ? 'Done' : 'Kept') : isAway(id) ? 'Away · waiting' : '… Choosing' }))
    const choosing = Object.keys(pend.prompts).filter(id => !pend.answers[id] && id !== me).map(id => gs.players[id]?.name ?? '')
    const waiting = choosing.length ? `Waiting for ${choosing.join(' and ')}${round === 2 ? ' · then the game starts' : ''}` : 'Dealing…'
    const disc = (q: typeof left | undefined) => q ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, verticalAlign: 'middle' }}><SeatDisc seat={order.indexOf(q.id)} initial={q.name[0]?.toUpperCase() ?? '?'} size={22} /><b>{q.name}</b></span> : null
    const readInst = reading && (ask?.cards.includes(reading) || p.deck.includes(reading)) ? reading : null
    const read = readInst ? (
      <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
        <RwReadView card={rwFace(gs, me, readInst, false)} back={{ label: 'Draft', onPress: () => setReading(null) }} where="Backstory · yours all game if you keep it" />
      </div>
    ) : null
    // round 2 answered: 05, what you start with
    if (round === 2 && kept) {
      return <>{read}<RwDraftView seats={seatsRw} step="done" line="Shuffled into your deck with 6 Punch and 2 Vulnerability. Ten cards; you draw five."
        cards={[...p.deck, kept].map(c => ({ key: c, card: rwFace(gs, me, c, false) }))} onRead={setReading} status={status} waiting={waiting} /></>
    }
    if (!ask) return null
    const line = round === 1
      ? <>Keep one. The other two go to {disc(left)} <Mark k="pass" size={16} /></>
      : <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>{disc(right) ? <>{disc(right)}<span>· keep one. The other is out of the game.</span></> : 'Keep one. The other is out of the game.'}</span>
    const pick = kept ?? selected[0]
    return (
      <>
        {read}
        <RwDraftView seats={seatsRw} step={round} line={line} cards={ask.cards.map(c => ({ key: c, card: rwFace(gs, me, c, false) }))}
          selected={pick} onSelect={kept ? undefined : key => setSelected([key])} onRead={setReading}
          kept={round === 2 && p.deck[0] ? rwFace(gs, me, p.deck[0], false) : undefined} status={status}
          waiting={kept ? waiting : undefined} onKeep={() => { const k = selected; setSelected([]); void answerMe({ cards: k }) }} />
      </>
    )
  }
  // ── The hero draft (Blackest Night, or the base set with the draft on): one pick at a time; the first to pick plays last ──
  if (gs && !gs.set && !gs.turn) {
    const d = draftOf(gs)
    if (!d) return null
    const n = d.order.length
    const nth = (k: number) => ['1ST', '2ND', '3RD', '4TH', '5TH'][k - 1] ?? k + 'TH'
    const mine = gs.pending?.prompts[me]
    const myPick = !!mine && !gs.pending?.answers[me]
    const at = d.order.indexOf(me)
    const p0 = gs.players[me]
    const order = d.order.map((id, i) => ({ id, name: gs.players[id]?.name ?? '', picking: id === d.picking, you: id === me, plays: nth(n - i), last: i === n - 1,
      ...(gs.players[id]?.hero ? { hero: heroName(gs.players[id].hero), heroId: gs.players[id].hero } : {}) }))
    const takenBy: Record<string, string> = Object.fromEntries(gs.seatOrder.filter(id => gs.players[id].hero).map(id => [gs.players[id].hero, id === me ? 'You' : gs.players[id].name]))
    const pool = draftPool(gs)
    const heroes = pool.map(id => ({ id, name: heroName(id), text: heroText(id), ...(id.startsWith('bn') ? { bn: true } : {}), ...(id.startsWith('wl') ? { wl: true } : {}), ...(takenBy[id] ? { takenBy: takenBy[id] } : {}) }))
    const note = `${pool.length} heroes for ${n} players · one goes back in the box`
    const picker = d.picking ? (gs.players[d.picking]?.name ?? '') : ''
    const mineHero = p0?.hero ? heroName(p0.hero) : ''
    // the cover always shows a hero: the one tapped, else your own, else the first still on the rack
    const shownHero = charPick || p0?.hero || heroes.find(h => !h.takenBy)?.id || null
    return (
      <DraftView seats={seats} order={order} heroes={heroes} selected={shownHero} onSelect={setCharPick} myPick={myPick} note={note}
        youPlay={at < 0 ? undefined : nth(n - at)}
        waiting={d.picking && isAway(d.picking) ? `${picker} is away · waiting` : `${picker} is picking${mineHero ? ' · you have ' + mineHero : ''}`}
        onPick={() => { const h = charPick || shownHero; if (h && !takenBy[h]) { setCharPick(null); void save(s => answerDc(s, me, { cards: [], option: h })) } }} />
    )
  }
  if (!gs || !gs.turn) return null
  const t = gs.turn
  const p = gs.players[me]
  if (!p) return null
  takeover.current = false
  const myTurn = t.pid === me
  // your cards show what you played while your turn is in play; once it's ending (a Super-Villain's First Appearance
  // asking you to choose, Black Manta's discard your hand), your new hand, which you need to see to choose
  const playing = myTurn && !t.ending
  const can = canAct(gs, me)
  const jld = gs.set === 'jld'
  const rework = gs.set === 'rework'
  const pips = rework ? [...pipsPlayed(gs)].map(s => s[0].toUpperCase() + s.slice(1)) : []
  /** a card's face as its owner has it: the Rework's counters and Mods on it */
  const face = (owner: string, inst: string) => (rework ? rwFace(gs, owner, inst) : faceOf(inst))
  /** your own hand's tiles: Blackest Night's Threshold tags go gold while yours is on, and show your line when it isn't 7 */
  const thTagged = thFlash ? p.hand.filter(c => /Threshold —/.test(cardOf(c).text)) : []
  const myHandFace = (inst: string) => ((gs.bn || gs.wol) ? { ...face(me, inst), threshold: { on: threshold(gs, me), line: gs.wol ? 7 : thresholdLine(gs, me),
    ...(thTagged.includes(inst) ? { flash: 600 + 60 * thTagged.indexOf(inst) } : {}) },
    // War of Light: Tide and Delirium met on your own hand during your turn (README_ROUND_W.md W2)
    ...(gs.wol && myTurn ? { wlMet: { tide: wolTideCount(gs), delirium: wolPileTypeList(gs, me).length >= 4, tithe: wolTithe(gs, me) } } : {}) } : face(me, inst))

  // War of Light: Tide's chip on the table, only you, on your turn; gold when a Tide in your hand is met (W7)
  const tideN = gs.wol && myTurn ? wolTideCount(gs) : 0
  const tideChip = gs.wol && myTurn ? { n: tideN, on: p.hand.some(c => { const m = /Tide (\d) —/.exec(cardOf(c).text); return !!m && tideN >= Number(m[1]) }) } : null

  // ── Pieces every view uses ──
  const played: TableCard[] = t.playedInsts.filter(inst => cardOf(inst).type !== 'location' && !cardOf(inst).ongoing
    // Justice League Dark: only what's still in play, borrowed, or left it by a Seal or a destroy (a dashed place);
    // a card that went back to the hand or a stack (a Weakness played to return it) isn't on the table
    && (!jld || t.played.includes(inst) || t.borrowed.some(b => b.inst === inst) || !!gs.players[t.pid]?.scorePile.includes(inst) || gs.destroyed.includes(inst))
    // the Rework: what's still on the table (a Ritual set aside, a Mod attached and a kept Deployed card aren't)
    && (!rework || t.played.includes(inst))).filter((inst, i, all) => !rework || all.indexOf(inst) === i).map((inst, i) => ({
    key: inst + '@' + i, card: face(t.pid, inst),
    ...(jld && !t.played.includes(inst) && !t.borrowed.some(b => b.inst === inst) && (gs.players[t.pid]?.scorePile.includes(inst) || gs.destroyed.includes(inst)) ? { gone: true } : {}),
    // Blackest Night: a card that went to a Crypt from the table (risen, then destroyed; played from a Crypt and back)
    ...((gs.bn || gs.wol) && !t.played.includes(inst) && Object.values(gs.players).some(pl => pl.crypt?.includes(inst)) ? { gone: true, goneWord: 'Into the Crypt' } : {}),
  }))
  // Justice League Dark's rack: the stacks row (also under Seal mode), and how far Surges have grown the Line-Up
  const rackStacks = () => ({
    sv: gs.superVillains[0] ? {
      card: gs.svFaceUp ? faceOf(gs.superVillains[0]) : undefined, faceDown: !gs.svFaceUp, cost: superVillainCost(gs) ?? cardOf(gs.superVillains[0]).cost,
      count: gs.superVillains.length, affordable: can && (superVillainCost(gs) ?? 99) <= t.power,
    } : null,
    ritual: gs.kicks.length ? { face: faceOf(gs.kicks[gs.kicks.length - 1]), count: gs.kicks.length, affordable: can && t.power >= 3 } : null,
    zone: gs.transformZone?.length ?? 0, power: t.power,
    onOpen: (what: 'superVillain' | 'kick' | 'zone') => {
      motion.finish()
      if (what === 'zone') return setSheet({ kind: 'zone', tab: 'zone' })
      if (what === 'kick') { const k = gs.kicks[gs.kicks.length - 1]; if (k) { motion.zoomFrom(A.kick); setZoom({ inst: k, from: 'kick' }) } }
      else { const sv = gs.superVillains[0]; if (sv && gs.svFaceUp) { motion.zoomFrom(A.superVillain); setZoom({ inst: sv, from: 'superVillain' }) } }
    },
  })
  const surgedCount = Math.max(0, gs.lineUp.filter(Boolean).length - 5)
  // this turn's Surges and Seals from the Line-Up, for the SURGED tag and the gap a Seal leaves (README 03, 06)
  const turnN = lastN(gs, e => e.kind === 'turn')
  const surgedNow = new Set(jld ? gs.log.filter(e => e.n > turnN && e.kind === 'surge' && e.card).map(e => e.card!) : [])
  const sealedSlots = new Set(jld ? gs.log.filter(e => e.n > turnN && e.kind === 'seal' && e.from === 'lineUp' && e.slot !== undefined).map(e => e.slot!) : [])
  const lineUp = (mine: boolean): LineUpProps => {
    const svCost = superVillainCost(gs)
    const top = gs.superVillains[0]
    const live = gs.lineUp.filter(Boolean)
    // War of Light: the two cards there longest go at the end of the turn (2026-11-10)
    const wlNextOut = gs.wol ? (gs.wlOrder ?? []).filter(c => live.includes(c)).slice(0, WL_SWEEP) : []
    const outNames = wlNextOut.map(c => cardOf(c).name)
    return {
      ...(outNames.length ? { note: `At the end of this turn ${outNames.join(' and ')} ${outNames.length > 1 ? 'go' : 'goes'} to the bottom of the main deck` } : {}),
      slots: gs.lineUp.map((c, i) => {
        if ((rework || (gs.bn || gs.wol)) && c) {
          // the Rework: the price after pips and discounts, on the card's cost box (Blackest Night: Lasso of Truth's)
          const price = priceOf(gs, { from: 'lineUp', inst: c }) ?? cardOf(c).cost
          // War of Light (W8): the oldest card is NEXT OUT; the cards the last refill brought in are NEW
          const tab = gs.wol && wlNextOut.includes(c) ? 'NEXT OUT' as const : undefined
          return { kind: 'card' as const, card: { ...faceOf(c), cost: price }, affordable: mine && price <= t.power, need: price - t.power, ...(tab ? { tab } : {}) }
        }
        if (c) return { kind: 'card' as const, card: surgedNow.has(c) ? { ...faceOf(c), surged: true } : faceOf(c), affordable: mine && cardOf(c).cost <= t.power, need: cardOf(c).cost - t.power }
        if (rework) return { kind: 'gap' as const, note: gs.mainDeck.length ? 'Bought · a new Pack is dealt once this one is empty' : 'Main deck is empty' }
        // the refill only tops the Line-Up up to five, so a Surged Line-Up may not fill this place
        const refills = gs.lineUp.slice(0, i).filter(x => !x).length < 5 - gs.lineUp.filter(Boolean).length
        const then = refills ? ' · refills at the end of the turn' : ''
        return { kind: 'gap' as const, ...(!gs.mainDeck.length ? { note: 'Main deck is empty · this slot stays empty' } : sealedSlots.has(i) ? { note: 'Sealed' + then } : jld ? { note: 'Bought' + then } : {}) }
      }),
      kick: { count: gs.kicks.length, cost: 3, affordable: mine && t.power >= 3, need: 3 - t.power },
      superVillain: top ? {
        count: gs.superVillains.length, cost: svCost ?? cardOf(top).cost, faceDown: !gs.svFaceUp,
        ...(gs.svFaceUp ? { card: { ...faceOf(top), cost: svCost ?? cardOf(top).cost } } : {}),
        affordable: mine && svCost !== null && svCost <= t.power, need: (svCost ?? 0) - t.power,
      } : null,
      weaknessCount: gs.weaknesses.length, mainDeckCount: gs.mainDeck.length,
      ...(gs.wol ? { kickCard: { id: 'wlVp', name: '1 VP', text: 'Not in deck', empty: 'No VP left to buy' } } : {}),
      ...(jld ? {
        kickCard: { id: 'mysticRitual', name: 'Mystic Ritual', text: '+2 Power · Surge', empty: 'No Mystic Rituals left' },
        zone: { count: gs.transformZone?.length ?? 0, onOpen: () => setSheet({ kind: 'zone', tab: 'zone' }) },
      } : {}),
      onOpen: target => {
        motion.finish()
        if (target === 'kick') { const k = gs.kicks[gs.kicks.length - 1]; if (k) { motion.zoomFrom(A.kick); setZoom({ inst: k, from: 'kick' }) } }
        else if (target === 'superVillain') { const sv = gs.superVillains[0]; if (sv && gs.svFaceUp) { motion.zoomFrom(A.superVillain); setZoom({ inst: sv, from: 'superVillain' }) } }
        else { const c = gs.lineUp[target]; if (c) { motion.zoomFrom(A.lineUp(target)); setZoom({ inst: c, from: 'lineUp', index: target }) } }
      },
      onBuy: target => {
        if (!can || busy) return
        motion.finish()
        // the bought card flies as a copy of itself, taken now (the slot is refilled by the time its beat plans)
        if (target === 'kick') { motion.keepFrom(A.kick, A.kick, true); void save(s => buyCard(s, me, { from: 'kick' })) }
        else if (target === 'superVillain') void save(s => buyCard(s, me, { from: 'superVillain' }))
        else { const c = gs.lineUp[target]; if (c) { motion.keepFrom(A.lineUp(target), A.lineUp(target), true); void save(s => buyCard(s, me, { from: 'lineUp', inst: c })) } }
      },
    }
  }
  // YOU opens the menu (room code, your cards, your hero, leave); another seat opens that player
  const onSeat = (id: string) => (id === me ? setMenuOpen(true) : setSheet({ kind: 'player', pid: id }))
  const locations = p.locations.map(l => faceOf(l))
  const openLocation = (id: string) => { const inst = p.locations.find(l => baseId(l) === id); if (inst) setZoom({ inst, from: 'look' }) }
  // Atrocitus: the cards under your hero, readable
  const underCards = p.underHero.map(c => ({ key: c, card: faceOf(c) }))
  const readUnder = (key: string) => setZoom({ inst: key, from: 'look' })
  // the attack takeovers waiting for you (S4, below): on its way to you, and a hit to acknowledge
  const incomingOpen = !!incomingId && incomingId !== ackAttack && !!incoming && !closedAttacks.current.has(attackN(incoming.cardId, incoming.by))
  const hitOpen = (() => {
    const hit = [...gs.log].reverse().find(e => e.kind === 'hit' && e.by === me)
    if (!hit || hit.n <= ackHit || !hit.card) return null
    const attack = [...gs.log].reverse().find(e => e.kind === 'attack' && e.n < hit.n && e.card === hit.card)
    return attack && !closedAttacks.current.has(attack.n) ? { hit, attack, card: hit.card } : null
  })()
  const lookingFrom = prompt?.kind === 'defend' ? null
    : incomingOpen && lookAway === 'i:' + incomingId ? incoming!.cardId
    : hitOpen && lookAway === 'h:' + hitOpen.hit.n ? hitOpen.card : null
  const banner = (
    <>
      {lookingFrom ? <BackToCall name={dcCard(lookingFrom).name} onPress={() => { setZoom(null); setSheet(null); setLookAway('') }} /> : null}
      {turnBanner && !jld ? <YourTurnBanner key={turnBanner} /> : null}
      {/* After BLOCK or TAKE IT the takeover plays its exit over the screen beneath (it was drawn alone, and the screen
          went blank under it as it drained) */}
      {attackExit.exiting ? <AttackView {...attackExit.exiting.props} exit={attackExit.exiting.kind} blockedKey={attackExit.exiting.detail} /> : null}
      {peek && prompt ? <BackToCall name={faceOf(askingCardOf(prompt)).name} card={askingCardOf(prompt)}
        line={[faceOf(askingCardOf(prompt)).name, prompt.kind === 'choose' && prompt.verb ? prompt.verb.toLowerCase() + ' ' + prompt.max : '', prompt.kind === 'choose' ? selected.length + ' picked' : ''].filter(Boolean).join(' · ')}
        onPress={() => { setZoom(null); setSheet(null); setPeek(false) }} /> : null}
    </>
  )
  // ── The Rework: every screen in Direct Edition (design_handoff_rework/README.md) ──
  if (rework) {
    const order = gs.seatOrder
    const seatNo = (pid: string) => Math.max(0, order.indexOf(pid))
    const nameOf = (pid: string) => (pid === me ? 'You' : gs.players[pid]?.name ?? '')
    const rwSeats: RwSeat[] = order.filter(id => gs.players[id]).map(id => ({ id, name: gs.players[id].name, seat: seatNo(id), isYou: id === me, isTurn: id === t.pid && !t.ending, away: isAway(id) }))
    const lit = [...pipsPlayed(gs)] as RwSource[]
    const openLog = () => onLog(true)
    const onSeatRw = (id: string) => (id === me ? setMenuOpen(true) : setSheet({ kind: 'player', pid: id }))
    const turnStart = lastN(gs, e => e.kind === 'turn')
    // the Power each card made this turn (the +N tag on its mini)
    const madeBy = new Map<string, number>()
    for (const e of gs.log) if (e.n > turnStart && e.kind === 'play' && e.card && e.power) madeBy.set(e.card, e.power)
    const tableOf = (pid: string): RwTableCard[] => (t.pid === pid && !t.ending ? [...new Set(t.played)] : [])
      .map((inst, i) => ({ key: inst + '@' + i, card: rwFace(gs, pid, inst, true, 'play'), power: madeBy.get(inst) }))
    const chipsOf = (pid: string): RwChipData[] => {
      const q = gs.players[pid]
      if (!q) return []
      return [
        ...q.locations.map(l => {
          const dep = !!cardOf(l).rw?.deploy
          return { key: l, card: rwFace(gs, pid, l), kind: dep ? 'dep' as const : 'loc' as const, sub: dep ? (pid === t.pid && pid === me ? 'Deployed · kept' : 'Deployed · upkeep 1') : 'Location · stays' }
        }),
        ...(q.aside ?? []).map(a => ({ key: a, card: rwFace(gs, pid, a), kind: 'rit' as const, sub: pid === me ? 'Ritual · next turn' : `Ritual · ${q.name}’s next turn` })),
      ]
    }
    const readKey = (key: string) => setZoom({ inst: key.split('@')[0], from: 'look' })
    // the Pack: each slot, the price now for the turn's player, the gaps naming who bought them
    const lastDeal = lastN(gs, e => e.kind === 'refill')
    const boughtAt = (slot: number) => [...gs.log].reverse().find(e => e.n > lastDeal && e.kind === 'buy' && e.from === 'lineUp' && e.slot === slot)
    const priceNow = (c: string) => priceOf(gs, { from: 'lineUp', inst: c }) ?? cardOf(c).cost
    const buyAt = (i: number) => {
      const c = gs.lineUp[i]
      if (!c || !can || busy) return
      motion.finish()
      motion.keepFrom(A.lineUp(i), A.lineUp(i), true)
      void save(s => buyCard(s, me, { from: 'lineUp', inst: c }))
    }
    const slots = (mine: boolean, watching = false): RwSlot[] => gs.lineUp.map((c, i) => {
      if (c) {
        const pr = priceNow(c)
        return { kind: 'card' as const, card: rwFace(gs, t.pid, c, true, 'pack'), act: { can: mine && can && pr <= t.power, need: pr - t.power, onBuy: () => buyAt(i) } }
      }
      const b = boughtAt(i)
      const who = b ? nameOf(b.by) : ''
      if (watching && b && b.by === t.pid) return { kind: 'gap' as const, title: `${who} bought it`, line: b.card ? `${cardOf(b.card).name} · ${cardOf(b.card).cost}` : '' }
      return { kind: 'gap' as const, title: who ? `Bought · ${who}` : 'Bought', line: watching && b?.card ? cardOf(b.card).name : gs.mainDeck.length ? 'No refill till the Pack’s empty' : 'Main deck is empty' }
    })
    const svTop = gs.superVillains[0]
    const locked = svLocked(gs)
    const svCost = superVillainCost(gs)
    const openSv = () => { motion.finish(); if (svTop) { motion.zoomFrom(A.superVillain); setZoom({ inst: svTop, from: 'superVillain' }) } }
    const openKick = () => { motion.finish(); const k = gs.kicks[gs.kicks.length - 1]; if (k) { motion.zoomFrom(A.kick); setZoom({ inst: k, from: 'kick' }) } }
    const stacks = (mine: boolean) => ({
      kick: { count: gs.kicks.length, act: { can: mine && can && t.power >= 3 && gs.kicks.length > 0, need: 3 - t.power, onBuy: () => { if (!can || busy) return; motion.finish(); motion.keepFrom(A.kick, A.kick, true); void save(s => buyCard(s, me, { from: 'kick' })) } }, onOpen: openKick },
      sv: svTop ? {
        card: { ...rwFace(gs, t.pid, svTop), cost: svCost ?? cardOf(svTop).cost }, count: gs.superVillains.length, locked,
        act: { can: mine && can && svCost !== null && svCost <= t.power, need: (svCost ?? cardOf(svTop).cost) - t.power, onBuy: () => { if (!can || busy) return; motion.finish(); void save(s => buyCard(s, me, { from: 'superVillain' })) } },
        onOpen: openSv,
      } : null,
    })
    const countLine = `Main deck ${gs.mainDeck.length} · Weakness ${gs.weaknesses.length} · Super-Villains ${gs.superVillains.length} left`
    const toastEl = rwToast ? <RwToast key={rwToast.n} mark={rwToast.mark} title={rwToast.title} line={rwToast.line} onDone={() => setRwToast(x => (x && x.n === rwToast.n ? null : x))} /> : null
    const rwBanner = (
      <>
        {lookingFrom ? <BackToCall name={dcCard(lookingFrom).name} onPress={() => { setZoom(null); setSheet(null); setLookAway('') }} /> : null}
        {turnBanner ? <YourTurnBanner key={turnBanner} /> : null}
        {rwAttackExit.exiting ? <RwAttackView {...rwAttackExit.exiting.props} exit={rwAttackExit.exiting.kind} blockedKey={rwAttackExit.exiting.detail} /> : null}
        {peek && prompt ? <BackToCall name={prompt.cardId.startsWith('_') ? 'Upkeep' : faceOf(prompt.cardId + '#0').name} onPress={() => { setZoom(null); setSheet(null); setPeek(false) }} /> : null}
      </>
    )
    const rwLook = (inst: string) => setZoom({ inst, from: 'look' })

    // ── 20 · A Super-Villain revealed (every phone) ──
    const reveal = [...gs.log].reverse().find(e => e.kind === 'reveal' && !e.by)
    if (reveal && reveal.n > seenReveal && reveal.card) {
      const sv = reveal.card
      const pend = gs.pending
      takeover.current = true
      const chips = order.map(id => {
        const pr = pend?.prompts[id], a = pend?.answers[id]
        const status = pr && !a ? (id === me ? '▶ Your call' : isAway(id) ? 'Away · waiting' : '… Choosing')
          : a && pr?.kind === 'defend' && a.cards.length ? '✓ Defended' : a && pr?.verb === 'FLIP BACK' ? `· flipped back ${a.cards[0] ? cardOf(a.cards[0]).name : ''}` : pr ? '✓ Done' : '· nothing to do'
        return { seat: seatNo(id), initial: (gs.players[id]?.name ?? '?')[0].toUpperCase(), you: id === me, status: (id === me ? '' : gs.players[id].name + ' ') + status }
      })
      const ask = prompt?.verb === 'FLIP BACK' ? 'CHOOSE ONE TO FLIP BACK' : prompt?.verb === 'DISCARD' ? `CHOOSE ${prompt.max} TO DISCARD` : prompt?.kind === 'defend' ? 'DEFEND OR TAKE IT' : prompt ? 'YOUR CALL' : 'OK'
      return <div data-dc-reveal="" style={{ display: 'contents' }}><RwRevealView card={rwFace(gs, me, sv, false)} left={gs.superVillains.length} firstAppearance={cardOf(sv).firstAppearance ?? (attackText(baseId(sv), true) || undefined)}
        needsFlip={!!cardOf(sv).rw?.needsTransformed} chips={chips} action={ask} onAction={() => setSeenReveal(reveal.n)} /></div>
    }

    // ── 19 · An attack: your Defend prompt, or (no Defend in hand) a hit to see ──
    const others = othersLine(gs, me, isAway)
    if (prompt?.kind === 'defend' && !peek) {
      takeover.current = true
      const fa = prompt.by === ''
      const name = dcCard(prompt.cardId).name
      const props: RwAttackProps = {
        compact, attackCard: rwFace(gs, prompt.by || me, prompt.cardId + '#0', false), attackText: fa ? (cardOf(prompt.cardId + '#0').firstAppearance ?? attackText(prompt.cardId, true)) : attackText(prompt.cardId, false),
        caption: fa ? `${name} · First Appearance` : `${playerLabel(gs, prompt.by)} played ${name}`,
        defenses: prompt.cards.map(c => ({ key: c, card: rwFace(gs, me, c), line: defenseLine(c, name) })), others, takeIt: takeItLine(prompt.cardId, fa, gs), onTake: () => {},
      }
      return <RwAttackView {...props} onLook={() => { setZoom(null); setPeek(true) }}
        onBlock={key => { closedAttacks.current.add(attackN(prompt.cardId, prompt.by)); rwAttackExit.start(props, 'blocked', EXIT.blocked, key); void answerMe({ cards: [key] }) }}
        onTake={() => { closedAttacks.current.add(attackN(prompt.cardId, prompt.by)); rwAttackExit.start(props, 'taken', EXIT.taken); void answerMe({ cards: [] }) }} />
    }
    const hitProps = (card: string, by: string): RwAttackProps => ({
      compact, attackCard: rwFace(gs, by, card + '#0', false), attackText: attackText(card, false), caption: `${playerLabel(gs, by)} played ${dcCard(card).name}`,
      defenses: [], others, takeIt: takeItLine(card, false, gs), onTake: () => {},
    })
    if (incomingOpen && incoming && lookAway !== 'i:' + incomingId) {
      takeover.current = true
      const props = hitProps(incoming.cardId, incoming.by)
      return <RwAttackView {...props} onLook={() => { setZoom(null); setLookAway('i:' + incomingId) }}
        onTake={() => { closedAttacks.current.add(attackN(incoming.cardId, incoming.by)); rwAttackExit.start(props, 'taken', EXIT.taken); setAckAttack(incomingId) }} />
    }
    if (hitOpen && lookAway !== 'h:' + hitOpen.hit.n) {
      const { hit, attack, card } = hitOpen
      takeover.current = true
      const props = hitProps(card, attack.by)
      return <RwAttackView {...props} onLook={() => { setZoom(null); setLookAway('h:' + hit.n) }} onTake={() => { rwAttackExit.start(props, 'taken', EXIT.taken); setAckHit(hit.n) }} />
    }

    // ── Transform (the user's call, 2026-11-04): chosen as the card is played; Justice League Dark's takeover shows it
    // turning into its back, which goes into your hand ──
    const rwTf = [...gs.log].reverse().find(e => e.kind === 'transform' && e.by === me)
    if (rwTf && rwTf.n > seenTf && rwTf.card && rwTf.to) {
      takeover.current = true
      const n = rwTf.card.split('#')[1]
      const from = rwFace(gs, me, `${baseId(rwTf.card)}#${n}`, false), to = rwFace(gs, me, `${rwTf.to}#${n}`, false)
      return <TransformView kind="transform" medal={false} from={from} to={to} action="INTO YOUR HAND ✓" onDone={() => setSeenTf(rwTf.n)}
        captions={[`${from.name} → flipped for good`, `${to.name} → into your hand: play it for its own effect`]} />
    }

    // ── 06 · The start of your turn: Rituals resolved, then upkeep (the engine's two questions on one screen) ──
    if (prompt && !peek && prompt.cardId === '_upkeep') {
      takeover.current = true
      const rituals = gs.log.filter(e => e.n > turnStart && e.by === me && e.kind === 'discard' && e.note === 'Ritual resolved' && e.card).map(e => ({
        name: cardOf(e.card!).name, line: fxLabel(cardOf(e.card!).rw?.ritual ?? []).replace(/, /g, '. ') + '.',
      }))
      const deployed = p.locations.filter(c => cardOf(c).rw?.deploy)
      const second = prompt.verb === 'DISCARD'
      const keep = second ? deployed.filter(c => !gs.players[me].discard.includes(c)) : (rwKeep ?? deployed.slice(0, Math.min(deployed.length, p.hand.length)))
      const need = second ? prompt.min : keep.length
      // the second question: answered with the discards already picked, if they still fit
      if (second && rwPaid.current && rwPaid.current.length === prompt.min && rwPaid.current.every(c => prompt.cards.includes(c))) {
        const pay = rwPaid.current
        rwPaid.current = null
        void answerMe({ cards: pay })
      }
      return (
        <RwStartView seats={rwSeats} onSeat={onSeatRw} onLog={openLog} rituals={rituals} locked={second} onLook={() => { setZoom(null); setPeek(true) }}
          deployed={deployed.map(c => ({ key: c, card: rwFace(gs, me, c) }))} keep={keep}
          onKeep={(key, on) => setRwKeep(on ? [...new Set([...keep, key])].slice(0, p.hand.length) : keep.filter(k => k !== key))}
          hand={p.hand.map(c => ({ key: c, card: rwFace(gs, me, c) }))} discards={rwDiscards.filter(d => p.hand.includes(d)).slice(0, need)}
          onDiscard={key => setRwDiscards(d => d.includes(key) ? d.filter(x => x !== key) : need === 1 ? [key] : d.length >= need ? d : [...d, key])}
          need={need} onConfirm={() => {
            const pay = rwDiscards.filter(d => p.hand.includes(d)).slice(0, need)
            setRwDiscards([]); setRwKeep(null)
            if (second) { void answerMe({ cards: pay }); return }
            rwPaid.current = keep.length ? pay : null
            void answerMe({ cards: keep })
          }} />
      )
    }

    // ── 17, 22–24 · The card call: every other choice a card asks for ──
    if (prompt && !peek && !held) {
      takeover.current = true
      const answer = (cards: string[], option?: string) => void answerMe({ cards, ...(option ? { option } : {}) })
      const call = buildCall(gs, me, prompt, selected, { pick: key => setSelected([key]), skip: () => { setSelected([]); answer([]) } })
      const readInst = reading === 'source' ? (prompt.show?.[0] ?? prompt.cardId + '#0') : reading && (prompt.cards.includes(reading) || prompt.show?.includes(reading)) ? reading : null
      return (
        <>
          {readInst ? (
            <div style={{ position: 'fixed', inset: 0, zIndex: 49 }}>
              <RwReadView card={rwFace(gs, me, readInst, false)} back={{ label: 'Back', onPress: () => setReading(null) }} where={reading === 'source' ? 'The card asking' : 'A card you can pick'} />
            </div>
          ) : null}
          <RwCardCall key={promptKey} {...call} selected={selected} onRead={setReading} onLook={() => { setReading(null); setPeek(true) }}
            onToggle={key => {
              motion.finish()
              if (prompt.kind === 'option') { setSelected([key]); return }
              setSelected(s => s.includes(key) ? s.filter(k => k !== key) : prompt.max === 1 ? [key] : s.length >= prompt.max ? s : [...s, key])
            }}
            onConfirm={() => { const pick = selected; setSelected([]); if (prompt.kind === 'option') answer([], pick[0]); else answer(pick) }} />
        </>
      )
    }

    // ── 33 · The menu, 34 · Keywords, Your Backstories ──
    const ownedAll = [...p.hand, ...p.deck, ...p.discard, ...p.locations, ...(p.aside ?? []), ...(myTurn ? t.played : [])]
    const backstories = ownedAll.filter(c => cardOf(c).rw?.rarity === 'backstory' || !!dcCard(baseId(frontInst(c))).rw && dcCard(baseId(frontInst(c))).rw!.rarity === 'backstory')
    if (rwSheet === 'keywords') return <RwKeywordsView seats={rwSeats} onSeat={onSeatRw} onLog={openLog} onClose={() => setRwSheet(null)} />
    if (rwSheet === 'backstories') {
      if (zoom) return <RwReadView card={rwFace(gs, me, zoom.inst, false)} back={{ label: 'Backstories', onPress: () => setZoom(null) }} where="Your Backstory" />
      return <RwBackstoriesView seats={rwSeats} onSeat={onSeatRw} onLog={openLog} onRead={key => setZoom({ inst: key, from: 'look' })} onClose={() => setRwSheet(null)}
        cards={backstories.map(c => ({ key: c, card: rwFace(gs, me, c, false), where: pileOf(gs, me, c) === 'Played' ? 'In play' : 'In your ' + pileOf(gs, me, c).toLowerCase() }))} />
    }
    if (menuOpen) {
      return (
        <>
          <RwMenuView seats={rwSeats} onSeat={() => setMenuOpen(false)} onLog={openLog} roomCode={gs.roomCode} backstories={backstories.map(c => cardOf(c).name)}
            onCards={() => { setMenuOpen(false); setSheet({ kind: 'piles', tab: 'hand' }) }} onBackstories={() => { setMenuOpen(false); setRwSheet('backstories') }} onKeywords={() => { setMenuOpen(false); setRwSheet('keywords') }}
            talk={talkSettings ? { emotes: talkSettings.prefs.emotes, bubbles: talkSettings.prefs.bubbles,
              onEmotes: () => talkSettings.setPrefs(x => ({ ...x, emotes: !x.emotes })), onBubbles: () => talkSettings.setPrefs(x => ({ ...x, bubbles: !x.bubbles })) } : undefined}
            onLeave={() => setLeaving(true)} onClose={() => setMenuOpen(false)} />
          {leaving && <ConfirmRoomExit kind="leave" onCancel={() => setLeaving(false)} onConfirm={async () => { setLeaving(false); setMenuOpen(false); await leaveGame() }} />}
        </>
      )
    }

    // ── 10, 13, 21 · A card read in full ──
    if (zoom) {
      const c = zoom.inst
      const inHand = zoom.from === 'hand' && p.hand.includes(c)
      const inLine = zoom.from === 'lineUp' && gs.lineUp.includes(c)
      const isKick = zoom.from === 'kick'
      const isSv = zoom.from === 'superVillain' && gs.superVillains[0] === c && gs.svFaceUp
      const mineNow = myTurn && !t.ending
      const price = inLine ? priceNow(c) : isKick ? 3 : isSv ? (svCost ?? cardOf(c).cost) : cardOf(c).cost
      const affordable = mineNow && can && price <= t.power && !(isSv && locked)
      const buy = (b: Parameters<typeof buyCard>[2]) => ({ label: `${isSv ? 'DEFEAT' : 'BUY'} FOR ${price}`, onPress: () => { motion.finish(); setZoom(null); void save(s => buyCard(s, me, b)) } })
      const pw = madeBy.get(c) ?? (cardOf(c).rw?.fx.length === 1 && cardOf(c).rw!.fx[0].op === 'power' ? (cardOf(c).rw!.fx[0] as { n: number }).n : 0)
      const action = inHand && can ? { label: `PLAY IT${pw ? ' · +' + pw : ''}`, onPress: () => { motion.finish(); motion.keepFrom(A.cover, A.hand(c)); setZoom(null); void save(s => playCard(s, me, c)) } }
        : inLine && affordable ? buy({ from: 'lineUp', inst: c })
          : isKick && affordable && gs.kicks.length ? buy({ from: 'kick' })
            : isSv && affordable ? buy({ from: 'superVillain' }) : null
      const card = inLine ? rwFace(gs, t.pid, c, false, 'pack') : isSv ? { ...rwFace(gs, t.pid, c, false), cost: price } : rwFace(gs, zoom.from === 'hand' ? me : t.pid, c, false)
      const where = inHand ? `${p.hand.indexOf(c) + 1} of ${p.hand.length}` : inLine ? `Pack · ${(zoom.index ?? gs.lineUp.indexOf(c)) + 1} of ${gs.lineUp.length}`
        : isKick ? `Kick · ${gs.kicks.length} left` : isSv ? `Super-Villain · ${gs.superVillains.length} left` : ''
      const tf = cardOf(c).rw?.transform
      const tfNow = inHand ? transformCost(gs, me, c) : null
      // on your own turn the card call asks as you play it, so no hint (the user's call); off it, the same line on both
      // faces, so ↻ SEE stays put as the card turns
      const hint = inHand && tf && !mineNow ? (tfNow !== null && tfNow <= t.power ? `Play it and you can transform it for ${tfNow}: ${dcCard(tf.to).name} goes into your hand.` : `With ${tfNow ?? tf.cost} Power made, playing it lets you transform it instead.`) : ''
      // its other face, to look at: a front's back, a back's front
      const otherId = tf ? tf.to : cardOf(c).rw?.front
      const otherInst = otherId ? `${otherId}#${c.split('#')[1]}` : null
      const parts = inLine ? packPriceParts(gs, c) : isSv ? { printed: cardOf(c).cost, now: price, parts: svPriceParts(gs) } : null
      const flipNow = isSv && locked ? (p.hand.find(isTransformed) ?? p.hand.find(x => transformCost(gs, me, x) !== null)) : undefined
      const bands = isSv ? (
        <>
          {cardOf(c).firstAppearance ? <CoverBand tone="alarm" title="First Appearance · already happened">{cardOf(c).firstAppearance}</CoverBand> : null}
          {cardOf(c).rw?.needsTransformed ? (
            <CoverBand tone="ink" lock>{locked ? `Not yet: you have no transformed card in play.${flipNow ? (isTransformed(flipNow) ? ` ${cardOf(flipNow).name} is in your hand: play it and ${cardOf(c).name} can be defeated.` : ` ${cardOf(flipNow).name} in your hand can transform as you play it (↻${transformCost(gs, me, flipNow)}).`) : ''}` : `To defeat ${cardOf(c).name} you must have a transformed card in play.`}</CoverBand>
          ) : null}
        </>
      ) : undefined
      const short = viewW() < 375
      const waiting = isSv && locked && mineNow ? <WaitingButton><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Mark k="lock" size={16} col={color.card} />Play a flipped card first</span></WaitingButton>
        : (inLine || isSv || isKick) && mineNow && !affordable ? <WaitingButton>+{price - t.power} more Power</WaitingButton> : undefined
      return (
        <RwReadView card={rwOther && otherInst ? rwFace(gs, me, otherInst, false) : card} where={where} power={mineNow ? t.power : undefined} hint={hint} bands={rwOther ? undefined : bands} action={action} waiting={waiting}
          other={otherInst ? { label: rwOther ? `↻ See ${cardOf(c).name}` : `↻ See ${dcCard(otherId!).name}`, onPress: () => setRwOther(x => !x) } : undefined}
          back={{ label: inHand ? 'Hand' : inLine || isKick || isSv ? (short ? 'Pack' : 'The Pack') : 'Back', onPress: () => setZoom(null) }}
          priceLine={parts && parts.parts.length ? <PriceLine printed={parts.printed} now={parts.now} parts={parts.parts} /> : undefined} />
      )
    }

    // ── 30 · Your cards, 31 · another player ──
    if (sheet?.kind === 'piles') {
      const mk = (list: string[]) => list.map(c => ({ key: c, card: rwFace(gs, me, c) }))
      const inPlay = [...(myTurn ? t.played : []), ...p.locations, ...(p.aside ?? [])]
      const tabs = [
        { id: 'hand', label: 'Hand', cards: mk(p.hand) },
        ...(p.scorePile.length ? [{ id: 'villains', label: 'S-V', cards: mk(p.scorePile), note: 'Super-Villains you defeated: trophies, never in your deck. Their VP count at the end.' }] : []),
        { id: 'deck', label: 'Deck', cards: mk([...p.deck].sort((a, b) => cardOf(a).name.localeCompare(cardOf(b).name))), note: 'In no order: the deck’s order is hidden.' },
        { id: 'discard', label: 'Discard', cards: mk([...p.discard].reverse()), note: p.discard.length ? 'Newest first. Others see only the top card.' : undefined },
        { id: 'inPlay', label: 'In play', cards: mk(inPlay) },
      ]
      const training = [...new Set(ownedAll)].filter(c => countersOn(p, c)).map(c => ({ name: cardOf(c).name, n: countersOn(p, c) }))
      const mods = [...new Set(ownedAll)].flatMap(c => modsOn(p, c).map(m => ({ mod: cardOf(m).name, on: cardOf(c).name })))
      return <RwPilesView seats={rwSeats} onSeat={onSeatRw} onLog={openLog} owned={ownedAll.length + Object.values(p.mods ?? {}).reduce((n, l) => n + (Array.isArray(l) ? l.length : 0), 0)}
        tabs={tabs} tab={sheet.tab} onTab={tab => setSheet({ kind: 'piles', tab })} kept={{ training, mods }} onCard={rwLook} onClose={() => setSheet(null)} />
    }
    if (sheet?.kind === 'player' && gs.players[sheet.pid]) {
      const pid = sheet.pid
      const q = gs.players[pid]
      const owned = [...q.hand, ...q.deck, ...q.discard, ...q.locations, ...(q.aside ?? []), ...(t.pid === pid ? t.played : [])]
      const prev = order[(seatNo(pid) - 1 + order.length) % order.length]
      const top = q.discard[q.discard.length - 1]
      return <RwPlayerView seats={rwSeats} onSeat={onSeatRw} onLog={openLog} seat={seatNo(pid)} name={q.name} line={`Seat ${seatNo(pid) + 1} · up after ${nameOf(prev)}`}
        counts={{ hand: q.hand.length, deck: q.deck.length, discard: q.discard.length }} chips={chipsOf(pid)} onChip={rwLook}
        flipped={owned.filter(isTransformed).length} counters={[...new Set(owned)].reduce((n, c) => n + countersOn(q, c), 0)}
        villains={q.scorePile.map(c => ({ key: c, card: rwFace(gs, pid, c) }))} discardTop={top ? cardOf(top).name : undefined}
        onCard={rwLook} onClose={() => setSheet(null)} mute={muteRow(pid)} />
    }

    // ── 08–09 · Your hand and 11–12 · the Pack ──
    if (myTurn && !t.ending) {
      const waitNames = waitingOn(gs).map(id => gs.players[id]?.name).filter(Boolean)
      const before = undoStack.current[undoStack.current.length - 1]
      const onUndo = before && can && !busy ? () => void save(s => undoTo(before, s, me), true) : undefined
      const tableCards = tableOf(me)
      const flipped = tableCards.find(x => x.card.rw?.back && gs.log.some(e => e.n > turnStart && e.kind === 'transform' && e.by === me && e.card && x.key.startsWith(baseId(e.to ?? '') + '#')))
      const note = waitNames.length ? `Waiting for ${waitNames.join(' and ')}…` : flipped && rwToast?.mark === 'transform' ? rwToast.title.replace(' → ', ' is ') + ' now' : litNote(lit)
      const packEl = (
        <RwPackView seats={rwSeats} onSeat={onSeatRw} onLog={openLog} handCount={p.hand.length} lit={lit} power={t.power}
          slots={slots(true)} packSize={gs.lineUp.length} onOpen={i => { const c = gs.lineUp[i]; if (!c) return; motion.finish(); motion.zoomFrom(A.lineUp(i)); setZoom({ inst: c, from: 'lineUp', index: i }) }}
          {...stacks(true)} countLine={countLine} toast={toastEl} banner={rwBanner}
          bar={<PackBar bought={t.gained.length ? t.gained.map(c => cardOf(c).name).join(', ') : 'Nothing yet'} wait={gs.bg && waitNames.length ? `WAITING ON ${waitNames[0].toUpperCase()}` : undefined}
            onUndo={onUndo} handCount={p.hand.length} onHand={() => turnPage('hand')}
            onEnd={() => { if (!can || busy) return; setView('hand'); void save(s => endTurn(s, me)) }} />} />
      )
      const handEl = (
        <RwHandView seats={rwSeats} onSeat={onSeatRw} onLog={openLog} chips={chipsOf(me)} onChip={rwLook} table={tableCards} lit={lit} power={t.power} note={note}
          onTable={readKey}
          hand={p.hand.map(c => ({ key: c, card: rwFace(gs, me, c, true, 'hand') }))} onCard={key => { motion.finish(); motion.zoomFrom(A.hand(key)); setZoom({ inst: key, from: 'hand' }) }}
          deck={p.deck.length} discard={p.discard.length} onUndo={onUndo} playingAll={playingAll}
          onPlayAll={playingAll || (can && !busy && p.hand.length >= 2) ? () => setPlayingAll(x => !x) : undefined}
          onPack={() => turnPage('rack')} toast={toastEl} banner={rwBanner} />
      )
      return (
        <>
          {under && under !== view ? <div key="under" aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>{under === 'rack' ? packEl : handEl}</div> : null}
          <div key="page" data-dc="page" style={{ position: 'relative', zIndex: 1, boxShadow: under ? '0 0 22px rgba(0,0,0,.45)' : undefined }}>{view === 'rack' ? packEl : handEl}</div>
        </>
      )
    }

    // ── 18 · Watching another player's turn (or yours ending: the player who's next) ──
    const ending = myTurn
    const wid = ending ? foesOf(gs, me)[0] ?? me : t.pid
    const wp = gs.players[wid]
    const next = foesOf(gs, wid)[0]
    const live = [...gs.log].reverse().filter(e => e.n > turnStart && e.kind !== 'turn').slice(0, 2).reverse().map(e => logLine(gs, e)).join(' ')
    const turnAway = isAway(wid)
    // no host Skip any more: a vote kick puts a player out (the user, 2026-11-08)
    const skipNow: (() => void) | undefined = undefined
    const watchTable = ending ? [] : tableOf(t.pid)
    return (
      <div data-dc="page" style={{ position: 'relative' }}>
        <RwWatchView seats={rwSeats} onSeat={onSeatRw} onLog={openLog} name={wp?.name ?? ''} counts={`Played ${watchTable.length} · Hand ${wp?.hand.length ?? 0}`} away={turnAway}
          table={watchTable} lit={ending ? [] : lit} power={ending ? 0 : t.power} note={live || (ending ? 'Your turn is ending.' : `${wp?.name ?? ''} is choosing what to play.`)}
          slots={slots(false, true)} onOpen={i => { const c = gs.lineUp[i]; if (c) { motion.finish(); setZoom({ inst: c, from: 'lineUp', index: i }) } }}
          next={next === me ? 'You' : gs.players[next]?.name ?? ''} handCount={p.hand.length} onHand={() => setSheet({ kind: 'piles', tab: 'hand' })} onSkip={skipNow}
          toast={toastEl} banner={rwBanner} onTable={readKey} />
      </div>
    )
  }

  // Justice League Dark: your score pile, your abilities, what's in front of you (and Locations taken for the turn)
  const borrowedChips = (pid: string) => (t.pid === pid ? t.borrowed.filter(b => b.control) : []).map(b => ({
    card: faceOf(b.inst), note: b.owner ? `${gs.players[b.owner]?.name ?? ''}'s · till end of turn` : 'Line-Up · till end of turn',
  }))
  const lentChips = (pid: string) => t.borrowed.filter(b => b.control && b.owner === pid && t.pid !== pid).map(b => ({
    card: faceOf(b.inst), note: `Lent to ${gs.players[t.pid]?.name ?? ''} · till end of turn`,
  }))
  const openInPlay = (id: string) => {
    const inst = [...p.locations, ...t.borrowed.map(b => b.inst), ...gs.seatOrder.flatMap(x => gs.players[x].locations)].find(l => baseId(l) === id)
    if (inst) setZoom({ inst, from: 'look' })
  }
  const chipsOf = (withMedal: boolean) => (
    <LocationChips locations={locations} onOpen={openInPlay} label={['IN FRONT', 'OF YOU']} borrowed={myTurn ? borrowedChips(me) : lentChips(me)}
      before={<>
        {withMedal ? <ScoreMedal count={p.scorePile.length} onOpen={() => setSheet({ kind: 'piles', tab: 'score' })} /> : null}
        {myTurn ? dcAbilities(gs, me).map(a => <AbilityChip key={a.key} a={a} onUse={key => { motion.finish(); void save(s => activateDcAbility(s, me, key)) }} />) : null}
      </>} />
  )
  // the Rework: Locations and Deployed cards in front of you, Rituals set aside, and Transform / Clear the Pack as abilities
  const bnUses = (gs.bn || gs.wol) && myTurn ? dcAbilities(gs, me).filter(a => !a.key.startsWith('rise:') && !a.key.startsWith('undying:')) : []
  const myChips = jld ? chipsOf(false) : (gs.bn || gs.wol) && bnUses.length ? (
    <LocationChips locations={locations} onOpen={openLocation} label={['IN FRONT', 'OF YOU']}
      before={bnUses.map(a => <AbilityChip key={a.key} a={a} onUse={key => { motion.finish(); void save(s => activateDcAbility(s, me, key)) }} />)} />
  ) : rework ? (
    <LocationChips locations={[...p.locations.map(l => face(me, l)), ...(p.aside ?? []).map(a => ({ ...faceOf(a), name: faceOf(a).name + ' · Ritual' }))]}
      onOpen={id => { const inst = [...p.locations, ...(p.aside ?? [])].find(l => baseId(l) === id); if (inst) setZoom({ inst, from: 'look' }) }} label={['IN FRONT', 'OF YOU']}
      before={myTurn ? dcAbilities(gs, me).map(a => <AbilityChip key={a.key} a={a} onUse={key => { motion.finish(); void save(s => activateDcAbility(s, me, key)) }} />) : null} />
  ) : undefined
  const medalFill = (pid: string) => {
    const top = Math.max(0, ...gs.seatOrder.map(id => vpOf(gs.players[id].scorePile)))
    return top > 0 ? Math.max(0, vpOf(gs.players[pid].scorePile)) / top : 0
  }
  const myMedal = jld ? { count: p.scorePile.length, onOpen: () => setSheet({ kind: 'piles', tab: 'score' }), label: 'yours', fill: medalFill(me) } : undefined
  // Back from a card read in full: Justice League Dark's card shrinks back onto the tile it was opened from
  const closeZoom = () => {
    const from = !jld || !zoom ? null : zoom.from === 'hand' ? A.hand(zoom.inst) : zoom.from === 'lineUp' ? A.lineUp(zoom.index ?? gs.lineUp.indexOf(zoom.inst))
      : zoom.from === 'kick' ? A.kick : zoom.from === 'superVillain' ? A.superVillain : null
    if (from) motion.closeZoom(from)
    setZoom(null)
  }
  const toastEl = toast ? <SealToast key={toast.n} title={toast.title} line={toast.line} onDone={() => closeToast(toast.n)} /> : null

  // ── 1c · Heroes dealt, once, at the start ──
  if (!dealtSeen && p.hero) {
    return (
      <HeroesDealtView hero={p.hero as HeroId} heroName={heroName(p.hero)} ability={heroText(p.hero)}
        {...(gs.draft ? { title: 'HEROES DRAFTED!', plays: playsNth(gs, me) } : {})}
        others={gs.seatOrder.filter(id => id !== me).map(id => `${gs.players[id].name.toUpperCase()} · ${heroName(gs.players[id].hero).toUpperCase()}`)}
        onGo={() => setDealtSeen(true)} />
    )
  }

  // ── S7 · A Super-Villain revealed (every phone) ──
  const reveal = [...gs.log].reverse().find(e => e.kind === 'reveal' && !e.by)
  if (reveal && reveal.n > seenReveal && reveal.card) {
    const sv = reveal.card
    const pend = gs.pending
    const chips = gs.seatOrder.map(id => {
      const pr = pend?.prompts[id]
      const a = pend?.answers[id]
      const status = pr && !a ? (id === me ? '▶ Your call' : isAway(id) ? 'Away · waiting' : '… Choosing')
        : a && pr?.kind === 'defend' && a.cards.length ? '✓ Blocked' : '✓ Done'
      return { name: gs.players[id].name, status, you: id === me }
    })
    takeover.current = true
    // data-dc-reveal: the shown screen (Round A 5) waits for it, so a First Appearance's hands come after its card
    return (
      <div data-dc-reveal="" style={{ display: 'contents' }}><RevealView card={faceOf(sv, false)} left={gs.superVillains.length} firstAppearance={attackText(baseId(sv), true)} chips={chips} compact={compact}
        reward={cardOf(sv).reward} unavoidable={!!cardOf(sv).unavoidable}
        track={jld ? (() => {
          const defeated = gs.seatOrder.reduce((n, id) => n + gs.players[id].scorePile.filter(c => cardOf(c).superVillain).length, 0)
          return { defeated, total: defeated + gs.superVillains.length }
        })() : undefined}
        action={prompt ? 'YOUR CALL' : 'OK'} onAction={() => setSeenReveal(reveal.n)} /></div>
    )
  }

  // ── S4 · An attack: your Defense prompt, or (no Defense in hand) a hit to acknowledge ──
  // After BLOCK or TAKE IT the takeover stays drawn, with the props it had, for its exit (motion/useExit).
  if (prompt?.kind === 'defend' && !peek) {
    takeover.current = true
    const fa = prompt.by === ''
    const attackName = dcCard(prompt.cardId).name
    const attackProps: AttackProps = {
      compact, attackCard: faceOf(prompt.cardId, false), attackText: attackText(prompt.cardId, fa),
      caption: fa ? `${attackName} attacks every player.` : `${playerLabel(gs, prompt.by)} played ${attackName} on you.`,
      defenses: prompt.cards.map(c => ({ key: c, card: faceOf(c), line: defenseLine(c, attackName) })),
      others: othersLine(gs, me, isAway), takeIt: takeItLine(prompt.cardId, fa, gs), onTake: () => {},
    }
    return (
      <AttackView {...attackProps} onLook={() => { setZoom(null); setPeek(true) }}
        onBlock={key => { closedAttacks.current.add(attackN(prompt.cardId, prompt.by)); attackExit.start(attackProps, 'blocked', EXIT.blocked, key); void answerMe({ cards: [key] }) }}
        onTake={() => { closedAttacks.current.add(attackN(prompt.cardId, prompt.by)); attackExit.start(attackProps, 'taken', EXIT.taken); void answerMe({ cards: [] }) }} />
    )
  }
  // No Defense, and the others are still deciding: it's on its way to you too, so you see it with them, now
  if (incomingOpen && incoming && lookAway !== 'i:' + incomingId) {
    takeover.current = true
    const name = dcCard(incoming.cardId).name
    const props: AttackProps = {
      compact, attackCard: faceOf(incoming.cardId, false), attackText: attackText(incoming.cardId, false),
      caption: `${playerLabel(gs, incoming.by)} played ${name} on you.`, defenses: [], others: othersLine(gs, me, isAway),
      takeIt: takeItLine(incoming.cardId, false, gs), onTake: () => {},
    }
    return <AttackView {...props} onLook={() => { setZoom(null); setLookAway('i:' + incomingId) }}
      onTake={() => { closedAttacks.current.add(attackN(incoming.cardId, incoming.by)); attackExit.start(props, 'taken', EXIT.taken); setAckAttack(incomingId) }} />
  }
  if (hitOpen && lookAway !== 'h:' + hitOpen.hit.n) {
    const { hit, attack, card } = hitOpen
    const hitProps: AttackProps = {
      compact, attackCard: faceOf(card, false), attackText: attackText(card, false),
      caption: `${playerLabel(gs, attack.by)} played ${dcCard(card).name} on you.`, defenses: [], others: othersLine(gs, me, isAway),
      takeIt: takeItLine(card, false, gs), onTake: () => {},
    }
    takeover.current = true
    return <AttackView {...hitProps} onLook={() => { setZoom(null); setLookAway('h:' + hit.n) }} onTake={() => { attackExit.start(hitProps, 'taken', EXIT.taken); setAckHit(hit.n) }} />
  }

  // ── Which screen, and how you get to it (Justice League Dark): read while rendering, as the old screen is still drawn.
  // The earlier takeovers (a reveal, an attack) have entrances of their own, and return before this.
  const sealMode = !!prompt && prompt.kind === 'choose' && prompt.verb === 'SEAL' && !!prompt.cards.length && prompt.cards.every(c => gs.lineUp.includes(c))
  if (jld) {
    const k = tfKey && !tfHeld ? tfKey : prompt && !peek && !held ? (sealMode ? 'seal' : 'prompt:' + promptKey) : menuOpen || heroOpen || zoom || sheet ? 'other' : myTurn && !t.ending ? 'table' : 'watch'
    screenNow.current = k
    const was = lastScreen.current
    const plain = k === 'table' || k === 'watch'
    if (k !== was && k !== 'other' && (was !== 'other' || !plain)) {
      const how = k.startsWith('tf:') ? 'wipe' as const
        // END TURN: the watching screen slides in over the rack
        : k.startsWith('prompt:') || (k === 'seal' && (was !== 'table' || view === 'hand')) || (k === 'watch' && was === 'table') ? 'enter' as const
        : plain && was.startsWith('prompt:') ? 'leave' as const
        : plain && was.startsWith('tf:') ? 'fade' as const : null
      const el = how && motion.takeScreen()
      if (how && el) screenTurn.current = { el, how }
    }
  }

  // ── Justice League Dark · 05 · Transforming / Reverting: your card, on your phone, until you press on ──
  const tfEntry = jld ? [...gs.log].reverse().find(e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : undefined
  if (tfEntry && tfEntry.n > seenTf && tfEntry.card && !tfHeld) {
    const from = faceOf(tfEntry.card, false)
    const to = tfEntry.to ? faceOf(tfEntry.to, false) : null
    takeover.current = true
    const toHand = !!tfEntry.to && p.hand.some(c => baseId(c) === tfEntry.to)
    const tf = tfEntry.kind === 'transform'
    const where = !to ? '' : to.character ? 'in front of you for the rest of the game' : toHand ? 'into your hand' : 'into your discard pile'
    const captions = tf
      ? [`${from.name} → Sealed in your score pile`, to ? `${to.name} → ${fromWord(tfEntry.from).toLowerCase()}, ${where}` : 'None left to gain: you gain nothing.']
      : [`${from.name} → ${baseId(tfEntry.card) === 'darkRaven' ? 'back to the Transformation Zone' : 'Sealed in your score pile'}`, to ? `${to.name} → out of your score pile, into your discard pile` : 'It wasn’t in your score pile: nothing comes back.']
    return <TransformView sealed={p.scorePile.length} kind={tf ? 'transform' : 'revert'} from={from} to={to} captions={captions} action={toHand ? 'INTO YOUR HAND ✓' : 'OK ✓'} onDone={() => {
      setSeenTf(tfEntry.n)
      const got = toHand ? p.hand.find(c => baseId(c) === tfEntry.to) : undefined
      if (got) { setGlowKey(got); clearTimeout(glowTimer.current); glowTimer.current = window.setTimeout(() => setGlowKey(undefined), 1400) }
    }} />
  }

  // ── Justice League Dark · Seal mode (README 06): Sealing from the Line-Up is picked on the rack's rows ──
  if (jld && prompt && !peek && !held && sealMode && prompt.kind === 'choose') {
    takeover.current = true
    sealModeKey.current = promptKey
    const eligible = prompt.cards.map(c => gs.lineUp.indexOf(c))
    const picks = selected.filter(c => prompt.cards.includes(c))
    const n = picks.length
    const valid = n >= prompt.min && n <= prompt.max
    const source = faceOf(askingCardOf(prompt)).name.toUpperCase()
    const toggle = (slot: number) => {
      motion.finish()
      const c = gs.lineUp[slot]
      setSelected(sel => sel.includes(c) ? sel.filter(x => x !== c) : prompt.max === 1 ? [c] : sel.length >= prompt.max ? sel : [...sel, c])
    }
    // the rack is drawn first, on its own (not with the answer: the beat would be measured from the card read in full,
    // and the big card would fly), then the small tiles are kept as they're drawn and the answer is written
    const sealNow = (cards: string[]) => {
      motion.finish()
      flushSync(() => { setZoom(null); if (myTurn) setView('rack') })
      cards.forEach((c, i) => { const a = A.lineUp(gs.lineUp.indexOf(c)); motion.keepFrom(a, a, true, i > 0) })
      void answerMe({ cards })
    }
    const sealBar = (
      <>
        <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', color: color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{source} · SEAL {prompt.min === prompt.max ? prompt.max : 'UP TO ' + prompt.max}</div>
          <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', color: color.card, whiteSpace: 'nowrap' }}>{n} / {prompt.max}{viewW() < 375 ? '' : ' PICKED'}</div>
        </div>
        <SecondaryButton tight onPress={() => { setZoom(null); setPeek(true) }}>Look</SecondaryButton>
        {prompt.min === 0 ? <SecondaryButton tight onPress={() => { setZoom(null); void answerMe({ cards: [] }) }}>Skip</SecondaryButton> : null}
        {valid && n > 0 ? <PrimaryButton onPress={() => sealNow(picks)}>SEAL{viewW() < 375 ? '' : ' ' + (n === 1 ? cardOf(picks[0]).name.toUpperCase() : n)}</PrimaryButton>
          : <WaitingButton>{viewW() < 375 ? 'PICK' : 'PICK A ROW'}</WaitingButton>}
      </>
    )
    // a row tapped is read in full first, as when buying: SEAL IT from there (or pick it, when you may Seal several)
    if (zoom && zoom.from === 'lineUp' && gs.lineUp.includes(zoom.inst)) {
      const c = zoom.inst
      const slot = gs.lineUp.indexOf(c)
      const can = prompt.cards.includes(c)
      const on = picks.includes(c)
      const action = !can ? null
        : prompt.max === 1 ? { label: 'SEAL IT', onPress: () => sealNow([c]) }
        : { label: on ? 'UNPICK' : picks.length >= prompt.max ? `${prompt.max} PICKED ALREADY` : 'PICK TO SEAL', onPress: () => { if (on || picks.length < prompt.max) toggle(slot); setZoom(null) } }
      return (
        <CardView card={faceOf(c, false)} where={`LINE-UP · ${slot + 1} OF ${gs.lineUp.length} · ${source} SEALS`} power={t.power} onBack={closeZoom} action={action}
          footer={can ? undefined : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25, color: color.muted }}>{source[0] + source.slice(1).toLowerCase()} can’t Seal this one.</div>} />
      )
    }
    return (
      <div data-dc="page" style={{ position: 'relative' }}>
        <RackView seats={seats} onSeat={onSeat} handCount={p.hand.length} power={t.power} onHand={() => {}} toast={toastEl}
          lineUp={{ ...lineUp(false), seal: { eligible, picked: picks.map(c => gs.lineUp.indexOf(c)), onToggle: toggle } }} bought={[]} frozen={false} banner={banner}
          onHero={() => setHeroOpen(true)} onEndTurn={() => {}} sealBar={sealBar}
          stacks={rackStacks()} surged={surgedCount} medal={myMedal} />
      </div>
    )
  }

  // Backing out of your own card's question (the user's ask): undo to before the card was played, while that's still
  // all takeable back (nothing drawn or looked at: core.ts, undoable). Surveil looks at the deck, so never there.
  const undoAsk = (() => {
    const before = undoStack.current[undoStack.current.length - 1]
    return before && !busy && gs.turn?.pid === me && prompt ? () => { setSelected([]); setReading(null); void save(s => undoTo(before, s, me), true) } : undefined
  })()

  // ── S5 · Surveil (Blackest Night, frames 4a, 4b): one screen for both of the engine's questions ──
  const survQ = mine && mine.pending.cont.card === '_bn' && mine.pending.cont.step === 'surveil' ? mine.pending : null
  if (prompt && survQ && !peek && !held) {
    takeover.current = true
    const st0 = surv && surv.id === survQ.id ? surv : { id: survQ.id, top: [...prompt.cards], binned: [] as string[] }
    const src = (survQ.cont.data?.src as string) ?? askingCardOf(prompt)
    const payers = [...(['bnGanthet', 'bnScar'].includes(baseId(src)) ? [cardOf(src).name] : []), ...(gs.players[me]?.hero === 'bnAtom' && gs.turn?.pid === me ? ['The Atom'] : [])]
    const move = (k: string) => setSurv(st0.top.includes(k) ? { ...st0, top: st0.top.filter(x => x !== k), binned: [...st0.binned, k] } : { ...st0, binned: st0.binned.filter(x => x !== k), top: [...st0.top, k] })
    const swap = (i: number, j: number) => { const top = [...st0.top]; [top[i], top[j]] = [top[j], top[i]]; setSurv({ ...st0, top }) }
    const readInst = reading === 'source' ? src : reading && prompt.cards.includes(reading) ? reading : null
    return (
      <>
      {readInst ? (
        <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
          <CardView card={faceOf(readInst, false)} power={t?.power ?? 0} onBack={() => setReading(null)} where={reading === 'source' ? 'THE CARD ASKING' : 'THE TOP OF YOUR DECK'} />
        </div>
      ) : null}
      <SurveilView {...(gs.wol ? { noGauge: true } : {})} source={faceOf(src, false)} n={prompt.cards.length} cards={prompt.cards.map(c => ({ key: c, card: faceOf(c) }))} top={st0.top} binned={st0.binned}
        pile={p.discard.length} line={thresholdLine(gs, me)} per={payers.length} payLabel={payers.join(' + ').toUpperCase() || undefined}
        onMove={move} onSwap={swap} onRead={setReading} onLook={() => { setReading(null); setPeek(true) }}
        onDone={() => {
          const order = st0.top, out = st0.binned
          setSurv(null)
          // the pile's question, then (when two or more go back) the order's, in one write
          void save(s => {
            const a = answerDc(s, me, { cards: out })
            if (!a) return null
            const q = a.pending?.prompts[me]
            return q && !a.pending?.answers[me] && a.pending?.cont.card === '_bn' && a.pending.cont.step === 'surveilled' ? answerDc(a, me, { cards: order }) ?? a : a
          })
        }} />
      </>
    )
  }

  // ── S5 · Choosing from Crypts (Blackest Night, frames 5a, 5b): Kid Eternity, Book of the Black, Nekron; Resurrection
  // (#276) plays a Rise card from your own Crypt, so it shows yours alone ──
  // War of Light's Resurrect (#310) asks in the same yard: every Crypt, the cards it may take, or none
  const wlRes = !!gs.wol && !!mine && mine.pending.cont.card === '_wl' && mine.pending.cont.step === 'resurrected'
  const cryptQ = mine && (wlRes || (['bnKidEternity', 'bnBookOfTheBlack', 'bnNekron', 'bnResurrection'].includes(mine.pending.cont.card) && mine.pending.cont.step === 'play2')) ? mine.pending : null
  if (prompt && cryptQ && !peek && !held) {
    takeover.current = true
    const kid = cryptQ.cont.card === 'bnKidEternity'
    const res = cryptQ.cont.card === 'bnResurrection'
    const src = askingCardOf(prompt)
    // yours first, then round the table
    const order = res ? [me] : [me, ...gs.seatOrder.filter(id => id !== me)]
    const stones = order.map(id => ({ id, name: gs.players[id]?.name ?? '', you: id === me, cards: (gs.players[id]?.crypt ?? []).map(c => ({ key: c, card: faceOf(c) })) }))
    const toggle = (key: string) => setSelected(s => (s.includes(key) ? s.filter(k => k !== key) : prompt.max === 1 ? [key] : s.length >= prompt.max ? s : [...s, key]))
    // READ: the card asking, or a card in any Crypt, in full; Back returns to the yard with your pick kept
    const readStone = reading && reading !== 'source' ? stones.find(st => st.cards.some(c => c.key === reading)) : undefined
    if (reading === 'source' || readStone) {
      const where = reading === 'source' ? 'THE CARD ASKING' : readStone!.you ? 'YOUR CRYPT' : readStone!.name.toUpperCase() + '’S CRYPT'
      return <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}><CardView card={faceOf(reading === 'source' ? src : reading!, false)} power={t?.power ?? 0} onBack={() => setReading(null)} where={where} /></div>
    }
    return (
      <CryptPickerView onReadCard={setReading} onLook={() => { setReading(null); setPeek(true) }} onUndo={undoAsk} source={faceOf(src, false)} max={prompt.max} stones={stones} can={key => prompt.cards.includes(key)}
        rule={wlRes ? (/Resurrect \d+/.exec(prompt.text ?? '')?.[0] ?? 'Resurrect') + ' · a foe’s card goes back at the end of the turn' : kid ? 'Heroes only' : res ? 'Rise cards only' : 'Not a Location'}
        why={wlRes ? 'CAN’T' : kid ? 'NOT A HERO' : res ? 'NO RISE' : 'LOCATION'}
        waiting={wlRes ? 'TAKE NOTHING' : kid ? 'Pick a Hero to play' : res ? 'Pick a Rise card to play' : 'Pick a card to play'}
        {...(wlRes ? { verb: 'RESURRECT', onSkip: () => void answerMe({ cards: [] }) } : {})}
        selected={selected} onToggle={toggle} onRead={() => setReading('source')} onPlay={() => void answerMe({ cards: selected })} />
    )
  }

  // ── S5 · A choice a card asks for ──
  if (prompt && !peek && !held) {
    takeover.current = true
    const act = actOf(prompt)
    // an option about cards (a Transform, a look at a deck) shows them; a choice offers its cards
    const cards: ChoiceCard[] = (prompt.kind === 'option' ? prompt.show ?? [] : prompt.cards).map(c => ({ key: c, card: faceOf(c, prompt.kind !== 'option'), pile: pileOf(gs, me, c) }))
    const piles = [...new Set(cards.map(c => c.pile))]
    const tab = piles.includes(choiceTab) ? choiceTab : piles[0] ?? ''
    const answer = (cardsChosen: string[], option?: string) => void answerMe({ cards: cardsChosen, ...(option ? { option } : {}) })
    const source = askingCardOf(prompt)
    const readInst = reading === 'source' ? source : reading && (prompt.cards.includes(reading) || prompt.show?.includes(reading)) ? reading : null
    // War of Light W5a: an Attack that destroys (or tops) a foe's Ongoing card or Location: the knock-out sheet
    const owners = prompt.kind === 'choose' && gs.wol && (prompt.verb === 'DESTROY' || prompt.verb === 'ON TOP')
      ? prompt.cards.map(c => gs.seatOrder.find(pid => pid !== me && gs.players[pid].locations.includes(c))) : []
    if (owners.length && owners.every(Boolean)) {
      const foes: KnockFoe[] = gs.seatOrder.filter(pid => owners.includes(pid)).map(pid => {
        const mine = prompt.cards.filter((_, i) => owners[i] === pid)
        const cmd = mine.find(c => c === wolCommanderInst(gs, pid))
        const cost = wolCallCost(gs, pid)
        return { pid, name: gs.players[pid].name, ...(cmd ? { commander: { key: cmd, card: faceOf(cmd), cost: cost ?? cardOf(cmd).cost } } : {}), cards: mine.filter(c => c !== cmd).map(c => ({ key: c, card: faceOf(c) })) }
      })
      return (
        <>
          {readInst ? <CardView card={faceOf(readInst, false)} where="IN PLAY" power={0} onBack={() => setReading(null)} /> : null}
          <KnockSheet title={dcCard(baseId(source)).name} rule={prompt.text.replace(/^[^:]+:\s*/, '').replace(/^./, ch => ch.toUpperCase())} foes={foes} onTop={prompt.verb === 'ON TOP'} onPick={key => answer([key])} onRead={setReading} />
        </>
      )
    }
    return (
      <>
      {readInst ? (
        // READ: the card in full over the choice; Back returns to it with your picks kept
        <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
          <CardView card={faceOf(readInst, false)} power={t?.power ?? 0} onBack={() => setReading(null)}
            where={reading === 'source' ? 'THE CARD ASKING' : (cards.find(c => c.key === readInst)?.pile ?? '').toUpperCase()}
            // a Super-Villain asking on its First Appearance (Krona): read that, not just its card text (the user, 2026-11-08)
            {...(reading === 'source' && prompt.by === '' && cardOf(readInst).firstAppearance ? { footer: (
              <div style={{ padding: '8px 10px', borderTop: '2px solid ' + color.ink, background: color.alarm, color: color.white, fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.3 }}>
                <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 16, letterSpacing: '.04em' }}>FIRST APPEARANCE · </b>{cardOf(readInst).firstAppearance}
              </div>
            ) } : {})} />
        </div>
      ) : null}
      <ChoiceView compact={compact} onRead={setReading} onLook={() => { setReading(null); setPeek(true) }} onUndo={undoAsk} source={faceOf(askingCardOf(prompt), false)} ask={prompt.text} verb={act.verb} stamp={act.stamp}
        min={prompt.min} max={prompt.max} counts={prompt.counts} cards={cards} selected={selected} tab={tab} onTab={setChoiceTab}
        onToggle={key => motion.finish() ?? setSelected(s => s.includes(key) ? s.filter(k => k !== key) : s.length >= (prompt.counts ? Math.max(...prompt.counts) : prompt.max) ? (prompt.max === 1 ? [key] : s) : [...s, key])}
        onConfirm={() => answer(selected)}
        onSkip={prompt.kind === 'choose' && (prompt.min === 0 || prompt.counts?.includes(0)) ? () => answer([]) : undefined}
        options={prompt.kind === 'option' ? prompt.options : undefined} onOption={id => answer([], id)}
        ordered={prompt.kind === 'choose' && !!prompt.ordered} deckCosts={gs.players[me].deck.map(c => cardOf(c).cost)} />
      </>
    )
  }

  // ── The menu ──
  if (menuOpen) {
    return (
      <>
        <MenuView roomCode={gs.roomCode} onBack={() => setMenuOpen(false)}
          talk={talkSettings ? { emotes: talkSettings.prefs.emotes, bubbles: talkSettings.prefs.bubbles,
            onEmotes: () => talkSettings.setPrefs(x => ({ ...x, emotes: !x.emotes })), onBubbles: () => talkSettings.setPrefs(x => ({ ...x, bubbles: !x.bubbles })) } : undefined}
          onCards={() => { setMenuOpen(false); setSheet({ kind: 'piles', tab: playing ? 'played' : 'hand' }) }}
          onHero={() => { setMenuOpen(false); setHeroOpen(true) }} onLeave={() => setLeaving(true)} />
        {leaving && (
          <ConfirmRoomExit kind="leave" onCancel={() => setLeaving(false)} onConfirm={async () => { setLeaving(false); setMenuOpen(false); await leaveGame() }} />
        )}
      </>
    )
  }

  // ── Your hero, read in full ──
  if (heroOpen && p.hero) {
    return <HeroView hero={p.hero as HeroId} heroName={heroName(p.hero)} ability={heroText(p.hero)} frozen={!!p.heroDown} onBack={() => setHeroOpen(false)} />
  }

  // ── S6a · A card read in full ──
  if (zoom) {
    const c = zoom.inst
    const inHand = zoom.from === 'hand' && p.hand.includes(c)
    const inLine = zoom.from === 'lineUp' && gs.lineUp.includes(c)
    const cost = (rework || (gs.bn || gs.wol)) && inLine ? priceOf(gs, { from: 'lineUp', inst: c }) ?? cardOf(c).cost : cardOf(c).cost
    const isKick = zoom.from === 'kick'
    const isSv = zoom.from === 'superVillain' && gs.superVillains[0] === c && gs.svFaceUp
    const price = isSv ? superVillainCost(gs) ?? cost : cost
    const buy = (b: Parameters<typeof buyCard>[2]) => ({ label: `${isSv ? 'DEFEAT' : 'BUY'} FOR ${price}`, onPress: () => { motion.finish(); setZoom(null); void save(s => buyCard(s, me, b)) } })
    const affordable = can && price <= t.power
    const pw = faceOf(c).power
    const isWeak = jld && baseId(c) === 'weaknessJld'
    const playable = inHand && can && (!isWeak || p.hand.length >= 3)
    const action = playable ? { label: isWeak ? 'RETURN IT · DISCARD 2' : `PLAY IT${pw ? ' · +' + pw : ''}`, onPress: () => { motion.finish(); motion.keepFrom(A.cover, A.hand(c)); setZoom(null); void save(s => playCard(s, me, c)) } }
      : inLine && affordable ? buy({ from: 'lineUp', inst: c })
      : isKick && affordable && gs.kicks.length ? buy({ from: 'kick' })
      : isSv && affordable ? buy({ from: 'superVillain' })
      : null
    const where = inHand ? `YOUR HAND · ${p.hand.indexOf(c) + 1} OF ${p.hand.length}`
      : inLine ? `LINE-UP · ${(zoom.index ?? gs.lineUp.indexOf(c)) + 1} OF ${gs.lineUp.length}`
      : isKick ? `${jld ? 'MYSTIC RITUAL' : gs.wol ? 'VICTORY POINT' : 'KICK'} · ${gs.kicks.length} LEFT`
      : isSv ? `SUPER-VILLAIN · ${gs.superVillains.length} LEFT` : typeWord(c)
    const fa = isSv ? cardOf(c).firstAppearance : undefined
    const note = jld ? zoomNote(gs, me, c, isSv) : fa ? `First Appearance (already happened): ${attackText(baseId(c), true)}` : ''
    return (
      <CardView card={isSv ? { ...faceOf(c, false), cost: price } : faceOf(c, false)} where={where} power={myTurn ? t.power : 0} onBack={closeZoom} action={action}
        footer={note ? <div style={{ whiteSpace: 'pre-line', fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25, color: cardOf(c).transformed ? color.mutedOnInk : color.muted }}>{note}</div> : undefined} />
    )
  }

  // ── S6b / S6c · Piles and players ──
  // Justice League Dark (round 3 §4): the spread, every pile a stack across the top, the one picked as one big card
  const cardsOf = (list: string[]) => list.map(c => ({ key: c, card: faceOf(c) }))
  const byName = (list: string[]) => [...list].sort((a, b) => cardOf(a).name.localeCompare(cardOf(b).name))
  if (jld && sheet?.kind === 'piles') {
    const piles: SpreadPile[] = [
      playing ? { id: 'played', label: 'PLAYED', cards: cardsOf(t.played) } : { id: 'hand', label: 'HAND', cards: cardsOf(p.hand) },
      // the deck in no order (its real order is what you'll draw next)
      { id: 'deck', label: 'DECK', cards: cardsOf(byName(p.deck)), note: 'In no order' },
      { id: 'discard', label: 'DISCARD', cards: cardsOf([...p.discard].reverse()), note: 'Others see only this one' },
      { id: 'score', label: 'SCORE', cards: [...p.scorePile].reverse().map(c => ({ key: c, card: faceOf(c), note: sealedHow(p.sealedFrom?.[c.replace(/#/g, '_')]) })), note: `Newest first · ${vpOf(p.scorePile)} VP at the end` },
      { id: 'inPlay', label: 'IN PLAY', cards: cardsOf(p.locations) },
      ...(p.underHero.length ? [{ id: 'under', label: 'UNDER HERO', cards: cardsOf(p.underHero) }] : []),
    ]
    return <SpreadView title="YOUR CARDS" from={A.seat(me)} still={shownLast.current === 'zoom' || shownLast.current === 'sheet:piles'} piles={piles} start={sheet.tab} onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)} onMenu={() => setMenuOpen(true)} />
  }
  if (jld && sheet?.kind === 'player' && gs.players[sheet.pid]) {
    const q = gs.players[sheet.pid]
    const top = q.discard[q.discard.length - 1]
    // their hand and deck stay hidden; their discard shows its top card; their score pile is public
    const piles: SpreadPile[] = [
      { id: 'hand', label: 'HAND', cards: [], hidden: q.hand.length },
      { id: 'deck', label: 'DECK', cards: [], hidden: q.deck.length },
      { id: 'discard', label: 'DISCARD', cards: top ? cardsOf([top]) : [], note: q.discard.length > 1 ? `The top card of ${q.discard.length}` : undefined },
      { id: 'score', label: 'SCORE', cards: cardsOf([...q.scorePile].reverse()), note: `Newest first · ${vpOf(q.scorePile)} VP at the end` },
      { id: 'inPlay', label: 'IN PLAY', cards: cardsOf(q.locations) },
    ].map(x => (x.hidden === 0 ? { ...x, hidden: undefined } : x))
    return <SpreadView key={sheet.pid} from={A.seat(sheet.pid)} still={shownLast.current === 'zoom' || shownLast.current === 'sheet:player' + sheet.pid} title={`${q.name.toUpperCase()}’S CARDS`} sub={q.hero ? `${heroName(q.hero)} · ${heroText(q.hero).split('\n').join(' ')}` : undefined}
      piles={piles} start="score" onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)}
      extra={(() => { const m = muteRow(sheet.pid); return m ? <TalkSetRow title={'MUTE ' + q.name.toUpperCase()} note={'Hides ' + q.name + '’s emotes and chat bubbles. ' + q.name + '’s messages still land in CHAT, without the badge.'} on={m.on} onToggle={m.onToggle} top bottom /> : undefined })()} />
  }
  if (sheet?.kind === 'piles') {
    const group = (list: string[]) => {
      const m = new Map<string, { key: string; card: ReturnType<typeof faceOf>; count: number }>()
      for (const c of list) { const id = baseId(c); const g = m.get(id); if (g) g.count += 1; else m.set(id, { key: c, card: faceOf(c), count: 1 }) }
      return [...m.values()]
    }
    const tabs: PileTab[] = [
      ...(playing ? [{ id: 'played', label: 'Played', cards: group(t.played) }] : [{ id: 'hand', label: 'Hand', cards: group(p.hand) }]),
      { id: 'discard', label: 'Discard', cards: group(p.discard), note: p.discard.length ? `Top card: ${cardOf(p.discard[p.discard.length - 1]).name}. Others see only that one.` : undefined },
      { id: 'deck', label: 'Deck', cards: group(p.deck), note: 'Your deck, in no order: what’s left to draw before the next shuffle.' },
      // your Ongoing cards, Locations and commander in play, on any turn (the user, 2026-11-08: off-turn there was no way to see them)
      ...(p.locations.length ? [{ id: 'inplay', label: 'In play', cards: group(p.locations), note: 'In front of you: they work on every turn their text says. Tap one to read it.' }] : []),
      ...(p.underHero.length ? [{ id: 'under', label: 'Under hero', cards: group(p.underHero), note: 'Atrocitus put these under your hero. They go back on top of your deck when he’s defeated.' }] : []),
      // Blackest Night (frame 8a): your Crypt, as it died, and its VP
      ...((gs.bn || gs.wol) ? [{ id: 'crypt', label: 'Crypt', cards: group(p.crypt ?? []),
        note: gs.wol ? `A Weakness you destroy goes back to its stack, not here. Resurrect takes a card from any player’s Crypt. Tithe: your Crypt’s cards cost ${wolTithe(gs, me)} in all.`
          : 'A Weakness you destroy goes back to its stack, not here. Kid Eternity, Book of the Black and Nekron can play from any player’s Crypt.',
        caption: (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: color.white, border: '2px solid ' + color.ink, boxShadow: '3px 3px 0 ' + color.ink }}>
            <CryptMark size={24} />
            <span style={{ flex: 1, fontFamily: font.body, fontWeight: 700, fontSize: 13, lineHeight: 1.25 }}>{(p.crypt ?? []).length ? 'Face up in front of you. These still count at the end.' : 'Nothing in your Crypt yet.'}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.display, fontSize: 24 }}><VpMark size={20} />{vpOf(p.crypt ?? [])}</span>
          </div>
        ),
        // Round B 15d: the Haunts first, under their own heading, each with a HAUNT band and a lantern-light ring
        ...(() => {
          const crypt = p.crypt ?? []
          const haunts = crypt.filter(c => /Haunt —/.test(cardOf(c).text))
          if (!haunts.length) return {}
          const rest = crypt.filter(c => !haunts.includes(c))
          const head = (t: string, mark: React.ReactNode) => <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', color: color.ink }}>{mark}{t}</div>
          const mini = (c: string, haunt: boolean) => (
            <div key={c} role="button" onClick={() => setZoom({ inst: c, from: 'look' })} style={{ position: 'relative', cursor: 'pointer', borderRadius: 5, boxShadow: haunt ? '0 0 0 3px ' + color.lanternLight : undefined }}>
              <CardFace card={faceOf(c)} variant="mini" riseBand={false} style={{ width: '100%', aspectRatio: '0.72', height: 'auto' }} />
              {haunt ? <span style={{ position: 'absolute', left: 2, right: 2, bottom: 26, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, background: color.lanternLight, border: '1.5px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.06em' }}><HauntMark size={10} />HAUNT</span> : null}
            </div>
          )
          const grid = (list: string[], haunt: boolean) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>{list.map(c => mini(c, haunt))}</div>
          return { body: (
            <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 8 }}>
              {head('HAUNTS · ON WHILE HERE · ' + haunts.length, <HauntMark size={16} fill={color.lanternLight} />)}
              {grid(haunts, true)}
              {rest.length ? <>{head('THE REST · ' + rest.length, <CryptMark size={16} />)}{grid(rest, false)}</> : null}
            </div>
          ) }
        })() }] : []),
    ]
    return (
      <>
        <PilesView title="YOUR CARDS" tabs={tabs} tab={sheet.tab} onTab={tab => setSheet({ kind: 'piles', tab })} onBack={() => setSheet(null)}
          onCard={key => setZoom({ inst: key, from: 'look' })} />
      </>
    )
  }
  if (sheet?.kind === 'zone') {
    // where every copy of each Transformed card is: in the zone, with a player (hand, deck, play), in a score pile, destroyed
    const where = (id: string): string => {
      const parts: string[] = []
      const inZone = (gs.transformZone ?? []).filter(c => baseId(c) === id).length
      if (inZone) parts.push(`${inZone} left`)
      for (const pid of gs.seatOrder) {
        const q = gs.players[pid]
        const name = pid === me ? 'You' : q.name
        if ([...q.hand, ...q.deck, ...q.discard, ...q.locations, ...(t.pid === pid ? t.played : [])].some(c => baseId(c) === id)) parts.push(pid === me ? 'You have it' : `${name} has it`)
        if (q.scorePile.some(c => baseId(c) === id)) parts.push(pid === me ? 'In your score pile' : `In ${name}'s score pile`)
      }
      if (gs.destroyed.some(c => baseId(c) === id)) parts.push('Destroyed')
      return parts.join(' · ') || 'None left'
    }
    const rows = [...JLD_TRANSFORMED].sort((a, b) => a.name.localeCompare(b.name)).map(c => {
      const face = faceOf(c.id, false)
      const inst = [...(gs.transformZone ?? []), ...gs.seatOrder.flatMap(id => ownedOf(gs.players[id])), ...gs.destroyed].find(x => baseId(x) === c.id) ?? c.id + '#0'
      return { key: inst, card: face, from: face.from ?? '', where: where(c.id) }
    })
    return <ZoneSheet seats={seats} rows={rows} onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)} />
  }
  if (sheet?.kind === 'player' && gs.players[sheet.pid]) {
    const q = gs.players[sheet.pid]
    const top = q.discard[q.discard.length - 1]
    return (
      <PlayerView seats={seats} name={q.name} hero={(q.hero || undefined) as HeroId | undefined} heroName={heroName(q.hero)} ability={heroText(q.hero)} frozen={!!q.heroDown}
        deck={q.deck.length} hand={q.hand.length} discard={q.discard.length} locations={q.locations.map(l => faceOf(l))} discardTop={top ? faceOf(top) : null}
        scorePile={jld ? { cards: q.scorePile.map(c => faceOf(c)), vp: vpOf(q.scorePile) } : undefined}
        {...((gs.bn || gs.wol) ? { bn: { crypt: (q.crypt ?? []).map(c => faceOf(c)), line: thresholdLine(gs, sheet.pid), ...(gs.wol ? { types: wolPileTypeList(gs, sheet.pid) } : {}) } } : {})}
        onCard={id => { const inst = [...q.locations, ...q.discard, ...q.scorePile, ...(q.crypt ?? [])].find(c => baseId(c) === id); if (inst) setZoom({ inst, from: 'look' }) }}
        onBack={() => setSheet(null)} mute={muteRow(sheet.pid)}
        {...(sheet.pid !== me && gs.phase === 'playing' ? { kick: { mine: (gs.kickVotes?.[sheet.pid] ?? []).includes(me), votes: (gs.kickVotes?.[sheet.pid] ?? []).length, need: kickNeed(gs, sheet.pid), out: (gs.kicked ?? []).includes(sheet.pid),
          onToggle: () => void save(s => voteKick(s, me, sheet.pid)) } } : {})} />
    )
  }

  // ── S2 · Your turn ── (once you've pressed END TURN, what's left of it (a Reward, the next Super-Villain's reveal and
  // attack) plays out over the watching screen, on the player who's next, not over your hand)
  if (myTurn && !t.ending) {
    const waitNames = waitingOn(gs).map(id => gs.players[id]?.name).filter(Boolean)
    // Round B 11: a card that rose this turn says where it goes next, on the table note
    const risen = gs.bn ? [...gs.log].reverse().find(e => e.n > lastN(gs, x => x.kind === 'turn') && e.by === me && e.kind === 'replay' && e.card && t.played.includes(e.card)) : undefined
    const note = waitNames.length ? `Waiting for ${waitNames.join(' and ')}…`
      : risen?.card ? `${cardOf(risen.card).name} rose · after it resolves, it goes into your Crypt`
      : rework ? (pips.length ? `Pips this turn: ${pips.join(', ')} · cards of these sources cost less` : 'Each card you play gives its source’s pip: cards of that source cost less')
      : p.heroDown ? `No ${heroName(p.hero)} bonus: frozen`
      : t.playedIds.length ? `${heroName(p.hero)} · ${heroText(p.hero)}` : undefined
    // Undo: your last move, while it revealed nothing and touched no one else (dcLogic.ts, "Undo")
    const before = undoStack.current[undoStack.current.length - 1]
    const onUndo = before && can && !busy ? () => void save(s => undoTo(before, s, me), true) : undefined
    // Round A 9: your Attack on the track, being answered: each foe's answer so far, or still choosing
    const atkWait = (() => {
      // your Attack's defences (_attack), or what it then asks of the foes (Bane's discard): asked of others, by you
      const q = [gs.bg?.pending, gs.pending].find(x => x && x.cont.by === me && Object.keys(x.prompts).length && !x.prompts[me])
      if (!q) return null
      const card = baseId(String(q.cont.card === '_attack' ? q.cont.data?.cardId ?? '' : q.cont.card))
      if (!card || card.startsWith('_') || !dcCard(card)) return null
      const targets = Array.isArray(q.cont.data?.targets) ? q.cont.data.targets as string[] : Object.keys(q.prompts)
      const rows: AnswerRow[] = targets.filter(pid => q.prompts[pid]).map(pid => {
        const pr = q.prompts[pid], a = q.answers[pid]
        const base = { pid, name: gs.players[pid]?.name ?? '', ...(gs.players[pid]?.hero ? { hero: gs.players[pid].hero as string } : {}) }
        if (!a) return { ...base, choosing: true, text: pr?.kind === 'defend' ? 'Is deciding: block it or take it.' : 'Is choosing.' }
        const c = a.cards?.[0]
        const disc = pr?.verb === 'DISCARD' || /discard/i.test(pr?.text ?? '')
        if (pr?.kind === 'defend') return c ? { ...base, card: faceOf(c), text: 'Blocked it with ' + cardOf(c).name + '.', tag: ['✓ BLOCKED', 'ok'] as ResultTag } : { ...base, text: 'Takes it.', tag: ['▶ TAKES IT', 'n'] as ResultTag }
        return { ...base, ...(c ? { card: faceOf(c) } : {}), text: c ? (disc ? 'Discarded' : pr?.verb ? pr.verb.charAt(0) + pr.verb.slice(1).toLowerCase() : 'Chose') + ' ' + cardOf(c).name + '.' : 'Answered.', ...(disc && c ? { tag: ['▼ DISCARDED', 'loss'] as ResultTag } : {}) }
      })
      return rows.length ? { card, name: dcCard(card).name, rows } : null
    })()
    if (atkWait) lastAtk.current = atkWait
    const atkBand = atkWait ?? answered
    const rackEl = (
      <RackView seats={seats} onSeat={onSeat} handCount={p.hand.length} power={t.power} onHand={() => turnPage('hand')} toast={toastEl} onLog={() => onLog(true)}
        endWait={gs.bg ? (atkWait ? `End turn waits for ${atkWait.rows.filter(r => r.choosing).map(r => r.name).join(' and ')}` : waitNames.length === 1 ? `WAITING ON ${waitNames[0].toUpperCase()}` : `WAITING ON ${waitNames.length || ''}`.trim()) : undefined}
        {...(atkBand ? { answerBand: <AnswerBand attack={faceOf(atkBand.card + '#0')} rows={atkBand.rows} /> } : {})}
        stacks={jld ? rackStacks() : undefined}
        surged={jld ? surgedCount : undefined} medal={myMedal}
        lineUp={lineUp(true)} bought={t.gained.map(c => faceOf(c))} frozen={!!p.heroDown} banner={banner} onHero={() => setHeroOpen(true)} onUndo={onUndo}
        riddler={t.riddler ? { canPay: can && t.power >= 3 && gs.mainDeck.length > 0, onPay: () => void save(s => riddlerGain(s, me)) } : undefined}
        cycle={gs.wol ? { canPay: wolCanCycle(gs, me), used: !!t.mem?.cycled, cost: WL_CYCLE_COST, onPay: () => void save(s => wolCycle(s, me)) } : undefined}
        onEndTurn={() => {
          if (!can || busy) return
          // Justice League Dark: the watching screen slides in over this one ("Which screen" above)
          if (jld) motion.finish()
          else setView('hand')
          void save(s => endTurn(s, me))
        }} />
    )
    // Blackest Night: Rise's pay step (3c), from the discard pile's RISE
    if (risePay && (gs.bn || gs.wol)) {
      const src = faceOf(risePay.inst, false)
      return (
        <RisePayView source={src} does={riseDoes(risePay.inst)} pile={p.discard.length} selected={risePay.sel}
          hand={p.hand.map(c => ({ key: c, card: myHandFace(c) }))} onToggle={key => setRisePay(r => (r ? { ...r, sel: r.sel === key ? null : key } : r))}
          onRead={key => setZoom({ inst: key, from: 'look' })} onBack={() => setRisePay(null)}
          onPay={() => { const r = risePay; if (!r?.sel) return; setRisePay(null); setPileOpen(false); motion.finish(); void save(s => activateDcAbility(s, me, 'rise:' + r.inst + '|' + r.sel)) }} />
      )
    }
    // ── The TAP and ON bars (final_A/dc-pass, Round B 16) and War of Light's commander (W3–W4): base game, Blackest
    // Night and War of Light (Justice League Dark and the Rework keep their own rows) ──
    const barData = !jld && !rework ? barsOf(gs, me, myTurn && can && !busy, t.power) : null
    const pressIt = (key: string) => { setPillSel(null); motion.finish(); void save(s => activateDcAbility(s, me, key)) }
    const readIt = (inst: string) => { setPillSel(null); setZoom({ inst, from: 'look' }) }
    const noteText = (text: string) => text.split('\n').filter(l => !/^Commander:/.test(l) && !/leave it in front of you for the rest of the game/.test(l)).map(l => l.replace(/^Ongoing:\s*/, '')).join(' ')
    // the tray's USE: the name, and its payoff (after the colon) when the two fit on the button (16p: USE ECLIPSO · +2)
    const pressLabel = (name: string, fx: string) => { const pay = fx.split(':').pop()!.trim().toUpperCase(); const full = 'USE ' + name + (pay ? ' · ' + pay : ''); return full.length <= 20 ? full : 'USE ' + name }
    let pillNote: React.ReactNode = null
    let pillTray: React.ReactNode = undefined
    const notNow = <SecondaryButton onPress={() => setPillSel(null)}>Not now</SecondaryButton>
    if (barData && pillSel?.kind === 'tap') {
      const x = barData.tap.find(q => q.key === pillSel.key)
      if (x) {
        const c = cardOf(x.inst)
        pillNote = <PillNote anchor={'tap:' + x.key} head={x.name} sub={<><TypeMark type={c.type} size={11} />{typeLabel[c.type]} · {x.kind === 'pile' ? 'in your discard pile' : 'Ongoing'}</>}
          tag={<HowTag kind={x.kind} />} text={noteText(faceOf(x.inst, false).text)} hint={x.kind === 'used' ? 'Used this turn · or read the card' : 'Use it from the tray · or read the card'} onClose={() => setPillSel(null)} />
        pillTray = <>{notNow}{x.kind !== 'used' && x.ready
          ? <PrimaryButton onPress={() => pressIt(x.ability)}>{pressLabel(x.name, x.fx)}</PrimaryButton>
          : <PrimaryButton onPress={() => readIt(x.inst)}>READ THE CARD</PrimaryButton>}</>
      }
    } else if (barData && pillSel?.kind === 'on') {
      const x = barData.on.find(q => q.key === pillSel.key)
      if (x) {
        const c = cardOf(x.inst)
        pillNote = <PillNote anchor={'on:' + x.key} head={x.name} sub={<><TypeMark type={c.type} size={11} />{typeLabel[c.type]} · {x.icon === 'haunt' ? 'Haunt, in your Crypt' : x.icon === 'pile' ? 'in your discard pile' : c.type === 'location' ? 'Location' : 'Ongoing'}</>}
          text={noteText(faceOf(x.inst, false).text)} onClose={() => setPillSel(null)} />
        pillTray = <>{notNow}<PrimaryButton onPress={() => readIt(x.inst)}>READ THE CARD</PrimaryButton></>
      }
    } else if (barData?.cmd && pillSel?.kind === 'cmd') {
      const m = barData.cmd
      const id = m.cardId
      const [obj, subj] = CMD_WORDS[id] ?? ['it', 'it']
      const active = m.state === 'once' || m.state === 'used' || !!cardOf(m.inst).wl?.use
      const corps = CORPS[m.corps].name
      const name = cardOf(m.inst).name
      pillNote = <PillNote anchor="cmd" mark={<CommanderMark size={18} />} head={name.toUpperCase()} sub={<>{corps} · commander</>}
        text={noteText(faceOf(m.inst, false).text)}
        hint={`Call ${obj} for ${m.cost} Power and ${subj} stays in front of you, ${active ? 'with this button once a turn' : 'always on'}. Knocked out, ${subj} comes back here and costs 2 more each time.`}
        onClose={() => setPillSel(null)} />
      const short = CMD_SHORT[id] ?? [name.toUpperCase(), '']
      pillTray = <>{notNow}{m.state === 'wait'
        ? (m.can ? <PrimaryButton onPress={() => pressIt('call:' + m.inst)}>CALL {obj.toUpperCase()} · {m.cost} POWER</PrimaryButton> : <WaitingButton>{m.need} more Power to call</WaitingButton>)
        : m.state === 'once' && myTurn ? <PrimaryButton onPress={() => pressIt('use:' + m.inst)}>{pressLabel(short[0], short[1])}</PrimaryButton>
          : <PrimaryButton onPress={() => readIt(m.inst)}>READ THE CARD</PrimaryButton>}</>
    }
    const barsEl = barData ? (
      <PillBars tap={barData.tap} on={barData.on} cmd={barData.cmd} sel={pillSel ? (pillSel.kind === 'cmd' ? 'cmd' : pillSel.kind + ':' + pillSel.key) : null}
        onTap={x => setPillSel({ kind: 'tap', key: x.key })} onOn={x => setPillSel({ kind: 'on', key: x.key })}
        // waiting and short of Power, the commander has nothing to tap until its foot is gold (W3b)
        onCmd={() => { if (barData.cmd && (barData.cmd.state !== 'wait' || barData.cmd.can)) setPillSel({ kind: 'cmd', key: 'cmd' }) }} />
    ) : undefined
    // Round A 8: how many cards Play all would play before one asks (it skips those)
    let playAllN = 0
    if (can && !busy && !playingAll && p.hand.length >= 2) {
      let st2: DcState = gs
      for (let i = 0; i < 8; i++) { const r = nextPlayAll(st2, me); if (!r || r.asks) break; const nx = playCard(st2, me, r.card); if (!nx) break; st2 = nx; if (p.hand.includes(r.card)) playAllN++ }
    }
    const handEl = (
      <HandView seats={seats} onSeat={onSeat} played={played} power={t.power} note={note} compact={compact} onLog={() => onLog(true)}
        {...(tideChip ? { tide: tideChip } : {})}
        {...(barData ? { bars: barsEl ?? null } : {})}
        {...(pillTray ? { tray: pillTray } : {})}
        playingAll={playingAll} onPlayAll={playingAll || (can && !busy && p.hand.filter(c => jld ? baseId(c) !== 'weaknessJld' : true).length >= 2) ? () => setPlayingAll(x => !x) : undefined}
        hand={p.hand.map(c => ({ key: c, card: jld ? { ...faceOf(c), ...footOf(gs, me, c) } : myHandFace(c) }))} onCard={key => { motion.finish(); motion.zoomFrom(A.hand(key)); setZoom({ inst: key, from: 'hand' }) }}
        chipRow={myChips} toast={toastEl} medal={myMedal} handGap={sealGap} handGlow={glowKey}
        deck={p.deck.length} discard={p.discard.length} onRack={() => turnPage('rack')}
        discardTop={p.discard.length ? faceOf(p.discard[p.discard.length - 1]) : null} rackNew={jld ? rackNew : 0}
        locations={locations} onLocation={openLocation} frozen={!!p.heroDown} banner={banner} onHero={() => setHeroOpen(true)} onUndo={onUndo}
        {...(onUndo && t.played.length ? { undoName: cardOf(t.played[t.played.length - 1]).name } : {})} {...(playAllN ? { playAllN } : {})}
        {...(atkWait && p.hand.length <= 4 ? { answers: <AttackAnswers attack={atkWait.name} rows={atkWait.rows} /> } : {})}
        underHero={underCards} onUnder={readUnder} handScroll={handScroll}
        pileRail={(gs.bn || gs.wol) ? <PileRail discard={p.discard.length} line={thresholdLine(gs, me)} rise={gs.wol ? wolUndyingCards(gs, me).length : p.discard.filter(c => hasRise(gs, c, me)).length} crypt={(p.crypt ?? []).length}
          {...(gs.wol ? { delirium: wolPileTypeList(gs, me), riseWord: 'UNDYING' } : {})}
          unburied={gs.bn ? p.discard.some(c => baseId(c) === 'bnUnburied') : false}
          haunts={gs.bn ? (p.crypt ?? []).filter(c => /Haunt —/.test(cardOf(c).text)).length : 0} onHaunts={() => setHauntsOpen(true)}
          onPile={() => setPileOpen(true)} onCrypt={() => setSheet({ kind: 'piles', tab: 'crypt' })} /> : undefined} />
    )
    const handWithNote = pillNote ? <>{handEl}{pillNote}</> : handEl
    // The page you're turning to slides over the one you're leaving, which stays drawn underneath (taps off) until it's
    // covered. The wrapper is always there, so ending the slide doesn't remount the page.
    return (
      <>
        {under && under !== view ? (
          <div key="under" aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>{under === 'rack' ? rackEl : handEl}</div>
        ) : null}
        <div key="page" data-dc="page" style={{ position: 'relative', zIndex: 1, boxShadow: under ? '0 0 22px rgba(0,0,0,.45)' : undefined }}>
          {view === 'rack' ? rackEl : handWithNote}
        </div>
        {pileOpen && (gs.bn || gs.wol) ? (
          <DiscardSheet takes={Object.fromEntries((myTurn && can ? dcAbilities(gs, me) : []).filter(a => a.key.startsWith('dredge:')).map(a => [a.source, { ready: a.ready, onPress: () => { setPileOpen(false); motion.finish(); void save(s => activateDcAbility(s, me, a.key)) } }]))}
            cards={[...p.discard].map(c => ({ key: c, card: faceOf(c) }))} line={thresholdLine(gs, me)} {...(gs.wol ? { types: wolPileTypeList(gs, me), works: wolWorksFromPile, undying: { left: wolUndyingLeft(gs, me) } } : {})} mine canRise={myTurn && can} handCount={p.hand.length} free={key => risesFree(key, gs)} rises={key => (gs.wol ? wolUndyingPlayable(gs, key, me) : hasRise(gs, key, me))}
            onRise={key => {
              // War of Light's Undying (#306): free, played at once
              if (gs.wol) { setPileOpen(false); motion.finish(); void save(s => activateDcAbility(s, me, 'undying:' + key)); return }
              // Gentleman Ghost needs no discard (#276): no pay step, it rises at once
              if (risesFree(key, gs)) { setPileOpen(false); motion.finish(); void save(s => activateDcAbility(s, me, 'rise:' + key)); return }
              setRisePay({ inst: key, sel: null })
            }} onRead={key => setZoom({ inst: key, from: 'look' })} onClose={() => setPileOpen(false)} onUndo={onUndo} />
        ) : null}
        {hauntsOpen && gs.bn ? (
          <HauntsSheet myTurn={myTurn} onRead={key => setZoom({ inst: key, from: 'look' })} onClose={() => setHauntsOpen(false)}
            haunts={(p.crypt ?? []).filter(c => /Haunt —/.test(cardOf(c).text)).map(c => ({ key: c, card: faceOf(c), went: hauntWent(gs, c) }))}
            rest={(p.crypt ?? []).filter(c => !/Haunt —/.test(cardOf(c).text)).map(c => ({ key: c, card: faceOf(c) }))} />
        ) : null}
      </>
    )
  }

  // ── S3 · Someone else's turn ── (or yours ending: the player who's next, with nothing played yet)
  const ending = myTurn
  const wid = ending ? foesOf(gs, me)[0] ?? me : t.pid
  const wp = gs.players[wid]
  const next = foesOf(gs, wid)[0]
  const live = [...gs.log].reverse().filter(e => e.n > lastN(gs, x => x.kind === 'turn') && e.kind !== 'turn').slice(0, 2).reverse().map(e => logLine(gs, e)).join(' ')
  const turnAway = isAway(wid)
  const liveLine = live || (ending ? 'Your turn is ending.' : `${wp?.name ?? ''} is choosing what to play.`)
  const skip: (() => void) | undefined = undefined
  // ── Justice League Dark (round 3 §3): the ribbon, the stacks as icons, the Line-Up as a grid; no bottom bar ──
  if (jld) {
    const shown = ending ? [] : played
    const latest = [...shown].reverse().find(c => !c.gone)?.card
    const readPlayed = (key: string) => setZoom({ inst: key.split('@')[0], from: 'look' })
    const sv = gs.superVillains[0]
    const icons = {
      sv: sv ? { card: gs.svFaceUp ? faceOf(sv) : undefined, faceDown: !gs.svFaceUp, cost: gs.svFaceUp ? (superVillainCost(gs) ?? cardOf(sv).cost) : '?',
        ...(gs.svFaceUp ? { onOpen: () => { motion.finish(); setZoom({ inst: sv, from: 'superVillain' }) } } : {}) } : null,
      ritual: gs.kicks.length ? { face: faceOf(gs.kicks[gs.kicks.length - 1]), count: gs.kicks.length, onOpen: () => { motion.finish(); setZoom({ inst: gs.kicks[gs.kicks.length - 1], from: 'kick' }) } } : null,
      zone: { count: gs.transformZone?.length ?? 0, onOpen: () => setSheet({ kind: 'zone', tab: 'zone' }) },
      mainDeck: gs.mainDeck.length,
    }
    return (
      <div data-dc="page" style={{ position: 'relative' }}>
        <WatchNight seats={seats} note={next === me ? 'You’re next' : undefined} name={wp?.name ?? ''} onLog={() => onLog(true)} bought={!ending && t.gained.length ? faceOf(t.gained[t.gained.length - 1]) : null}
          // your hand is a tap on your seat pill (no bottom bar); another seat opens that player
          onSeat={id => (id === me ? setSheet({ kind: 'piles', tab: 'hand' }) : setSheet({ kind: 'player', pid: id }))}
          power={ending ? 0 : t.power} played={shown} live={liveLine} latest={latest}
          away={turnAway ? 'Away · phone closed' : undefined} onSkip={skip}
          onRibbon={() => { motion.finish(); setSpellOpen(true) }}
          lineUp={lineUp(false)} surged={surgedCount} icons={icons}
          medal={wp ? { count: wp.scorePile.length, onOpen: () => setSheet({ kind: 'player', pid: wid }), label: 'theirs', fill: medalFill(wid) } : undefined}
          toast={toastEl} banner={banner} />
        {spellOpen ? <SpellSheet still={shownLast.current === 'zoom'} name={wp?.name ?? ''} played={shown} power={ending ? 0 : t.power} onCard={readPlayed} onClose={() => setSpellOpen(false)}
          tab={spellTab} onTab={setSpellTab} log={<LogRows turns={logTurns(gs)} onCard={inst => setZoom({ inst, from: 'look' })} />} /> : null}
      </div>
    )
  }
  return (
    <div data-dc="page" style={{ position: 'relative' }}>
    <WatchView seats={seats} onSeat={onSeat} note={next === me ? 'You’re next' : undefined} name={wp?.name ?? ''} onLog={() => onLog(true)}
      onRibbon={() => { motion.finish(); setSpellOpen(true) }} latest={ending ? undefined : [...played].reverse().find(c => !c.gone)?.card}
      heroLine={wp?.hero ? `${heroName(wp.hero)} · ${heroText(wp.hero)}` : ''}
      away={turnAway}
      power={ending ? 0 : t.power} played={ending ? [] : played} bought={!ending && t.gained.length ? faceOf(t.gained[t.gained.length - 1]) : null}
      live={liveLine} lineUp={lineUp(false)}
      youHero={heroName(p.hero)} handCount={p.hand.length} onHand={() => setSheet({ kind: 'piles', tab: 'hand' })} underHero={underCards} onUnder={readUnder}
      chipRow={jld || rework ? (
        <LocationChips locations={wp ? wp.locations.map(l => face(wid, l)) : []} onOpen={openInPlay} label={['IN FRONT', 'OF ' + (wp?.name ?? '').toUpperCase()]}
          borrowed={ending ? [] : borrowedChips(t.pid).map(b => (b.note.startsWith(p.name + "'s") ? { ...b, note: 'Yours · lent till end of turn' } : b))} />
      ) : undefined} toast={toastEl}
      medal={jld && wp ? { count: wp.scorePile.length, onOpen: () => setSheet({ kind: 'player', pid: wid }), label: 'theirs', fill: medalFill(wid) } : undefined}
      onSkip={skip}
      banner={banner} onHero={() => setHeroOpen(true)} />
    {spellOpen ? <SpellSheet still={shownLast.current === 'zoom'} name={wp?.name ?? ''} played={ending ? [] : played} power={ending ? 0 : t.power} onCard={key => setZoom({ inst: key.split('@')[0], from: 'look' })} onClose={() => setSpellOpen(false)}
      tab={spellTab} onTab={setSpellTab} log={<LogRows turns={logTurns(gs)} onCard={inst => setZoom({ inst, from: 'look' })} />} /> : null}
    </div>
  )
})

/** Stepped out of a choice: a gold pill above the bar, back to it. */
function BackToCall({ name, onPress, card, line }: { name: string; onPress: () => void
  /** Round A 8c: the asking card's thumb and where you are (The Penguin · discard 2 · 1 picked): design's gold bar over the tray */
  card?: string; line?: string }) {
  if (card) return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 46, padding: '8px 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 8px)', background: color.ink, borderTop: '3px solid ' + color.gold }}>
      <button onClick={onPress} className="dc-anim dc-rise dc-ease-out" style={{ width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 10, padding: '4px 12px 4px 6px', textAlign: 'left',
        background: color.gold, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: 8, boxShadow: '3px 3px 0 #000', cursor: 'pointer' }}>
        <Thumb card={faceOf(card)} w={32} h={44} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontFamily: font.display, fontSize: 21, letterSpacing: '.04em', lineHeight: 1 }}>BACK TO THE QUESTION</span>
          {line ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{line}</span> : null}
        </span>
      </button>
    </div>
  )
  return (
    // placed by the wrapper; the button rises (an animated element never carries its own transform)
    <div style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 82px)', zIndex: 46, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
    <button onClick={onPress} className="dc-anim dc-rise dc-ease-out"
      style={{ pointerEvents: 'auto', maxWidth: '100%', minHeight: 44, padding: '0 16px', background: color.gold, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: 24,
        boxShadow: '3px 3px 0 #000', fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'pointer' }}>
      ▶ BACK TO YOUR CALL · {name.toUpperCase()}
    </button>
    </div>
  )
}

/** Which pile a card a prompt offers is in, from the asked player's side: a tab label. */
function pileOf(st: DcState, me: string, inst: string): string {
  const p = st.players[me]
  if (p.hand.includes(inst)) return 'Hand'
  if (p.discard.includes(inst)) return 'Discard'
  if (st.lineUp.includes(inst)) return 'Line-Up'
  if (p.scorePile.includes(inst)) return 'Score pile'
  if (p.locations.includes(inst)) return 'In play'
  if (p.deck.includes(inst)) return 'Deck'
  if (st.turn?.playedInsts.includes(inst)) return 'Played'
  if (st.destroyed.includes(inst)) return 'Destroyed'
  return 'Revealed'
}

/** How a card got into the score pile, for its row (README 07). */
function sealedHow(from: string | undefined): string {
  if (from === 'defeated') return 'Defeated'
  if (from === 'played') return 'Sealed from your play area'
  return from ? fromWord(from).replace(/^From /, 'Sealed from ') : 'Sealed'
}

/** Every card a player holds, anywhere but the score pile's companions in play. */
const ownedOf = (q: DcState['players'][string]) => [...q.hand, ...q.deck, ...q.discard, ...q.locations, ...q.scorePile]

/** Where a Sealed or Transformed card came from, in words. */
function fromWord(from: string | undefined): string {
  switch (from) {
    case 'hand': return 'From your hand'
    case 'discard': return 'From your discard pile'
    case 'deck': return 'From your deck'
    case 'played': case 'locations': return 'From your play area'
    case 'lineUp': return 'From the Line-Up'
    case 'mainDeck': return 'From the main deck'
    case 'destroyed': return 'From the destroyed pile'
    case 'scorePile': return 'From your score pile'
    case 'transformZone': return 'From the Transformation Zone'
    case 'kick': return 'From the Mystic Ritual stack'
    default: return 'Sealed'
  }
}

/** Justice League Dark: the strip at the foot of a card in your hand (TRANSFORM READY, or a Weakness to return). */
function footOf(st: DcState, me: string, inst: string): Partial<ReturnType<typeof faceOf>> {
  if (baseId(inst) === 'weaknessJld') {
    const enough = st.players[me].hand.length >= 3
    return { foot: { text: enough ? '↩ DISCARD 2 TO RETURN' : 'NEED 2 OTHER CARDS', tone: 'muted' } }
  }
  return transformReady(st, me, inst) ? { foot: { text: 'TRANSFORM READY', tone: 'mystic' } } : {}
}

/** Justice League Dark: the line under a card read in full: what it Transforms into and where that is, what it Reverts
 *  to, a Nemesis's Reward. */
function zoomNote(st: DcState, me: string, inst: string, isSv: boolean): string {
  const c = cardOf(inst)
  const parts: string[] = []
  // a Nemesis's attack and Reward are left out of its text drawn in full (view.ts textOf): they're here, a line each
  if (c.superVillain && c.firstAppearance) parts.push(`First Appearance${isSv ? ' (already happened)' : ''} — Attack: ${c.firstAppearance}`)
  if (c.superVillain && c.reward) parts.push(`Reward: ${c.reward}`)
  for (const into of c.transformsInto ?? []) {
    const src = transformSource(st, me, into)
    const name = into === 'mysticRitual' ? 'a Mystic Ritual' : faceOf(into).name
    parts.push(`Transforms into ${name}: ${src === 'character' ? 'put in front of you' : src ? (src.from === 'scorePile' ? 'from your score pile' : src.from === 'transformZone' ? 'from the Transformation Zone' : src.from === 'kick' ? 'from its stack' : 'from the destroyed pile') : 'none left'}.`)
  }
  if (c.revertsTo) parts.push(`Reverts to ${faceOf(c.revertsTo).name}, from your score pile.`)
  return parts.join('\n')
}

const typeWord = (inst: string) => {
  const c = cardOf(inst)
  return c.superVillain ? 'SUPER-VILLAIN' : c.type.toUpperCase()
}

/** "Priya blocked with Lasso of Truth · Jo is deciding", for the attack screen. */
function othersLine(st: DcState, me: string, isAway: (id: string) => boolean): string {
  const pend = promptOf(st, me)?.pending ?? attackOn(st, me)?.pending
  if (!pend) return ''
  const parts: string[] = []
  for (const id of Object.keys(pend.prompts)) {
    if (id === me) continue
    const name = st.players[id]?.name ?? ''
    const a = pend.answers[id]
    if (a) parts.push(a.cards.length && pend.prompts[id].kind === 'defend' ? `${name} blocked with ${cardOf(a.cards[0]).name}` : `${name} took it`)
    else if (isAway(id)) parts.push(`${name} is away · waiting for them`)
    else parts.push(`${name} is deciding`)
  }
  return parts.join(' · ')
}

/** Where pid plays in the first round (1ST…), counted round the table from the first turn's player: the draft's order. */
function playsNth(st: DcState, pid: string): string | undefined {
  const first = st.turn?.pid
  if (!first) return undefined
  const seats = st.seatOrder
  const k = (seats.indexOf(pid) - seats.indexOf(first) + seats.length) % seats.length
  return ['1ST', '2ND', '3RD', '4TH', '5TH'][k]
}

/** What a Rise card will do, for Rise's pay step (3c): its effect from the pile, then where it goes. */
function riseDoes(inst: string): string {
  const c = cardOf(inst)
  const fx = c.text.split('\n').filter(l => !/^Rise\./.test(l)).map(l => l.replace(/\.$/, '')).join(', ')
  const dies = c.blBack ? 'destroy it (it flips to its Black Lantern side, into your hand)' : 'destroy it (to your Crypt)'
  return `Plays from your discard pile: ${fx.charAt(0).toLowerCase() + fx.slice(1)}. Then ${dies}.`
}

/** Blackest Night's flips (frames 6a, 6b): each new `rebirth` in the log, one at a time: its owner gets the takeover,
 *  everyone else the band. A flip from before this phone joined isn't replayed. */
function BnFlips({ gs, me }: { gs: DcState; me: string }) {
  const seen = useRef(gs.log.reduce((m, e) => Math.max(m, e.n), 0))
  const [flip, setFlip] = useState<DcState['log'][number] | null>(null)
  useEffect(() => {
    if (flip) return
    // a Black Lantern side coming back as its hero is the motion's quick turn (RESTORED!, MOTION_ROUND_W W3), not this takeover
    const next = gs.log.find(e => e.kind === 'rebirth' && e.n > seen.current && !(e.card && cardOf(e.card).blFront))
    if (next) { seen.current = next.n; setFlip(next) }
  }, [gs.log, flip])
  if (!flip?.card || !flip.to) return null
  const front = faceOf(flip.card, false)
  const back = faceOf(flip.to + '#' + flip.card.split('#')[1], false)
  const owner = gs.players[flip.by]?.name ?? ''
  if (flip.by === me) {
    return <BlackLanternView key={flip.n} front={front} back={back} onDone={() => setFlip(null)} toPile={!!gs.wol}
      caption={gs.wol ? `Your ${front.name} was destroyed. Its Black Lantern side goes into your discard pile.` : `Your ${front.name} was destroyed. It comes back to your hand as its other side.`} />
  }
  // what destroyed it: the last card its owner played before it fell (itself, after a Rise)
  const cause = [...gs.log].reverse().find(e => e.n < flip.n && (e.kind === 'play' || e.kind === 'replay') && e.card)
  const how = !cause?.card ? 'Destroyed' : cause.card === flip.card ? 'Destroyed as it rose' : `Destroyed by ${gs.players[cause.by]?.name ?? ''}’s ${cardOf(cause.card).name}`
  return <RoseBand key={flip.n} back={back} onDone={() => setFlip(null)}
    title={`${owner.toUpperCase()}’S ${front.name.toUpperCase()} ROSE`} line={`${how}. Back in ${owner}’s ${gs.wol ? 'discard pile' : 'hand'} as ${back.name}.`} />
}
